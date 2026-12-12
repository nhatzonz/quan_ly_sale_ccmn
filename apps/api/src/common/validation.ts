import { BadRequestException, StandardSchemaValidationPipe } from '@nestjs/common';
import type { ApiErrorBody } from '@ccmn/shared';

type Issue = { message: string; path?: ReadonlyArray<PropertyKey | { key: PropertyKey }> };

/** Đổi path của lỗi zod thành chuỗi "a.b.0" */
function pathToString(path: Issue['path']): string {
  if (!path || path.length === 0) return '';
  return path.map((p) => String(typeof p === 'object' ? p.key : p)).join('.');
}

/**
 * Pipe kiểm tra dữ liệu bằng schema zod (Standard Schema).
 * Lỗi trả về dạng { statusCode, message, fieldErrors } để giao diện hiện đúng dưới từng ô.
 */
export function createValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({
    exceptionFactory: (issues: readonly Issue[]) => {
      const fieldErrors: Record<string, string> = {};
      for (const issue of issues) {
        const key = pathToString(issue.path) || '_';
        fieldErrors[key] ??= issue.message;
      }
      const body: ApiErrorBody = {
        statusCode: 400,
        message: issues[0]?.message ?? 'Dữ liệu không hợp lệ',
        fieldErrors,
      };
      return new BadRequestException(body);
    },
  });
}
