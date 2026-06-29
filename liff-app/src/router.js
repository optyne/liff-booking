import { createRouter, createWebHashHistory } from 'vue-router';
import { useSession } from './store';

const routes = [
  { path: '/login', component: () => import('./views/Login.vue') },
  { path: '/register', component: () => import('./views/Register.vue') },
  { path: '/mock-line', component: () => import('./views/MockLine.vue') },
  {
    path: '/',
    component: () => import('./components/Shell.vue'),
    children: [
      { path: '', component: () => import('./views/Home.vue'), meta: { nav: 'home' } },
      { path: 'booking', component: () => import('./views/Booking.vue'), meta: { title: '線上預約', back: true } },
      { path: 'orders', component: () => import('./views/Orders.vue'), meta: { title: '訂單查詢', nav: 'orders' } },
      { path: 'orders/:id', component: () => import('./views/OrderDetail.vue'), meta: { title: '訂單詳情', back: true } },
      { path: 'orders/:id/onsite', component: () => import('./views/Onsite.vue'), meta: { title: '現場簽收', back: true } },
      { path: 'me', component: () => import('./views/Member.vue'), meta: { title: '會員中心', nav: 'member' } },
    ],
  },
];

const router = createRouter({ history: createWebHashHistory(), routes });

router.beforeEach((to) => {
  const s = useSession();
  const open = ['/login', '/register', '/mock-line'];
  if (!open.includes(to.path) && !s.token) return '/login';
});

export default router;
