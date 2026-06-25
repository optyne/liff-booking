<template>
  <Transition name="toast">
    <div v-if="toast.visible" class="toast-host">
      <div class="oad-toast" :class="`oad-toast--${toast.type}`">
        <span class="oad-toast__icon"><oad-icon :name="toast.icon" size="18"></oad-icon></span>
        <span>{{ toast.msg }}</span>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { useToast } from '../toast';
const toast = useToast();
</script>

<style scoped>
.toast-host { position: fixed; left: 16px; right: 16px; bottom: 84px; z-index: 2000; display: flex; justify-content: center; pointer-events: none; }
.toast-enter-active, .toast-leave-active { transition: opacity .22s, transform .22s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>
