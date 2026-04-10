// src/pages/NewsPage.jsx — 今日资讯页
import { useState, useEffect } from 'react'
import { getNews } from '../api/client.js'

const CATEGORIES = [
  { id: 'all', label: '全部' },
  { id: 'macro', label: '宏观' },
  { id: 'industry', label: '行业' },
  { id: 'company', label: '公司' },
  { id: 'policy', label: '政策' },
]

const IMPACT_CONFIG = {
  bullish_catl:    { label: '利好宁德', color: '#e8f5e9', text: '#2e7d32' },
  bearish_catl:   { label: '利空宁德', color: '#ffebee', text: '#c62828' },
  bullish_byd:    { label: '利好比亚迪', color: '#e8f5e9', text: '#2e7d32' },
  bearish_byd:   { label: '利空比亚迪', color: '#ffebee', text: '#c62828' },
  bullish_bank:   { label: '利好银行', color: '#e8f5e9', text: '#2e7d32' },
  neutral_bank:   { label: '中性', color: '#fff8e1', text: '#f57f17' },
  bullish_solar:  { label: '利好光伏', color: '#e8f5e9', text: '#2e7d32' },
  bearish_lithium:{ label: '利空锂矿', color: '#ffebee', text: '#c62828' },
  bullish_ev:     { label: '利好新能源', color: '#e8f5e9', text: '#2e7d32' },
  bullish_infra:  { label: '利好基建', color: '#e8f5e9', text: '#2e7d32' },
  bullish_green:  { label: '利好绿能', color: '#e8f5e9', text: '#2e7d32' },
  bullish_storage:{ label: '利好储能', color: '#e8f5e9', text: '#2e7d32' },
  bullish_rmb:    { label: '利好人民币', color: '#e8f5e9', text: '#2e7d32' },
  bearish_rmb:    { label: '利空人民币', color: '#ffebee', text: '#c62828' },
  bearish_property:{ label: '利空地产', color: '#ffebee', text: '#c62828' },
  bullish_market: { label: '利好大盘', color: '#e8f5e9', text: '#2e7d32' },
  bullish_clean:  { label: '利好清洁', color: '#e8f5e9', text: '#2e7d32' },
  bearish_usd:    { label: '利空美元', color: '#ffebee', text: '#c62828' },
  bullish_usd:    { label: '利好美元', color: '#e8f5e9', text: '#2e7d32' },
  bearish_tsla:   { label: '利空特斯拉', color: '#ffebee', text: '#c62828' },
  neutral:        { label: '中性', color: '#f5f5f7', text: '#6e6e73' },
}

const CATEGORY_TAG = {
  macro: 'tag-blue',
  industry: 'tag-green',
  company: 'tag-yellow',
  policy: 'tag-red',
}

// ══════════════════════════════════════════════
// 详情弹窗组件
// ══════════════════════════════════════════════
function NewsDetailModal({ item, onClose }) {
  const impact = IMPACT_CONFIG[item.impact] || IMPACT_CONFIG.neutral
  
  useEffect(() => {
    // ESC 键关闭
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleEsc)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleEsc)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modalContent} onClick={e => e.stopPropagation()}>
        {/* 头部 */}
        <div style={styles.modalHeader}>
          <div style={styles.modalHeaderLeft}>
            <span className={`tag ${CATEGORY_TAG[item.category]}`}>{item.category_label}</span>
            <span style={{
              display: 'inline-flex', padding: '2px 8px', borderRadius: 20, fontSize: 11.5,
              fontWeight: 500, background: impact.color, color: impact.text,
            }}>{impact.label}</span>
          </div>
          <button style={styles.closeBtn} onClick={onClose}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12"/>
            </svg>
          </button>
        </div>
        
        {/* 标题 */}
        <h2 style={styles.modalTitle}>{item.title}</h2>
        
        {/* 元信息 */}
        <div style={styles.modalMeta}>
          <span style={styles.metaItem}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/>
            </svg>
            {item.source}
          </span>
          <span style={styles.metaItem}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"/>
              <path d="M12 6v6l4 2"/>
            </svg>
            {item.time}
          </span>
        </div>
        
        {/* 摘要 */}
        <div style={styles.summaryBox}>
          <p style={styles.summaryText}>{item.summary}</p>
        </div>
        
        {/* 正文 */}
        <div style={styles.contentBox}>
          <p style={styles.contentText}>{item.content}</p>
        </div>
        
        {/* 标签 */}
        <div style={styles.tagContainer}>
          {item.tags.map(tag => (
            <span key={tag} className="tag tag-gray">{tag}</span>
          ))}
        </div>
        
        {/* 底部操作 */}
        <div style={styles.modalFooter}>
          {item.url && (
            <a 
              href={item.url} 
              target="_blank" 
              rel="noopener noreferrer"
              style={styles.sourceLink}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/>
              </svg>
              查看原文
            </a>
          )}
          <button style={styles.closeBtn2} onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════
// 资讯卡片组件（可点击）
// ══════════════════════════════════════════════
function NewsCard({ item, onClick }) {
  const impact = IMPACT_CONFIG[item.impact] || IMPACT_CONFIG.neutral
  
  return (
    <div 
      className="card" 
      style={styles.card}
      onClick={() => onClick(item)}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className={`tag ${CATEGORY_TAG[item.category]}`}>{item.category_label}</span>
            <span style={{
              display: 'inline-flex', padding: '2px 8px', borderRadius: 20, fontSize: 11.5,
              fontWeight: 500, background: impact.color, color: impact.text,
            }}>{impact.label}</span>
          </div>
          <h3 style={styles.cardTitle}>{item.title}</h3>
          <p style={styles.cardSummary}>{item.summary}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {item.tags.slice(0, 3).map(tag => (
              <span key={tag} className="tag tag-gray">{tag}</span>
            ))}
          </div>
        </div>
        {/* 右侧箭头指示 */}
        <div style={styles.arrowIcon}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 18l6-6-6-6"/>
          </svg>
        </div>
      </div>
      <div style={styles.cardFooter}>
        <span style={styles.cardSource}>{item.source}</span>
        <span style={styles.cardTime}>{item.time_ago || item.time}</span>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════
// 主组件
// ══════════════════════════════════════════════
export default function NewsPage({ showToast }) {
  const [category, setCategory] = useState('all')
  const [news, setNews] = useState([])
  const [categories, setCategories] = useState({})
  const [loading, setLoading] = useState(true)
  const [selectedNews, setSelectedNews] = useState(null)

  useEffect(() => {
    setLoading(true)
    getNews({ category, limit: 20 })
      .then(res => {
        setNews(res.items || [])
        setCategories(res.categories || {})
      })
      .catch(err => showToast('加载失败：' + err.message))
      .finally(() => setLoading(false))
  }, [category])

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      {/* 分类切换 */}
      <div className="category-tabs" style={{ marginBottom: 20 }}>
        {CATEGORIES.map(cat => (
          <button
            key={cat.id}
            className={`category-tab ${category === cat.id ? 'active' : ''}`}
            onClick={() => setCategory(cat.id)}
          >
            {cat.label}
            {categories[cat.id] !== undefined && (
              <span style={{ marginLeft: 5, opacity: 0.7 }}>({categories[cat.id] || 0})</span>
            )}
          </button>
        ))}
      </div>

      {/* 列表 */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[1,2,3].map(i => (
            <div key={i} className="card" style={{ padding: 20 }}>
              <div className="skeleton" style={{ height: 14, width: '20%', marginBottom: 12 }} />
              <div className="skeleton" style={{ height: 18, width: '85%', marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 14, width: '70%', marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 14, width: '40%' }} />
            </div>
          ))}
        </div>
      ) : news.length === 0 ? (
        <div className="empty-state">
          <p>暂无相关资讯</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {news.map(item => (
            <NewsCard 
              key={item.id} 
              item={item} 
              onClick={setSelectedNews}
            />
          ))}
        </div>
      )}

      {/* 详情弹窗 */}
      {selectedNews && (
        <NewsDetailModal 
          item={selectedNews} 
          onClose={() => setSelectedNews(null)}
        />
      )}
    </div>
  )
}

// ══════════════════════════════════════════════
// 样式
// ══════════════════════════════════════════════
const styles = {
  // 卡片样式
  card: {
    padding: '16px 18px',
    cursor: 'pointer',
    transition: 'box-shadow 0.15s',
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: 600,
    lineHeight: 1.4,
    marginBottom: 6,
    color: 'var(--text-primary)',
  },
  cardSummary: {
    fontSize: 13,
    color: 'var(--text-secondary)',
    lineHeight: 1.6,
    marginBottom: 10,
  },
  cardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTop: '1px solid var(--border-light)',
  },
  cardSource: {
    fontSize: 12,
    color: 'var(--text-tertiary)',
  },
  cardTime: {
    fontSize: 12,
    color: 'var(--text-tertiary)',
  },
  arrowIcon: {
    color: 'var(--text-tertiary)',
    flexShrink: 0,
  },
  
  // 弹窗样式
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: 20,
  },
  modalContent: {
    background: 'var(--bg-primary)',
    borderRadius: 16,
    maxWidth: 640,
    width: '100%',
    maxHeight: '85vh',
    overflow: 'auto',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px 20px',
    borderBottom: '1px solid var(--border-light)',
  },
  modalHeaderLeft: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--text-tertiary)',
    padding: 4,
    borderRadius: 6,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn2: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-light)',
    borderRadius: 8,
    padding: '8px 16px',
    fontSize: 13,
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    fontFamily: 'var(--font-sans)',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 700,
    lineHeight: 1.4,
    padding: '20px 20px 12px',
    color: 'var(--text-primary)',
  },
  modalMeta: {
    display: 'flex',
    gap: 16,
    padding: '0 20px 16px',
    borderBottom: '1px solid var(--border-light)',
  },
  metaItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    color: 'var(--text-tertiary)',
  },
  summaryBox: {
    padding: '16px 20px',
    background: 'var(--bg-secondary)',
    margin: '0 20px 16px',
    borderRadius: 8,
  },
  summaryText: {
    fontSize: 14,
    lineHeight: 1.7,
    color: 'var(--text-primary)',
    margin: 0,
  },
  contentBox: {
    padding: '0 20px 16px',
  },
  contentText: {
    fontSize: 14,
    lineHeight: 1.8,
    color: 'var(--text-secondary)',
    margin: 0,
  },
  tagContainer: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    padding: '0 20px 16px',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px 20px',
    borderTop: '1px solid var(--border-light)',
  },
  sourceLink: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    color: 'var(--accent)',
    textDecoration: 'none',
    fontWeight: 500,
  },
}
