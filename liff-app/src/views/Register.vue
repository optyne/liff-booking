<template>
  <div class="reg">
    <div class="eyebrow" style="margin-bottom: 6px">首次登入 · STEP 1</div>
    <h1 class="reg__h1">建立會員資料</h1>
    <p class="reg__lead">已透過 LINE 取得您的名稱與大頭貼,請選擇帳號型態並補填聯絡方式。</p>

    <div class="eyebrow" style="margin-bottom: 10px">帳號型態</div>
    <div class="reg__types">
      <button class="reg__type" :style="typeStyle('PERSON')" @click="form.memberType = 'PERSON'">
        <span class="reg__typeicon" style="background: var(--green-50); color: var(--color-primary); border-radius: 50%"><oad-icon name="user" size="20"></oad-icon></span>
        <div class="reg__typename">個人</div>
        <div class="reg__typesub">如裝潢師傅、屋主</div>
      </button>
      <button class="reg__type" :style="typeStyle('COMPANY')" @click="form.memberType = 'COMPANY'">
        <span class="reg__typeicon" style="background: var(--slate-200); color: var(--slate-700); border-radius: 10px"><oad-icon name="building-2" size="20"></oad-icon></span>
        <div class="reg__typename">公司行號</div>
        <div class="reg__typesub">資料隨帳號保留</div>
      </button>
    </div>

    <div class="reg__fields">
      <div class="oad-field">
        <label class="oad-label">{{ form.memberType === 'COMPANY' ? '公司名稱' : '聯絡人姓名' }}<span class="oad-label__req">*</span></label>
        <input class="oad-input" v-model="nameField" />
      </div>
      <div v-if="form.memberType === 'COMPANY'" class="oad-field">
        <label class="oad-label">統一編號</label>
        <div class="oad-input-group"><span class="oad-input-group__icon"><oad-icon name="hash" size="18"></oad-icon></span><input class="oad-input" v-model="form.taxId" placeholder="12345678" /></div>
      </div>
      <div class="oad-field">
        <label class="oad-label">手機號碼<span class="oad-label__req">*</span></label>
        <div class="oad-input-group"><span class="oad-input-group__icon"><oad-icon name="phone" size="18"></oad-icon></span><input class="oad-input" v-model="form.phone" placeholder="0912-345-678" /></div>
        <div class="oad-hint">供調度人員聯繫</div>
      </div>
      <div class="oad-field">
        <label class="oad-label">Email<span class="oad-label__req">*</span></label>
        <div class="oad-input-group"><span class="oad-input-group__icon"><oad-icon name="mail" size="18"></oad-icon></span><input class="oad-input" v-model="form.email" placeholder="you@example.com" /></div>
      </div>
      <label class="oad-check">
        <input type="checkbox" v-model="form.agree" />
        <span class="oad-check__box"><oad-icon name="check" size="15" stroke="3"></oad-icon></span>
        <span>我已閱讀並同意服務條款與隱私權政策</span>
      </label>
    </div>

    <button class="oad-btn oad-btn--primary oad-btn--lg oad-btn--block" style="margin-top: 22px" :style="{ opacity: canSubmit ? 1 : 0.5 }" :disabled="loading" @click="submit">建立會員並進入</button>
  </div>
</template>

<script setup>
import { reactive, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import api from '../api';
import { useSession } from '../store';
import { useToast } from '../toast';

const router = useRouter();
const session = useSession();
const toast = useToast();
const loading = ref(false);
const profile = JSON.parse(sessionStorage.getItem('lineProfile') || '{}');
const form = reactive({
  memberType: 'PERSON',
  displayName: profile.displayName || '',
  companyName: '',
  taxId: '',
  phone: '',
  email: '',
  agree: false,
});
// 個人填姓名→displayName;公司填公司名→companyName
const nameField = computed({
  get: () => (form.memberType === 'COMPANY' ? form.companyName : form.displayName),
  set: (v) => { if (form.memberType === 'COMPANY') form.companyName = v; else form.displayName = v; },
});
const canSubmit = computed(() => !!(nameField.value && form.phone && form.email && form.agree));
function typeStyle(t) {
  return { border: form.memberType === t ? '2px solid var(--color-primary)' : '1px solid var(--border-subtle)' };
}

async function submit() {
  if (!canSubmit.value) return toast.warning('請完整填寫並同意條款');
  loading.value = true;
  try {
    const { data } = await api.post('/auth/liff/register', {
      registerToken: sessionStorage.getItem('registerToken'),
      displayName: form.memberType === 'COMPANY' ? form.companyName : form.displayName,
      memberType: form.memberType,
      companyName: form.companyName,
      taxId: form.taxId,
      phone: form.phone,
      email: form.email,
      agree: form.agree,
    });
    session.setSession(data.token, data.member);
    router.push('/');
  } catch (e) {
    toast.error(e.response?.data?.message || '送出失敗');
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.reg { min-height: 100vh; background: var(--surface-page); padding: 26px 22px 30px; }
.reg__h1 { font-size: 23px; font-weight: 700; color: var(--text-strong); margin: 0 0 4px; }
.reg__lead { font-size: 14px; color: var(--text-muted); margin: 0 0 20px; }
.reg__types { display: flex; gap: 10px; margin-bottom: 20px; }
.reg__type { flex: 1; padding: 16px 12px; border-radius: 14px; cursor: pointer; font: inherit; text-align: left; background: var(--surface-card); }
.reg__typeicon { width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 10px; }
.reg__typename { font-weight: 700; color: var(--text-strong); }
.reg__typesub { font-size: 12px; color: var(--text-muted); margin-top: 2px; }
.reg__fields { display: flex; flex-direction: column; gap: 16px; }
</style>
