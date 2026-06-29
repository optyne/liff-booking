<template>
  <div class="ml">
    <!-- header -->
    <div class="ml__header">
      <button v-if="worker" class="ml__back" @click="worker = null" aria-label="切換"><oad-icon name="chevron-left" size="22"></oad-icon></button>
      <img src="/logo-mark.svg" alt="" width="26" height="26" />
      <div class="ml__title">Oadpiz 派工小幫手<span v-if="worker"> · {{ worker.name }}</span></div>
    </div>

    <!-- 選擇身分(模擬 LINE 帳號)-->
    <div v-if="!worker" class="ml__pick">
      <div class="ml__pickcard">
        <div class="ml__pickhint"><oad-icon name="message-circle" size="16"></oad-icon> 這是模擬 LINE 派工介面,請選擇您的身分(師傅)登入</div>
        <button v-for="w in workers" :key="w.id" class="ml__worker" @click="selectWorker(w)">
          <span class="ml__avatar">{{ w.name.slice(0, 1) }}</span>
          <span><b>{{ w.name }}</b><small>{{ w.lineUserId }}</small></span>
          <oad-icon name="chevron-right" size="18"></oad-icon>
        </button>
        <div v-if="!workers.length" class="ml__empty">此店家尚無啟用的師傅,請先於後台「外包師傅」建立並綁定 LINE。</div>
      </div>
    </div>

    <!-- 聊天 -->
    <template v-else>
      <div ref="scroller" class="ml__chat oad-scroll">
        <div v-for="(m, i) in messages" :key="i" class="ml__row" :class="m.from === 'me' ? 'ml__row--me' : 'ml__row--sys'">
          <img v-if="m.from === 'sys'" src="/logo-mark.svg" class="ml__bubavatar" alt="" />
          <div class="ml__bubblewrap">
            <div v-if="m.text" class="ml__bubble" :class="m.from === 'me' ? 'ml__bubble--me' : 'ml__bubble--sys'">{{ m.text }}</div>
            <div v-if="m.photos && m.photos.length" class="ml__photos" :class="{ 'ml__photos--me': m.from === 'me' }">
              <img v-for="(p, j) in m.photos" :key="j" :src="p" class="ml__photo" alt="" />
            </div>
            <div v-if="m.cards" class="ml__cards">
              <div v-for="c in m.cards" :key="c.id" class="ml__card">
                <div class="ml__cardhead"><span class="mono">{{ c.orderNo }}</span><span class="ml__cardtag">待回報</span></div>
                <div class="ml__cardtitle">{{ c.service?.name }}</div>
                <div class="ml__cardrow"><oad-icon name="map-pin" size="13"></oad-icon>{{ c.site || '—' }}</div>
                <div class="ml__cardrow"><oad-icon name="calendar-clock" size="13"></oad-icon>{{ c.bookingDate?.slice(0,10) }} {{ c.startTime }}</div>
                <button class="ml__cardbtn" @click="quickReport(c)">回報此單完成</button>
              </div>
              <div v-if="!m.cards.length" class="ml__nocards">目前沒有指派給您的待回報任務 👍</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 輸入列 -->
      <div class="ml__input">
        <div v-if="pendingImages.length" class="ml__thumbs">
          <div v-for="(p, i) in pendingImages" :key="i" class="ml__thumb">
            <img :src="p" alt="" /><button class="ml__thumbx" @click="pendingImages.splice(i, 1)">×</button>
          </div>
        </div>
        <div class="ml__inputbar">
          <label class="ml__attach">
            <oad-icon name="camera" size="22"></oad-icon>
            <input type="file" accept="image/*" multiple style="display:none" @change="onPick" />
          </label>
          <input v-model="text" class="ml__field" placeholder="輸入訊息(可註明訂單編號)" @keyup.enter="send" />
          <button class="ml__send" :disabled="loading || (!text && !pendingImages.length)" @click="send"><oad-icon name="send" size="20"></oad-icon></button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, nextTick, onMounted } from 'vue';
import api, { TENANT_SLUG } from '../api';

const workers = ref([]);
const worker = ref(null);
const messages = ref([]);
const text = ref('');
const pendingImages = ref([]);
const loading = ref(false);
const scroller = ref(null);

onMounted(async () => {
  workers.value = (await api.get('/mock-line/workers', { params: { tenantSlug: TENANT_SLUG } })).data;
});

async function selectWorker(w) {
  worker.value = w;
  messages.value = [{ from: 'sys', text: `${w.name} 您好!我是派工小幫手。以下是指派給您、待回報完工的任務:` }];
  await loadTasks(true);
}

async function loadTasks(pushCards = false) {
  const { data } = await api.get('/mock-line/tasks', { params: { tenantSlug: TENANT_SLUG, lineUserId: worker.value.lineUserId } });
  if (pushCards) {
    messages.value.push({ from: 'sys', cards: data.pending || [] });
    messages.value.push({ from: 'sys', text: '完成後,請傳「訂單編號 + 完工照片」給我,例如:「B2026... 已完成」並附上現場照片,我就幫您結案 ✅' });
    scroll();
  }
  return data;
}

function quickReport(c) {
  text.value = `${c.orderNo} 已完成`;
}

async function onPick(e) {
  const files = Array.from(e.target.files || []);
  for (const f of files) pendingImages.value.push(await downscale(f));
  e.target.value = '';
}

function downscale(file, max = 720) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.7));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function send() {
  if (loading.value || (!text.value && !pendingImages.value.length)) return;
  const myText = text.value;
  const myImages = pendingImages.value.slice();
  messages.value.push({ from: 'me', text: myText, photos: myImages });
  text.value = '';
  pendingImages.value = [];
  scroll();
  loading.value = true;
  try {
    const { data } = await api.post('/mock-line/webhook', {
      tenantSlug: TENANT_SLUG,
      lineUserId: worker.value.lineUserId,
      text: myText,
      images: myImages,
    });
    messages.value.push({ from: 'sys', text: data.reply });
    scroll();
    if (data.ok) {
      const t = await loadTasks(false);
      messages.value.push({ from: 'sys', cards: t.pending || [] });
      scroll();
    }
  } catch (e) {
    messages.value.push({ from: 'sys', text: '系統忙線,請稍後再試。' });
  } finally {
    loading.value = false;
  }
}

function scroll() {
  nextTick(() => { if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight; });
}
</script>

<style scoped>
.ml { display: flex; flex-direction: column; height: 100vh; background: #8aa9cc; }
.ml__header { flex: none; height: 52px; background: #06C755; color: #fff; display: flex; align-items: center; gap: 8px; padding: 0 10px; }
.ml__back { border: none; background: none; color: #fff; display: inline-flex; cursor: pointer; }
.ml__title { font-weight: 700; font-size: 16px; }
.ml__pick { flex: 1; padding: 20px 16px; }
.ml__pickcard { background: #fff; border-radius: 14px; padding: 14px; }
.ml__pickhint { font-size: 13px; color: #5b635d; display: flex; align-items: center; gap: 6px; margin-bottom: 12px; }
.ml__worker { width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px 8px; border: none; background: none; border-top: 1px solid #eee; cursor: pointer; font: inherit; text-align: left; }
.ml__worker b { display: block; color: #161A18; } .ml__worker small { color: #8a918b; font-size: 12px; }
.ml__worker span:nth-child(2) { flex: 1; }
.ml__avatar { width: 40px; height: 40px; border-radius: 50%; background: #06C755; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; }
.ml__empty, .ml__nocards { color: #5b635d; font-size: 13px; padding: 10px; }
.ml__chat { flex: 1; overflow-y: auto; padding: 14px 12px; display: flex; flex-direction: column; gap: 10px; }
.ml__row { display: flex; gap: 8px; align-items: flex-end; max-width: 100%; }
.ml__row--me { flex-direction: row-reverse; }
.ml__bubavatar { width: 30px; height: 30px; flex: none; }
.ml__bubblewrap { display: flex; flex-direction: column; gap: 6px; max-width: 76%; }
.ml__row--me .ml__bubblewrap { align-items: flex-end; }
.ml__bubble { padding: 9px 12px; border-radius: 14px; font-size: 14px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
.ml__bubble--sys { background: #fff; color: #161A18; border-top-left-radius: 4px; }
.ml__bubble--me { background: #06C755; color: #fff; border-top-right-radius: 4px; }
.ml__photos { display: flex; flex-wrap: wrap; gap: 6px; }
.ml__photos--me { justify-content: flex-end; }
.ml__photo { width: 96px; height: 96px; object-fit: cover; border-radius: 10px; }
.ml__cards { display: flex; flex-direction: column; gap: 8px; }
.ml__card { background: #fff; border-radius: 12px; padding: 12px; width: 240px; box-shadow: 0 1px 2px rgba(0,0,0,0.1); }
.ml__cardhead { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #8a918b; }
.ml__cardtag { background: #FEF7E7; color: #A86706; border-radius: 999px; padding: 2px 8px; font-weight: 700; }
.ml__cardtitle { font-weight: 700; color: #161A18; margin: 6px 0; }
.ml__cardrow { display: flex; align-items: center; gap: 5px; font-size: 12px; color: #5b635d; margin-top: 3px; }
.ml__cardbtn { margin-top: 10px; width: 100%; border: none; background: #1B5E3A; color: #fff; border-radius: 8px; padding: 8px; font: inherit; font-weight: 700; cursor: pointer; }
.ml__input { flex: none; background: #f4f6f4; border-top: 1px solid #dcdfdc; padding: 8px 10px; }
.ml__thumbs { display: flex; gap: 6px; margin-bottom: 8px; }
.ml__thumb { position: relative; }
.ml__thumb img { width: 54px; height: 54px; object-fit: cover; border-radius: 8px; }
.ml__thumbx { position: absolute; top: -6px; right: -6px; width: 20px; height: 20px; border-radius: 50%; border: none; background: #161A18; color: #fff; cursor: pointer; line-height: 1; }
.ml__inputbar { display: flex; align-items: center; gap: 8px; }
.ml__attach { color: #5b635d; cursor: pointer; display: inline-flex; }
.ml__field { flex: 1; border: 1px solid #dcdfdc; border-radius: 999px; padding: 9px 14px; font: inherit; outline: none; background: #fff; }
.ml__send { border: none; background: #06C755; color: #fff; width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex: none; }
.ml__send:disabled { background: #b7c3b9; cursor: not-allowed; }
</style>
