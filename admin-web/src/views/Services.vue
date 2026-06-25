<template>
  <div>
    <el-page-header content="服務項目管理" :icon="null" />
    <div class="bar">
      <el-input v-model="q" placeholder="項目名稱" style="width: 220px" @keyup.enter="load" clearable />
      <el-button type="primary" @click="load">查詢</el-button>
      <el-button @click="openEdit()">新增項目</el-button>
    </div>
    <el-table :data="rows" border>
      <el-table-column prop="name" label="項目名稱" />
      <el-table-column prop="durationMin" label="時長(分)" width="100" />
      <el-table-column prop="price" label="價格" width="90" />
      <el-table-column prop="capacity" label="時段名額" width="100" />
      <el-table-column prop="sortOrder" label="排序" width="80" />
      <el-table-column label="狀態" width="90"><template #default="{ row }">{{ row.status === 'LISTED' ? '上架' : '下架' }}</template></el-table-column>
      <el-table-column label="操作" width="160">
        <template #default="{ row }">
          <el-button size="small" @click="openEdit(row)">編輯</el-button>
          <el-button size="small" type="danger" @click="remove(row)">刪除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination class="pager" background layout="total, prev, pager, next" :total="total" :page-size="pageSize" :current-page="page" @current-change="(p) => { page = p; load(); }" />

    <el-dialog v-model="show" :title="form.id ? '編輯項目' : '新增項目'" width="460">
      <el-form :model="form" label-width="100px">
        <el-form-item label="名稱"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="說明"><el-input v-model="form.description" type="textarea" /></el-form-item>
        <el-form-item label="時長(分)"><el-input-number v-model="form.durationMin" :min="1" /></el-form-item>
        <el-form-item label="價格"><el-input-number v-model="form.price" :min="0" /></el-form-item>
        <el-form-item label="時段名額"><el-input-number v-model="form.capacity" :min="1" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="form.sortOrder" :min="0" /></el-form-item>
        <el-form-item label="上架">
          <el-switch v-model="form.status" active-value="LISTED" inactive-value="UNLISTED" />
        </el-form-item>
        <el-form-item label="項目圖片">
          <el-upload :action="uploadUrl" :headers="uploadHeaders" :show-file-list="false" :on-success="onUploaded" accept="image/*">
            <el-button size="small">上傳圖片</el-button>
          </el-upload>
          <el-image v-if="form.imageUrl" :src="form.imageUrl" style="width: 80px; height: 80px; margin-left: 12px" fit="cover" />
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
const q = ref('');
const show = ref(false);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const uploadUrl = '/api/admin/upload';
const uploadHeaders = { Authorization: `Bearer ${localStorage.getItem('admin_token')}` };
const empty = () => ({ name: '', description: '', durationMin: 60, price: 0, capacity: 1, sortOrder: 0, status: 'LISTED', imageUrl: '' });
const form = ref(empty());

function onUploaded(res) { form.value.imageUrl = res.url; ElMessage.success('已上傳'); }
async function load() {
  const { data } = await api.get('/admin/services', { params: { q: q.value, page: page.value, pageSize: pageSize.value } });
  rows.value = data.items;
  total.value = data.total;
}
function openEdit(row) { form.value = row ? { ...row } : empty(); show.value = true; }
async function save() {
  if (form.value.id) await api.put(`/admin/services/${form.value.id}`, form.value);
  else await api.post('/admin/services', form.value);
  show.value = false; ElMessage.success('已儲存'); load();
}
async function remove(row) { await ElMessageBox.confirm('確定刪除?', '確認'); await api.delete(`/admin/services/${row.id}`); load(); }
onMounted(load);
</script>

<style scoped>.bar { display: flex; gap: 8px; margin: 12px 0; } .pager { margin-top: 12px; justify-content: flex-end; }</style>
