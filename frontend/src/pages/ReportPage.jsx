// src/pages/ReportPage.jsx — 研报解析页（从研报库选择 或 上传 PDF）
import { useState, useRef, useCallback, useEffect } from 'react'
import { uploadPDF } from '../api/client.js'
import { getAllReports, getReportById } from '../mock/reportsData.js'

// ─── 指标行组件 ───
function MetricRow({ metric, value, change }) {
  const isPositive = change?.startsWith('+')
  const isNegative = change?.includes('-') && !isPositive && change !== '—'
  return (
    <tr>
      <td style={{ fontWeight: 500 }}>{metric}</td>
      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{value}</td>
      <td style={{ color: isPositive ? 'var(--error)' : isNegative ? '#34c759' : 'var(--text-secondary)', fontWeight: 500 }}>
        {change || '—'}
      </td>
    </tr>
  )
}

// ─── 引用块组件 ───
function QuoteBlock({ text, source }) {
  return (
    <blockquote style={{
      borderLeft: '3px solid var(--accent)',
      padding: '8px 14px',
      background: 'rgba(0,113,227,0.05)',
      borderRadius: '0 8px 8px 0',
      margin: '8px 0',
      fontSize: 13,
      color: 'var(--text-secondary)',
      lineHeight: 1.6,
    }}>
      <div style={{ marginBottom: 4, color: 'var(--text-tertiary)', fontSize: 11 }}>{source}</div>
      {text}
    </blockquote>
  )
}

// ─── PDF 原文预览区 ───
function PDFTextPreview({ text, pages }) {
  const [expanded, setExpanded] = useState(false)
  if (!text) return null
  const displayText = expanded ? text : text.slice(0, 800)
  const isLong = text.length > 800
  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10 }}>
        📄 PDF 原文提取
        <span style={{ fontWeight: 400, marginLeft: 8, fontSize: 12, color: 'var(--text-tertiary)' }}>
          {pages ? `${pages} 页` : ''} · {text.length} 字
        </span>
      </div>
      <div style={{
        background: 'var(--bg-tertiary)', borderRadius: 10, padding: 16,
        fontFamily: 'monospace', fontSize: 12, lineHeight: 1.8,
        color: 'var(--text-secondary)', maxHeight: expanded ? 'none' : 200,
        overflow: 'hidden', position: 'relative',
      }}>
        <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{displayText}</pre>
        {isLong && !expanded && (
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 60, background: 'linear-gradient(transparent, var(--bg-tertiary))' }} />
        )}
      </div>
      {isLong && (
        <button onClick={() => setExpanded(!expanded)} style={{
          marginTop: 8, padding: '6px 14px', border: '1px solid var(--border)',
          borderRadius: 8, background: 'transparent', cursor: 'pointer',
          fontSize: 12, color: 'var(--accent)', fontWeight: 500,
        }}>
          {expanded ? '收起 ↑' : '展开全部 ↓'}
        </button>
      )}
    </div>
  )
}

// ─── PDF 上传区 ───
function PDFUpload({ onUpload, loading }) {
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef(null)
  const handleDrop = useCallback((e) => {
    e.preventDefault(); setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file && file.type === 'application/pdf') onUpload(file)
  }, [onUpload])
  const handleChange = (e) => {
    const file = e.target.files[0]
    if (file) onUpload(file)
  }
  return (
    <div>
      <div
        onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        style={{
          border: `2px dashed ${isDragging ? 'var(--accent)' : 'var(--border)'}`,
          borderRadius: 16, padding: '48px 24px', textAlign: 'center',
          cursor: 'pointer', background: isDragging ? 'rgba(0,113,227,0.05)' : 'transparent',
          transition: 'all 0.2s', marginBottom: 16,
        }}
      >
        <input ref={inputRef} type="file" accept="application/pdf" onChange={handleChange} style={{ display: 'none' }} />
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div className="spinner" style={{ width: 32, height: 32 }} />
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>正在解析 PDF，请稍候…</p>
          </div>
        ) : (
          <>
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="var(--text-tertiary)" strokeWidth="1.5" style={{ marginBottom: 16 }}>
              <path d="M28 4H12a4 4 0 0 0-4 4v32a4 4 0 0 0 4 4h24a4 4 0 0 0 4-4V16L28 4z"/>
              <polyline points="28 4 28 16 40 16"/>
              <path d="M24 28v8M20 32l4 4 4-4" stroke="var(--accent)" strokeWidth="2"/>
            </svg>
            <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 8px' }}>
              {isDragging ? '松开以上传' : '拖拽 PDF 文件到这里'}
            </p>
            <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: 0 }}>
              或点击选择文件 · 支持 PDF 格式，最大 20MB
            </p>
          </>
        )}
      </div>
      <p style={{ fontSize: 12, color: 'var(--text-tertiary)', textAlign: 'center', margin: 0 }}>
        支持券商研报、公司公告、财务报表等 PDF 文档
      </p>
    </div>
  )
}

// ─── 研报库选择弹窗 ───
function ReportPickerModal({ onClose, onSelect }) {
  const reports = getAllReports()
  const [search, setSearch] = useState('')
  const [activeType, setActiveType] = useState('全部')
  const types = ['全部', '深度报告', '财报点评', '行业周报', '策略报告']

  const filtered = reports.filter(r => {
    const matchType = activeType === '全部' || r.type === activeType
    const matchSearch = !search || r.title.includes(search) || (r.company || '').includes(search) || (r.code || '').includes(search)
    return matchType && matchSearch
  })

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(2px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={onClose}>
      <div style={{ background: 'var(--bg-primary)', borderRadius: 14, width: '100%', maxWidth: 700, maxHeight: '80vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
        {/* 弹窗头部 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 20px', borderBottom: '1px solid var(--border)' }}>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>选择研报</h2>
            <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>从研报库选择一份研报进行解析</p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', color: 'var(--text-tertiary)', padding: 4, lineHeight: 1, borderRadius: 6, transition: 'all 0.15s' }}
            onMouseOver={e => e.target.style.background = 'var(--bg-secondary)'}
            onMouseOut={e => e.target.style.background = 'none'}>×</button>
        </div>

        {/* 搜索 */}
        <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)' }}>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索研报标题、公司或代码..."
            style={{ width: '100%', padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 14, outline: 'none', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
          />
        </div>

        {/* 类型筛选 */}
        <div style={{ display: 'flex', gap: 6, padding: '10px 20px', flexWrap: 'wrap', borderBottom: '1px solid var(--border)' }}>
          {types.map(t => (
            <button key={t} onClick={() => setActiveType(t)} style={{
              padding: '4px 12px', border: '1px solid', borderRadius: 20, fontSize: 12,
              cursor: 'pointer', transition: 'all 0.15s', fontFamily: 'inherit',
              borderColor: activeType === t ? 'var(--accent)' : 'var(--border)',
              background: activeType === t ? 'var(--accent)' : 'transparent',
              color: activeType === t ? 'white' : 'var(--text-secondary)',
              fontWeight: activeType === t ? 600 : 400,
            }}>{t}</button>
          ))}
        </div>

        {/* 列表 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 20px' }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-tertiary)' }}>没有找到匹配的研报</div>
          ) : filtered.map(r => (
            <div key={r.id} onClick={() => { onSelect(r); onClose(); }}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '12px 14px', borderRadius: 10, cursor: 'pointer', transition: 'background 0.15s', marginBottom: 4 }}
              onMouseOver={e => e.currentTarget.style.background = 'var(--bg-secondary)'}
              onMouseOut={e => e.currentTarget.style.background = 'transparent'}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                  {r.type && <span style={{ fontSize: 11, fontWeight: 600, padding: '1px 8px', background: 'rgba(0,113,227,0.08)', color: 'var(--accent)', borderRadius: 4 }}>{r.type}</span>}
                  {r.rating && <span style={{ fontSize: 11, fontWeight: 600, padding: '1px 8px', background: r.rating_change === '上调' ? '#e8f5e9' : r.rating_change === '下调' ? '#ffebee' : 'var(--bg-tertiary)', color: r.rating_change === '上调' ? '#2e7d32' : r.rating_change === '下调' ? '#c62828' : 'var(--text-secondary)', borderRadius: 4 }}>{r.rating}</span>}
                  {r.rating_change && <span style={{ fontSize: 11, color: r.rating_change === '上调' ? '#2e7d32' : '#c62828' }}>{r.rating_change === '上调' ? '↑' : '↓'}</span>}
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2, lineHeight: 1.4 }}>{r.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{r.author} · {r.date}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{r.source_name}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── 解析结果展示 ───
function ParsedResult({ report, result, onClear, onAsk }) {
  return (
    <div>
      {/* 头部信息 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>
            {report.company_name || report.company || '研报'}（{report.code || ''}）
          </h1>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
            {report.industry && <span className="tag tag-blue">{report.industry}</span>}
            <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>{report.period || report.date}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {report.tags?.slice(0, 3).map(tag => <span key={tag} className="tag tag-gray">{tag}</span>)}
        </div>
      </div>

      {/* 解析来源说明 */}
      {report._source === 'library' && (
        <div style={{ padding: '10px 14px', background: 'rgba(0,113,227,0.06)', border: '1px solid rgba(0,113,227,0.2)', borderRadius: 8, fontSize: 13, color: 'var(--accent)', marginBottom: 16 }}>
          📚 来自研报库：{report.title}
        </div>
      )}
      {report._source === 'pdf' && (
        <div style={{ padding: '10px 14px', background: 'rgba(0,113,227,0.06)', border: '1px solid rgba(0,113,227,0.2)', borderRadius: 8, fontSize: 13, color: 'var(--accent)', marginBottom: 16 }}>
          📄 来源：{report._fileName || '本地 PDF 文件'}
        </div>
      )}

      {/* Tab */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16, borderBottom: '1px solid var(--border-light)', paddingBottom: 0 }}>
        {[['核心指标', 'metrics'], ['关键结论', 'highlights'], ['引用原文', 'quotes']].map(([label, id]) => (
          <button key={id} style={{ padding: '8px 16px', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 13.5, color: 'var(--text-secondary)', borderBottom: '2px solid transparent', marginBottom: -1 }}>
            {label}
          </button>
        ))}
      </div>

      {/* 核心指标 */}
      <div className="card" style={{ marginBottom: 16, padding: 0, overflow: 'hidden' }}>
        <table className="data-table">
          <thead><tr><th>指标</th><th>数值</th><th>变化</th></tr></thead>
          <tbody>
            {(report.key_metrics || result?.key_metrics || []).map((m, i) => <MetricRow key={i} {...m} />)}
          </tbody>
        </table>
      </div>

      {/* 关键结论 */}
      <div className="card" style={{ marginBottom: 16 }}>
        {(report.core_conclusions || report.highlights || []).map((h, i) => (
          <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 12 }}>
            <span style={{ color: 'var(--accent)', fontSize: 16, lineHeight: '22px', flexShrink: 0 }}>●</span>
            <span style={{ fontSize: 14, lineHeight: 1.6 }}>{h}</span>
          </div>
        ))}
        {(report.risk_factors || report.risks || []).length > 0 && (
          <>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--error)', marginTop: 20, marginBottom: 10 }}>风险提示</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(report.risk_factors || report.risks || []).map(r => <span key={r} className="tag" style={{ background: '#ffebee', color: '#c62828' }}>{r}</span>)}
            </div>
          </>
        )}
      </div>

      {/* 引用原文 */}
      <div>
        {(report.quotes || []).map((q, i) => <QuoteBlock key={i} text={q.text} source={q.source} />)}
        {!(report.quotes || []).length && (
          <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: 40 }}>暂无引用数据</div>
        )}
      </div>

      {/* PDF 原文预览（PDF上传时有） */}
      {result?.text && <PDFTextPreview text={result.text} pages={result.pages} />}

      {/* 追问 */}
      <div style={{ marginTop: 24, padding: '16px', background: 'rgba(0,113,227,0.05)', borderRadius: 12, border: '1px solid rgba(0,113,227,0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)', marginBottom: 4 }}>对这份研报有疑问？</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>基于研报解析结果，继续追问更多细节</div>
        </div>
        <button onClick={onAsk} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
          </svg>
          追问研报
        </button>
      </div>
    </div>
  )
}

// ─── 主组件 ───
export default function ReportPage({ showToast, onNavigateToChat }) {
  const [loading, setLoading] = useState(false)
  const [pdfFile, setPdfFile] = useState(null)
  const [pdfResult, setPdfResult] = useState(null)
  const [selectedReport, setSelectedReport] = useState(null) // 从研报库选中的
  const [showPicker, setShowPicker] = useState(false)
  const [error, setError] = useState(null)

  // 从研报库跳转过来时，读取预选研报
  useEffect(() => {
    const saved = sessionStorage.getItem('__selectedReport')
    if (saved) {
      try {
        const report = JSON.parse(saved)
        setSelectedReport(report)
        sessionStorage.removeItem('__selectedReport')
        if (report.title) showToast?.(`已加载：${report.title.slice(0, 30)}`)
      } catch {}
    }
  }, [])

  // 注册全局问答函数
  useState(() => {
    window.__askAboutReport = (reportResult) => {
      const context = `【研报解析结果】
公司：${reportResult.company_name || '未知'}（${reportResult.code || '未知代码'}）
行业：${reportResult.industry || '未知'}
报告摘要：${reportResult.summary || ''}
关键指标：${(reportResult.key_metrics || []).map(m => `${m.metric} ${m.value} ${m.change || ''}`).join('；')}
核心结论：${(reportResult.core_conclusions || reportResult.highlights || []).join('；')}
`
      if (onNavigateToChat) {
        onNavigateToChat({ context, title: `${reportResult.company_name || '研报'}问答` })
      }
    }
  })

  // 从研报库选择
  const handleSelectFromLibrary = (report) => {
    const enriched = { ...report, _source: 'library' }
    setSelectedReport(enriched)
    setPdfFile(null)
    setPdfResult(null)
    setError(null)
    showToast(`已加载：${report.title.slice(0, 30)}`)
  }

  // PDF 上传
  const handlePDFUpload = async (file) => {
    setPdfFile(file)
    setPdfResult(null)
    setSelectedReport(null)
    setError(null)
    setLoading(true)
    try {
      const res = await uploadPDF(file)
      if (res.success) {
        setPdfResult(res)
        const enriched = {
          company_name: res.company_name || res.file,
          code: res.code || '',
          industry: res.industry || '',
          _source: 'pdf',
          _fileName: file.name,
          key_metrics: res.key_metrics || [],
          core_conclusions: res.summary ? [res.summary] : [],
          highlights: res.highlights || [],
          quotes: [],
          risk_factors: res.risk_factors || [],
        }
        setSelectedReport(enriched)
        showToast(`PDF 解析完成：${file.name}`)
      } else {
        setError(res.error || '解析失败')
        showToast(res.error || '解析失败')
      }
    } catch (err) {
      setError(err.message)
      showToast('上传失败：' + err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleClear = () => {
    setSelectedReport(null)
    setPdfFile(null)
    setPdfResult(null)
    setError(null)
  }

  const handleAsk = () => {
    if (!selectedReport) return
    window.__askAboutReport(selectedReport)
  }

  const hasResult = selectedReport && (selectedReport._source === 'pdf' || selectedReport.core_conclusions?.length || selectedReport.highlights?.length || selectedReport.key_metrics?.length)

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {/* 顶部标题 */}
      <div className="page-header">
        <h1 className="page-title">研报解析</h1>
        <p className="page-subtitle">从研报库选择研报，或上传本地 PDF 文件进行智能解析</p>
      </div>

      {/* 两个入口 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        {/* 入口 A：从研报库选择 */}
        <div className="card" style={{ cursor: 'pointer', transition: 'all 0.2s' }} onClick={() => setShowPicker(true)}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(0,113,227,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2">
                <path d="M4 19.5A2.5 2.5 0 016.5 17H20"/>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/>
              </svg>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>从研报库选择</div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>浏览同花顺研报数据库</div>
            </div>
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            从研报库中选择一份研报，系统自动提取核心指标、关键结论与投资建议
          </div>
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
            <span style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>选择研报 →</span>
          </div>
        </div>

        {/* 入口 B：上传 PDF */}
        <div className="card" style={{ cursor: 'pointer', transition: 'all 0.2s' }} onClick={() => document.getElementById('pdf-upload-input')?.click()}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(0,113,227,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="12" y1="18" x2="12" y2="12"/>
                <line x1="9" y1="15" x2="15" y2="15"/>
              </svg>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>上传 PDF 文件</div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>支持本地研报、公告</div>
            </div>
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            上传本地 PDF 研报，系统智能解析财务数据、核心观点与风险提示
          </div>
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
            <span style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>上传文件 →</span>
          </div>
        </div>
      </div>

      {/* PDF 上传（隐藏入口，真正通过上面卡片触发） */}
      <div style={{ display: 'none' }}>
        <input
          id="pdf-upload-input"
          type="file"
          accept="application/pdf"
          onChange={e => { const f = e.target.files?.[0]; if (f) handlePDFUpload(f); e.target.value = '' }}
        />
      </div>

      {/* PDF 拖拽上传区（作为显式补充） */}
      <div style={{ marginBottom: 24 }}>
        <PDFUpload onUpload={handlePDFUpload} loading={loading} />
      </div>

      {/* 已选文件提示 */}
      {pdfFile && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'var(--bg-tertiary)', borderRadius: 10, marginBottom: 16 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
          </svg>
          <span style={{ fontSize: 13, flex: 1 }}>{pdfFile.name}</span>
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{(pdfFile.size / 1024 / 1024).toFixed(2)} MB</span>
          <button onClick={handleClear} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: 'var(--text-tertiary)', padding: 2, lineHeight: 1 }}>×</button>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="skeleton" style={{ height: 28, width: '50%' }} />
          <div className="skeleton" style={{ height: 200 }} />
          <div className="skeleton" style={{ height: 120 }} />
        </div>
      )}

      {/* 错误 */}
      {error && !loading && (
        <div className="card" style={{ textAlign: 'center', padding: '32px', color: 'var(--error)' }}>{error}</div>
      )}

      {/* 解析结果 */}
      {hasResult && !loading && (
        <ParsedResult
          report={selectedReport}
          result={pdfResult}
          onClear={handleClear}
          onAsk={handleAsk}
        />
      )}

      {/* 空状态 */}
      {!hasResult && !loading && !error && (
        <div style={{ textAlign: 'center', padding: '48px 20px' }}>
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="var(--text-tertiary)" strokeWidth="1.5" style={{ margin: '0 auto 16px', display: 'block', opacity: 0.4 }}>
            <path d="M28 4H12a4 4 0 0 0-4 4v32a4 4 0 0 0 4 4h24a4 4 0 0 0 4-4V16L28 4z"/>
            <polyline points="28 4 28 16 40 16"/>
            <line x1="16" y1="24" x2="32" y2="24"/>
            <line x1="16" y1="32" x2="26" y2="32"/>
          </svg>
          <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>选择研报或上传 PDF 开始解析</p>
          <p style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>系统将提取核心指标、关键结论与风险提示</p>
        </div>
      )}

      {/* 研报库选择弹窗 */}
      {showPicker && (
        <ReportPickerModal
          onClose={() => setShowPicker(false)}
          onSelect={handleSelectFromLibrary}
        />
      )}
    </div>
  )
}
