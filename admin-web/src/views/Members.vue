<template>
  <div>
    <el-page-header content="會員管理" :icon="null" />
    <div class="bar">
      <el-input v-model="q" placeholder="名稱/手機/Email" style="width: 220px" @keyup.enter="load" clearable />
      <el-button type="primary" @click="load">查詢</el-button>
    </div>
    <el-table :data="rows" border>
      <el-table-column prop="displayName" label="會員名稱" />
      <el-table-column prop="nickname" label="暱稱" />
      <el-table-column prop="phone" label="手機" />
      <el-table-column prop="email" label="Email" />
      <el-table-column label="狀態" width="90"><template #default="{ row }">{{ row.status === 'ACTIVE' ? '啟用' : '停用' }}</template></el-table-column>
      <el-table-column label="操作" width="200">
        <template #default="{ row }">
          <el-button size="small" @click="openEdit(row)">編輯</el-button>
          <el-button size="small" @click="history(row)">預約紀錄</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination class="pager" background layout="total, prev, pager, next" :total="total" :page-size="pageSize" :current-page="page" @current-change="(p) => { page = p; load(); }" />

    <el-dialog v-model="show" title="編輯會員" width="460">
      <el-form :model="form" label-width="80px">
        <el-form-item label="暱稱"><el-input v-model="form.nickname" /></el-form-item>
        <el-form-item label="手機"><el-input v-model="form.phone" /></el-form-item>
        <el-form-item label="Email"><el-input v-model="form.email" /></el-form-item>
        <el-form-item label="備註"><el-input v-model="form.note" type="textarea" /></el-form-item>
        <el-form-item label="狀態">
          <el-switch v-model="form.status" active-value="ACTIVE" inactive-value="INACTIVE" />
          <span class="tip">停用後會員無法再透過 LIFF 預約/查詢</span>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="show = false">取消</el-button><el-button type="primary" @click="save">儲存</el-button></template>
    </el-dialog>

    <el-dialog v-model="showHistory" title="預約紀錄" width="640">
      <el-table :data="bookings" border size="small">
        <el-table-column prop="orderNo" label="訂單編號" width="150" />
        <el-table-column label="服務"><template #default="{ row }">{{ row.service?.name }}</template></el-table-column>
        <el-table-column label="預約時間"><template #default="{ row }">{{ row.bookingDate?.slice(0,10) }} {{ row.startTime }}</template></el-table-column>
        <el-table-column prop="status" label="狀態" width="100" />
        <el-table-column prop="amount" label="金額" width="80" />
      </el-table>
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
const showHistory = ref(false);
const form = ref({});
const bookings = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);

async function load() {
  const { data } = await api.get('/admin/members', { params: { q: q.value, page: page.value, pageSize: pageSize.value } });
  rows.value = data.items;
  total.value = data.total;
}
function openEdit(row) { form.value = { ...row }; show.value = true; }
async function save() {
  await api.put(`/admin/members/${form.value.id}`, form.value);
  show.value = false; ElMessage.success('已儲存'); load();
}
async function history(row) {
  bookings.value = (await api.get(`/admin/members/${row.id}/bookings`)).data;
  showHistory.value = true;
}
onMounted(load);
</script>

<style scoped>.bar { display: flex; gap: 8px; margin: 12px 0; } .tip { color: #999; font-size: 12px; margin-left: 8px; } .pager { margin-top: 12px; justify-content: flex-end; }</style>
