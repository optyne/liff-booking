import { createRouter, createWebHashHistory } from 'vue-router';
import { useAuth } from './store';

const routes = [
  { path: '/login', component: () => import('./views/Login.vue') },
  { path: '/platform', component: () => import('./views/Platform.vue') },
  {
    path: '/',
    component: () => import('./views/Layout.vue'),
    children: [
      { path: '', redirect: '/bookings' },
      { path: 'bookings', component: () => import('./views/Bookings.vue') },
      { path: 'workers', component: () => import('./views/Workers.vue') },
      { path: 'services', component: () => import('./views/Services.vue') },
      { path: 'members', component: () => import('./views/Members.vue') },
      { path: 'schedule', component: () => import('./views/Schedule.vue') },
      { path: 'invoices', component: () => import('./views/Invoices.vue') },
      { path: 'announcements', component: () => import('./views/Announcements.vue') },
      { path: 'roles', component: () => import('./views/Roles.vue') },
      { path: 'staff', component: () => import('./views/Staff.vue') },
      { path: 'settings', component: () => import('./views/Settings.vue') },
    ],
  },
];

const router = createRouter({ history: createWebHashHistory(), routes });

router.beforeEach((to) => {
  const auth = useAuth();
  if (to.path !== '/login' && !auth.token) return '/login';
});

export default router;
