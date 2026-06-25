<template>
  <div class="shell">
    <!-- header -->
    <header class="shell__header" :style="{ borderBottom: onHome ? 'none' : '1px solid var(--border-subtle)' }">
      <button v-if="showBack" class="oad-iconbtn oad-iconbtn--md" aria-label="返回" @click="$router.back()">
        <oad-icon name="chevron-left" size="24"></oad-icon>
      </button>
      <div v-else class="shell__brand">
        <img src="/logo-mark.svg" alt="" width="26" height="26" />
        <span class="shell__brandname">Oadpiz</span>
      </div>
      <div class="shell__title">{{ title }}</div>
      <button class="oad-iconbtn oad-iconbtn--md" aria-label="通知"><oad-icon name="bell" size="22"></oad-icon></button>
    </header>

    <!-- page -->
    <main class="shell__body oad-scroll">
      <router-view />
    </main>

    <!-- bottom nav -->
    <nav v-if="nav" class="shell__nav">
      <button v-for="n in navItems" :key="n.key" class="shell__navbtn" :style="{ color: nav === n.key ? 'var(--color-primary)' : 'var(--text-faint)' }" @click="go(n.to)">
        <oad-icon :name="n.icon" size="22" :stroke="nav === n.key ? 2.4 : 2"></oad-icon>
        <span :style="{ fontWeight: nav === n.key ? 700 : 500 }">{{ n.label }}</span>
      </button>
    </nav>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();
const title = computed(() => route.meta.title || '');
const nav = computed(() => route.meta.nav || null);
const showBack = computed(() => !!route.meta.back);
const onHome = computed(() => route.path === '/');
const navItems = [
  { key: 'home', label: '首頁', icon: 'home', to: '/' },
  { key: 'orders', label: '訂單', icon: 'receipt', to: '/orders' },
  { key: 'member', label: '會員', icon: 'user', to: '/me' },
];
function go(to) { if (route.path !== to) router.push(to); }
</script>

<style scoped>
.shell { display: flex; flex-direction: column; height: 100vh; }
.shell__header { flex: none; height: 52px; display: flex; align-items: center; padding: 0 6px; background: var(--surface-card); position: relative; z-index: 10; }
.shell__brand { display: flex; align-items: center; gap: 8px; padding-left: 8px; }
.shell__brandname { font-family: var(--font-display); font-weight: 800; font-size: 18px; color: var(--green-900); }
.shell__title { position: absolute; left: 0; right: 0; text-align: center; font-weight: 700; color: var(--text-strong); pointer-events: none; }
.shell__header > button:last-child { margin-left: auto; }
.shell__body { flex: 1; overflow-y: auto; position: relative; }
.shell__nav { flex: none; display: flex; border-top: 1px solid var(--border-subtle); background: var(--surface-card); }
.shell__navbtn { flex: 1; padding: 8px 0 12px; border: none; background: none; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 3px; font: inherit; }
.shell__navbtn span { font-size: 11px; }
</style>
