// services/modeDecisionService.js — 回答模式决策服务

/**
 * 回答模式
 * @typedef {'platform_rag' | 'web_enhanced'} AnswerMode
 * 
 * 简化模式：
 * - platform_rag: 平台数据充足，使用平台RAG
 * - web_enhanced: 平台数据不足，联网搜索为主
 * 
 * 不再区分 "general" 模式 —— 联网搜索就是答案
 */

/**
 * 检索统计
 * @typedef {Object} RetrievalStats
 * @property {number} total
 * @property {number} high
 * @property {number} medium
 * @property {number} low
 * @property {Object} byType
 */

/**
 * 决策配置
 */
const DECISION_CONFIG = {
  // 质量阈值
  thresholds: {
    highRelevance: 0.7,
    mediumRelevance: 0.4
  },
  // 数量阈值
  counts: {
    sufficientHigh: 3,     // 高质量材料充足
    minimalHigh: 1,        // 高质量材料最低限度
    sufficientMedium: 2    // 中等质量材料补充
  }
};

class ModeDecisionService {
  constructor() {
    this.config = DECISION_CONFIG;
  }

  /**
   * 根据检索结果决定回答模式
   * @param {{
   *   results: Array,
   *   stats: RetrievalStats,
   *   hasSufficientData: boolean
   * }} retrievalResult - retrievalService.searchAll的返回结果
   * @returns {{
   *   mode: AnswerMode,
   *   reason: string,
   *   confidence: number
   * }}
   */
  decide(retrievalResult) {
    const { results, stats, hasSufficientData } = retrievalResult;

    console.log(`[ModeDecision] 决策输入: 总计${stats.total}条, 高质量${stats.high}条, 中等${stats.medium}条`);

    // L1: 平台RAG模式 - 材料充足
    if (this._isPlatformRAGEligible(stats)) {
      return {
        mode: 'platform_rag',
        reason: `检索到${stats.high}条高质量平台材料，满足深度分析条件`,
        confidence: 0.9
      };
    }

    // L2: 联网增强模式 - 平台数据不足，联网搜索为主
    // 无论平台有多少数据，只要有联网搜索能力，就应该联网搜索获取最新信息
    return {
      mode: 'web_enhanced',
      reason: `平台材料有限（高质量${stats.high}条），将基于公开网络信息补充分析`,
      confidence: 0.8,
      webSearchRequired: true  // 标记必须联网搜索
    };
  }

  /**
   * 判断是否满足平台RAG模式条件
   * @private
   */
  _isPlatformRAGEligible(stats) {
    // 条件1：高质量材料 >= 3条
    if (stats.high >= this.config.counts.sufficientHigh) {
      return true;
    }

    // 条件2：高质量 >= 1条 且 中等质量 >= 2条
    if (stats.high >= this.config.counts.minimalHigh && 
        stats.medium >= this.config.counts.sufficientMedium) {
      return true;
    }

    return false;
  }

  /**
   * 获取模式说明
   * @param {AnswerMode} mode
   * @returns {string}
   */
  getModeDescription(mode) {
    const descriptions = {
      platform_rag: '基于同花顺iFind平台数据深度分析',
      web_enhanced: '基于公开网络信息进行增强分析'
    };
    return descriptions[mode] || descriptions.web_enhanced;
  }

  /**
   * 获取建议的下一步操作
   * @param {AnswerMode} mode
   * @returns {string}
   */
  getSuggestedAction(mode) {
    const actions = {
      platform_rag: '直接使用平台数据进行深度分析',
      web_enhanced: '补充公开网络信息并校验来源'
    };
    return actions[mode] || actions.web_enhanced;
  }
}

// 导出单例
export const modeDecisionService = new ModeDecisionService();
export default modeDecisionService;
