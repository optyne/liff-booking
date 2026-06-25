<template>
  <el-dialog :model-value="modelValue" title="開立電子發票" width="560" @update:model-value="$emit('update:modelValue', $event)">
    <el-form :model="form" label-width="100px">
      <el-form-item label="發票類型">
        <el-radio-group v-model="form.type">
          <el-radio value="B2C">B2C(個人)</el-radio>
          <el-radio value="B2B">B2B(公司)</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="買受人名稱"><el-input v-model="form.buyerName" /></el-form-item>
      <el-form-item v-if="form.type === 'B2B'" label="統一編號"><el-input v-model="form.buyerTaxId" /></el-form-item>
      <el-form-item label="商品明細">
        <div style="width: 100%">
          <div v-for="(it, i) in form.items" :key="i" class="item-row">
            <el-input v-model="it.name" placeholder="商品名稱" style="flex: 1" />
            <el-input-number v-model="it.qty" :min="1" controls-position="right" style="width: 110px" />
            <el-input-number v-model="it.price" :min="0" controls-position="right" style="width: 130px" />
            <el-button size="small" type="danger" :disabled="form.items.length <= 1" @click="form.items.splice(i, 1)">刪</el-button>
          </div>
          <el-button size="small" @click="form.items.push({ name: '', qty: 1, price: 0 })">新增品項</el-button>
          <div class="total">合計:NT${{ total }}</div>
        </div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="$emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :loading="loading" @click="submit">開立並寄送</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue';
import { ElMessage } from 'element-plus';
import api from '../api';

const props = defineProps({ modelValue: Boolean, booking: Object });
const emit = defineEmits(['update:modelValue', 'issued']);
const loading = ref(false);
const form = reactive({ type: 'B2C', buyerName: '', buyerTaxId: '', items: [{ name: '', qty: 1, price: 0 }] });
const total = computed(() => form.items.reduce((s, it) => s + (it.price || 0) * (it.qty || 0), 0));

// 開啟時依訂單帶入預設品項
watch(
  () => props.modelValue,
  (v) => {
    if (v && props.booking) {
      form.type = 'B2C';
      form.buyerName = props.booking.member?.displayName || '';
      form.buyerTaxId = '';
      form.items = [{ name: props.booking.service?.name || '服務', qty: 1, price: props.booking.amount || 0 }];
    }
  },
);

async function submit() {
  if (form.type === 'B2B' && !form.buyerTaxId) return ElMessage.warning('B2B 需填統一編號');
  loading.value = true;
  try {
    await api.post(`/admin/invoices/${props.booking.id}/issue`, {
      type: form.type,
      buyerName: form.buyerName,
      buyerTaxId: form.buyerTaxId || undefined,
      items: form.items,
    });
    ElMessage.success('發票已開立');
    emit('update:modelValue', false);
    emit('issued');
  } catch (e) {
    ElMessage.error(e.response?.data?.message || '開立失敗');
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.item-row { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
.total { text-align: right; font-weight: bold; margin-top: 8px; }
</style>
