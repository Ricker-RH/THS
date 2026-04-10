// tools/structureTool.js — 结构化提取工具
// 负责从文本中提取结构化数据

import { getFinancialSummary } from '../mock/mockFinancials.js';
import { getReportByCode } from '../mock/mockReports.js';
import { LLMTool } from './llmTool.js';
import { PDFTool } from './pdfTool.js';

const MOCK_MODE = process.env.MOCK_MODE !== 'false';
const llmTool = new LLMTool();
const pdfTool = new PDFTool();

export class StructureTool {
  // 从股票代码提取结构化摘要
  async extractByCode(code) {
    // 优先用 Mock 数据
    const company = getFinancialSummary(code);
    if (!company) {
      return { success: false, error: `未找到股票代码 ${code}` };
    }

    const { name, industry, latest, highlights, risks, periods } = company;
    const periodKeys = Object.keys(periods);

    // 构建关键指标表格
    const keyMetrics = [];
    const metrics = ['revenue', 'net_profit', 'gross_margin', 'net_margin', 'roe', 'eps',
                     'revenue_yoy', 'net_profit_yoy', 'capacity_utilization', 'market_share', 'export_ratio'];

    for (const metric of metrics) {
      const current = latest[metric];
      const prev = periods[periodKeys[1]]?.[metric];
      if (current !== undefined && current !== null) {
        keyMetrics.push({
          metric: this._metricLabel(metric),
          value: this._formatValue(metric, current),
          change: prev !== undefined ? this._calcChange(metric, current, prev) : '—',
        });
      }
    }

    return {
      success: true,
      summary: `${name}（${code}）${latest.period || periodKeys[0]}核心指标`,
      company_name: name,
      code,
      industry,
      period: periodKeys[0],
      key_metrics: keyMetrics,
      highlights,
      risks,
      quotes: [], // 来自研报的引用
      tags: [industry, '龙头', ...highlights.slice(0, 2).map(h => h.slice(0, 10))],
      comparison: prev => ({
        prev_period: periodKeys[1] ? `${periodKeys[1]}营收` : null,
        change: prev ? this._calcChange('revenue', latest.revenue, prev.revenue) : null,
      }),
    };
  }

  // 从研报提取结构化数据
  async extractReport(code) {
    const report = getReportByCode(code);
    return {
      success: true,
      ...report,
    };
  }

  // 从 PDF 文本提取结构化数据
  async extractFromPDF(buffer) {
    const parsed = await pdfTool.parse(buffer);
    if (!parsed.success) {
      return { success: false, error: parsed.error };
    }

    // 真实模式：先尝试 LLM 结构化
    if (!MOCK_MODE) {
      try {
        const summary = await llmTool.summarize(parsed.text, 'report');
        return {
          success: true,
          text: parsed.text.slice(0, 2000), // 截取前 2000 字
          pages: parsed.pages,
          ...summary,
        };
      } catch (err) {
        console.warn('[StructureTool] LLM 解析失败，降级为 Mock:', err.message);
      }
    }

    // Mock/降级模式：从文本提取股票代码，匹配 Mock 数据
    await this._delay(800);
    const codeMatch = parsed.text.match(/\d{6}/);
    const code = codeMatch ? codeMatch[0] : '300750';
    return this.extractByCode(code);
  }

  _metricLabel(metric) {
    const labels = {
      revenue: '营收（亿元）',
      net_profit: '净利润（亿元）',
      gross_margin: '毛利率',
      net_margin: '净利率',
      roe: 'ROE',
      eps: 'EPS（元）',
      revenue_yoy: '营收同比',
      net_profit_yoy: '净利润同比',
      capacity_utilization: '产能利用率',
      market_share: '市场份额',
      export_ratio: '海外占比',
    };
    return labels[metric] || metric;
  }

  _formatValue(metric, value) {
    if (metric.includes('margin') || metric.includes('ratio') || metric.includes('share') || metric === 'roe' || metric === 'eps') {
      return typeof value === 'number' ? `${value}%` : value;
    }
    return typeof value === 'number' ? value.toFixed(1) : value;
  }

  _calcChange(metric, current, prev) {
    if (typeof current !== 'number' || typeof prev !== 'number' || prev === 0) return '—';
    const change = ((current - prev) / Math.abs(prev)) * 100;
    const sign = change >= 0 ? '+' : '';
    if (metric.includes('margin') || metric.includes('ratio') || metric.includes('share') || metric === 'roe') {
      return `${change >= 0 ? '+' : ''}${change.toFixed(1)}pp`;
    }
    return `${sign}${change.toFixed(1)}%`;
  }

  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default StructureTool;
