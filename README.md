# NVN HOME: quản lý CTV sale trọ & hoa hồng

Web quản trị thay cho file Google Sheet "Hoa hồng phòng nhóm": quản lý CTV, phòng khách xem / chốt, hoa hồng nhận từ công ty, thưởng, trả tiền CTV và báo cáo theo tháng. CTV có trang riêng trên điện thoại để xem phòng và tiền của mình.

## Cấu trúc

```
apps/api/         NestJS 12 + Prisma 7 + SQLite   (cổng 3000, mọi route dưới /api)
  data/app.db     DB test dùng chung giữa các máy (có trên git)
  prisma/         schema.prisma và các migration
apps/web/         React 19 + Vite 8 + Ant Design 6 (cổng 5173 khi dev)
packages/shared/  Dùng chung cho api và web:
                  - commission.ts  hàm tính hoa hồng (nguồn duy nhất)
                  - stage.ts       tiến độ phòng: chờ chốt → chờ nhận HH → chưa trả CTV → hoàn tất
                  - parser.ts      tách tin nhắn form phòng CTV gửi
                  - money.ts       đọc tiền kiểu "6tr2", "500k", "4.100.000đ"
                  - schemas.ts     kiểm tra dữ liệu (zod), api và form dùng chung
docs/DEPLOY.md    Đưa lên VPS (PM2, Caddy, HTTPS, sao lưu)
```

## Chạy trên máy mới (clone từ git)

Cần Node.js 22 trở lên.

```bash
npm install
cp apps/api/.env.example apps/api/.env   # rồi sửa giá trị, xem bảng dưới
npm run db:generate -w @ccmn/api         # sinh Prisma client (không có trên git)
npm run db:deploy                        # cập nhật DB lên migration mới nhất, không xoá dữ liệu
npm run dev                              # chạy shared + api + web
```

Mở http://localhost:5173 và đăng nhập bằng tài khoản admin **đang có trong `apps/api/data/app.db`**.

`apps/api/.env`:

| Biến | Ghi chú |
|---|---|
| `DATABASE_URL` | Giữ `"file:./data/app.db"` để dùng DB có sẵn |
| `JWT_SECRET` | Chuỗi ngẫu nhiên ≥ 32 ký tự. **Dùng cùng giá trị với máy cũ**: mật khẩu tạm của CTV được mã hoá bằng khoá này, khác khoá thì không xem lại được (bấm "Đặt lại mật khẩu" để tạo mới) |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Chỉ dùng khi DB **chưa có** admin. DB có sẵn thì bỏ qua |
| `SESSION_DAYS` | Số ngày giữ đăng nhập, mặc định `30` |
| `PORT` | `3000` |
| `COOKIE_SECURE` | `false` khi chạy local, `true` khi chạy sau HTTPS |

Quên mật khẩu admin: `npm run admin:reset -- <mật khẩu tạm>`.

### Bắt đầu với DB trống

Xoá (hoặc đổi tên) `apps/api/data/app.db` rồi chạy `npm run db:deploy`. Lần chạy API đầu tiên sẽ tạo admin theo `ADMIN_USERNAME` / `ADMIN_PASSWORD`, đăng nhập lần đầu phải đổi mật khẩu.

## Cập nhật trên máy đã cài

**Dừng phần mềm trước** (đang chạy thì DB bị khoá, `db:deploy` báo "database is locked"), rồi chạy ở thư mục gốc:

```bash
git pull
npm install
npm run db:generate -w @ccmn/api
npm run db:deploy
npm run dev
```

`app.db` nằm trên git và git không gộp được hai bản DB. Chỉ nhập liệu trên một máy tại một thời điểm: xong thì commit và push, máy kia pull về rồi mới nhập tiếp.

## Trước khi commit / push

- **Dừng API** trước khi commit. SQLite chạy chế độ WAL: khi API đang chạy, dữ liệu mới có thể còn nằm trong `app.db-wal` (file này không lên git). Dừng API xong `app.db-wal` về 0 byte là đủ dữ liệu.
- `app.db` chứa SĐT khách và mật khẩu đã băm của các tài khoản. Repo công khai thì ai cũng tải được, nên chỉ để dữ liệu test.
- Không đưa lên git: `.env`, `node_modules`, `dist`, Prisma client sinh tự động, file Excel (`*.xlsx`, `*.xls`), thư mục `/data/` ở gốc, `backups/`. Xem `.gitignore`.

## Trước khi nhập dữ liệu khách thật

1. Chuyển repo sang **riêng tư (private)**: GitHub → Settings → General → Danger Zone → Change visibility.
2. Đổi mật khẩu admin và mọi tài khoản CTV, vì mật khẩu đã băm từng nằm trên repo công khai.
3. Các bản `app.db` cũ vẫn còn trong lịch sử git. Chuyển sang riêng tư không thu hồi được bản người khác đã tải về.

## Lệnh hay dùng

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy dev cả 3 phần |
| `npm test` | Test package dùng chung, api và e2e (DB tạm, không đụng `app.db`) |
| `npm run test:e2e -w @ccmn/api` | Chỉ test e2e |
| `npm run db:generate -w @ccmn/api` | Sinh lại Prisma client sau khi pull schema mới |
| `npm run db:deploy` | Áp migration mới vào DB (sau khi pull code có migration mới) |
| `npm run db:migrate` | Tạo migration sau khi sửa `schema.prisma` |
| `npm run db:studio` | Xem / sửa dữ liệu bằng Prisma Studio |
| `npm run db:backup` | Sao lưu DB vào `apps/api/backups`, giữ 30 bản |
| `npm run build` | Build cả 3 phần |
| `npm start` | Chạy bản đã build: API phục vụ luôn giao diện ở cổng 3000 |
| `npm run admin:reset -- <mật khẩu tạm>` | Đặt lại mật khẩu admin |

## Chức năng

| Trang | Việc |
|---|---|
| Phòng (trang mặc định) | Danh sách phòng theo tháng; tìm kiếm và lọc (tháng, CTV) trên header; tab theo tiến độ; thêm / sửa phòng ở trang riêng, dán tin nhắn CTV để tự điền; menu ⋮: sao chép tin gốc, khách chốt, đã nhận tiền công ty, đã chuyển tiền CTV, xoá; chọn nhiều phòng để làm hàng loạt; xuất Excel |
| Khách hẹn xem | Sổ ghi nhớ riêng: dán tin nhắn form phòng và ghi chú, xếp theo ngày xem (hôm nay, sắp tới, đã qua), gọi hoặc nhắn Zalo cho khách, xong thì xoá. Admin và từng CTV có sổ riêng, không ai thấy của người khác, kể cả admin. Không liên quan tới phòng, tiền, báo cáo. Ngày lấy từ dòng "Thời gian xem"; không ghi ngày thì tính là hôm nay, ghi "mai" thì là ngày mai |
| Tổng quan | 3 nhóm số liệu tháng, mỗi nhóm 3 ô: công ty trả (tổng, đã nhận, chưa nhận; kèm số phòng đã chốt), trả CTV (tổng, đã trả, còn nợ; kèm HH, thưởng phòng, thưởng ngoài), lãi (tổng, đã nhận, chưa nhận); bấm thẻ Công ty trả mở chi tiết từng phòng đã nhận hay chưa và thêm / sửa thưởng công ty; bấm thẻ Trả CTV mở báo cáo chi tiết: hoa hồng, thưởng phòng, thưởng ngoài, tổng phải trả, đã trả, còn nợ theo từng CTV và từng khoản; thêm / sửa thưởng ngoài ở báo cáo này; số liệu theo CTV (đã chốt, tổng nhận về, HH, thưởng, đã trả, còn nợ); xuất Excel tổng hợp |
| Trả tiền CTV | CTV đang được nợ bao nhiêu, trả được ngay bao nhiêu (công ty đã trả); chọn phòng và thưởng ngoài để trả (mặc định chỉ phòng đã nhận HH và thưởng ngoài); mã VietQR; tin đối soát; lịch sử và huỷ đợt trả |
| Thưởng CTV, Thưởng công ty | Danh sách khoản thưởng của tháng, tổng, đã chuyển / nhận hay chưa; thêm, sửa, xoá. Điện thoại: trong mục "Thêm" |
| Lịch sử tiền | Từng ngày trong tháng đã nhận hoa hồng phòng nào, đã trả CTV nào bao nhiêu; tổng nhận, tổng trả và phần còn lại. Tính theo ngày nhận / ngày trả, không theo ngày xem phòng |
| Cộng tác viên | Thêm / sửa ở trang riêng; tạo tài khoản; tài khoản chưa đổi mật khẩu lần đầu hiện mật khẩu tạm để gửi lại; quyền xem riêng; "Xem như CTV" |
| Nhập Excel cũ | Xem trước rồi mới ghi; nhập lại cùng file không bị trùng |
| Cài đặt | % trừ mặc định, quyền xem mặc định của CTV |
| Trang CTV (điện thoại) | Theo tháng: tổng được nhận, đã nhận, chưa nhận; bấm vào khối tiền để xem ngày nào nhận tiền phòng nào, hoa hồng và thưởng bao nhiêu; từng phòng kèm tiền và đã nhận hay chưa, bấm để xem nguyên form đã gửi (có nút sao chép), gọi hoặc nhắn Zalo cho khách, ghi chú, trạng thái, hoa hồng và thưởng; lịch sử nhận tiền. Chỉ phòng và tiền của chính mình, chỉ những phần admin cho xem |

Tháng đang xem dùng chung cho mọi trang và được nhớ trên máy (localStorage) tới khi đăng xuất. Đang xem tháng hiện tại thì sang tháng mới tự chuyển theo.

Trên điện thoại: thanh điều hướng dưới cùng (Phòng, Tổng quan, Khách hẹn, CTV, Thêm); Trả tiền CTV, đổi mật khẩu và đăng xuất nằm trong mục "Thêm".

Phòng đã trả tiền cho CTV bị khoá: không đổi được CTV, trạng thái, tiền và không xoá được. Muốn sửa thì huỷ đợt trả ở trang Trả tiền CTV.

## Quy tắc tính tiền

- Tiền lưu số nguyên (đồng), tỷ lệ lưu phần vạn (40% = 4000).
- Chỉ phòng **Đã chốt** mới tính tiền. Chờ chốt, Không chốt, **Bỏ cọc**: mọi khoản = 0 nhưng vẫn giữ thông tin.
- HH nhận về = giá × %gốc. HH CTV = giá × (%gốc − %trừ). Chủ nhóm không nhận HH CTV.
- Tổng trả CTV = HH CTV + thưởng. Lãi = HH nhận về − tổng trả CTV.
- Thưởng công ty (`CompanyBonus`): công ty thưởng chủ nhóm, tính vào tháng admin chọn (không theo ngày nhận). Cộng vào tiền công ty trả và lãi của tháng, không thuộc CTV nào, CTV không thấy. Sửa, xoá tự do.
- Thưởng ngoài (`ExtraBonus`): thưởng riêng cho CTV, không gắn với phòng, tính vào tháng admin chọn (không theo ngày chuyển). Cộng vào tổng trả CTV của tháng, trừ vào lãi và lãi đã nhận của tháng (kể cả chưa chuyển, vì không chờ tiền công ty). Đã chuyển = thuộc một đợt trả, khi đó khoá số tiền; CTV đọc được ghi chú.
- Tháng tính theo **ngày xem phòng**.
- Đã nhận tiền công ty: lưu ngày nhận (`commissionReceivedAt`). Đã trả CTV: phòng thuộc một đợt trả (`payoutId`).
- "Khách fix 200k", "lộc 100k"... chỉ là ghi chú, không tự trừ.
- Phòng có hai ghi chú: **Ghi chú** (`note`) CTV của phòng đọc được, tắt ở quyền xem "Ghi chú"; **Ghi chú nội bộ** (`internalNote`) chỉ admin thấy, không có quyền nào mở cho CTV. Cột ghi chú khi nhập Excel vào Ghi chú thường.

## Chuyển sang MySQL

Schema không dùng enum, kiểu riêng hay hàm ngày riêng của SQLite. Khi cần:

1. `schema.prisma`: đổi `provider = "sqlite"` thành `"mysql"`.
2. Cài `@prisma/adapter-mariadb`, thay `PrismaBetterSqlite3` trong `apps/api/src/prisma/prisma.service.ts`.
3. `DATABASE_URL="mysql://user:pass@host:3306/ten_db"`, xoá thư mục `prisma/migrations`, chạy `npm run db:migrate`.
4. Chuyển dữ liệu cũ bằng script xuất/nhập (viết khi cần).

## Bảo mật

- Phiên đăng nhập lưu trong cookie httpOnly, sameSite=lax. Chạy sau HTTPS thì đặt `COOKIE_SECURE=true`.
- Sai mật khẩu 5 lần: khoá tạm 15 phút. Đổi / đặt lại mật khẩu, khoá tài khoản: các phiên cũ mất hiệu lực ngay.
- Mật khẩu tạm của CTV lưu mã hoá (AES-256-GCM, khoá suy từ `JWT_SECRET`), chỉ admin xem được, tự xoá khi CTV đổi mật khẩu.
- CTV chỉ gọi được API của chính mình; API admin trả 403.
