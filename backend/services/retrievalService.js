// services/retrievalService.js — 检索编排服务（Retrieval-First架构）

import { searchFinancials } from '../mock/mockFinancials.js';
import { searchNews } from '../mock/mockNews.js';
import { webSearchTool } from '../tools/webSearchTool.js';

/**
 * 检索结果项
 * @typedef {Object} RetrievalItem
 * @property {string} id - 唯一标识
 * @property {string} title - 标题
 * @property {string} source - 来源
 * @property {string} date - 日期
 * @property {string} type - 类型: 'financial' | 'news' | 'report' | 'industry'
 * @property {string} content - 内容摘要
 * @property {number} relevance - 相关性得分 0-1
 * @property {Object} metadata - 元数据
 */

class RetrievalService {
  constructor() {
    // 相关性阈值配置
    this.thresholds = {
      high: 0.7,      // 高质量
      medium: 0.4,    // 中等质量
      low: 0.2        // 低质量
    };
    // 数量阈值配置
    this.countThresholds = {
      sufficient: 3,   // 充足
      minimal: 1       // 最低限度
    };
    this.sourceRules = {
      highTrust: [
        'tencent.com', 'ir.tencent.com', 'qq.com',
        'baidu.com', 'ir.baidu.com',
        'apple.com', 'investor.apple.com',
        'tesla.com', 'ir.tesla.com',
        'alibabagroup.com',
        'eastmoney.com', 'cninfo.com.cn', 'sse.com.cn', 'szse.cn',
        'stcn.com', 'caixin.com', 'yicai.com', '21jingji.com'
      ],
      mediumTrust: [
        'reuters.com', 'bloomberg.com', 'wsj.com', 'ft.com',
        'cls.cn', 'wallstreetcn.com', 'jrj.com.cn', 'finance.sina.com.cn'
      ],
      lowTrust: [
        'xueqiu.com', 'toutiao.com', 'sohu.com', '163.com', 'k.sina.cn',
        'zhidao.baidu.com', 'tieba.baidu.com',
        'yingjuxia.com', 'zeeklog.com'
      ]
    };
  }

  /**
   * 统一检索入口 - 并行查询所有数据源
   * @param {Object} params
   * @param {string} params.query - 用户问题
   * @param {string} [params.stock] - 股票代码/名称
   * @param {string} [params.topic] - 主题
   * @param {number} [params.topK=10] - 返回数量
   * @returns {Promise<{
   *   results: RetrievalItem[],
   *   stats: { total: number, high: number, medium: number, low: number, byType: Object },
   *   hasSufficientData: boolean
   * }>}
   */
  async searchAll({ query, stock, topic, topK = 10 }) {
    console.log(`[RetrievalService] 开始检索: query="${query}", stock="${stock || 'N/A'}", topic="${topic || 'N/A'}"`);

    // 并行检索所有数据源
    const [
      financialResults,
      newsResults,
      reportResults,
      industryResults
    ] = await Promise.all([
      this._searchFinancials(query, stock, topK),
      this._searchNews(query, stock, topK),
      this._searchReports(query, stock, topK),
      this._searchIndustry(query, topic, topK)
    ]);

    // 合并结果
    const allResults = [
      ...financialResults,
      ...newsResults,
      ...reportResults,
      ...industryResults
    ];

    // 去重（基于id）
    const uniqueResults = this._deduplicate(allResults);

    // 按相关性排序
    const sortedResults = uniqueResults.sort((a, b) => b.relevance - a.relevance);

    // 截断到topK
    const finalResults = sortedResults.slice(0, topK);

    // 统计
    const stats = this._calculateStats(finalResults);

    // 判断是否数据充足
    const hasSufficientData = stats.high >= this.countThresholds.sufficient ||
                              (stats.high >= this.countThresholds.minimal && stats.medium >= 2);

    console.log(`[RetrievalService] 检索完成: 总计${stats.total}条, 高质量${stats.high}条, 数据充足=${hasSufficientData}`);

    return {
      results: finalResults,
      stats,
      hasSufficientData
    };
  }

  /**
   * 检索财务数据
   * @private
   */
  async _searchFinancials(query, stock, topK) {
    try {
      const results = searchFinancials(query, stock);
      return results.map((item, idx) => ({
        id: `fin_${idx}`,
        title: item.title || `${item.stock}财务数据`,
        source: item.source || '同花顺iFind',
        date: item.date || '2024-12-31',
        type: 'financial',
        content: item.excerpt || item.content || JSON.stringify(item.data || {}),
        relevance: item.relevance || this._calculateRelevance(query, item),
        metadata: {
          stock: item.stock,
          metric: item.metric,
          data: item.data
        }
      }));
    } catch (error) {
      console.error('[RetrievalService] 财务数据检索失败:', error);
      return [];
    }
  }

  /**
   * 检索新闻资讯
   * @private
   */
  async _searchNews(query, stock, topK) {
    try {
      const results = searchNews(query, stock);
      return results.map((item, idx) => ({
        id: `news_${idx}`,
        title: item.title,
        source: item.source,
        date: item.date,
        type: 'news',
        content: item.excerpt || item.content,
        relevance: item.relevance || this._calculateRelevance(query, item),
        metadata: {
          category: item.category,
          url: item.url
        }
      }));
    } catch (error) {
      console.error('[RetrievalService] 新闻检索失败:', error);
      return [];
    }
  }

  /**
   * 检索研报（Mock实现，后续可接入真实研报库）
   * @private
   */
  async _searchReports(query, stock, topK) {
    // Mock研报数据
    const mockReports = [
      {
        title: '宁德时代2024年三季报点评：龙头地位稳固，出海加速',
        source: '中信证券',
        date: '2024-10-25',
        excerpt: '公司Q3实现营收XXX亿元，同比-XX%，环比+XX%；归母净利润XXX亿元。毛利率XX%，环比提升X个百分点。',
        stock: '宁德时代'
      },
      {
        title: '比亚迪2024年10月销量点评：新能源车持续高增',
        source: '东吴证券',
        date: '2024-11-03',
        excerpt: '公司10月新能源车销量XX万辆，同比+XX%，环比+XX%。1-10月累计销量XX万辆，完成全年目标XX%。',
        stock: '比亚迪'
      }
    ];

    // 简单关键词匹配
    const matched = mockReports.filter(r => {
      const text = `${r.title} ${r.excerpt} ${r.stock}`.toLowerCase();
      const queryLower = query.toLowerCase();
      const stockLower = (stock || '').toLowerCase();
      return text.includes(queryLower) || (stockLower && text.includes(stockLower));
    });

    return matched.map((item, idx) => ({
      id: `report_${idx}`,
      title: item.title,
      source: item.source,
      date: item.date,
      type: 'report',
      content: item.excerpt,
      relevance: this._calculateRelevance(query, item),
      metadata: {
        stock: item.stock,
        reportType: '研报'
      }
    }));
  }

  /**
   * 检索行业知识库（Mock实现，后续可接入向量数据库）
   * @private
   */
  async _searchIndustry(query, topic, topK) {
    // Mock行业知识
    const mockIndustry = [
      {
        title: '储能行业2024年发展趋势',
        content: '2024年全球储能装机预计达XXGWh，同比增长XX%。中国、美国、欧洲三大市场占比超80%。',
        category: '行业研究'
      },
      {
        title: '碳酸锂价格走势分析',
        content: '2024年碳酸锂价格从年初的XX万元/吨下跌至XX万元/吨，跌幅达XX%。预计2025年...',
        category: '价格分析'
      }
    ];

    const matched = mockIndustry.filter(item => {
      const text = `${item.title} ${item.content}`.toLowerCase();
      const queryLower = query.toLowerCase();
      const topicLower = (topic || '').toLowerCase();
      return text.includes(queryLower) || (topicLower && text.includes(topicLower));
    });

    return matched.map((item, idx) => ({
      id: `industry_${idx}`,
      title: item.title,
      source: 'iFind行业库',
      date: '2024-12-01',
      type: 'industry',
      content: item.content,
      relevance: this._calculateRelevance(query, item),
      metadata: {
        category: item.category
      }
    }));
  }

  /**
   * 计算相关性得分（简单实现）
   * @private
   */
  _calculateRelevance(query, item) {
    const queryLower = query.toLowerCase();
    const text = `${item.title || ''} ${item.content || item.excerpt || ''}`.toLowerCase();
    
    // 基础匹配
    let score = 0;
    
    // 标题匹配权重高
    if (item.title && item.title.toLowerCase().includes(queryLower)) {
      score += 0.4;
    }
    
    // 内容匹配
    if (text.includes(queryLower)) {
      score += 0.3;
    }
    
    // 关键词匹配（简单分词）
    const keywords = queryLower.split(/\s+/);
    const matchedKeywords = keywords.filter(kw => text.includes(kw));
    score += (matchedKeywords.length / keywords.length) * 0.3;
    
    // 时间衰减（越新的内容分数略高）
    if (item.date) {
      const date = new Date(item.date);
      const now = new Date();
      const daysDiff = (now - date) / (1000 * 60 * 60 * 24);
      if (daysDiff < 30) score += 0.1;
      else if (daysDiff < 90) score += 0.05;
    }
    
    return Math.min(score, 1.0);
  }

  /**
   * 去重
   * @private
   */
  _deduplicate(results) {
    const seen = new Set();
    return results.filter(item => {
      const key = `${item.title}_${item.source}_${item.date}`.slice(0, 100);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * 计算统计信息
   * @private
   */
  _calculateStats(results) {
    const stats = {
      total: results.length,
      high: 0,
      medium: 0,
      low: 0,
      byType: {}
    };

    results.forEach(item => {
      // 质量分级
      if (item.relevance >= this.thresholds.high) stats.high++;
      else if (item.relevance >= this.thresholds.medium) stats.medium++;
      else stats.low++;

      // 按类型统计
      stats.byType[item.type] = (stats.byType[item.type] || 0) + 1;
    });

    return stats;
  }

  /**
   * 补充联网搜索（用于L2模式）
   * @param {string} query - 搜索关键词
   * @param {number} [topK=3] - 返回数量
   * @returns {Promise<RetrievalItem[]>}
   */
  async searchWeb(query, topK = 3, options = {}) {
    console.log(`[RetrievalService] 补充联网搜索: "${query}"`);
    
    try {
      const timeIntent = options.timeIntent || this._extractTimeIntent(query);
      const officialResults = await this._fetchOfficialInvestorResults(options.stock, timeIntent);
      const searchVariants = this._buildSearchVariants(query, options);
      const variantResults = [];

      for (const variant of searchVariants) {
        const webResults = await webSearchTool.search(variant.query, {
          topK: variant.topK || topK,
          source: variant.source || 'general'
        });
        variantResults.push(
          ...webResults.map(item => ({
            ...item,
            _searchVariant: variant.label,
            _searchPurpose: variant.purpose,
          }))
        );
      }

      const deduped = this._deduplicateWebResults([
        ...officialResults,
        ...variantResults,
      ]);
      
      // 转换为统一格式
      let results = deduped.map(item => ({
        id: item.id,
        title: item.title,
        source: item.source,
        date: item.date,
        type: 'web',
        content: item.snippet,
        relevance: this._adjustWebRelevance(item, query),
        metadata: {
          url: item.url,
          isWebSource: true,
          trustLevel: this._classifySource(item.source || item.url || ''),
          timeMatched: this._matchesTimeIntent(item, timeIntent),
          entityMatched: this._matchesEntity(item, options.stock || ''),
          searchVariant: item._searchVariant || 'default',
          searchPurpose: item._searchPurpose || 'general',
        }
      }));

      // 先按来源和时间过滤，再按相关性排序
      results = results
        .filter(item => this._filterLowQualityWebResult(item, timeIntent, options.stock || ''))
        .sort((a, b) => b.relevance - a.relevance)
        .slice(0, topK);

      return results;
    } catch (error) {
      console.error('[RetrievalService] 联网搜索失败:', error);
      return [];
    }
  }

  /**
   * 格式化检索结果为LLM上下文
   * @param {RetrievalItem[]} results
   * @param {RetrievalItem[]} [webResults] - 联网搜索结果（可选）
   * @returns {string}
   */
  formatForLLM(results, webResults = []) {
    let output = '';
    
    // 平台来源
    if (results && results.length > 0) {
      const lines = results.map((item, idx) => {
        return `来源${idx + 1}: ${item.title} | ${item.source} | ${item.date} | 类型:${item.type} | 相关性:${(item.relevance * 100).toFixed(0)}%\n${item.content}`;
      });
      output += '[平台检索结果]\n' + lines.join('\n\n---\n\n');
    } else {
      output += '[平台检索结果]\n未检索到平台相关材料。';
    }
    
    // 网络来源
    if (webResults && webResults.length > 0) {
      const webLines = webResults.map((item, idx) => {
        return `网络来源${idx + 1}: ${item.title} | ${item.source} | ${item.date || '日期未知'} | 信任等级:${item.metadata?.trustLevel || 'unknown'} | 时间匹配:${item.metadata?.timeMatched ? '是' : '否'} | 检索用途:${item.metadata?.searchPurpose || 'general'}\n${item.content}`;
      });
      output += '\n\n[网络检索结果]\n' + webLines.join('\n\n---\n\n');
    }

    return output;
  }

  _buildSearchVariants(query, options = {}) {
    const variants = [
      { label: 'exact_query', query, purpose: 'exact_time', topK: 5, source: 'general' }
    ];

    const stock = options.stock || '';
    const topic = options.topic || '';
    const timeIntent = options.timeIntent || this._extractTimeIntent(query);
    const officialHints = this._getOfficialSourceHints(stock);
    const aliases = this._getCompanyAliases(stock);
    const baseTopic = topic || '财报 业绩 季报';

    if (stock) {
      variants.push({
        label: 'official_finance_cn',
        query: `${stock} ${timeIntent?.raw || ''} 财报 业绩 site:${officialHints.cn}`,
        purpose: 'official_exact',
        topK: 4,
        source: 'finance'
      });
    }

    if (stock && officialHints.en) {
      variants.push({
        label: 'official_finance_en',
        query: `${stock} ${timeIntent?.raw || ''} earnings results site:${officialHints.en}`,
        purpose: 'official_exact',
        topK: 4,
        source: 'finance'
      });
    }

    if (aliases.en && stock) {
      variants.push({
        label: 'official_finance_alias_en',
        query: `${aliases.en} ${timeIntent?.raw || ''} earnings results annual report site:${officialHints.en || officialHints.cn}`,
        purpose: 'official_exact',
        topK: 4,
        source: 'finance'
      });
    }

    if (aliases.finance && stock) {
      variants.push({
        label: 'finance_media_alias',
        query: `${aliases.finance} ${timeIntent?.raw || ''} earnings revenue net income`,
        purpose: 'latest_known',
        topK: 4,
        source: 'finance'
      });
    }

    if (stock) {
      variants.push({
        label: 'latest_results',
        query: `${stock} 最新 财报 业绩 公告 ${baseTopic}`,
        purpose: 'latest_known',
        topK: 4,
        source: 'finance'
      });
    }

    if (aliases.en && stock) {
      variants.push({
        label: 'latest_results_en',
        query: `${aliases.en} latest earnings quarterly results annual report`,
        purpose: 'latest_known',
        topK: 4,
        source: 'finance'
      });
    }

    for (const alias of aliases.alt || []) {
      variants.push({
        label: `alias_exact_${alias}`,
        query: `"${alias}" ${timeIntent?.raw || ''} 财报 业绩 财务情况`,
        purpose: 'exact_time',
        topK: 4,
        source: 'finance'
      });
      variants.push({
        label: `alias_latest_${alias}`,
        query: `"${alias}" 最新 财报 业绩 年报`,
        purpose: 'latest_known',
        topK: 4,
        source: 'finance'
      });
    }

    if (stock && timeIntent) {
      for (const fallback of this._deriveFallbackPeriods(timeIntent)) {
        variants.push({
          label: `fallback_${fallback.raw}`,
          query: `${stock} ${fallback.raw} 财报 业绩`,
          purpose: 'latest_known',
          topK: 3,
          source: 'finance'
        });
      }
    }

    return variants.filter((variant, index, arr) => {
      const normalized = variant.query.replace(/\s+/g, ' ').trim();
      return normalized && arr.findIndex(item => item.query.replace(/\s+/g, ' ').trim() === normalized) === index;
    });
  }

  _getOfficialSourceHints(stock = '') {
    const sourceMap = {
      腾讯: { cn: 'tencent.com', en: 'tencent.com' },
      腾讯控股: { cn: 'tencent.com', en: 'tencent.com' },
      百度: { cn: 'baidu.com', en: 'ir.baidu.com' },
      苹果: { cn: 'apple.com', en: 'investor.apple.com' },
      特斯拉: { cn: 'tesla.com', en: 'ir.tesla.com' },
      阿里巴巴: { cn: 'alibabagroup.com', en: 'alibabagroup.com' },
    };
    return sourceMap[stock] || { cn: 'cninfo.com.cn', en: null };
  }

  _getCompanyAliases(stock = '') {
    const aliasMap = {
      腾讯: { en: 'Tencent Holdings', finance: 'Tencent earnings', alt: ['腾讯', '腾讯控股'] },
      腾讯控股: { en: 'Tencent Holdings', finance: 'Tencent earnings', alt: ['腾讯控股', '腾讯'] },
      百度: { en: 'Baidu Inc', finance: 'Baidu earnings', alt: ['百度', '百度集团'] },
      苹果: { en: 'Apple Inc', finance: 'Apple earnings', alt: ['苹果', '苹果公司', 'Apple'] },
      特斯拉: { en: 'Tesla Inc', finance: 'Tesla earnings', alt: ['特斯拉', 'Tesla'] },
      阿里巴巴: { en: 'Alibaba Group', finance: 'Alibaba earnings', alt: ['阿里巴巴', '阿里'] },
    };
    if (aliasMap[stock]) return aliasMap[stock];

    const normalized = String(stock || '').trim();
    const stripped = normalized
      .replace(/股份有限公司|有限责任公司|有限公司/g, '')
      .trim();
    const stripped2 = stripped
      .replace(/金融科技|科技|集团|控股/g, '')
      .trim();

    const alt = Array.from(new Set([normalized, stripped, stripped2].filter(Boolean))).filter(v => v.length >= 2);
    return {
      en: '',
      finance: alt[0] ? `${alt[0]} 财务 业绩` : '',
      alt
    };
  }

  async _fetchOfficialInvestorResults(stock = '', timeIntent = null) {
    const officialPages = {
      百度: ['https://ir.baidu.com/'],
      腾讯: [],
      腾讯控股: [],
      苹果: ['https://investor.apple.com/investor-relations/default.aspx'],
      特斯拉: ['https://ir.tesla.com/'],
      阿里巴巴: ['https://www.alibabagroup.com/en-US/ir-home'],
    };

    const urls = officialPages[stock] || [];
    if (urls.length === 0) return [];

    const results = [];

    for (const url of urls) {
      try {
        const response = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0',
            'Accept': 'text/html',
          }
        });
        if (!response.ok) continue;
        const html = await response.text();
        results.push(...this._parseOfficialInvestorHtml(html, url, stock, timeIntent));
      } catch (error) {
        console.warn(`[RetrievalService] 官方 IR 抓取失败: ${stock} ${url} ${error.message}`);
      }
    }

    return results.slice(0, 8);
  }

  _parseOfficialInvestorHtml(html, baseUrl, stock, timeIntent) {
    const results = [];
    const seen = new Set();
    const anchors = [...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
    const targetYear = timeIntent?.year ? String(timeIntent.year) : null;

    for (const match of anchors) {
      const href = match[1];
      const rawTitle = match[2]
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();

      if (!rawTitle || rawTitle.length < 8) continue;
      if (!/(result|earnings|annual report|quarter|presentation|财报|业绩|年报|季报)/i.test(rawTitle)) continue;

      const absoluteUrl = this._toAbsoluteUrl(baseUrl, href);
      const snippetWindow = html.slice(Math.max(0, match.index - 250), Math.min(html.length, match.index + 500));
      const dateMatch = snippetWindow.match(/(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},\s+\d{4}/i)
        || snippetWindow.match(/20\d{2}[-/.]\d{1,2}[-/.]\d{1,2}/)
        || snippetWindow.match(/20\d{2}年\d{1,2}月\d{1,2}日/);
      const date = dateMatch ? dateMatch[0] : '';

      const combined = `${rawTitle} ${snippetWindow}`;
      if (targetYear && !combined.includes(targetYear) && !date.includes(targetYear)) {
        // 目标年份不命中时仍允许“最近已知情况”保留少量结果，但要求标题里有财报/业绩关键词
        if (!/(latest|recent|fourth quarter|fiscal year|annual report|财报|业绩|年报)/i.test(rawTitle)) continue;
      }

      const key = `${absoluteUrl}::${rawTitle}`;
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        id: `O${results.length + 1}`,
        title: rawTitle,
        url: absoluteUrl,
        snippet: snippetWindow.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220),
        source: new URL(baseUrl).hostname.replace('www.', ''),
        date,
        relevance: targetYear && combined.includes(targetYear) ? 0.96 : 0.82,
        _searchVariant: 'official_ir_home',
        _searchPurpose: targetYear && combined.includes(targetYear) ? 'official_exact' : 'latest_known',
      });
    }

    return results;
  }

  _toAbsoluteUrl(baseUrl, href = '') {
    try {
      return new URL(href, baseUrl).toString();
    } catch {
      return href;
    }
  }

  _deriveFallbackPeriods(timeIntent) {
    const periods = [];
    const year = Number(timeIntent?.year);
    const quarter = timeIntent?.quarter;
    if (!year) return periods;

    if (quarter) {
      const quarterNum = Number(String(quarter).replace('Q', ''));
      if (quarterNum > 1) {
        periods.push({ year, quarter: `Q${quarterNum - 1}`, raw: `${year} Q${quarterNum - 1}` });
      } else {
        periods.push({ year: year - 1, quarter: 'Q4', raw: `${year - 1} Q4` });
      }
      periods.push({ year, raw: `${year} 年报` });
      periods.push({ year: year - 1, raw: `${year - 1} 年报` });
      return periods;
    }

    periods.push({ year: year - 1, raw: `${year - 1} 年报` });
    periods.push({ year, raw: `${year} 中报` });
    return periods;
  }

  _deduplicateWebResults(results) {
    const seen = new Set();
    return results.filter(item => {
      const key = `${item.url || ''}::${item.title || ''}`.toLowerCase();
      if (!key.trim()) return false;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  _extractTimeIntent(query) {
    const q = String(query || '');
    const quarterMatch = q.match(/(20\d{2})\s*年?\s*Q([1-4])/i) || q.match(/(20\d{2})\s*Q([1-4])/i);
    if (quarterMatch) {
      return { year: quarterMatch[1], quarter: `Q${quarterMatch[2]}`, raw: quarterMatch[0] };
    }
    const yearMatch = q.match(/(20\d{2})年/);
    if (yearMatch) {
      return { year: yearMatch[1], raw: yearMatch[0] };
    }
    return null;
  }

  _classifySource(source = '') {
    const value = String(source).toLowerCase();
    if (this.sourceRules.highTrust.some(domain => value.includes(domain))) return 'high';
    if (this.sourceRules.mediumTrust.some(domain => value.includes(domain))) return 'medium';
    if (this.sourceRules.lowTrust.some(domain => value.includes(domain))) return 'low';
    return 'unknown';
  }

  _matchesTimeIntent(item, timeIntent) {
    if (!timeIntent) return true;
    const haystack = `${item.title || ''} ${item.content || ''} ${item.date || ''}`.toLowerCase();
    if (timeIntent.year && !haystack.includes(String(timeIntent.year).toLowerCase())) return false;
    if (timeIntent.quarter && !haystack.includes(timeIntent.quarter.toLowerCase())) return false;
    return true;
  }

  _adjustWebRelevance(item, query) {
    let score = item.relevance || 0.6;
    const trust = this._classifySource(item.source || item.url || '');
    const text = `${item.title || ''} ${item.snippet || ''} ${item.url || ''}`.toLowerCase();
    if (trust === 'high') score += 0.18;
    else if (trust === 'medium') score += 0.08;
    else if (trust === 'low') score -= 0.18;
    if (/(财报|业绩|季报|年报|公告|earnings|results|quarterly|investor|ir)/i.test(text)) score += 0.12;
    if (/(home|homepage|about|腾讯 腾讯|tencent 腾讯)/i.test(text) && !/(earnings|results|财报|业绩|公告)/i.test(text)) score -= 0.25;
    return Math.max(0, Math.min(1, score));
  }

  _filterLowQualityWebResult(item, timeIntent, stock = '') {
    const trust = item.metadata?.trustLevel || 'unknown';
    const timeMatched = item.metadata?.timeMatched ?? true;
    const entityMatched = item.metadata?.entityMatched ?? true;
    const searchPurpose = item.metadata?.searchPurpose || 'general';
    const title = `${item.title || ''} ${item.metadata?.url || ''}`.toLowerCase();

    // 低可信来源默认不作为核心材料
    if (trust === 'low') return false;
    if (stock && !entityMatched) return false;

    // 有明确时间意图时：
    // 1. exact_time / official_exact 结果应严格要求时间匹配，除非是高可信来源
    // 2. latest_known 结果允许作为“最近已知情况”保留，只要来源不是低可信
    if (timeIntent && !timeMatched) {
      if (searchPurpose === 'latest_known') {
        if (trust === 'unknown') return false;
      } else if (trust !== 'high') {
        return false;
      }
    }

    // 有明确时间意图时，过滤掉官网主页/品牌介绍等无效页面
    if (timeIntent && this._isGenericCorporatePage(title)) return false;
    return true;
  }

  _matchesEntity(item, stock = '') {
    if (!stock) return true;
    const haystack = `${item.title || ''} ${item.snippet || item.content || ''} ${item.url || ''}`.toLowerCase();
    const aliases = this._getCompanyAliases(stock);
    const candidates = [stock, ...(aliases.alt || [])]
      .map(v => String(v).toLowerCase().replace(/\s+/g, ''))
      .filter(Boolean);

    if (candidates.some(candidate => haystack.includes(candidate))) return true;

    const fallback = candidates
      .map(value => value.replace(/股份有限公司|有限责任公司|有限公司|集团|控股|金融科技|科技/g, '').trim())
      .filter(v => v.length >= 2);
    if (fallback.some(candidate => haystack.includes(candidate))) return true;

    const tokenGroups = fallback.map(value => value.split(/[\s（）()·\-]/).filter(token => token.length >= 2));
    return tokenGroups.some(tokens => tokens.length > 0 && tokens.every(token => haystack.includes(token)));
  }

  _isGenericCorporatePage(text = '') {
    return /(首页|home|homepage|about|关于我们|公司简介|使命|愿景|腾讯 腾讯|tencent 腾讯)/i.test(text) &&
      !/(财报|业绩|季度|年报|公告|earnings|results|investor|ir)/i.test(text);
  }
}

// 导出单例
export const retrievalService = new RetrievalService();
export default retrievalService;
