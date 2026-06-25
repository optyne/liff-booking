<template>
  <div v-if="o" class="os">
    <div style="display: flex; align-items: center; gap: 8px; color: var(--color-accent-hover); font-weight: 700; margin-bottom: 4px"><oad-icon name="map-pin" size="18"></oad-icon>現場作業</div>
    <p style="font-size: 14px; color: var(--text-muted); margin: 0 0 16px">工作人員已到場評估,請確認金額後簽收。</p>

    <div class="oad-card oad-card--inverse" style="padding: 18px; margin-bottom: 16px">
      <div style="font-size: 13px; color: var(--text-on-dark-muted)">現場確認金額(依實際載運量)</div>
      <div style="display: flex; align-items: flex-end; gap: 12px; margin-top: 6px">
        <span class="oad-price" style="font-size: 40px; color: var(--amber-400)"><span class="oad-price__cur">NT$</span>{{ o.amount.toLocaleString() }}</span>
        <span v-if="o.originalAmount && o.originalAmount !== o.amount" style="padding-bottom: 8px"><span class="oad-price oad-price--strike" style="font-size: 16px; color: var(--text-on-dark-muted)"><span class="oad-price__cur">NT$</span>{{ o.originalAmount.toLocaleString() }}</span></span>
      </div>
      <div style="display: flex; align-items: center; gap: 6px; margin-top: 10px; font-size: 13px; color: var(--text-on-dark)"><oad-icon name="info" size="15"></oad-icon>{{ o.volume || o.service?.name }}</div>
    </div>

    <div v-if="photos.length" style="margin-bottom: 18px">
      <div class="eyebrow" style="margin-bottom: 8px">完工照片</div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px">
        <div v-for="(p, i) in photos" :key="i" class="oad-photo" style="aspect-ratio: 1/1"><img :src="p" alt="" /><div class="oad-photo__scrim"></div><div class="oad-photo__cap">現場拍攝</div></div>
      </div>
    </div>

    <div class="eyebrow" style="margin-bottom: 8px">客戶簽收</div>
    <div style="position: relative">
      <canvas ref="canvas" class="os__pad"
        @pointerdown="start" @pointermove="move" @pointerup="end" @pointerleave="end"></canvas>
      <button class="os__clear" @click="clear">清除重簽</button>
      <span v-if="empty" class="os__hint">請於框內簽名</span>
    </div>

    <div class="os__foot">
      <button class="oad-btn oad-btn--lg oad-btn--block" :style="{ background: empty ? 'var(--slate-400)' : 'var(--color-primary)', color: '#fff' }" :disabled="empty || loading" @click="confirm">{{ empty ? '請先簽名' : '確認簽收並完成' }}</button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../api';
import { useToast } from '../toast';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const o = ref(null);
const canvas = ref(null);
const empty = ref(true);
const loading = ref(false);
let ctx = null, drawing = false;

const photos = computed(() => o.value?.photos || []);

function setup() {
  const c = canvas.value;
  if (!c) return;
  const ratio = window.devicePixelRatio || 1;
  c.width = c.offsetWidth * ratio;
  c.height = c.offsetHeight * ratio;
  ctx = c.getContext('2d');
  ctx.scale(ratio, ratio);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#161A18';
}
function pos(e) {
  const r = canvas.value.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function start(e) { drawing = true; empty.value = false; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); canvas.value.setPointerCapture(e.pointerId); }
function move(e) { if (!drawing) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); }
function end() { drawing = false; }
function clear() { ctx.clearRect(0, 0, canvas.value.width, canvas.value.height); empty.value = true; }

async function confirm() {
  if (empty.value) return;
  loading.value = true;
  try {
    const signatureUrl = canvas.value.toDataURL('image/png');
    await api.post(`/liff/bookings/${route.params.id}/sign`, { signatureUrl });
    toast.success('已完成簽收,感謝您的使用');
    router.push(`/orders/${route.params.id}`);
  } catch (e) {
    toast.error(e.response?.data?.message || '簽收失敗');
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  o.value = (await api.get(`/liff/bookings/${route.params.id}`)).data;
  await nextTick();
  setup();
});
</script>

<style scoped>
.os { padding: 14px 16px 120px; }
.os__pad { width: 100%; height: 150px; background: var(--surface-card); border-radius: var(--radius-md); border: 1px dashed var(--border-strong); box-shadow: var(--shadow-inset); touch-action: none; display: block; }
.os__clear { position: absolute; top: 8px; right: 8px; border: none; background: var(--surface-sunken); border-radius: 8px; padding: 5px 10px; font-size: 12px; color: var(--text-muted); cursor: pointer; font: inherit; }
.os__hint { position: absolute; left: 14px; bottom: 12px; font-size: 12px; color: var(--text-faint); pointer-events: none; }
.os__foot { position: fixed; left: 50%; transform: translateX(-50%); width: 100%; max-width: var(--liff-max); bottom: 0; padding: 12px 16px; background: var(--surface-card); box-shadow: var(--shadow-up); }
</style>
