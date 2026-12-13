import { Injectable, NotFoundException } from '@nestjs/common';
import { dateOnlyToDate, dateToDateOnly, guessViewingDate, type ViewingDto, type ViewingInput } from '@ccmn/shared';
import type { Viewing } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Khách hẹn xem phòng. Độc lập với phòng, tiền và báo cáo.
 * Mọi truy vấn đều kèm userId nên không ai (kể cả admin) đọc hay sửa được của người khác.
 * Không ghi nhật ký vì đây là ghi chú riêng.
 */
@Injectable()
export class ViewingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Mọi lịch hẹn của một người, ngày gần nhất trước */
  async list(userId: number): Promise<ViewingDto[]> {
    const rows = await this.prisma.viewing.findMany({
      where: { userId },
      orderBy: [{ viewDate: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toDto);
  }

  /** Thêm lịch hẹn, ngày xem lấy từ tin nhắn */
  async create(userId: number, input: ViewingInput): Promise<ViewingDto> {
    const row = await this.prisma.viewing.create({
      data: {
        userId,
        rawMessage: input.rawMessage,
        note: input.note ?? null,
        viewDate: dateOnlyToDate(guessViewingDate(input.rawMessage)),
      },
    });
    return toDto(row);
  }

  /** Sửa lịch hẹn. Chỉ tính lại ngày khi đổi tin nhắn, để sửa ghi chú không làm "mai" lùi thêm một ngày */
  async update(userId: number, id: number, input: ViewingInput): Promise<ViewingDto> {
    const before = await this.find(userId, id);
    const changed = input.rawMessage !== before.rawMessage;
    const row = await this.prisma.viewing.update({
      where: { id },
      data: {
        rawMessage: input.rawMessage,
        note: input.note ?? null,
        ...(changed && { viewDate: dateOnlyToDate(guessViewingDate(input.rawMessage)) }),
      },
    });
    return toDto(row);
  }

  /** Xoá hẳn lịch hẹn */
  async remove(userId: number, id: number): Promise<void> {
    await this.find(userId, id);
    await this.prisma.viewing.delete({ where: { id } });
  }

  /** Lấy lịch hẹn của chính người này; của người khác thì báo như không tồn tại */
  private async find(userId: number, id: number): Promise<Viewing> {
    const row = await this.prisma.viewing.findFirst({ where: { id, userId } });
    if (!row) throw new NotFoundException('Không tìm thấy lịch hẹn');
    return row;
  }
}

/** Bản ghi -> dữ liệu trả về */
function toDto(v: Viewing): ViewingDto {
  return { id: v.id, rawMessage: v.rawMessage, note: v.note, viewDate: dateToDateOnly(v.viewDate) };
}
