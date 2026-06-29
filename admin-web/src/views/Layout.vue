<template>
  <el-container style="height: 100vh">
    <el-aside width="210px" class="aside">
      <div class="brand">預約管理後台</div>
      <el-menu :default-active="$route.path" router :collapse="false" background-color="#001529" text-color="#cfd8dc" active-text-color="#fff">
        <el-menu-item v-for="m in menus" :key="m.path" :index="m.path" v-show="!m.perm || auth.can(m.perm)">
          {{ m.label }}
        </el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="header">
        <span>{{ auth.profile?.tenantSlug }} · {{ auth.profile?.role }}</span>
        <span>
          {{ auth.profile?.name }}
          <el-button link type="primary" @click="logout">登出</el-button>
        </span>
      </el-header>
      <el-main><router-view /></el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { useRouter } from 'vue-router';
import { useAuth } from '../store';

const auth = useAuth();
const router = useRouter();
const menus = [
  { path: '/bookings', label: '預約/訂單管理', perm: 'booking:view' },
  { path: '/workers', label: '外包師傅', perm: 'worker:view' },
  { path: '/services', label: '服務項目管理', perm: 'service:view' },
  { path: '/schedule', label: '班表時段設定', perm: 'schedule:view' },
  { path: '/members', label: '會員管理', perm: 'member:view' },
  { path: '/invoices', label: '發票作業', perm: 'invoice:view' },
  { path: '/announcements', label: '公告管理', perm: 'announcement:view' },
  { path: '/roles', label: '角色權限', perm: 'role:view' },
  { path: '/staff', label: '後台人員', perm: 'staff:view' },
  { path: '/settings', label: '系統設定', perm: 'content:view' },
];
function logout() {
  auth.logout();
  router.push('/login');
}
</script>

<style scoped>
.aside { background: #001529; }
.brand { color: #fff; font-size: 16px; font-weight: bold; padding: 18px; }
.header { display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #eee; }
</style>
