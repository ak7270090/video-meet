import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'

const API = 'http://localhost:8000'

export default function Report() {
  const { meetId } = useParams()
  const navigate   = useNavigate()
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchReport() {
      try {
        const res  = await fetch(`${API}/meeting/${meetId}/report`)
        const data = await res.json()
        setReport(data)
      } catch {}
      setLoading(false)
    }
    fetchReport()
    const interval = setInterval(fetchReport, 5000)
    return () => clearInterval(interval)
  }, [meetId])

  function duration() {
    if (!report?.created_at || !report?.ended_at) return '—'
    const secs = Math.round((new Date(report.ended_at) - new Date(report.created_at)) / 1000)
    const m = Math.floor(secs / 60), s = secs % 60
    return `${m}m ${s}s`
  }

  if (loading) return <div style={styles.center}><p>Loading report...</p></div>
  if (!report)  return <div style={styles.center}><p>Report not found.</p></div>

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Meeting Report</h1>
          <p style={styles.meta}>Meet ID: <b>{meetId}</b> &nbsp;·&nbsp; Duration: <b>{duration()}</b></p>
        </div>
        <button onClick={() => navigate('/')} style={styles.homeBtn}>New Meeting</button>
      </div>

      <div style={styles.content}>

        {/* Summary */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Meeting Summary</h2>
          {report.summary
            ? <pre style={styles.summaryText}>{report.summary}</pre>
            : <p style={styles.empty}>Summary is being generated... refresh in a moment.</p>}
        </section>

        {/* Full Transcript */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Full Transcript</h2>
          {report.transcript.length === 0
            ? <p style={styles.empty}>No transcript recorded.</p>
            : <div style={styles.transcriptBox}>
                {report.transcript.map((l, i) => (
                  <div key={i} style={styles.transcriptLine}>
                    <span style={styles.speaker}>{l.speaker}</span>
                    <span style={styles.ts}>{l.timestamp}</span>
                    <p style={styles.lineText}>{l.text}</p>
                  </div>
                ))}
              </div>}
        </section>

        {/* Grammar Reports */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Grammar Analysis — Per Participant</h2>
          {report.grammar.length === 0
            ? <p style={styles.empty}>Grammar report is being generated...</p>
            : <div style={styles.grammarGrid}>
                {report.grammar.map((g, i) => (
                  <div key={i} style={styles.grammarCard}>
                    <h3 style={styles.participantName}>{g.participant}</h3>
                    <pre style={styles.grammarText}>{g.report}</pre>
                  </div>
                ))}
              </div>}
        </section>

      </div>
    </div>
  )
}

const styles = {
  page:           { minHeight: '100vh', background: '#0f1117' },
  header:         { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '24px 40px', borderBottom: '1px solid #21262d', background: '#161b22' },
  title:          { fontSize: 24, fontWeight: 700, color: '#f0f6fc' },
  meta:           { fontSize: 13, color: '#8b949e', marginTop: 4 },
  homeBtn:        { background: '#238636', color: '#fff' },
  content:        { maxWidth: 900, margin: '0 auto', padding: '32px 24px', display: 'flex', flexDirection: 'column', gap: 32 },
  section:        { background: '#161b22', border: '1px solid #30363d', borderRadius: 12, padding: 24 },
  sectionTitle:   { fontSize: 16, fontWeight: 600, color: '#f0f6fc', marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid #21262d' },
  summaryText:    { fontSize: 14, color: '#cdd9e5', lineHeight: 1.8, whiteSpace: 'pre-wrap', fontFamily: 'inherit' },
  transcriptBox:  { display: 'flex', flexDirection: 'column', gap: 10 },
  transcriptLine: { background: '#0f1117', borderRadius: 8, padding: 12 },
  speaker:        { fontWeight: 600, fontSize: 12, color: '#58a6ff' },
  ts:             { fontSize: 11, color: '#484f58', marginLeft: 8 },
  lineText:       { fontSize: 14, color: '#cdd9e5', marginTop: 4, lineHeight: 1.5 },
  grammarGrid:    { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: 16 },
  grammarCard:    { background: '#0f1117', borderRadius: 10, padding: 16, border: '1px solid #21262d' },
  participantName:{ fontSize: 14, fontWeight: 600, color: '#58a6ff', marginBottom: 12 },
  grammarText:    { fontSize: 13, color: '#cdd9e5', lineHeight: 1.8, whiteSpace: 'pre-wrap', fontFamily: 'inherit' },
  empty:          { color: '#484f58', fontSize: 13 },
  center:         { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' },
}
