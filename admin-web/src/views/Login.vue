<template>
  <div class="login-wrap">
    <el-card class="box">
      <div class="brand">
        <img src="/logo-mark.svg" alt="" width="40" height="40" />
        <div class="brand__name">Oadpiz</div>
        <div class="brand__sub">{{ isPlatform ? '平台管理登入' : '清運預約管理後台' }}</div>
      </div>
      <el-form :model="form" label-position="top">
        <el-form-item v-if="!isPlatform" label="店家代碼 (slug)">
          <el-input v-model="form.tenantSlug" placeholder="例如 oadpiz" />
        </el-form-item>
        <el-form-item label="帳號">
          <el-input v-model="form.account" />
        </el-form-item>
        <el-form-item label="密碼">
          <el-input v-model="form.password" type="password" show-password @keyup.enter="submit" />
        </el-form-item>
        <el-button type="primary" :loading="loading" style="width: 100%" @click="submit">登入</el-button>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { reactive, ref, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import api from '../api';
import { useAuth } from '../store';

const router = useRouter();
const route = useRoute();
// 平台管理登入不對外顯示,僅供知道網址者使用:/#/login?as=platform
const isPlatform = computed(() => route.query.as === 'platform');
const form = reactive({ tenantSlug: 'oadpiz', account: '', password: '' });
const loading = ref(false);
const auth = useAuth();

async function submit() {
  loading.value = true;
  try {
    if (isPlatform.value) {
      const { data } = await api.post('/auth/platform/login', { account: form.account, password: form.password });
      auth.setSession(data.token, data.profile);
      router.push('/platform');
    } else {
      const { data } = await api.post('/auth/admin/login', form);
      auth.setSession(data.token, data.profile);
      router.push('/bookings');
    }
  } catch (e) {
    ElMessage.error(e.response?.data?.message || '登入失敗');
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login-wrap { display: flex; align-items: center; justify-content: center; height: 100vh;
  background: linear-gradient(135deg, #103A25 0%, #1B5E3A 100%); }
.box { width: 360px; border-radius: 16px; }
.brand { text-align: center; margin-bottom: 18px; }
.brand img { display: block; margin: 0 auto 8px; }
.brand__name { font-family: 'Archivo','Noto Sans TC',sans-serif; font-weight: 800; font-size: 24px; color: #103A25; letter-spacing: -0.01em; }
.brand__sub { font-size: 13px; color: #6b746e; margin-top: 2px; }
</style>
