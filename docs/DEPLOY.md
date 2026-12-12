# Đưa NVN HOME lên mạng

Web chạy thành **một tiến trình Node** (API phục vụ luôn giao diện đã build) và **một file DB SQLite**. Cách dưới đây dùng một VPS Ubuntu nhỏ (1 CPU, 1 GB RAM là đủ), PM2 giữ app chạy, Caddy lo HTTPS tự động.

## 1. Chuẩn bị máy chủ

```bash
# Node.js 22 trở lên
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs build-essential
sudo npm install -g pm2

# Caddy (HTTPS tự động)
sudo apt-get install -y caddy
```

Trỏ tên miền (ví dụ `nvnhome.vn`) về IP của VPS bằng bản ghi A.

## 2. Cài app

```bash
cd /opt
sudo mkdir nvnhome && sudo chown $USER nvnhome
# chép mã nguồn vào /opt/nvnhome (git clone hoặc scp), KHÔNG chép node_modules, .env, data/
cd /opt/nvnhome
npm ci
cp apps/api/.env.example apps/api/.env
nano apps/api/.env
```

Trong `apps/api/.env`:

| Biến | Giá trị |
|---|---|
| `DATABASE_URL` | `"file:./data/app.db"` |
| `JWT_SECRET` | chuỗi ngẫu nhiên: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `ADMIN_PASSWORD` | mật khẩu tạm, đăng nhập lần đầu sẽ phải đổi |
| `COOKIE_SECURE` | `true` (vì chạy sau HTTPS) |
| `PORT` | `3000` |

```bash
npm run build        # build shared, api, web
npm run db:deploy    # tạo / cập nhật bảng
pm2 start npm --name nvnhome -- start
pm2 save && pm2 startup   # tự chạy lại khi khởi động máy
```

Kiểm tra: `curl http://localhost:3000/api/health` trả `{"ok":true}`.

## 3. HTTPS với Caddy

`/etc/caddy/Caddyfile`:

```
nvnhome.vn {
    encode gzip
    reverse_proxy localhost:3000
}
```

```bash
sudo systemctl reload caddy
```

Mở `https://nvnhome.vn`, đăng nhập `admin` và đổi mật khẩu.

Chỉ mở cổng 80, 443 (và 22 cho SSH). Cổng 3000 không cần mở ra ngoài:

```bash
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

## 4. Sao lưu

```bash
npm run db:backup    # tạo apps/api/backups/app-YYYY-MM-DD_HHmm.db, giữ 30 bản mới nhất
```

Chạy tự động 2 giờ sáng mỗi ngày (`crontab -e`):

```
0 2 * * * cd /opt/nvnhome && /usr/bin/npm run db:backup >> /var/log/nvnhome-backup.log 2>&1
```

Nên chép thư mục `backups/` ra nơi khác (Google Drive bằng `rclone`, hoặc tải về máy) mỗi tuần: hỏng VPS thì bản sao lưu nằm cùng máy cũng mất.

**Khôi phục**: dừng app, chép bản sao lưu đè lên DB, chạy lại.

```bash
pm2 stop nvnhome
cp apps/api/backups/app-2026-12-11_0200.db apps/api/data/app.db
rm -f apps/api/data/app.db-wal apps/api/data/app.db-shm
pm2 start nvnhome
```

## 5. Cập nhật phiên bản mới

```bash
cd /opt/nvnhome
npm run db:backup          # luôn sao lưu trước
# chép mã nguồn mới vào
npm ci
npm run build
npm run db:deploy          # áp dụng thay đổi bảng nếu có
pm2 restart nvnhome
```

## 6. Chạy thử trên máy trong mạng LAN (không cần VPS)

```bash
npm run build
npm run db:deploy
npm start
```

Mở `http://<IP máy tính>:3000` từ điện thoại cùng wifi. Để `COOKIE_SECURE=false` khi không có HTTPS. Cách này chỉ để thử: máy tắt là web tắt.

## Lỗi hay gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Đăng nhập xong vẫn quay lại trang đăng nhập | Đang mở bằng `http://` mà `COOKIE_SECURE=true`. Mở bằng `https://` hoặc đặt `false` khi thử nội bộ. |
| `JWT_SECRET phải dài tối thiểu 32 ký tự` | Tạo lại chuỗi theo lệnh ở bước 2. |
| `SQLITE_BUSY` | Hiếm gặp; chỉ chạy **một** tiến trình app trên một file DB (không dùng PM2 cluster). |
| Quên mật khẩu admin | Trên máy chủ: `npm run admin:reset -- <mật khẩu tạm>`, rồi đăng nhập và đổi mật khẩu. |
