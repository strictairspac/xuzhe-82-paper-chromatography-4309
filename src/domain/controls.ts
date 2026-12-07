import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  {key: 'matchTolerance', label: '参考档最大 Rf 差', type: 'number', min: 0, max: 0.5, step: 0.001},
  {key: 'overlapThreshold', label: '重叠告警比例', type: 'number', unit: '%', min: 0, max: 100, step: 1},
]

export const scenarios: Scenario[] = [
  {name: '课堂粗读', description: '先用 0.06 的迁移比容差看参考档，再检查交叠超过 20% 的斑带。', values: {matchTolerance: 0.06, overlapThreshold: 20}},
  {name: '严差复看', description: '参考档迁移比差收紧至 0.015，保留交叠提醒。', values: {matchTolerance: 0.015, overlapThreshold: 20}},
  {name: '斑心巡检', description: '只提醒达到较窄带一半宽度的交叠，便于复看初筛结果。', values: {matchTolerance: 0.04, overlapThreshold: 50}},
]
