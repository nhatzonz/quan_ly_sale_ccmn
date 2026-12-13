import { detectArea, guessViewingDate, normalizePhone, parseRoomMessage, parseViewDate } from './parser.js';

/**
 * Mẫu tin nhắn lấy theo định dạng thật trong file Excel tháng 11/2026.
 * SĐT và tên khách đã được thay bằng dữ liệu giả.
 */
const REF = new Date(2026, 11, 11); // 11/12/2026

const MSG_STYLE_1 = `🏆TL21House🏆
☘️Địa chỉ : số 20 ngõ 38/23/15 xuân la - tây hồ
☘️Giá : 4tr6
☘️Sdt khách : 0900000001
☘️Thời gian xem : 2r chiều 3/11
☘️CTV : Nhất
☘️MÃ PHÒNG : 524`;

const MSG_HEADER_CODE = `🏆🏆 🏆 Mã: 074
☘️Địa chỉ :Số 5 ngõ 14 Nhật Tảo, Đông Ngạc - Quận: Bắc Từ Liêm
☘️Giá :4.100.000đ/tháng
☘️Sdt khách : 0900000002/như ý
☘️Thời gian xem : 6h chiều 8/11
☘️CTV : Nhất
☘️MÃ PHÒNG : 🏆 Mã: 074`;

const MSG_STYLE_2 = `TL21House 🏆

☘️ Địa chỉ: Số nhà 34 ngõ 146 Phan Kế Bính – Ba Đình
☘️ Giá: 6tr2
☘️ SĐT khách: 900000003 – Khách Ngoại
☘️ Thời gian xem:
☘️ CTV: Nhất
☘️ MÃ PHÒNG: 847`;

const MSG_AREA_LINE = `TL21House 🏆

☘️ Địa chỉ:   SN 2A ngõ 27 Nghĩa Đô
 • Quận: Cầu Giấy
☘️ Giá: 2tr3
☘️ SĐT khách:0900000004
☘️ Thời gian xem: 24/11
☘️ CTV: Nhất
☘️ MÃ PHÒNG: 437`;

const MSG_MULTI_PHONE = `TL21House 🏆

☘️ Địa chỉ:   NHÀ 6B NGÁCH 3 NGÕ 442 ÂU CƠ - Quận: Tây Hồ
☘️ Giá: 4tr
☘️ SĐT khách:090.0000.005/ 090 000 0006/ thuy
☘️ Thời gian xem: 28/11
☘️ CTV: Nhất
☘️ MÃ PHÒNG: 334`;

const MSG_NO_DATE = `🏆TL21House🏆
☘️Địa chỉ : Ngõ 66 Hồ Tùng Mậu (đối diện TMU) - Cầu Giấy
☘️Giá : 3tr
☘️Sdt khách : 0900000007
☘️Thời gian xem : Xem luôn
☘️CTV : Nhất
☘️MÃ PHÒNG : 626`;

describe('parseRoomMessage', () => {
  it('mẫu "Địa chỉ :" có khoảng trắng trước dấu hai chấm', () => {
    const r = parseRoomMessage(MSG_STYLE_1, { referenceDate: REF });
    expect(r).toMatchObject({
      roomCode: '524',
      address: 'số 20 ngõ 38/23/15 xuân la - tây hồ',
      area: 'Tây Hồ',
      priceText: '4tr6',
      price: 4_600_000,
      customerPhones: ['0900000001'],
      customerName: null,
      viewTimeText: '2r chiều 3/11',
      viewDate: '2026-11-03',
      ctvName: 'Nhất',
      missing: [],
    });
  });

  it('mã phòng ở dòng tiêu đề, giá dạng 4.100.000đ/tháng, tên khách sau dấu /', () => {
    const r = parseRoomMessage(MSG_HEADER_CODE, { referenceDate: REF });
    expect(r.roomCode).toBe('074');
    expect(r.price).toBe(4_100_000);
    expect(r.area).toBe('Bắc Từ Liêm');
    expect(r.customerPhones).toEqual(['0900000002']);
    expect(r.customerName).toBe('như ý');
    expect(r.viewDate).toBe('2026-11-08');
  });

  it('SĐT thiếu số 0 đầu, thời gian xem để trống', () => {
    const r = parseRoomMessage(MSG_STYLE_2, { referenceDate: REF });
    expect(r.customerPhones).toEqual(['0900000003']);
    expect(r.customerName).toBe('Khách Ngoại');
    expect(r.area).toBe('Ba Đình');
    expect(r.viewDate).toBeNull();
    expect(r.missing).toEqual(['viewDate']);
  });

  it('quận nằm ở dòng riêng "• Quận:"', () => {
    const r = parseRoomMessage(MSG_AREA_LINE, { referenceDate: REF });
    expect(r.address).toBe('SN 2A ngõ 27 Nghĩa Đô - Quận: Cầu Giấy');
    expect(r.area).toBe('Cầu Giấy');
    expect(r.viewDate).toBe('2026-11-24');
  });

  it('nhiều SĐT có dấu chấm và khoảng trắng', () => {
    const r = parseRoomMessage(MSG_MULTI_PHONE, { referenceDate: REF });
    expect(r.customerPhones).toEqual(['0900000005', '0900000006']);
    expect(r.customerName).toBe('thuy');
    expect(r.area).toBe('Tây Hồ');
  });

  it('"Xem luôn" không có ngày', () => {
    const r = parseRoomMessage(MSG_NO_DATE, { referenceDate: REF });
    expect(r.viewTimeText).toBe('Xem luôn');
    expect(r.viewDate).toBeNull();
    expect(r.area).toBe('Cầu Giấy');
  });

  it('chuỗi không phải tin nhắn form thì báo thiếu mọi trường', () => {
    const r = parseRoomMessage('xin chào', { referenceDate: REF });
    expect(r.missing).toEqual(['address', 'price', 'phone', 'viewDate', 'roomCode']);
  });
});

describe('parseViewDate', () => {
  it.each([
    ['16h ngày 11/11', '2026-11-11'],
    ['16h30 nay 21/11', '2026-11-21'],
    ['24/11  trưa', '2026-11-24'],
    ['16.30 ngày 21/11', '2026-11-21'],
    ['5/1/2027', '2027-01-05'],
    ['5-1-27', '2027-01-05'],
  ])('%s -> %s', (text, expected) => {
    expect(parseViewDate(text, REF)).toBe(expected);
  });

  it('giáp năm: ngày 3/1 xem từ tháng 12 thì hiểu là năm sau', () => {
    expect(parseViewDate('3/1', REF)).toBe('2027-01-03');
  });

  it('ngày không tồn tại trả null', () => {
    expect(parseViewDate('31/2', REF)).toBeNull();
  });
});

describe('detectArea và normalizePhone', () => {
  it('nhận quận không có chữ "Quận"', () => {
    expect(detectArea('Tòa nhà 105 Đình Thôn, Mỹ Đình, Nam Từ Liêm')).toBe('Nam Từ Liêm');
    expect(detectArea('lạc long quân, phường xuân la, quận tây hồ')).toBe('Tây Hồ');
    expect(detectArea('ngõ 5 phố gì đó')).toBeNull();
  });

  it('chuẩn hoá SĐT', () => {
    expect(normalizePhone('090 000 0001')).toBe('0900000001');
    expect(normalizePhone('84900000001')).toBe('0900000001');
    expect(normalizePhone('12345')).toBeNull();
  });
});

describe('guessViewingDate', () => {
  // 13/12/2026 lúc 20h giờ Việt Nam
  const now = new Date('2026-12-13T13:00:00Z');
  it.each([
    ['Thời gian xem: 2r chiều 15/12', '2026-12-15'],
    ['Thời gian xem: 9h sáng 2/1', '2027-01-02'],
    ['Thời gian xem: 16h30 nay', '2026-12-13'],
    ['Thời gian xem: 9h sáng mai', '2026-12-14'],
    ['Địa chỉ: 34/2 Hoàng Mai\nGiá: 4tr', '2026-12-13'],
    ['khách tên Mai hẹn 3h', '2026-12-13'],
  ])('%s', (text, expected) => {
    expect(guessViewingDate(text, now)).toBe(expected);
  });
});
