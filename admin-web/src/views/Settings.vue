<template>
  <div>
    <el-page-header content="系統設定" :icon="null" />
    <el-tabs v-model="tab">
      <el-tab-pane label="第三方串接" name="integration">
        <el-alert type="info" :closable="false" title="填入金鑰並啟用後即切換為正式串接;未啟用時走 Mock(寫 log)。每間店家設定獨立。" style="margin-bottom: 12px" />
        <el-collapse>
          <el-collapse-item v-for="it in integrations" :key="it.kind" :title="kindLabel[it.kind] + (it.enabled ? '(已啟用)' : '(Mock)')" :name="it.kind">
            <el-form label-width="120px">
              <el-form-item label="啟用正式串接"><el-switch v-model="it.enabled" /></el-form-item>
              <el-form-item label="Provider"><el-input v-model="it.provider" placeholder="MOCK / LINE / ezPay ..." /></el-form-item>
              <el-form-item label="設定 (JSON)">
                <el-input v-model="it._configStr" type="textarea" :rows="4" :placeholder="placeholder[it.kind]" />
              </el-form-item>
              <el-button type="primary" @click="saveIntegration(it)">儲存</el-button>
            </el-form>
          </el-collapse-item>
        </el-collapse>
      </el-tab-pane>

      <el-tab-pane label="前台內容" name="content">
        <el-form label-width="120px" style="max-width: 700px">
          <el-form-item label="主視覺">
            <el-upload :action="uploadUrl" :headers="uploadHeaders" :show-file-list="false" :on-success="(r) => (content.mainVisualUrl = r.url)" accept="image/*">
              <el-button size="small">上傳主視覺</el-button>
            </el-upload>
            <el-image v-if="content.mainVisualUrl" :src="content.mainVisualUrl" style="width: 160px; margin-left: 12px" fit="cover" />
          </el-form-item>
          <el-form-item label="Banner 輪播">
            <div>
              <div v-for="(b, i) in (content.banners || [])" :key="i" class="banner-row">
                <el-image :src="b.imageUrl" style="width: 100px; height: 50px" fit="cover" />
                <el-input v-model="b.link" placeholder="連結(選填)" style="width: 240px; margin: 0 8px" />
                <el-button size="small" type="danger" @click="content.banners.splice(i, 1)">移除</el-button>
              </div>
              <el-upload :action="uploadUrl" :headers="uploadHeaders" :show-file-list="false" :on-success="addBanner" accept="image/*">
                <el-button size="small">新增 Banner 圖</el-button>
              </el-upload>
            </div>
          </el-form-item>
          <el-form-item label="服務條款"><el-input v-model="content.termsContent" type="textarea" :rows="4" /></el-form-item>
          <el-form-item label="隱私權政策"><el-input v-model="content.privacyContent" type="textarea" :rows="4" /></el-form-item>
          <el-button type="primary" @click="saveContent">儲存</el-button>
        </el-form>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import api from '../api';

const tab = ref('integration');
const integrations = ref([]);
const content = ref({});
const uploadUrl = '/api/admin/upload';
const uploadHeaders = { Authorization: `Bearer ${localStorage.getItem('admin_token')}` };
function addBanner(res) {
  if (!content.value.banners) content.value.banners = [];
  content.value.banners.push({ imageUrl: res.url, link: '' });
}
const kindLabel = { LINE: 'LINE Login / 推播', EMAIL: 'Email (SMTP)', INVOICE: '電子發票' };
const placeholder = {
  LINE: '{"channelId":"","channelSecret":"","liffId":"","channelAccessToken":""}',
  EMAIL: '{"host":"","port":587,"user":"","pass":"","from":""}',
  INVOICE: '{"provider":"ezPay","merchantId":"","hashKey":"","hashIv":""}',
};

async function load() {
  const list = (await api.get('/admin/settings/integrations')).data;
  integrations.value = list.map((it) => ({ ...it, _configStr: JSON.stringify(it.config || {}, null, 2) }));
  content.value = (await api.get('/admin/settings/content')).data || {};
}
async function saveIntegration(it) {
  let config;
  try { config = JSON.parse(it._configStr || '{}'); } catch { return ElMessage.error('設定 JSON 格式錯誤'); }
  await api.put(`/admin/settings/integrations/${it.kind}`, { provider: it.provider, enabled: it.enabled, config });
  ElMessage.success('已儲存');
}
async function saveContent() {
  await api.put('/admin/settings/content', content.value);
  ElMessage.success('已儲存');
}
onMounted(load);
</script>

<style scoped>.banner-row { display: flex; align-items: center; margin-bottom: 8px; }</style>
