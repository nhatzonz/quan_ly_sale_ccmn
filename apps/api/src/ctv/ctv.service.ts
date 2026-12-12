import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AccountCredentialsDto,
  type CreateAccountInput,
  ctvCreateSchema,
  type CtvDto,
  normalizeSearchText,
} from '@ccmn/shared';
import type { z } from 'zod';
import { hashPassword, generateTempPassword } from '../auth/password.js';
import { encryptTempPassword, decryptTempPassword } from '../auth/temp-password.js';
import { ActivityLogService } from '../common/activity-log.service.js';
import { AppConfig } from '../config/app-config.js';
import type { Ctv, User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Dữ liệu CTV sau khi qua schema (đã chuẩn hoá chuỗi rỗng thành null) */
export type CtvCreateData = z.output<typeof ctvCreateSchema>;
export type CtvUpdateData = Partial<CtvCreateData>;

export interface CtvListQuery {
  search?: string;
  active?: boolean;
}

/** Quản lý CTV và tài khoản đăng nhập của CTV */
@Injectable()
export class CtvService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogService,
    private readonly config: AppConfig,
  ) {}

  /** Danh sách CTV chưa xoá: chủ nhóm lên đầu, rồi CTV đang hoạt động, theo tên */
  async list(query: CtvListQuery = {}): Promise<CtvDto[]> {
    const search = query.search ? normalizeSearchText(query.search) : '';
    const rows = await this.prisma.ctv.findMany({
      where: {
        deletedAt: null,
        ...(query.active === undefined ? {} : { active: query.active }),
        ...(search ? { searchText: { contains: search } } : {}),
      },
      include: { user: true },
      orderBy: [{ isOwner: 'desc' }, { active: 'desc' }, { name: 'asc' }],
    });
    return rows.map((c) => toCtvDto(c, this.config.jwtSecret));
  }

  /** Chi tiết một CTV */
  async get(id: number): Promise<CtvDto> {
    return toCtvDto(await this.findOrThrow(id), this.config.jwtSecret);
  }

  /** Thêm CTV */
  async create(data: CtvCreateData, userId: number): Promise<CtvDto> {
    await this.assertNameAvailable(data.name);
    const ctv = await this.prisma.$transaction(async (tx) => {
      if (data.isOwner) await tx.ctv.updateMany({ where: { isOwner: true }, data: { isOwner: false } });
      return tx.ctv.create({ data: { ...data, searchText: buildSearchText(data) }, include: { user: true } });
    });
    await this.activity.log({ userId, action: 'CREATE_CTV', entity: 'Ctv', entityId: ctv.id, detail: data });
    return toCtvDto(ctv, this.config.jwtSecret);
  }

  /** Sửa CTV. Khoá CTV thì tài khoản của CTV cũng bị đăng xuất */
  async update(id: number, data: CtvUpdateData, userId: number): Promise<CtvDto> {
    const before = await this.findOrThrow(id);
    if (data.name !== undefined && data.name !== before.name) await this.assertNameAvailable(data.name, id);
    const merged = { ...before, ...data };

    const ctv = await this.prisma.$transaction(async (tx) => {
      if (data.isOwner) {
        await tx.ctv.updateMany({ where: { isOwner: true, id: { not: id } }, data: { isOwner: false } });
      }
      if (data.active === false && before.user) {
        await tx.user.update({ where: { id: before.user.id }, data: { tokenVersion: { increment: 1 } } });
      }
      return tx.ctv.update({
        where: { id },
        data: { ...data, searchText: buildSearchText(merged) },
        include: { user: true },
      });
    });
    await this.activity.log({ userId, action: 'UPDATE_CTV', entity: 'Ctv', entityId: id, detail: data });
    return toCtvDto(ctv, this.config.jwtSecret);
  }

  /** Xoá mềm CTV: ẩn khỏi danh sách, giữ lịch sử phòng; khoá luôn tài khoản */
  async remove(id: number, userId: number): Promise<void> {
    const ctv = await this.findOrThrow(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.ctv.update({ where: { id }, data: { deletedAt: new Date(), active: false, isOwner: false } });
      if (ctv.user) {
        await tx.user.update({
          where: { id: ctv.user.id },
          data: { active: false, tokenVersion: { increment: 1 } },
        });
      }
    });
    await this.activity.log({ userId, action: 'DELETE_CTV', entity: 'Ctv', entityId: id });
  }

  /** Tạo tài khoản đăng nhập cho CTV, trả mật khẩu tạm một lần duy nhất */
  async createAccount(id: number, input: CreateAccountInput, userId: number): Promise<AccountCredentialsDto> {
    const ctv = await this.findOrThrow(id);
    if (ctv.user) throw new ConflictException('CTV này đã có tài khoản');
    const taken = await this.prisma.user.findUnique({ where: { username: input.username } });
    if (taken) {
      throw new ConflictException({
        statusCode: 409,
        message: 'Tên đăng nhập đã được dùng',
        fieldErrors: { username: 'Tên đăng nhập đã được dùng' },
      });
    }
    const password = generateTempPassword();
    const user = await this.prisma.user.create({
      data: {
        username: input.username,
        passwordHash: await hashPassword(password),
        role: 'CTV',
        ctvId: id,
        mustChangePassword: true,
        tempPasswordEnc: encryptTempPassword(password, this.config.jwtSecret),
      },
    });
    await this.activity.log({ userId, action: 'CREATE_ACCOUNT', entity: 'User', entityId: user.id, detail: { ctvId: id } });
    return { username: user.username, password };
  }

  /** Đặt lại mật khẩu tạm cho CTV, đăng xuất mọi phiên cũ, mở khoá tạm nếu đang bị khoá */
  async resetPassword(id: number, userId: number): Promise<AccountCredentialsDto> {
    const account = await this.findAccountOrThrow(id);
    const password = generateTempPassword();
    await this.prisma.user.update({
      where: { id: account.id },
      data: {
        passwordHash: await hashPassword(password),
        mustChangePassword: true,
        tempPasswordEnc: encryptTempPassword(password, this.config.jwtSecret),
        tokenVersion: { increment: 1 },
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });
    await this.activity.log({ userId, action: 'RESET_PASSWORD', entity: 'User', entityId: account.id });
    return { username: account.username, password };
  }

  /** Khoá hoặc mở khoá tài khoản CTV */
  async setAccountActive(id: number, active: boolean, userId: number): Promise<CtvDto> {
    const account = await this.findAccountOrThrow(id);
    await this.prisma.user.update({
      where: { id: account.id },
      data: { active, ...(active ? {} : { tokenVersion: { increment: 1 } }) },
    });
    await this.activity.log({
      userId,
      action: active ? 'UNLOCK_ACCOUNT' : 'LOCK_ACCOUNT',
      entity: 'User',
      entityId: account.id,
    });
    return this.get(id);
  }

  /** Tìm CTV chưa xoá, không có thì báo 404 */
  private async findOrThrow(id: number): Promise<Ctv & { user: User | null }> {
    const ctv = await this.prisma.ctv.findFirst({ where: { id, deletedAt: null }, include: { user: true } });
    if (!ctv) throw new NotFoundException('Không tìm thấy CTV');
    return ctv;
  }

  /** Tìm tài khoản của CTV, chưa có thì báo 404 */
  private async findAccountOrThrow(id: number): Promise<User> {
    const ctv = await this.findOrThrow(id);
    if (!ctv.user) throw new NotFoundException('CTV này chưa có tài khoản');
    return ctv.user;
  }

  /** Không cho trùng tên CTV (so sánh không dấu, không phân biệt hoa thường) */
  private async assertNameAvailable(name: string, exceptId?: number): Promise<void> {
    const rows = await this.prisma.ctv.findMany({
      where: { deletedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { name: true },
    });
    const key = normalizeSearchText(name);
    if (rows.some((r) => normalizeSearchText(r.name) === key)) {
      throw new ConflictException({
        statusCode: 409,
        message: 'Đã có CTV trùng tên',
        fieldErrors: { name: 'Đã có CTV trùng tên' },
      });
    }
  }
}

/** Chuỗi tìm kiếm của CTV: tên, SĐT, số tài khoản */
function buildSearchText(c: { name: string; phone?: string | null; bankAccount?: string | null }): string {
  return normalizeSearchText(c.name, c.phone, c.bankAccount);
}

/** Chuyển bản ghi CTV sang dữ liệu trả về */
export function toCtvDto(c: Ctv & { user: User | null }, secret: string): CtvDto {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    bankName: c.bankName,
    bankAccount: c.bankAccount,
    bankAccountName: c.bankAccountName,
    deductionBps: c.deductionBps,
    isOwner: c.isOwner,
    active: c.active,
    note: c.note,
    createdAt: c.createdAt.toISOString(),
    account: c.user
      ? {
          userId: c.user.id,
          username: c.user.username,
          active: c.user.active,
          mustChangePassword: c.user.mustChangePassword,
          lastLoginAt: c.user.lastLoginAt?.toISOString() ?? null,
          tempPassword: c.user.mustChangePassword ? decryptTempPassword(c.user.tempPasswordEnc, secret) : null,
        }
      : null,
  };
}
