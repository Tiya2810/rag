'use client'

import React, { useEffect, useState } from 'react'
import { useSession, signOut } from 'next-auth/react'
import { Activity, Cpu, Database, HardDrive, LogOut, Terminal } from 'lucide-react'

export default function Navbar() {
  const { data: session } = useSession()
  const [hasGemini, setHasGemini] = useState(false)

  useEffect(() => {
    // Simple fetch or check to update connection indicators (simulated based on env or basic endpoint check)
    // For local display, we inspect if custom env parameters are present (mocked here or checked via simple fetch)
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/rag/pipeline', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'check_env' })
        })
        const data = await res.json()
        setHasGemini(!!data.hasGeminiKey)
      } catch {
        // Fallback
        setHasGemini(false)
      }
    }
    // We will build a simple environmental config query in pipeline API or keep it simulated
    // Let's call the endpoint
    checkStatus()
  }, [])

  return (
    <nav className="navbar-blur">
      <div className="container nav-wrapper">
        {/* Logo */}
        <a href="/" style={{ textDecoration: 'none' }} className="logo">
          <Terminal size={22} style={{ color: 'var(--accent-cyan)' }} />
          <span>Learn<span style={{ color: 'var(--accent-indigo)' }}>RAG</span></span>
        </a>

        {/* Indicators for educational inspection */}
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div className="connection-pill">
            <Database size={12} style={{ color: 'var(--accent-green)' }} />
            <span>SQLite</span>
            <div className="indicator-dot online"></div>
          </div>

          <div className="connection-pill">
            <Cpu size={12} style={{ color: hasGemini ? 'var(--accent-green)' : 'var(--accent-yellow)' }} />
            <span>Gemini API</span>
            <div className={`indicator-dot ${hasGemini ? 'online' : 'offline'}`}></div>
          </div>
          
          <div className="connection-pill">
            <HardDrive size={12} style={{ color: 'var(--accent-yellow)' }} />
            <span>Vector Store</span>
            <div className="indicator-dot offline"></div>
          </div>
        </div>

        {/* Authentication Links */}
        <div className="nav-links">
          {session ? (
            <>
              <a href="/dashboard" className="nav-link" style={{ fontWeight: 600 }}>
                Playground Dashboard
              </a>
              <button
                onClick={() => signOut({ callbackUrl: '/' })}
                className="btn btn-secondary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <LogOut size={14} />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <a href="/login" className="nav-link">
                Sign In
              </a>
              <a href="/register" className="btn btn-primary btn-sm">
                Get Started
              </a>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}
