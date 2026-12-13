import type { INestApplication } from '@nestjs/common';
import ExcelJS from 'exceljs';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, loginAdmin } from './helpers.js';

/** Tạo file Excel giống cấu trúc sheet "Danh sách phòng" cũ (SĐT giả) */
async function buildOldWorkbook(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Danh sách phòng');
  ws.addRow(['QUẢN LÝ PHÒNG & HOA HỒNG CTV']);
  ws.addRow([
    'STT', 'CTV', 'THÔNG TIN PHÒNG', 'KHÁCH ĐÃ\nCHỐT CHƯA', 'HOA HỒNG CTV', '% HOA HỒNG', 'HOA HỒNG\nNHẬN VỀ',
    'ĐÃ NHẬN\nHOA HỒNG', ' CHUYỂN HH CTV', 'GHI CHÚ', 'THƯỞNG', '% TRỪ',
  ]);
  const msg = (addr: string, price: string, phone: string, date: string) =>
    `🏆TL21House🏆\n☘️Địa chỉ : ${addr}\n☘️Giá : ${price}\n☘️Sdt khách : ${phone}\n☘️Thời gian xem : ${date}\n☘️CTV : Nhất\n☘️MÃ PHÒNG : 524`;
  ws.addRow([1, 'Phong', msg('số 48 ngõ 445 lạc long quân, quận tây hồ', '6tr2', '0911000001', 'sáng 7/11'), 'Đã chốt', null, 0.3, null, 'Đã nhận', 'Đã chuyển', 'fix giá', '100k']);
  ws.addRow([2, 'Nhất', msg('Ngõ 66 Hồ Tùng Mậu - Cầu Giấy', '3tr', '0911000002', 'Xem luôn'), 'Đã chốt', null, 0.3, null, 'Đã nhận', 'Đã chuyển']);
  ws.addRow([3, 'Bích', msg('105 Đình Thôn, Nam Từ Liêm', '5tr2', '0911000003', '16h ngày 11/11'), 'Đã chốt', null, 0.4]);
  ws.addRow([4, 'Bích', msg('ngõ 5', 'thoả thuận', '0911000004', '12/11'), 'Chưa chốt']);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe('Phòng, thanh toán, báo cáo, cổng CTV, nhập Excel (e2e)', () => {
  let app: INestApplication<App>;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ app, cleanup } = await createTestApp());
  }, 60_000);

  afterAll(async () => {
    await cleanup?.();
  });

  it('nghiệp vụ chính', async () => {
    const admin = await loginAdmin(app);
    const sinh = (await admin.post('/api/ctvs').send({ name: 'Sinh' }).expect(201)).body;
    const owner = (await admin.post('/api/ctvs').send({ name: 'Nhất', isOwner: true }).expect(201)).body;

    // Thêm phòng: % trừ mặc định 10%, thưởng 100k
    const deal = (
      await admin
        .post('/api/deals')
        .send({
          ctvId: sinh.id,
          status: 'DA_CHOT',
          address: 'Số 34 ngõ 146 Phan Kế Bính',
          area: 'Ba Đình',
          price: 6_200_000,
          rateBps: 4000,
          bonus: 100_000,
          viewDate: '2026-11-21',
          customerPhone: '090 000 0001',
          rawMessage: 'Địa chỉ: Số 34 ngõ 146 Phan Kế Bính',
        })
        .expect(201)
    ).body;
    expect(deal).toMatchObject({
      deductionBps: 1000,
      grossCommission: 2_480_000,
      ctvCommission: 1_860_000,
      ctvTotal: 1_960_000,
      profit: 520_000,
      customerPhone: '0900000001',
      payout: null,
    });

    // Phòng của chủ nhóm: không có HH CTV
    const ownerDeal = (
      await admin
        .post('/api/deals')
        .send({ ctvId: owner.id, status: 'DA_CHOT', address: 'Mễ Trì', price: 3_300_000, rateBps: 3000, viewDate: '2026-11-21' })
        .expect(201)
    ).body;
    expect(ownerDeal).toMatchObject({ ctvCommission: 0, profit: 990_000 });

    // Phòng bỏ cọc: tiền = 0, vẫn giữ thông tin
    const lost = (
      await admin
        .post('/api/deals')
        .send({ ctvId: sinh.id, status: 'BO_COC', address: 'Đê La Thành', price: 5_000_000, rateBps: 3000, viewDate: '2026-11-22' })
        .expect(201)
    ).body;
    expect(lost).toMatchObject({ grossCommission: 0, ctvTotal: 0, address: 'Đê La Thành' });

    // Cảnh báo trùng khách
    const dup = await admin.get('/api/deals/duplicates?phone=0900000001').expect(200);
    expect(dup.body).toHaveLength(1);

    // Danh sách tháng 11, tìm không dấu
    const list = await admin.get('/api/deals?month=2026-11').expect(200);
    expect(list.body.totals).toMatchObject({ count: 3, closedCount: 2, grossCommission: 3_470_000, bonus: 100_000 });
    expect((await admin.get('/api/deals?month=2026-11&search=phan ke binh').expect(200)).body.total).toBe(1);
    expect((await admin.get('/api/deals?month=2026-12').expect(200)).body.total).toBe(0);

    // Tiến độ: số đếm theo từng giai đoạn và lọc theo giai đoạn
    expect(list.body.stageCounts).toMatchObject({ CHO_NHAN_HH: 2, BO_COC: 1, HOAN_TAT: 0 });
    expect(list.body.items.find((d: { id: number }) => d.id === deal.id).stage).toBe('CHO_NHAN_HH');
    expect((await admin.get('/api/deals?month=2026-11&stage=BO_COC').expect(200)).body.total).toBe(1);

    // Đánh dấu đã thu HH
    const bulk = await admin
      .post('/api/deals/bulk')
      .send({ ids: [deal.id, lost.id], action: 'MARK_RECEIVED', date: '2026-11-25' })
      .expect(200);
    expect(bulk.body.updated).toBe(1);
    expect(bulk.body.skipped).toEqual([{ id: lost.id, reason: 'Phòng chưa chốt' }]);

    // Thanh toán: CTV đang được nợ
    const outstanding = await admin.get('/api/payouts/outstanding').expect(200);
    expect(outstanding.body).toEqual([expect.objectContaining({ ctvId: sinh.id, amount: 1_960_000, receivedAmount: 1_960_000 })]);
    await admin.post('/api/payouts').send({ ctvId: sinh.id, dealIds: [ownerDeal.id], paidAt: '2026-11-30' }).expect(400);
    const payout = (
      await admin.post('/api/payouts').send({ ctvId: sinh.id, dealIds: [deal.id], paidAt: '2026-11-30' }).expect(201)
    ).body;
    expect(payout).toMatchObject({ amount: 1_960_000, dealCount: 1, paidAt: '2026-11-30' });
    const afterPay = (await admin.get('/api/deals?month=2026-11&stage=HOAN_TAT,CHUA_TRA_CTV').expect(200)).body;
    expect(afterPay.items.map((d: { id: number; stage: string }) => [d.id, d.stage])).toContainEqual([deal.id, 'HOAN_TAT']);

    // Đã thanh toán: không sửa tiền / trạng thái được, sửa ghi chú thì được
    await admin.patch(`/api/deals/${deal.id}`).send({ price: 7_000_000 }).expect(409);
    await admin.patch(`/api/deals/${deal.id}`).send({ status: 'BO_COC' }).expect(409);
    await admin.delete(`/api/deals/${deal.id}`).expect(409);
    await admin.patch(`/api/deals/${deal.id}`).send({ note: 'lộc nhất 100k', internalNote: 'Khách khó tính' }).expect(200);
    // Sửa trường khác không làm mất ghi chú nội bộ; admin tìm được theo ghi chú nội bộ
    const noted = (await admin.patch(`/api/deals/${deal.id}`).send({ customerName: 'Lan' }).expect(200)).body;
    expect(noted).toMatchObject({ note: 'lộc nhất 100k', internalNote: 'Khách khó tính' });
    const found = (await admin.get('/api/deals').query({ search: 'kho tinh' }).expect(200)).body;
    expect(found.items.map((d: { id: number }) => d.id)).toEqual([deal.id]);

    // Dashboard tháng 11
    const dash = (await admin.get('/api/reports/dashboard?month=2026-11').expect(200)).body;
    expect(dash.totals).toMatchObject({
      grossCommission: 3_470_000,
      ctvTotal: 1_960_000,
      paid: 1_960_000,
      owed: 0,
      profit: 1_510_000,
      grossReceived: 2_480_000,
      profitReceived: 520_000,
      profitPending: 990_000,
      depositLost: 1,
    });

    // Lịch sử tiền: theo ngày nhận / ngày trả, mới nhất lên đầu
    const money = (await admin.get('/api/reports/money-history?month=2026-11').expect(200)).body;
    expect(money).toMatchObject({ received: 2_480_000, paid: 1_960_000 });
    expect(money.items).toEqual([
      expect.objectContaining({ type: 'PAID', id: payout.id, date: '2026-11-30', amount: 1_960_000, ctvName: 'Sinh' }),
      expect.objectContaining({ type: 'RECEIVED', id: deal.id, date: '2026-11-25', amount: 2_480_000 }),
    ]);
    expect(money.items[0].deals).toEqual([expect.objectContaining({ id: deal.id, amount: 1_960_000 })]);
    expect((await admin.get('/api/reports/money-history?month=2026-12').expect(200)).body.items).toEqual([]);

    // Xuất Excel
    const xlsx = await admin.get('/api/reports/export/deals?month=2026-11').buffer(true).expect(200);
    expect(xlsx.headers['content-type']).toContain('spreadsheetml');
    await admin.get('/api/reports/export/summary?month=2026-11').expect(200);

    // Cổng CTV: chỉ thấy trường được phép, không bao giờ thấy tiền của chủ nhóm
    const cred = (await admin.post(`/api/ctvs/${sinh.id}/account`).send({ username: 'sinh' }).expect(201)).body;
    const ctv = request.agent(app.getHttpServer());
    await ctv.post('/api/auth/login').send({ username: 'sinh', password: cred.password }).expect(200);
    await ctv.post('/api/auth/change-password').send({ currentPassword: cred.password, newPassword: 'ctv-moi-12345' }).expect(200);
    const view = (await ctv.get('/api/me/overview?month=2026-11').expect(200)).body;
    expect(view.summary).toMatchObject({ dealCount: 2, closedCount: 1, depositLostCount: 1, ctvTotal: 1_960_000, paid: 1_960_000, unpaid: 0, unpaidAllTime: 0 });
    const seen = view.deals.find((d: { id: number }) => d.id === deal.id);
    expect(seen).toMatchObject({ ctvCommission: 1_860_000, bonus: 100_000, paid: true, paidAt: '2026-11-30', note: 'lộc nhất 100k' });
    // Ghi chú nội bộ không được lọt ra ở bất kỳ đâu trong dữ liệu CTV nhận
    expect(JSON.stringify(view)).not.toContain('Khách khó tính');
    expect(seen.form).toBe('Địa chỉ: Số 34 ngõ 146 Phan Kế Bính');
    for (const secret of ['grossCommission', 'profit', 'rateBps', 'deductionBps', 'customerPhone', 'rawMessage', 'internalNote']) {
      expect(seen).not.toHaveProperty(secret);
    }
    expect(view.deals.some((d: { id: number }) => d.id === ownerDeal.id)).toBe(false);
    await ctv.get('/api/deals').expect(403);
    await ctv.get('/api/reports/money-history').expect(403);
    await ctv.get(`/api/ctvs/${owner.id}/portal-preview`).expect(403);

    // Admin tắt quyền xem HH cho riêng CTV này
    const policy = (await admin.get(`/api/ctvs/${sinh.id}/view-policy`).expect(200)).body;
    expect(policy.custom).toBe(false);
    await admin
      .put(`/api/ctvs/${sinh.id}/view-policy`)
      .send({ ...policy.policy, showCtvCommission: false, showCustomerPhone: true, showNote: false })
      .expect(200);
    const view2 = (await ctv.get('/api/me/overview?month=2026-11').expect(200)).body;
    const seen2 = view2.deals.find((d: { id: number }) => d.id === deal.id);
    expect(seen2).not.toHaveProperty('ctvCommission');
    expect(seen2).not.toHaveProperty('note');
    expect(seen2).toMatchObject({ customerPhone: '0900000001', bonus: 100_000, ctvTotal: 100_000 });
    expect(view2.summary).not.toHaveProperty('ctvCommission');
    // Xem như CTV từ phía admin ra đúng dữ liệu CTV thấy
    expect((await admin.get(`/api/ctvs/${sinh.id}/portal-preview?month=2026-11`).expect(200)).body).toEqual(view2);

    // Thưởng ngoài: tính theo tháng thưởng, trừ lãi; ngày chuyển sang tháng sau vẫn giữ tháng thưởng
    await admin.put(`/api/ctvs/${sinh.id}/view-policy`).send(policy.policy).expect(200);
    const bonusBody = { ctvId: sinh.id, month: '2026-11', amount: 1_300_000, note: 'Thưởng KPI tháng 11' };
    await admin.post('/api/extra-bonuses').send({ ...bonusBody, ctvId: owner.id }).expect(400);
    await admin.post('/api/extra-bonuses').send({ ...bonusBody, amount: 0 }).expect(400);
    await ctv.get('/api/extra-bonuses').expect(403);
    const paidBonus = (await admin.post('/api/extra-bonuses').send({ ...bonusBody, paidAt: '2026-12-13' }).expect(201)).body;
    const dueBonus = (await admin.post('/api/extra-bonuses').send({ ...bonusBody, amount: 200_000, note: '' }).expect(201)).body;
    expect(paidBonus).toMatchObject({ month: '2026-11', paidAt: '2026-12-13' });
    expect(dueBonus).toMatchObject({ payoutId: null, paidAt: null, note: null });
    expect((await admin.get('/api/reports/dashboard?month=2026-11').expect(200)).body.totals).toMatchObject({
      grossCommission: 3_470_000,
      bonus: 100_000,
      extraBonus: 1_500_000,
      ctvTotal: 3_460_000,
      paid: 3_260_000,
      owed: 200_000,
      profit: 10_000,
      profitReceived: -980_000,
      profitPending: 990_000,
    });
    const dec = (await admin.get('/api/reports/money-history?month=2026-12').expect(200)).body;
    expect(dec).toMatchObject({ paid: 1_300_000, items: [{ deals: [], bonuses: [{ id: paidBonus.id, amount: 1_300_000 }] }] });
    const view3 = (await ctv.get('/api/me/overview?month=2026-11').expect(200)).body;
    expect(view3.summary).toMatchObject({ extraBonus: 1_500_000, ctvTotal: 3_460_000, paid: 3_260_000, unpaid: 200_000, unpaidAllTime: 200_000 });
    expect(view3.extraBonuses).toContainEqual({ id: paidBonus.id, amount: 1_300_000, note: 'Thưởng KPI tháng 11', paid: true, paidAt: '2026-12-13' });

    // Đã chuyển thì khoá tiền, chỉ sửa ghi chú; không xoá được
    const { month: bMonth, amount: bAmount, paidAt: bPaidAt } = paidBonus;
    await admin.patch(`/api/extra-bonuses/${paidBonus.id}`).send({ month: bMonth, amount: 1, paidAt: bPaidAt }).expect(409);
    await admin.patch(`/api/extra-bonuses/${paidBonus.id}`).send({ month: bMonth, amount: bAmount, paidAt: null }).expect(409);
    await admin.patch(`/api/extra-bonuses/${paidBonus.id}`).send({ month: bMonth, amount: bAmount, paidAt: bPaidAt, note: 'KPI' }).expect(200);
    await admin.delete(`/api/extra-bonuses/${paidBonus.id}`).expect(409);

    // Trả khoản chưa chuyển chung chỗ với phòng, rồi huỷ để quay lại chưa chuyển
    expect((await admin.get('/api/payouts/outstanding').expect(200)).body).toEqual([
      expect.objectContaining({ ctvId: sinh.id, dealCount: 0, bonusCount: 1, amount: 200_000, receivedAmount: 200_000 }),
    ]);
    await admin.post('/api/payouts').send({ ctvId: sinh.id, paidAt: '2026-12-14' }).expect(400);
    const bonusPay = (await admin.post('/api/payouts').send({ ctvId: sinh.id, extraBonusIds: [dueBonus.id], paidAt: '2026-12-14' }).expect(201)).body;
    expect(bonusPay).toMatchObject({ amount: 200_000, dealCount: 0, bonusCount: 1 });
    await admin.post('/api/payouts').send({ ctvId: sinh.id, extraBonusIds: [dueBonus.id], paidAt: '2026-12-14' }).expect(400);
    await admin.delete(`/api/payouts/${bonusPay.id}`).expect(204);
    await admin.delete(`/api/payouts/${paidBonus.payoutId}`).expect(204);
    expect((await admin.get('/api/extra-bonuses?month=2026-11&paid=no').expect(200)).body).toHaveLength(2);
    await admin.delete(`/api/extra-bonuses/${paidBonus.id}`).expect(204);
    await admin.delete(`/api/extra-bonuses/${dueBonus.id}`).expect(204);

    // Thưởng công ty: cộng vào lãi của tháng thưởng, lịch sử theo ngày nhận; sửa, xoá tự do; CTV không gọi được
    const before = (await admin.get('/api/reports/dashboard?month=2026-11').expect(200)).body;
    const co = { month: '2026-11', amount: 2_000_000, note: 'Thưởng doanh số' };
    await admin.post('/api/company-bonuses').send({ ...co, amount: 0 }).expect(400);
    await ctv.get('/api/company-bonuses?month=2026-11').expect(403);
    const coBonus = (await admin.post('/api/company-bonuses').send(co).expect(201)).body;
    expect(coBonus).toMatchObject({ amount: 2_000_000, receivedAt: null });
    const pendingDash = (await admin.get('/api/reports/dashboard?month=2026-11').expect(200)).body;
    expect(pendingDash.rows).toEqual(before.rows);
    expect(pendingDash.totals).toEqual({
      ...before.totals,
      companyBonus: 2_000_000,
      profit: before.totals.profit + 2_000_000,
      profitPending: before.totals.profitPending + 2_000_000,
    });
    await admin.put(`/api/company-bonuses/${coBonus.id}`).send({ ...co, receivedAt: '2026-12-13' }).expect(200);
    expect((await admin.get('/api/reports/dashboard?month=2026-11').expect(200)).body.totals).toMatchObject({
      companyBonusReceived: 2_000_000,
      profitReceived: before.totals.profitReceived + 2_000_000,
      profitPending: before.totals.profitPending,
    });
    expect((await admin.get('/api/reports/money-history?month=2026-12').expect(200)).body).toMatchObject({
      received: 2_000_000,
      items: [{ type: 'COMPANY_BONUS', date: '2026-12-13', bonuses: [{ month: '2026-11' }] }],
    });
    await admin.get('/api/reports/export/summary?month=2026-11').expect(200);
    expect(JSON.stringify((await ctv.get('/api/me/overview?month=2026-11').expect(200)).body)).not.toContain('doanh số');
    await admin.delete(`/api/company-bonuses/${coBonus.id}`).expect(204);
    await admin.delete(`/api/company-bonuses/${coBonus.id}`).expect(404);

    // Khách hẹn xem: ai dùng của người đấy (admin cũng không thấy của CTV), không đụng tới phòng và báo cáo
    const calm = (await admin.get('/api/reports/dashboard?month=2026-11').expect(200)).body;
    await request(app.getHttpServer()).get('/api/viewings').expect(401);
    await ctv.post('/api/viewings').send({ rawMessage: '  ' }).expect(400);
    const viewing = (
      await ctv.post('/api/viewings').send({ rawMessage: 'Địa chỉ: 12 Láng\nThời gian xem: 3h chiều 20/11/2026', note: 'Gọi trước' }).expect(201)
    ).body;
    expect(viewing).toEqual({ id: viewing.id, rawMessage: 'Địa chỉ: 12 Láng\nThời gian xem: 3h chiều 20/11/2026', note: 'Gọi trước', viewDate: '2026-11-20' });
    const mine = (await admin.post('/api/viewings').send({ rawMessage: 'Khách của admin' }).expect(201)).body;
    expect((await ctv.get('/api/viewings').expect(200)).body).toEqual([viewing]);
    expect((await admin.get('/api/viewings').expect(200)).body).toEqual([mine]);
    await admin.put(`/api/viewings/${viewing.id}`).send({ rawMessage: 'x' }).expect(404);
    await admin.delete(`/api/viewings/${viewing.id}`).expect(404);
    await ctv.delete(`/api/viewings/${mine.id}`).expect(404);
    const moved = (await ctv.put(`/api/viewings/${viewing.id}`).send({ rawMessage: 'Thời gian xem: 21/11/2026' }).expect(200)).body;
    expect(moved).toMatchObject({ note: null, viewDate: '2026-11-21' });
    expect((await admin.get('/api/reports/dashboard?month=2026-11').expect(200)).body).toEqual(calm);
    await ctv.delete(`/api/viewings/${viewing.id}`).expect(204);
    expect((await ctv.get('/api/viewings').expect(200)).body).toEqual([]);

    // Huỷ đợt thanh toán: phòng trở lại chưa trả
    await admin.delete(`/api/payouts/${payout.id}`).expect(204);
    expect((await admin.get(`/api/deals/${deal.id}`).expect(200)).body.payout).toBeNull();
    expect((await admin.get('/api/reports/money-history?month=2026-11').expect(200)).body.paid).toBe(0);

    // Xoá CTV: báo cáo vẫn có dòng của CTV này, tổng phải trả khớp tổng các dòng
    await admin.delete(`/api/ctvs/${sinh.id}`).expect(204);
    const report = (await admin.get('/api/reports/dashboard?month=2026-11').expect(200)).body;
    expect(report.rows.find((r: { ctvId: number }) => r.ctvId === sinh.id)).toMatchObject({
      active: false,
      ctvCommission: 1_860_000,
      bonus: 100_000,
      ctvTotal: 1_960_000,
      paid: 0,
      owed: 1_960_000,
    });
    expect(report.totals.ctvTotal).toBe(1_960_000);
  });

  it('nhập Excel cũ: xem trước, nhập, nhập lại không trùng', async () => {
    const admin = await loginAdmin(app).catch(async () => {
      // Admin đã đổi mật khẩu ở test trước
      const a = request.agent(app.getHttpServer());
      await a.post('/api/auth/login').send({ username: 'admin', password: 'mat-khau-moi-1' }).expect(200);
      return a;
    });
    const file = await buildOldWorkbook();
    const send = (dryRun: boolean) =>
      admin
        .post('/api/import/excel')
        .field('fallbackDate', '2026-11-01')
        .field('ownerName', 'Nhất')
        .field('dryRun', String(dryRun))
        .attach('file', file, 'hoa-hong.xlsx');

    const preview = (await send(true).expect(200)).body;
    expect(preview).toMatchObject({ dryRun: true, okCount: 3, errorCount: 1, imported: 0 });
    expect(preview.newCtvNames).toEqual(['Phong', 'Bích']);
    const phong = preview.rows.find((r: { ctvName: string }) => r.ctvName === 'Phong');
    expect(phong).toMatchObject({ price: 6_200_000, rateBps: 3000, bonus: 100_000, grossCommission: 1_860_000, ctvCommission: 1_240_000, received: true, transferred: true });
    const nhat = preview.rows.find((r: { ctvName: string }) => r.ctvName === 'Nhất');
    expect(nhat).toMatchObject({ ctvCommission: 0, viewDate: '2026-11-01', viewDateGuessed: true });
    expect(preview.rows.find((r: { row: number }) => r.row === 6).message).toContain('giá');

    const done = (await send(false).expect(200)).body;
    expect(done).toMatchObject({ imported: 3, payoutsCreated: 1 });
    const again = (await send(false).expect(200)).body;
    expect(again).toMatchObject({ imported: 0, duplicateCount: 3 });

    const ctvs = (await admin.get('/api/ctvs').expect(200)).body as Array<{ name: string; isOwner: boolean }>;
    expect(ctvs.filter((c) => c.isOwner).map((c) => c.name)).toEqual(['Nhất']);
  });
});
