// 訂單狀態 → 標籤與配色(對應 oadpiz design tokens)
export const STATUS = {
  PENDING: { label: '待確認', bg: 'var(--status-pending-bg)', fg: 'var(--status-pending-fg)', dot: 'var(--status-pending-dot)' },
  CONFIRMED: { label: '已確認', bg: 'var(--status-confirmed-bg)', fg: 'var(--status-confirmed-fg)', dot: 'var(--status-confirmed-dot)' },
  COMPLETED: { label: '已完成', bg: 'var(--status-completed-bg)', fg: 'var(--status-completed-fg)', dot: 'var(--status-completed-dot)' },
  CANCELLED: { label: '已取消', bg: 'var(--status-cancelled-bg)', fg: 'var(--status-cancelled-fg)', dot: 'var(--status-cancelled-dot)' },
};
export function statusMeta(s) { return STATUS[s] || STATUS.PENDING; }
