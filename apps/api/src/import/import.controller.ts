import { BadRequestException, Body, Controller, HttpCode, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { type ImportResultDto, importOptionsSchema } from '@ccmn/shared';
import { type AuthUser, CurrentUser, Roles } from '../auth/auth.decorators.js';
import { type ImportOptions, ImportService } from './import.service.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** File tải lên (multer, lưu trong bộ nhớ) */
interface UploadedExcel {
  originalname: string;
  buffer: Buffer;
  size: number;
}

@Roles('ADMIN')
@Controller('import')
export class ImportController {
  constructor(private readonly importer: ImportService) {}

  /** Nhập file Excel cũ. dryRun=true để xem trước, không ghi DB */
  @Post('excel')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_SIZE, files: 1 } }))
  importExcel(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: UploadedExcel | undefined,
    @Body({ schema: importOptionsSchema }) body: ImportOptions,
  ): Promise<ImportResultDto> {
    if (!file) throw new BadRequestException('Chọn file Excel (.xlsx)');
    if (!/\.xlsx$/i.test(file.originalname)) {
      throw new BadRequestException('Chỉ nhận file .xlsx. Trên Google Sheet chọn Tệp > Tải xuống > Microsoft Excel.');
    }
    return this.importer.importExcel(file.buffer, body, user.id);
  }
}
