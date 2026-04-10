// src/pages/ChatPage.jsx — 智能问答页（Retrieval-First架构）
// 支持：模式标识、引用来源、免责声明
import { useState, useRef, useEffect, useCallback } from 'react'
import { marked } from 'marked'
import { chatStreamTokens, submitFeedback } from '../api/client.js'

// ══════════════════════════════════════════════
// Markdown 渲染配置
// ══════════════════════════════════════════════
marked.setOptions({
  breaks: true,
  gfm: true,
})

function renderMarkdown(text) {
  if (!text) return ''
  const html = marked.parse(text)
  return html
}

// ══════════════════════════════════════════════
// 模式标识组件
// ══════════════════════════════════════════════
function ModeBadge({ mode, config }) {
  if (!mode || !config) return null
  
  return (
    <div style={{
      ...styles.modeBadge,
      background: config.bgColor,
      borderColor: config.color,
    }}>
      <span style={{ fontSize: 12, marginRight: 4 }}>{config.icon}</span>
      <span style={{ ...styles.modeBadgeText, color: config.color }}>
        {config.badge}
      </span>
      <span style={styles.modeDesc}>{config.description}</span>
    </div>
  )
}

// ══════════════════════════════════════════════
// 免责声明组件
// ══════════════════════════════════════════════
function Disclaimer({ mode, text }) {
  if (!text) return null
  
  const bgColors = {
    platform_rag: '#f0f9ff',
    web_enhanced: '#fffbeb',
    general: '#f5f5f7'
  }
  
  const borderColors = {
    platform_rag: '#bae6fd',
    web_enhanced: '#fcd34d',
    general: '#d1d1d6'
  }
  
  return (
    <div style={{
      ...styles.disclaimer,
      background: bgColors[mode] || bgColors.general,
      borderColor: borderColors[mode] || borderColors.general,
    }}>
      <span style={{ fontSize: 12, marginRight: 6 }}>⚠️</span>
      <span style={styles.disclaimerText}>{text}</span>
    </div>
  )
}

// ══════════════════════════════════════════════
// 引用来源面板（紧凑内联版 - 不占额外空间）
// ══════════════════════════════════════════════
function CitationPanel({ citations, mode }) {
  if (!citations?.length || mode === 'general') return null
  
  const [expanded, setExpanded] = useState(false)
  
  const typeConfig = {
    financial: { label: '📊', color: '#d97706' },
    news:      { label: '📰', color: '#059669' },
    report:    { label: '📑', color: '#0071e3' },
    industry:  { label: '🏭', color: '#7c3aed' },
    policy:    { label: '📋', color: '#dc2626' },
    web:       { label: '🔗', color: '#f5a623' },
  }
  
  // 网络来源优先显示（联网搜索更重要）
  const webCitations = citations.filter(c => c.id?.startsWith('W'))
  const platformCitations = citations.filter(c => !c.id?.startsWith('W'))
  
  // 紧凑的一行引用
  const renderCompactCitation = (c, i) => {
    const cfg = typeConfig[c.type] || typeConfig.web
    const title = c.title || '未命名来源'
    
    return (
      <span key={i} style={styles.citationTag}>
        {cfg.label}
        {c.url ? (
          <a 
            href={c.url} 
            target="_blank" 
            rel="noopener noreferrer"
            style={{ ...styles.citationTagText, color: cfg.color }}
          >
            {title.length > 20 ? title.slice(0, 20) + '...' : title}
          </a>
        ) : (
          <span style={{ ...styles.citationTagText, color: '#9ca3af' }}>
            {title.length > 15 ? title.slice(0, 15) + '...' : title}
          </span>
        )}
      </span>
    )
  }
  
  return (
    <div style={styles.citationPanelCompact}>
      <button 
        style={styles.citationToggle}
        onClick={() => setExpanded(!expanded)}
      >
        <span style={styles.citationToggleIcon}>{expanded ? '▼' : '▶'}</span>
        <span>引用来源</span>
        <span style={styles.citationCount}>{citations.length}</span>
      </button>
      
      {expanded ? (
        // 展开模式
        <div style={styles.citationExpanded}>
          {webCitations.length > 0 && (
            <div style={styles.citationGroup}>
              <span style={{ fontSize: 10, color: '#f5a623', marginRight: 8 }}>🔍 网络</span>
              {webCitations.map((c, i) => renderCompactCitation(c, i))}
            </div>
          )}
          {platformCitations.length > 0 && (
            <div style={styles.citationGroup}>
              <span style={{ fontSize: 10, color: '#6b7280', marginRight: 8 }}>📂 平台</span>
              {platformCitations.map((c, i) => renderCompactCitation(c, i))}
            </div>
          )}
        </div>
      ) : (
        // 折叠模式：只显示数量
        <div style={styles.citationCollapsed}>
          {citations.slice(0, 3).map((c, i) => renderCompactCitation(c, i))}
          {citations.length > 3 && (
            <span style={{ fontSize: 10, color: '#9ca3af' }}>+{citations.length - 3}</span>
          )}
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════
// 单条消息（增强版，支持模式标识 + 反馈按钮 + 引用内联）
// ══════════════════════════════════════════════
function Message({ msg, isStreaming, modeConfig, sessionId, onFeedback, citations }) {
  if (msg.role === 'user') {
    return (
      <div style={styles.userMessageRow}>
        <div style={styles.userMessageBubble}>
          {msg.content}
        </div>
      </div>
    )
  }

  // AI 消息
  return (
    <div style={styles.aiMessageRow}>
      <div style={styles.aiAvatar}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
            stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
      <div style={styles.aiMessageContent}>
        {/* 模式标识 */}
        {msg.mode && <ModeBadge mode={msg.mode} config={modeConfig} />}
        
        {/* 免责声明 */}
        {msg.disclaimer && <Disclaimer mode={msg.mode} text={msg.disclaimer} />}
        
        {/* 消息内容 */}
        <div
          style={styles.aiMessageBubble}
          className="markdown-content"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
        />
        
        {isStreaming && <span style={styles.cursor} />}
        
        {/* 引用来源（内联，紧凑显示） */}
        {!isStreaming && citations?.length > 0 && (
          <CitationPanel citations={citations} mode={msg.mode} />
        )}
        
        {/* 反馈按钮（仅完成的回答显示） */}
        {!isStreaming && msg.role === 'assistant' && (
          <FeedbackButtons 
            sessionId={sessionId} 
            messageIndex={msg.index}
            onFeedback={onFeedback}
          />
        )}
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════
// 反馈按钮组件
// ══════════════════════════════════════════════
function FeedbackButtons({ sessionId, messageIndex, onFeedback }) {
  const [state, setState] = useState(null) // null | 'up' | 'down' | 'submitted'
  
  const handleFeedback = async (rating) => {
    if (state) return
    setState(rating)
    
    try {
      await submitFeedback({
        session_id: sessionId,
        message_index: messageIndex,
        rating,
      })
      setState('submitted')
      onFeedback?.({ rating, sessionId, messageIndex })
    } catch (err) {
      console.error('[Feedback] 提交失败:', err)
      setState(null)
    }
  }
  
  if (state === 'submitted') {
    return (
      <div style={styles.feedbackSubmitted}>
        ✅ 感谢您的反馈
      </div>
    )
  }
  
  return (
    <div style={styles.feedbackRow}>
      <span style={styles.feedbackLabel}>回答是否有用？</span>
      <button 
        style={{ ...styles.feedbackBtn, ...(state === 'up' ? styles.feedbackBtnActive : {}) }}
        onClick={() => handleFeedback('up')}
        title="回答准确，有帮助"
      >
        👍 有帮助
      </button>
      <button 
        style={{ ...styles.feedbackBtn, ...(state === 'down' ? styles.feedbackBtnActiveDown : {}) }}
        onClick={() => handleFeedback('down')}
        title="回答有误，需要改进"
      >
        👎 有问题
      </button>
    </div>
  )
}

// ══════════════════════════════════════════════
// 状态指示器（增强版）
// ══════════════════════════════════════════════
function StatusIndicator({ status, mode }) {
  if (!status) return null
  
  const modeLabels = {
    platform_rag: '🔷 深度分析中',
    web_enhanced: '🔍 联网搜索中',
    general: '⚪ 研究中'
  }
  
  return (
    <div style={styles.statusRow}>
      <div style={styles.statusDot} />
      <span style={styles.statusText}>
        {status}
        {mode && <span style={{ marginLeft: 8, opacity: 0.7 }}>{modeLabels[mode]}</span>}
      </span>
    </div>
  )
}

// ══════════════════════════════════════════════
// 示例问题区
// ══════════════════════════════════════════════
function ExamplePrompts({ onSelect }) {
  const prompts = [
    { icon: '📈', q: '宁德时代2024年三季度毛利率分析' },
    { icon: '🚗', q: '比亚迪10月销量点评' },
    { icon: '🔋', q: '储能行业政策解读与产业链机会' },
    { icon: '💰', q: '碳酸锂价格走势与成本传导分析' },
    { icon: '🍎', q: '苹果公司Q1财报分析' },  // 测试通用模式
    { icon: '🌍', q: '美联储降息对A股影响' },  // 测试通用模式
  ]
  return (
    <div style={styles.exampleContainer}>
      <p style={styles.exampleTitle}>可以问我这些</p>
      <div style={styles.exampleGrid}>
        {prompts.map((p, i) => (
          <button key={i} style={styles.exampleChip} onClick={() => onSelect(p.q)}>
            <span style={{ marginRight: 6 }}>{p.icon}</span>
            {p.q}
          </button>
        ))}
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════
// 主组件
// ══════════════════════════════════════════════
export default function ChatPage({ showToast }) {
  const [query, setQuery] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [citations, setCitations] = useState([])
  const [sessionId, setSessionId] = useState(null)
  const [status, setStatus] = useState('')
  const [currentMode, setCurrentMode] = useState(null)
  const [modeConfig, setModeConfig] = useState(null)
  const [disclaimer, setDisclaimer] = useState('')
  const [abortController, setAbortController] = useState(null)

  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

  // 滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, loading])

  // 自动调整 textarea 高度
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + 'px'
    }
  }, [query])

  // 读取研报上下文（从研报解析页跳转而来）
  useEffect(() => {
    const reportContext = sessionStorage.getItem('__reportContext')
    const reportTitle = sessionStorage.getItem('__reportTitle')
    if (reportContext) {
      // 清空上下文（防止重复注入）
      sessionStorage.removeItem('__reportContext')
      sessionStorage.removeItem('__reportTitle')
      // 注入系统消息
      setMessages([{
        role: 'system',
        content: `${reportContext}\n\n请基于以上研报摘要回答用户问题。`,
      }])
      // 显示提示
      setTimeout(() => {
        if (reportTitle) {
          document.querySelector('.page-title')?.nextSibling?.querySelector?.('[class*="textarea"]')?.focus?.()
        }
      }, 100)
    }
  }, [])

  // ═══ 发送消息 ═══
  const handleSend = useCallback(async () => {
    const q = query.trim()
    if (!q || loading) return

    setQuery('')
    setLoading(true)
    setCitations([])
    setCurrentMode(null)
    setModeConfig(null)
    setDisclaimer('')
    setStatus('正在连接…')
    textareaRef.current && (textareaRef.current.style.height = 'auto')

    // 添加用户消息
    setMessages(prev => [...prev, { role: 'user', content: q }])

    // 添加占位 AI 消息（用于流式更新）
    const assistantId = Date.now()
    setMessages(prev => [...prev, { id: assistantId, role: 'assistant', content: '' }])

    let accumulated = ''
    let finalMode = null
    let finalModeConfig = null
    let finalDisclaimer = ''
    let finalCitations = []

    try {
      await chatStreamTokens({
        query: q,
        session_id: sessionId,
        onToken(token) {
          accumulated += token
          // 流式更新 AI 消息内容
          setMessages(prev => prev.map(m =>
            m.id === assistantId 
              ? { ...m, content: accumulated, mode: finalMode, disclaimer: finalDisclaimer } 
              : m
          ))
        },
        onStatus({ status: s, message }) {
          if (s === 'session') setSessionId(prev => prev || message?.session_id)
          else setStatus(message || s)
        },
        onMode({ mode, config, reason, stats }) {
          // 接收到模式决定
          finalMode = mode
          finalModeConfig = config
          setCurrentMode(mode)
          setModeConfig(config)
          console.log(`[ChatPage] 模式: ${mode}, 原因: ${reason}`)
        },
        onDone({ mode, config, citations: c = [], disclaimer: d }) {
          finalMode = mode
          finalModeConfig = config
          finalCitations = c
          finalDisclaimer = d
          
          setCurrentMode(mode)
          setModeConfig(config)
          setCitations(c)
          setDisclaimer(d)
          setLoading(false)
          setStatus('')
          
          // 更新最终消息
          setMessages(prev => prev.map(m =>
            m.id === assistantId 
              ? { ...m, mode, disclaimer: d } 
              : m
          ))
        },
        onError(err) {
          setLoading(false)
          setStatus('')
          showToast?.('请求失败：' + err)
        },
      })
    } catch (err) {
      setLoading(false)
      setStatus('')
      showToast?.('连接失败：' + err.message)
    }
  }, [query, loading, sessionId, showToast])

  // 停止生成
  const handleStop = useCallback(() => {
    if (abortController) {
      abortController.abort()
      setLoading(false)
      setStatus('')
    }
  }, [abortController])

  // 回车发送（Shift+Enter 换行）
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div style={styles.page}>
      {/* ═══ 对话区（居中，最大宽度）═══ */}
      <div style={styles.chatContainer}>

        {/* 消息列表 */}
        <div style={styles.messagesArea}>
          {messages.length === 0 && (
            <ExamplePrompts onSelect={setQuery} />
          )}

          {messages.map((msg, i) => (
            <Message
              key={i}
              msg={{ ...msg, index: i }}
              isStreaming={loading && i === messages.length - 1 && msg.role === 'assistant'}
              modeConfig={modeConfig}
              sessionId={sessionId}
              onFeedback={() => {}}
              citations={i === messages.length - 1 ? citations : []}
            />
          ))}

          {loading && messages[messages.length - 1]?.role !== 'assistant' && (
            <StatusIndicator status={status} mode={currentMode} />
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* ═══ 置底输入区 ═══ */}
        <div style={styles.inputArea}>
          <div style={styles.inputWrapper}>
            <textarea
              ref={textareaRef}
              className="chat-textarea"
              placeholder="输入问题，Shift+Enter 换行，Enter 发送…"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              disabled={loading}
            />
            <div style={styles.inputActions}>
              {loading ? (
                <button style={styles.stopBtn} onClick={handleStop} title="停止生成">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                    <rect x="2" y="2" width="10" height="10" rx="2"/>
                  </svg>
                </button>
              ) : (
                <button
                  style={{ ...styles.sendBtn, opacity: query.trim() ? 1 : 0.4 }}
                  onClick={handleSend}
                  disabled={!query.trim()}
                  title="发送 (Enter)"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M12 19V5M5 12l7-7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
              )}
            </div>
          </div>
          <p style={styles.inputHint}>
            AI 助手会犯错，请核查重要信息。
          </p>
        </div>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════
// 样式
// ══════════════════════════════════════════════
const styles = {
  page: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: 'transparent',
  },
  chatContainer: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    maxWidth: 920,
    margin: '0 auto',
    width: '100%',
    padding: '0 12px 8px',
  },
  messagesArea: {
    flex: 1,
    overflowY: 'auto',
    padding: '8px 0 28px',
    display: 'flex',
    flexDirection: 'column',
    gap: 0,
  },
  userMessageRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginBottom: 28,
    padding: '0 8px',
  },
  userMessageBubble: {
    background: 'linear-gradient(180deg, #1677ff 0%, #1061d7 100%)',
    color: '#fff',
    borderRadius: 22,
    borderBottomRightRadius: 8,
    padding: '14px 18px',
    fontSize: 14.5,
    lineHeight: 1.6,
    maxWidth: '72%',
    wordBreak: 'break-word',
    fontFamily: 'var(--font-sans)',
    boxShadow: '0 16px 34px rgba(16, 97, 215, 0.2)',
  },
  aiMessageRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 14,
    marginBottom: 28,
    padding: '0 8px',
  },
  aiAvatar: {
    width: 34,
    height: 34,
    borderRadius: 12,
    background: 'linear-gradient(135deg, #10233f 0%, #1c5fd4 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 2,
    boxShadow: '0 12px 24px rgba(15, 23, 42, 0.12)',
  },
  aiMessageContent: {
    flex: 1,
    minWidth: 0,
    paddingTop: 2,
  },
  aiMessageBubble: {
    fontSize: 14.5,
    lineHeight: 1.82,
    color: 'var(--text-primary)',
    fontFamily: 'var(--font-sans)',
    background: 'rgba(255,255,255,0.72)',
    border: '1px solid var(--border)',
    borderRadius: 24,
    padding: '18px 20px',
    boxShadow: '0 14px 34px rgba(15, 23, 42, 0.05)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
  },
  cursor: {
    display: 'inline-block',
    width: 2,
    height: 18,
    background: 'var(--accent)',
    marginLeft: 2,
    verticalAlign: 'text-bottom',
    animation: 'blink 1s step-end infinite',
  },
  // 模式标识样式
  modeBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 12px',
    borderRadius: 999,
    border: '1px solid',
    marginBottom: 12,
    fontFamily: 'var(--font-sans)',
    background: 'rgba(255,255,255,0.82)',
    boxShadow: '0 8px 18px rgba(15, 23, 42, 0.04)',
  },
  modeBadgeText: {
    fontSize: 12,
    fontWeight: 600,
  },
  modeDesc: {
    fontSize: 11,
    color: '#6b7280',
    marginLeft: 4,
  },
  // 免责声明样式
  disclaimer: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 6,
    padding: '12px 14px',
    borderRadius: 16,
    border: '1px solid',
    marginBottom: 12,
    fontFamily: 'var(--font-sans)',
  },
  disclaimerText: {
    fontSize: 12,
    color: '#4b5563',
    lineHeight: 1.5,
  },
  statusRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 24,
    padding: '0 8px',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    background: 'var(--accent)',
    animation: 'pulse 1.5s ease-in-out infinite',
    flexShrink: 0,
  },
  statusText: {
    fontSize: 13,
    color: 'var(--text-tertiary)',
    fontFamily: 'var(--font-sans)',
  },
  exampleContainer: {
    textAlign: 'center',
    padding: '44px 0 20px',
  },
  exampleTitle: {
    fontSize: 13,
    color: 'var(--text-tertiary)',
    marginBottom: 18,
    fontFamily: 'var(--font-sans)',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  exampleGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  exampleChip: {
    background: 'rgba(255,255,255,0.76)',
    border: '1px solid var(--border)',
    borderRadius: 999,
    padding: '9px 14px',
    fontSize: 12.5,
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    fontFamily: 'var(--font-sans)',
    transition: 'all 0.18s ease',
    display: 'flex',
    alignItems: 'center',
    boxShadow: '0 10px 22px rgba(15, 23, 42, 0.04)',
  },
  inputArea: {
    padding: '8px 0 18px',
    flexShrink: 0,
  },
  inputWrapper: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 8,
    background: 'rgba(255,255,255,0.78)',
    border: '1px solid var(--border)',
    borderRadius: 24,
    padding: '10px 10px 10px 18px',
    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
    boxShadow: '0 18px 40px rgba(15, 23, 42, 0.06)',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
  },
  inputActions: {
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    background: 'linear-gradient(180deg, #1677ff 0%, #1061d7 100%)',
    color: '#fff',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
    flexShrink: 0,
    boxShadow: '0 14px 24px rgba(16, 97, 215, 0.24)',
  },
  stopBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    background: '#f87171',
    color: '#fff',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  inputHint: {
    fontSize: 11,
    color: 'var(--text-placeholder)',
    textAlign: 'center',
    marginTop: 10,
    fontFamily: 'var(--font-sans)',
  },
  citationPanel: {
    borderTop: '1px solid var(--border-light)',
    padding: '16px 4px',
    flexShrink: 0,
  },
  citationHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  citationTitle: {
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--text-tertiary)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    fontFamily: 'var(--font-sans)',
  },
  citationCount: {
    background: 'var(--bg-tertiary)',
    color: 'var(--text-secondary)',
    borderRadius: 10,
    padding: '1px 7px',
    fontSize: 11,
    fontWeight: 600,
    fontFamily: 'var(--font-sans)',
  },
  citationSection: {
    marginBottom: 12,
  },
  citationSectionTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: '#6b7280',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  citationCard: {
    borderLeft: '3px solid var(--accent)',
    background: 'var(--bg-secondary)',
    borderRadius: '0 8px 8px 0',
    padding: '8px 12px',
    marginBottom: 8,
    fontFamily: 'var(--font-sans)',
  },
  citationText: {
    fontSize: 12.5,
    color: 'var(--text-secondary)',
    lineHeight: 1.6,
  },
  citationDate: {
    fontSize: 10,
    color: '#9ca3af',
    marginTop: 4,
  },
  noCitationNotice: {
    padding: '12px',
    background: '#f5f5f7',
    borderRadius: 8,
    textAlign: 'center',
  },
  // 引用链接样式
  citationLink: {
    color: '#0071e3',
    textDecoration: 'none',
    cursor: 'pointer',
  },
  // 紧凑引用面板样式
  citationPanelCompact: {
    marginTop: 14,
    paddingTop: 14,
    borderTop: '1px solid var(--border-light)',
  },
  citationToggle: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    color: '#6b7280',
    fontFamily: 'var(--font-sans)',
    padding: 0,
  },
  citationToggleIcon: {
    fontSize: 10,
    color: '#9ca3af',
  },
  citationExpanded: {
    marginTop: 10,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  citationCollapsed: {
    marginTop: 8,
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  citationGroup: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  citationTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    background: 'rgba(248,250,252,0.92)',
    borderRadius: 999,
    padding: '4px 10px',
    fontSize: 11,
    border: '1px solid var(--border-light)',
  },
  citationTagText: {
    textDecoration: 'none',
    fontFamily: 'var(--font-sans)',
  },
  // 反馈按钮样式
  feedbackRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingTop: 14,
    borderTop: '1px solid var(--border-light)',
  },
  feedbackLabel: {
    fontSize: 12,
    color: '#9ca3af',
    marginRight: 4,
  },
  feedbackBtn: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-light)',
    borderRadius: 6,
    padding: '4px 10px',
    fontSize: 12,
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    fontFamily: 'var(--font-sans)',
  },
  feedbackBtnActive: {
    background: '#d1fae5',
    borderColor: '#059669',
    color: '#059669',
  },
  feedbackBtnActiveDown: {
    background: '#fee2e2',
    borderColor: '#dc2626',
    color: '#dc2626',
  },
  feedbackSubmitted: {
    fontSize: 12,
    color: '#059669',
    marginTop: 12,
    paddingTop: 12,
    borderTop: '1px solid var(--border-light)',
  },
}
