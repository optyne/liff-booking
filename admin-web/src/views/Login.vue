<template>
  <div class="login-wrap">
    <el-card class="box">
      <el-tabs v-model="mode" stretch>
        <el-tab-pane label="店家後台" name="admin" />
        <el-tab-pane label="平台管理" name="platform" />
      </el-tabs>
      <el-form :model="form" label-position="top">
        <el-form-item v-if="mode === 'admin'" label="店家代碼 (slug)">
          <el-input v-model="form.tenantSlug" placeholder="例如 hotel-a" />
        </el-form-item>
        <el-form-item label="帳號">
          <el-input v-model="form.account" />
        </el-form-item>
        <el-form-item label="密碼">
          <el-input v-model="form.password" type="password" show-password @keyup.enter="submit" />
        </el-form-item>
        <el-button type="primary" :loading="loading" style="width: 100%" @click="submit">登入</el-button>
      </el-form>
      <p class="hint">{{ mode === 'admin' ? '預設:oadpiz / admin / admin1234' : '預設:superadmin / admin1234' }}</p>
    </el-card>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import api from '../api';
import { useAuth } from '../store';

const mode = ref('admin');
const form = reactive({ tenantSlug: 'oadpiz', account: 'admin', password: 'admin1234' });
const loading = ref(false);
const router = useRouter();
const auth = useAuth();

async function submit() {
  loading.value = true;
  try {
    if (mode.value === 'platform') {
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
.login-wrap { display: flex; align-items: center; justify-content: center; height: 100vh; background: #f0f2f5; }
.box { width: 360px; }
.hint { color: #999; font-size: 12px; text-align: center; margin-top: 8px; }
</style>
