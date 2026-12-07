<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { numberLabel, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { cutPlan } from '../domain/cutting'
import { cutDiagram } from '../domain/chart'
import type { Plot } from '../core/types'
import PlotPanel from './PlotPanel.vue'
import FieldInput from './FieldInput.vue'
import type { Field } from '../core/types'

const app = useWorkspace()
const groups = computed(() => [...new Set(app.state.items.map(item => item.group))])
const group = ref(groups.value.includes('黄纸') ? '黄纸' : groups.value[0] ?? '')
const hue = ref('金黄')
const hues = computed(() => [...new Set(cutPlan(app.state.items, group.value, '', 0).bands.map(band => band.hue))])
const need = ref(10)
const start = ref<number | string>('')
const end = ref<number | string>('')
const receipt = ref('')
const pending = ref('')
const lastAccepted = ref(false)

const plan = computed(() => {
  const wanted = Number(need.value)
  return cutPlan(app.state.items, group.value, hue.value, Number.isFinite(wanted) && wanted > 0 ? wanted : 10, app.state.cuts)
})
const plot = computed<Plot>(() => ({
  title: `斑带图 · ${group.value || '未选纸条'}（原条刻度）`,
  unit: 'mm',
  variant: 'range',
  marks: [],
  layout: cutDiagram(plan.value, groupCuts.value),
}))
const needField: Field = { key: 'need', label: '显色所需纯色长度', type: 'number', unit: 'mm', min: 1, max: 100, step: 0.1 }
const startField: Field = { key: 'start', label: '实剪起点（原条刻度）', type: 'number', unit: 'mm', min: 0, step: 0.1 }
const endField: Field = { key: 'end', label: '实剪终点（原条刻度）', type: 'number', unit: 'mm', min: 0, step: 0.1 }
const groupCuts = computed(() => app.state.cuts.filter(cut => plan.value.bands.some(band => band.id === cut.itemId)))
const remaining = computed(() => plan.value.runs.reduce((sum, run) => sum + (run.high - run.low), 0))

function syncFromSuggestion() {
  const suggestion = plan.value.suggestion
  start.value = suggestion ? suggestion.start : ''
  end.value = suggestion ? suggestion.end : ''
  pending.value = ''
}
watch([group, hue, need], () => { syncFromSuggestion() }, { flush: 'sync' })
watch([start, end], () => { pending.value = '' })

async function submit() {
  const item = plan.value.bands.find(band => band.hue === hue.value)
  if (!item) { receipt.value = '该纸组没有这张色带，无法登记。'; return }
  if (!pending.value) pending.value = crypto.randomUUID()
  const result = await workspace.cut({ requestId: pending.value, itemId: item.id, start: Number(start.value), end: Number(end.value) })
  if (result.accepted) {
    pending.value = ''
    syncFromSuggestion()
  }
  receipt.value = result.message
  lastAccepted.value = result.accepted
}

syncFromSuggestion()
</script>

<template>
  <section class="panel cut-panel">
    <h2>黄带剪取与实剪登记</h2>
    <div class="cut-controls">
      <label class="field"><span>纸条</span><select v-model="group">
        <option v-for="name in groups" :key="name">{{ name }}</option></select></label>
      <label class="field"><span>目标色带</span><select v-model="hue">
        <option v-for="name in hues" :key="name">{{ name }}</option></select></label>
      <FieldInput :field="needField" :value="need" @change="need = Number($event)" />
    </div>
    <p class="cut-badge">黄带约占 30–42 mm，红带约占 38–50 mm；虚框是建议剪段，斑带下缘的绿条是纯色区、橙条是混色补足段，灰色竖线是已登记剪口。斑带读数改过之后，剪口仍留在这张图上。</p>

    <PlotPanel :plot="plot" />

    <div class="cut-verdict" :data-enough="plan.enough">
      <h3>{{ plan.enough ? '够量，可剪纯色段' : plan.band ? '不够量，需补色或另取' : '无法判读' }}</h3>
      <p>{{ plan.message }}</p>
      <p v-if="plan.band" class="cut-badge">纯色可用 {{ numberLabel(remaining) }} mm · 目标 {{ numberLabel(Number(need)) }} mm · 斑带 {{ plan.band.low }}–{{ plan.band.high }} mm</p>
    </div>
    <ul v-if="plan.warnings.length" class="cut-warnings">
      <li v-for="warning in plan.warnings" :key="warning">{{ warning }}</li>
    </ul>
    <p v-if="plan.suggestion?.mixes.length" class="cut-badge">会混进的颜色：{{ plan.suggestion.mixes.map(mix => mix.hue + ' ' + numberLabel(mix.length) + ' mm').join('、') }} —— 混色段靠近边缘，剪前对照斑带图确认。</p>

    <div class="form-grid compact">
      <FieldInput :field="startField" :value="start" @change="start = $event" />
      <FieldInput :field="endField" :value="end" @change="end = $event" />
    </div>
    <div class="actions action-row">
      <AppButton primary type="button" :disabled="app.state.role !== 'operator'" @click="submit">按原条刻度登记实剪</AppButton>
      <AppButton type="button" @click="syncFromSuggestion">回到建议值</AppButton>
      <small>{{ app.state.role !== 'operator' ? '剪带登记限录入员。' : '同一张登记单被两窗同时提交也只收先到的一份，剪口不重复扣纸。' }}</small>
    </div>
    <p v-if="receipt" class="feedback" role="status" :data-accepted="lastAccepted">{{ receipt }}</p>
    <p class="cut-badge">登记只记录实剪与原条刻度，不会自动改斑带读数；改读数请到「水前沿与斑带」页，原有剪口仍按本台账留存。</p>

    <h3>实剪台账 · {{ group }}</h3>
    <div v-if="!groupCuts.length" class="empty">这张纸条还没有登记剪口。</div>
    <div v-else class="cut-ledger">
      <div v-for="cut in groupCuts" :key="cut.id" class="cut-row">
        <div><strong>{{ cut.start }}–{{ cut.end }} mm</strong> · 扣纸 {{ numberLabel(cut.end - cut.start) }} mm<small>{{ rowTime(cut.at) }} · 原条刻度登记</small></div>
        <span class="cut-badge">留存剪口</span>
      </div>
    </div>
  </section>
</template>
