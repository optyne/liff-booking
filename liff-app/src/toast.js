import { defineStore } from 'pinia';

// 簡易全域 toast(取代 Vant),搭配 ToastHost 顯示 oad-toast
export const useToast = defineStore('toast', {
  state: () => ({ visible: false, msg: '', type: 'success', icon: 'check-circle', _t: null }),
  actions: {
    show(msg, type = 'success') {
      const icon = type === 'danger' ? 'alert-circle' : type === 'warning' ? 'alert-triangle' : 'check-circle';
      this.msg = msg;
      this.type = type;
      this.icon = icon;
      this.visible = true;
      if (this._t) clearTimeout(this._t);
      this._t = setTimeout(() => (this.visible = false), 2400);
    },
    success(msg) { this.show(msg, 'success'); },
    error(msg) { this.show(msg, 'danger'); },
    warning(msg) { this.show(msg, 'warning'); },
  },
});
