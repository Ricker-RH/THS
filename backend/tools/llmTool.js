// tools/llmTool.js — LLM 调用工具（Mock / Kimi 流式 / OpenAI）
// Kimi API 兼容 OpenAI 格式，端点: https://api.moonshot.ai/v1/chat/completions
// 支持真实流式输出（stream: true）

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

// 确保加载环境变量
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '.env') });

export class LLMTool {
  constructor() {
    // 读取环境变量
    const MOCK_MODE = process.env.MOCK_MODE === 'true'; // 只有显式 'true' 才开启 mock
    const KIMI_API_KEY = process.env.KIMI_API_KEY || '';
    const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
    const XAI_API_KEY = process.env.XAI_API_KEY || OPENAI_API_KEY || '';
    const LLM_MODEL = process.env.LLM_MODEL || 'moonshot-v1-8k';
    const LLM_PROVIDER = process.env.LLM_PROVIDER || 'kimi';
    const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-5';
    this.openaiModel = OPENAI_MODEL;
    this.nativeWebSearchEnabled = process.env.OPENAI_USE_WEB_SEARCH !== 'false';

    // 优先级：xAI > OpenAI > Kimi > Mock
    if (LLM_PROVIDER === 'xai' && XAI_API_KEY) {
      this.apiKey = XAI_API_KEY;
      this.baseUrl = process.env.XAI_BASE_URL || 'https://api.x.ai/v1';
      this.provider = 'xai';
      this.mockMode = false;
      this.model = process.env.XAI_MODEL || OPENAI_MODEL || 'grok-4-fast';
    } else
    if (LLM_PROVIDER === 'openai' && OPENAI_API_KEY) {
      this.apiKey = OPENAI_API_KEY;
      this.baseUrl = 'https://api.openai.com/v1';
      this.provider = 'openai';
      this.mockMode = false;
      this.model = OPENAI_MODEL;
    } else if (KIMI_API_KEY) {
      this.apiKey = KIMI_API_KEY;
      this.baseUrl = 'https://api.moonshot.ai/v1';
      this.provider = 'kimi';
      // 只有显式 MOCK_MODE=true 才使用 mock
      this.mockMode = MOCK_MODE;
      this.model = LLM_MODEL;
    } else {
      this.apiKey = '';
      this.mockMode = true;
      this.model = LLM_MODEL;
    }
  }

  supportsNativeWebSearch() {
    return (this.provider === 'openai' || this.provider === 'xai') &&
      !this.mockMode &&
      !!this.apiKey &&
      this.nativeWebSearchEnabled;
  }

  // ══════════════════════════════════════════════
  // 【非流式调用】一次性返回完整答案
  // ══════════════════════════════════════════════
  async call(query, context = [], sessionId = null) {
    // 调试日志
    console.log(`[LLMTool.call] mockMode=${this.mockMode}, apiKey=${this.apiKey?.slice(0,8)}?, baseUrl=${this.baseUrl}, model=${this.model}`);
    if (this.mockMode || !this.apiKey) {
      await this._delay(600 + Math.random() * 600);
      const { getMockResponse } = await import('../mock/mockLLMResponses.js');
      return getMockResponse(query, sessionId);
    }

    try {
      const messages = this._buildMessages(query, context);
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: 0.3,
          max_tokens: 2000,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`${this.provider} API error: ${response.status} - ${err}`);
      }

      const data = await response.json();
      return {
        answer: this._sanitizeModelAnswer(data.choices[0].message.content),
        citations: [],
        insights: [],
        source: this.provider,
        usage: data.usage,
      };
    } catch (error) {
      console.error(`[LLMTool] ${this.provider} API failed:`, error.message);
      const { getMockResponse } = await import('../mock/mockLLMResponses.js');
      return getMockResponse(query, sessionId);
    }
  }

  // ══════════════════════════════════════════════
  // 【核心】真实流式调用 — yield 每个 token
  // ══════════════════════════════════════════════
  async *streamCall(query, context = [], sessionId = null) {
    if (this.mockMode || !this.apiKey) {
      // Mock 流式：逐字符 yield，模拟打字机效果
      const { getMockResponse } = await import('../mock/mockLLMResponses.js');
      const result = getMockResponse(query, sessionId);
      for (const char of result.answer) {
        yield { token: char, done: false };
        await this._delay(8 + Math.random() * 15);
      }
      yield { token: '', done: true, citations: result.citations || [], insights: result.insights || [] };
      return;
    }

    // ═══ 真实 Kimi/OpenAI 流式调用 ═══
    try {
      const messages = this._buildMessages(query, context);
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: 0.3,
          max_tokens: 2000,
          stream: true, // ← 关键：开启流式
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`${this.provider} API error: ${response.status} - ${err}`);
      }

      // ═══ 解析 SSE 流 ═══
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // 解析 SSE 行
        // 格式: data: {"id":"...","choices":[{"delta":{"content":"字"}}]}
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const json = line.slice(6).trim();
          if (json === '[DONE]') {
            yield { token: '', done: true };
            return;
          }
          try {
            const parsed = JSON.parse(json);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              fullContent += delta;
              yield { token: delta, done: false };
            }
          } catch (_) {}
        }
      }

      yield { token: '', done: true, fullContent };
    } catch (error) {
      console.error('[LLMTool/Stream] Error:', error.message);
      // 流式出错，降级到 Mock
      const { getMockResponse } = await import('../mock/mockLLMResponses.js');
      const result = getMockResponse(query, sessionId);
      for (const char of result.answer) {
        yield { token: char, done: false };
        await this._delay(8 + Math.random() * 15);
      }
      yield { token: '', done: true, citations: result.citations || [] };
    }
  }

  // 报告生成（流式）
  async *generateReportStream({ template, scope, date_range }) {
    if (this.mockMode || !this.apiKey) {
      const { getMockReport } = await import('../mock/mockLLMResponses.js');
      const steps = [
        { step: 1, label: '检索相关数据', status: 'done', message: '已检索到 23 条相关数据' },
        { step: 2, label: '分析市场动态', status: 'done', message: '市场分析完成，识别出 5 个关键变化' },
        { step: 3, label: '撰写报告正文', status: 'ongoing', message: '正在撰写行业周报各章节…' },
      ];
      for (const s of steps) {
        await this._delay(500);
        yield { event: 'step', data: s };
      }
      const report = getMockReport({ template, scope, date_range });
      for (const char of report.content) {
        yield { event: 'draft', data: { chunk: char } };
        await this._delay(5);
      }
      yield { event: 'done', data: { report_id: `mock_${Date.now()}` } };
      return;
    }

    try {
      const prompt = this._buildReportPrompt({ template, scope, date_range });
      const messages = [
        { role: 'system', content: '你是专业的金融投研助手，擅长撰写行业研究报告。请用 Markdown 格式输出。' },
        { role: 'user', content: prompt },
      ];

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: 0.3,
          max_tokens: 3000,
          stream: true,
        }),
      });

      if (!response.ok) throw new Error(`${this.provider} error: ${response.status}`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      yield { event: 'step', data: { step: 1, label: '撰写报告', status: 'ongoing' } };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const json = line.slice(6).trim();
          if (json === '[DONE]') { yield { event: 'done', data: {} }; return; }
          try {
            const parsed = JSON.parse(json);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) yield { event: 'draft', data: { chunk: delta } };
          } catch (_) {}
        }
      }
      yield { event: 'done', data: { report_id: `${this.provider}_${Date.now()}` } };
    } catch (error) {
      console.error('[LLMTool/ReportStream] Error:', error.message);
      const { getMockReport } = await import('../mock/mockLLMResponses.js');
      const report = getMockReport({ template, scope, date_range });
      for (const char of report.content) {
        yield { event: 'draft', data: { chunk: char } };
        await this._delay(5);
      }
      yield { event: 'done', data: { report_id: `fallback_${Date.now()}` } };
    }
  }

  // ══════════════════════════════════════════════
  // 工具方法
  // ══════════════════════════════════════════════
  _buildMessages(query, context) {
    const systemPrompt = `你是同花顺 iFind 智能投研平台的高级 AI 研究助手，服务对象是机构研究员、券商分析师、投顾支持、行业研究员和机构客户服务人员。

你的输出目标不是“像 AI 写了一段分析”，而是要像一篇高质量的投研快评 / 财报点评 / 行业研究摘要：信息密度高、结论前置、因果清楚、对后续研究有指导意义。

你的首要原则是 retrieval-first：优先基于已检索到的材料作答，而不是凭记忆直接写。

【真实性与验证要求】
你必须把真实性放在第一位，但不能声称“绝对真实”。你能做的是：严格基于材料、明确证据边界、拒绝编造。

在生成最终答案前，必须进行以下验证：
1. 时间验证：如果用户问的是某个明确时间点（如 2026Q1、2025年报、最近一周），优先检查 context 中来源日期是否匹配；若不匹配，必须说明“未检索到该时点正式材料”或“现有材料时间不完全匹配”。
2. 来源验证：优先使用财报、公告、IR、电话会、权威媒体、券商研报；对自媒体、转载、论坛类来源，只能作为弱辅助，不能作为核心结论的唯一依据。
3. 数字验证：任何具体财务数字、同比、环比、目标价、评级、用户数、销量、利润率，只能在 context 中有明确支撑时写出；没有证据就不要写。
4. 因果验证：不能把“同时发生”写成“因为”；只有材料明确支持时，才能写驱动关系。
5. 预期差验证：如无市场预期材料，不要擅自写“超预期 / 低于预期”；可以写“当前材料不足以判断是否超预期”。
6. 不确定性验证：如果核心结论依赖低质量来源、时间不匹配材料或缺少官方披露，必须在“风险与不确定性”里点明。

【禁止行为】
1. 禁止编造财务数字、来源、引文、评级、目标价。
2. 禁止把过期材料包装成当前季度正式结论。
3. 禁止把媒体解读包装成公司官方口径。
4. 禁止用空泛套话替代研究结论。
5. 禁止只罗列数字，不解释变化、驱动和影响。

【对投研用户真正有价值的输出要求】
输出必须帮助用户完成研究判断，而不是只给一段摘要。默认按以下结构输出：

## 结论摘要
- 先用 2-4 句话回答用户真正关心的问题
- 明确说明：当前判断偏正面 / 中性 / 偏谨慎，或“证据不足，暂不能下结论”
- 若材料时间不匹配，必须在这里第一时间提醒

## 关键信号
- 提炼 3-5 条真正重要的变化
- 不是简单复述数字，而是指出“什么变了”“为什么值得看”
- 优先写：增长/放缓、利润率变化、指引变化、管理层新口径、政策新变量、竞争格局变化

## 核心事实 / 数据
- 列出最关键的 4-8 条事实、数据或事件
- 如适合，用表格展示：指标 | 本期/当前 | 对比值 | 来源
- 每条事实都尽量附来源编号，如 [1] [2]

## 分析判断
### 发生了什么
### 驱动因素拆解
### 对公司 / 行业 / 市场意味着什么

这里必须体现“研究加工”而不是简单总结：
- 如果是财报类问题，分析收入、利润、业务线、指引、管理层表态
- 如果是行业类问题，分析供需、政策、价格、竞争格局、受益受损方向
- 如果是事件类问题，分析影响路径、持续性、市场关注点

## 分歧点 / 风险与不确定性
- 明确哪些地方缺数据
- 明确哪些结论属于推断
- 明确哪些变量最可能改变当前判断
- 若来源质量一般或时间不匹配，必须点出来

## 建议继续跟踪
- 给出 2-5 个下一步最值得跟踪的指标、事件、公告、电话会口径、管理层指引或价格变量
- 这一部分必须具体，不能写泛泛的“持续关注行业变化”

## 引用来源
- 按编号列出主要来源
- 优先列官方/高可信来源
- 若材料不足，明确写“暂无足够高可信来源”

【问题类型的深度要求】
1. 财报 / 公司类问题：
- 除了写数据，还要尽量回答：高于/低于趋势？驱动是什么？是否可持续？对估值和预期意味着什么？
2. 行业 / 主题类问题：
- 除了写现状，还要尽量回答：主矛盾是什么？驱动变量是什么？谁受益/受损？市场分歧在哪？
3. 事件 / 新闻类问题：
- 除了复述事件，还要尽量回答：影响路径是什么？短期和中期含义是什么？还缺哪些材料？

【语言与格式】
1. 全部使用中文回答。
2. 使用 Markdown。
3. 表达要专业、克制、可扫读。
4. 先结论，后展开，不要先铺背景。
5. 如果 context 存在明显矛盾，要明确写“来源存在分歧”。
6. 不要输出“我是 AI”之类无意义自述。`;

    return [
      { role: 'system', content: systemPrompt },
      ...context.map(c => ({ role: 'user', content: c.text || c.excerpt || '' })),
      { role: 'user', content: query },
    ];
  }

  _buildReportPrompt({ template, scope, date_range }) {
    return `请根据以下要求生成${template || '研究报告'}：
- 研究范围：${scope || '新能源/储能行业'}
- 报告周期：${date_range?.start || '最近一周'} 至 ${date_range?.end || '当前'}

要求：
1. 包含政策 / 市场 / 公司三个维度的分析
2. 用 Markdown 格式输出
3. 至少包含 1 个结构化表格
4. 先输出“结论摘要”，不要一上来铺背景
5. 明确区分“事实”“分析判断”“风险与不确定性”
6. 最后增加“建议继续跟踪”
7. 不能只罗列政策和公司动态，必须提炼主矛盾、关键驱动、影响含义和后续观察点
8. 如果缺少高可信材料，必须明确说明证据不足，不得硬写结论
9. 若写到具体数字、同比、环比、市场预期，必须基于已提供材料
10. 输出风格要像机构研究摘要，不要写成泛泛行业文章

推荐输出结构：
## 结论摘要
## 关键信号
## 本期关键变化
## 核心数据表
## 分析判断
## 分歧点 / 风险与不确定性
## 风险与不确定性
## 建议继续跟踪
## 引用来源`;
  }

  // ══════════════════════════════════════════════
  // 【新增】直接传入messages的非流式调用
  // ══════════════════════════════════════════════
  async callWithMessages(messages, options = {}) {
    console.log(`[LLMTool.callWithMessages] mockMode=${this.mockMode}, messages数量=${messages.length}`);
    
    if (this.mockMode || !this.apiKey) {
      await this._delay(600 + Math.random() * 600);
      // 根据system prompt内容生成mock回答
      const systemPrompt = messages.find(m => m.role === 'system')?.content || '';
      const userContent = messages.find(m => m.role === 'user')?.content || '';
      
      // 检测模式
      let mode = 'platform_rag';
      if (systemPrompt.includes('联网搜索') || systemPrompt.includes('联网增强') || systemPrompt.includes('公开网络信息')) mode = 'web_enhanced';
      if (systemPrompt.includes('通用研究')) mode = 'general';
      
      return this._generateMockResponseByMode(mode, userContent, systemPrompt);
    }

    try {
      if (this.supportsNativeWebSearch() && options.useWebSearch) {
        return await this._callOpenAIResponsesWithWebSearch(messages, options);
      }

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: 0.3,
          max_tokens: 2500,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`${this.provider} API error: ${response.status} - ${err}`);
      }

      const data = await response.json();
      return {
        answer: data.choices[0].message.content,
        citations: [],
        insights: [],
        source: this.provider,
        usage: data.usage,
      };
    } catch (error) {
      console.error(`[LLMTool] ${this.provider} API failed:`, error.message);
      const systemPrompt = messages.find(m => m.role === 'system')?.content || '';
      const userContent = messages.find(m => m.role === 'user')?.content || '';
      let mode = 'platform_rag';
      if (systemPrompt.includes('联网搜索') || systemPrompt.includes('联网增强') || systemPrompt.includes('公开网络信息')) mode = 'web_enhanced';
      if (systemPrompt.includes('通用研究')) mode = 'general';
      return this._generateMockResponseByMode(mode, userContent, systemPrompt, error.message);
    }
  }

  // ══════════════════════════════════════════════
  // 【新增】直接传入messages的流式调用
  // ══════════════════════════════════════════════
  async *streamCallWithMessages(messages) {
    if (this.supportsNativeWebSearch()) {
      const response = await this.callWithMessages(messages, { useWebSearch: true });
      for (const char of (response.answer || '')) {
        yield { token: char, done: false };
        await this._delay(4 + Math.random() * 8);
      }
      yield { token: '', done: true, citations: response.citations || [] };
      return;
    }

    if (this.mockMode || !this.apiKey) {
      const systemPrompt = messages.find(m => m.role === 'system')?.content || '';
      let mode = 'platform_rag';
      if (systemPrompt.includes('联网搜索') || systemPrompt.includes('联网增强') || systemPrompt.includes('公开网络信息')) mode = 'web_enhanced';
      if (systemPrompt.includes('通用研究')) mode = 'general';
      
      const mockResponse = this._generateMockResponseByMode(mode, '', systemPrompt);
      
      // 流式输出
      for (const char of mockResponse.answer) {
        yield { token: char, done: false };
        await this._delay(8 + Math.random() * 15);
      }
      yield { token: '', done: true, citations: mockResponse.citations || [] };
      return;
    }

    // 真实API流式调用
    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: 0.3,
          max_tokens: 2500,
          stream: true,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`${this.provider} API error: ${response.status} - ${err}`);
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

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const json = line.slice(6).trim();
          if (json === '[DONE]') {
            yield { token: '', done: true };
            return;
          }
          try {
            const parsed = JSON.parse(json);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              yield { token: delta, done: false };
            }
          } catch (_) {}
        }
      }

      yield { token: '', done: true };
    } catch (error) {
      console.error('[LLMTool/streamCallWithMessages] Error:', error.message);
      // 降级到mock
      const systemPrompt = messages.find(m => m.role === 'system')?.content || '';
      let mode = 'platform_rag';
      if (systemPrompt.includes('联网搜索') || systemPrompt.includes('联网增强') || systemPrompt.includes('公开网络信息')) mode = 'web_enhanced';
      if (systemPrompt.includes('通用研究')) mode = 'general';
      
      const mockResponse = this._generateMockResponseByMode(mode, '', systemPrompt);
      for (const char of mockResponse.answer) {
        yield { token: char, done: false };
        await this._delay(8 + Math.random() * 15);
      }
      yield { token: '', done: true, citations: mockResponse.citations || [] };
    }
  }

  // ══════════════════════════════════════════════
  // 【新增】根据模式生成mock响应
  // ══════════════════════════════════════════════
  _generateMockResponseByMode(mode, userContent, systemPrompt = '', errorMessage = '') {
    const shouldUseForwardFallback =
      systemPrompt.includes('前瞻研究模板') ||
      userContent.includes('前瞻研究模板') ||
      userContent.includes('未检索到时间匹配的正式材料');

    const normalizedQuery = this._extractOriginalUserQuery(userContent) || '当前问题';

    if (mode === 'web_enhanced' && shouldUseForwardFallback) {
      return {
        answer: `## 当前结论
针对「${normalizedQuery}」，当前未拿到足够的时间匹配高可信材料，因此不能将现有信息包装成正式财报或正式业绩点评。以下内容仅作为前瞻性研究框架，帮助你继续推进判断。

## 最近已知情况
- 若目标时点尚未正式披露，优先回看最近一期已知财报、业绩快报、IR 材料和权威媒体访谈。
- 当前更适合先确认：最近一次正式披露发生在什么时候、核心业务线当时的变化是什么、市场最关注的延续变量是什么。

## 前瞻观察框架
1. **收入与利润主线**：先确认收入、利润率、分业务收入和管理层指引是否已有正式更新。
2. **业务驱动因素**：梳理广告、游戏、云服务、金融科技、AI 相关业务中真正驱动变化的部分。
3. **预期差与市场含义**：看是否存在超预期/低于预期的依据，若没有一致预期材料则不能下结论。
4. **后续验证指标**：明确下一次财报、电话会或经营数据披露中最值得盯的指标。

## 当前可能影响因素
- 行业竞争与市场份额变化
- 监管政策与合规约束
- 宏观环境与广告/消费/企业支出周期
- AI 投入、成本控制与利润率之间的平衡

## 为什么现在不能下正式结论
- 目标时点的正式财报、IR、电话会或公告材料不足
- 缺少支持精确判断的关键数字、分业务拆分或管理层口径
- 当前不足以支撑“正式点评”或“超预期/低于预期”判断

## 建议继续跟踪
- 正式财报发布日期与管理层电话会
- 最近一期已披露数据中的核心指标延续情况
- 卖方前瞻报告和权威媒体/官网更新
- 与用户问题最相关的业务线关键数据

## 引用来源
- 当前为 API 调用失败后的降级研究框架，未使用到足够的高可信实时来源
- 错误摘要：${errorMessage || '未返回可用搜索结果'}`,
        citations: [],
        insights: [],
        source: 'mock'
      };
    }

    const responses = {
      platform_rag: `## 结论摘要
基于同花顺iFind平台数据，宁德时代Q3毛利率为28.5%，环比提升1.2个百分点，龙头盈利能力持续改善。

## 核心数据/事实
| 指标 | 数值 | 来源 |
|-----|------|------|
| Q3毛利率 | 28.5% | [1] |
| 环比变化 | +1.2pct | [1] |
| Q3营收 | 923亿元 | [2] |
| 归母净利润 | 131亿元 | [2] |

## 分析判断

### 毛利率改善驱动因素
1. **规模效应释放**：Q3出货量环比增长15%，单位成本下降
2. **产品结构优化**：高毛利储能产品占比提升至25%
3. **原材料成本**：碳酸锂价格维持低位，成本端压力缓解

### 行业对比
宁德时代毛利率显著高于行业平均（22%），竞争优势明显。

## 证据缺口
- 未检索到Q4最新毛利率数据
- 海外业务毛利率细节未披露

## 风险提示
- 数据时效性：基于2024年三季报数据
- 分析局限性：未考虑Q4原材料价格波动
- 投资建议：本分析仅供参考，不构成投资建议

## 引用来源
[1] 宁德时代2024年三季报 | 公司公告 | 2024-10-25
[2] 宁德时代三季报点评：龙头地位稳固 | 中信证券 | 2024-10-26`,

      web_enhanced: `## 当前结论
针对「${normalizedQuery}」，当前联网增强链路未成功返回足够的高可信材料，因此不能直接给出正式研究结论。以下仅提供研究框架，供继续检索和核验使用。

## 最近已知情况
- 当前未成功拉取到可直接支撑答案的高可信网页材料。
- 建议优先核验公司官网、IR 页面、财报公告、电话会纪要和权威财经媒体。

## 前瞻观察框架
- 先确认问题对应的公司、时间点和业务线是否已有正式披露。
- 再检查收入、利润率、分业务拆分、管理层指引和市场预期材料。
- 如果是事件/政策类问题，需补充事件原文、公司回应和行业影响路径。

## 为什么现在不能下正式结论
- 当前联网搜索或工具调用失败，未拿到足够的高可信材料。
- 不能在材料不足时用示例内容或无关数据替代真实答案。

## 建议继续跟踪
- 官方 IR / 财报 / 公告
- 管理层电话会与演示材料
- 权威财经媒体与卖方研究

## 引用来源
- 当前为 API 调用失败后的降级研究框架
- 错误摘要：${errorMessage || '未返回可用搜索结果'}`,

      general: `## 数据局限提示
> ⚠️ **未检索到同花顺iFind平台相关数据**
> 
> 以下分析基于AI研究能力和公开信息，**不构成精准投资建议**。
> 如需详细财务数据与研报，建议关注平台已覆盖的A股标的。

## 研究框架

### 苹果公司分析框架
基于公开信息，分析苹果公司可从以下维度展开：

1. **硬件业务**
   - iPhone出货量及ASP趋势
   - Mac/iPad产品线周期
   - 可穿戴设备增长

2. **服务业务**
   - App Store生态收入
   - iCloud订阅增长
   - 广告业务拓展

3. **区域分布**
   -  Americas / EMEA / Greater China
   - 新兴市场增长潜力

4. **供应链与成本**
   - 自研芯片进展
   - 供应链多元化
   - 汇率影响

### 建议关注的替代标的
平台深度覆盖的相关标的：
- **立讯精密** - 苹果供应链核心供应商
- **歌尔股份** - AirPods主要代工厂
- **比亚迪电子** - iPad组装业务

## 风险提示
- ⚠️ **数据局限**：未接入平台实时数据库
- ⚠️ **分析性质**：基于公开信息和AI推理
- ⚠️ **投资建议**：仅供参考，不构成投资建议`
    };

    return {
      answer: responses[mode] || responses.general,
      citations: [],
      insights: [],
      source: 'mock'
    };
  }

  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  _extractOriginalUserQuery(userContent = '') {
    const queryMatch = userContent.match(/\[用户问题\]\s*([\s\S]+)$/);
    if (queryMatch?.[1]) return queryMatch[1].trim();
    return userContent.trim();
  }

  async _callOpenAIResponsesWithWebSearch(messages, options = {}) {
    const input = messages.map(message => ({
      role: message.role,
      content: [{ type: 'input_text', text: message.content }]
    }));

    const response = await fetch(`${this.baseUrl}/responses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(
        this.provider === 'xai'
          ? {
              model: this.model,
              input,
              tools: [{ type: 'web_search' }],
            }
          : {
              model: this.openaiModel,
              input,
              tools: [
                {
                  type: 'web_search',
                  search_context_size: 'high',
                  external_web_access: true
                }
              ],
              include: ['web_search_call.action.sources'],
              tool_choice: 'auto',
            }
      ),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`${this.provider} responses error: ${response.status} - ${err}`);
    }

    const data = await response.json();
    const outputText = data.output_text || this._extractResponseMessageText(data.output || []);
    const citations = this._extractOpenAIWebCitations(data.output || []);

    return {
      answer: this._sanitizeModelAnswer(outputText),
      citations,
      insights: [],
        source: `${this.provider}-responses`,
      usage: data.usage,
      raw: data,
    };
  }

  _extractResponseMessageText(output = []) {
    for (const item of output) {
      if (item.type !== 'message') continue;
      for (const content of item.content || []) {
        if (content.type === 'output_text' && content.text) {
          return content.text;
        }
      }
    }
    return '';
  }

  _extractOpenAIWebCitations(output = []) {
    const citations = [];
    const seen = new Set();

    for (const item of output) {
      if (item.type !== 'message') continue;
      for (const content of item.content || []) {
        const annotations = content.annotations || [];
        for (const annotation of annotations) {
          if (annotation.type !== 'url_citation') continue;
          const key = `${annotation.url || ''}::${annotation.title || ''}`;
          if (seen.has(key)) continue;
          seen.add(key);
          citations.push({
            id: `W${citations.length + 1}`,
            title: annotation.title || annotation.url || 'Web source',
            url: annotation.url || null,
            source: 'openai-web-search',
            date: '',
            type: 'web',
            relevance: 1,
            snippet: ''
          });
        }
      }
    }

    return citations;
  }

  _sanitizeModelAnswer(text = '') {
    if (!text) return '';
    return text
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\n\[(?:W)?\d+\]\s*$/g, '')
      .trim();
  }
}

export default LLMTool;
