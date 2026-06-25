<template>
  <div class="login">
    <div class="login__top">
      <img src="/logo-mark.svg" alt="" width="60" height="60" />
      <div>
        <div class="login__h1">清運與怪手<br />線上預約</div>
        <p class="login__lead">預約、現場確認、線上簽收、紀錄查詢,全程在 LINE 完成。</p>
      </div>
      <ul class="login__feat">
        <li><span class="login__featicon"><oad-icon name="calendar-check" size="18"></oad-icon></span><span>線上預約,調度確認後成立</span></li>
        <li><span class="login__featicon"><oad-icon name="clipboard-check" size="18"></oad-icon></span><span>現場調價、線上簽收</span></li>
        <li><span class="login__featicon"><oad-icon name="receipt" size="18"></oad-icon></span><span>電子發票一鍵下載</span></li>
      </ul>
    </div>

    <div class="login__bottom">
      <div v-if="liffMode === 'mock'" class="login__mock">
        <oad-icon name="flask-conical" size="14"></oad-icon>
        <input v-model="lineUserId" placeholder="測試 UserId(U_demo_oadpiz)" />
      </div>
      <button class="oad-btn oad-btn--line oad-btn--lg oad-btn--block" :disabled="loading" @click="login">
        <oad-icon name="message-circle" size="20"></oad-icon>使用 LINE 登入
      </button>
      <p class="login__terms">登入即表示同意服務條款與隱私權政策</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api, { TENANT_SLUG } from '../api';
import { useSession } from '../store';
import { useToast } from '../toast';
import { initLiff, liffMode } from '../liff';

const router = useRouter();
const session = useSession();
const toast = useToast();
const lineUserId = ref('U_demo_oadpiz');
const loading = ref(false);
let liffProfile = {};

onMounted(async () => {
  const res = await initLiff();
  if (res.lineUserId) {
    liffProfile = res;
    lineUserId.value = res.lineUserId;
  }
});

async function login() {
  loading.value = true;
  try {
    const { data } = await api.post('/auth/liff/login', {
      tenantSlug: TENANT_SLUG,
      lineUserId: lineUserId.value,
      displayName: liffProfile.displayName,
      idToken: liffProfile.idToken,
      pictureUrl: liffProfile.pictureUrl,
    });
    if (data.needProfile) {
      sessionStorage.setItem('registerToken', data.registerToken);
      sessionStorage.setItem('lineProfile', JSON.stringify(data.lineProfile));
      router.push('/register');
    } else {
      session.setSession(data.token, data.member);
      router.push('/');
    }
  } catch (e) {
    toast.error(e.response?.data?.message || '登入失敗');
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login { min-height: 100vh; background: var(--green-900); color: #fff; display: flex; flex-direction: column; padding: 0 26px; }
.login__top { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 20px; }
.login__h1 { font-family: var(--font-display); font-weight: 900; font-size: 34px; letter-spacing: -0.02em; line-height: 1.1; }
.login__lead { color: var(--text-on-dark-muted); font-size: 16px; line-height: 1.6; margin-top: 14px; max-width: 26ch; }
.login__feat { list-style: none; padding: 0; margin: 6px 0 0; display: flex; flex-direction: column; gap: 13px; }
.login__feat li { display: flex; align-items: center; gap: 12px; font-size: 15px; color: var(--text-on-dark); }
.login__featicon { width: 36px; height: 36px; border-radius: 10px; background: rgba(255,255,255,0.10); display: inline-flex; align-items: center; justify-content: center; color: var(--amber-400); flex: none; }
.login__bottom { padding-bottom: 30px; }
.login__mock { display: flex; align-items: center; gap: 8px; background: rgba(255,255,255,0.10); border-radius: 10px; padding: 0 12px; margin-bottom: 12px; color: var(--text-on-dark-muted); }
.login__mock input { flex: 1; background: none; border: none; outline: none; color: #fff; height: 44px; font: inherit; }
.login__terms { text-align: center; color: var(--text-on-dark-muted); font-size: 12px; margin-top: 14px; }
</style>
