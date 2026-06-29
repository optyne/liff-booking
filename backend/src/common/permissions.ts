// 後台功能模組權限鍵。角色 (Role.permissions) 存這些字串的陣列。
// 規則:`module:action`,action = view | edit。* 代表全部。
export const PERMISSIONS = {
  ROLE_VIEW: 'role:view',
  ROLE_EDIT: 'role:edit',
  STAFF_VIEW: 'staff:view',
  STAFF_EDIT: 'staff:edit',
  MEMBER_VIEW: 'member:view',
  MEMBER_EDIT: 'member:edit',
  SERVICE_VIEW: 'service:view',
  SERVICE_EDIT: 'service:edit',
  SCHEDULE_VIEW: 'schedule:view',
  SCHEDULE_EDIT: 'schedule:edit',
  BOOKING_VIEW: 'booking:view',
  BOOKING_EDIT: 'booking:edit',
  WORKER_VIEW: 'worker:view',
  WORKER_EDIT: 'worker:edit',
  INVOICE_VIEW: 'invoice:view',
  INVOICE_EDIT: 'invoice:edit',
  ANNOUNCEMENT_VIEW: 'announcement:view',
  ANNOUNCEMENT_EDIT: 'announcement:edit',
  CONTENT_VIEW: 'content:view',
  CONTENT_EDIT: 'content:edit',
  INTEGRATION_VIEW: 'integration:view',
  INTEGRATION_EDIT: 'integration:edit',
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// 內建「管理員」角色:全部權限
export const ALL_PERMISSIONS: string[] = Object.values(PERMISSIONS);

// 權限模組清單(供後台角色設定畫面列舉)
export const PERMISSION_MODULES = [
  { key: 'role', label: '角色權限管理' },
  { key: 'staff', label: '後台人員管理' },
  { key: 'member', label: '會員管理' },
  { key: 'service', label: '服務項目管理' },
  { key: 'schedule', label: '班表時段設定' },
  { key: 'booking', label: '預約/訂單管理' },
  { key: 'worker', label: '外包師傅管理' },
  { key: 'invoice', label: '發票作業' },
  { key: 'announcement', label: '公告管理' },
  { key: 'content', label: '前台內容設定' },
  { key: 'integration', label: '第三方串接設定' },
];

// 判斷某組權限是否擁有指定權限(支援 * 與 module:* 萬用)
export function hasPermission(owned: string[], required: string): boolean {
  if (!required) return true;
  if (owned.includes('*')) return true;
  if (owned.includes(required)) return true;
  const [mod] = required.split(':');
  return owned.includes(`${mod}:*`);
}
