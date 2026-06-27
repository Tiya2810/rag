import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// GET: List all documents uploaded by user
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = (session.user as any).id
    const documents = await prisma.uploadedDocument.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        chunks: {
          select: {
            chunkIndex: true,
            content: true,
            vectorData: true,
          }
        }
      }
    })

    return NextResponse.json(documents)
  } catch (error: any) {
    console.error('Fetch documents error:', error)
    return NextResponse.json({ error: 'Failed to fetch documents' }, { status: 500 })
  }
}

// POST: Create a new document reference in SQLite
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = (session.user as any).id
    const body = await request.json()
    const { filename, fileSize, textContent } = body

    if (!filename || !textContent) {
      return NextResponse.json({ error: 'Filename and content are required' }, { status: 400 })
    }

    const document = await prisma.uploadedDocument.create({
      data: {
        userId,
        filename,
        fileSize: Number(fileSize || textContent.length),
        textContent,
        status: 'PENDING',
      }
    })

    return NextResponse.json(document, { status: 201 })
  } catch (error: any) {
    console.error('Upload document error:', error)
    return NextResponse.json({ error: 'Failed to create document record' }, { status: 500 })
  }
}

// DELETE: Remove a document from database
export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 })
    }

    await prisma.uploadedDocument.delete({
      where: { id }
    })

    return NextResponse.json({ message: 'Document deleted successfully' })
  } catch (error: any) {
    console.error('Delete document error:', error)
    return NextResponse.json({ error: 'Failed to delete document' }, { status: 500 })
  }
}
