import { useState, useEffect, useCallback, useRef } from 'react'

const API = 'http://localhost:8080'

function truncate(hash, len = 14) {
  if (!hash || hash === '0') return hash
  return hash.slice(0, len) + '…'
}

function timeAgo(ts) {
  const diff = (Date.now() - new Date(ts)) / 1000
  if (diff < 60) return `${Math.floor(diff)}d lalu`
  if (diff < 3600) return `${Math.floor(diff / 60)}m lalu`
  return `${Math.floor(diff / 3600)}j lalu`
}

// ─── Toast ───────────────────────────────────────────────────────────────────

function Toast({ message, type, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500)
    return () => clearTimeout(t)
  }, [onClose])
  return <div className={`toast toast-${type}`}>{message}</div>
}

// ─── Block Card ───────────────────────────────────────────────────────────────

function BlockCard({ block, isLatest }) {
  const [open, setOpen] = useState(false)
  const txs = Array.isArray(block.data) ? block.data : []
  const isGenesis = block.index === 0

  return (
    <div
      className={`block-card${isGenesis ? ' genesis' : ''}${isLatest ? ' latest' : ''}`}
      onClick={() => setOpen(o => !o)}
    >
      <div className="block-header">
        <span className="block-index">#{block.index}</span>
        <div className="block-badges">
          {isGenesis && <span className="badge badge-genesis">GENESIS</span>}
          {isLatest && !isGenesis && <span className="badge badge-latest">LATEST</span>}
        </div>
      </div>

      <div className="block-field">
        <span className="field-label">Hash</span>
        <span className="field-value hash-value">{truncate(block.hash)}</span>
      </div>
      <div className="block-field">
        <span className="field-label">Prev</span>
        <span className="field-value hash-prev">{truncate(block.previousHash)}</span>
      </div>

      <div className="block-meta">
        <span>Nonce: <strong>{block.nonce}</strong></span>
        <span>{txs.length} tx</span>
      </div>
      <div className="block-time">{timeAgo(block.timestamp)}</div>

      {open && (
        <div className="block-detail">
          <div className="detail-section">
            <span className="field-label">Full Hash</span>
            <div className="hash-full">{block.hash}</div>
          </div>
          <div className="detail-section">
            <span className="field-label">Prev Hash</span>
            <div className="hash-full dim">{block.previousHash}</div>
          </div>
          {txs.length > 0 && (
            <div className="detail-section">
              <span className="field-label">Transaksi</span>
              {txs.map((tx, i) => (
                <div key={i} className="tx-row">
                  <span className="tx-from">{tx.from || 'SYSTEM'}</span>
                  <span className="tx-arrow">→</span>
                  <span className="tx-to">{tx.to}</span>
                  <span className="tx-amt">{tx.amount} koin</span>
                </div>
              ))}
            </div>
          )}
          {!Array.isArray(block.data) && (
            <div className="detail-section">
              <span className="field-label">Data</span>
              <div className="hash-full dim">{JSON.stringify(block.data)}</div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Chain View ───────────────────────────────────────────────────────────────

function ChainView({ chain }) {
  const ref = useRef(null)
  const prevLen = useRef(0)

  useEffect(() => {
    if (chain.length > prevLen.current && ref.current) {
      ref.current.scrollTo({ left: ref.current.scrollWidth, behavior: 'smooth' })
    }
    prevLen.current = chain.length
  }, [chain.length])

  if (!chain.length) {
    return <div className="chain-empty">Memuat blockchain…</div>
  }

  return (
    <div className="chain-scroll" ref={ref}>
      {chain.map((block, i) => (
        <div key={block.index} className="chain-item">
          <BlockCard block={block} isLatest={i === chain.length - 1} />
          {i < chain.length - 1 && (
            <div className="chain-connector">
              <div className="conn-line" />
              <div className="conn-arrow">▶</div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ─── Transaction Form ─────────────────────────────────────────────────────────

function TransactionForm({ onNotify, onRefresh }) {
  const [form, setForm] = useState({ from: '', to: '', amount: '' })
  const [busy, setBusy] = useState(false)

  const set = key => e => setForm(p => ({ ...p, [key]: e.target.value }))

  const submit = async e => {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await fetch(`${API}/transaction`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      }).then(r => r.json())
      if (res.error) throw new Error(res.error)
      onNotify(`✓ Transaksi ${form.from} → ${form.to} ditambahkan!`, 'success')
      setForm({ from: '', to: '', amount: '' })
      onRefresh()
    } catch (err) {
      onNotify(`✗ ${err.message}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="panel">
      <h3 className="panel-title">Kirim Transaksi</h3>
      <form onSubmit={submit}>
        <input placeholder="Dari  (e.g. alice)" value={form.from} onChange={set('from')} required />
        <input placeholder="Ke    (e.g. bob)" value={form.to} onChange={set('to')} required />
        <input
          type="number" min="1"
          placeholder="Jumlah koin"
          value={form.amount} onChange={set('amount')} required
        />
        <button className="btn btn-cyan" disabled={busy}>
          {busy ? 'Mengirim…' : '→ Kirim Transaksi'}
        </button>
      </form>
    </div>
  )
}

// ─── Mine Panel ───────────────────────────────────────────────────────────────

function MinePanel({ pending, onNotify, onRefresh }) {
  const [miner, setMiner] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)

  const mine = async () => {
    if (!miner.trim()) return onNotify('Masukkan nama miner!', 'error')
    if (pending.length === 0) return onNotify('Tidak ada transaksi pending.', 'error')
    setBusy(true)
    setResult(null)
    try {
      const res = await fetch(`${API}/mine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ miner }),
      }).then(r => r.json())
      if (res.error) throw new Error(res.error)
      setResult(res.block)
      onNotify(`⛏ Block #${res.block.index} di-mine! Nonce: ${res.block.nonce}`, 'success')
      onRefresh()
    } catch (err) {
      onNotify(`✗ ${err.message}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="panel">
      <h3 className="panel-title">Mine Block</h3>
      <div className="pending-badge-row">
        <span className={`pending-badge${pending.length > 0 ? ' active' : ''}`}>
          {pending.length}
        </span>
        <span className="pending-label"> transaksi menunggu di-mine</span>
      </div>
      <input
        placeholder="Nama miner (reward address)"
        value={miner}
        onChange={e => setMiner(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && mine()}
      />
      <button
        className={`btn btn-amber${busy ? ' pulsing' : ''}`}
        onClick={mine}
        disabled={busy}
      >
        {busy ? '⛏ Mining…' : '⛏ Mine Block!'}
      </button>
      {result && (
        <div className="mine-result">
          <div className="mine-ok">Block #{result.index} berhasil ✓</div>
          <div className="mine-meta">Nonce: {result.nonce} · Difficulty: 2</div>
          <div className="mine-hash">{result.hash}</div>
        </div>
      )}
    </div>
  )
}

// ─── Balance Panel ────────────────────────────────────────────────────────────

function BalancePanel() {
  const [addr, setAddr] = useState('')
  const [balance, setBalance] = useState(null)
  const [busy, setBusy] = useState(false)

  const check = async () => {
    if (!addr.trim()) return
    setBusy(true)
    try {
      const res = await fetch(`${API}/balance/${addr.trim()}`).then(r => r.json())
      setBalance(res.balance)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="panel">
      <h3 className="panel-title">Cek Saldo</h3>
      <div className="balance-row">
        <input
          placeholder="Alamat  (e.g. alice)"
          value={addr}
          onChange={e => { setAddr(e.target.value); setBalance(null) }}
          onKeyDown={e => e.key === 'Enter' && check()}
          style={{ marginBottom: 0 }}
        />
        <button className="btn btn-outline" onClick={check} disabled={busy}>
          {busy ? '…' : 'Cek'}
        </button>
      </div>
      {balance !== null && (
        <div className="balance-result">
          <div className="balance-addr">{addr}</div>
          <div className="balance-amount">
            {balance} <span className="balance-unit">koin</span>
          </div>
        </div>
      )}
      <div className="quick-wallets">
        <span className="field-label">Quick:</span>
        {['alice', 'bob', 'charlie'].map(a => (
          <button key={a} className="quick-btn" onClick={() => { setAddr(a); setBalance(null) }}>
            {a}
          </button>
        ))}
      </div>
    </div>
  )
}

// ─── Pending List ─────────────────────────────────────────────────────────────

function PendingList({ pending }) {
  return (
    <div className="panel">
      <h3 className="panel-title">Pending Transactions ({pending.length})</h3>
      {pending.length === 0
        ? <p className="dim" style={{ fontSize: 13 }}>Tidak ada transaksi pending</p>
        : (
          <div className="pending-list">
            {pending.map((tx, i) => (
              <div key={i} className="pending-item">
                <span className="tx-from">{tx.from || 'SYSTEM'}</span>
                <span className="tx-arrow">→</span>
                <span className="tx-to">{tx.to}</span>
                <span className="tx-amt">{tx.amount} koin</span>
                <span className="tx-status">⏳ pending</span>
              </div>
            ))}
          </div>
        )}
    </div>
  )
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [chain, setChain] = useState([])
  const [pending, setPending] = useState([])
  const [valid, setValid] = useState(true)
  const [node, setNode] = useState('…')
  const [toast, setToast] = useState(null)
  const [tick, setTick] = useState(null)

  const fetchData = useCallback(async () => {
    try {
      const [chainRes, pendingRes] = await Promise.all([
        fetch(`${API}/chain`).then(r => r.json()),
        fetch(`${API}/pending`).then(r => r.json()),
      ])
      setChain(chainRes.chain || [])
      setValid(chainRes.isValid)
      setNode(chainRes.node || '?')
      setPending(pendingRes.pending || [])
      setTick(new Date().toLocaleTimeString('id-ID'))
    } catch {
      setNode('offline')
    }
  }, [])

  useEffect(() => {
    fetchData()
    const t = setInterval(fetchData, 5000)
    return () => clearInterval(t)
  }, [fetchData])

  const totalTx = chain.reduce((s, b) => s + (Array.isArray(b.data) ? b.data.length : 0), 0)

  return (
    <div className="app">

      {/* ── Header ── */}
      <header className="header">
        <div className="header-left">
          <span className="logo-icon">⛓</span>
          <span className="logo-text">Blockchain Explorer</span>
        </div>
        <div className="header-right">
          <span className="pill pill-node">Node: {node}</span>
          <span className={`pill ${valid ? 'pill-valid' : 'pill-invalid'}`}>
            {valid ? '✓ Valid' : '✗ Invalid'}
          </span>
          {tick && <span className="tick-time">refresh {tick}</span>}
        </div>
      </header>

      {/* ── Stats ── */}
      <div className="statsbar">
        {[
          { label: 'Blocks', value: chain.length },
          { label: 'Total Transaksi', value: totalTx },
          { label: 'Pending', value: pending.length, glow: pending.length > 0 },
          { label: 'Difficulty', value: 2 },
          { label: 'Nodes', value: 3 },
        ].map((s, i, arr) => (
          <div key={s.label} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <div className="stat">
              <span className={`stat-val${s.glow ? ' amber-glow' : ''}`}>{s.value}</span>
              <span className="stat-lbl">{s.label}</span>
            </div>
            {i < arr.length - 1 && <div className="stat-div" />}
          </div>
        ))}
      </div>

      {/* ── Chain visualization ── */}
      <section className="section">
        <div className="section-title">
          Blockchain
          <span className="section-hint"> · klik blok untuk detail</span>
        </div>
        <ChainView chain={chain} />
      </section>

      {/* ── Action panels ── */}
      <section className="section">
        <div className="action-grid">
          <TransactionForm onNotify={(m, t) => setToast({ m, t })} onRefresh={fetchData} />
          <MinePanel pending={pending} onNotify={(m, t) => setToast({ m, t })} onRefresh={fetchData} />
          <BalancePanel />
        </div>
      </section>

      {/* ── Pending ── */}
      <section className="section">
        <PendingList pending={pending} />
      </section>

      {toast && (
        <Toast message={toast.m} type={toast.t} onClose={() => setToast(null)} />
      )}
    </div>
  )
}
