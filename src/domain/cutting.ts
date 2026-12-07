import type { Cut, Item } from '../core/types'

const epsilon = 1e-9

export type StripBand = {
  id: string
  name: string
  hue: string
  low: number
  high: number
  front: number
  valid: boolean
}

export type PureRun = { low: number; high: number }

export type CutSuggestion = {
  start: number
  end: number
  length: number
  extension?: { low: number; high: number }
  mixes: { hue: string; length: number }[]
}

export type CutPlan = {
  group: string
  hue: string
  need: number
  front: number
  band?: StripBand
  bands: StripBand[]
  runs: PureRun[]
  suggestion?: CutSuggestion
  enough: boolean
  shortfall: number
  warnings: string[]
  message: string
}

const round1 = (value: number) => Math.round(value * 10) / 10
const mm = (value: number) => String(round1(value))

function numberSetting(value: unknown) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : NaN
}

export function stripBands(items: Item[], group: string): StripBand[] {
  return items.filter(item => item.group === group).map(item => {
    const front = numberSetting(item.values.front)
    const center = numberSetting(item.values.center)
    const width = numberSetting(item.values.width)
    const low = center - width / 2
    const high = center + width / 2
    const valid = [front, center, width].every(Number.isFinite) && front > 0 && width > 0 && low > -epsilon && high <= front + epsilon
    return {
      id: item.id,
      name: item.name,
      hue: String(item.values.hue),
      low: Math.max(0, low),
      high: Math.min(front, high),
      front,
      valid,
    }
  })
}

function subtractSpan(span: PureRun, cuts: { low: number; high: number }[]): PureRun[] {
  let pieces: PureRun[] = [span]
  for (const cut of cuts) {
    const next: PureRun[] = []
    for (const piece of pieces) {
      if (cut.high <= piece.low + epsilon || cut.low >= piece.high - epsilon) {
        next.push(piece)
        continue
      }
      if (cut.low > piece.low + epsilon) next.push({ low: piece.low, high: Math.min(piece.high, cut.low) })
      if (cut.high < piece.high - epsilon) next.push({ low: Math.max(piece.low, cut.high), high: piece.high })
    }
    pieces = next
  }
  return pieces
}

function overlapLength(a: PureRun, b: { low: number; high: number }) {
  return Math.max(0, Math.min(a.high, b.high) - Math.max(a.low, b.low))
}

export function cutPlan(items: Item[], group: string, hue: string, need: number, cuts: Cut[] = []): CutPlan {
  const bands = stripBands(items, group)
  const front = bands.find(band => band.valid)?.front ?? bands[0]?.front ?? 0
  const target = bands.find(band => band.hue === hue && band.valid)
  const warnings: string[] = []
  if (bands.some(band => !band.valid)) warnings.push('有斑带尺寸待复测，未参与剪带计算。')

  if (!target) {
    return {
      group, hue, need, front, bands, runs: [], enough: false, shortfall: need, warnings,
      message: `该纸组没有可用的「${hue}」斑带，无法给出剪带建议。`,
    }
  }

  const others = bands.filter(band => band.id !== target.id && band.valid && band.hue !== target.hue)
  const itemIds = new Set(bands.map(band => band.id))
  const cutSpans = cuts.filter(cut => cut.group === group || itemIds.has(cut.itemId)).map(cut => ({ low: cut.start, high: cut.end }))
  const base: PureRun = {
    low: Math.max(target.low, ...cutSpans.map(cut => cut.low).filter(low => low <= target.low)),
    high: target.high,
  }
  const runs = subtractSpan(base, [...others.map(band => ({ low: band.low, high: band.high })), ...cutSpans])
    .filter(run => run.high - run.low > epsilon)
    .sort((a, b) => a.low - b.low)
  if (runs.length > 1) {
    warnings.push(`纯色区被分成 ${runs.length} 段（${runs.map(run => `${mm(run.low)}–${mm(run.high)} mm`).join('、')}），断开的两段不能拼作一刀，按最长一段判断够不够。`)
  }
  if (!runs.length) {
    return {
      group, hue, need, front, band: target, bands, runs, enough: false, shortfall: need, warnings,
      message: `「${hue}」斑带整段都被异色或剪口占去，没有纯色可剪。`,
    }
  }

  const run = [...runs].sort((a, b) => (b.high - b.low) - (a.high - a.low) || a.low - b.low)[0]
  const runLength = run.high - run.low
  const enough = runLength + epsilon >= need
  const shortfall = enough ? 0 : round1(need - runLength)
  let suggestion: CutSuggestion

  if (enough) {
    const start = round1(run.low + (runLength - need) / 2)
    suggestion = { start, end: round1(start + need), length: need, mixes: [] }
  } else {
    const extensionNeed = need - runLength
    let side: 'left' | 'right' | undefined
    let coverage = 0
    const blocked = (low: number, high: number) => cutSpans.some(span => span.low < high - epsilon && span.high > low + epsilon)
    if (run.high < target.high - epsilon) {
      const high = Math.min(target.high, run.high + extensionNeed)
      const cover = high - run.high
      if (cover > coverage + epsilon && !blocked(run.high, high)) { side = 'right'; coverage = cover }
    }
    if (run.low > target.low + epsilon) {
      const low = Math.max(target.low, run.low - extensionNeed)
      const cover = run.low - low
      if (cover > coverage + epsilon && !blocked(low, run.low)) { side = 'left'; coverage = cover }
    }
    let extension: PureRun | undefined
    if (side === 'right') {
      const limit = Math.min(target.high, run.high + extensionNeed, ...cutSpans.filter(span => span.low >= run.high - epsilon).map(span => span.low))
      if (limit > run.high + epsilon) extension = { low: run.high, high: limit }
    } else if (side === 'left') {
      const limit = Math.max(target.low, run.low - extensionNeed, ...cutSpans.filter(span => span.high <= run.low + epsilon).map(span => span.high))
      if (limit < run.low + epsilon) extension = { low: limit, high: run.low }
    }
    const mixes = extension
      ? others
        .map(band => ({ hue: band.hue, length: round1(overlapLength(extension, band) + overlapLength(run, band)) }))
        .filter(entry => entry.length > epsilon)
      : []
    const start = extension ? Math.min(run.low, extension.low) : run.low
    const end = extension ? Math.max(run.high, extension.high) : run.high
    suggestion = { start: round1(start), end: round1(end), length: round1(end - start), ...(extension ? { extension: { low: round1(extension.low), high: round1(extension.high) } } : {}), mixes }
  }

  const cutText = `建议剪 ${mm(suggestion.start)}–${mm(suggestion.end)} mm（${mm(suggestion.length)} mm）`
  let message: string
  if (enough) {
    message = `${cutText}，够 ${mm(need)} mm 纯色用量，剪段全在纯色区，不会混入其他颜色。`
  } else if (suggestion.extension) {
    const mixText = suggestion.mixes.length
      ? suggestion.mixes.map(entry => `${entry.hue} ${mm(entry.length)} mm`).join('、')
      : '同色带的边缘余量'
    const reachable = round1(suggestion.length)
    message = reachable + epsilon >= need
      ? `${cutText}，实际只有 ${mm(runLength)} mm 纯色，不够 ${mm(need)} mm（差 ${mm(shortfall)} mm）；要凑到这个长度会从 ${mm(suggestion.extension.low)}–${mm(suggestion.extension.high)} mm 混入${mixText}。`
      : `这段纯色只有 ${mm(runLength)} mm，连边上的异色一起剪到斑带边缘也仅 ${mm(reachable)} mm，仍差 ${mm(need - reachable)} mm；继续取就会混入${mixText}。`
  } else {
    message = `${cutText}，实际只有 ${mm(runLength)} mm 纯色，不够 ${mm(need)} mm（差 ${mm(shortfall)} mm）；两侧没有可补的同色余量，整段纯色也凑不够。`
  }

  return {
    group, hue, need, front, band: target, bands, runs, suggestion, enough, shortfall, warnings, message,
  }
}
