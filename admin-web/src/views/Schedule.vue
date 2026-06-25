<template>
  <div>
    <el-page-header content="班表 / 時段設定" :icon="null" />
    <el-tabs v-model="tab">
      <el-tab-pane label="每週班表" name="weekly">
        <el-button type="primary" size="small" @click="openTpl()" style="margin-bottom: 10px">新增時段</el-button>
        <el-table :data="templates" border>
          <el-table-column label="星期"><template #default="{ row }">{{ weekdays[row.weekday] }}</template></el-table-column>
          <el-table-column label="時段"><template #default="{ row }">{{ row.startTime }} - {{ row.endTime }}</template></el-table-column>
          <el-table-column prop="capacity" label="名額" width="80" />
          <el-table-column label="啟用" width="80"><template #default="{ row }">{{ row.enabled ? '是' : '否' }}</template></el-table-column>
          <el-table-column label="操作" width="120">
            <template #default="{ row }"><el-button size="small" type="danger" @click="delTpl(row)">刪除</el-button></template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <el-tab-pane label="公休 / 特休 / 例外" name="exception">
        <el-form :inline="true" style="margin-bottom: 10px">
          <el-form-item label="日期"><el-date-picker v-model="exDate" value-format="YYYY-MM-DD" /></el-form-item>
          <el-button type="danger" @click="setClosed">設為公休</el-button>
        </el-form>
        <el-table :data="exceptions" border>
          <el-table-column label="日期"><template #default="{ row }">{{ row.date?.slice(0, 10) }}</template></el-table-column>
          <el-table-column label="類型"><template #default="{ row }">{{ row.isClosed ? '公休/不開放' : '額外開放' }}</template></el-table-column>
          <el-table-column label="操作" width="120">
            <template #default="{ row }"><el-button size="small" type="danger" @click="delEx(row)">刪除</el-button></template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="show" title="新增時段" width="420">
      <el-form :model="tpl" label-width="80px">
        <el-form-item label="星期">
          <el-select v-model="tpl.weekday"><el-option v-for="(w, i) in weekdays" :key="i" :label="w" :value="i" /></el-select>
        </el-form-item>
        <el-form-item label="開始"><el-time-select v-model="tpl.startTime" start="08:00" end="22:00" step="00:30" /></el-form-item>
        <el-form-item label="結束"><el-time-select v-model="tpl.endTime" start="08:00" end="22:00" step="00:30" /></el-form-item>
        <el-form-item label="名額"><el-input-number v-model="tpl.capacity" :min="1" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="show = false">取消</el-button><el-button type="primary" @click="saveTpl">儲存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import api from '../api';

const weekdays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
const tab = ref('weekly');
const templates = ref([]);
const exceptions = ref([]);
const show = ref(false);
const tpl = ref({ weekday: 1, startTime: '09:00', endTime: '10:00', capacity: 1 });
const exDate = ref('');

async function load() {
  templates.value = (await api.get('/admin/schedule/templates')).data;
  exceptions.value = (await api.get('/admin/schedule/exceptions')).data;
}
function openTpl() { tpl.value = { weekday: 1, startTime: '09:00', endTime: '10:00', capacity: 1 }; show.value = true; }
async function saveTpl() { await api.post('/admin/schedule/templates', tpl.value); show.value = false; ElMessage.success('已新增'); load(); }
async function delTpl(row) { await api.delete(`/admin/schedule/templates/${row.id}`); load(); }
async function setClosed() {
  if (!exDate.value) return;
  await api.put('/admin/schedule/exceptions', { date: exDate.value, isClosed: true });
  ElMessage.success('已設為公休'); load();
}
async function delEx(row) { await api.delete(`/admin/schedule/exceptions/${row.id}`); load(); }
onMounted(load);
</script>
