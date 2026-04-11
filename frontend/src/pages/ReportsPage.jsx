// pages/ReportsPage.jsx — 研报库（优化版）
import { useState, useMemo, useEffect } from 'react';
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

// 报告类型图标
const TYPE_ICONS = {
  '深度报告': '📊',
  '财报点评': '💰',
  '行业周报': '📈',
  '策略报告': '🎯',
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
    if (window.__navigateTo) {
      window.__navigateTo('report');
    }
  };

  return (
    <div className="page">
      {/* 顶部标题区 */}
      <div className="page-header">
        <div className="reports-header-content">
          <div className="reports-title-section">
            <h1 className="page-title">研报库</h1>
            <p className="page-subtitle">同花顺研报数据库</p>
          </div>
          <div className="reports-stats">
            <div className="reports-stat">
              <span className="reports-stat-value">{allReports.length}</span>
              <span className="reports-stat-label">份研报</span>
            </div>
            <div className="reports-stat">
              <span className="reports-stat-value">{TYPES.length - 1}</span>
              <span className="reports-stat-label">种类型</span>
            </div>
          </div>
        </div>
      </div>

      {/* 搜索区域 */}
      <div className="reports-search-section">
        <form className="reports-search-form" onSubmit={handleSearch}>
          <div className="reports-search-wrap">
            <svg className="search-icon" width="18" height="18" viewBox="0 0 18 18" fill="none">
              <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.6"/>
              <path d="M12 12l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
            <input
              className="reports-search-input"
              type="text"
              placeholder="搜索研报标题、公司、股票代码或机构..."
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
            />
            {searchInput && (
              <button type="button" className="reports-search-clear" onClick={() => setSearchInput('')}>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </button>
            )}
          </div>
          {searchInput && (
            <div className="reports-search-count">
              找到 <strong>{filtered.length}</strong> 份相关研报
            </div>
          )}
        </form>
      </div>

      {/* 分类 Tab */}
      <div className="reports-tabs-section">
        <div className="reports-tabs">
          {TYPES.map(t => {
            const count = t === '全部' ? allReports.length : allReports.filter(r => r.type === t).length;
            const isActive = activeType === t;
            return (
              <button
                key={t}
                className={`reports-tab ${isActive ? 'active' : ''}`}
                onClick={() => setActiveType(t)}
              >
                {t !== '全部' && <span className="reports-tab-icon">{TYPE_ICONS[t]}</span>}
                <span className="reports-tab-label">{t}</span>
                <span className="reports-tab-count">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 研报网格 */}
      {filtered.length === 0 ? (
        <div className="reports-empty">
          <div className="reports-empty-icon">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
              <rect x="8" y="6" width="32" height="36" rx="4" stroke="currentColor" strokeWidth="2"/>
              <path d="M16 16h16M16 22h16M16 28h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </div>
          <p className="reports-empty-title">未找到匹配的研报</p>
          <p className="reports-empty-desc">试试其他关键词，或调整筛选条件</p>
          <button className="reports-empty-reset" onClick={() => { setSearchInput(''); setActiveType('全部'); }}>
            清除筛选
          </button>
        </div>
      ) : (
        <div className="reports-grid">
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
      {/* 卡片顶部标签区 */}
      <div className="report-card-top">
        <div className="report-card-badges">
          {report.type && (
            <span className="report-type-badge">
              {report.type === '深度报告' && '📊'}
              {report.type === '财报点评' && '💰'}
              {report.type === '行业周报' && '📈'}
              {report.type === '策略报告' && '🎯'}
              {report.type}
            </span>
          )}
          {report.code && <span className="report-code-badge">{report.code}</span>}
        </div>
        {report.rating && (
          <span
            className="report-rating-badge"
            style={{ background: ratingStyle.bg, color: ratingStyle.color }}
          >
            {report.rating}
            {report.rating_change === '上调' && <span className="rating-arrow up">↑</span>}
            {report.rating_change === '下调' && <span className="rating-arrow down">↓</span>}
          </span>
        )}
      </div>

      {/* 标题 */}
      <h3 className="report-card-title">{report.title}</h3>

      {/* 核心摘要 */}
      {report.core_conclusions?.length > 0 && (
        <p className="report-card-excerpt">
          {report.core_conclusions[0].slice(0, 120)}
          {report.core_conclusions[0].length > 120 ? '…' : ''}
        </p>
      )}

      {/* 底部信息栏 */}
      <div className="report-card-footer">
        <div className="report-card-meta">
          <span className="report-meta-author">{report.author}</span>
          <span className="report-meta-sep">·</span>
          <span className="report-meta-date">{report.date}</span>
        </div>
        <button
          className="report-parse-btn"
          onClick={onParse}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M7 2v10M7 12l-2.5-2.5M7 12l2.5-2.5"/>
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
          <div className="modal-header-content">
            <div className="modal-tags">
              {report.type && <span className="modal-tag modal-tag-type">{report.type}</span>}
              {report.rating && (
                <span className="modal-tag" style={{ background: ratingStyle.bg, color: ratingStyle.color }}>
                  {report.rating}
                  {report.rating_change === '上调' && ' ↑'}
                  {report.rating_change === '下调' && ' ↓'}
                </span>
              )}
              {report.code && <span className="modal-tag modal-tag-code">{report.code}</span>}
            </div>
            <h2 className="modal-title">{report.title}</h2>
            <div className="modal-meta">
              <span className="modal-meta-author">{report.author}</span>
              <span className="modal-meta-sep">·</span>
              <span className="modal-meta-date">{report.date}</span>
              {report.company && <>
                <span className="modal-meta-sep">·</span>
                <span className="modal-meta-company">{report.company}</span>
              </>}
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M4 4l10 10M14 4l-10 10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        <div className="modal-body">
          {/* 核心结论 */}
          {report.core_conclusions?.length > 0 && (
            <section className="modal-section">
              <h4 className="modal-section-title">
                <span className="modal-section-icon">💡</span>
                核心结论
              </h4>
              <div className="modal-conclusions">
                {report.core_conclusions.map((c, i) => (
                  <div key={i} className="modal-conclusion-item">
                    <span className="modal-conclusion-bullet"></span>
                    <span className="modal-conclusion-text">{c}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 关键指标 */}
          {report.key_metrics?.length > 0 && (
            <section className="modal-section">
              <h4 className="modal-section-title">
                <span className="modal-section-icon">📊</span>
                关键指标
              </h4>
              <div className="modal-metrics">
                {report.key_metrics.map((m, i) => (
                  <div key={i} className="modal-metric-card">
                    <div className="modal-metric-name">{m.metric}</div>
                    <div className="modal-metric-value">{m.value}</div>
                    {m.change && (
                      <div className={`modal-metric-change ${m.change.startsWith('+') ? 'up' : m.change.includes('-') ? 'down' : ''}`}>
                        {m.change}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 引用原文 */}
          {report.quotes?.length > 0 && (
            <section className="modal-section">
              <h4 className="modal-section-title">
                <span className="modal-section-icon">📝</span>
                引用原文
              </h4>
              {report.quotes.map((q, i) => (
                <blockquote key={i} className="modal-quote">
                  <div className="modal-quote-source">{q.source}</div>
                  <p className="modal-quote-text">{q.text}</p>
                </blockquote>
              ))}
            </section>
          )}

          {/* 投资建议 */}
          {report.investment_suggestion && (
            <section className="modal-section">
              <h4 className="modal-section-title">
                <span className="modal-section-icon">🎯</span>
                投资建议
              </h4>
              <p className="modal-investment-text">{report.investment_suggestion}</p>
            </section>
          )}

          {/* 风险提示 */}
          {report.risk_factors?.length > 0 && (
            <section className="modal-section modal-section-risk">
              <h4 className="modal-section-title modal-section-title-risk">
                <span className="modal-section-icon">⚠️</span>
                风险提示
              </h4>
              <div className="modal-risk-tags">
                {report.risk_factors.map(r => (
                  <span key={r} className="modal-risk-tag">{r}</span>
                ))}
              </div>
            </section>
          )}

          {/* 来源链接 */}
          {report.source_url && (
            <section className="modal-section">
              <h4 className="modal-section-title">
                <span className="modal-section-icon">🔗</span>
                来源链接
              </h4>
              <a className="modal-source-link" href={report.source_url} target="_blank" rel="noopener noreferrer">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M6 10L10 6M10 6H7M10 6v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M4 12L2 14M2 14h3M2 11v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                {report.source_name} 查看原文
              </a>
            </section>
          )}
        </div>

        {/* 底部操作栏 */}
        <div className="modal-footer">
          <button onClick={onClose} className="modal-btn modal-btn-secondary">
            关闭
          </button>
          <button onClick={onParse} className="modal-btn modal-btn-primary">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M8 3v10M8 13l-3-3M8 13l3-3"/>
            </svg>
            解析这份研报
          </button>
        </div>
      </div>
    </div>
  );
}
