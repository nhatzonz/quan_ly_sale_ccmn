import { applyBps, bpsToPercent, formatVND, parseMoneyVN, percentToBps } from './money.js';

describe('parseMoneyVN', () => {
  it.each([
    ['6tr2', 6_200_000],
    ['2tr2 ', 2_200_000],
    ['5tr', 5_000_000],
    ['3tr', 3_000_000],
    ['6.2tr', 6_200_000],
    ['6,25 triệu', 6_250_000],
    ['6m2', 6_200_000],
    ['1tr3', 1_300_000],
    ['4.100.000đ/tháng', 4_100_000],
    ['4100000', 4_100_000],
    ['100k', 100_000],
    ['220k', 220_000],
    ['1,5k', 1_500],
  ])('%s -> %i', (text, expected) => {
    expect(parseMoneyVN(text)).toBe(expected);
  });

  it('số nhỏ hiểu là triệu khi bật tuỳ chọn (ô giá phòng)', () => {
    expect(parseMoneyVN('6.2', { smallNumberAsMillion: true })).toBe(6_200_000);
    expect(parseMoneyVN('5', { smallNumberAsMillion: true })).toBe(5_000_000);
    expect(parseMoneyVN('5')).toBe(5);
  });

  it('không đọc được thì trả null', () => {
    expect(parseMoneyVN('')).toBeNull();
    expect(parseMoneyVN(null)).toBeNull();
    expect(parseMoneyVN('thoả thuận')).toBeNull();
  });
});

describe('tỷ lệ và định dạng', () => {
  it('đổi % <-> phần vạn', () => {
    expect(percentToBps(40)).toBe(4000);
    expect(percentToBps(12.5)).toBe(1250);
    expect(bpsToPercent(5500)).toBe(55);
  });

  it('applyBps làm tròn về đồng', () => {
    expect(applyBps(2_300_000, 3500)).toBe(805_000);
    expect(applyBps(1_001, 5000)).toBe(501);
  });

  it('formatVND', () => {
    expect(formatVND(1_860_000)).toBe('1.860.000');
    expect(formatVND(null)).toBe('');
  });
});
