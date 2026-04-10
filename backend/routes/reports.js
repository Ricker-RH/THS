// routes/reports.js — 报告生成 API（SSE 流式） + 研报搜索 API
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { LLMTool } from '../tools/llmTool.js';
import { SearchTool } from '../tools/searchTool.js';
import { saveReport, getReports, getReport } from '../db/store.js';

const router = Router();
const llmTool = new LLMTool();
const searchTool = new SearchTool();

// POST /api/reports/generate — 流式生成报告
router.post('/generate', async (req, res) => {
  try {
    const { template = '行业周报', scope, date_range } = req.body;

    // 设置 SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const reportId = `rpt_${uuidv4().slice(0, 8)}`;

    // 流式生成
    for await (const event of llmTool.generateReportStream({ template, scope, date_range })) {
      if (event.event === 'done') {
        // 保存报告
        const report = {
          id: event.data.report_id || reportId,
          template,
          scope,
          date_range,
          generated_at: new Date().toISOString(),
        };
        saveReport(report);
      }
      res.write(`event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`);
    }

    res.end();
  } catch (error) {
    console.error('[Reports/Generate] Error:', error);
    res.write(`event: error\ndata: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});

// GET /api/reports/search — 联网搜索研报
// Query: ?q=关键词&code=股票代码&name=股票名称&type=类型&limit=数量
router.get('/search', async (req, res) => {
  try {
    const { q, code, name, type, limit = 8 } = req.query;
    const topK = parseInt(limit, 10) || 8;

    let results;

    if (q || code || name) {
      // 真实联网搜索
      results = await searchTool.searchReports(
        code || null,
        name || null,
        type || null,
        topK
      );
    } else {
      // 无关键词：返回财经要闻（东方财富首页）
      results = await searchTool.search('A股 研报 最新 评级 2024', topK);
    }

    res.json({
      query: q || code || name || '财经研报',
      results,
      total: results.length,
      source: 'duckduckgo',
    });
  } catch (error) {
    console.error('[Reports/Search] Error:', error);
    res.status(500).json({ error: error.message, results: [] });
  }
});

// GET /api/reports — 获取历史报告
router.get('/', (req, res) => {
  try {
    const reports = getReports();
    res.json({ items: reports, total: reports.length });
  } catch (error) {
    console.error('[Reports] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/reports/:id — 获取指定报告
router.get('/:id', (req, res) => {
  try {
    const report = getReport(req.params.id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }
    res.json(report);
  } catch (error) {
    console.error('[Reports/:id] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
