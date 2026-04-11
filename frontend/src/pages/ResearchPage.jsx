// pages/ResearchPage.jsx — AI 联网调研页面（支持 Vercel 部署）
import { useState, useRef, useEffect } from 'react';

// 常用股票快捷按钮
const QUICK_STOCKS = [
  { label: '宁德时代', value: '300750' },
  { label: '比亚迪', value: '002594' },
  { label: '贵州茅台', value: '600519' },
  { label: '腾讯', value: '00700' },
];

export default function ResearchPage() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('idle'); // idle | researching | done | error
  const [report, setReport] = useState('');
  const [sources, setSources] = useState([]);
  const [error, setError] = useState('');
  const reportRef = useRef(null);
  const abortControllerRef = useRef(null);

  // 自动滚动到最新内容
  useEffect(() => {
    if (reportRef.current) {
      reportRef.current.scrollTop = reportRef.current.scrollHeight;
    }
  }, [report]);

  // 清理请求
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const startResearch = async () => {
    const q = query.trim();
    if (!q) return;

    // 重置状态
    setReport('');
    setSources([]);
    setError('');
    setStatus('researching');

    // 取消之前的请求
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: '请求失败' }));
        setError(err.error || '调研出错，请重试');
        setStatus('error');
        return;
      }

      // 处理 SSE 流式响应
      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (!line.startsWith('event: ')) continue;
          
          const eventType = line.slice(7).trim();
          const dataLine = lines[i + 1];
          if (!dataLine?.startsWith('data: ')) continue;
          
          try {
            const data = JSON.parse(dataLine.slice(6));
            
            if (eventType === 'source') {
              setSources(prev => {
                if (prev.find(s => s.url === data.url)) return prev;
                return [...prev, data];
              });
            } else if (eventType === 'chunk') {
              setReport(prev => prev + data.text);
            } else if (eventType === 'done') {
              setStatus('done');
            } else if (eventType === 'error') {
              setError(data.error || '调研出错，请重试');
              setStatus('error');
            }
          } catch {}
        }
      }

      // 确保状态更新
      setStatus(prev => prev === 'researching' ? 'done' : prev);

    } catch (err) {
      if (err.name === 'AbortError') {
        // 取消的请求，忽略
        return;
      }
      console.error('[Research] Error:', err);
      setError(err.message || '调研出错，请重试');
      setStatus('error');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      startResearch();
    }
  };

  return (
    <div className="page">
      {/* 顶部 */}
      <div className="page-header">
        <h1 className="page-title">AI 联网调研</h1>
        <p className="page-subtitle">输入股票代码或名称，AI 实时联网搜索并整合最新研报与资讯，输出结构化调研报告</p>
      </div>

      {/* 输入区 */}
      <div className="research-input-section">
        <div className="research-input-wrap">
          <svg className="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)', pointerEvents: 'none' }}>
            <path d="M8 2a6 6 0 100 12A6 6 0 008 2z" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M14 14l-2.5-2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          <input
            className="research-input"
            type="text"
            placeholder="输入股票代码或名称，如 300750、宁德时代、腾讯..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={status === 'researching'}
          />
          {query && status !== 'researching' && (
            <button className="input-clear" onClick={() => setQuery('')}>×</button>
          )}
        </div>

        <button
          className={`research-btn ${status === 'researching' ? 'loading' : ''}`}
          onClick={startResearch}
          disabled={!query.trim() || status === 'researching'}
        >
          {status === 'researching' ? (
            <>
              <span className="research-spinner" />
              调研中...
            </>
          ) : (
            <>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M8 2L8 10M8 10L5 7M8 10L11 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M2 12h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
              开始调研
            </>
          )}
        </button>
      </div>

      {/* 快捷股票 */}
      <div className="quick-stocks">
        <span className="quick-label">快捷入口：</span>
        {QUICK_STOCKS.map(s => (
          <button
            key={s.value}
            className="quick-chip"
            onClick={() => setQuery(s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* 调研进度指示 */}
      {status === 'researching' && sources.length === 0 && (
        <div className="research-progress">
          <span className="research-spinner large" />
          <span>正在联网搜索最新数据...</span>
        </div>
      )}

      {/* 错误 */}
      {error && (
        <div className="research-error">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M8 5v3M8 10v1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          {error}
        </div>
      )}

      {/* 主体内容：左侧报告 + 右侧来源 */}
      {(report || status === 'researching') && (
        <div className="research-layout">
          {/* 左侧：报告正文 */}
          <div className="research-report" ref={reportRef}>
            {status === 'researching' && !report && (
              <div className="research-typing-placeholder">
                <span className="research-spinner" />
                AI 正在联网搜索并整合信息，请稍候...
              </div>
            )}
            {report && (
              <div
                className="markdown-content"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(report) }}
              />
            )}
          </div>

          {/* 右侧：来源列表 */}
          {sources.length > 0 && (
            <div className="research-sources">
              <h4 className="sources-title">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M7 1.5L8.5 5.5H13L9.5 8L11 12L7 9.5L3 12L4.5 8L1 5.5H5.5L7 1.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"/>
                </svg>
                数据来源
                <span className="sources-count">{sources.length}</span>
              </h4>
              <div className="sources-list">
                {sources.map((s, i) => (
                  <a
                    key={i}
                    className="source-item"
                    href={s.url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <div className="source-category">{s.category}</div>
                    <div className="source-title">{s.title}</div>
                    <div className="source-meta">
                      <span className="source-name">{s.source}</span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 底部：历史调研记录（简化版） */}
      {status === 'done' && (
        <div className="research-footer">
          <button className="research-again-btn" onClick={() => { setQuery(''); setReport(''); setSources([]); setStatus('idle'); }}>
            + 重新调研
          </button>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// 简易 Markdown 渲染（前端侧，不依赖库）
// ═══════════════════════════════════════════
function renderMarkdown(text) {
  if (!text) return '';

  let html = text
    // 代码块
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="md-code"><code>$2</code></pre>')
    // 行内代码
    .replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>')
    // 加粗
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    // 斜体
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    // 标题 (##)
    .replace(/^##\s+(.+)$/gm, '<h2 class="md-h2">$1</h2>')
    // 标题 (###)
    .replace(/^###\s+(.+)$/gm, '<h3 class="md-h3">$1</h3>')
    // 无序列表
    .replace(/^[-*]\s+(.+)$/gm, '<li class="md-li">$1</li>')
    // 有序列表
    .replace(/^\d+\.\s+(.+)$/gm, '<li class="md-li md-ol">$1</li>')
    // 链接
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener" class="md-link">$1</a>')
    // 引用
    .replace(/^>\s*(.+)$/gm, '<blockquote class="md-blockquote">$1</blockquote>')
    // 分割线
    .replace(/^---$/gm, '<hr class="md-hr"/>')
    // 段落（空行分隔）
    .replace(/\n\n+/g, '\n\n')
    // 换行
    .replace(/\n/g, '<br/>');

  // 包裹段落
  html = '<div class="md-para">' + html + '</div>';

  // 去掉多余的 br
  html = html.replace(/<br\/><br\/>/g, '<br/>');

  return html;
}
