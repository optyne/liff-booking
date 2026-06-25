<template>
  <div v-if="o" class="dt">
    <div class="dt__top">
      <span class="mono" style="font-size: 12px; color: var(--text-muted)">{{ o.orderNo }}</span>
      <span class="oad-badge" :style="{ background: meta.bg, color: meta.fg }"><span class="oad-badge__dot" :style="{ background: meta.dot }"></span>{{ meta.label }}</span>
    </div>
    <h1 class="dt__title">{{ o.service?.name }}</h1>

    <!-- stepper -->
    <div v-if="o.status !== 'CANCELLED'" class="oad-stepper" style="margin-bottom: 18px">
      <template v-for="(st, i) in steps" :key="i">
        <div class="oad-stepper__node" :class="st.cls"><span class="oad-stepper__dot">{{ i + 1 }}</span><span class="oad-stepper__label">{{ st.label }}</span></div>
        <div v-if="i < steps.length - 1" class="oad-stepper__bar" :class="{ 'oad-stepper__bar--done': st.done }"></div>
      </template>
    </div>

    <!-- tabs -->
    <div class="oad-tabs">
      <button v-for="t in tabs" :key="t.key" class="oad-tab" :class="{ 'oad-tab--active': tab === t.key }" @click="tab = t.key">{{ t.label }}</button>
    </div>

    <div style="margin-top: 14px">
      <!-- info -->
      <div v-if="tab === 'info'" class="oad-card" style="padding: 2px 16px 16px">
        <div class="dt__row"><span class="dt__rowicon"><oad-icon name="map-pin" size="18"></oad-icon></span><div style="flex: 1"><div class="dt__rowlabel">清運地點</div><div class="dt__rowval">{{ o.site || '—' }}</div></div></div>
        <div class="dt__row"><span class="dt__rowicon"><oad-icon name="calendar-clock" size="18"></oad-icon></span><div style="flex: 1"><div class="dt__rowlabel">預約時段</div><div class="dt__rowval">{{ o.bookingDate?.slice(0, 10) }} {{ o.startTime }}–{{ o.endTime }}</div></div></div>
        <div class="dt__row"><span class="dt__rowicon"><oad-icon name="package" size="18"></oad-icon></span><div style="flex: 1"><div class="dt__rowlabel">載運量</div><div class="dt__rowval">{{ o.volume || o.service?.name }}</div></div></div>
        <div class="dt__amount">
          <div>
            <div class="dt__rowlabel">{{ o.originalAmount ? '現場確認金額' : '預估金額' }}</div>
            <div v-if="o.originalAmount" style="margin-top: 2px"><span class="oad-price oad-price--strike" style="font-size: 15px"><span class="oad-price__cur">NT$</span>{{ o.originalAmount.toLocaleString() }}</span></div>
          </div>
          <span class="oad-price" :class="o.originalAmount ? 'oad-price--accent' : 'oad-price--primary'" style="font-size: 30px"><span class="oad-price__cur">NT$</span>{{ o.amount.toLocaleString() }}</span>
        </div>
      </div>

      <!-- photos -->
      <div v-else-if="tab === 'photo'">
        <div v-if="photos.length" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px">
          <div v-for="(p, i) in photos" :key="i" class="oad-photo" style="aspect-ratio: 1/1"><img :src="p" alt="" /><div class="oad-photo__scrim"></div><div class="oad-photo__cap">現場拍攝</div></div>
        </div>
        <div v-else class="oad-empty"><span class="oad-empty__icon"><oad-icon name="camera-off" size="26"></oad-icon></span><div class="oad-empty__title">尚無完工照片</div><div class="oad-empty__desc">作業完成後,現場照片會附加於此。</div></div>
      </div>

      <!-- invoice -->
      <div v-else>
        <div v-if="o.invoice?.status === 'ISSUED'" class="oad-card" style="padding: 16px">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px">
            <div><div class="dt__rowlabel">電子發票號碼</div><div class="mono" style="font-size: 18px; color: var(--text-strong); margin-top: 2px">{{ o.invoice.invoiceNo }}</div></div>
            <span style="color: var(--color-success)"><oad-icon name="badge-check" size="26"></oad-icon></span>
          </div>
          <a class="oad-btn oad-btn--primary oad-btn--block" :href="o.invoice.fileUrl" target="_blank"><oad-icon name="download" size="18"></oad-icon>下載發票</a>
        </div>
        <div v-else class="oad-empty"><span class="oad-empty__icon"><oad-icon name="receipt" size="26"></oad-icon></span><div class="oad-empty__title">尚未開立</div><div class="oad-empty__desc">結案並標記收款後,發票將開立並寄送至您的 Email。</div></div>
      </div>
    </div>

    <!-- footer -->
    <div class="dt__foot">
      <template v-if="o.status === 'PENDING'">
        <button class="oad-btn oad-btn--ghost oad-btn--md" @click="showCancel = true">取消預約</button>
        <button class="oad-btn oad-btn--secondary oad-btn--md oad-btn--block" disabled>等待調度確認</button>
      </template>
      <button v-else-if="o.status === 'CONFIRMED'" class="oad-btn oad-btn--accent oad-btn--md oad-btn--block" @click="$router.push(`/orders/${o.id}/onsite`)">前往現場簽收</button>
      <a v-else-if="o.status === 'COMPLETED' && o.invoice?.status === 'ISSUED'" class="oad-btn oad-btn--secondary oad-btn--md oad-btn--block" :href="o.invoice.fileUrl" target="_blank"><oad-icon name="download" size="18"></oad-icon>下載發票</a>
      <button v-else-if="o.status === 'CANCELLED'" class="oad-btn oad-btn--primary oad-btn--md oad-btn--block" @click="$router.push('/booking')">重新預約</button>
    </div>

    <!-- cancel dialog -->
    <div v-if="showCancel" class="oad-overlay oad-overlay--center" @click.self="showCancel = false">
      <div class="oad-dialog">
        <h2 class="oad-dialog__title">取消這筆預約?</h2>
        <p class="oad-dialog__desc">取消後名額將回補,且無法復原。</p>
        <div class="oad-dialog__actions">
          <button class="oad-btn oad-btn--ghost oad-btn--md oad-btn--block" @click="showCancel = false">返回</button>
          <button class="oad-btn oad-btn--danger oad-btn--md oad-btn--block" @click="doCancel">確認取消</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../api';
import { statusMeta } from '../status';
import { useToast } from '../toast';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const o = ref(null);
const tab = ref('info');
const showCancel = ref(false);
const tabs = [
  { key: 'info', label: '訂單資訊' },
  { key: 'photo', label: '完工照片' },
  { key: 'invoice', label: '電子發票' },
];
const meta = computed(() => statusMeta(o.value?.status));
const photos = computed(() => (o.value?.photos || []));
const steps = computed(() => {
  const order = ['PENDING', 'CONFIRMED', 'COMPLETED'];
  const idx = order.indexOf(o.value?.status);
  const labels = ['待確認', '已確認', '已完成'];
  return labels.map((label, i) => ({
    label,
    cls: i < idx ? 'oad-stepper__node--done' : i === idx ? 'oad-stepper__node--active' : '',
    done: i < idx,
  }));
});

async function load() { o.value = (await api.get(`/liff/bookings/${route.params.id}`)).data; }
async function doCancel() {
  try {
    await api.post(`/liff/bookings/${route.params.id}/cancel`);
    toast.success('已取消預約');
    router.push('/orders');
  } catch (e) {
    toast.error(e.response?.data?.message || '取消失敗');
  } finally {
    showCancel.value = false;
  }
}
onMounted(load);
</script>

<style scoped>
.dt { padding: 14px 16px 120px; }
.dt__top { display: flex; align-items: center; justify-content: space-between; }
.dt__title { font-size: 22px; font-weight: 700; color: var(--text-strong); margin: 8px 0 16px; }
.dt__row { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--border-subtle); }
.dt__rowicon { color: var(--text-faint); flex: none; margin-top: 1px; }
.dt__rowlabel { font-size: 13px; color: var(--text-muted); }
.dt__rowval { color: var(--text-strong); margin-top: 2px; }
.dt__amount { display: flex; align-items: flex-end; justify-content: space-between; padding-top: 14px; }
.dt__foot { position: fixed; left: 50%; transform: translateX(-50%); width: 100%; max-width: var(--liff-max); bottom: 0; padding: 12px 16px; background: var(--surface-card); box-shadow: var(--shadow-up); display: flex; gap: 10px; }
</style>
