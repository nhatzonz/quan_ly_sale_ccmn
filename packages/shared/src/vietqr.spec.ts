import { buildVietQrPayload, crc16Ccitt, findBankBin } from './vietqr.js';
import { currentMonth, dateOnlyToDate, dateToDateOnly, monthRange } from './dates.js';

describe('VietQR', () => {
  it('CRC16-CCITT đúng chuẩn (chuỗi kiểm tra "123456789" = 29B1)', () => {
    expect(crc16Ccitt('123456789')).toBe('29B1');
  });

  it('nhận ra ngân hàng theo tên, viết tắt, không dấu', () => {
    expect(findBankBin('Vietcombank')).toBe('970436');
    expect(findBankBin('vcb')).toBe('970436');
    expect(findBankBin('MB Bank')).toBe('970422');
    expect(findBankBin('mbbank')).toBe('970422');
    expect(findBankBin('Techcombank ')).toBe('970407');
    expect(findBankBin('970418')).toBe('970418');
    expect(findBankBin('ngân hàng lạ')).toBeNull();
    expect(findBankBin(null)).toBeNull();
  });

  it('tạo chuỗi có số tiền, nội dung không dấu và CRC ở cuối', () => {
    const payload = buildVietQrPayload({
      bin: '970436',
      accountNumber: '0123456789',
      amount: 1_080_000,
      message: 'HH tháng 11 Sinh',
    });
    expect(payload.startsWith('000201010212')).toBe(true);
    expect(payload).toContain('0010A000000727');
    expect(payload).toContain('0006970436');
    expect(payload).toContain('01100123456789');
    expect(payload).toContain('54071080000');
    expect(payload).toContain('5303704');
    expect(payload).toContain('5802VN');
    expect(payload).toContain('0816HH thang 11 Sinh');
    const body = payload.slice(0, -4);
    expect(body.endsWith('6304')).toBe(true);
    expect(payload.slice(-4)).toBe(crc16Ccitt(body));
  });

  it('không có số tiền thì là mã tĩnh (11)', () => {
    expect(buildVietQrPayload({ bin: '970436', accountNumber: '01' }).startsWith('000201010211')).toBe(true);
  });
});

describe('dates', () => {
  it('khoảng tháng', () => {
    const r = monthRange('2026-12');
    expect(r.gte.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(r.lt.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('ngày <-> Date', () => {
    expect(dateToDateOnly(dateOnlyToDate('2026-11-24'))).toBe('2026-11-24');
  });

  it('tháng hiện tại theo giờ Việt Nam', () => {
    // 31/12/2026 20:00 UTC = 01/01/2027 03:00 giờ VN
    expect(currentMonth(new Date('2026-12-31T20:00:00Z'))).toBe('2027-01');
  });
});
