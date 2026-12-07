import type { Finding, Item, Parameters, PlotLayout, Result, Tone } from '../core/types'

const epsilon = 1e-9
type Band = {item: Item; center: number; low: number; high: number; isSample: boolean}
const rf = (value: number) => value.toFixed(3)

function within(value: string | number | undefined, fallback: number, max: number) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.max(0, Math.min(max, parsed)) : fallback
}

function diagram(groups: Map<string, Band[]>, tones: Map<string, Tone>): PlotLayout {
  const laneWidth = 94
  const width = groups.size * laneWidth + 20
  const height = 180
  const top = 16
  const bottom = 164
  return {
    width,
    height,
    paths: [top, bottom].map(y => ({points: [[10, y], [width - 10, y]], tone: 'neutral'})),
    blocks: [...groups.values()].flatMap((lane, index) => lane.map(band => ({
      x: index * laneWidth + 21, y: bottom - band.high * (bottom - top), width: laneWidth - 22,
      height: (band.high - band.low) * (bottom - top), label: String(band.item.values.hue),
      tone: tones.get(band.item.id) ?? 'neutral',
    }))),
  }
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const tolerance = within(parameters.matchTolerance, 0.06, 0.5)
  const overlapThreshold = within(parameters.overlapThreshold, 20, 100) / 100
  const rejected: Finding[] = []
  const bands: Band[] = []
  const groups = new Map<string, Band[]>()
  for (const item of items) {
    const front = Number(item.values.front)
    const center = Number(item.values.center)
    const width = Number(item.values.width)
    const low = center - width / 2
    const high = center + width / 2
    if (![front, center, width].every(Number.isFinite) || front <= 0 || width <= 0 || low < -epsilon || high > front + epsilon) {
      rejected.push({id: item.id, title: item.name, value: '待复测', detail: '水前沿必须大于零，正宽斑带必须落在起点与前沿之间。', tone: 'warn'})
      continue
    }
    const isSample = item.values.kind === '比较样'
    const band = {item, center: center / front, low: Math.max(0, low / front), high: Math.min(1, high / front), isSample}
    const lane = groups.get(item.group) ?? []
    lane.push(band)
    groups.set(item.group, lane)
    bands.push(band)
  }

  let overlaps = 0
  const overlapById = new Map<string, string[]>()
  for (const lane of groups.values()) {
    const samples = lane.filter(band => band.isSample)
    for (const [index, first] of samples.entries()) {
      for (const second of samples.slice(index + 1)) {
        const common = Math.min(first.high, second.high) - Math.max(first.low, second.low)
        if (common <= epsilon) continue
        const overlap = common / Math.min(first.high - first.low, second.high - second.low)
        if (overlap + epsilon < overlapThreshold) continue
        overlaps += 1
        const percent = Math.round(overlap * 100)
        for (const [a, b] of [[first, second], [second, first]]) {
          const notes = overlapById.get(a.item.id) ?? []
          notes.push(`与${b.item.name}重叠 ${percent}%`)
          overlapById.set(a.item.id, notes)
        }
      }
    }
  }

  const references = bands.filter(band => !band.isSample)
  const tones = new Map<string, Tone>()
  const limits = new Map<string, number>()
  let single = 0
  let ambiguous = 0
  let unmatched = 0
  const findings: Finding[] = bands.map(band => {
    const {item} = band
    const bandText = `Rf ${rf(band.center)} · 斑带区间 ${rf(band.low)}–${rf(band.high)}。`
    if (!band.isSample) return {id: item.id, title: item.name, detail: bandText, value: '参考档', tone: 'neutral'}
    const candidates = references.filter(ref => ref.item.values.hue === item.values.hue).map(ref => ({
      ref, difference: Math.abs(ref.center - band.center),
    })).sort((a, b) => a.difference - b.difference || a.ref.item.id.localeCompare(b.ref.item.id))
    const hits = candidates.filter(candidate => candidate.difference <= tolerance + epsilon)
    if (candidates.length) limits.set(item.id, candidates[0].ref.center)
    if (hits.length > 1) ambiguous += 1
    else if (hits.length) single += 1
    else unmatched += 1

    const matchText = hits.length
      ? '候选 ' + hits.map(({ref, difference}) => `${ref.item.name}（差 ${rf(difference)}）`).join('、') + '。'
      : candidates.length ? `最近的同色参考档相差 ${rf(candidates[0].difference)}。` : '无同色参考档。'
    const collision = overlapById.get(item.id)?.join('、')
    const tone = hits.length !== 1 || collision ? 'warn' : 'good'
    tones.set(item.id, tone)
    return {id: item.id, title: item.name, detail: bandText + matchText + (collision ? collision + '。' : ''),
      value: hits.length === 1 ? '单档可比' : hits.length ? '多档候选' : '未对上参考', tone}
  })
  const samples = single + ambiguous + unmatched
  return {
    headline: samples ? `${single} 枚单档可比，${unmatched} 枚未对上参考${ambiguous ? `，${ambiguous} 枚多档候选` : ''}` : '请先登记有效的比较样斑点',
    summary: `已复核 ${samples} 枚比较样和 ${references.length} 枚色样参考带。斑带按各自前沿缩放到同一纵轴，暖色表示待复核。`,
    metrics: [
      {label: '同泳道重叠', value: `${overlaps} 对`, detail: `占较窄斑带至少 ${parameters.overlapThreshold ?? 20}%`},
      {label: '参考档容差', value: rf(tolerance), detail: '同一可见色系的中心 Rf 差'},
      {label: '尺寸待复测', value: `${rejected.length} 枚`, detail: '不计入参考比对和交叠判断'},
    ],
    findings: [...findings, ...rejected],
    plot: {title: '归一纸条斑带及同色参考', unit: 'Rf', variant: 'range',
      marks: bands.map(band => ({label: band.item.name, value: Number(rf(band.center)), limit: limits.get(band.item.id)})),
      ...(bands.length ? {layout: diagram(groups, tones)} : {})},
  }
}
