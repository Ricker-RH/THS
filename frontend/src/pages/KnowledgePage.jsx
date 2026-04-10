// src/pages/KnowledgePage.jsx — 行业知识库（展示版，Phase 1）
import { useState } from 'react'

const KNOWLEDGE_ENTRIES = [
  { id: 1, title: '新能源汽车产业链图谱', category: '新能源汽车', count: 156, updated: '3天前', color: '#e8f3fd', textColor: '#0071e3' },
  { id: 2, title: '宁德时代供应商关系网络', category: '动力电池', count: 89, updated: '1周前', color: '#fff8e1', textColor: '#f57f17' },
  { id: 3, title: '碳酸锂价格传导机制', category: '上游资源', count: 234, updated: '2天前', color: '#f3e5f5', textColor: '#7b1fa2' },
  { id: 4, title: '光伏硅料成本曲线', category: '光伏', count: 67, updated: '5天前', color: '#e8f5e9', textColor: '#2e7d32' },
  { id: 5, title: '储能系统集成技术路线', category: '储能', count: 112, updated: '1天前', color: '#e8f3fd', textColor: '#0071e3' },
  { id: 6, title: '商业银行净息差分析框架', category: '银行', count: 78, updated: '1周前', color: '#fff8e1', textColor: '#f57f17' },
]

export default function KnowledgePage({ showToast }) {
  const [selected, setSelected] = useState(null)

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <div className="card" style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>行业知识库</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>结构化知识沉淀 · 语义检索 · 知识图谱</div>
        </div>
        <button className="btn btn-primary" onClick={() => showToast('知识库构建（Phase 3 实现）')}>
          新建知识库
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
        {KNOWLEDGE_ENTRIES.map(entry => (
          <div
            key={entry.id}
            className="card"
            style={{
              padding: '18px 20px',
              cursor: 'pointer',
              border: selected === entry.id ? `2px solid ${entry.textColor}` : '1px solid var(--border-light)',
              transition: 'all 0.15s',
            }}
            onClick={() => { setSelected(entry.id); showToast('知识图谱可视化（Phase 3 实现）'); }}
            onMouseEnter={e => e.currentTarget.style.boxShadow = 'var(--shadow-md)'}
            onMouseLeave={e => e.currentTarget.style.boxShadow = 'var(--shadow-sm)'}
          >
            <div style={{
              width: 36, height: 36, borderRadius: 'var(--radius-md)',
              background: entry.color, color: entry.textColor,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 16, fontWeight: 700, marginBottom: 12,
            }}>
              {entry.title[0]}
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>{entry.title}</div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <span className="tag" style={{ background: entry.color, color: entry.textColor }}>{entry.category}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{entry.count} 条知识</span>
              <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{entry.updated}</span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 24, padding: '24px', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
        🚧 知识图谱可视化、语义检索、向量检索功能计划在 Phase 3 实现
      </div>
    </div>
  )
}
