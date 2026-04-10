// tools/researchTool.js — AI 联网调研工具（可溯源版本）
// 技术栈：Kimi Moonshot API + Bing 搜索 + SSE 流式输出
// 特点：真实联网搜索 → 每条数据都有来源链接可验证

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '.env') });

const KIMI_API_KEY = process.env.KIMI_API_KEY || '';
const LLM_MODEL = process.env.LLM_MODEL || 'moonshot-v1-8k';

export class ResearchTool {
  constructor() {
    this.mockMode = !KIMI_API_KEY;
  }

  /**
   * 联网调研主方法（可溯源版本）
   * 流程：真实搜索 → 收集结果 → 发送给 Kimi → 流式生成报告
   */
  async *research(query, { onChunk, onSource } = {}) {
    if (this.mockMode) {
      yield* this._mockResearch(query, onChunk);
      return;
    }

    const apiUrl = 'https://api.moonshot.ai/v1/chat/completions';

    // ===== 第一步：执行真实搜索（多引擎） =====
    if (onSource) {
      onSource({ category: '🔍', title: '正在联网搜索...', source: '系统' });
    }

    // 搜索多个维度（优化 query 获取更精准的财经来源）
    const searchQueries = [
      { label: '研报', q: `${query} site:eastmoney.com OR site:cls.cn 研报 评级 2026` },
      { label: '新闻', q: `${query} site:10jqka.com.cn OR site:ths.com 股票 资讯 2026` },
      { label: '公告', q: `${query} 财报 业绩 公告 site:eastmoney.com` },
    ];

    const allResults = [];
    
    // 并行搜索
    const searchPromises = searchQueries.map(async ({ label, q }) => {
      // 尝试多个搜索源
      let results = await this._bingSearch(q);
      if (results.length === 0) {
        results = await this._ddgSearch(q);
      }
      return { label, results };
    });

    const searchResponses = await Promise.allSettled(searchPromises);

    for (const response of searchResponses) {
      if (response.status === 'fulfilled') {
        const { label, results } = response.value;
        for (const item of results) {
          // 实时通知前端来源
          if (onSource) {
            onSource({
              category: label,
              title: item.title.slice(0, 60) + (item.title.length > 60 ? '...' : ''),
              source: item.source,
              url: item.url
            });
          }
          allResults.push({ ...item, category: label });
        }
      }
    }

    if (allResults.length === 0) {
      // 搜索失败，使用模型知识生成（带免责声明）
      if (onSource) {
        onSource({ category: '⚠️', title: '联网搜索受限，基于模型知识生成', source: 'Kimi AI' });
      }
      yield* this._modelBasedResearch(query, apiUrl, onChunk);
      return;
    }

    // ===== 第二步：基于搜索结果生成报告 =====
    if (onSource) {
      onSource({ category: '✅', title: `已获取 ${allResults.length} 条参考来源`, source: '搜索完成' });
      onSource({ category: '📝', title: '正在生成可溯源报告...', source: 'Kimi AI' });
    }

    // 构建搜索上下文
    const searchContext = allResults.map((r, i) =>
      `[${r.category}-${i + 1}] ${r.title}\n来源: ${r.source} | URL: ${r.url}\n摘要: ${r.snippet}`
    ).join('\n\n');

    const userPrompt = `请对股票「${query}」进行深度调研分析。

## 联网搜索结果
${searchContext}

## 报告输出规范

请基于以上搜索结果生成报告。必须满足以下要求：

1. **每个数据点必须标注来源**，格式：[来源名称](URL)
2. 使用 Markdown 格式
3. 报告结构清晰

## 报告模板
## 📊 {股票名称/代码} — AI 调研报告

### 一、最新评级与目标价
[每条数据后标注: [来源名称](URL)]

### 二、核心投资逻辑
[每条观点后标注: [来源名称](URL)]

### 三、近期重要动态
[每条动态后标注: [来源名称](URL)]

### 四、关键风险提示
[每条风险后标注: [来源名称](URL)]

### 五、参考来源列表
[列出所有引用的链接]

⚠️ 免责声明：以上信息仅供参考，不构成投资建议。`;

    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${KIMI_API_KEY}`,
        },
        body: JSON.stringify({
          model: LLM_MODEL,
          messages: [
            {
              role: 'system',
              content: '你是一位专业的金融分析师。报告中每个数据点都要标注来源链接，方便用户验证。'
            },
            {
              role: 'user',
              content: userPrompt
            }
          ],
          stream: true,
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        yield `⚠️ Kimi API 错误 (${response.status})\n${err}`;
        return;
      }

      // 流式读取
      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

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
              if (onChunk) onChunk(delta);
              yield delta;
            }
          } catch {}
        }
      }

      if (onSource) {
        onSource({ category: '🎉', title: '报告生成完成', source: '可点击链接验证' });
      }

    } catch (err) {
      console.error('[ResearchTool] 调研失败:', err);
      yield `⚠️ 调研失败: ${err.message}`;
    }
  }

  /**
   * 基于模型知识生成（搜索失败时的降级方案）
   */
  async *_modelBasedResearch(query, apiUrl, onChunk) {
    const userPrompt = `请对股票「${query}」进行深度调研分析。

注意：由于网络搜索受限，请基于你的知识生成报告。报告中请明确说明数据来源为"模型知识（截止2026年4月）"。

报告格式：
## 📊 {股票名称/代码} — AI 调研报告

### 一、最新评级与目标价
### 二、核心投资逻辑
### 三、近期重要动态
### 四、关键风险提示

⚠️ 注意：本报告基于 AI 模型知识（截止 2026年4月），可能存在时效性偏差，请以最新公开信息为准。`;

    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${KIMI_API_KEY}`,
        },
        body: JSON.stringify({
          model: LLM_MODEL,
          messages: [
            { role: 'system', content: '你是一位专业的金融分析师。请基于你的知识生成客观、准确的股票调研报告。' },
            { role: 'user', content: userPrompt }
          ],
          stream: true,
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        yield `⚠️ Kimi API 错误 (${response.status})`;
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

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
              if (onChunk) onChunk(delta);
              yield delta;
            }
          } catch {}
        }
      }
    } catch (err) {
      yield `⚠️ 调研失败: ${err.message}`;
    }
  }

  /**
   * Bing 搜索（官方免费接口）
   */
  async _bingSearch(query) {
    // 使用 Bing 搜索 API（需要 API Key，但有免费额度）
    // 备用：使用 Bing 网页搜索
    const encoded = encodeURIComponent(query);
    const url = `https://www.bing.com/search?q=${encoded}&setlang=zh-CN&first=1&count=5`;

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'zh-CN,zh;q=0.9',
          'Cookie': 'MUIDB=test', // 简单 cookie
        },
      });

      if (!response.ok) return [];
      const html = await response.text();
      return this._parseBingHTML(html);
    } catch (err) {
      console.warn('[ResearchTool] Bing 搜索失败:', err.message);
      return [];
    }
  }

  _parseBingHTML(html) {
    const results = [];
    // 匹配 Bing 搜索结果
    const resultRegex = /<li[^>]*class="[^"]*b_algo[^"]*"[^>]*>[\s\S]*?<h2[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>[\s\S]*?<\/h2>[\s\S]*?<p[^>]*>(.*?)<\/p>/gi;
    let match;
    let count = 0;

    while ((match = resultRegex.exec(html)) !== null && count < 5) {
      const url = match[1].trim();
      const title = match[2].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim();
      const snippet = match[3].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&hellip;/g, '...').slice(0, 300).trim();

      if (title.length < 10 || !url.startsWith('http')) continue;

      let source = '网络来源';
      try {
        const hostname = new URL(url).hostname;
        if (hostname.includes('eastmoney')) source = '东方财富';
        else if (hostname.includes('cls.cn')) source = '财联社';
        else if (hostname.includes('xueqiu')) source = '雪球';
        else if (hostname.includes('sina')) source = '新浪财经';
        else if (hostname.includes('10jqka') || hostname.includes('ths')) source = '同花顺';
        else if (hostname.includes('nbd.com.cn')) source = '每日经济新闻';
        else if (hostname.includes('jrj.com.cn')) source = '金融界';
        else source = hostname.replace('www.', '');
      } catch {}

      results.push({ title, url, snippet, source });
      count++;
    }

    return results;
  }

  /**
   * DuckDuckGo 搜索（备用）
   */
  async _ddgSearch(query) {
    const encoded = encodeURIComponent(query);
    const url = `https://html.duckduckgo.com/html/?q=${encoded}&kl=cn-zh`;

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
          'Accept': 'text/html',
          'Accept-Language': 'zh-CN,zh;q=0.9',
        },
      });

      if (!response.ok) return [];
      const html = await response.text();

      // 检测被拦截
      if (html.includes('anomaly-modal') || html.includes('captcha') || html.includes('DUCKDUCKGO')) {
        return [];
      }

      return this._parseDDGHTML(html);
    } catch (err) {
      return [];
    }
  }

  _parseDDGHTML(html) {
    const results = [];
    const resultRegex = /<a class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>[\s\S]*?<a class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
    let match;
    let count = 0;

    while ((match = resultRegex.exec(html)) !== null && count < 5) {
      const url = match[1].trim();
      const title = match[2].replace(/<[^>]+>/g, '').trim();
      const snippet = match[3].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').slice(0, 300);

      if (title.length < 10 || !url.startsWith('http')) continue;

      let source = '网络来源';
      try {
        const hostname = new URL(url).hostname;
        if (hostname.includes('eastmoney')) source = '东方财富';
        else if (hostname.includes('cls.cn')) source = '财联社';
        else if (hostname.includes('xueqiu')) source = '雪球';
        else if (hostname.includes('10jqka') || hostname.includes('ths')) source = '同花顺';
        else source = hostname.replace('www.', '');
      } catch {}

      results.push({ title, url, snippet, source });
      count++;
    }

    return results;
  }

  /**
   * Mock 降级模式
   */
  async *_mockResearch(query, onChunk) {
    const mockText = `## 📊 ${query} — AI 调研报告

> ⚠️ 当前为演示数据

### 一、最新评级与目标价
- **综合评级**：买入 ⭐⭐⭐⭐
- **参考来源**：[东方财富](https://www.eastmoney.com)

### 二、核心投资逻辑
1. 行业龙头地位稳固
   [来源](https://finance.eastmoney.com)
2. 海外市场持续扩张
   [来源](https://www.cls.cn)

### 三、近期重要动态
暂无最新公告披露

### 四、关键风险提示
- 行业竞争加剧风险
- 原材料价格波动风险

### 五、参考来源
- [东方财富](https://www.eastmoney.com)
- [财联社](https://www.cls.cn)

⚠️ 免责声明：以上信息仅供参考，不构成投资建议。`;

    for (const char of mockText) {
      await new Promise(r => setTimeout(r, 15));
      if (onChunk) onChunk(char);
      yield char;
    }
  }
}

export default ResearchTool;
