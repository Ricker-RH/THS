// api/research.js — Vercel Serverless Function for AI Research
// 支持 SSE 流式响应

export const config = {
  runtime: 'edge',
};

const KIMI_API_KEY = process.env.KIMI_API_KEY || '';
const LLM_MODEL = process.env.LLM_MODEL || 'moonshot-v1-8k';

export default async function handler(req) {
  // CORS 头
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  };

  // 处理 OPTIONS 请求
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers });
  }

  // 只接受 POST
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { query } = await req.json();

    if (!query || query.trim().length === 0) {
      return new Response(JSON.stringify({ error: '请输入股票代码或名称' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 创建可转换的 ReadableStream
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        const sendEvent = (event, data) => {
          const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(message));
        };

        try {
          // 发送开始信号
          sendEvent('source', { category: '🔍', title: '正在联网搜索...', source: '系统' });

          // 由于 Vercel Edge 环境的限制，直接使用 Kimi API 生成报告
          // 搜索功能在 Edge 环境中不可用，使用模型知识

          sendEvent('source', { category: '✅', title: '基于 AI 模型知识生成报告', source: 'Kimi AI' });
          sendEvent('source', { category: '📝', title: '正在生成研究报告...', source: 'Kimi AI' });

          // 调用 Kimi API 生成报告
          const apiUrl = 'https://api.moonshot.ai/v1/chat/completions';
          
          const userPrompt = `请对股票「${query}」进行深度调研分析，生成一份专业的研究报告。

报告格式：
## 📊 {股票名称/代码} — AI 调研报告

### 一、最新评级与目标价

### 二、核心投资逻辑

### 三、近期重要动态

### 四、关键风险提示

### 五、参考来源列表

⚠️ 免责声明：以上信息仅供参考，不构成投资建议。`;

          const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${KIMI_API_KEY}`,
            },
            body: JSON.stringify({
              model: LLM_MODEL,
              messages: [
                { role: 'system', content: '你是一位专业的金融分析师。请生成客观、准确的股票调研报告，使用 Markdown 格式。' },
                { role: 'user', content: userPrompt }
              ],
              stream: true,
              temperature: 0.3,
            }),
          });

          if (!response.ok) {
            const err = await response.text();
            sendEvent('error', { error: `Kimi API 错误 (${response.status})` });
            controller.close();
            return;
          }

          // 处理流式响应
          const reader = response.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let buffer = '';
          let fullText = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              if (!line.startsWith('data: ')) continue;
              const data = line.slice(6).trim();
              if (data === '[DONE]') continue;

              try {
                const parsed = JSON.parse(data);
                const delta = parsed.choices?.[0]?.delta?.content || '';
                if (delta) {
                  fullText += delta;
                  sendEvent('chunk', { text: delta, fullText: fullText.slice(-200) });
                }
              } catch {}
            }
          }

          // 完成
          sendEvent('done', {
            query,
            completedAt: new Date().toISOString(),
            sourceCount: 1,
          });

        } catch (error) {
          console.error('[Research API] Error:', error);
          sendEvent('error', { error: error.message || '调研过程出错，请稍后重试' });
        }

        controller.close();
      },
    });

    return new Response(stream, { headers });

  } catch (error) {
    console.error('[Research API] Fatal error:', error);
    return new Response(JSON.stringify({ error: '服务器错误' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
