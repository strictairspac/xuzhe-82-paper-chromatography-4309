import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {key: 'kind', label: '记录类型', type: 'select', options: ['比较样', '参考色带']},
  {key: 'hue', label: '可见色系', type: 'select', options: ['金黄', '胭脂红', '湖蓝']},
  {key: 'front', label: '起点至水前沿', type: 'number', unit: 'mm', min: 1, max: 500, step: 0.1},
  {key: 'center', label: '起点至斑点中心', type: 'number', unit: 'mm', min: 0, max: 500, step: 0.1},
  {key: 'width', label: '沿展开方向斑带全宽', type: 'number', unit: 'mm', min: 0.2, max: 100, step: 0.1},
]

export const seedRecords: Item[] = [
  {id: 'R1', name: '色卡 · 金黄', group: '标准色带', values: {kind: '参考色带', hue: '金黄', front: 100, center: 33, width: 6}, note: '单色水笔，起点未见多余挂色。'},
  {id: 'R2', name: '色卡 · 胭脂红', group: '标准色带', values: {kind: '参考色带', hue: '胭脂红', front: 100, center: 43, width: 7}, note: '同批滤纸展开的红档。'},
  {id: 'R3', name: '色卡 · 湖蓝', group: '标准色带', values: {kind: '参考色带', hue: '湖蓝', front: 100, center: 71, width: 7}, note: '单色的蓝档，边缘容易辨认。'},
  {id: 'A1', name: '灰墨 · 低斑', group: '灰墨纸条', values: {kind: '比较样', hue: '金黄', front: 100, center: 36, width: 11}, note: '靠起点的底斑，边缘偏宽。'},
  {id: 'A2', name: '灰墨 · 红斑', group: '灰墨纸条', values: {kind: '比较样', hue: '胭脂红', front: 100, center: 44, width: 11}, note: '边缘与低斑接近。'},
  {id: 'A3', name: '灰墨 · 蓝斑', group: '灰墨纸条', values: {kind: '比较样', hue: '湖蓝', front: 100, center: 72, width: 6}, note: '独立的高位斑。'},
  {id: 'B1', name: '紫墨 · 红斑', group: '紫墨纸条', values: {kind: '比较样', hue: '胭脂红', front: 80, center: 37.6, width: 6}, note: '纸条前沿较短，按本条水前沿归一化。'},
  {id: 'B2', name: '紫墨 · 蓝斑', group: '紫墨纸条', values: {kind: '比较样', hue: '湖蓝', front: 80, center: 56, width: 8}, note: '蓝斑边缘圆钝，按中心量尺。'},
  {id: 'Y1', name: '黄纸 · 金黄', group: '黄纸', values: {kind: '比较样', hue: '金黄', front: 100, center: 36, width: 12}, note: '斑点约占 30–42 mm，红带紧接其下缘。'},
  {id: 'Y2', name: '黄纸 · 胭脂红', group: '黄纸', values: {kind: '比较样', hue: '胭脂红', front: 100, center: 44, width: 12}, note: '红带约占 38–50 mm，与黄带上缘交叠。'},
]
