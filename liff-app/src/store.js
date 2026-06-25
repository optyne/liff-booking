import { defineStore } from 'pinia';

export const useSession = defineStore('session', {
  state: () => ({
    token: localStorage.getItem('member_token') || '',
    member: JSON.parse(localStorage.getItem('member') || 'null'),
  }),
  actions: {
    setSession(token, member) {
      this.token = token;
      this.member = member;
      localStorage.setItem('member_token', token);
      localStorage.setItem('member', JSON.stringify(member));
    },
    logout() {
      this.token = '';
      this.member = null;
      localStorage.removeItem('member_token');
      localStorage.removeItem('member');
    },
  },
});
