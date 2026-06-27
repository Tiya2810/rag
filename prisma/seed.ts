import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  // Hash password
  const hashedPassword = await bcrypt.hash('password123', 10)

  // 1. Create default user
  const user = await prisma.user.upsert({
    where: { email: 'student@rag.edu' },
    update: {},
    create: {
      email: 'student@rag.edu',
      name: 'RAG Student',
      password: hashedPassword,
      role: 'STUDENT',
    },
  })

  // Clean old sessions/documents to allow seed re-runs
  await prisma.rAGSession.deleteMany({ where: { userId: user.id } })
  await prisma.uploadedDocument.deleteMany({ where: { userId: user.id } })
  await prisma.userQuery.deleteMany({ where: { userId: user.id } })

  // 2. Create RAG configuration session for user
  await prisma.rAGSession.create({
    data: {
      userId: user.id,
      chunkSize: 500,
      chunkOverlap: 50,
      kValue: 2,
      retrievalMetric: "cosine",
      geminiModel: "gemini-2.5-flash",
    },
  })

  // 3. Create sample educational documents and chunks
  const doc1 = await prisma.uploadedDocument.create({
    data: {
      userId: user.id,
      filename: "What is RAG.txt",
      fileSize: 450,
      textContent: `Retrieval-Augmented Generation (RAG) is a technique that optimizes the output of a large language model. It does this by referencing an authoritative knowledge base outside of its training data sources before generating a response. Large Language Models (LLMs) are trained on vast volumes of data and use billions of parameters to generate original answers. However, LLMs can hallucinate, present outdated facts, or leak secret information. RAG solves this by retrieving relevant reference documents first.`,
      chunkCount: 2,
      status: "PROCESSED",
      vectorDbUsed: "local",
    },
  })

  // 5 dimensions for simplified visualization in tables
  await prisma.documentChunk.createMany({
    data: [
      {
        documentId: doc1.id,
        chunkIndex: 0,
        content: `Retrieval-Augmented Generation (RAG) is a technique that optimizes the output of a large language model. It does this by referencing an authoritative knowledge base outside of its training data sources before generating a response.`,
        vectorData: JSON.stringify([0.15, 0.45, -0.21, 0.88, -0.05]),
      },
      {
        documentId: doc1.id,
        chunkIndex: 1,
        content: `Large Language Models (LLMs) are trained on vast volumes of data and use billions of parameters to generate original answers. However, LLMs can hallucinate, present outdated facts, or leak secret information. RAG solves this by retrieving relevant reference documents first.`,
        vectorData: JSON.stringify([0.22, -0.12, 0.76, 0.11, 0.91]),
      },
    ],
  })

  const doc2 = await prisma.uploadedDocument.create({
    data: {
      userId: user.id,
      filename: "Vector Embeddings.txt",
      fileSize: 520,
      textContent: `Vector embeddings are numerical representations of words, sentences, or documents. They convert semantic meaning into high-dimensional coordinates. In a vector space, words with similar meanings are located close to each other. For example, "king" and "queen" will have vectors that are closer together compared to "king" and "apple". Embeddings allow computers to calculate semantic similarity using geometric formulas like Cosine Similarity or Euclidean Distance.`,
      chunkCount: 2,
      status: "PROCESSED",
      vectorDbUsed: "local",
    },
  })

  await prisma.documentChunk.createMany({
    data: [
      {
        documentId: doc2.id,
        chunkIndex: 0,
        content: `Vector embeddings are numerical representations of words, sentences, or documents. They convert semantic meaning into high-dimensional coordinates. In a vector space, words with similar meanings are located close to each other.`,
        vectorData: JSON.stringify([-0.31, 0.85, 0.12, -0.42, 0.65]),
      },
      {
        documentId: doc2.id,
        chunkIndex: 1,
        content: `For example, "king" and "queen" will have vectors that are closer together compared to "king" and "apple". Embeddings allow computers to calculate semantic similarity using geometric formulas like Cosine Similarity or Euclidean Distance.`,
        vectorData: JSON.stringify([-0.18, 0.91, -0.05, -0.55, 0.72]),
      },
    ],
  })

  console.log('Database seeded successfully.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
