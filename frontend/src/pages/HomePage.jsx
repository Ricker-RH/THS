// src/pages/HomePage.jsx — 工作台总览
import { useState, useEffect } from 'react'
import { getNews, getHealth } from '../api/client.js'

function getAiModeCard(health) {
  if (!health) {
    return { value: '连接中…', sub: '正在检测模型与联网能力' }
  }

  if (health.mock_mode) {
    return { value: 'Mock', sub: '本地演示 / 无真实模型' }
  }

  const provider = (health.provider || '').toLowerCase()
  const providerLabel = provider === 'xai'
    ? 'xAI'
    : provider === 'openai'
      ? 'OpenAI'
      : provider === 'kimi'
        ? 'Kimi'
        : (health.provider || 'AI')

  const modelLabel = health.model || 'unknown'
  const sub = health.native_web_search
    ? `${modelLabel} · 原生 web_search`
    : `${modelLabel} · 在线推理`

  return { value: providerLabel, sub }
}

export default function HomePage({ showToast }) {
  const [newsCount, setNewsCount] = useState(0)
  const [categories, setCategories] = useState({})
  const [latestNews, setLatestNews] = useState([])
  const [health, setHealth] = useState(null)

  useEffect(() => {
    getNews({ limit: 5 }).then(res => {
      setNewsCount(res.items?.length || 0)
      setCategories(res.categories || {})
      setLatestNews(res.items?.slice(0, 3) || [])
    }).catch(() => {})
    getHealth().then(h => setHealth(h)).catch(() => {})
  }, [])

  const quickActions = [
    { label: '智能问答', desc: '多源检索 + 结构化答案', color: '#0071e3', bg: '#e8f3fd', icon: '?' },
    { label: '研报解析', desc: '输入股票代码快速解析', color: '#f57f17', bg: '#fff8e1', icon: '📊' },
    { label: '今日资讯', desc: '实时财经新闻 + 事件归因', color: '#2e7d32', bg: '#e8f5e9', icon: '📰' },
    { label: '自动写作', desc: '一键生成行业研究报告', color: '#7b1fa2', bg: '#f3e5f5', icon: '✍' },
  ]

  const aiModeCard = getAiModeCard(health)
  const statCards = [
    { label: '今日资讯', value: categories.all || 0, sub: `${categories.macro || 0}宏观 · ${categories.industry || 0}行业` },
    { label: 'AI 模式', value: aiModeCard.value, sub: aiModeCard.sub },
  ]

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {/* 欢迎 */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>早安，研究员</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
          {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}　·　iFind 智能投研平台
        </p>
      </div>

      {/* 快捷操作 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginBottom: 28 }}>
        {quickActions.map((action, i) => (
          <div key={i} style={{
            background: action.bg,
            borderRadius: 'var(--radius-lg)',
            padding: '18px 20px',
            cursor: 'pointer',
            transition: 'transform 0.15s, box-shadow 0.15s',
          }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)' }}
            onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '' }}
            onClick={() => showToast(`${action.label} → 请在左侧导航切换页面`)}
          >
            <div style={{ fontSize: 22, marginBottom: 8 }}>{action.icon}</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: action.color, marginBottom: 4 }}>{action.label}</div>
            <div style={{ fontSize: 12, color: action.color, opacity: 0.7 }}>{action.desc}</div>
          </div>
        ))}
      </div>

      {/* 数据统计 */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 28 }}>
        {statCards.map((s, i) => (
          <div key={i} className="card" style={{ flex: 1, textAlign: 'center', padding: '20px' }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{s.value}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>{s.label}</div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* 最新资讯 */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            最新资讯
          </div>
          <span style={{ fontSize: 12, color: 'var(--accent)', cursor: 'pointer' }}
            onClick={() => showToast('请在左侧导航切换到「今日资讯」页面')}>
            查看全部 →
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {latestNews.map((item, i) => (
            <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '10px 0', borderBottom: i < latestNews.length - 1 ? '1px solid var(--border-light)' : 'none' }}>
              <span className={`tag tag-sm ${item.category === 'macro' ? 'tag-blue' : item.category === 'industry' ? 'tag-green' : item.category === 'policy' ? 'tag-red' : 'tag-yellow'}`}>
                {item.category_label}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 2 }}>{item.source} · {item.time_ago}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
