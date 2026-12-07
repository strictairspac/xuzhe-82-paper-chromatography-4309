import type { Cut, PlotLayout } from '../core/types'
import type { CutPlan } from './cutting'

const hueColors: Record<string, string> = {
  金黄: '#d9a441',
  胭脂红: '#c4485c',
  湖蓝: '#4a86b8',
}

const choice = (hue: string) => hueColors[hue] ?? '#8a8a8a'

export function cutDiagram(plan: CutPlan, cuts: Cut[]): PlotLayout {
  const length = Math.max(plan.front, ...plan.bands.map(band => band.high), 1)
  const left = 46
  const right = 30
  const width = 720
  const scale = (mm: number) => left + (Math.max(0, Math.min(length, mm)) / length) * (width - left - right)
  const rows = Math.max(1, plan.bands.length)
  const rowHeight = 34
  const gap = 58
  const top = 34
  const height = top + rows * (rowHeight + gap) + 36
  const blocks: NonNullable<PlotLayout['blocks']> = []
  const labels: NonNullable<PlotLayout['labels']> = []
  const paths: NonNullable<PlotLayout['paths']> = []

  plan.bands.forEach((band, index) => {
    const y = top + index * (rowHeight + gap)
    labels.push({ x: left - 10, y: y + rowHeight / 2, text: band.name.split('·').at(-1)?.trim() ?? band.name, tone: 'neutral' })
    if (band.valid && band.high > band.low) {
      blocks.push({
        x: scale(band.low), y, width: Math.max(2, scale(band.high) - scale(band.low)), height: rowHeight,
        label: band.hue, tone: band.id === plan.band?.id ? 'good' : 'neutral', color: choice(band.hue),
      })
    } else {
      blocks.push({ x: scale(0), y, width: scale(length) - scale(0), height: rowHeight, label: '待复测', tone: 'warn' })
    }
  })

  const targetIndex = Math.max(0, plan.bands.findIndex(band => band.id === plan.band?.id))
  const targetY = top + targetIndex * (rowHeight + gap)

  if (plan.band) {
    for (const run of plan.runs) {
      const x = scale(run.low)
      const w = Math.max(2, scale(run.high) - scale(run.low))
      blocks.push({ x, y: targetY + rowHeight - 11, width: w, height: 4, kind: 'pure' })
    }
    if (plan.suggestion?.extension) {
      const ex = scale(plan.suggestion.extension.low)
      const ew = Math.max(2, scale(plan.suggestion.extension.high) - scale(plan.suggestion.extension.low))
      blocks.push({ x: ex, y: targetY + rowHeight - 6, width: ew, height: 4, kind: 'mix' })
    }

    if (plan.suggestion) {
      const x = scale(plan.suggestion.start)
      const w = Math.max(2, scale(plan.suggestion.end) - scale(plan.suggestion.start))
      blocks.push({ x, y: targetY - 4, width: w, height: rowHeight + 8, kind: 'recommend' })
      const mid = x + w / 2
      labels.push({
        x: mid, y: targetY + rowHeight + 18,
        text: `建议 ${plan.suggestion.start}–${plan.suggestion.end}${plan.suggestion.mixes.length ? '（含混色）' : ''}`,
        tone: plan.suggestion.mixes.length ? 'warn' : 'good',
      })
    }

    const groupCuts = cuts.filter(cut => plan.bands.some(band => band.id === cut.itemId))
    for (const cut of groupCuts) {
      const x = scale(cut.start)
      const endX = scale(cut.end)
      for (const line of [x, endX]) {
        paths.push({ points: [[line, targetY], [line, targetY + rowHeight]], tone: 'warn' })
      }
      labels.push({ x: (x + endX) / 2, y: targetY + rowHeight + 34, text: `实剪 ${cut.start}–${cut.end}`, tone: 'warn' })
    }
  }

  const axisY = top + rows * (rowHeight + gap) + 2
  paths.push({ points: [[left, axisY], [width - right, axisY]], tone: 'neutral' })
  const step = length > 260 ? 50 : length > 120 ? 20 : 10
  for (let tick = 0; tick <= length + 1e-6; tick += step) {
    const x = scale(tick)
    paths.push({ points: [[x, axisY], [x, axisY + 5]], tone: 'neutral' })
    labels.push({ x, y: axisY + 16, text: String(Math.round(tick)), tone: 'neutral' })
  }
  labels.push({ x: scale(length) + 16, y: axisY - 6, text: 'mm', tone: 'neutral' })

  return { width, height, blocks, paths, labels }
}

export const bandHueColor = choice
