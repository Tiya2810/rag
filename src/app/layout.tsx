import type { Metadata } from 'next'
import './globals.css'
import { Providers } from '@/components/Providers'

export const metadata: Metadata = {
  title: 'Learn RAG: Multi-Agent Educational Sandbox',
  description: 'Understand, pause, and inspect document ingestion, embedding generation, Pinecone indexing, and LLM synthesis under the hood.',
  authors: [{ name: 'Antigravity AI Agent' }],
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
