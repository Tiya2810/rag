'use client'

import React from 'react'
import { Terminal, Layers, Cpu, Database, Eye, ShieldAlert, ArrowRight, BookOpen, GitBranch, Play } from 'lucide-react'
import Navbar from '@/components/Navbar'

export default function Home() {
  return (
    <div>
      <Navbar />

      <main className="container" style={{ paddingTop: '120px', paddingBottom: '80px' }}>
        
        {/* Hero Section */}
        <section className="hero-glow-container" style={{ position: 'relative', marginBottom: '80px' }}>
          <span className="badge badge-indigo" style={{ marginBottom: '24px' }}>
            <ActivityIcon style={{ marginRight: '6px', width: '12px', height: '12px' }} />
            Multi-Agent Sandbox
          </span>
          
          <h1 className="hero-title">
            Understand <span className="grad-text">RAG Architecture</span><br />
            Node-by-Node, Step-by-Step.
          </h1>
          
          <p className="hero-subtitle">
            An interactive educational visualizer that opens up the AI retrieval loop. Inspect raw chunks, calculate cosine similarity metrics, and ground prompts before generating answers.
          </p>

          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
            <a href="/login" className="btn btn-primary btn-lg" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span>Enter Playground</span>
              <ArrowRight size={18} />
            </a>
            <a href="#features" className="btn btn-secondary btn-lg">
              Learn the Mechanics
            </a>
          </div>

          {/* Glowing decorations (Hydration safe) */}
          <div className="decor-particle" style={{ width: '400px', height: '400px', top: '-10%', left: '30%', zIndex: -1 }}></div>
        </section>

        {/* Dynamic educational overview cards */}
        <section id="features" style={{ marginBottom: '100px' }}>
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <h2 style={{ fontSize: '2.2rem', fontFamily: 'var(--font-display)', marginBottom: '12px' }}>
              Observe the Retrieval Pipeline
            </h2>
            <p style={{ color: 'var(--text-secondary)' }}>
              Standard production systems hide these components. We bring them front and center.
            </p>
          </div>

          <div className="grid-3">
            
            {/* Card 1: Semantic Chunking */}
            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="icon-box">
                <Layers size={22} />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontFamily: 'var(--font-display)' }}>1. Document Ingestion</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', flexGrow: 1 }}>
                Paste documents and watch the sliding window partition them. Define dynamic character limits and inspect individual chunks and overlap calculations.
              </p>
              <div style={{ fontSize: '0.75rem', color: 'var(--accent-indigo)', fontWeight: 'bold' }}>
                RECURSIVE CHARACTER SPLITTING
              </div>
            </div>

            {/* Card 2: Cosine Similarity Matching */}
            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="icon-box" style={{ background: 'rgba(6, 182, 212, 0.15)', color: 'var(--accent-cyan)' }}>
                <Cpu size={22} />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontFamily: 'var(--font-display)' }}>2. Similarity Querying</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', flexGrow: 1 }}>
                Ask a question and see it converted into numeric dimensions. Run local vector dot products to calculate cosine distances, sorting the top K contexts.
              </p>
              <div style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', fontWeight: 'bold' }}>
                COSINE DISTANCE FORMULA
              </div>
            </div>

            {/* Card 3: Grounded Synthesis */}
            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="icon-box" style={{ background: 'rgba(168, 85, 247, 0.15)', color: 'var(--accent-purple)' }}>
                <Eye size={22} />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontFamily: 'var(--font-display)' }}>3. Prompt Augmentation</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', flexGrow: 1 }}>
                Observe the final concatenated prompt template injected with reference blocks. Call Gemini 2.5 Flash to synthesize factual, grounded replies.
              </p>
              <div style={{ fontSize: '0.75rem', color: 'var(--accent-purple)', fontWeight: 'bold' }}>
                GEMINI 2.5 FLASH GROUNDING
              </div>
            </div>

          </div>
        </section>

        {/* Visual LangGraph flowchart section */}
        <section className="glass-panel" style={{ padding: '40px 60px', position: 'relative', overflow: 'hidden', marginBottom: '80px' }}>
          <div className="grid-2" style={{ alignItems: 'center' }}>
            <div>
              <span className="badge badge-indigo" style={{ marginBottom: '16px' }}>LangGraph Flow</span>
              <h2 style={{ fontSize: '2rem', fontFamily: 'var(--font-display)', marginBottom: '16px' }}>
                Programmatic supervisor routing logic
              </h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', fontSize: '0.95rem' }}>
                Instead of using expensive LLM calls to select routing branches, this architecture implements a programmatic supervisor node. It checks state metrics (e.g. document processed? context matched?) to orchestrate step execution.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '0.85rem' }}>
                  <GitBranch size={16} style={{ color: 'var(--accent-cyan)' }} />
                  <span>Programmatic State Graph Annotation routers</span>
                </div>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '0.85rem' }}>
                  <BookOpen size={16} style={{ color: 'var(--accent-indigo)' }} />
                  <span>Human-in-the-loop inspection checkpoints</span>
                </div>
              </div>
            </div>

            {/* Visual representation of Node map */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', borderLeft: '1px solid var(--border-light)', paddingLeft: '40px' }}>
              <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-light)', borderRadius: '10px', padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '10px' }}>
                  <span style={{ color: 'var(--accent-indigo)', fontWeight: 'bold' }}>START</span>
                  <span style={{ color: 'var(--text-muted)' }}>Trigger Pipeline</span>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-green)' }}></div>
                  <code style={{ fontSize: '0.8rem', color: 'var(--text-primary)' }}>Supervisor: Check Ingestion state...</code>
                </div>
              </div>

              <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-light)', borderRadius: '10px', padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '10px' }}>
                  <span style={{ color: 'var(--accent-cyan)', fontWeight: 'bold' }}>INGESTION</span>
                  <span style={{ color: 'var(--text-muted)' }}>Status: Complete</span>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-green)' }}></div>
                  <code style={{ fontSize: '0.8rem', color: 'var(--text-primary)' }}>Supervisor: Route to Retrieval Agent</code>
                </div>
              </div>

              <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-light)', borderRadius: '10px', padding: '16px', opacity: 0.6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '10px' }}>
                  <span style={{ color: 'var(--accent-purple)', fontWeight: 'bold' }}>GENERATION</span>
                  <span style={{ color: 'var(--text-muted)' }}>Awaiting node...</span>
                </div>
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid var(--border-light)', padding: '40px 0', background: 'rgba(5, 7, 12, 0.4)' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <div>
            <div className="logo" style={{ marginBottom: '8px' }}>
              <Terminal size={18} />
              <span>Learn<span style={{ color: 'var(--accent-indigo)' }}>RAG</span></span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Built for students to demystify semantic search vectors and groundings.
            </p>
          </div>
          
          <div style={{ display: 'flex', gap: '24px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            <span>Next.js 16</span>
            <span>Prisma</span>
            <span>SQLite</span>
            <span>Google Gemini</span>
            <span>LangGraph</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

function ActivityIcon(props: any) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />
    </svg>
  )
}
