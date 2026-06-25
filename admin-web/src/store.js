import { defineStore } from 'pinia';

export const useAuth = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('admin_token') || '',
    profile: JSON.parse(localStorage.getItem('admin_profile') || 'null'),
  }),
  getters: {
    permissions: (s) => s.profile?.permissions || [],
    isPlatform: (s) => s.profile?.kind === 'platform',
  },
  actions: {
    setSession(token, profile) {
      this.token = token;
      this.profile = profile;
      localStorage.setItem('admin_token', token);
      localStorage.setItem('admin_profile', JSON.stringify(profile));
    },
    can(perm) {
      const p = this.permissions;
      return p.includes('*') || p.includes(perm) || p.includes(perm.split(':')[0] + ':*');
    },
    logout() {
      this.token = '';
      this.profile = null;
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_profile');
    },
  },
});
