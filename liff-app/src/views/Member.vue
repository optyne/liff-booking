<template>
  <div class="mem">
    <div class="mem__head">
      <span class="oad-avatar" :class="{ 'oad-avatar--company': isCompany }" style="width: 72px; height: 72px; font-size: 28px">{{ initial }}</span>
      <div style="text-align: center">
        <div style="font-size: 20px; font-weight: 700; color: var(--text-strong)">{{ name }}</div>
        <div style="margin-top: 6px"><span class="oad-badge" style="background: var(--status-pending-bg); color: var(--status-pending-fg)"><span class="oad-badge__dot" style="background: var(--status-pending-dot)"></span>{{ typeLabel }}</span></div>
      </div>
    </div>

    <!-- view -->
    <template v-if="!editing">
      <div class="oad-card" style="overflow: hidden; padding: 0; margin-bottom: 16px">
        <div class="oad-listitem" style="cursor: default"><span class="oad-listitem__icon"><oad-icon name="phone" size="20"></oad-icon></span><span class="oad-listitem__body"><span class="oad-listitem__title">手機號碼</span></span><span class="oad-listitem__trail mono" style="color: var(--text-muted)">{{ form.phone }}</span></div>
        <div style="height: 1px; background: var(--border-subtle)"></div>
        <div class="oad-listitem" style="cursor: default"><span class="oad-listitem__icon"><oad-icon name="mail" size="20"></oad-icon></span><span class="oad-listitem__body"><span class="oad-listitem__title">Email</span></span><span class="oad-listitem__trail" style="color: var(--text-muted); font-size: 13px">{{ form.email }}</span></div>
      </div>

      <div v-if="isCompany" class="oad-card" style="padding: 14px; display: flex; gap: 12px; margin-bottom: 16px; background: var(--green-50); border-color: transparent">
        <span style="color: var(--color-primary); flex: none; margin-top: 2px"><oad-icon name="shield" size="20"></oad-icon></span>
        <div><div style="font-weight: 600; color: var(--text-strong)">公司資料延續性</div><p style="font-size: 13px; color: var(--text-body); margin: 4px 0 0; line-height: 1.5">過往訂單與發票記錄保留在公司帳號下,行政人員異動不影響資料。</p></div>
      </div>

      <button class="oad-btn oad-btn--secondary oad-btn--md oad-btn--block" @click="editing = true"><oad-icon name="pencil" size="18"></oad-icon>編輯聯絡方式</button>

      <div class="oad-card" style="overflow: hidden; padding: 0; margin-top: 16px">
        <button class="oad-listitem" @click="openDoc('terms')"><span class="oad-listitem__icon"><oad-icon name="file-text" size="20"></oad-icon></span><span class="oad-listitem__body"><span class="oad-listitem__title">服務條款</span></span><span class="oad-listitem__trail"><oad-icon name="chevron-right" size="18"></oad-icon></span></button>
        <div style="height: 1px; background: var(--border-subtle)"></div>
        <button class="oad-listitem" @click="openDoc('privacy')"><span class="oad-listitem__icon"><oad-icon name="shield" size="20"></oad-icon></span><span class="oad-listitem__body"><span class="oad-listitem__title">隱私權政策</span></span><span class="oad-listitem__trail"><oad-icon name="chevron-right" size="18"></oad-icon></span></button>
        <div style="height: 1px; background: var(--border-subtle)"></div>
        <button class="oad-listitem" @click="logout"><span class="oad-listitem__icon" style="background: var(--danger-50); color: var(--color-danger)"><oad-icon name="log-out" size="20"></oad-icon></span><span class="oad-listitem__body"><span class="oad-listitem__title">登出</span></span></button>
      </div>
    </template>

    <!-- edit -->
    <div v-else class="oad-card" style="padding: 18px; display: flex; flex-direction: column; gap: 16px">
      <div class="oad-field"><label class="oad-label">手機號碼<span class="oad-label__req">*</span></label><div class="oad-input-group"><span class="oad-input-group__icon"><oad-icon name="phone" size="18"></oad-icon></span><input class="oad-input" v-model="form.phone" /></div></div>
      <div class="oad-field"><label class="oad-label">Email<span class="oad-label__req">*</span></label><div class="oad-input-group"><span class="oad-input-group__icon"><oad-icon name="mail" size="18"></oad-icon></span><input class="oad-input" v-model="form.email" /></div></div>
      <div style="display: flex; gap: 10px"><button class="oad-btn oad-btn--ghost oad-btn--md oad-btn--block" @click="editing = false">取消</button><button class="oad-btn oad-btn--primary oad-btn--md oad-btn--block" :disabled="saving" @click="save">儲存</button></div>
    </div>

    <!-- doc dialog -->
    <div v-if="doc" class="oad-overlay oad-overlay--center" @click.self="doc = ''">
      <div class="oad-dialog">
        <h2 class="oad-dialog__title">{{ doc === 'terms' ? '服務條款' : '隱私權政策' }}</h2>
        <p class="oad-dialog__desc" style="white-space: pre-wrap; max-height: 50vh; overflow: auto">{{ doc === 'terms' ? content.termsContent : content.privacyContent }}</p>
        <button class="oad-btn oad-btn--secondary oad-btn--md oad-btn--block" @click="doc = ''">關閉</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api, { TENANT_SLUG } from '../api';
import { useSession } from '../store';
import { useToast } from '../toast';

const router = useRouter();
const session = useSession();
const toast = useToast();
const editing = ref(false);
const saving = ref(false);
const doc = ref('');
const content = ref({});
const form = reactive({ phone: '', email: '' });

const member = computed(() => session.member || {});
const isCompany = computed(() => member.value.memberType === 'COMPANY');
const name = computed(() => member.value.companyName || member.value.displayName || '會員');
const typeLabel = computed(() => (isCompany.value ? '公司行號' : '個人'));
const initial = computed(() => (name.value || '?').slice(0, 1));

function openDoc(k) { doc.value = k; }
function logout() { session.logout(); router.push('/login'); }
async function save() {
  saving.value = true;
  try {
    const { data } = await api.put('/liff/me', { phone: form.phone, email: form.email });
    session.setSession(session.token, data);
    editing.value = false;
    toast.success('已更新');
  } catch (e) {
    toast.error(e.response?.data?.message || '儲存失敗');
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  const me = (await api.get('/liff/me')).data;
  session.setSession(session.token, me);
  form.phone = me.phone || '';
  form.email = me.email || '';
  content.value = (await api.get(`/liff/content/${TENANT_SLUG}`)).data?.content || {};
});
</script>

<style scoped>
.mem { padding: 20px 16px 24px; }
.mem__head { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-bottom: 22px; }
</style>
