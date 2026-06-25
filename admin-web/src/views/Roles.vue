<template>
  <div>
    <el-page-header content="角色權限管理" :icon="null" />
    <el-button type="primary" size="small" style="margin: 12px 0" @click="openEdit()">新增角色</el-button>
    <el-table :data="rows" border>
      <el-table-column prop="name" label="角色名稱" width="180" />
      <el-table-column label="權限數"><template #default="{ row }">{{ (row.permissions || []).length }}</template></el-table-column>
      <el-table-column label="操作" width="160">
        <template #default="{ row }">
          <el-button size="small" @click="openEdit(row)">編輯</el-button>
          <el-button size="small" type="danger" @click="remove(row)">刪除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="show" :title="form.id ? '編輯角色' : '新增角色'" width="560">
      <el-form :model="form" label-width="90px">
        <el-form-item label="角色名稱"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="權限">
          <el-checkbox-group v-model="form.permissions">
            <div v-for="m in modules" :key="m.key" class="perm-row">
              <strong>{{ m.label }}</strong>
              <el-checkbox :value="`${m.key}:view`">檢視</el-checkbox>
              <el-checkbox :value="`${m.key}:edit`">編輯</el-checkbox>
            </div>
          </el-checkbox-group>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="show = false">取消</el-button><el-button type="primary" @click="save">儲存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import api from '../api';

const rows = ref([]);
const modules = ref([]);
const show = ref(false);
const form = ref({ name: '', permissions: [] });

async function load() {
  rows.value = (await api.get('/admin/roles')).data;
  modules.value = (await api.get('/admin/roles/permission-modules')).data;
}
function openEdit(row) { form.value = row ? { ...row, permissions: [...(row.permissions || [])] } : { name: '', permissions: [] }; show.value = true; }
async function save() {
  if (form.value.id) await api.put(`/admin/roles/${form.value.id}`, form.value);
  else await api.post('/admin/roles', form.value);
  show.value = false; ElMessage.success('已儲存'); load();
}
async function remove(row) { await ElMessageBox.confirm('確定刪除?', '確認'); await api.delete(`/admin/roles/${row.id}`); load(); }
onMounted(load);
</script>

<style scoped>.perm-row { display: flex; align-items: center; gap: 12px; margin-bottom: 6px; } .perm-row strong { width: 130px; }</style>
