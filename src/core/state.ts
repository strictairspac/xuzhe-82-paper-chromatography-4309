import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, storageKey, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import type { Cut, CutReceipt, CutRequest, Item, Parameters, Role, Snapshot, State } from './types'

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], cuts: [], role: 'operator' }
  const observers = new Set<() => void>()

  function latest() {
    const stored = readState()
    if (stored) current = stored
    return current
  }

  async function exclusive<T>(work: () => T): Promise<T> {
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return navigator.locks.request(storageKey(), () => work())
    }
    return work()
  }

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', event => {
      if (event.key !== null && event.key !== storageKey()) return
      const stored = readState()
      if (stored) {
        current = stored
        for (const refresh of observers) refresh()
      }
    })
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          result: evaluate(items, parameters),
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      if (!current.runs.some(run => run.id === runId)) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
    cut(request: CutRequest): Promise<CutReceipt> {
      return exclusive(() => {
        const state = latest()
        if (state.role !== 'operator') return { message: '当前身份仅可查看剪口台账。', accepted: false, duplicate: false, overlap: false }
        const previous = state.cuts.find(cut => cut.requestId === request.requestId)
        if (previous) {
          return { message: `这张登记单已收过，同一剪口只扣一次纸：${previous.start}–${previous.end} mm。`, accepted: false, duplicate: true, overlap: false }
        }
        if (![request.start, request.end].every(Number.isFinite) || request.start < 0 || request.end <= request.start) {
          return { message: '实剪起止要按原条刻度填写，且终点必须大于起点。', accepted: false, duplicate: false, overlap: false }
        }
        const group = state.items.find(item => item.id === request.itemId)?.group
        if (!group) return { message: '找不到这张纸条，请重新选择。', accepted: false, duplicate: false, overlap: false }
        const front = Number(state.items.find(item => item.id === request.itemId)?.values.front)
        if (!Number.isFinite(front) || request.end > front) {
          return { message: `终点不能超过原条水前沿 ${Number.isFinite(front) ? front : '—'} mm，请按原条刻度复核。`, accepted: false, duplicate: false, overlap: false }
        }
        const clash = state.cuts.find(cut => cut.group === group && cut.start < request.end && request.start < cut.end)
        if (clash) {
          return { message: `与已登记的 ${clash.start}–${clash.end} mm 剪段交叠，两窗同时提交只收先到的一份，本次不扣纸。`, accepted: false, duplicate: false, overlap: true }
        }
        const cut: Cut = { id: crypto.randomUUID(), requestId: request.requestId, itemId: request.itemId, group, start: request.start, end: request.end, at: new Date().toISOString() }
        const error = commit({ ...state, cuts: [cut, ...state.cuts] })
        return error
          ? { message: error, accepted: false, duplicate: false, overlap: false }
          : { message: `已登记 ${request.start}–${request.end} mm，按原条刻度扣纸 ${Math.round((request.end - request.start) * 10) / 10} mm。`, accepted: true, duplicate: false, overlap: false }
      })
    },
  }
}

export const workspace = createWorkspace()
