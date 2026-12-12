-- Mật khẩu tạm (mã hoá) để admin xem lại khi CTV chưa đổi mật khẩu lần đầu
ALTER TABLE "User" ADD COLUMN "tempPasswordEnc" TEXT;
