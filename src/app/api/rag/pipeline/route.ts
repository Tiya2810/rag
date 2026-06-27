import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { 
  semanticChunkText, 
  generateMockEmbedding, 
  calculateCosineSimilarity, 
  RAGGraphState 
} from '@/lib/rag/ragGraph'
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai'

// POST: Execute and control steps of RAG pipeline
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = (session.user as any).id
    const body = await request.json()
    const { action, documentId, queryText, settings } = body

    // Check environmental key configurations
    if (action === 'check_env') {
      const hasGeminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'sandbox_mode_default'
      const hasPineconeKey = process.env.PINECONE_API_KEY && process.env.PINECONE_API_KEY !== 'sandbox_mode_default'
      return NextResponse.json({
        hasGeminiKey: !!hasGeminiKey,
        hasPineconeKey: !!hasPineconeKey
      })
    }

    // 0. Update Settings Action
    if (action === 'save_settings') {
      const { chunkSize, chunkOverlap, kValue } = settings
      const updatedSession = await prisma.rAGSession.upsert({
        where: { id: userId }, // Map 1-to-1 or find user's config
        create: {
          userId,
          chunkSize: Number(chunkSize || 500),
          chunkOverlap: Number(chunkOverlap || 50),
          kValue: Number(kValue || 2),
        },
        update: {
          chunkSize: Number(chunkSize || 500),
          chunkOverlap: Number(chunkOverlap || 50),
          kValue: Number(kValue || 2),
        }
      })
      return NextResponse.json(updatedSession)
    }

    // Load active settings
    let ragSession = await prisma.rAGSession.findFirst({
      where: { userId }
    })
    if (!ragSession) {
      ragSession = await prisma.rAGSession.create({
        data: {
          userId,
          chunkSize: 500,
          chunkOverlap: 50,
          kValue: 2,
        }
      })
    }

    // 1. INGESTION STEP
    if (action === 'ingest') {
      if (!documentId) {
        return NextResponse.json({ error: 'Document ID is required' }, { status: 400 })
      }

      const doc = await prisma.uploadedDocument.findUnique({
        where: { id: documentId }
      })

      if (!doc) {
        return NextResponse.json({ error: 'Document not found' }, { status: 404 })
      }

      const logs: string[] = []
      logs.push(`[START] Supervisor routed request to [Ingestion Agent].`)
      logs.push(`[Ingestion] Parsing file: ${doc.filename} (${doc.fileSize} bytes).`)
      logs.push(`[Ingestion] Segmenting text into chunks. Configuration: size = ${ragSession.chunkSize}, overlap = ${ragSession.chunkOverlap}`)

      const chunks = semanticChunkText(doc.textContent, ragSession.chunkSize, ragSession.chunkOverlap)
      logs.push(`[Ingestion] Segmented document into ${chunks.length} chunks.`)

      const embeddings: number[][] = []
      const hasGeminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'sandbox_mode_default'

      if (hasGeminiKey) {
        logs.push(`[Ingestion] Querying Gemini Vector Model: text-embedding-004`)
        try {
          const embedder = new GoogleGenerativeAIEmbeddings({
            modelName: 'text-embedding-004',
            apiKey: process.env.GEMINI_API_KEY,
          })
          const vectors = await embedder.embedDocuments(chunks)
          embeddings.push(...vectors)
          logs.push(`[Ingestion] Successfully fetched ${vectors.length} vectors (Dimensions: ${vectors[0]?.length || 768}).`)
        } catch (err: any) {
          logs.push(`[Ingestion] Gemini API error: ${err?.message || err}. Falling back to sandbox embeddings.`)
        }
      }

      if (embeddings.length === 0) {
        logs.push(`[Ingestion Sandbox] API Key unavailable/skipped. Generating local 5D normalized vector embeddings.`)
        for (const chunk of chunks) {
          embeddings.push(generateMockEmbedding(chunk))
        }
        logs.push(`[Ingestion Sandbox] Local mock embeddings generated.`)
      }

      // Persist to database
      await prisma.documentChunk.deleteMany({
        where: { documentId }
      })

      await Promise.all(chunks.map((content, idx) => {
        return prisma.documentChunk.create({
          data: {
            documentId,
            chunkIndex: idx,
            content,
            vectorData: JSON.stringify(embeddings[idx]),
          }
        })
      }))

      await prisma.uploadedDocument.update({
        where: { id: documentId },
        data: {
          chunkCount: chunks.length,
          status: 'PROCESSED',
          vectorDbUsed: hasGeminiKey ? 'gemini_api' : 'local_sandbox',
        }
      })

      logs.push(`[Ingestion] Chunks upserted into vector database (local SQLite).`)

      // Pinecone Upsert
      const hasPineconeKey = process.env.PINECONE_API_KEY && process.env.PINECONE_API_KEY !== 'sandbox_mode_default'
      if (hasPineconeKey) {
        logs.push(`[Ingestion] Pinecone API Key found. Connecting to Pinecone index: ${process.env.PINECONE_INDEX_NAME || 'rag'}...`)
        try {
          const { Pinecone } = await import('@pinecone-database/pinecone')
          const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! })
          const indexName = process.env.PINECONE_INDEX_NAME || 'rag'
          const index = pc.Index(indexName)

          const upsertVectors = chunks.map((content, idx) => ({
            id: `${documentId}_${idx}`,
            values: embeddings[idx],
            metadata: {
              documentId,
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

      logs.push(`[HALT] Node [Ingestion] completed. Paused for student review.`)

      return NextResponse.json({
        currentNode: 'ingestion',
        chunks,
        embeddings: embeddings.map(e => e.slice(0, 10)), // limit dimensions for response payload size
        logs,
        isCompleted: false,
      })
    }

    // 2. RETRIEVAL STEP
    if (action === 'retrieve') {
      if (!documentId || !queryText) {
        return NextResponse.json({ error: 'Document ID and query text are required' }, { status: 400 })
      }

      const logs: string[] = []
      logs.push(`[START] Supervisor routed request to [Retrieval Agent].`)
      logs.push(`[Retrieval] User Query: "${queryText}"`)

      let queryVector: number[] = []
      const hasGeminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'sandbox_mode_default'

      if (hasGeminiKey) {
        logs.push(`[Retrieval] Sending query to Gemini embedding API...`)
        try {
          const embedder = new GoogleGenerativeAIEmbeddings({
            modelName: 'text-embedding-004',
            apiKey: process.env.GEMINI_API_KEY,
          })
          queryVector = await embedder.embedQuery(queryText)
          logs.push(`[Retrieval] Received embedding vector successfully.`)
        } catch (err: any) {
          logs.push(`[Retrieval] API error: ${err?.message || err}. Falling back to sandbox embedding.`)
        }
      }

      if (queryVector.length === 0) {
        queryVector = generateMockEmbedding(queryText)
        logs.push(`[Retrieval Sandbox] Created local query embedding: [${queryVector.map(n => n.toFixed(3)).join(', ')}]`)
      }

      // Pinecone query setup
      const hasPineconeKey = process.env.PINECONE_API_KEY && process.env.PINECONE_API_KEY !== 'sandbox_mode_default'
      let topK: { chunkIndex: number; content: string; score: number }[] = []

      if (hasPineconeKey) {
        logs.push(`[Retrieval] Pinecone API Key found. Searching in Pinecone index: ${process.env.PINECONE_INDEX_NAME || 'rag'}...`)
        try {
          const { Pinecone } = await import('@pinecone-database/pinecone')
          const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! })
          const indexName = process.env.PINECONE_INDEX_NAME || 'rag'
          const index = pc.Index(indexName)

          const queryResponse = await index.query({
            vector: queryVector,
            topK: ragSession.kValue,
            includeMetadata: true,
            filter: {
              documentId: documentId,
            }
          })

          topK = queryResponse.matches.map(match => ({
            content: (match.metadata as any)?.content as string || '',
            chunkIndex: (match.metadata as any)?.chunkIndex as number || 0,
            score: match.score || 0,
          }))

          logs.push(`[Retrieval] Received ${topK.length} matches from Pinecone query.`)
        } catch (err: any) {
          logs.push(`[Retrieval] Pinecone query failed: ${err?.message || err}. Falling back to local database search.`)
        }
      }

      // Local DB search fallback if Pinecone returned nothing or failed
      if (topK.length === 0) {
        // Fetch chunks
        const dbChunks = await prisma.documentChunk.findMany({
          where: { documentId }
        })

        if (dbChunks.length === 0) {
          return NextResponse.json({ error: 'No indexed chunks found. Please run Ingestion first.' }, { status: 400 })
        }

        logs.push(`[Retrieval] Running similarity analysis across ${dbChunks.length} chunks.`)

        const scored = dbChunks.map(c => {
          const chunkVec = JSON.parse(c.vectorData || '[]') as number[]
          const score = calculateCosineSimilarity(queryVector, chunkVec)
          return {
            chunkIndex: c.chunkIndex,
            content: c.content,
            score,
          }
        })

        scored.sort((a, b) => b.score - a.score)
        topK = scored.slice(0, ragSession.kValue)
      }

      logs.push(`[Retrieval] Completed similarities. Selected Top K (${ragSession.kValue}):`)
      topK.forEach((item, idx) => {
        logs.push(`   Rank ${idx + 1} -> Chunk #${item.chunkIndex} (Similarity Score: ${item.score.toFixed(4)})`)
      })
      logs.push(`[HALT] Node [Retrieval] completed. Paused for student review.`)

      return NextResponse.json({
        currentNode: 'retrieval',
        queryVector: queryVector.slice(0, 10),
        retrievedContext: topK,
        logs,
        isCompleted: false,
      })
    }

    // 3. GENERATION STEP
    if (action === 'generate') {
      const { retrievedContext } = body
      if (!queryText || !retrievedContext) {
        return NextResponse.json({ error: 'Query text and retrieved context are required' }, { status: 400 })
      }

      const logs: string[] = []
      logs.push(`[START] Supervisor routed request to [Generation Agent].`)
      logs.push(`[Generation] Formatting Context-Augmented prompt structure.`)

      const contextStr = retrievedContext
        .map((c: any) => `[Chunk #${c.chunkIndex}]: ${c.content}`)
        .join('\n\n')

      const prompt = `You are a helpful educational AI assistant. Answer the student's question based strictly on the provided context. If the context does not contain the answer, say that you cannot find the answer in the document.

Context:
${contextStr}

Student Question:
${queryText}

Educational Grounded Answer:`

      let responseText = ''
      const hasGeminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'sandbox_mode_default'

      if (hasGeminiKey) {
        logs.push(`[Generation] Calling Gemini 2.5 Flash model API...`)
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
          logs.push(`[Generation] AI generated response successfully.`)
        } catch (err: any) {
          logs.push(`[Generation] API call failed: ${err?.message || err}. Falling back to sandbox response.`)
        }
      }

      if (!responseText) {
        logs.push(`[Generation Sandbox] Synthesizing response client-side with keyword lookups.`)
        const matched = retrievedContext.filter((c: any) => {
          const keywords = queryText.toLowerCase().split(/\s+/).filter((w: string) => w.length > 3)
          return keywords.some((w: string) => c.content.toLowerCase().includes(w))
        })

        if (matched.length > 0) {
          responseText = `[Sandbox Mode Output]: According to retrieved segments, "${matched[0].content}".`
        } else if (retrievedContext.length > 0) {
          responseText = `[Sandbox Mode Output]: Using retrieved text chunk #${retrievedContext[0].chunkIndex}, we found references to the topic. Full synthesis requires an active GEMINI_API_KEY.`
        } else {
          responseText = `[Sandbox Mode Output]: I could not find a relevant keyword match in the context.`
        }
        logs.push(`[Generation Sandbox] Done compiling mock response.`)
      }

      logs.push(`[Generation] RAG loop completed. Saving interaction log.`)

      // Save user query history
      await prisma.userQuery.create({
        data: {
          userId,
          queryText,
          responseText,
          vectorDbUsed: hasGeminiKey ? 'gemini_api' : 'local_sandbox',
          retrievedChunks: JSON.stringify(retrievedContext),
          executionSteps: JSON.stringify(logs),
        }
      })

      return NextResponse.json({
        currentNode: 'generation',
        responseText,
        logs,
        isCompleted: true,
      })
    }

    return NextResponse.json({ error: 'Invalid pipeline action' }, { status: 400 })
  } catch (error: any) {
    console.error('RAG Pipeline Route Error:', error)
    return NextResponse.json({ error: 'Execution failed: ' + error.message }, { status: 500 })
  }
}
