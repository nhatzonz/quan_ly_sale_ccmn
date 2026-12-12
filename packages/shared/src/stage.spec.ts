import { describe, expect, it } from 'vitest';
import { getDealStage } from './stage.js';

const base = { status: 'DA_CHOT', commissionReceivedAt: null, paid: false, ctvTotal: 1_000_000 };

describe('getDealStage', () => {
  it('trạng thái chưa chốt / không chốt / bỏ cọc', () => {
    expect(getDealStage({ ...base, status: 'CHO_CHOT' })).toBe('CHO_CHOT');
    expect(getDealStage({ ...base, status: 'KHONG_CHOT' })).toBe('KHONG_CHOT');
    expect(getDealStage({ ...base, status: 'BO_COC', commissionReceivedAt: '2026-11-01' })).toBe('BO_COC');
  });

  it('3 bước sau khi chốt như file Excel', () => {
    expect(getDealStage(base)).toBe('CHO_NHAN_HH');
    expect(getDealStage({ ...base, commissionReceivedAt: '2026-11-25' })).toBe('CHUA_TRA_CTV');
    expect(getDealStage({ ...base, commissionReceivedAt: '2026-11-25', paid: true })).toBe('HOAN_TAT');
  });

  it('trả CTV trước khi nhận HH là ứng trước', () => {
    expect(getDealStage({ ...base, paid: true })).toBe('UNG_TRUOC');
  });

  it('phòng chủ nhóm không phải trả CTV: nhận HH là xong', () => {
    expect(getDealStage({ ...base, ctvTotal: 0 })).toBe('CHO_NHAN_HH');
    expect(getDealStage({ ...base, ctvTotal: 0, commissionReceivedAt: '2026-11-25' })).toBe('HOAN_TAT');
  });
});
