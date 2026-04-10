// src/mock/reportsData.js — 前端研报 Mock 数据（直接内嵌，避免跨目录导入）
// 数据来源：backend/mock/mockReports.js（保持同步）

export const reports = [
  {
    id: 'r001',
    title: '宁德时代（300750）2024 年中报深度解读：盈利压力显现，储能成第二曲线',
    author: '中信证券研究所',
    date: '2024-09-01',
    type: '财报点评',
    company: '宁德时代',
    code: '300750',
    rating: '增持',
    rating_previous: '买入',
    rating_change: '下调',
    source_url: 'https://www.cls.cn/searchPage?keyword=%E5%AE%81%E5%BE%B7%E6%97%B6%E4%BB%A32024%E5%B9%B4%E4%B8%AD%E6%8A%A5&type=report',
    source_name: '财联社',
    core_conclusions: [
      'Q2 毛利率 27.5%，环比下降 1.5pp，低于市场预期 29%，主因产品均价下跌和产能利用率下降',
      '储能业务收入占比提升至 15%，海外大单（与 Fluence/NextEra 合作）持续落地，第二增长曲线确立',
      '海外收入占比提升至 30.2%，欧洲/北美产能建设加速，2025 年匈牙利工厂产能达 100GWh',
      '应收账款周转天数环比缩短 12 天，现金流状况边际改善',
    ],
    key_metrics: [
      { metric: '营收（Q2）', value: '166.6亿', change: '-12.8% YoY' },
      { metric: '净利润（Q2）', value: '15.1亿', change: '-24.8% YoY' },
      { metric: '毛利率（Q2）', value: '27.5%', change: '-1.5pp QoQ' },
      { metric: '产能利用率', value: '65%', change: '-7pp QoQ' },
      { metric: '海外收入占比', value: '30.2%', change: '+1.7pp QoQ' },
      { metric: '储能收入占比', value: '15%', change: '+3pp QoQ' },
      { metric: '应收账款周转', value: '98天', change: '-12天 QoQ' },
    ],
    quotes: [
      { text: '公司 Q2 毛利率 27.5%，较 Q1 的 29.0% 下降 1.5pp，主要受产品价格同比下降 20-30% 以及产能利用率从 72% 降至 65% 影响。', source: '中报 P5' },
      { text: '储能业务已发展成为公司第二增长曲线，上半年储能收入占比约 15%，在手订单充沛，预计 2024 年储能收入同比增长超过 100%。', source: '中报 P8' },
      { text: '海外市场毛利率（35-40%）显著高于国内（22-25%），随着匈牙利工厂爬坡，2025 年海外占比有望突破 40%。', source: '业绩交流会' },
    ],
    investment_suggestion: '下调至「增持」评级，目标价 185 元（前值 220 元）。短期盈利承压，但储能/海外业务提供估值支撑。',
    risk_factors: ['行业竞争加剧','产能过剩','原材料价格波动','地缘政治'],
  },
  {
    id: 'r001b',
    title: '宁德时代（300750）2024 年三季报点评：毛利率拐点确立，储能出海加速',
    author: '中信证券研究所',
    date: '2024-10-22',
    type: '财报点评',
    company: '宁德时代',
    code: '300750',
    rating: '买入',
    rating_previous: '增持',
    rating_change: '上调',
    source_url: 'https://data.eastmoney.com/notices/stock/300750.html',
    source_name: '东方财富',
    core_conclusions: [
      'Q3 毛利率 28.2%，环比提升 0.7pp，终止连续下滑趋势，毛利率拐点确认',
      '产能利用率从 Q2 低点 65% 回升至 72%，边际改善明显，Q4 有望进一步提升',
      '储能业务爆发式增长，前三季度收入同比增长 150%，收入占比提升至 18%',
      '神行超充电池批量交付，海外欧洲客户（宝马、奔驰）定点，2025 年出海加速',
    ],
    key_metrics: [
      { metric: '营收（Q3）', value: '188.5亿', change: '-8.2% YoY, +13.1% QoQ' },
      { metric: '净利润（Q3）', value: '18.2亿', change: '-15.5% YoY' },
      { metric: '毛利率（Q3）', value: '28.2%', change: '+0.7pp QoQ ⭐拐点' },
      { metric: '产能利用率', value: '72%', change: '+7pp QoQ' },
      { metric: '海外收入占比', value: '32.5%', change: '+2.3pp QoQ' },
      { metric: '储能收入占比', value: '18%', change: '+3pp QoQ' },
      { metric: '碳酸锂成本', value: '7.8万/吨', change: '-25.7% QoQ' },
    ],
    quotes: [
      { text: 'Q3 毛利率 28.2%，较 Q2 的 27.5% 提升 0.7pp，主要得益于：①碳酸锂成本从 Q2 的 10.5 万/吨降至 7.8 万/吨；②神行超充电池等高毛利产品放量；③产能利用率提升。', source: '三季报业绩交流会' },
      { text: '储能业务持续爆发，前三季度储能收入同比增长 150%，在手订单充沛，预计 2024 年全年储能收入占比突破 20%。', source: '三季报 P12' },
      { text: '神行电池已配套超 30 款车型，累计装机量突破 50GWh。2025 年将推出支持 6C 快充的二代神行电池，并获得宝马、奔驰欧洲客户定点。', source: '投资者关系活动记录' },
    ],
    investment_suggestion: '上调至「买入」评级，目标价 220 元（前值 185 元）。毛利率拐点确认，储能/出海提供成长性，当前估值处于历史低位。',
    risk_factors: ['行业竞争加剧','产能过剩','原材料价格波动','地缘政治'],
  },
  {
    id: 'r001c',
    title: '宁德时代（300750）深度报告：全球电池龙头，储能+出海打开成长空间',
    author: '招商证券研究所',
    date: '2024-10-18',
    type: '深度报告',
    company: '宁德时代',
    code: '300750',
    rating: '强烈推荐',
    rating_previous: '推荐',
    rating_change: '上调',
    source_url: 'https://www.cls.cn/searchPage?keyword=%E5%AE%81%E5%BE%B7%E6%97%B6%E4%BB%A3%E6%B7%B1%E5%BA%A6%E6%8A%A5%E5%91%8A&type=report',
    source_name: '财联社',
    core_conclusions: [
      '全球动力电池龙头地位稳固，2024 年全球市占率预计 38%，连续7年全球第一',
      '储能业务成为第二增长曲线，2024 年储能收入预计超 600 亿元，同比增长 150%+',
      '海外产能加速落地，匈牙利工厂 2024 年底产能 30GWh，2025 年目标 100GWh',
      '技术创新引领行业，神行超充电池、麒麟电池、钠离子电池多线布局',
    ],
    key_metrics: [
      { metric: '全球动力电池份额', value: '38.2%', change: '2024E 全球第一' },
      { metric: '储能收入（2024E）', value: '600亿+', change: '+150% YoY' },
      { metric: '匈牙利产能（2025E）', value: '100GWh', change: '建设中' },
      { metric: '研发费用率', value: '7.2%', change: '行业领先' },
      { metric: '应收账款周转', value: '92天', change: '-6天 YoY' },
    ],
    quotes: [
      { text: '宁德时代是全球极少数同时掌握超充技术、储能集成能力、全球化产能布局的电池企业，竞争优势难以撼动。', source: '报告 P5' },
      { text: '储能业务毛利率（30-35%）高于动力电池（22-25%），随着储能占比提升，整体盈利能力有望改善。', source: '报告 P15' },
      { text: '海外市场毛利率是国内 1.5 倍以上，匈牙利工厂投产后将显著提升海外收入占比，2025 年海外毛利率贡献有望超过国内。', source: '报告 P22' },
    ],
    investment_suggestion: '维持「强烈推荐」评级，目标价 240 元。全球龙头地位稳固，储能+出海双轮驱动，估值具备吸引力。',
    risk_factors: ['行业竞争加剧','产能过剩','原材料价格波动','地缘政治','技术迭代风险'],
  },
  {
    id: 'r002',
    title: '比亚迪（002594）深度跟踪报告：垂直整合之王，销量再创新高',
    author: '华泰证券研究所',
    date: '2024-08-28',
    type: '深度报告',
    company: '比亚迪',
    code: '002594',
    rating: '买入',
    rating_previous: '买入',
    rating_change: null,
    source_url: 'https://data.eastmoney.com/notices/stock/002594.html',
    source_name: '东方财富',
    core_conclusions: [
      'Q2 销量 98 万辆，蝉联全球新能源销量第一，纯电/插混双轮驱动格局稳固',
      '秦 Plus DM-i 价格下探至 7.98 万，增程式竞争加剧，关注 Q3 改款节奏',
      '海外出口快速放量，泰国/巴西工厂投产支撑 2025 年出口目标 50 万辆',
      '腾势/仰望高端品牌月销突破 1 万辆，品牌向上战略初见成效',
    ],
    key_metrics: [
      { metric: 'Q2 总销量', value: '98万辆', change: '+26.1% YoY' },
      { metric: '插混占比', value: '52%', change: '+4pp YoY' },
      { metric: '出口销量', value: '8.1万辆', change: '+135% YoY' },
      { metric: '中高端占比', value: '11%', change: '+3pp YoY' },
      { metric: '研发费用率', value: '5.8%', change: '+0.5pp YoY' },
      { metric: '应收账款周转', value: '45天', change: '-8天 YoY' },
    ],
    quotes: [
      { text: '比亚迪通过垂直整合实现成本优势，电池/电机/电控自研自产，单车成本比特斯拉低约 8-12%。', source: '报告 P12' },
      { text: '泰国工厂已于 2024Q2 投产，年产能 15 万辆；巴西工厂预计 2024Q4 投产，年产能 15 万辆，支撑海外快速扩张。', source: '报告 P18' },
    ],
    investment_suggestion: '维持「买入」评级，目标价 280 元。销量高增验证产品力，但价格战需关注 Q3 毛利率走势。',
    risk_factors: ['价格战','智能驾驶落后','出口地缘风险','补贴退坡'],
  },
  {
    id: 'r003',
    title: '新能源汽车行业周报（2024W37）：锂价跌破 7 万，政策持续加码储能',
    author: '东吴证券研究所',
    date: '2024-09-15',
    type: '行业周报',
    company: null,
    code: null,
    rating: null,
    rating_previous: null,
    rating_change: null,
    source_url: 'https://www.cls.cn/searchPage?keyword=%E6%96%B0%E8%83%BD%E6%BA%90%E6%B1%BD%E8%BD%A6%E8%A1%8C%E4%B8%9A%E5%91%A8%E6%8A%A5&type=report',
    source_name: '财联社',
    core_conclusions: [
      '碳酸锂价格跌破 7 万元/吨，逼近云母/盐湖提锂成本线，底部信号需观察供给出清进度',
      '五部委联合发布储能行动计划，2027 年装机目标 200GWh，钠离子电池规模化可期',
      '光伏产业链价格企稳，硅料价格单周上涨 5%，Q4 旺季需求启动',
      '上海发布新一轮置换补贴政策，最高补贴 1 万元/辆，有望提振 Q4 终端需求',
    ],
    key_metrics: [
      { metric: '碳酸锂价格', value: '6.85万/吨', change: '-5.2% WoW' },
      { metric: '硅料价格', value: '40元/kg', change: '+5.0% WoW' },
      { metric: '新能源渗透率', value: '38.2%', change: '+2.8pp YoY' },
      { metric: '储能招标量（W37）', value: '4.2GWh', change: '+60% MoM' },
    ],
    quotes: [
      { text: '当前碳酸锂价格已跌破多数云母提锂企业成本线（8-10 万/吨），预计 2024Q4 将出现明显产能出清，2025 年价格有望企稳反弹。', source: '报告 P3' },
      { text: '储能行业进入黄金发展期，五部委行动计划明确了 2027 年 200GWh 装机目标，年均增速超过 40%，远超新能源车增速。', source: '报告 P7' },
    ],
    investment_suggestion: '建议关注三条主线：①储能（宁德时代/阳光电源）；②锂价触底后的资源股反弹（赣锋锂业）；③光伏 Q4 旺季（隆基绿能/通威股份）。',
    risk_factors: ['锂价持续下跌','政策执行不及预期','电网消纳瓶颈','海外贸易壁垒'],
  },
];

export function getAllReports() {
  return reports;
}

export function getReportById(id) {
  return reports.find(r => r.id === id);
}

export function getReportsByCode(code) {
  return reports.filter(r => r.code === code);
}

export default reports;
