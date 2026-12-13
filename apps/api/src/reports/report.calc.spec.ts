import { type ReportDeal, summarizeByCtv } from './report.calc.js';

const CTVS = [
  { id: 1, name: 'Sinh', isOwner: false, active: true },
  { id: 2, name: 'Nhất', isOwner: true, active: true },
  { id: 3, name: 'Minh', isOwner: false, active: true },
  { id: 4, name: 'Cũ', isOwner: false, active: false },
];

/** Tạo phòng đã chốt */
function deal(over: Partial<ReportDeal>): ReportDeal {
  return {
    ctvId: 1,
    status: 'DA_CHOT',
    grossCommission: 0,
    ctvCommission: 0,
    ctvTotal: 0,
    profit: 0,
    received: false,
    paid: false,
    ...over,
  };
}

describe('summarizeByCtv', () => {
  // Sinh: phòng 007A đã thu chưa trả (1.620.000 / CTV 1.080.000), phòng 437 chưa thu (805.000 / 575.000),
  // phòng đã thu đã trả có thưởng 100k, một phòng bỏ cọc, một phòng chờ chốt
  const deals: ReportDeal[] = [
    deal({ grossCommission: 1_620_000, ctvCommission: 1_080_000, ctvTotal: 1_080_000, profit: 540_000, received: true }),
    deal({ grossCommission: 805_000, ctvCommission: 575_000, ctvTotal: 575_000, profit: 230_000 }),
    deal({
      grossCommission: 2_480_000,
      ctvCommission: 1_860_000,
      ctvTotal: 1_960_000,
      profit: 520_000,
      received: true,
      paid: true,
    }),
    deal({ status: 'BO_COC' }),
    deal({ status: 'CHO_CHOT' }),
    deal({ ctvId: 2, grossCommission: 990_000, profit: 990_000, received: true }),
  ];
  const { rows, totals } = summarizeByCtv(deals, CTVS);

  it('lãi đã thu / chờ thu tách đúng, không lẫn tiền của CTV (lỗi trong file Excel cũ)', () => {
    const sinh = rows.find((r) => r.ctvName === 'Sinh')!;
    expect(sinh.profitReceived).toBe(540_000 + 520_000);
    expect(sinh.profitPending).toBe(230_000);
    expect(sinh.profit).toBe(sinh.profitReceived + sinh.profitPending);
  });

  it('đã trả / còn nợ CTV và tiền đang giữ của CTV', () => {
    const sinh = rows.find((r) => r.ctvName === 'Sinh')!;
    expect(sinh.paid).toBe(1_960_000);
    expect(sinh.owed).toBe(1_080_000 + 575_000);
    expect(sinh.bonus).toBe(100_000);
    expect(totals.holdingForCtv).toBe(1_080_000);
    expect(sinh.grossReceived).toBe(1_620_000 + 2_480_000);
    expect(totals.grossReceived).toBe(1_620_000 + 2_480_000 + 990_000);
  });

  it('đếm trạng thái và tỷ lệ chốt (không tính phòng chờ chốt)', () => {
    const sinh = rows.find((r) => r.ctvName === 'Sinh')!;
    expect(sinh).toMatchObject({ totalDeals: 5, closed: 3, depositLost: 1, pending: 1 });
    expect(sinh.closeRate).toBe(0.75);
  });

  it('tổng cộng bằng tổng các dòng', () => {
    expect(totals.grossCommission).toBe(rows.reduce((s, r) => s + r.grossCommission, 0));
    expect(totals.profit).toBe(rows.reduce((s, r) => s + r.profit, 0));
  });

  it('thưởng ngoài: tăng phải trả, giảm lãi đã nhận; không đụng số của phòng và tiền công ty', () => {
    const withBonus = summarizeByCtv(deals, CTVS, [
      { ctvId: 1, amount: 1_300_000, paid: true },
      { ctvId: 1, amount: 200_000, paid: false },
      { ctvId: 4, amount: 50_000, paid: false },
    ]);
    const before = rows.find((r) => r.ctvName === 'Sinh')!;
    expect(withBonus.rows.find((r) => r.ctvName === 'Sinh')).toEqual({
      ...before,
      extraBonus: 1_500_000,
      ctvTotal: before.ctvTotal + 1_500_000,
      paid: before.paid + 1_300_000,
      owed: before.owed + 200_000,
      profit: before.profit - 1_500_000,
      profitReceived: before.profitReceived - 1_500_000,
    });
    expect(withBonus.totals.profit).toBe(withBonus.totals.profitReceived + withBonus.totals.profitPending);
    expect(withBonus.totals.ctvTotal).toBe(totals.ctvTotal + 1_550_000);
    // CTV đã nghỉ, không có phòng nhưng có thưởng thì vẫn hiện
    expect(withBonus.rows.map((r) => r.ctvName)).toContain('Cũ');
  });

  it('thưởng công ty: chỉ cộng vào lãi ở tổng, không đổi dòng CTV, HH và tiền trả CTV', () => {
    const r = summarizeByCtv(deals, CTVS, [], [
      { amount: 2_000_000, received: true },
      { amount: 500_000, received: false },
    ]);
    expect(r.rows).toEqual(rows);
    expect(r.totals).toEqual({
      ...totals,
      companyBonus: 2_500_000,
      companyBonusReceived: 2_000_000,
      profit: totals.profit + 2_500_000,
      profitReceived: totals.profitReceived + 2_000_000,
      profitPending: totals.profitPending + 500_000,
    });
  });

  it('CTV đang hoạt động chưa có phòng vẫn hiện; CTV đã nghỉ không có phòng thì ẩn; xếp theo HH giảm dần', () => {
    expect(rows.map((r) => r.ctvName)).toEqual(['Sinh', 'Nhất', 'Minh']);
  });
});
