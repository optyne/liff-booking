<template>
  <div>
    <!-- hero -->
    <div class="home__hero">
      <div class="home__heroRow">
        <span class="oad-avatar" :class="{ 'oad-avatar--company': isCompany }" style="width: 46px; height: 46px; font-size: 18px">{{ initial }}</span>
        <div style="flex: 1">
          <div style="font-size: 13px; color: var(--text-on-dark-muted)">您好,</div>
          <div style="font-size: 18px; font-weight: 700">{{ name }}</div>
        </div>
        <span class="oad-badge" style="background: rgba(255,255,255,0.14); color: #fff"><span class="oad-badge__dot" style="background: var(--amber-400)"></span>{{ typeLabel }}</span>
      </div>
      <div class="home__stats">
        <div class="home__stat"><div class="home__statnum">{{ activeCount }}</div><div class="home__statlabel">進行中訂單</div></div>
        <div class="home__stat"><div class="home__statnum">{{ doneCount }}</div><div class="home__statlabel">累計清運</div></div>
      </div>
    </div>

    <!-- 立即預約 -->
    <div style="padding: 16px 16px 0">
      <button class="oad-card oad-card--raised home__cta" @click="$router.push('/booking')">
        <span class="home__ctaicon"><oad-icon name="calendar-plus" size="24"></oad-icon></span>
        <div style="flex: 1"><div style="font-weight: 800; font-size: 18px">立即預約</div><div style="font-size: 13px; opacity: 0.8">選擇規格、清運地與時段</div></div>
        <oad-icon name="arrow-right" size="22"></oad-icon>
      </button>
    </div>

    <!-- 功能入口 -->
    <div style="padding: 16px 16px 0">
      <div class="oad-card" style="overflow: hidden; padding: 0">
        <button class="oad-listitem" @click="$router.push('/orders')">
          <span class="oad-listitem__icon"><oad-icon name="receipt" size="20"></oad-icon></span>
          <span class="oad-listitem__body"><span class="oad-listitem__title">訂單查詢</span><span class="oad-listitem__sub">預約狀態、發票下載</span></span>
          <span class="oad-listitem__trail">
            <span v-if="activeCount" class="oad-badge" style="background: var(--status-pending-bg); color: var(--status-pending-fg)"><span class="oad-badge__dot" style="background: var(--status-pending-dot)"></span>{{ activeCount }}</span>
            <oad-icon name="chevron-right" size="18"></oad-icon>
          </span>
        </button>
        <div style="height: 1px; background: var(--border-subtle)"></div>
        <button class="oad-listitem" @click="$router.push('/me')">
          <span class="oad-listitem__icon"><oad-icon name="user" size="20"></oad-icon></span>
          <span class="oad-listitem__body"><span class="oad-listitem__title">會員中心</span><span class="oad-listitem__sub">基本資料與聯絡方式</span></span>
          <span class="oad-listitem__trail"><oad-icon name="chevron-right" size="18"></oad-icon></span>
        </button>
      </div>
    </div>

    <!-- 公告 -->
    <div style="padding: 20px 16px 24px">
      <div class="eyebrow" style="margin-bottom: 8px">最新公告</div>
      <div v-for="a in announcements" :key="a.id" class="oad-card" style="padding: 14px; display: flex; gap: 12px; margin-bottom: 10px">
        <span style="color: var(--color-accent-hover); flex: none; margin-top: 2px"><oad-icon name="megaphone" size="20"></oad-icon></span>
        <div><div style="font-weight: 600; color: var(--text-strong)">{{ a.title }}</div><p style="font-size: 13px; color: var(--text-muted); margin: 4px 0 0; line-height: 1.5">{{ a.content }}</p></div>
      </div>
      <div v-if="!announcements.length" class="oad-empty"><span class="oad-empty__icon"><oad-icon name="megaphone" size="26"></oad-icon></span><div class="oad-empty__desc">目前沒有公告</div></div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api, { TENANT_SLUG } from '../api';
import { useSession } from '../store';

const session = useSession();
const announcements = ref([]);
const orders = ref([]);

const member = computed(() => session.member || {});
const isCompany = computed(() => member.value.memberType === 'COMPANY');
const name = computed(() => member.value.companyName || member.value.nickname || member.value.displayName || '會員');
const typeLabel = computed(() => (isCompany.value ? '公司行號' : '個人'));
const initial = computed(() => (name.value || '?').slice(0, 1));
const activeCount = computed(() => orders.value.filter((o) => ['PENDING', 'CONFIRMED'].includes(o.status)).length);
const doneCount = computed(() => orders.value.filter((o) => o.status === 'COMPLETED').length);

onMounted(async () => {
  announcements.value = (await api.get(`/liff/announcements/${TENANT_SLUG}`)).data;
  orders.value = (await api.get('/liff/bookings')).data;
});
</script>

<style scoped>
.home__hero { background: var(--green-900); color: #fff; padding: 20px 16px 26px; border-radius: 0 0 var(--radius-2xl) var(--radius-2xl); }
.home__heroRow { display: flex; align-items: center; gap: 12px; }
.home__stats { display: flex; gap: 10px; margin-top: 18px; }
.home__stat { flex: 1; background: rgba(255,255,255,0.08); border-radius: 14px; padding: 12px 14px; }
.home__statnum { font-family: var(--font-display); font-weight: 800; font-size: 26px; }
.home__statlabel { font-size: 12px; color: var(--text-on-dark-muted); }
.home__cta { padding: 18px; display: flex; align-items: center; gap: 14px; background: var(--color-accent); color: var(--slate-900); width: 100%; border: none; cursor: pointer; font: inherit; text-align: left; }
.home__ctaicon { width: 46px; height: 46px; border-radius: 12px; background: rgba(0,0,0,0.12); display: inline-flex; align-items: center; justify-content: center; }
</style>
