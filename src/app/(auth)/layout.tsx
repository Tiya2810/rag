import React from 'react'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="auth-container">
      {/* Left side visual art block */}
      <div className="auth-side-art">
        <div style={{ maxWidth: '480px', position: 'relative', zIndex: 10 }}>
          <span className="badge badge-indigo" style={{ marginBottom: '16px' }}>Interactive Sandbox</span>
          <h1 style={{ fontSize: '3rem', lineHeight: '1.2', marginBottom: '20px', fontFamily: 'var(--font-display)' }}>
            Learn <span style={{ background: 'var(--grad-primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>RAG</span> Under the Hood
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '32px', fontSize: '1.05rem' }}>
            Upload documents, run semantic chunking, inspect raw vector embeddings, rank text similarity using Cosine equations, and watch LLM synthesis in a pauseable Multi-Agent graph.
          </p>

          {/* Visual card mimicking RAG Nodes */}
          <div className="glass-panel glass-panel-glow" style={{ padding: '20px', background: 'rgba(5, 7, 12, 0.5)' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '16px' }}>
              <div className="indicator-dot online"></div>
              <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-cyan)' }}>PIPELINE SIMULATOR</span>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-indigo)' }}></div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>Node 1: Document Chunking & Embedding</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-cyan)' }}></div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>Node 2: Cosine Similarity Matching</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', opacity: 0.5 }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-purple)' }}></div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>Node 3: Gemini 2.5 Grounded Synthesis</span>
              </div>
            </div>
          </div>
        </div>

        {/* Ambient glows */}
        <div className="decor-particle" style={{ width: '300px', height: '300px', top: '10%', left: '10%' }}></div>
        <div className="decor-particle" style={{ width: '250px', height: '250px', bottom: '15%', right: '5%', background: 'var(--accent-purple)' }}></div>
      </div>

      {/* Right side authentication forms */}
      <div className="auth-side-form">
        <div style={{ maxWidth: '420px', width: '100%', margin: '0 auto' }}>
          {children}
        </div>
      </div>
    </div>
  )
}
