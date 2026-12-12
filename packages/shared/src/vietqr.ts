import { removeVietnameseAccents } from './text.js';

/** Ngân hàng hay dùng và mã BIN theo NAPAS (dùng để tạo mã VietQR) */
export const BANKS: Array<{ name: string; bin: string; aliases: string[] }> = [
  { name: 'Vietcombank', bin: '970436', aliases: ['vcb', 'ngoai thuong'] },
  { name: 'VietinBank', bin: '970415', aliases: ['ctg', 'cong thuong'] },
  { name: 'BIDV', bin: '970418', aliases: ['dau tu va phat trien'] },
  { name: 'Agribank', bin: '970405', aliases: ['nong nghiep', 'vba'] },
  { name: 'Techcombank', bin: '970407', aliases: ['tcb', 'ky thuong'] },
  { name: 'MB Bank', bin: '970422', aliases: ['mb', 'mbbank', 'quan doi'] },
  { name: 'ACB', bin: '970416', aliases: ['a chau'] },
  { name: 'VPBank', bin: '970432', aliases: ['vpb', 'thinh vuong'] },
  { name: 'TPBank', bin: '970423', aliases: ['tpb', 'tien phong'] },
  { name: 'Sacombank', bin: '970403', aliases: ['stb', 'sai gon thuong tin'] },
  { name: 'VIB', bin: '970441', aliases: ['quoc te'] },
  { name: 'HDBank', bin: '970437', aliases: ['hdb'] },
  { name: 'SHB', bin: '970443', aliases: ['sai gon ha noi'] },
  { name: 'OCB', bin: '970448', aliases: ['phuong dong'] },
  { name: 'MSB', bin: '970426', aliases: ['hang hai', 'maritime'] },
  { name: 'SeABank', bin: '970440', aliases: ['dong nam a'] },
  { name: 'LPBank', bin: '970449', aliases: ['lienvietpostbank', 'lpb', 'loc phat'] },
  { name: 'Eximbank', bin: '970431', aliases: ['eib', 'xuat nhap khau'] },
  { name: 'Nam A Bank', bin: '970428', aliases: ['nam a', 'nab'] },
  { name: 'Cake by VPBank', bin: '546034', aliases: ['cake'] },
  { name: 'Timo', bin: '963388', aliases: ['timo by ban viet'] },
];

/** Chuẩn hoá tên ngân hàng để so khớp */
function key(s: string): string {
  return removeVietnameseAccents(s).toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Tìm mã BIN theo tên ngân hàng người dùng gõ. Không nhận ra thì null */
export function findBankBin(bankName: string | null | undefined): string | null {
  if (!bankName) return null;
  const k = key(bankName);
  if (/^\d{6}$/.test(k)) return k;
  for (const bank of BANKS) {
    if (key(bank.name) === k || bank.aliases.some((a) => key(a) === k)) return bank.bin;
  }
  for (const bank of BANKS) {
    if (k.includes(key(bank.name)) || key(bank.name).includes(k)) return bank.bin;
  }
  return null;
}

/** Ghép trường EMVCo: mã 2 số + độ dài 2 số + giá trị */
function tlv(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, '0')}${value}`;
}

/** CRC16-CCITT (poly 0x1021, khởi tạo 0xFFFF), dạng 4 ký tự hex in hoa */
export function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface VietQrInput {
  bin: string;
  accountNumber: string;
  /** Số tiền (đồng). Không truyền thì người chuyển tự nhập */
  amount?: number;
  /** Nội dung chuyển khoản, tự bỏ dấu, tối đa 50 ký tự */
  message?: string;
}

/**
 * Tạo chuỗi VietQR (chuẩn EMVCo của NAPAS) để vẽ mã QR ngay trên trình duyệt.
 * App ngân hàng quét sẽ điền sẵn người nhận, số tiền, nội dung.
 */
export function buildVietQrPayload(input: VietQrInput): string {
  const account = input.accountNumber.replace(/\s/g, '');
  const beneficiary = tlv('00', input.bin) + tlv('01', account);
  const merchant = tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA');
  const hasAmount = input.amount !== undefined && input.amount > 0;
  let payload = tlv('00', '01') + tlv('01', hasAmount ? '12' : '11') + tlv('38', merchant) + tlv('53', '704');
  if (hasAmount) payload += tlv('54', String(Math.round(input.amount!)));
  payload += tlv('58', 'VN');
  const message = input.message
    ? removeVietnameseAccents(input.message).replace(/[^A-Za-z0-9 .,-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50)
    : '';
  if (message) payload += tlv('62', tlv('08', message));
  payload += '6304';
  return payload + crc16Ccitt(payload);
}
