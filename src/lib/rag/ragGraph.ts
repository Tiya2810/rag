import { Annotation, StateGraph, START, END } from '@langchain/langgraph'
import { prisma } from '@/lib/db'
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai'

// 1. Define State Graph Annotation
export const RAGGraphState = Annotation.Root({
  userId: Annotation<string>(),
  sessionId: Annotation<string>(),
  
  // Configuration
  chunkSize: Annotation<number>(),
  chunkOverlap: Annotation<number>(),
  kValue: Annotation<number>(),
  retrievalMetric: Annotation<string>(),
  geminiModel: Annotation<string>(),

  // Inputs
  queryText: Annotation<string>(),
  documentId: Annotation<string>(),
  documentText: Annotation<string>(),

  // Intermediates
  chunks: Annotation<string[]>(),
  embeddings: Annotation<number[][]>(),
  retrievedContext: Annotation<{ content: string; score: number; chunkIndex: number }[]>(),
  responseText: Annotation<string>(),
  
  // Log metadata
  currentNode: Annotation<string>(),
  logs: Annotation<string[]>(),
  isCompleted: Annotation<boolean>(),
})

// 2. Chunker helper function
export function semanticChunkText(text: string, size: number, overlap: number): string[] {
  if (!text) return []
  const chunks: string[] = []
  let startIndex = 0
  
  while (startIndex < text.length) {
    let endIndex = startIndex + size
    if (endIndex > text.length) {
      endIndex = text.length
    }
    
    chunks.push(text.slice(startIndex, endIndex))
    if (endIndex === text.length) {
      break
    }
    
    startIndex = endIndex - overlap
    if (startIndex >= endIndex) {
      startIndex = endIndex - Math.floor(size / 2) // avoid infinite loop
    }
  }
  return chunks
}

// 3. Mock Vector Generator (Unit normalized 5-dimensional vectors based on character distributions)
export function generateMockEmbedding(text: string): number[] {
  const cleanText = text.toLowerCase()
  const len = cleanText.length || 1
  
  const e = (cleanText.match(/e/g) || []).length
  const t = (cleanText.match(/t/g) || []).length
  const a = (cleanText.match(/a/g) || []).length
  const o = (cleanText.match(/o/g) || []).length
  const n = (cleanText.match(/n/g) || []).length
  
  const vec = [e / len, t / len, a / len, o / len, n / len]
  const magnitude = Math.sqrt(vec.reduce((sum, val) => sum + val * val, 0)) || 1
  return vec.map(val => Number((val / magnitude).toFixed(4)))
}

// 4. Dot Product helper (equals Cosine Similarity since inputs are normalized)
export function calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length !== vecB.length) return 0
  let dotProduct = 0
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i]
  }
  return Number(dotProduct.toFixed(4))
}

// 5. Ingestion Node
async function ingestNode(state: typeof RAGGraphState.State) {
  const logs = [...(state.logs || [])]
  logs.push(`[Ingestion] Starting document chunking. Method: Semantic sliding character window. Size: ${state.chunkSize}, Overlap: ${state.chunkOverlap}`)
  
  const chunks = semanticChunkText(state.documentText || '', state.chunkSize || 500, state.chunkOverlap || 50)
  logs.push(`[Ingestion] Created ${chunks.length} character chunks from text.`)
  
  const embeddings: number[][] = []
  const hasGeminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'sandbox_mode_default'

  if (hasGeminiKey) {
    logs.push(`[Ingestion] Gemini API Key found. Fetching real embeddings from text-embedding-004`)
    try {
      const embedder = new GoogleGenerativeAIEmbeddings({
        modelName: 'text-embedding-004',
        apiKey: process.env.GEMINI_API_KEY,
      })
      const vectors = await embedder.embedDocuments(chunks)
      embeddings.push(...vectors)
      logs.push(`[Ingestion] Successfully generated ${vectors.length} real embeddings (dimension: ${vectors[0]?.length || 768}).`)
    } catch (err: any) {
      logs.push(`[Ingestion] Real embedding generation failed: ${err?.message || err}. Falling back to mock embeddings.`)
    }
  }

  // Fallback to Mock Embeddings
  if (embeddings.length === 0) {
    logs.push(`[Ingestion] Using Local Sandbox Embeddings. Creating unit-normalized 5-dimensional vectors (E, T, A, O, N metrics).`)
    for (const chunk of chunks) {
      embeddings.push(generateMockEmbedding(chunk))
    }
    logs.push(`[Ingestion] Generated ${chunks.length} mock vectors.`)
  }

  // Persist to Database
  if (state.documentId) {
    await prisma.documentChunk.deleteMany({ where: { documentId: state.documentId } })
    
    const chunkPromises = chunks.map((content, idx) => {
      return prisma.documentChunk.create({
        data: {
          documentId: state.documentId,
          chunkIndex: idx,
          content,
          vectorData: JSON.stringify(embeddings[idx]),
        }
      })
    })
    await Promise.all(chunkPromises)
    
    await prisma.uploadedDocument.update({
      where: { id: state.documentId },
      data: {
        chunkCount: chunks.length,
        status: 'PROCESSED',
        vectorDbUsed: hasGeminiKey ? 'gemini_api' : 'local_sandbox',
      }
    })
    logs.push(`[Ingestion] Saved chunks and vector representations into SQLite.`)

    // Upsert into Pinecone Vector DB if config exists
    const hasPineconeKey = process.env.PINECONE_API_KEY && process.env.PINECONE_API_KEY !== 'sandbox_mode_default'
    if (hasPineconeKey) {
      logs.push(`[Ingestion] Pinecone API Key found. Connecting to Pinecone index: ${process.env.PINECONE_INDEX_NAME || 'rag'}...`)
      try {
        const { Pinecone } = await import('@pinecone-database/pinecone')
        const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! })
        const indexName = process.env.PINECONE_INDEX_NAME || 'rag'
        const index = pc.Index(indexName)

        const upsertVectors = chunks.map((content, idx) => ({
          id: `${state.documentId}_${idx}`,
          values: embeddings[idx],
          metadata: {
            documentId: state.documentId,
            chunkIndex: idx,
            content,
          }
        }))

        await index.upsert({ records: upsertVectors })
        logs.push(`[Ingestion] Successfully upserted ${chunks.length} vectors into Pinecone database.`)
      } catch (err: any) {
        logs.push(`[Ingestion] Pinecone upsert failed: ${err?.message || err}. Saved vectors locally instead.`)
      }
    }
  }

  return {
    chunks,
    embeddings,
    currentNode: 'ingestion',
    logs,
  }
}

// 6. Retrieval Node
async function retrieveNode(state: typeof RAGGraphState.State) {
  const logs = [...(state.logs || [])]
  logs.push(`[Retrieval] Processing query similarity search. Query: "${state.queryText}"`)

  let queryVector: number[] = []
  const hasGeminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'sandbox_mode_default'

  if (hasGeminiKey) {
    logs.push(`[Retrieval] Fetching query vector embedding from Gemini API...`)
    try {
      const embedder = new GoogleGenerativeAIEmbeddings({
        modelName: 'text-embedding-004',
        apiKey: process.env.GEMINI_API_KEY,
      })
      queryVector = await embedder.embedQuery(state.queryText || '')
    } catch (err: any) {
      logs.push(`[Retrieval] Gemini embedding query failed: ${err?.message || err}. Using local mock query vector.`)
    }
  }

  if (queryVector.length === 0) {
    queryVector = generateMockEmbedding(state.queryText || '')
    logs.push(`[Retrieval] Generated mock 5D vector for query: [${queryVector.join(', ')}]`)
  }

  // Query Pinecone if API keys are present
  const hasPineconeKey = process.env.PINECONE_API_KEY && process.env.PINECONE_API_KEY !== 'sandbox_mode_default'
  let retrievedContext: { content: string; score: number; chunkIndex: number }[] = []

  if (hasPineconeKey) {
    logs.push(`[Retrieval] Pinecone API Key found. Searching in Pinecone index: ${process.env.PINECONE_INDEX_NAME || 'rag'}...`)
    try {
      const { Pinecone } = await import('@pinecone-database/pinecone')
      const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! })
      const indexName = process.env.PINECONE_INDEX_NAME || 'rag'
      const index = pc.Index(indexName)

      const queryResponse = await index.query({
        vector: queryVector,
        topK: state.kValue || 2,
        includeMetadata: true,
        filter: {
          documentId: state.documentId,
        }
      })

      retrievedContext = queryResponse.matches.map(match => ({
        content: (match.metadata as any)?.content as string || '',
        chunkIndex: (match.metadata as any)?.chunkIndex as number || 0,
        score: match.score || 0,
      }))

      logs.push(`[Retrieval] Received ${retrievedContext.length} matches from Pinecone query.`)
    } catch (err: any) {
      logs.push(`[Retrieval] Pinecone query failed: ${err?.message || err}. Falling back to local database search.`)
    }
  }

  // Local database similarity matching fallback
  if (retrievedContext.length === 0) {
    const dbChunks = await prisma.documentChunk.findMany({
      where: { documentId: state.documentId },
    })

    logs.push(`[Retrieval] Matching against ${dbChunks.length} document chunks in database.`)

    const scoredChunks = dbChunks.map(dbChunk => {
      const chunkVector = JSON.parse(dbChunk.vectorData || '[]') as number[]
      const score = calculateCosineSimilarity(queryVector, chunkVector)
      return {
        content: dbChunk.content,
        chunkIndex: dbChunk.chunkIndex,
        score,
      }
    })

    scoredChunks.sort((a, b) => b.score - a.score)
    const k = state.kValue || 2
    retrievedContext = scoredChunks.slice(0, k)
  }

  logs.push(`[Retrieval] Selected top ${retrievedContext.length} matching chunks (k = ${state.kValue || 2}):`)
  retrievedContext.forEach((rc, i) => {
    logs.push(`   Chunk #${rc.chunkIndex} (Score: ${rc.score}): "${rc.content.substring(0, 70)}..."`)
  })

  return {
    retrievedContext,
    currentNode: 'retrieval',
    logs,
  }
}

// 7. Generation Node
async function generateNode(state: typeof RAGGraphState.State) {
  const logs = [...(state.logs || [])]
  logs.push(`[Generation] Synthesizing context-grounded response.`)

  const contextStr = (state.retrievedContext || [])
    .map(rc => `[Chunk #${rc.chunkIndex}]: ${rc.content}`)
    .join('\n\n')

  const prompt = `You are a helpful educational AI assistant. Answer the student's question based strictly on the provided context. If the context does not contain the answer, say that you cannot find the answer in the document.

Context:
${contextStr}

Student Question:
${state.queryText}

Educational Grounded Answer:`

  let responseText = ''
  const hasGeminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'sandbox_mode_default'

  if (hasGeminiKey) {
    logs.push(`[Generation] Sending prompt to Gemini 2.5 Flash API...`)
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      })
      const data = await response.json()
      responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || ''
      logs.push(`[Generation] Received LLM synthesis response successfully.`)
    } catch (err: any) {
      logs.push(`[Generation] Gemini model synthesis failed: ${err?.message || err}. Running mock synthesis.`)
    }
  }

  // Local synthesis fallback
  if (!responseText) {
    logs.push(`[Generation] Using Local Sandbox Synthesis. Compiling answer using context keyphrases.`)
    const contextWords = contextStr.toLowerCase().split(/\s+/)
    const matchedSentences = (state.retrievedContext || [])
      .map(rc => rc.content)
      .filter(s => {
        // Find if query keywords are inside sentence
        const words = (state.queryText || '').toLowerCase().split(/\s+/).filter(w => w.length > 3)
        return words.some(w => s.toLowerCase().includes(w))
      })

    if (matchedSentences.length > 0) {
      responseText = `[Sandbox Mode Output]: Based on the retrieved segments, the document states: "${matchedSentences[0]}".`
    } else if (state.retrievedContext && state.retrievedContext.length > 0) {
      responseText = `[Sandbox Mode Output]: I retrieved relevant text regarding: "${state.retrievedContext[0].content.substring(0, 120)}...". However, a full semantic synthesis requires an active Gemini API key.`
    } else {
      responseText = `[Sandbox Mode Output]: No relevant context was retrieved to answer the question.`
    }
    logs.push(`[Generation] Generated mock answer.`)
  }

  logs.push(`[Generation] Workflow complete.`)

  return {
    responseText,
    currentNode: 'generation',
    isCompleted: true,
    logs,
  }
}

// 8. Compile the Graph
const workflow = new StateGraph(RAGGraphState)
  .addNode('ingestion', ingestNode)
  .addNode('retrieval', retrieveNode)
  .addNode('generation', generateNode)

// Define deterministic programmatic supervisor routing
function supervisorRouter(state: typeof RAGGraphState.State) {
  // If we have documentText but chunks/embeddings are not populated, go to Ingestion
  if (state.documentText && (!state.chunks || state.chunks.length === 0)) {
    return 'ingestion'
  }
  // If we have queryText but no retrievedContext, go to Retrieval
  if (state.queryText && (!state.retrievedContext || state.retrievedContext.length === 0)) {
    return 'retrieval'
  }
  // If we have retrievedContext but no responseText, go to Generation
  if (state.retrievedContext && state.retrievedContext.length > 0 && !state.responseText) {
    return 'generation'
  }
  return END
}

workflow.addConditionalEdges(START, supervisorRouter, {
  ingestion: 'ingestion',
  retrieval: 'retrieval',
  generation: 'generation',
  [END]: END
})

workflow.addEdge('ingestion', END)
workflow.addEdge('retrieval', END)
workflow.addEdge('generation', END)

export const ragGraph = workflow.compile()
