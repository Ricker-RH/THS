// src/pages/PromptPage.jsx — Prompt 工作台（展示版，Phase 1）
import { useState } from 'react'

const PROMPT_TEMPLATES = [
  {
    id: 'chat',
    name: '智能问答',
    description: '金融研究问答 Prompt',
    template: '你是iFind智能投研平台的AI研究助手，专门服务于机构研究员...',
    metrics: { accuracy: 87, coverage: 92, latency: '1.2s' },
  },
  {
    id: 'report',
    name: '报告生成',
    description: '行业研究报告生成 Prompt',
    template: '请根据以下要求生成研究报告...',
    metrics: { accuracy: 82, coverage: 78, latency: '8s' },
  },
  {
    id: 'extract',
    name: '结构化提取',
    description: '研报关键信息提取 Prompt',
    template: '从以下文本中提取结构化数据...',
    metrics: { accuracy: 91, coverage: 95, latency: '0.8s' },
  },
]

export default function PromptPage({ showToast }) {
  const [selected, setSelected] = useState(PROMPT_TEMPLATES[0])

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <div className="card" style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>Prompt 工作台</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Prompt 模板库 · 效果评估 · 任务流编排</div>
        </div>
        <button className="btn btn-secondary" onClick={() => showToast('Prompt 编排器（Phase 2 实现）')}>
          新建模板
        </button>
      </div>

      <div style={{ display: 'flex', gap: 20 }}>
        {/* 左侧：模板列表 */}
        <div style={{ width: 240, flexShrink: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {PROMPT_TEMPLATES.map(tpl => (
              <div
                key={tpl.id}
                className="card"
                style={{
                  padding: '14px 16px', cursor: 'pointer',
                  border: selected?.id === tpl.id ? '2px solid var(--accent)' : '1px solid var(--border-light)',
                  background: selected?.id === tpl.id ? 'var(--accent-light)' : 'var(--bg-primary)',
                }}
                onClick={() => setSelected(tpl)}
              >
                <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 4 }}>{tpl.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{tpl.description}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 右侧：模板详情 */}
        {selected && (
          <div style={{ flex: 1 }}>
            <div className="card" style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>{selected.name}</h3>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{selected.description}</div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => showToast('Prompt 测试（Phase 2 实现）')}>
                  测试 Prompt
                </button>
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>
                Prompt 内容
              </div>
              <div style={{
                background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)',
                padding: 14, fontSize: 13, fontFamily: 'var(--font-mono)', lineHeight: 1.7,
                color: 'var(--text-secondary)', whiteSpace: 'pre-wrap',
                maxHeight: 200, overflowY: 'auto',
              }}>
                {selected.template}
              </div>
            </div>

            <div className="card">
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 16 }}>
                效果指标
              </div>
              <div style={{ display: 'flex', gap: 24 }}>
                {[
                  { label: '准确率', value: `${selected.metrics.accuracy}%`, color: 'var(--accent)' },
                  { label: '覆盖度', value: `${selected.metrics.coverage}%`, color: '#2e7d32' },
                  { label: '平均延迟', value: selected.metrics.latency, color: '#f57f17' },
                ].map((m, i) => (
                  <div key={i} style={{ flex: 1, textAlign: 'center' }}>
                    <div style={{ fontSize: 22, fontWeight: 700, color: m.color }}>{m.value}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>{m.label}</div>
                    <div style={{ height: 4, background: 'var(--bg-tertiary)', borderRadius: 2, marginTop: 8, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: m.value.includes('%') ? m.value : '70%', background: m.color, borderRadius: 2 }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
