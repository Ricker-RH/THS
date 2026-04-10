// routes/chat.js — 智能问答 API（联网搜索优先架构）
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { LLMTool } from '../tools/llmTool.js';
import { retrievalService } from '../services/retrievalService.js';
import { modeDecisionService } from '../services/modeDecisionService.js';
import { getSystemPrompt, MODE_CONFIG, DISCLAIMERS } from '../prompts/systemPrompts.js';
import { saveSession, getSession } from '../db/store.js';

const router = Router();
const llmTool = new LLMTool();

// ══════════════════════════════════════════════
// 辅助函数：解析用户意图
// ══════════════════════════════════════════════
function parseIntent(query) {
  // 简单的意图解析：提取股票名称和主题
  const stockPatterns = [
    /(宁德时代|比亚迪|招商银行|中国平安|贵州茅台|苹果|特斯拉|腾讯|腾讯控股|百度|阿里巴巴)/,
    /(\d{6})/  // 股票代码
  ];
  
  let stock = null;
  for (const pattern of stockPatterns) {
    const match = query.match(pattern);
    if (match) {
      stock = match[1];
      break;
    }
  }

  if (!stock) {
    const genericCompanyMatch = query.match(/([\u4e00-\u9fa5A-Za-z0-9（）()·\s]{2,40}?(?:有限公司|集团|控股|科技|银行|消费金融|金融科技))/);
    if (genericCompanyMatch) {
      stock = genericCompanyMatch[1].trim();
    }
  }

  // 提取主题关键词
  const topicKeywords = ['毛利率', '营收', '净利润', '销量', '政策', '价格', '走势', '分析', '三季报', '中报', '季报', '财报', '财务状况', '年报', '业绩'];
  const topic = topicKeywords.find(kw => query.includes(kw)) || null;

  const quarterMatch = query.match(/(20\d{2})\s*年?\s*Q([1-4])/i) || query.match(/(20\d{2})\s*Q([1-4])/i);
  const yearMatch = query.match(/(20\d{2})年/);
  const timeIntent = quarterMatch
    ? { year: quarterMatch[1], quarter: `Q${quarterMatch[2]}`, raw: quarterMatch[0] }
    : yearMatch
      ? { year: yearMatch[1], raw: yearMatch[0] }
      : null;

  return { stock, topic, timeIntent, originalQuery: query };
}

function evaluateMaterials({ retrievalResult, webResults, intent }) {
  const timeIntent = intent.timeIntent;
  const officialWebCount = (webResults || []).filter(item => item.metadata?.trustLevel === 'high').length;
  const matchedOfficialWebCount = (webResults || []).filter(
    item => item.metadata?.trustLevel === 'high' && item.metadata?.timeMatched
  ).length;
  const matchedAnyWebCount = (webResults || []).filter(item => item.metadata?.timeMatched).length;
  const platformTimeMatchedCount = (retrievalResult?.results || []).filter(item => {
    if (!timeIntent) return true;
    const text = `${item.title || ''} ${item.content || ''} ${item.date || ''}`.toLowerCase();
    if (timeIntent.year && !text.includes(String(timeIntent.year).toLowerCase())) return false;
    if (timeIntent.quarter && !text.includes(timeIntent.quarter.toLowerCase())) return false;
    return true;
  }).length;

  const hasTimeIntent = Boolean(timeIntent);
  const hasMatchedOfficialMaterial = matchedOfficialWebCount > 0 || platformTimeMatchedCount > 0;
  const needsForwardFallback = hasTimeIntent && !hasMatchedOfficialMaterial;

  return {
    hasTimeIntent,
    officialWebCount,
    matchedOfficialWebCount,
    matchedAnyWebCount,
    platformTimeMatchedCount,
    needsForwardFallback,
  };
}

// ══════════════════════════════════════════════
// POST /api/chat — 非流式（联网搜索优先）
// ══════════════════════════════════════════════
router.post('/', async (req, res) => {
  try {
    const { query, session_id } = req.body;
    if (!query || query.trim().length === 0) {
      return res.status(400).json({ error: 'query is required' });
    }

    console.log(`[Chat] 收到问题: "${query}"`);

    // ═══ Step 1: 意图解析 ═══
    const intent = parseIntent(query);
    console.log(`[Chat] 意图解析: stock=${intent.stock || 'N/A'}, topic=${intent.topic || 'N/A'}, time=${intent.timeIntent?.raw || 'N/A'}`);

    // ═══ Step 2: 并行检索平台数据 + 联网搜索 ═══
    const useNativeWebSearch = llmTool.supportsNativeWebSearch();
    const [retrievalResult, webResults] = await Promise.all([
      retrievalService.searchAll({
        query,
        stock: intent.stock,
        topic: intent.topic,
        topK: 5
      }),
      useNativeWebSearch
        ? Promise.resolve([])
        : retrievalService.searchWeb(query, 5, {
            timeIntent: intent.timeIntent,
            stock: intent.stock,
            topic: intent.topic
          })
    ]);

    console.log(`[Chat] 平台数据: ${retrievalResult.stats.total}条, 联网数据: ${webResults.length}条`);

    // ═══ Step 3: 决定回答模式 ═══
    const modeDecision = modeDecisionService.decide(retrievalResult);
    const mode = modeDecision.mode;
    console.log(`[Chat] 回答模式: ${mode}`);

    // ═══ Step 4: 组装上下文和Prompt ═══
    // 联网搜索结果优先
    const materialAssessment = useNativeWebSearch
      ? {
          hasTimeIntent: Boolean(intent.timeIntent),
          officialWebCount: 0,
          matchedOfficialWebCount: 0,
          matchedAnyWebCount: 0,
          platformTimeMatchedCount: 0,
          needsForwardFallback: false,
          nativeWebSearch: true,
        }
      : evaluateMaterials({ retrievalResult, webResults, intent });
    const contextText = retrievalService.formatForLLM(retrievalResult.results, webResults);
    const systemPrompt = getSystemPrompt(mode, { needsForwardFallback: materialAssessment.needsForwardFallback });

    // ═══ Step 5: 调用LLM ═══
    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `${contextText}\n\n[检索约束]\n- 用户问题：${query}\n- 标的：${intent.stock || '未识别'}\n- 主题：${intent.topic || '未识别'}\n- 时间意图：${intent.timeIntent?.raw || '未明确指定'}\n- 平台时间匹配材料数：${materialAssessment.platformTimeMatchedCount}\n- 官方高可信网络来源数：${materialAssessment.officialWebCount}\n- 时间匹配的高可信官方来源数：${materialAssessment.matchedOfficialWebCount}\n- 时间匹配的全部网络来源数：${materialAssessment.matchedAnyWebCount}\n- ${useNativeWebSearch ? '你可以直接调用 web_search 工具检索最新公开信息，优先使用官方 IR、财报、公告、电话会和权威财经媒体。' : '若未检索到时间匹配的正式材料，必须切换为“前瞻研究模板”，不能伪装成正式财报点评。'}\n- [网络检索结果]中“检索用途:latest_known”的来源，可作为“最近已知情况”使用；即使与用户目标时间不完全匹配，也应总结其关键经营变化，并明确这是最近已知材料而非目标时点正式结果。\n- 只有在完全没有可用高可信或中可信最近材料时，才可以写“暂无可用的最近正式数据”。\n- 即使材料不足，也要尽量给出前瞻观察框架、关键业务线和建议继续跟踪，不能只写“无法分析”。\n\n[用户问题]\n${query}` }
    ];

    const llmResult = await llmTool.callWithMessages(messages, { useWebSearch: useNativeWebSearch });

    // ═══ Step 6: 组装响应（引用带真实可跳转URL） ═══
    const allCitations = [
      ...webResults.map((item, idx) => ({
        id: `W${idx + 1}`,
        title: item.title || item.snippet?.slice(0, 30) || '网络来源',
        url: item.metadata?.url || item.url || null,  // 优先从 metadata 取真实 URL
        source: item.source,
        date: item.date,
        type: 'web',
        relevance: item.relevance,
        snippet: item.snippet
      })),
      ...retrievalResult.results.map((item, idx) => ({
        id: `P${idx + 1}`,
        title: item.title || item.source || item.content?.slice(0, 30) || '平台数据',
        url: item.metadata?.url || null,
        source: item.source,
        date: item.date,
        type: item.type,
        relevance: item.relevance,
        snippet: item.content?.slice(0, 150) || item.excerpt
      }))
    ];

    const response = {
      session_id: session_id || uuidv4(),
      answer: llmResult.answer,
      mode: mode,
      mode_config: MODE_CONFIG[mode],
      citations: llmResult.citations?.length ? llmResult.citations : allCitations,
      stats: retrievalResult.stats,
      webSearchCount: useNativeWebSearch ? (llmResult.citations?.length || 0) : webResults.length,
      disclaimer: DISCLAIMERS[MODE_CONFIG[mode].disclaimer],
      materialAssessment
    };

    // ═══ Step 7: 保存会话 ═══
    let session;
    if (session_id) session = getSession(session_id);
    if (!session) {
      session = { id: uuidv4(), title: query.slice(0, 30), messages: [] };
    }
    session.messages.push({ role: 'user', content: query, time: new Date().toISOString() });
    session.messages.push({
      role: 'assistant',
      content: llmResult.answer,
      mode: mode,
      citations: response.citations,
      time: new Date().toISOString()
    });
    saveSession(session);
    response.session_id = session.id;

    res.json(response);

  } catch (error) {
    console.error('[Chat] Error:', error);
    res.status(500).json({ 
      error: error.message,
      mode: 'web_enhanced',
      answer: '抱歉，系统处理出现问题。请稍后重试。'
    });
  }
});

// ══════════════════════════════════════════════
// POST /api/chat/stream — SSE流式（联网搜索优先）
// ══════════════════════════════════════════════
router.post('/stream', async (req, res) => {
  try {
    const { query, session_id } = req.body;
    if (!query || query.trim().length === 0) {
      return res.status(400).json({ error: 'query is required' });
    }

    console.log(`[Chat/Stream] 收到问题: "${query}"`);

    // ═══ 建立 SSE 连接 ═══
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    // ═══ Step 1: 意图解析 ═══
    const intent = parseIntent(query);
    
    // ═══ 发送会话ID ═══
    let session;
    if (session_id) session = getSession(session_id);
    if (!session) {
      session = { id: uuidv4(), title: query.slice(0, 30), messages: [] };
    }
    res.write(`event: session\ndata: ${JSON.stringify({ session_id: session.id }) }\n\n`);

    // ═══ 发送检索状态 ═══
    res.write(`event: status\ndata: ${JSON.stringify({ status: 'retrieving', message: '正在联网搜索…' }) }\n\n`);

    // ═══ Step 2: 并行检索平台数据 + 联网搜索 ═══
    const useNativeWebSearch = llmTool.supportsNativeWebSearch();
    const [retrievalResult, webResults] = await Promise.all([
      retrievalService.searchAll({
        query,
        stock: intent.stock,
        topic: intent.topic,
        topK: 5
      }),
      useNativeWebSearch
        ? Promise.resolve([])
        : retrievalService.searchWeb(query, 5, {
            timeIntent: intent.timeIntent,
            stock: intent.stock,
            topic: intent.topic
          })
    ]);

    console.log(`[Chat/Stream] 平台数据: ${retrievalResult.stats.total}条, 联网数据: ${webResults.length}条`);

    // ═══ Step 3: 决定回答模式 ═══
    const modeDecision = modeDecisionService.decide(retrievalResult);
    const mode = modeDecision.mode;
    
    // 发送模式信息
    res.write(`event: mode\ndata: ${JSON.stringify({
      mode: mode,
      config: MODE_CONFIG[mode],
      reason: modeDecision.reason,
      stats: retrievalResult.stats,
      webSearchCount: webResults.length
    }) }\n\n`);

    // ═══ 发送联网搜索结果 ═══
    res.write(`event: status\ndata: ${JSON.stringify({ status: 'web_search_done', message: useNativeWebSearch ? '模型将使用 web_search 自主检索' : `联网搜索到 ${webResults.length} 条结果` }) }\n\n`);

    // ═══ 发送生成状态 ═══
    res.write(`event: status\ndata: ${JSON.stringify({ status: 'generating', message: '正在生成答案…' }) }\n\n`);

    // ═══ Step 4: 组装上下文和Prompt ═══
    const materialAssessment = useNativeWebSearch
      ? {
          hasTimeIntent: Boolean(intent.timeIntent),
          officialWebCount: 0,
          matchedOfficialWebCount: 0,
          matchedAnyWebCount: 0,
          platformTimeMatchedCount: 0,
          needsForwardFallback: false,
          nativeWebSearch: true,
        }
      : evaluateMaterials({ retrievalResult, webResults, intent });
    const contextText = retrievalService.formatForLLM(retrievalResult.results, webResults);
    const systemPrompt = getSystemPrompt(mode, { needsForwardFallback: materialAssessment.needsForwardFallback });

    // ═══ Step 5: 流式调用LLM ═══
    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `${contextText}\n\n[检索约束]\n- 用户问题：${query}\n- 标的：${intent.stock || '未识别'}\n- 主题：${intent.topic || '未识别'}\n- 时间意图：${intent.timeIntent?.raw || '未明确指定'}\n- 平台时间匹配材料数：${materialAssessment.platformTimeMatchedCount}\n- 官方高可信网络来源数：${materialAssessment.officialWebCount}\n- 时间匹配的高可信官方来源数：${materialAssessment.matchedOfficialWebCount}\n- 时间匹配的全部网络来源数：${materialAssessment.matchedAnyWebCount}\n- ${useNativeWebSearch ? '你可以直接调用 web_search 工具检索最新公开信息，优先使用官方 IR、财报、公告、电话会和权威财经媒体。' : '若未检索到时间匹配的正式材料，必须切换为“前瞻研究模板”，不能伪装成正式财报点评。'}\n- [网络检索结果]中“检索用途:latest_known”的来源，可作为“最近已知情况”使用；即使与用户目标时间不完全匹配，也应总结其关键经营变化，并明确这是最近已知材料而非目标时点正式结果。\n- 只有在完全没有可用高可信或中可信最近材料时，才可以写“暂无可用的最近正式数据”。\n- 即使材料不足，也要尽量给出前瞻观察框架、关键业务线和建议继续跟踪，不能只写“无法分析”。\n\n[用户问题]\n${query}` }
    ];

    const stream = llmTool.streamCallWithMessages(messages, { useWebSearch: useNativeWebSearch });
    let fullContent = '';

    for await (const chunk of stream) {
      if (chunk.done) break;
      if (chunk.token) {
        fullContent += chunk.token;
        res.write(`event: token\ndata: ${JSON.stringify({ token: chunk.token }) }\n\n`);
      }
    }

    // ═══ Step 6: 发送完成信号（引用带真实可跳转URL） ═══
    const allCitations = [
      ...webResults.map((item, idx) => ({
        id: `W${idx + 1}`,
        title: item.title || item.snippet?.slice(0, 30) || '网络来源',
        url: item.metadata?.url || item.url || null,  // 优先从 metadata 取真实 URL
        source: item.source,
        date: item.date,
        type: 'web',
        relevance: item.relevance,
        snippet: item.snippet
      })),
      ...retrievalResult.results.map((item, idx) => ({
        id: `P${idx + 1}`,
        title: item.title || item.source || item.content?.slice(0, 30) || '平台数据',
        url: item.metadata?.url || null,
        source: item.source,
        date: item.date,
        type: item.type,
        relevance: item.relevance,
        snippet: item.content?.slice(0, 150) || item.excerpt
      }))
    ];

    res.write(`event: done\ndata: ${JSON.stringify({
      mode: mode,
      config: MODE_CONFIG[mode],
      citations: allCitations,
      stats: retrievalResult.stats,
      webSearchCount: webResults.length,
      disclaimer: DISCLAIMERS[MODE_CONFIG[mode].disclaimer],
      materialAssessment
    }) }\n\n`);

    // ═══ Step 7: 保存会话 ═══
    session.messages.push({ role: 'user', content: query, time: new Date().toISOString() });
    session.messages.push({
      role: 'assistant',
      content: fullContent,
      mode: mode,
      citations: allCitations,
      time: new Date().toISOString()
    });
    saveSession(session);

    res.end();

  } catch (error) {
    console.error('[Chat/Stream] Error:', error);
    res.write(`event: error\ndata: ${JSON.stringify({ error: error.message }) }\n\n`);
    res.end();
  }
});

export default router;
