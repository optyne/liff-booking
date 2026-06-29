<template>
  <div>
    <el-page-header content="預約 / 訂單管理" :icon="null" />
    <el-form :inline="true" class="filter">
      <el-form-item><el-input v-model="q" placeholder="訂單編號/會員/手機" clearable /></el-form-item>
      <el-form-item>
        <el-select v-model="status" placeholder="訂單狀態" clearable style="width: 140px">
          <el-option label="待確認" value="PENDING" />
          <el-option label="已確認" value="CONFIRMED" />
          <el-option label="已完成" value="COMPLETED" />
          <el-option label="已取消" value="CANCELLED" />
        </el-select>
      </el-form-item>
      <el-button type="primary" @click="load">查詢</el-button>
      <el-button @click="exportCsv">匯出 Excel(CSV)</el-button>
    </el-form>

    <el-table :data="rows" border>
      <el-table-column prop="orderNo" label="訂單編號" width="160" />
      <el-table-column label="會員"><template #default="{ row }">{{ row.member?.displayName }}</template></el-table-column>
      <el-table-column label="服務項目"><template #default="{ row }">{{ row.service?.name }}</template></el-table-column>
      <el-table-column label="預約時間" width="180">
        <template #default="{ row }">{{ row.bookingDate?.slice(0, 10) }} {{ row.startTime }}-{{ row.endTime }}</template>
      </el-table-column>
      <el-table-column prop="amount" label="金額" width="90" />
      <el-table-column label="訂單狀態" width="100"><template #default="{ row }"><el-tag>{{ statusMap[row.status] }}</el-tag></template></el-table-column>
      <el-table-column label="發票" width="90"><template #default="{ row }">{{ invoiceMap[row.invoice?.status] || '-' }}</template></el-table-column>
      <el-table-column label="師傅" width="100"><template #default="{ row }">{{ row.assignee?.name || '—' }}</template></el-table-column>
      <el-table-column label="操作" width="320">
        <template #default="{ row }">
          <el-button v-if="row.status === 'PENDING'" size="small" type="primary" @click="act(row, 'confirm')">確認</el-button>
          <el-button v-if="['PENDING','CONFIRMED'].includes(row.status)" size="small" @click="openAssign(row)">指派師傅</el-button>
          <el-button v-if="row.status === 'CONFIRMED'" size="small" type="warning" @click="openOnsite(row)">現場調價</el-button>
          <el-button v-if="row.status === 'CONFIRMED'" size="small" type="success" @click="act(row, 'complete')">標完成</el-button>
          <el-button v-if="['PENDING','CONFIRMED'].includes(row.status)" size="small" @click="pay(row)">標記收款</el-button>
          <el-button v-if="['PENDING','CONFIRMED'].includes(row.status)" size="small" type="danger" @click="act(row, 'cancel')">取消</el-button>
          <el-button v-if="row.status === 'COMPLETED' && row.invoice?.status !== 'ISSUED'" size="small" @click="issue(row)">開立發票</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination class="pager" background layout="total, prev, pager, next" :total="total" :page-size="pageSize" :current-page="page" @current-change="(p) => { page = p; load(); }" />
    <InvoiceIssueDialog v-model="showInvoice" :booking="invoiceTarget" @issued="load" />

    <el-dialog v-model="showOnsite" title="現場調價" width="420">
      <el-form label-width="100px">
        <el-form-item label="原預估金額"><span>NT${{ onsiteTarget?.amount?.toLocaleString() }}</span></el-form-item>
        <el-form-item label="實際金額"><el-input-number v-model="onsiteForm.adjustedAmount" :min="0" :step="500" /></el-form-item>
        <el-form-item label="載運量"><el-input v-model="onsiteForm.volume" placeholder="例:一車半" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showOnsite = false">取消</el-button>
        <el-button type="primary" @click="saveOnsite">送出(通知客戶簽收)</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="showAssign" title="指派外包師傅" width="420">
      <el-form label-width="80px">
        <el-form-item label="訂單"><span>{{ assignTarget?.orderNo }}</span></el-form-item>
        <el-form-item label="師傅">
          <el-select v-model="assignWorkerId" placeholder="選擇師傅" style="width: 100%">
            <el-option v-for="w in workers" :key="w.id" :label="`${w.name}(${w.lineUserId}）`" :value="w.id" />
          </el-select>
        </el-form-item>
        <el-alert type="info" :closable="false" title="指派後,系統會通知該師傅;師傅僅能在 Mock LINE 回報這筆指派給他的訂單。" />
      </el-form>
      <template #footer>
        <el-button @click="showAssign = false">取消</el-button>
        <el-button type="primary" :disabled="!assignWorkerId" @click="saveAssign">指派</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import api from '../api';
import InvoiceIssueDialog from '../components/InvoiceIssueDialog.vue';

const rows = ref([]);
const q = ref('');
const status = ref('');
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const showInvoice = ref(false);
const invoiceTarget = ref(null);
const showOnsite = ref(false);
const onsiteTarget = ref(null);
const onsiteForm = ref({ adjustedAmount: 0, volume: '' });
const showAssign = ref(false);
const assignTarget = ref(null);
const assignWorkerId = ref('');
const workers = ref([]);
const statusMap = { PENDING: '待確認', CONFIRMED: '已確認', COMPLETED: '已完成', CANCELLED: '已取消' };
const invoiceMap = { NOT_ISSUED: '未開立', ISSUED: '已開立', VOID: '已作廢' };

async function load() {
  const { data } = await api.get('/admin/bookings', { params: { q: q.value, status: status.value, page: page.value, pageSize: pageSize.value } });
  rows.value = data.items;
  total.value = data.total;
}
async function act(row, action) {
  if (action === 'cancel') await ElMessageBox.confirm('確定取消此預約?會通知會員並回補名額', '確認');
  await api.post(`/admin/bookings/${row.id}/${action}`);
  ElMessage.success('已更新');
  load();
}
async function pay(row) {
  await api.post(`/admin/bookings/${row.id}/pay`, { method: '現場' });
  ElMessage.success('已標記收款');
  load();
}
function issue(row) {
  invoiceTarget.value = row;
  showInvoice.value = true;
}
function openOnsite(row) {
  onsiteTarget.value = row;
  onsiteForm.value = { adjustedAmount: row.amount, volume: row.volume || '' };
  showOnsite.value = true;
}
async function saveOnsite() {
  await api.post(`/admin/bookings/${onsiteTarget.value.id}/onsite`, onsiteForm.value);
  showOnsite.value = false;
  ElMessage.success('已更新現場金額,已通知客戶簽收');
  load();
}
async function openAssign(row) {
  assignTarget.value = row;
  assignWorkerId.value = row.assignee?.id || '';
  if (!workers.value.length) workers.value = (await api.get('/admin/workers', { params: { pageSize: 100 } })).data.items;
  showAssign.value = true;
}
async function saveAssign() {
  await api.post(`/admin/bookings/${assignTarget.value.id}/assign`, { workerId: assignWorkerId.value });
  showAssign.value = false;
  ElMessage.success('已指派並通知師傅');
  load();
}
function exportCsv() {
  const token = localStorage.getItem('admin_token');
  fetch('/api/admin/bookings/export/csv', { headers: { Authorization: `Bearer ${token}` } })
    .then((r) => r.blob())
    .then((b) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'bookings.csv';
      a.click();
    });
}
onMounted(load);
</script>

<style scoped>.filter { margin: 12px 0; } .pager { margin-top: 12px; justify-content: flex-end; }</style>
