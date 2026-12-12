import ExcelJS from 'exceljs';
import { normalizeSearchText } from '@ccmn/shared';

/** Một dòng thô đọc từ sheet "Danh sách phòng" */
export interface RawImportRow {
  row: number;
  ctvName: string;
  info: string;
  status: string;
  rate: number | null;
  received: string;
  transferred: string;
  note: string;
  bonus: string;
  deduction: number | null;
}

type ColumnKey = keyof Omit<RawImportRow, 'row'>;

/** Nhận diện cột theo tiêu đề (đã bỏ dấu, chữ thường) */
const HEADER_PATTERNS: Array<[RegExp, ColumnKey]> = [
  [/^ctv$/, 'ctvName'],
  [/thong tin phong/, 'info'],
  [/chot/, 'status'],
  [/^% ?hoa hong$/, 'rate'],
  [/da nhan hoa hong/, 'received'],
  [/chuyen hh ctv|chuyen hoa hong/, 'transferred'],
  [/ghi chu/, 'note'],
  [/^thuong$/, 'bonus'],
  [/% ?tru/, 'deduction'],
];

/** Lấy chữ trong ô (chuỗi, rich text, công thức, số) */
export function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((r) => r.text).join('');
    if ('result' in v) {
      const r = v.result;
      // Ô công thức bị lỗi (#N/A, #REF!) trả về object lỗi: coi như ô trống
      if (r === undefined || r === null || (typeof r === 'object' && !(r instanceof Date))) return '';
      return r instanceof Date ? r.toISOString().slice(0, 10) : String(r);
    }
    if ('text' in v) return String(v.text);
  }
  return cell.text ?? '';
}

/** Lấy số trong ô (kể cả ô công thức), không có thì null */
export function cellNumber(cell: ExcelJS.Cell): number | null {
  const v = cell.value;
  if (typeof v === 'number') return v;
  if (v && typeof v === 'object' && 'result' in v && typeof v.result === 'number') return v.result;
  const text = cellText(cell).replace('%', '').replace(',', '.').trim();
  if (!text) return null;
  const n = Number(text);
  if (Number.isNaN(n)) return null;
  return cellText(cell).includes('%') ? n / 100 : n;
}

/** Đọc file Excel: tìm sheet danh sách phòng, dòng tiêu đề và các dòng dữ liệu */
export async function readImportWorkbook(buffer: Buffer): Promise<RawImportRow[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const ws =
    wb.worksheets.find((w) => normalizeSearchText(w.name).includes('danh sach phong')) ?? wb.worksheets[0];
  if (!ws) throw new Error('File không có sheet nào');

  // Tìm dòng tiêu đề trong 10 dòng đầu: dòng có cột "CTV" và cột "Thông tin phòng"
  let headerRow = 0;
  const columns = new Map<ColumnKey, number>();
  for (let r = 1; r <= Math.min(10, ws.rowCount) && !headerRow; r++) {
    const found = new Map<ColumnKey, number>();
    ws.getRow(r).eachCell((cell, col) => {
      const title = normalizeSearchText(cellText(cell));
      const match = HEADER_PATTERNS.find(([p]) => p.test(title));
      if (match && !found.has(match[1])) found.set(match[1], col);
    });
    if (found.has('ctvName') && found.has('info')) {
      headerRow = r;
      found.forEach((v, k) => columns.set(k, v));
    }
  }
  if (!headerRow) throw new Error('Không tìm thấy dòng tiêu đề có cột "CTV" và "Thông tin phòng"');

  const rows: RawImportRow[] = [];
  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const text = (key: ColumnKey) => (columns.has(key) ? cellText(row.getCell(columns.get(key)!)).trim() : '');
    const num = (key: ColumnKey) => (columns.has(key) ? cellNumber(row.getCell(columns.get(key)!)) : null);
    const ctvName = text('ctvName');
    const info = text('info');
    if (!ctvName && !info) continue;
    rows.push({
      row: r,
      ctvName,
      info,
      status: text('status'),
      rate: num('rate'),
      received: text('received'),
      transferred: text('transferred'),
      note: text('note'),
      bonus: text('bonus'),
      deduction: num('deduction'),
    });
  }
  return rows;
}
