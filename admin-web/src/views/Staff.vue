<template>
  <div>
    <el-page-header content="後台人員管理" :icon="null" />
    <div class="bar">
      <el-input v-model="q" placeholder="姓名/帳號" style="width: 200px" @keyup.enter="load" clearable />
      <el-button type="primary" @click="load">查詢</el-button>
      <el-button @click="openEdit()">新增人員</el-button>
    </div>
    <el-table :data="rows" border>
      <el-table-column prop="name" label="姓名" />
      <el-table-column prop="account" label="帳號" />
      <el-table-column label="角色"><template #default="{ row }">{{ row.role?.name }}</template></el-table-column>
      <el-table-column label="狀態" width="90"><template #default="{ row }">{{ row.status === 'ACTIVE' ? '啟用' : '停用' }}</template></el-table-column>
      <el-table-column label="操作" width="200">
        <template #default="{ row }">
          <el-button size="small" @click="openEdit(row)">編輯</el-button>
          <el-button size="small" @click="unlock(row)">解鎖</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination class="pager" background layout="total, prev, pager, next" :total="total" :page-size="pageSize" :current-page="page" @current-change="(p) => { page = p; load(); }" />

    <el-dialog v-model="show" :title="form.id ? '編輯人員' : '新增人員'" width="460">
      <el-form :model="form" label-width="80px">
        <el-form-item label="姓名"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="帳號"><el-input v-model="form.account" :disabled="!!form.id" /></el-form-item>
        <el-form-item label="密碼"><el-input v-model="form.password" type="password" :placeholder="form.id ? '留空則不修改' : ''" /></el-form-item>
        <el-form-item label="角色">
          <el-select v-model="form.roleId"><el-option v-for="r in roles" :key="r.id" :label="r.name" :value="r.id" /></el-select>
        </el-form-item>
        <el-form-item v-if="form.id" label="狀態"><el-switch v-model="form.status" active-value="ACTIVE" inactive-value="INACTIVE" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="show = false">取消</el-button><el-button type="primary" @click="save">儲存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import api from '../api';

const rows = ref([]);
const roles = ref([]);
const q = ref('');
const show = ref(false);
const form = ref({});
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);

async function load() {
  const { data } = await api.get('/admin/staff', { params: { q: q.value, page: page.value, pageSize: pageSize.value } });
  rows.value = data.items;
  total.value = data.total;
  roles.value = (await api.get('/admin/roles')).data;
}
function openEdit(row) { form.value = row ? { ...row, password: '' } : { name: '', account: '', password: '', roleId: roles.value[0]?.id }; show.value = true; }
async function save() {
  if (form.value.id) await api.put(`/admin/staff/${form.value.id}`, form.value);
  else await api.post('/admin/staff', form.value);
  show.value = false; ElMessage.success('已儲存'); load();
}
async function unlock(row) { await api.patch(`/admin/staff/${row.id}/unlock`); ElMessage.success('已解鎖'); }
onMounted(load);
</script>

<style scoped>.bar { display: flex; gap: 8px; margin: 12px 0; } .pager { margin-top: 12px; justify-content: flex-end; }</style>
