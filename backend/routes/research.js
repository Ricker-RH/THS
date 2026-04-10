// routes/research.js — AI 联网调研 API（SSE 流式）
import { Router } from 'express';
import { ResearchTool } from '../tools/researchTool.js';

const router = Router();
const researchTool = new ResearchTool();

// POST /api/research — 联网调研（SSE 流式）
// 注意：前端 EventSource 使用 GET，但 Express POST body 在 SSE 中意义不大，改用 query 参数兼容
router.all('/', async (req, res) => {
  // 支持 POST body 和 GET query 两种方式
  const query = req.body?.query || req.query?.q;

  if (!query || query.trim().length === 0) {
    return res.status(400).json({ error: '请输入股票代码或名称' });
  }

  // 设置 SSE 流式响应
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // 禁用 nginx 缓冲
  res.flushHeaders();

  const sendEvent = (event, data) => {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {}
  };

  // 超时保护：3分钟
  const timeout = setTimeout(() => {
    try {
      sendEvent('error', { error: '调研超时，请稍后重试' });
      res.end();
    } catch {}
  }, 180000);

  try {
    // 启动调研流
    let fullText = '';
    let latestSource = null;

    for await (const chunk of researchTool.research(query, {
      onChunk: (text) => {
        fullText += text;
        // 实时推送增量文本
        sendEvent('chunk', { text, fullText: fullText.slice(-200) });
      },
      onSource: (source) => {
        latestSource = source;
        sendEvent('source', source);
      },
    })) {
      // chunk 已通过 onChunk 回调发送
    }

    // 完成
    clearTimeout(timeout);
    sendEvent('done', {
      query,
      completedAt: new Date().toISOString(),
      sourceCount: latestSource ? 1 : 0,
    });
    res.end();
  } catch (error) {
    clearTimeout(timeout);
    console.error('[Research] 调研失败:', error);
    try {
      sendEvent('error', { error: error.message || '调研过程出错，请重试' });
      res.end();
    } catch {}
  }
});

export default router;
