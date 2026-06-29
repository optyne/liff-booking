<template>
  <div>
    <el-page-header content="外包師傅管理" :icon="null" />
    <el-alert type="info" :closable="false" style="margin: 12px 0"
      title="師傅需在此建立並綁定其個人 LINE userId。系統僅接受『已綁定且啟用』的師傅於 Mock LINE 回報結案,且僅能回報指派給他的訂單。" />
    <div class="bar">
      <el-input v-model="q" placeholder="姓名 / LINE userId" style="width: 240px" @keyup.enter="load" clearable />
      <el-button type="primary" @click="load">查詢</el-button>
      <el-button @click="openEdit()">新增師傅</el-button>
    </div>
    <el-table :data="rows" border>
      <el-table-column prop="name" label="姓名" width="140" />
      <el-table-column prop="lineUserId" label="綁定 LINE userId" />
      <el-table-column prop="phone" label="電話" width="140" />
      <el-table-column label="狀態" width="90"><template #default="{ row }">{{ row.status === 'ACTIVE' ? '啟用' : '停用' }}</template></el-table-column>
      <el-table-column label="操作" width="120">
        <template #default="{ row }"><el-button size="small" @click="openEdit(row)">編輯</el-button></template>
      </el-table-column>
    </el-table>
    <el-pagination class="pager" background layout="total, prev, pager, next" :total="total" :page-size="pageSize" :current-page="page" @current-change="(p) => { page = p; load(); }" />

    <el-dialog v-model="show" :title="form.id ? '編輯師傅' : '新增師傅'" width="460">
      <el-form :model="form" label-width="120px">
        <el-form-item label="姓名"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="LINE userId"><el-input v-model="form.lineUserId" placeholder="師傅 LINE 的 userId" /></el-form-item>
        <el-form-item label="電話"><el-input v-model="form.phone" /></el-form-item>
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
const q = ref('');
const show = ref(false);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const empty = () => ({ name: '', lineUserId: '', phone: '', status: 'ACTIVE' });
const form = ref(empty());

async function load() {
  const { data } = await api.get('/admin/workers', { params: { q: q.value, page: page.value, pageSize: pageSize.value } });
  rows.value = data.items;
  total.value = data.total;
}
function openEdit(row) { form.value = row ? { ...row } : empty(); show.value = true; }
async function save() {
  if (form.value.id) await api.put(`/admin/workers/${form.value.id}`, form.value);
  else await api.post('/admin/workers', form.value);
  show.value = false; ElMessage.success('已儲存'); load();
}
onMounted(load);
</script>

<style scoped>.bar { display: flex; gap: 8px; margin: 12px 0; } .pager { margin-top: 12px; justify-content: flex-end; }</style>
