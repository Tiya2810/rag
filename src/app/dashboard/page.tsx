'use client'

import React, { useEffect, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Play, 
  ArrowRight, 
  Upload, 
  Cpu, 
  Database, 
  Layers, 
  Settings, 
  MessageSquare, 
  Check, 
  AlertCircle, 
  Trash2, 
  Terminal, 
  Info,
  ChevronRight,
  Maximize2
} from 'lucide-react'
import Navbar from '@/components/Navbar'

interface Document {
  id: string
  filename: string
  fileSize: number
  chunkCount: number
  status: string
  textContent: string
}

interface ScoredChunk {
  chunkIndex: number
  content: string
  score: number
}

export default function Dashboard() {
  // Config States
  const [chunkSize, setChunkSize] = useState(500)
  const [chunkOverlap, setChunkOverlap] = useState(50)
  const [kValue, setKValue] = useState(2)

  // Document Management
  const [documents, setDocuments] = useState<Document[]>([])
  const [activeDocId, setActiveDocId] = useState<string>('')
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadText, setUploadText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [loadingDocs, setLoadingDocs] = useState(true)

  // RAG Pipeline execution
  const [queryText, setQueryText] = useState('')
  const [currentNode, setCurrentNode] = useState<'idle' | 'ingestion' | 'retrieval' | 'generation'>('idle')
  
  // Pipeline Data Trace
  const [chunks, setChunks] = useState<string[]>([])
  const [embeddings, setEmbeddings] = useState<number[][]>([])
  const [queryVector, setQueryVector] = useState<number[]>([])
  const [retrievedContext, setRetrievedContext] = useState<ScoredChunk[]>([])
  const [responseText, setResponseText] = useState('')
  const [logs, setLogs] = useState<string[]>([])
  const [isCompleted, setIsCompleted] = useState(false)
  const [runningStep, setRunningStep] = useState(false)

  const logsEndRef = useRef<HTMLDivElement>(null)

  // Fetch Documents list
  const fetchDocs = async () => {
    try {
      const res = await fetch('/api/documents')
      if (res.ok) {
        const data = await res.json()
        setDocuments(data)
        if (data.length > 0 && !activeDocId) {
          setActiveDocId(data[0].id)
        }
      }
    } catch (err) {
      console.error('Failed to load documents', err)
    } finally {
      setLoadingDocs(false)
    }
  }

  useEffect(() => {
    fetchDocs()
  }, [])

  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [logs])

  // Save/Sync settings on change
  const syncSettings = async () => {
    try {
      await fetch('/api/rag/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_settings',
          settings: { chunkSize, chunkOverlap, kValue }
        })
      })
    } catch (err) {
      console.error('Settings sync failed', err)
    }
  }

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      syncSettings()
    }, 800)
    return () => clearTimeout(delayDebounce)
  }, [chunkSize, chunkOverlap, kValue])

  // Handle document upload
  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!uploadTitle || !uploadText) return
    setUploading(true)
    try {
      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: uploadTitle.endsWith('.txt') ? uploadTitle : `${uploadTitle}.txt`,
          fileSize: uploadText.length,
          textContent: uploadText,
        })
      })
      if (res.ok) {
        const newDoc = await res.json()
        setDocuments(prev => [newDoc, ...prev])
        setActiveDocId(newDoc.id)
        setUploadTitle('')
        setUploadText('')
        // Add log
        setLogs(prev => [...prev, `[System] Document "${newDoc.filename}" uploaded successfully.`])
      }
    } catch (err) {
      console.error(err)
    } finally {
      setUploading(false)
    }
  }

  // Handle document delete
  const handleDeleteDoc = async (id: string) => {
    if (!confirm('Are you sure you want to delete this document?')) return
    try {
      const res = await fetch(`/api/documents?id=${id}`, {
        method: 'DELETE'
      })
      if (res.ok) {
        setDocuments(prev => prev.filter(d => d.id !== id))
        if (activeDocId === id) {
          setActiveDocId('')
        }
        setLogs(prev => [...prev, `[System] Document deleted.`])
      }
    } catch (err) {
      console.error(err)
    }
  }

  // Reset Pipeline states
  const handleResetPipeline = () => {
    setCurrentNode('idle')
    setChunks([])
    setEmbeddings([])
    setQueryVector([])
    setRetrievedContext([])
    setResponseText('')
    setIsCompleted(false)
    setLogs([`[System] State Graph initialized. Ready to trigger steps.`])
  }

  // Node 1: Ingestion
  const executeIngest = async () => {
    if (!activeDocId) return
    setRunningStep(true)
    setLogs(prev => [...prev, `[Router] Supervisor routing to: Ingestion node`])
    try {
      const res = await fetch('/api/rag/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ingest',
          documentId: activeDocId,
        })
      })
      if (res.ok) {
        const data = await res.json()
        setChunks(data.chunks)
        setEmbeddings(data.embeddings)
        setCurrentNode('ingestion')
        setLogs(prev => [...prev, ...data.logs])
        fetchDocs() // reload counts
      }
    } catch (err: any) {
      setLogs(prev => [...prev, `[Error] Ingestion failed: ${err.message}`])
    } finally {
      setRunningStep(false)
    }
  }

  // Node 2: Retrieval
  const executeRetrieve = async () => {
    if (!activeDocId || !queryText) return
    setRunningStep(true)
    setLogs(prev => [...prev, `[Router] Supervisor routing to: Retrieval node`])
    try {
      const res = await fetch('/api/rag/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'retrieve',
          documentId: activeDocId,
          queryText,
        })
      })
      if (res.ok) {
        const data = await res.json()
        setQueryVector(data.queryVector)
        setRetrievedContext(data.retrievedContext)
        setCurrentNode('retrieval')
        setLogs(prev => [...prev, ...data.logs])
      } else {
        const data = await res.json()
        setLogs(prev => [...prev, `[Error] ${data.error}`])
      }
    } catch (err: any) {
      setLogs(prev => [...prev, `[Error] Retrieval failed: ${err.message}`])
    } finally {
      setRunningStep(false)
    }
  }

  // Node 3: Generation
  const executeGenerate = async () => {
    if (!queryText || retrievedContext.length === 0) return
    setRunningStep(true)
    setLogs(prev => [...prev, `[Router] Supervisor routing to: Generation node`])
    try {
      const res = await fetch('/api/rag/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          queryText,
          retrievedContext,
        })
      })
      if (res.ok) {
        const data = await res.json()
        setResponseText(data.responseText)
        setCurrentNode('generation')
        setLogs(prev => [...prev, ...data.logs])
        setIsCompleted(true)
      }
    } catch (err: any) {
      setLogs(prev => [...prev, `[Error] Generation failed: ${err.message}`])
    } finally {
      setRunningStep(false)
    }
  }

  const activeDoc = documents.find(d => d.id === activeDocId)

  return (
    <div>
      <Navbar />
      
      <main className="container main-content">
        <div style={{ marginBottom: '32px' }}>
          <h1 style={{ fontSize: '2.5rem', fontFamily: 'var(--font-display)', marginBottom: '8px' }}>
            RAG Multi-Agent <span style={{ background: 'var(--grad-primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Playground</span>
          </h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            Configure properties on the left, load copy-pasted texts, and click the steps of the visual graph to inspect raw calculations.
          </p>
        </div>

        <div className="playground-layout">
          
          {/* Left panel: parameters and settings */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="glass-panel">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', fontSize: '1.1rem' }}>
                <Settings size={18} style={{ color: 'var(--accent-indigo)' }} />
                <span>Hyperparameters</span>
              </h3>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span className="form-label">Chunk Size</span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--accent-cyan)', fontWeight: 'bold' }}>{chunkSize} chars</span>
                </div>
                <input
                  type="range"
                  min="100"
                  max="1000"
                  step="50"
                  value={chunkSize}
                  onChange={(e) => setChunkSize(Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--accent-indigo)' }}
                />
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span className="form-label">Chunk Overlap</span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--accent-cyan)', fontWeight: 'bold' }}>{chunkOverlap} chars</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="300"
                  step="10"
                  value={chunkOverlap}
                  onChange={(e) => setChunkOverlap(Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--accent-indigo)' }}
                />
              </div>

              <div className="form-group" style={{ marginBottom: '0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span className="form-label">Retrieval Limit (K)</span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--accent-cyan)', fontWeight: 'bold' }}>k = {kValue} chunks</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="1"
                  value={kValue}
                  onChange={(e) => setKValue(Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--accent-indigo)' }}
                />
              </div>
            </div>

            {/* Document Library List */}
            <div className="glass-panel">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', fontSize: '1.1rem' }}>
                <Database size={18} style={{ color: 'var(--accent-indigo)' }} />
                <span>Knowledge Bases</span>
              </h3>

              {loadingDocs ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading documents...</p>
              ) : documents.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No documents uploaded. Add one below!</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '160px', overflowY: 'auto', marginBottom: '16px' }}>
                  {documents.map((doc) => (
                    <div 
                      key={doc.id} 
                      onClick={() => {
                        setActiveDocId(doc.id)
                        handleResetPipeline()
                      }}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: activeDocId === doc.id ? 'rgba(99, 102, 241, 0.15)' : 'rgba(255,255,255,0.02)',
                        border: `1px solid ${activeDocId === doc.id ? 'var(--accent-indigo)' : 'var(--border-light)'}`,
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        transition: 'var(--transition-smooth)'
                      }}
                    >
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '170px' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 500, color: activeDocId === doc.id ? 'white' : 'var(--text-secondary)' }}>
                          {doc.filename}
                        </span>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {doc.chunkCount > 0 ? `${doc.chunkCount} active chunks` : 'Not processed'}
                        </div>
                      </div>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteDoc(doc.id)
                        }}
                        style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                        onMouseEnter={(e) => e.currentTarget.style.color = 'var(--accent-red)'}
                        onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Add document form */}
              <form onSubmit={handleUpload} style={{ borderTop: '1px solid var(--border-light)', paddingTop: '16px' }}>
                <span className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '10px' }}>
                  Upload Custom Text
                </span>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <input
                    type="text"
                    placeholder="Document Title (e.g. Newton Laws)"
                    className="form-input"
                    style={{ padding: '8px 12px', fontSize: '0.85rem' }}
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: '12px' }}>
                  <textarea
                    placeholder="Paste text contents here..."
                    className="form-input"
                    rows={3}
                    style={{ padding: '8px 12px', fontSize: '0.85rem', resize: 'vertical' }}
                    value={uploadText}
                    onChange={(e) => setUploadText(e.target.value)}
                    required
                  />
                </div>
                <button 
                  type="submit" 
                  className="btn btn-secondary btn-sm" 
                  style={{ width: '100%', display: 'flex', gap: '6px' }}
                  disabled={uploading}
                >
                  <Upload size={12} />
                  <span>{uploading ? 'Adding...' : 'Add Knowledge Document'}</span>
                </button>
              </form>
            </div>
          </div>

          {/* Right main area: Graph visualizer and interactive workflow */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            {/* Step visualizer card */}
            <div className="glass-panel">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px', fontSize: '1.1rem' }}>
                <Layers size={18} style={{ color: 'var(--accent-indigo)' }} />
                <span>Multi-Agent LangGraph Node Inspector</span>
              </h3>

              <div className="pipeline-container">
                
                {/* Visual workflow rows */}
                <div className="node-row">
                  
                  {/* Node 1: Ingestion */}
                  <div 
                    className="node-card glass-panel"
                    style={{
                      borderColor: currentNode === 'ingestion' ? 'var(--accent-cyan)' : 'var(--border-light)',
                      boxShadow: currentNode === 'ingestion' ? 'var(--shadow-glow-cyan)' : 'none',
                      background: currentNode === 'ingestion' ? 'rgba(6, 182, 212, 0.08)' : 'var(--bg-card)',
                      opacity: activeDocId ? 1 : 0.4
                    }}
                  >
                    <div className="node-header">
                      <div className="node-number" style={{ background: 'var(--accent-indigo)' }}>1</div>
                      <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Ingestion Agent</span>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                      Chunks text & creates numeric embedding vectors.
                    </p>
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%' }}
                      onClick={executeIngest}
                      disabled={!activeDocId || runningStep || currentNode !== 'idle'}
                    >
                      {currentNode !== 'idle' && currentNode !== 'ingestion' ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Check size={12} />
                          <span>Processed</span>
                        </div>
                      ) : (
                        <span>Run Ingestion</span>
                      )}
                    </button>
                  </div>

                  <div className={`node-connector ${currentNode === 'ingestion' ? 'active' : ''}`}></div>

                  {/* Node 2: Retrieval */}
                  <div 
                    className="node-card glass-panel"
                    style={{
                      borderColor: currentNode === 'retrieval' ? 'var(--accent-cyan)' : 'var(--border-light)',
                      boxShadow: currentNode === 'retrieval' ? 'var(--shadow-glow-cyan)' : 'none',
                      background: currentNode === 'retrieval' ? 'rgba(6, 182, 212, 0.08)' : 'var(--bg-card)',
                      opacity: chunks.length > 0 ? 1 : 0.4
                    }}
                  >
                    <div className="node-header">
                      <div className="node-number" style={{ background: 'var(--accent-cyan)' }}>2</div>
                      <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Retrieval Agent</span>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                      Calculates Cosine Sim metrics & matches top blocks.
                    </p>
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%' }}
                      onClick={executeRetrieve}
                      disabled={chunks.length === 0 || !queryText || runningStep || currentNode !== 'ingestion'}
                    >
                      {currentNode === 'generation' ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Check size={12} />
                          <span>Context Found</span>
                        </div>
                      ) : (
                        <span>Run Retrieval</span>
                      )}
                    </button>
                  </div>

                  <div className={`node-connector ${currentNode === 'retrieval' ? 'active' : ''}`} style={{ left: '570px' }}></div>

                  {/* Node 3: Generation */}
                  <div 
                    className="node-card glass-panel"
                    style={{
                      borderColor: currentNode === 'generation' ? 'var(--accent-cyan)' : 'var(--border-light)',
                      boxShadow: currentNode === 'generation' ? 'var(--shadow-glow-cyan)' : 'none',
                      background: currentNode === 'generation' ? 'rgba(6, 182, 212, 0.08)' : 'var(--bg-card)',
                      opacity: retrievedContext.length > 0 ? 1 : 0.4
                    }}
                  >
                    <div className="node-header">
                      <div className="node-number" style={{ background: 'var(--accent-purple)' }}>3</div>
                      <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Generation Agent</span>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                      Assembles the context prompt and calls Gemini LLM.
                    </p>
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%' }}
                      onClick={executeGenerate}
                      disabled={retrievedContext.length === 0 || runningStep || currentNode !== 'retrieval'}
                    >
                      {isCompleted ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Check size={12} />
                          <span>Synthesized</span>
                        </div>
                      ) : (
                        <span>Generate Answer</span>
                      )}
                    </button>
                  </div>

                </div>

              </div>

              {/* Status Alert for guide instruction */}
              <div style={{
                marginTop: '20px',
                padding: '12px 16px',
                background: 'rgba(99, 102, 241, 0.06)',
                border: '1px solid rgba(99, 102, 241, 0.15)',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                fontSize: '0.85rem'
              }}>
                <Info size={16} style={{ color: 'var(--accent-cyan)' }} />
                <span>
                  {currentNode === 'idle' && 'Step 1: Ingestion is waiting. Choose your settings and click "Run Ingestion" to generate embeddings.'}
                  {currentNode === 'ingestion' && 'Step 2: Chunks created! Enter a query inside the chat box below, and click "Run Retrieval" to run similarity search.'}
                  {currentNode === 'retrieval' && 'Step 3: Context chunks matched! Click "Generate Answer" to compile prompt context and call Gemini.'}
                  {currentNode === 'generation' && 'Workflow complete! You can click "Reset Pipeline" in the chat box to try a new question or modify settings.'}
                </span>
              </div>
            </div>

            {/* Step-by-Step Data Inspectors */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              
              {/* Ingestion Chunk Inspector */}
              <div className="glass-panel">
                <h4 style={{ fontSize: '0.95rem', marginBottom: '12px', color: 'var(--accent-cyan)' }}>
                  Ingested Chunk & Vector Database ({chunks.length} blocks)
                </h4>
                {chunks.length === 0 ? (
                  <div style={{ height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-light)', borderRadius: '8px', fontSize: '0.9rem' }}>
                    Awaiting node execution...
                  </div>
                ) : (
                  <div style={{ height: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {chunks.map((chk, idx) => (
                      <div key={idx} style={{ background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-light)', borderRadius: '6px', padding: '10px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
                          <span style={{ color: 'var(--accent-indigo)' }}>Chunk #{idx}</span>
                          <span style={{ color: 'var(--text-muted)' }}>Size: {chk.length} chars</span>
                        </div>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-primary)', marginBottom: '8px' }}>"{chk}"</p>
                        
                        {/* Vector visual */}
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Vector Representation (first 5 dimensions):</div>
                        <div className="vector-grid">
                          {(embeddings[idx] || [0,0,0,0,0]).map((num, i) => (
                            <div key={i} className="vector-cell">{num.toFixed(3)}</div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Retrieval Score Inspector */}
              <div className="glass-panel">
                <h4 style={{ fontSize: '0.95rem', marginBottom: '12px', color: 'var(--accent-cyan)' }}>
                  Similarity Scoring & Top K Context
                </h4>
                {retrievedContext.length === 0 ? (
                  <div style={{ height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-light)', borderRadius: '8px', fontSize: '0.9rem' }}>
                    Awaiting retrieval execution...
                  </div>
                ) : (
                  <div style={{ height: '180px', overflowY: 'auto' }}>
                    <div style={{ background: 'rgba(99, 102, 241, 0.05)', border: '1px solid rgba(99,102,241,0.2)', padding: '10px', borderRadius: '6px', marginBottom: '12px' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--accent-cyan)', marginBottom: '6px' }}>Query Embedding Vector (5D):</div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        {queryVector.map((val, i) => (
                          <div key={i} style={{ flexGrow: 1, textAlign: 'center', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-light)', padding: '4px', borderRadius: '4px', fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--accent-indigo)' }}>
                            {val.toFixed(3)}
                          </div>
                        ))}
                      </div>
                    </div>

                    <table className="chunks-table">
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Chunk #</th>
                          <th>Text Snippet</th>
                          <th>Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {retrievedContext.map((c, i) => (
                          <tr key={i}>
                            <td style={{ color: 'var(--accent-cyan)', fontWeight: 'bold' }}>#{i+1}</td>
                            <td>{c.chunkIndex}</td>
                            <td style={{ fontSize: '0.75rem' }}>"{c.content.substring(0, 50)}..."</td>
                            <td style={{ fontFamily: 'monospace', color: 'var(--accent-green)' }}>{c.score.toFixed(4)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>

            {/* Chat Box Playground */}
            <div className="glass-panel chat-window">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', marginBottom: '12px' }}>
                <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MessageSquare size={16} style={{ color: 'var(--accent-cyan)' }} />
                  <span>Interactive Chat Interface</span>
                </h4>
                <button 
                  onClick={handleResetPipeline} 
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                >
                  Reset Pipeline
                </button>
              </div>

              <div className="chat-messages">
                {activeDocId && (
                  <div className="message message-assistant" style={{ fontSize: '0.85rem', background: 'rgba(99, 102, 241, 0.05)' }}>
                    📚 Currently connected to knowledge base: <strong>{activeDoc?.filename}</strong>. Submit a question regarding its content!
                  </div>
                )}

                {queryText && currentNode !== 'idle' && (
                  <div className="message message-user">
                    {queryText}
                  </div>
                )}

                {retrievedContext.length > 0 && currentNode !== 'ingestion' && (
                  <div className="message message-assistant" style={{ background: 'rgba(6, 182, 212, 0.05)', border: '1px solid rgba(6,182,212,0.1)' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--accent-cyan)', marginBottom: '4px', textTransform: 'uppercase' }}>
                      Retrieved Context:
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem' }}>
                      {retrievedContext.map((c, i) => (
                        <div key={i} style={{ borderLeft: '2px solid var(--accent-indigo)', paddingLeft: '8px' }}>
                          <strong>Chunk #{c.chunkIndex}</strong>: {c.content}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {responseText && (
                  <div className="message message-assistant" style={{ position: 'relative' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--accent-purple)', marginBottom: '4px', textTransform: 'uppercase' }}>
                      Grounded Answer:
                    </div>
                    <p style={{ fontSize: '0.95rem' }}>{responseText}</p>
                  </div>
                )}
              </div>

              <div className="chat-input-area">
                <input
                  type="text"
                  placeholder="Ask a question about the uploaded text (e.g. What is RAG?)"
                  className="form-input"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  disabled={currentNode === 'generation' || chunks.length === 0}
                />
                <button
                  className="btn btn-primary"
                  onClick={executeRetrieve}
                  disabled={chunks.length === 0 || !queryText || currentNode !== 'ingestion' || runningStep}
                  style={{ padding: '0 20px' }}
                >
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>

            {/* Execution logs terminal */}
            <div className="glass-panel" style={{ padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Terminal size={14} style={{ color: 'var(--accent-green)' }} />
                <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  LangGraph Live Trace Stream
                </span>
              </div>
              <div className="inspect-raw" style={{ height: '140px' }}>
                {logs.map((lg, i) => (
                  <div key={i} style={{ marginBottom: '4px', color: lg.includes('[Error]') ? 'var(--accent-red)' : lg.includes('[Ingestion Sandbox]') || lg.includes('[Retrieval Sandbox]') || lg.includes('[Generation Sandbox]') ? 'var(--accent-yellow)' : '#34d399' }}>
                    {lg}
                  </div>
                ))}
                <div ref={logsEndRef} />
              </div>
            </div>

          </div>

        </div>
      </main>
    </div>
  )
}
