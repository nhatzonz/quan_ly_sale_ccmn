/** Bỏ dấu tiếng Việt, đổi đ/Đ thành d/D */
export function removeVietnameseAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/**
 * Chuẩn hoá chuỗi để tìm kiếm: bỏ dấu, chữ thường, gộp khoảng trắng.
 * Lưu kết quả vào cột tìm kiếm riêng để LIKE chạy giống nhau trên SQLite và MySQL.
 */
export function normalizeSearchText(...parts: Array<string | null | undefined>): string {
  return removeVietnameseAccents(parts.filter(Boolean).join(' '))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Gợi ý tên đăng nhập từ tên CTV: "Anh Vũ" -> "anhvu" */
export function suggestUsername(name: string): string {
  return removeVietnameseAccents(name)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 30);
}
