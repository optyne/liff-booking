// 後台清單分頁工具。前端傳 page(1 起)/ pageSize,回傳 { items, total, page, pageSize }。
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export function pageParams(page?: string | number, pageSize?: string | number) {
  const p = Math.max(1, Number(page) || 1);
  const size = Math.min(100, Math.max(1, Number(pageSize) || 20));
  return { page: p, pageSize: size, skip: (p - 1) * size, take: size };
}

export function paginated<T>(items: T[], total: number, page: number, pageSize: number): Paginated<T> {
  return { items, total, page, pageSize };
}
