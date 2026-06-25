<template>
  <div>
    <el-page-header content="公告管理" :icon="null" />
    <div class="bar">
      <el-input v-model="q" placeholder="公告標題" style="width: 220px" @keyup.enter="load" clearable />
      <el-button type="primary" @click="load">查詢</el-button>
      <el-button @click="openEdit()">新增公告</el-button>
    </div>
    <el-table :data="rows" border>
      <el-table-column prop="title" label="標題" />
      <el-table-column label="發佈日期"><template #default="{ row }">{{ row.publishDate?.slice(0, 10) }}</template></el-table-column>
      <el-table-column label="狀態" width="90"><template #default="{ row }">{{ row.status === 'ACTIVE' ? '上架' : '下架' }}</template></el-table-column>
      <el-table-column label="操作" width="160">
        <template #default="{ row }">
          <el-button size="small" @click="openEdit(row)">編輯</el-button>
          <el-button size="small" type="danger" @click="remove(row)">刪除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination class="pager" background layout="total, prev, pager, next" :total="total" :page-size="pageSize" :current-page="page" @current-change="(p) => { page = p; load(); }" />

    <el-dialog v-model="show" :title="form.id ? '編輯公告' : '新增公告'" width="520">
      <el-form :model="form" label-width="90px">
        <el-form-item label="標題"><el-input v-model="form.title" /></el-form-item>
        <el-form-item label="內容"><el-input v-model="form.content" type="textarea" :rows="5" /></el-form-item>
        <el-form-item label="發佈日期"><el-date-picker v-model="form.publishDate" value-format="YYYY-MM-DD" /></el-form-item>
        <el-form-item label="上架"><el-switch v-model="form.status" active-value="ACTIVE" inactive-value="INACTIVE" /></el-form-item>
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
const empty = () => ({ title: '', content: '', publishDate: new Date().toISOString().slice(0, 10), status: 'ACTIVE' });
const form = ref(empty());

async function load() {
  const { data } = await api.get('/admin/announcements', { params: { q: q.value, page: page.value, pageSize: pageSize.value } });
  rows.value = data.items;
  total.value = data.total;
}
function openEdit(row) { form.value = row ? { ...row, publishDate: row.publishDate?.slice(0, 10) } : empty(); show.value = true; }
async function save() {
  if (form.value.id) await api.put(`/admin/announcements/${form.value.id}`, form.value);
  else await api.post('/admin/announcements', form.value);
  show.value = false; ElMessage.success('已儲存'); load();
}
async function remove(row) { await ElMessageBox.confirm('確定刪除?', '確認'); await api.delete(`/admin/announcements/${row.id}`); load(); }
onMounted(load);
</script>

<style scoped>.bar { display: flex; gap: 8px; margin: 12px 0; } .pager { margin-top: 12px; justify-content: flex-end; }</style>
