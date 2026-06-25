<template>
  <div class="bk">
    <!-- stepper -->
    <div class="oad-stepper">
      <template v-for="(st, i) in steps" :key="i">
        <div class="oad-stepper__node" :class="st.cls"><span class="oad-stepper__dot">{{ i + 1 }}</span><span class="oad-stepper__label">{{ st.label }}</span></div>
        <div v-if="i < steps.length - 1" class="oad-stepper__bar" :class="{ 'oad-stepper__bar--done': st.cls === 'oad-stepper__node--done' }"></div>
      </template>
    </div>

    <!-- service -->
    <section>
      <div class="eyebrow" style="margin-bottom: 10px">選擇服務項目</div>
      <div class="bk__list">
        <button v-for="s in services" :key="s.id" class="bk__svc" :style="svcStyle(s)" @click="serviceId = s.id">
          <span class="bk__svcicon" :style="svcIcon(s)"><oad-icon :name="iconFor(s)" size="22"></oad-icon></span>
          <span style="flex: 1"><span class="bk__svctitle">{{ s.name }}</span><span class="bk__svcnote">{{ s.description }}</span></span>
          <span class="oad-price oad-price--primary" style="font-size: 17px"><span class="oad-price__cur">NT$</span>{{ s.price.toLocaleString() }}</span>
        </button>
      </div>
    </section>

    <!-- date -->
    <section>
      <div class="eyebrow" style="margin-bottom: 10px">選擇日期</div>
      <div class="bk__dates">
        <button v-for="d in dates" :key="d.iso" class="bk__date" :style="dateStyle(d)" @click="pickDate(d)">
          <div style="font-size: 12px; color: var(--text-muted)">{{ d.w }}</div>
          <div style="font-family: var(--font-display); font-weight: 700" :style="{ color: date === d.iso ? 'var(--color-primary)' : 'var(--text-strong)' }">{{ d.d }}</div>
        </button>
      </div>
    </section>

    <!-- slots -->
    <section v-if="date">
      <div class="eyebrow" style="margin-bottom: 10px">選擇時段</div>
      <div class="bk__list">
        <button v-for="t in slots" :key="t.startTime" class="bk__slot" :disabled="t.full" :style="slotStyle(t)" @click="startTime = t.startTime">
          <span style="font-weight: 600; color: var(--text-strong)">{{ t.startTime }}–{{ t.endTime }}</span>
          <span style="font-size: 13px" :style="{ color: t.full ? 'var(--text-faint)' : 'var(--color-primary)' }">{{ t.full ? '已額滿' : `剩 ${t.remaining} 名額` }}</span>
        </button>
        <div v-if="!slots.length" class="oad-empty"><span class="oad-empty__icon"><oad-icon name="calendar-x" size="26"></oad-icon></span><div class="oad-empty__desc">當日無可預約時段</div></div>
      </div>
    </section>

    <!-- site / note -->
    <section>
      <div class="oad-field">
        <label class="oad-label">清運地點與備註</label>
        <textarea class="oad-textarea" rows="3" v-model="note" placeholder="例:台中市西屯區工業二路 88 號,貨梯在後門"></textarea>
        <div class="oad-hint">巷弄資訊、特殊需求,協助調度安排</div>
      </div>
    </section>

    <!-- sticky footer -->
    <div class="bk__foot">
      <div><div style="font-size: 12px; color: var(--text-muted)">預估金額</div><span class="oad-price oad-price--primary" style="font-size: 24px"><span class="oad-price__cur">NT$</span>{{ estimate.toLocaleString() }}</span></div>
      <button class="oad-btn oad-btn--primary oad-btn--lg" style="flex: 1" :disabled="loading" @click="submit">送出預約</button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api from '../api';
import { useToast } from '../toast';

const router = useRouter();
const toast = useToast();
const services = ref([]);
const serviceId = ref('');
const date = ref('');
const slots = ref([]);
const startTime = ref('');
const note = ref('');
const loading = ref(false);

const WD = ['日', '一', '二', '三', '四', '五', '六'];
const dates = computed(() => {
  const base = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i + 1);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    return { iso, w: `週${WD[dt.getDay()]}`, d: dt.getDate() };
  });
});
const estimate = computed(() => services.value.find((s) => s.id === serviceId.value)?.price || 0);
const steps = computed(() => {
  const done = [!!serviceId.value, !!date.value, !!startTime.value, true];
  const labels = ['服務', '日期', '時段', '送出'];
  let activeIdx = done.findIndex((d) => !d);
  if (activeIdx === -1) activeIdx = 3;
  return labels.map((label, i) => ({
    label,
    cls: i < activeIdx ? 'oad-stepper__node--done' : i === activeIdx ? 'oad-stepper__node--active' : '',
  }));
});

function iconFor(s) { return s.name.includes('怪手') ? 'truck' : s.name.includes('大') ? 'container' : 'trash-2'; }
function svcStyle(s) {
  const on = serviceId.value === s.id;
  return { border: on ? '2px solid var(--color-primary)' : '1px solid var(--border-subtle)', boxShadow: on ? 'var(--shadow-sm)' : 'none' };
}
function svcIcon(s) {
  const on = serviceId.value === s.id;
  return { background: on ? 'var(--green-50)' : 'var(--surface-sunken)', color: on ? 'var(--color-primary)' : 'var(--text-muted)' };
}
function dateStyle(d) {
  const on = date.value === d.iso;
  return { border: on ? '2px solid var(--color-primary)' : '1px solid var(--border-subtle)', background: on ? 'var(--green-50)' : 'var(--surface-card)' };
}
function slotStyle(t) {
  const on = startTime.value === t.startTime;
  return {
    border: on ? '2px solid var(--color-primary)' : '1px solid var(--border-subtle)',
    background: on ? 'var(--green-50)' : 'var(--surface-card)',
    opacity: t.full ? 0.5 : 1,
    cursor: t.full ? 'not-allowed' : 'pointer',
  };
}

async function pickDate(d) {
  date.value = d.iso;
  startTime.value = '';
  slots.value = (await api.get('/liff/schedule/availability', { params: { date: d.iso } })).data;
}

async function submit() {
  if (!serviceId.value) return toast.warning('請選擇服務項目');
  if (!date.value || !startTime.value) return toast.warning('請選擇日期與時段');
  loading.value = true;
  try {
    await api.post('/liff/bookings', { serviceId: serviceId.value, date: date.value, startTime: startTime.value, note: note.value, site: note.value });
    toast.success('預約成功,待調度確認');
    router.push('/orders');
  } catch (e) {
    toast.error(e.response?.data?.message || '預約失敗');
  } finally {
    loading.value = false;
  }
}

onMounted(async () => { services.value = (await api.get('/liff/services')).data; });
</script>

<style scoped>
.bk { padding: 14px 16px 120px; }
.bk section { margin-top: 22px; }
.bk__list { display: flex; flex-direction: column; gap: 10px; }
.bk__svc { display: flex; align-items: center; gap: 14px; padding: 14px; text-align: left; cursor: pointer; font: inherit; border-radius: var(--radius-lg); background: var(--surface-card); }
.bk__svcicon { width: 44px; height: 44px; border-radius: 12px; flex: none; display: inline-flex; align-items: center; justify-content: center; }
.bk__svctitle { display: block; font-weight: 700; color: var(--text-strong); }
.bk__svcnote { display: block; font-size: 13px; color: var(--text-muted); margin-top: 2px; }
.bk__dates { display: flex; gap: 8px; }
.bk__date { flex: 1; padding: 10px 0; border-radius: 12px; cursor: pointer; font: inherit; }
.bk__slot { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-radius: 12px; font: inherit; }
.bk__foot { position: fixed; left: 50%; transform: translateX(-50%); width: 100%; max-width: var(--liff-max); bottom: 0; padding: 12px 16px; background: var(--surface-card); box-shadow: var(--shadow-up); display: flex; align-items: center; gap: 14px; }
</style>
