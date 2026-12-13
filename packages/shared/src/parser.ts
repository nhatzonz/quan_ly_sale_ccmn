import { todayDateOnly } from './dates.js';
import { parseMoneyVN } from './money.js';
import { removeVietnameseAccents } from './text.js';

/** Kết quả tách tin nhắn form phòng của CTV */
export interface ParsedRoomMessage {
  roomCode: string | null;
  address: string | null;
  /** Quận/khu vực tìm thấy trong địa chỉ */
  area: string | null;
  priceText: string | null;
  price: number | null;
  /** SĐT khách đã chuẩn hoá (chỉ chữ số, bắt đầu bằng 0) */
  customerPhones: string[];
  customerName: string | null;
  viewTimeText: string | null;
  /** Ngày xem dạng yyyy-MM-dd */
  viewDate: string | null;
  /** Tên CTV ghi trong tin nhắn. Chỉ để tham khảo, không dùng để tự chọn CTV */
  ctvName: string | null;
  /** Các trường không tách được */
  missing: Array<'address' | 'price' | 'phone' | 'viewDate' | 'roomCode'>;
}

export interface ParseRoomMessageOptions {
  /** Ngày dùng để đoán năm khi tin nhắn chỉ ghi ngày/tháng. Mặc định hôm nay */
  referenceDate?: Date;
}

/** Quận/huyện Hà Nội, dùng để nhận ra khu vực trong địa chỉ */
export const HANOI_AREAS = [
  'Ba Đình', 'Hoàn Kiếm', 'Tây Hồ', 'Long Biên', 'Cầu Giấy', 'Đống Đa', 'Hai Bà Trưng',
  'Hoàng Mai', 'Thanh Xuân', 'Nam Từ Liêm', 'Bắc Từ Liêm', 'Hà Đông', 'Sơn Tây', 'Ba Vì',
  'Chương Mỹ', 'Đan Phượng', 'Đông Anh', 'Gia Lâm', 'Hoài Đức', 'Mê Linh', 'Mỹ Đức',
  'Phú Xuyên', 'Phúc Thọ', 'Quốc Oai', 'Sóc Sơn', 'Thạch Thất', 'Thanh Oai', 'Thanh Trì',
  'Thường Tín', 'Ứng Hòa',
];

type FieldKey = 'address' | 'price' | 'phone' | 'viewTime' | 'ctv' | 'roomCode' | 'roomCodeHeader' | 'area';

/** Nhận diện nhãn của một dòng, so sánh sau khi bỏ dấu */
const LABELS: Array<[RegExp, FieldKey]> = [
  [/^dia chi$/, 'address'],
  [/^gia( phong)?$/, 'price'],
  [/^(sdt|so dien thoai)( khach)?$/, 'phone'],
  [/^(thoi gian xem|ngay xem|tg xem)$/, 'viewTime'],
  [/^ctv$/, 'ctv'],
  [/^ma phong$/, 'roomCode'],
  [/^ma$/, 'roomCodeHeader'],
  [/^quan$/, 'area'],
];

/** Bỏ emoji, gạch đầu dòng và ký tự trang trí ở đầu dòng */
function stripLeadingDecoration(line: string): string {
  return line.replace(/^[^\p{L}\p{N}]+/u, '').trim();
}

/** Gộp khoảng trắng thừa */
function clean(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/** Tách "Nhãn : giá trị" thành cặp khoá và giá trị */
function splitLabel(line: string): [FieldKey, string] | null {
  const idx = line.indexOf(':');
  if (idx < 0) return null;
  const label = removeVietnameseAccents(line.slice(0, idx)).toLowerCase().replace(/\s+/g, ' ').trim();
  const value = line.slice(idx + 1);
  for (const [pattern, key] of LABELS) {
    if (pattern.test(label)) return [key, value];
  }
  return null;
}

/** Tìm quận trong địa chỉ, lấy quận xuất hiện cuối cùng */
export function detectArea(address: string): string | null {
  const explicit = address.match(/qu[aậ]n\s*:?\s*([^,\-–]+)$/i);
  const haystack = ` ${removeVietnameseAccents(address).toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  let best: { name: string; pos: number } | null = null;
  for (const name of HANOI_AREAS) {
    const needle = ` ${removeVietnameseAccents(name).toLowerCase()} `;
    const pos = haystack.lastIndexOf(needle);
    if (pos >= 0 && (!best || pos > best.pos)) best = { name, pos };
  }
  if (best) return best.name;
  return explicit ? clean(explicit[1]!) : null;
}

/** Chuẩn hoá SĐT: bỏ ký tự phân cách, thêm số 0 đầu nếu thiếu, đổi 84 thành 0 */
export function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length === 11) digits = `0${digits.slice(2)}`;
  if (digits.length === 9 && !digits.startsWith('0')) digits = `0${digits}`;
  return /^0\d{9,10}$/.test(digits) ? digits : null;
}

/** Tách các SĐT và tên khách từ giá trị dòng SĐT */
function parsePhoneLine(value: string): { phones: string[]; name: string | null } {
  const phones: string[] = [];
  let rest = value;
  for (const match of value.matchAll(/\+?\d[\d .-]{7,14}\d/g)) {
    const phone = normalizePhone(match[0]);
    if (phone) {
      phones.push(phone);
      rest = rest.replace(match[0], ' ');
    }
  }
  const name = clean(rest.replace(/[/|,;–—-]+/g, ' '));
  return { phones, name: name || null };
}

/** Định dạng ngày thành yyyy-MM-dd */
function toIsoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

/**
 * Lấy ngày xem từ chuỗi như "6h chiều 8/11", "16h30 nay 21/11", "21/11/2026".
 * Thiếu năm thì chọn năm làm ngày gần ngày tham chiếu nhất (xử lý giáp Tết, tháng 12 - tháng 1).
 */
export function parseViewDate(text: string, referenceDate: Date = new Date()): string | null {
  const refYear = referenceDate.getFullYear();
  const refTime = Date.UTC(refYear, referenceDate.getMonth(), referenceDate.getDate());
  // Lấy cụm ngày hợp lệ đầu tiên, bỏ qua giờ dạng "16.30"
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*(\d{2,4}))?(?!\d)/g)) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    if (m[3]) {
      const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      const iso = toIsoDate(year, month, day);
      if (iso) return iso;
      continue;
    }
    let best: { iso: string; diff: number } | null = null;
    for (const year of [refYear - 1, refYear, refYear + 1]) {
      const iso = toIsoDate(year, month, day);
      if (!iso) continue;
      const diff = Math.abs(Date.parse(iso) - refTime);
      if (!best || diff < best.diff) best = { iso, diff };
    }
    if (best) return best.iso;
  }
  return null;
}

/** Lấy mã phòng, bỏ emoji và tiền tố "Mã:" */
function cleanRoomCode(value: string): string | null {
  const code = stripLeadingDecoration(value).replace(/^m[aã]\s*:?\s*/i, '');
  return clean(code) || null;
}

/** Tách tin nhắn form phòng CTV gửi thành các trường */
export function parseRoomMessage(text: string, options: ParseRoomMessageOptions = {}): ParsedRoomMessage {
  const fields: Partial<Record<FieldKey, string>> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = stripLeadingDecoration(rawLine);
    if (!line) continue;
    const pair = splitLabel(line);
    if (pair && fields[pair[0]] === undefined) fields[pair[0]] = pair[1];
  }

  let address = fields.address ? clean(fields.address) : null;
  const explicitArea = fields.area ? clean(fields.area) : null;
  if (address && explicitArea) address = `${address} - Quận: ${explicitArea}`;
  const area = address ? detectArea(address) : explicitArea;

  const priceText = fields.price ? clean(fields.price) : null;
  const price = parseMoneyVN(priceText, { smallNumberAsMillion: true });

  const { phones, name } = fields.phone ? parsePhoneLine(fields.phone) : { phones: [], name: null };

  const viewTimeText = fields.viewTime ? clean(fields.viewTime) || null : null;
  const viewDate = viewTimeText ? parseViewDate(viewTimeText, options.referenceDate) : null;

  const roomCode =
    (fields.roomCode !== undefined ? cleanRoomCode(fields.roomCode) : null) ??
    (fields.roomCodeHeader !== undefined ? cleanRoomCode(fields.roomCodeHeader) : null);

  const result: ParsedRoomMessage = {
    roomCode,
    address,
    area,
    priceText,
    price,
    customerPhones: phones,
    customerName: name,
    viewTimeText,
    viewDate,
    ctvName: fields.ctv ? clean(fields.ctv) || null : null,
    missing: [],
  };
  if (!result.address) result.missing.push('address');
  if (result.price === null) result.missing.push('price');
  if (result.customerPhones.length === 0) result.missing.push('phone');
  if (!result.viewDate) result.missing.push('viewDate');
  if (!result.roomCode) result.missing.push('roomCode');
  return result;
}

/**
 * Ngày khách hẹn xem, đọc từ dòng "Thời gian xem". Tin không ghi ngày thì tính từ hôm nay:
 * "mai" = ngày mai, còn lại ("nay", chỉ ghi giờ, không có dòng thời gian) = hôm nay.
 */
export function guessViewingDate(text: string, now: Date = new Date()): string {
  const { viewTimeText, viewDate } = parseRoomMessage(text, { referenceDate: now });
  if (viewDate) return viewDate;
  const tomorrow = /\bmai\b/.test(removeVietnameseAccents(viewTimeText ?? '').toLowerCase());
  return todayDateOnly(tomorrow ? new Date(now.getTime() + 24 * 3600_000) : now);
}
