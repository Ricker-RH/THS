// src/App.jsx — 主应用组件（SPA 路由）
import { useState, useEffect } from 'react'
import './App.css'
import './reports.css'
import { getHealth } from './api/client.js'
import HomePage from './pages/HomePage.jsx'
import ChatPage from './pages/ChatPage.jsx'
import NewsPage from './pages/NewsPage.jsx'
import ReportPage from './pages/ReportPage.jsx'
import ReportsPage from './pages/ReportsPage.jsx'
import ResearchPage from './pages/ResearchPage.jsx'
import WritingPage from './pages/WritingPage.jsx'
import KnowledgePage from './pages/KnowledgePage.jsx'
import PromptPage from './pages/PromptPage.jsx'

function getAiStatus(health) {
  if (!health) return { label: '连接中…', color: 'var(--text-tertiary)' }
  if (health.mock_mode) return { label: 'Mock 模式', color: 'var(--warning)' }

  const provider = (health.provider || '').toLowerCase()
  const providerLabel = provider === 'xai'
    ? 'xAI'
    : provider === 'openai'
      ? 'OpenAI'
      : provider === 'kimi'
        ? 'Kimi'
        : (health.provider || 'AI')

  const suffix = health.native_web_search ? ' · web_search' : ''
  return { label: `${providerLabel}${suffix}`, color: 'var(--success)' }
}

const NAV_ITEMS = [
  { id: 'home',     label: '工作台总览',     icon: HomeIcon },
  { id: 'chat',     label: '智能问答',       icon: ChatIcon },
  { id: 'news',     label: '今日资讯',       icon: NewsIcon },
  { id: 'research', label: 'AI 调研',        icon: ResearchIcon },
  { id: 'reports',  label: '研报库',         icon: ReportsIcon },
  { id: 'report',   label: '研报解析',       icon: ReportIcon },
  { id: 'writing',  label: '自动写作',       icon: WritingIcon },
  { id: 'knowledge',label: '行业知识库',     icon: KnowledgeIcon },
  { id: 'prompt',   label: 'Prompt 工作台',  icon: PromptIcon },
]

const PAGE_TITLES = {
  home: '工作台总览', chat: '智能问答', news: '今日资讯',
  research: 'AI 调研', reports: '研报库', report: '研报解析', writing: '自动写作', knowledge: '行业知识库', prompt: 'Prompt 工作台',
}

function HomeIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 6.5L8 2l6 4.5V13.5a1 1 0 01-1 1H3a1 1 0 01-1-1V6.5z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/></svg> }
function ChatIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M14 9.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM5 9.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM11 9.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg> }
function NewsIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 4h10M3 7h8M3 10h6M3 13h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg> }
function ResearchIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.4"/><path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/><path d="M5 7h4M7 5v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg> }
function ReportsIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 2h7l3 3v9a1 1 0 01-1 1H3a1 1 0 01-1-1V3a1 1 0 011-1z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/><path d="M10 2v3h3" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/><path d="M5.5 7.5h5M5.5 9.5h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg> }
function ReportIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M9 2H4a1 1 0 00-1 1v10a1 1 0 001 1h8a1 1 0 001-1V6L9 2z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/><path d="M9 2v4h4" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/></svg> }
function WritingIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M11.5 2.5a1.5 1.5 0 012.12 2.12L5 13.25 2 14l.75-3L11.5 2.5z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/></svg> }
function KnowledgeIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4"/><path d="M8 6v1M8 9v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg> }
function PromptIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 4l6-2 6 2v8l-6 2-6-2V4z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/><path d="M8 2v12M2 4l6 2 6-2" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/></svg> }

export default function App() {
  const [page, setPage] = useState('home')
  const [health, setHealth] = useState(null)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    getHealth().then(h => setHealth(h)).catch(() => setHealth({ mock_mode: true }))
  }, [])

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  const handleNavigateToChat = ({ context, title }) => {
    // 跳转到问答页，并注入上下文
    setPage('chat')
    if (context) {
      sessionStorage.setItem('__reportContext', context)
      if (title) sessionStorage.setItem('__reportTitle', title)
    }
  }

  // 暴露全局导航函数（供 ReportsPage 等子页面调用）
  useEffect(() => {
    window.__navigateTo = (targetPage) => setPage(targetPage)
    return () => { delete window.__navigateTo }
  }, [])

  const renderPage = () => {
    const props = { showToast }
    switch (page) {
      case 'home':     return <HomePage {...props} />
      case 'chat':     return <ChatPage {...props} />
      case 'news':     return <NewsPage {...props} />
      case 'research': return <ResearchPage {...props} />
      case 'reports':  return <ReportsPage {...props} />
      case 'report':   return <ReportPage {...props} onNavigateToChat={handleNavigateToChat} />
      case 'writing':  return <WritingPage {...props} />
      case 'knowledge':return <KnowledgePage {...props} />
      case 'prompt':   return <PromptPage {...props} />
      default:         return <HomePage {...props} />
    }
  }

  const aiStatus = getAiStatus(health)

  return (
    <div className="app-layout">
      {/* 侧边栏 */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-eyebrow">Intelligence Workspace</div>
          <div className="sidebar-logo">iFind 智能投研</div>
          <div className="sidebar-subtitle">为机构研究流设计的 AI 工作台</div>
        </div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map(item => (
            <div
              key={item.id}
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => setPage(item.id)}
            >
              <item.icon />
              {item.label}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-status" style={{ color: aiStatus.color }}>
            <span className="sidebar-status-dot" />
            <span>{aiStatus.label}</span>
          </div>
          <div className="sidebar-status-meta">
            {health?.model || '正在检测模型配置'}
          </div>
        </div>
      </aside>

      {/* 主内容 */}
      <main className="main-area">
        <header className="page-header">
          <div className="page-header-main">
            <span className="page-title">{PAGE_TITLES[page]}</span>
            <span className="page-subtitle">研究、检索、生成在同一工作流中完成</span>
          </div>
          <div className="page-header-chip">
            <span className="page-header-chip-dot" />
            <span>{aiStatus.label}</span>
          </div>
        </header>
        <div className="page-content">
          {renderPage()}
        </div>
      </main>

      {/* Toast */}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
