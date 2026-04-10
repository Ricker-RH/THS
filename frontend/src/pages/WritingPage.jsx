// src/pages/WritingPage.jsx — 自动写作页（SSE 流式报告生成）
import { useState, useRef, useEffect } from 'react'

const TEMPLATES = [
  { id: '行业周报', label: '行业周报', desc: '覆盖本周政策/市场/公司动态' },
  { id: '公司深度', label: '公司深度', desc: '单公司深度研究与财务分析' },
]

const STEPS = [
  { id: 1, label: '检索数据' },
  { id: 2, label: '分析动态' },
  { id: 3, label: '撰写正文' },
  { id: 4, label: '生成报告' },
]

function renderMarkdown(text) {
  if (!text) return null
  const lines = text.split('\n')
  return lines.map((line, i) => {
    if (line.startsWith('# ')) return <h1 key={i} style={{ fontSize: 20, fontWeight: 700, margin: '16px 0 12px' }}>{line.slice(2)}</h1>
    if (line.startsWith('## ')) return <h2 key={i} style={{ fontSize: 16, fontWeight: 600, margin: '14px 0 8px' }}>{line.slice(3)}</h2>
    if (line.startsWith('### ')) return <h3 key={i} style={{ fontSize: 14, fontWeight: 600, margin: '12px 0 6px' }}>{line.slice(4)}</h3>
    if (line.startsWith('**') && line.endsWith('**')) return <p key={i} style={{ fontWeight: 600, margin: '6px 0' }}>{line.slice(2, -2)}</p>
    if (line.startsWith('- ')) return <li key={i} style={{ marginLeft: 16, margin: '4px 0' }}>{line.slice(2)}</li>
    if (line.match(/^\|.+\|$/)) return <p key={i} style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, color: 'var(--text-secondary)', margin: '4px 0' }}>{line}</p>
    if (line.startsWith('*') && line.endsWith('*')) return <p key={i} style={{ fontStyle: 'italic', color: 'var(--text-secondary)', margin: '4px 0' }}>{line.slice(1, -1)}</p>
    if (line.trim() === '') return <br key={i} />
    return <p key={i} style={{ margin: '4px 0', fontSize: 14 }}>{line}</p>
  })
}

export default function WritingPage({ showToast }) {
  const [template, setTemplate] = useState('行业周报')
  const [scope, setScope] = useState('新能源汽车/储能')
  const [generating, setGenerating] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [stepStatus, setStepStatus] = useState({})
  const [report, setReport] = useState('')
  const [reportId, setReportId] = useState(null)
  const reportRef = useRef(null)
  const esRef = useRef(null)

  const handleGenerate = async () => {
    setGenerating(true)
    setReport('')
    setReportId(null)
    setCurrentStep(0)
    setStepStatus({})
    const steps = {}
    STEPS.forEach(s => { steps[s.id] = 'pending' })

    try {
      const response = await fetch('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          template,
          scope,
          date_range: { start: '2024-09-09', end: '2024-09-15' },
        }),
      })

      const reader = response.body.getReader()
      const decoder = new TextDecoder()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const text = decoder.decode(value)
        const lines = text.split('\n').filter(l => l.startsWith('data: '))

        for (const line of lines) {
          const data = JSON.parse(line.slice(6))
          if (data.step !== undefined) {
            const stepId = typeof data.step === 'object' ? data.step.step : data.step
            const status = typeof data.step === 'object' ? data.step.status : 'ongoing'
            if (status === 'done') {
              steps[stepId] = 'done'
            } else if (status === 'ongoing') {
              steps[stepId] = 'active'
              setCurrentStep(stepId)
            }
            setStepStatus({ ...steps })
          }
          if (data.content) {
            setReport(prev => {
              const next = prev + data.content
              return next
            })
          }
          if (data.report_id) {
            setReportId(data.report_id)
          }
        }
      }

      showToast('报告生成完成')
    } catch (err) {
      showToast('生成失败：' + err.message)
    } finally {
      setGenerating(false)
    }
  }

  useEffect(() => {
    if (reportRef.current) {
      reportRef.current.scrollTop = reportRef.current.scrollHeight
    }
  }, [report])

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {/* 配置区 */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block', marginBottom: 8 }}>
              报告模板
            </label>
            <select className="input" value={template} onChange={e => setTemplate(e.target.value)} style={{ maxWidth: 200 }}>
              {TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div style={{ flex: 2, minWidth: 200 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block', marginBottom: 8 }}>
              研究范围
            </label>
            <input className="input" value={scope} onChange={e => setScope(e.target.value)} placeholder="如：新能源汽车、储能、光伏…" />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button
              className="btn btn-primary btn-lg"
              onClick={handleGenerate}
              disabled={generating || !scope.trim()}
              style={{ height: 44, padding: '0 28px', whiteSpace: 'nowrap' }}
            >
              {generating ? '生成中…' : '一键生成报告'}
            </button>
          </div>
        </div>
      </div>

      {/* 进度区 */}
      {(generating || Object.keys(stepStatus).length > 0) && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 16 }}>
            生成进度
          </div>
          <div className="step-progress">
            {STEPS.map(s => {
              const status = stepStatus[s.id] || 'pending'
              return (
                <div key={s.id} className="step-item">
                  <div className={`step-dot ${status}`}>
                    {status === 'done' ? '✓' : s.id}
                  </div>
                  <span className={`step-label ${status}`}>{s.label}</span>
                  {status === 'active' && (
                    <div className="skeleton" style={{ width: 80, height: 12, marginLeft: 8 }} />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 报告预览 */}
      {(report || generating) && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>报告预览</span>
            {reportId && (
              <button className="btn btn-secondary btn-sm" onClick={() => showToast('导出功能 Phase 2 实现')}>
                导出 Word
              </button>
            )}
          </div>
          <div
            ref={reportRef}
            style={{
              padding: '24px 28px',
              maxHeight: '60vh',
              overflowY: 'auto',
              fontSize: 14,
              lineHeight: 1.75,
            }}
            className="markdown-content"
          >
            {renderMarkdown(report)}
          </div>
        </div>
      )}

      {/* 空状态 */}
      {!report && !generating && (
        <div className="empty-state" style={{ marginTop: 40 }}>
          <WritingIcon />
          <p>点击「一键生成报告」，AI 将自动完成：</p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
            {['数据检索', '市场分析', '报告撰写', '审核输出'].map((s, i) => (
              <span key={i} className="tag tag-blue">{s}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function WritingIcon() {
  return <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M34 10l4 4-22 22-6 2 2-6L34 10z"/>
    <path d="M28 16l4 4"/>
    <path d="M14 34h20"/>
  </svg>
}
