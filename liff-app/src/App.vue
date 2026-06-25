<template>
  <div class="oad-app">
    <router-view />
    <ToastHost />
  </div>
</template>

<script setup>
import ToastHost from './components/ToastHost.vue';
</script>

<style>
html, body, #app { height: 100%; }
body { background: var(--surface-sunken); }
/* 行動版滿版;桌機預覽時置中限寬,模擬 LINE LIFF */
.oad-app {
  max-width: var(--liff-max);
  margin: 0 auto;
  min-height: 100vh;
  background: var(--surface-page);
  position: relative;
  box-shadow: 0 0 0 1px var(--border-subtle);
}
.oad-scroll::-webkit-scrollbar { width: 0; height: 0; }
</style>
