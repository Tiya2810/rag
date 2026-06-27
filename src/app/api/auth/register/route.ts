import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import * as bcrypt from 'bcryptjs'
import { z } from 'zod'

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = registerSchema.safeParse(body)
    
    if (!parsed.success) {
      const errorMsg = parsed.error.issues.map(issue => issue.message).join(', ')
      return NextResponse.json({ error: errorMsg }, { status: 400 })
    }

    const { email, password, name } = parsed.data

    const existingUser = await prisma.user.findUnique({
      where: { email },
    })

    if (existingUser) {
      return NextResponse.json({ error: 'A user with this email already exists' }, { status: 400 })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await prisma.user.create({
      data: {
        email,
        name,
        password: hashedPassword,
        role: 'STUDENT',
      },
    })

    // Auto-create default RAG settings session for the new student
    await prisma.rAGSession.create({
      data: {
        userId: user.id,
        chunkSize: 500,
        chunkOverlap: 50,
        kValue: 2,
        retrievalMetric: 'cosine',
        geminiModel: 'gemini-2.5-flash',
      },
    })

    return NextResponse.json({ message: 'User registered successfully', userId: user.id }, { status: 201 })
  } catch (error) {
    console.error('Registration error:', error)
    return NextResponse.json({ error: 'An unexpected error occurred during registration' }, { status: 500 })
  }
}
