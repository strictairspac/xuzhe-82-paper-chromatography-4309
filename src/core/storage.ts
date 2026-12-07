import { meta } from './workspace'
import { seedRecords } from '../domain/records'
import type { Item, State } from './types'

const key = meta.slug + ':workspace:v1'

export function storageKey() {
  return key
}

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    if (!['operator', 'reviewer', 'reader'].includes(data.role)) return
    if (Array.isArray(data.cuts)) return data
    const known = new Set(data.items.map((item: Item) => item.id))
    const missing = seedRecords.filter(item => !known.has(item.id)).map(item => structuredClone(item))
    return { ...data, items: data.items.concat(missing), cuts: [] }
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
