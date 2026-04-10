// mock/mockFinancials.js — 机构级财务数据 Mock
// 数据来源：基于公开财报信息整理的近似值，用于 demo 展示

export const financials = {
  '300750': {
    code: '300750',
    name: '宁德时代',
    industry: '新能源汽车动力电池',
    exchange: 'SZ',
    currency: 'CNY',
    periods: {
      '2024_Q3': {
        revenue: 188.5,           // 亿元
        net_profit: 18.2,         // 亿元
        gross_margin: 28.2,        // % 毛利率回升
        net_margin: 9.7,          // %
        roe: 3.8,                // %
        eps: 0.41,                // 元/股
        revenue_yoy: -8.2,        // % 营收同比
        net_profit_yoy: -15.5,   // % 净利润同比
        revenue_qoq: 13.1,        // % 营收环比
        gross_margin_qoq: 0.7,    // % 毛利率环比（提升0.7pp）
        capacity_utilization: 72,  // % 产能利用率回升
        market_share: 38.2,       // % 全球动力电池份额
        export_ratio: 32.5,        // % 海外收入占比
        lithium_carbonate_cost: 7.8, // 万元/吨 碳酸锂成本
        battery_cell_price: 0.55,  // 元/Wh 电池价格
      },
      '2024_Q2': {
        revenue: 166.6,           // 亿元
        net_profit: 15.1,        // 亿元
        gross_margin: 27.5,      // %
        net_margin: 9.1,         // %
        roe: 3.2,                // %
        eps: 0.34,              // 元/股
        revenue_yoy: -12.8,      // % 营收同比
        net_profit_yoy: -24.8,  // % 净利润同比
        capacity_utilization: 65, // % 产能利用率
        market_share: 37.5,      // % 全球动力电池份额
        export_ratio: 30.2,       // % 海外收入占比
      },
      '2024_Q1': {
        revenue: 187.8,
        net_profit: 21.7,
        gross_margin: 29.0,
        net_margin: 11.5,
        roe: 4.5,
        eps: 0.49,
        revenue_yoy: -10.4,
        net_profit_yoy: -8.5,
        capacity_utilization: 72,
        market_share: 38.1,
        export_ratio: 28.5,
      },
      '2023_H2': {
        revenue: 388.2,
        net_profit: 43.8,
        gross_margin: 26.8,
        net_margin: 11.3,
        roe: 9.1,
        capacity_utilization: 82,
        market_share: 36.8,
      }
    },
    highlights: [
      '2024Q3 毛利率 28.2%，环比 Q2 提升 0.7pp，终止连续下滑趋势',
      '产能利用率从 Q2 低点 65% 回升至 72%，边际改善明显',
      '海外收入占比提升至 32.5%，欧洲/北美客户结构持续优化',
      '储能业务收入占比提升至 18%，第二增长曲线显现',
      'Q3 碳酸锂成本约 7.8 万元/吨，较 Q2 的 10.5 万元/吨大幅下降',
      '神行超充电池批量交付，单车带电量提升带动电池售价企稳',
    ],
    risks: [
      '行业竞争加剧：二线电池厂价格战压制毛利率',
      '产能过剩风险：行业规划产能远超需求增速',
      '原材料价格波动：碳酸锂价格对成本影响显著',
    ]
  },
  '002594': {
    code: '002594',
    name: '比亚迪',
    industry: '新能源汽车',
    exchange: 'SZ',
    currency: 'CNY',
    periods: {
      '2024_Q2': {
        revenue: 523.5,
        net_profit: 27.2,
        gross_margin: 21.6,
        net_margin: 5.2,
        roe: 5.8,
        eps: 0.94,
        revenue_yoy: 26.1,
        net_profit_yoy: 11.5,
        capacity_utilization: 88,
        global_sales_rank: 3,      // 全球新能源车销量排名
        export_ratio: 8.5,
      },
      '2024_Q1': {
        revenue: 420.0,
        net_profit: 21.2,
        gross_margin: 22.0,
        net_margin: 5.0,
        revenue_yoy: 19.2,
        net_profit_yoy: 9.1,
        capacity_utilization: 85,
        global_sales_rank: 2,
        export_ratio: 7.2,
      }
    },
    highlights: [
      '2024Q2 新能源乘用车销量 98 万辆，蝉联全球第一',
      '插混车型（DM-i）销量占比提升至 52%，增程式车型增长强劲',
      '海外出口持续放量，东南亚/欧洲渠道建设加速',
      '垂直整合优势凸显：自研芯片/电池/电机降低采购成本',
    ],
    risks: [
      '价格战压缩利润空间，A0 级车型竞争激烈',
      '出口依赖海外建厂进度，地缘政治风险上升',
      '智能驾驶技术相对华为等竞争对手存在差距',
    ]
  },
  '600036': {
    code: '600036',
    name: '招商银行',
    industry: '商业银行',
    exchange: 'SH',
    currency: 'CNY',
    periods: {
      '2024_Q2': {
        revenue: 91.2,             // 亿元
        net_profit: 37.0,          // 亿元
        gross_margin: null,        // 银行无毛利率
        net_margin: 40.6,          // 净利率（ROA类比）
        roe: 17.8,                // %
        npl_ratio: 0.92,           // % 不良贷款率
        provision_coverage: 434,  // % 拨备覆盖率
        net_interest_margin: 1.99, // % 净息差
        revenue_yoy: -0.5,
        net_profit_yoy: -1.2,
      },
      '2024_Q1': {
        revenue: 86.3,
        net_profit: 38.3,
        roe: 18.5,
        npl_ratio: 0.91,
        provision_coverage: 436,
        net_interest_margin: 2.02,
        revenue_yoy: -1.8,
        net_profit_yoy: -1.5,
      }
    },
    highlights: [
      '净息差 1.99%，环比收窄 3bp，LPR 调降影响持续',
      '不良贷款率 0.92%，资产质量保持行业最优梯队',
      '零售业务（信用卡+消费贷）贡献利润占比 52%',
      '财富管理业务收入占比提升至 18%',
    ],
    risks: [
      'LPR 持续调降压缩净息差，银行股估值承压',
      '房地产贷款不良率上升，需持续关注',
      '居民储蓄搬家现象持续，负债成本管理压力大',
    ]
  }
};

// 获取单个公司财务摘要
export function getFinancialSummary(code) {
  const company = financials[code];
  if (!company) return null;
  const latestPeriod = Object.keys(company.periods)[0]; // 取最新一期
  return {
    ...company,
    latest: company.periods[latestPeriod],
    period: latestPeriod,
  };
}

// 关键词搜索财务数据
export function searchFinancials(query, stock = null) {
  const results = [];
  const q = query.toLowerCase();
  const stockLower = stock ? stock.toLowerCase() : null;
  
  for (const [code, company] of Object.entries(financials)) {
    // 如果指定了 stock，只匹配该公司
    if (stockLower && !company.name.toLowerCase().includes(stockLower) && !code.toLowerCase().includes(stockLower)) {
      continue;
    }
    
    // 匹配公司名（优先级最高）
    if (company.name.toLowerCase().includes(q) || code.toLowerCase().includes(q)) {
      // 返回所有期次的财务数据
      for (const [periodKey, period] of Object.entries(company.periods)) {
        results.push({
          type: 'financial',
          source: `${company.name}（${code}）${periodKey}`,
          relevance: 0.95,
          excerpt: `${company.name} ${periodKey}：营收 ${period.revenue}亿元，毛利率 ${period.gross_margin}%，净利润 ${period.net_profit}亿元`,
          data: { company, period, periodKey },
        });
      }
      continue;
    }
    
    // 如果指定了股票名但 query 不匹配，检查公司是否匹配
    if (stockLower && company.name.toLowerCase().includes(stockLower)) {
      // 返回所有期次
      for (const [periodKey, period] of Object.entries(company.periods)) {
        results.push({
          type: 'financial',
          source: `${company.name}（${code}）${periodKey}`,
          relevance: 0.85,
          excerpt: `${company.name} ${periodKey}：营收 ${period.revenue}亿元，毛利率 ${period.gross_margin}%，净利润 ${period.net_profit}亿元`,
          data: { company, period, periodKey },
        });
      }
      continue;
    }
    
    // 匹配财务指标关键词（如毛利率、营收等）
    for (const [periodKey, period] of Object.entries(company.periods)) {
      for (const [metric, value] of Object.entries(period)) {
        if (typeof value === 'number' && q.includes(metric.replace('_', ''))) {
          results.push({
            type: 'financial',
            source: `${company.name}（${code}）${periodKey} - ${metric}`,
            relevance: 0.7,
            excerpt: `${company.name} ${periodKey} ${metric}: ${value}`,
            data: { company, period, periodKey, metric, value },
          });
        }
      }
    }
  }
  
  return results.sort((a, b) => b.relevance - a.relevance).slice(0, 5);
}

export default financials;
