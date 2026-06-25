<template>
  <div>
    <el-page-header content="發票作業" :icon="null" />
    <el-select v-model="status" placeholder="發票狀態" clearable style="width: 150px; margin: 12px 0" @change="load">
      <el-option label="未開立" value="NOT_ISSUED" />
      <el-option label="已開立" value="ISSUED" />
    </el-select>
    <el-table :data="rows" border>
      <el-table-column label="訂單編號"><template #default="{ row }">{{ row.booking?.orderNo }}</template></el-table-column>
      <el-table-column label="會員"><template #default="{ row }">{{ row.booking?.member?.displayName }}</template></el-table-column>
      <el-table-column label="金額"><template #default="{ row }">{{ row.booking?.amount }}</template></el-table-column>
      <el-table-column label="發票號碼"><template #default="{ row }">{{ row.invoiceNo || '-' }}</template></el-table-column>
      <el-table-column label="狀態" width="100"><template #default="{ row }">{{ map[row.status] }}</template></el-table-column>
      <el-table-column label="檔案" width="100">
        <template #default="{ row }"><a v-if="row.fileUrl" :href="row.fileUrl" target="_blank">下載</a><span v-else>-</span></template>
      </el-table-column>
      <el-table-column label="操作" width="140">
        <template #default="{ row }">
          <el-button v-if="row.status !== 'ISSUED'" size="small" type="primary" @click="issue(row)">開立發票</el-button>
        </template>
      </el-table-column>
    </el-table>
    <InvoiceIssueDialog v-model="showInvoice" :booking="invoiceTarget" @issued="load" />
    <el-pagination class="pager" background layout="total, prev, pager, next" :total="total" :page-size="pageSize" :current-page="page" @current-change="(p) => { page = p; load(); }" />
    <p class="note">* 不含作廢/折讓功能,需自行至第三方平台處理</p>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../api';
import InvoiceIssueDialog from '../components/InvoiceIssueDialog.vue';

const rows = ref([]);
const status = ref('');
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const showInvoice = ref(false);
const invoiceTarget = ref(null);
const map = { NOT_ISSUED: '未開立', ISSUED: '已開立', VOID: '已作廢' };

async function load() {
  const { data } = await api.get('/admin/invoices', { params: { status: status.value, page: page.value, pageSize: pageSize.value } });
  rows.value = data.items;
  total.value = data.total;
}
function issue(row) {
  invoiceTarget.value = row.booking;
  showInvoice.value = true;
}
onMounted(load);
</script>

<style scoped>.note { color: #999; font-size: 12px; margin-top: 10px; } .pager { margin-top: 12px; justify-content: flex-end; }</style>
