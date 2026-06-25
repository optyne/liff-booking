<template>
  <div>
    <div class="topbar">
      <strong>平台管理 · 租戶管理</strong>
      <span>{{ auth.profile?.name }} <el-button link type="primary" @click="logout">登出</el-button></span>
    </div>
    <div class="body">
      <el-button type="primary" style="margin-bottom: 12px" @click="show = true">新增租戶(店家)</el-button>
      <el-table :data="rows" border>
        <el-table-column prop="name" label="店家名稱" />
        <el-table-column prop="slug" label="代碼 (slug)" width="160" />
        <el-table-column label="狀態" width="100">
          <template #default="{ row }">
            <el-switch :model-value="row.status === 'ACTIVE'" @change="(v) => toggle(row, v)" />
          </template>
        </el-table-column>
        <el-table-column label="建立時間" width="180">
          <template #default="{ row }">{{ row.createdAt?.slice(0, 10) }}</template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="show" title="新增租戶" width="460">
      <el-form :model="form" label-width="120px">
        <el-form-item label="店家名稱"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="代碼 (slug)"><el-input v-model="form.slug" placeholder="英數,如 hotel-c" /></el-form-item>
        <el-divider>初始管理員帳號</el-divider>
        <el-form-item label="管理員姓名"><el-input v-model="form.adminName" /></el-form-item>
        <el-form-item label="管理員帳號"><el-input v-model="form.adminAccount" /></el-form-item>
        <el-form-item label="管理員密碼"><el-input v-model="form.adminPassword" type="password" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="show = false">取消</el-button><el-button type="primary" @click="save">建立</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import api from '../api';
import { useAuth } from '../store';

const auth = useAuth();
const router = useRouter();
const rows = ref([]);
const show = ref(false);
const form = ref({ name: '', slug: '', adminName: '', adminAccount: 'admin', adminPassword: '' });

async function load() {
  if (!auth.isPlatform) return router.push('/login');
  rows.value = (await api.get('/platform/tenants')).data;
}
async function save() {
  await api.post('/platform/tenants', form.value);
  ElMessage.success('已建立租戶'); show.value = false; load();
}
async function toggle(row, active) {
  await api.patch(`/platform/tenants/${row.id}`, { status: active ? 'ACTIVE' : 'INACTIVE' });
  load();
}
function logout() { auth.logout(); router.push('/login'); }
onMounted(load);
</script>

<style scoped>
.topbar { display: flex; justify-content: space-between; align-items: center; padding: 14px 20px; background: #001529; color: #fff; }
.body { padding: 20px; }
</style>
