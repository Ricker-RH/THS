// tools/webSearchTool.js — 联网搜索工具（真实 DuckDuckGo 搜索）

/**
 * 联网搜索结果
 * @typedef {Object} WebSearchResult
 * @property {string} id - 唯一标识
 * @property {string} title - 标题
 * @property {string} url - 链接
 * @property {string} snippet - 摘要
 * @property {string} source - 来源网站
 * @property {string} date - 发布日期
 * @property {number} relevance - 相关性得分
 */

class WebSearchTool {
  constructor() {
    // 是否使用Mock模式（默认false，使用真实搜索）
    this.mockMode = process.env.WEB_SEARCH_MOCK === 'true';
  }

  /**
   * 联网搜索主入口
   * @param {string} query - 搜索关键词
   * @param {Object} options
   * @param {number} [options.topK=5] - 返回数量
   * @param {string} [options.source] - 指定来源: 'news' | 'finance' | 'general'
   * @returns {Promise<WebSearchResult[]>}
   */
  async search(query, options = {}) {
    const { topK = 5, source = 'general' } = options;
    
    console.log(`[WebSearchTool] 搜索: "${query}", source=${source}, mock=${this.mockMode}`);

    if (this.mockMode) {
      return this._mockSearch(query, topK, source);
    }

    // 真实搜索：优先 Bing，其次 DuckDuckGo
    try {
      const bingResults = await this._bingSearch(query, topK);
      if (bingResults.length > 0) return bingResults;
    } catch (error) {
      console.error('[WebSearchTool] Bing 搜索失败:', error);
    }

    try {
      return await this._duckduckgoSearch(query, topK);
    } catch (error) {
      console.error('[WebSearchTool] DuckDuckGo 搜索失败:', error);
      // 非显式 mock 模式下，不要用伪造搜索结果污染真实回答
      return [];
    }
  }

  async _bingSearch(query, topK) {
    const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=zh-Hans`;

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
    });

    if (!response.ok) {
      throw new Error(`Bing error: ${response.status}`);
    }

    const html = await response.text();
    const results = this._parseBingHTML(html, topK);
    console.log(`[WebSearchTool] Bing 返回 ${results.length} 条真实搜索结果`);
    return results;
  }

  _parseBingHTML(html, topK) {
    const results = [];
    const blocks = html.match(/<li class="b_algo"[\s\S]*?<\/li>/gi) || [];

    for (const block of blocks) {
      if (results.length >= topK) break;

      const linkMatch = block.match(/<h2[^>]*><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/h2>/i);
      const snippetMatch = block.match(/<p>([\s\S]*?)<\/p>/i);

      if (!linkMatch) continue;

      const rawUrl = linkMatch[1].trim();
      const title = this._cleanHtmlText(linkMatch[2]);
      const snippet = this._cleanHtmlText(snippetMatch ? snippetMatch[1] : '');

      if (!rawUrl || !title || title.length < 4) continue;
      if (/^javascript:/i.test(rawUrl)) continue;

      let source = '';
      try {
        source = new URL(rawUrl).hostname.replace('www.', '');
      } catch {
        continue;
      }

      results.push({
        id: `W${results.length + 1}`,
        title,
        url: rawUrl,
        snippet: snippet.slice(0, 240),
        source,
        date: this._extractDateFromText(`${title} ${snippet}`),
        relevance: 0.72 + Math.random() * 0.18
      });
    }

    return results;
  }

  /**
   * DuckDuckGo HTML 搜索（真实可点击 URL）
   * @private
   */
  async _duckduckgoSearch(query, topK) {
    try {
      const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}&kl=cn-zh`;
      
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        },
      });

      if (!response.ok) {
        throw new Error(`DuckDuckGo error: ${response.status}`);
      }

      const html = await response.text();
      const results = this._parseDuckDuckGoHTML(html, topK);
      
      console.log(`[WebSearchTool] DuckDuckGo 返回 ${results.length} 条真实搜索结果`);
      
      if (results.length === 0) {
        // 如果解析失败，使用备用方案
        console.warn('[WebSearchTool] DuckDuckGo HTML 解析失败，尝试备用解析...');
        return this._fallbackParse(html, topK);
      }
      
      return results;
    } catch (error) {
      console.error('[WebSearchTool] DuckDuckGo 搜索异常:', error);
      throw error;
    }
  }

  /**
   * 解析 DuckDuckGo HTML 结果
   * @private
   */
  _parseDuckDuckGoHTML(html, topK) {
    const results = [];
    
    // DuckDuckGo HTML 格式：result__a 包含重定向 URL，需要从 uddg 参数提取真实 URL
    // <a class="result__a" href="//duckduckgo.com/l/?uddg=真实URL编码&rut=xxx">标题</a>
    
    // 匹配每个结果条目
    const resultBlocks = html.match(/<div class="result[^"]*"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/gi) || [];
    
    for (const block of resultBlocks.slice(0, topK)) {
      // 提取标题和 URL
      const titleMatch = block.match(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      const snippetMatch = block.match(/<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
      
      if (titleMatch) {
        let href = titleMatch[1];
        let title = titleMatch[2].trim();
        
        // 解码 DuckDuckGo 重定向 URL
        let realUrl = this._extractDuckDuckGoUrl(href);
        
        // 清理标题 HTML 实体
        title = title
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/<[^>]+>/g, '') // 移除可能的 HTML 标签
          .trim();
        
        // 清理摘要
        let snippet = snippetMatch ? snippetMatch[1] : '';
        snippet = snippet
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/<[^>]+>/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        
        // 提取来源域名
        let source = '';
        try {
          const urlObj = new URL(realUrl);
          source = urlObj.hostname.replace('www.', '');
        } catch {
          source = realUrl;
        }
        
        results.push({
          id: `W${results.length + 1}`,
          title: title || '未命名来源',
          url: realUrl,
          snippet: snippet.length > 200 ? snippet.slice(0, 200) + '...' : snippet,
          source: source,
          date: '', // DuckDuckGo HTML 不提供日期
          relevance: 0.7 + Math.random() * 0.25
        });
      }
    }
    
    return results;
  }

  _cleanHtmlText(value = '') {
    return String(value)
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  _extractDateFromText(text = '') {
    const match = String(text).match(/(?:20\d{2}[./-]\d{1,2}[./-]\d{1,2})|(?:20\d{2}年\d{1,2}月\d{1,2}日)|(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},\s+20\d{2})/i);
    return match ? match[0] : '';
  }

  /**
   * 从 DuckDuckGo 重定向 URL 提取真实 URL
   * @private
   */
  _extractDuckDuckGoUrl(href) {
    if (!href) return '';
    
    // DuckDuckGo 格式: //duckduckgo.com/l/?uddg=编码URL&rut=xxx
    const uddgMatch = href.match(/uddg=([^&]+)/);
    if (uddgMatch) {
      let decoded = decodeURIComponent(uddgMatch[1]);
      // 处理 %3A%2F%2F -> :// 的特殊情况
      decoded = decoded.replace(/%3A%2F%2F/g, '://');
      return decoded;
    }
    
    // 如果不是重定向格式，直接返回
    return href.startsWith('http') ? href : `https://${href}`;
  }

  /**
   * 备用 HTML 解析（更宽松的正则）
   * @private
   */
  _fallbackParse(html, topK) {
    const results = [];
    
    // 匹配所有链接
    const linkMatches = [...html.matchAll(/<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>([^<]+)<\/a>/gi)];
    
    let count = 0;
    for (const match of linkMatches) {
      const url = match[1];
      let title = match[2].trim();
      
      // 过滤无效链接
      if (!url || !title || 
          url.includes('duckduckgo') || 
          url.includes('yacy') ||
          title.length < 5 ||
          title.includes('<') ||
          title.includes('>')) {
        continue;
      }
      
      // 清理标题
      title = title
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .trim();
      
      // 提取来源
      let source = '';
      try {
        const urlObj = new URL(url);
        source = urlObj.hostname.replace('www.', '');
      } catch {
        continue;
      }
      
      results.push({
        id: `W${count + 1}`,
        title: title,
        url: url,
        snippet: `来源: ${source}`,
        source: source,
        date: '',
        relevance: 0.7 + Math.random() * 0.2
      });
      
      count++;
      if (count >= topK) break;
    }
    
    return results;
  }

  /**
   * Mock搜索（降级方案，当 DuckDuckGo 不可用时使用）
   * @private
   */
  _mockSearch(query, topK, source) {
    console.warn('[WebSearchTool] 使用 Mock 搜索数据（仅用于测试）');
    
    const mockData = {
      general: [
        {
          id: 'W1',
          title: `${query} - 最新动态与深度分析`,
          url: 'https://finance.sina.com.cn',
          snippet: `关于${query}的最新市场动态显示，相关板块近期表现活跃...（此为测试数据）`,
          source: '新浪财经',
          date: '2024-11-15',
          relevance: 0.85
        },
        {
          id: 'W2',
          title: `${query}：行业研究报告`,
          url: 'https://www.eastmoney.com',
          snippet: '本报告深入分析了当前行业发展趋势，重点解读了政策变化...（此为测试数据）',
          source: '东方财富',
          date: '2024-11-14',
          relevance: 0.78
        },
        {
          id: 'W3',
          title: `机构观点：${query}投资机会`,
          url: 'https://www.stcn.com',
          snippet: '多家券商发布研报，看好该领域长期发展，建议关注龙头企业...（此为测试数据）',
          source: '证券时报',
          date: '2024-11-13',
          relevance: 0.72
        }
      ],
      news: [
        {
          id: 'W1',
          title: `${query}最新新闻：重大政策发布`,
          url: 'https://www.xinhuanet.com',
          snippet: '今日相关部门发布重要政策，对行业发展产生深远影响...（此为测试数据）',
          source: '新华社',
          date: '2024-11-15',
          relevance: 0.88
        },
        {
          id: 'W2',
          title: `${query}市场快讯：成交量创新高`,
          url: 'https://www.cls.cn',
          snippet: '今日该板块成交量显著放大，资金关注度明显提升...（此为测试数据）',
          source: '财联社',
          date: '2024-11-15',
          relevance: 0.75
        }
      ],
      finance: [
        {
          id: 'W1',
          title: `${query}财务数据解读`,
          url: 'https://xueqiu.com',
          snippet: '根据最新财报数据，公司营收同比增长XX%，净利润率有所改善...（此为测试数据）',
          source: '雪球',
          date: '2024-11-14',
          relevance: 0.82
        },
        {
          id: 'W2',
          title: `${query}估值分析`,
          url: 'https://www.10jqka.com.cn',
          snippet: '当前PE处于历史低位，机构认为具备配置价值...（此为测试数据）',
          source: '同花顺财经',
          date: '2024-11-13',
          relevance: 0.76
        }
      ]
    };

    const results = mockData[source] || mockData.general;
    return results.slice(0, topK).map((item, idx) => ({
      ...item,
      isMock: true,
      id: `W${idx + 1}`
    }));
  }

  /**
   * 格式化搜索结果为LLM上下文
   * @param {WebSearchResult[]} results
   * @returns {string}
   */
  formatForLLM(results) {
    if (!results || results.length === 0) {
      return '[网络检索结果]\n未检索到相关网络信息。';
    }

    const lines = results.map((item, idx) => {
      const dateInfo = item.date ? ` | ${item.date}` : '';
      const urlInfo = item.url ? `\n来源链接: ${item.url}` : '';
      return `网络来源${idx + 1}: ${item.title} | ${item.source}${dateInfo}\n${item.snippet}${urlInfo}`;
    });

    return '[网络检索结果]\n' + lines.join('\n\n---\n\n');
  }
}

// 导出单例
export const webSearchTool = new WebSearchTool();
export default webSearchTool;
