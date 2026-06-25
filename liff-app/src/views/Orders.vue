<template>
  <div class="ord">
    <div class="oad-segmented" style="display: flex; width: 100%">
      <button v-for="f in filters" :key="f.key" class="oad-segmented__btn" :class="{ 'oad-segmented__btn--active': tab === f.key }" style="flex: 1" @click="tab = f.key">{{ f.label }}</button>
    </div>

    <div class="ord__list">
      <button v-for="o in filtered" :key="o.id" class="oad-card oad-card--interactive ord__card" @click="$router.push(`/orders/${o.id}`)">
        <div class="ord__top">
          <span class="mono" style="font-size: 12px; color: var(--text-muted)">{{ o.orderNo }}</span>
          <span class="oad-badge" :style="{ background: meta(o.status).bg, color: meta(o.status).fg }"><span class="oad-badge__dot" :style="{ background: meta(o.status).dot }"></span>{{ meta(o.status).label }}</span>
        </div>
        <div style="font-weight: 700; color: var(--text-strong)">{{ o.service?.name }}</div>
        <div class="ord__bot">
          <span style="font-size: 13px; color: var(--text-muted); display: flex; align-items: center; gap: 6px"><oad-icon name="calendar-clock" size="14"></oad-icon>{{ o.bookingDate?.slice(0, 10) }} {{ o.startTime }}</span>
          <span class="oad-price oad-price--primary" style="font-size: 16px"><span class="oad-price__cur">NT$</span>{{ o.amount.toLocaleString() }}</span>
        </div>
      </button>

      <div v-if="!filtered.length" class="oad-empty">
        <span class="oad-empty__icon"><oad-icon name="inbox" size="28"></oad-icon></span>
        <div class="oad-empty__title">目前沒有訂單</div>
        <div class="oad-empty__desc">完成第一筆預約後,紀錄會顯示在這裡。</div>
        <button class="oad-btn oad-btn--primary" style="margin-top: 8px" @click="$router.push('/booking')">立即預約</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../api';
import { statusMeta } from '../status';

const tab = ref('all');
const orders = ref([]);
const filters = [
  { key: 'all', label: '全部' },
  { key: 'active', label: '進行中' },
  { key: 'COMPLETED', label: '已完成' },
  { key: 'CANCELLED', label: '已取消' },
];
const meta = statusMeta;
const filtered = computed(() => {
  if (tab.value === 'all') return orders.value;
  if (tab.value === 'active') return orders.value.filter((o) => ['PENDING', 'CONFIRMED'].includes(o.status));
  return orders.value.filter((o) => o.status === tab.value);
});

onMounted(async () => { orders.value = (await api.get('/liff/bookings')).data; });
</script>

<style scoped>
.ord { padding: 14px 16px 24px; }
.ord__list { display: flex; flex-direction: column; gap: 12px; margin-top: 16px; }
.ord__card { padding: 14px; display: flex; flex-direction: column; gap: 10px; text-align: left; width: 100%; cursor: pointer; font: inherit; }
.ord__top, .ord__bot { display: flex; align-items: center; justify-content: space-between; }
</style>
