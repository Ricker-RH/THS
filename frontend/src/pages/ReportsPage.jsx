// pages/ReportsPage.jsx — 研报库（本地研报数据库 + 解析入口）
import { useState, useMemo } from 'react';
import { getAllReports } from '../mock/reportsData.js';

const TYPES = ['全部', '深度报告', '财报点评', '行业周报', '策略报告'];

// 评级颜色
const RATING_COLORS = {
  '强烈推荐': { bg: '#e8f5e9', color: '#2e7d32' },
  '推荐': { bg: '#e8f5e9', color: '#388e3c' },
  '买入': { bg: '#e8f5e9', color: '#2e7d32' },
  '增持': { bg: '#fff8e1', color: '#f57f17' },
  '中性': { bg: '#f5f5f5', color: '#616161' },
  '回避': { bg: '#ffebee', color: '#c62828' },
  '减持': { bg: '#ffebee', color: '#c62828' },
};

export default function ReportsPage({ showToast }) {
  const [searchInput, setSearchInput] = useState('');
  const [activeType, setActiveType] = useState('全部');
  const [selected, setSelected] = useState(null);

  // 本地数据（研报库 = 同花顺数据库）
  const allReports = useMemo(() => getAllReports(), []);

  const filtered = useMemo(() => {
    return allReports.filter(r => {
      const matchType = activeType === '全部' || r.type === activeType;
      const q = searchInput.trim().toLowerCase();
      const matchSearch = !q || r.title.toLowerCase().includes(q) ||
        (r.company || '').toLowerCase().includes(q) ||
        (r.code || '').includes(q) ||
        (r.author || '').toLowerCase().includes(q);
      return matchType && matchSearch;
    });
  }, [allReports, activeType, searchInput]);

  const handleSearch = (e) => {
    e.preventDefault();
  };

  // 点击「解析」：存入 sessionStorage，跳转研报解析页
  const handleParse = (report, e) => {
    e.stopPropagation();
    sessionStorage.setItem('__selectedReport', JSON.stringify({ ...report, _source: 'library' }));
    sessionStorage.setItem('__pageTitle', '研报解析');
    // 触发导航到 report 页（通过修改全局导航状态）
    if (window.__navigateTo) {
      window.__navigateTo('report');
    }
  };

  return (
    <div className="page">
      {/* 顶部标题 */}
      <div className="page-header">
        <h1 className="page-title">研报库</h1>
        <p className="page-subtitle">同花顺研报数据库 · 共 {allReports.length} 份研报</p>
      </div>

      {/* 搜索框 */}
      <form className="report-search-bar" onSubmit={handleSearch}>
        <div className="search-input-wrap">
          <svg className="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M10 10l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          <input
            className="search-input"
            type="text"
            placeholder="搜索研报标题、公司、股票代码或机构..."
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
          />
          {searchInput && (
            <button type="button" className="search-clear" onClick={() => setSearchInput('')}>×</button>
          )}
        </div>
      </form>

      {/* 分类 Tab */}
      <div className="type-tabs">
        {TYPES.map(t => {
          const count = t === '全部' ? allReports.length : allReports.filter(r => r.type === t).length;
          return (
            <button
              key={t}
              className={`type-tab ${activeType === t ? 'active' : ''}`}
              onClick={() => setActiveType(t)}
            >
              {t}
              <span style={{ marginLeft: 4, fontSize: 11, opacity: 0.7 }}>({count})</span>
            </button>
          );
        })}
      </div>

      {/* 研报列表 */}
      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <circle cx="18" cy="18" r="12" stroke="#d1d5db" strokeWidth="2"/>
              <path d="M26 26l8 8" stroke="#d1d5db" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </div>
          <p className="empty-title">未找到匹配的研报</p>
          <p className="empty-desc">试试其他关键词，或调整筛选条件</p>
        </div>
      ) : (
        <div className="report-grid">
          {filtered.map(report => (
            <ReportCard
              key={report.id}
              report={report}
              onClick={() => setSelected(report)}
              onParse={(e) => handleParse(report, e)}
            />
          ))}
        </div>
      )}

      {/* 详情弹窗 */}
      {selected && (
        <ReportModal
          report={selected}
          onClose={() => setSelected(null)}
          onParse={(e) => handleParse(selected, e)}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// 单个研报卡片
// ═══════════════════════════════════════════
function ReportCard({ report, onClick, onParse }) {
  const ratingStyle = RATING_COLORS[report.rating] || { bg: '#f5f5f5', color: '#616161' };

  return (
    <div className="report-card" onClick={onClick}>
      {/* 卡片头部 */}
      <div className="report-card-header">
        {report.type && <span className="report-type-tag">{report.type}</span>}
        {report.rating && (
          <span
            className="report-rating-tag"
            style={{ background: ratingStyle.bg, color: ratingStyle.color }}
          >
            {report.rating}
            {report.rating_change === '上调' && <span style={{ marginLeft: 3 }}>↑</span>}
            {report.rating_change === '下调' && <span style={{ marginLeft: 3 }}>↓</span>}
          </span>
        )}
      </div>

      {/* 标题 */}
      <h3 className="report-card-title">{report.title}</h3>

      {/* 元信息 */}
      <div className="report-card-meta">
        <span>{report.author}</span>
        <span className="meta-sep">·</span>
        <span>{report.date}</span>
        {report.code && <>
          <span className="meta-sep">·</span>
          <span style={{ fontFamily: 'monospace', letterSpacing: 0.5 }}>{report.code}</span>
        </>}
      </div>

      {/* 核心结论摘要 */}
      {report.core_conclusions?.length > 0 && (
        <p className="report-card-snippet">
          {report.core_conclusions[0].slice(0, 100)}
          {report.core_conclusions[0].length > 100 ? '…' : ''}
        </p>
      )}

      {/* 底部操作 */}
      <div className="report-card-footer">
        <div className="report-card-sources">
          {report.source_name && (
            <span className="report-source-badge">{report.source_name}</span>
          )}
          {report.risk_factors?.length > 0 && (
            <span className="report-risk-badge">{report.risk_factors[0]}</span>
          )}
        </div>
        <button
          className="report-parse-btn"
          onClick={onParse}
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M8 3v10M8 13l-3-3M8 13l3-3"/>
          </svg>
          解析
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// 详情弹窗
// ═══════════════════════════════════════════
function ReportModal({ report, onClose, onParse }) {
  const ratingStyle = RATING_COLORS[report.rating] || { bg: '#f5f5f5', color: '#616161' };

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content report-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-tags">
              {report.type && <span className="tag">{report.type}</span>}
              {report.rating && (
                <span className="tag" style={{ background: ratingStyle.bg, color: ratingStyle.color }}>
                  {report.rating}
                  {report.rating_change === '上调' && ' ↑'}
                  {report.rating_change === '下调' && ' ↓'}
                </span>
              )}
              {report.source_name && <span className="tag tag-source">{report.source_name}</span>}
            </div>
            <h2 className="modal-title">{report.title}</h2>
            <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 6 }}>
              {report.author} · {report.date}
              {report.code && <> · <span style={{ fontFamily: 'monospace' }}>{report.code}</span></>}
              {report.company && <> · {report.company}</>}
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          {/* 核心结论 */}
          {report.core_conclusions?.length > 0 && (
            <section className="modal-section">
              <h4 className="section-title">核心结论</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {report.core_conclusions.map((c, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <span style={{ color: 'var(--accent)', fontSize: 14, flexShrink: 0, marginTop: 2 }}>●</span>
                    <span style={{ fontSize: 14, lineHeight: 1.6 }}>{c}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 关键指标 */}
          {report.key_metrics?.length > 0 && (
            <section className="modal-section">
              <h4 className="section-title">关键指标</h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                {report.key_metrics.map((m, i) => (
                  <div key={i} style={{ padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: 8 }}>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 4 }}>{m.metric}</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{m.value}</div>
                    {m.change && (
                      <div style={{ fontSize: 12, color: m.change.startsWith('+') ? 'var(--error)' : m.change.includes('-') ? '#34c759' : 'var(--text-tertiary)', marginTop: 2 }}>{m.change}</div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 引用 */}
          {report.quotes?.length > 0 && (
            <section className="modal-section">
              <h4 className="section-title">引用原文</h4>
              {report.quotes.map((q, i) => (
                <blockquote key={i} style={{
                  borderLeft: '3px solid var(--accent)', padding: '8px 14px',
                  background: 'rgba(0,113,227,0.05)', borderRadius: '0 8px 8px 0',
                  marginBottom: 10, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6,
                }}>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 4 }}>{q.source}</div>
                  {q.text}
                </blockquote>
              ))}
            </section>
          )}

          {/* 投资建议 */}
          {report.investment_suggestion && (
            <section className="modal-section">
              <h4 className="section-title">投资建议</h4>
              <p style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text-secondary)' }}>{report.investment_suggestion}</p>
            </section>
          )}

          {/* 风险提示 */}
          {report.risk_factors?.length > 0 && (
            <section className="modal-section">
              <h4 className="section-title" style={{ color: 'var(--error)' }}>风险提示</h4>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {report.risk_factors.map(r => (
                  <span key={r} style={{ padding: '3px 10px', background: '#ffebee', color: '#c62828', borderRadius: 6, fontSize: 12 }}>{r}</span>
                ))}
              </div>
            </section>
          )}

          {/* 来源 */}
          {report.source_url && (
            <section className="modal-section">
              <h4 className="section-title">来源链接</h4>
              <a className="modal-link" href={report.source_url} target="_blank" rel="noopener noreferrer">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M2 12L12 2M12 2H7M12 2v5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                {report.source_name} 查看原文
              </a>
            </section>
          )}
        </div>

        {/* 底部操作 */}
        <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button onClick={onClose} className="btn btn-secondary">关闭</button>
          <button onClick={onParse} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M8 3v10M8 13l-3-3M8 13l3-3"/>
            </svg>
            解析这份研报
          </button>
        </div>
      </div>
    </div>
  );
}

// 需要 useEffect
import { useEffect } from 'react';
