// src/api/client.js — API 调用封装（含真实 SSE 流式支持）
// ══════════════════════════════════════════════════════

const BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

// ══════════════════════════════════════════════
// 健康检查
// ══════════════════════════════════════════════
export async function getHealth() {
  return request('/health');
}

// ══════════════════════════════════════════════
// 通用请求
// ══════════════════════════════════════════════
async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

// ══════════════════════════════════════════════
// 智能问答 — 非流式（备用）
// ══════════════════════════════════════════════
export async function chat({ query, session_id }) {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify({ query, session_id }),
  });
}

// ══════════════════════════════════════════════
// 【核心】智能问答 — 真实 SSE 流式
// 返回一个 EventSource 实例，前端监听事件
// 事件类型：session / status / token / done / error
// ══════════════════════════════════════════════
export function chatStream({ query, session_id }) {
  // 使用 fetch + ReadableStream 替代 EventSource（支持 POST + 自定义事件）
  const controller = new AbortController();

  fetch(`${BASE}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, session_id }),
    signal: controller.signal,
  }).catch(err => {
    if (err.name !== 'AbortError') console.error('[chatStream] fetch error:', err);
  });

  // 返回一个兼容层：支持 on(event, handler) 和 close()
  return {
    _controller: controller,
    _source: null,
    _handlers: {},
    on(event, handler) {
      // 延迟建立 SSE 连接，等 fetch 建立好 tunnel
      setTimeout(() => {
        const es = new EventSource(`${BASE}/chat/stream?sid=${session_id || ''}`);
        this._source = es;
        es.addEventListener(event, (e) => handler(JSON.parse(e.data)));
      }, 100);
      return this;
    },
    close() {
      controller.abort();
      if (this._source) this._source.close();
    },
  };
}

// ══════════════════════════════════════════════
// 【新版】真实流式 chat — 使用 fetch + ReadableStream
// 支持 mode 事件（Retrieval-First架构）
// ══════════════════════════════════════════════
export async function chatStreamTokens({ query, session_id, onToken, onStatus, onMode, onDone, onError }) {
  try {
    const response = await fetch(`${BASE}/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, session_id }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(err.error || `HTTP ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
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

        const data = JSON.parse(dataLine.slice(6));

        if (eventType === 'session') onStatus?.({ type: 'session', ...data });
        else if (eventType === 'status') onStatus?.({ type: 'status', ...data });
        else if (eventType === 'mode') onMode?.(data);
        else if (eventType === 'token') onToken?.(data.token);
        else if (eventType === 'done') onDone?.(data);
        else if (eventType === 'error') onError?.(data.error);
      }
    }
  } catch (err) {
    if (err.name !== 'AbortError') onError?.(err.message);
  }
}

// ══════════════════════════════════════════════
// 资讯
// ══════════════════════════════════════════════
export async function getNews({ category = 'all', limit = 20, offset = 0 } = {}) {
  return request(`/news?category=${category}&limit=${limit}&offset=${offset}`);
}

// ══════════════════════════════════════════════
// 文档解析
// ══════════════════════════════════════════════
export async function parseDocument(code) {
  return request('/documents/parse', {
    method: 'POST',
    body: JSON.stringify({ code, type: 'code' }),
  });
}

export async function uploadPDF(file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${BASE}/documents/upload`, { method: 'POST', body: formData });
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
  return res.json();
}

// ══════════════════════════════════════════════
// 报告生成（SSE）
// ══════════════════════════════════════════════
export function generateReportSSE({ template, scope, date_range }) {
  const es = new EventSource(`${BASE}/reports/generate?template=${encodeURIComponent(template || '')}&scope=${encodeURIComponent(scope || '')}`);
  return es;
}

// ══════════════════════════════════════════════
// 会话
// ══════════════════════════════════════════════
export async function getSessions() { return request('/sessions'); }
export async function createSession(title) {
  return request('/sessions', { method: 'POST', body: JSON.stringify({ title }) });
}
export async function getSession(id) { return request(`/sessions/${id}`); }
export async function deleteSession(id) { return request(`/sessions/${id}`, { method: 'DELETE' }); }

// ══════════════════════════════════════════════
// 报告
// ══════════════════════════════════════════════
export async function getReports() { return request('/reports'); }

// ══════════════════════════════════════════════
// 反馈（Evolution 迭代）
// ══════════════════════════════════════════════
export async function submitFeedback({ session_id, message_index, rating, correct_data, incorrect_data, comment }) {
  return request('/feedback', {
    method: 'POST',
    body: JSON.stringify({ session_id, message_index, rating, correct_data, incorrect_data, comment }),
  });
}

export async function getFeedbackStats() {
  return request('/feedback');
}
