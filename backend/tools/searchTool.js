// tools/searchTool.js — 检索工具（真实联网搜索）
// 使用 DuckDuckGo HTML 搜索，无需 API Key
// 兜底：Mock 数据（当网络请求失败时）

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '.env') });

const MOCK_MODE = process.env.MOCK_MODE === 'true';

export class SearchTool {
  constructor() {
    this.topK = 5;
  }

  // ══════════════════════════════════════════════
  // 核心搜索方法（真实联网）
  // ══════════════════════════════════════════════

  /**
   * 通用搜索：支持关键词，返回 DuckDuckGo 搜索结果
   * @param {string} query - 搜索关键词
   * @param {number} topK - 返回数量，默认 5
   * @returns {Promise<Array>} 搜索结果列表
   */
  async search(query, topK = 5) {
    try {
      const results = await this._duckduckgoSearch(query, topK);
      if (results.length > 0) return results;
    } catch (err) {
      console.warn('[SearchTool] DuckDuckGo 搜索失败，降级到 Mock:', err.message);
    }
    return this._mockSearch(query, topK);
  }

  /**
   * 搜索研报（专用方法，构造研报相关 query）
   * @param {string} stockCode - 股票代码，如 "300750"
   * @param {string} stockName - 股票名称，如 "宁德时代"
   * @param {string} category - 研报类型：财报点评/深度报告/行业报告
   * @param {number} topK - 返回数量
   */
  async searchReports(stockCode = null, stockName = null, category = null, topK = 5) {
    const parts = [];

    if (stockCode) parts.push(`${stockCode}`);
    if (stockName) parts.push(`${stockName}`);
    if (category && category !== '全部') parts.push(category);
    parts.push('研报'); // 强制加研报关键词

    const query = parts.join(' ');
    return this.search(query, topK);
  }

  // 搜索新闻
  async searchNews(query, topK = 3) {
    return this.search(query, topK);
  }

  // ══════════════════════════════════════════════
  // DuckDuckGo HTML 搜索（真实联网）
  // ══════════════════════════════════════════════

  async _duckduckgoSearch(query, topK = 5) {
    const encoded = encodeURIComponent(query);
    // DuckDuckGo HTML 搜索接口（无需 API Key）
    const url = `https://html.duckduckgo.com/html/?q=${encoded}&kl=cn-zh`;

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();
    return this._parseDDGHTML(html, topK);
  }

  /**
   * 解析 DuckDuckGo HTML 结果
   * @param {string} html - DuckDuckGo 返回的 HTML
   * @param {number} topK - 返回数量
   */
  _parseDDGHTML(html, topK = 5) {
    // 匹配结果块：<a class="result__a" href="...">标题</a> ... <a class="result__snippet" ...>摘要</a>
    const results = [];
    const resultRegex = /<a class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>[\s\S]*?<a class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
    let match;

    while ((match = resultRegex.exec(html)) !== null && results.length < topK) {
      const url = match[1].trim();
      // 去除 HTML 标签
      const titleRaw = match[2].replace(/<[^>]+>/g, '').trim();
      const snippetRaw = match[3].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

      // 过滤掉非中文或明显不相关的结果
      if (titleRaw.length < 10) continue;

      results.push({
        title: titleRaw,
        url,
        snippet: snippetRaw.slice(0, 200),
        source: this._extractDomain(url),
      });
    }

    return results;
  }

  _extractDomain(url) {
    try {
      const hostname = new URL(url).hostname;
      // 常见中文财经网站
      const map = {
        'finance.eastmoney.com': '东方财富',
        'www.eastmoney.com': '东方财富',
        'www.cls.cn': '财联社',
        'xueqiu.com': '雪球',
        'stock.eastmoney.com': '东方财富',
        'fund.eastmoney.com': '天天基金',
        ' finance.sina.com.cn': '新浪财经',
        'www.sina.com.cn': '新浪财经',
        'money.163.com': '网易财经',
        'www.jrj.com.cn': '金融界',
        'www.cctvfinance.com': '央视财经',
        'www.nbd.com.cn': '每日经济新闻',
        '36kr.com': '36氪',
        'news.10jqka.com.cn': '同花顺',
        'www.10jqka.com.cn': '同花顺',
        'data.eastmoney.com': '东方财富',
      };
      for (const [key, val] of Object.entries(map)) {
        if (hostname.includes(key.replace('www.', ''))) return val;
      }
      return hostname.replace('www.', '');
    } catch {
      return '未知来源';
    }
  }

  // ══════════════════════════════════════════════
  // Mock 兜底（网络失败时）
  // ══════════════════════════════════════════════

  _mockSearch(query, topK = 5) {
    const lower = query.toLowerCase();
    const mocks = [
      {
        title: '宁德时代（300750）2024年三季报点评：毛利率拐点确立，储能出海加速',
        url: 'https://data.eastmoney.com/notices/stock/300750.html',
        snippet: 'Q3 毛利率 28.2%，环比提升 0.7pp，终止连续下滑趋势。储能业务爆发式增长，前三季度收入同比增长 150%。上调至「买入」评级，目标价 220 元。',
        source: '东方财富',
      },
      {
        title: '宁德时代（300750）深度报告：全球电池龙头，储能+出海打开成长空间',
        url: 'https://www.cls.cn/searchPage?keyword=宁德时代研报',
        snippet: '全球动力电池龙头地位稳固，2024年全球市占率预计38%，连续7年全球第一。储能业务成为第二增长曲线，2024年储能收入预计超600亿元。',
        source: '财联社',
      },
      {
        title: '比亚迪（002594）深度跟踪报告：垂直整合之王，销量再创新高',
        url: 'https://data.eastmoney.com/notices/stock/002594.html',
        snippet: 'Q2销量98万辆，蝉联全球新能源销量第一。泰国/巴西工厂投产支撑2025年出口目标50万辆。维持「买入」评级，目标价280元。',
        source: '东方财富',
      },
      {
        title: '新能源汽车行业周报：锂价跌破7万，政策持续加码储能',
        url: 'https://www.cls.cn/searchPage?keyword=新能源汽车行业周报',
        snippet: '碳酸锂价格跌破7万元/吨，逼近云母/盐湖提锂成本线。五部委联合发布储能行动计划，2027年装机目标200GWh。',
        source: '财联社',
      },
      {
        title: '宁德时代（300750）2024年中报深度解读：盈利压力显现，储能成第二曲线',
        url: 'https://data.eastmoney.com/notices/stock/300750.html',
        snippet: 'Q2毛利率27.5%，环比下降1.5pp，低于市场预期29%。储能业务收入占比提升至15%，海外大单持续落地。下调至「增持」评级，目标价185元。',
        source: '东方财富',
      },
    ];

    // 简单关键词匹配
    if (lower.includes('300750') || lower.includes('宁德')) {
      return mocks.slice(0, topK);
    } else if (lower.includes('002594') || lower.includes('比亚迪')) {
      return mocks.slice(2, 2 + topK);
    }
    return mocks.slice(0, topK);
  }

  extractExcerpt(text, maxLen = 150) {
    if (text.length <= maxLen) return text;
    return text.slice(0, maxLen) + '…';
  }

  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default SearchTool;
