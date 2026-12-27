import crypto from 'crypto';
import path from 'path';
import XLSX from 'xlsx';

export const MAX_IMPORT_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_IMPORT_ROWS = 10000;
export const ALLOWED_IMPORT_EXTENSIONS = new Set(['.xlsx', '.xls', '.csv']);

export interface ParsedImportFile {
  fileName: string;
  ext: '.xlsx' | '.xls' | '.csv';
  sizeBytes: number;
  sha256: string;
  sheetName: string;
  headers: string[];
  rows: Array<{ rowNumber: number; values: Record<string, unknown> }>;
}

function detectFileSignature(buffer: Buffer, ext: string): { ok: boolean; error?: string } {
  if (buffer.length === 0) {
    return { ok: false, error: 'Uploaded file is empty (0 bytes).' };
  }

  if (ext === '.xlsx') {
    // ZIP/OOXML magic header: PK\x03\x04
    const isZip =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07);
    if (!isZip) {
      return { ok: false, error: 'Invalid .xlsx file signature. Please upload a valid Excel OpenXML workbook.' };
    }
    return { ok: true };
  }

  if (ext === '.xls') {
    // OLE2 Compound Document magic header: D0 CF 11 E0 A1 B1 1A E1
    const isOle2 =
      buffer.length >= 4 &&
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0;
    // Also allow XML Spreadsheet 2003 text if saved with .xls
    const headText = buffer.subarray(0, 128).toString('utf8').trimStart();
    const isXmlOrCsv = headText.startsWith('<?xml') || (!buffer.subarray(0, 512).includes(0));
    if (!isOle2 && !isXmlOrCsv) {
      return { ok: false, error: 'Invalid .xls file signature.' };
    }
    return { ok: true };
  }

  if (ext === '.csv') {
    // Reject binary files containing null bytes in the first 2KB
    const sample = buffer.subarray(0, 2048);
    if (sample.includes(0)) {
      return { ok: false, error: 'Uploaded CSV appears to contain binary data rather than UTF-8 text.' };
    }
    return { ok: true };
  }

  return { ok: false, error: 'Unsupported file extension.' };
}

function normalizeCellValue(val: unknown): unknown {
  if (val === null || val === undefined) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const yyyy = val.getUTCFullYear();
    const mm = String(val.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(val.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  if (typeof val === 'string') {
    return val.replace(/^\uFEFF/, '').trim();
  }
  return val;
}

export function sanitizeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function parseImportBuffer(params: {
  buffer: Buffer;
  originalName: string;
  mimeType?: string;
}): ParsedImportFile {
  const cleanName = path.basename(params.originalName || 'upload.xlsx');
  const ext = path.extname(cleanName).toLowerCase();

  if (!ALLOWED_IMPORT_EXTENSIONS.has(ext)) {
    throw new Error('Unsupported file format. Only .xlsx, .xls, and .csv files are accepted.');
  }

  if (params.buffer.length > MAX_IMPORT_FILE_SIZE_BYTES) {
    throw new Error(
      `File size exceeds the ${Math.round(MAX_IMPORT_FILE_SIZE_BYTES / (1024 * 1024))} MB upload limit.`
    );
  }

  const sigCheck = detectFileSignature(params.buffer, ext);
  if (!sigCheck.ok) {
    throw new Error(sigCheck.error || 'Invalid file signature.');
  }

  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(params.buffer, {
      type: 'buffer',
      cellDates: true,
      raw: false,
      dateNF: 'yyyy-mm-dd',
    });
  } catch {
    throw new Error('Could not parse spreadsheet. Please check that the file is not password-protected or corrupted.');
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Workbook contains no worksheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (!Array.isArray(matrix) || matrix.length < 2) {
    throw new Error('The uploaded file must include a header row and at least one data row.');
  }

  // Find header row (first row with at least 1 non-empty cell)
  const rawHeaderRow = (matrix[0] || []) as unknown[];
  const headers: string[] = [];
  const colIndexToHeader: Map<number, string> = new Map();
  const seenHeaders = new Set<string>();

  rawHeaderRow.forEach((cell, idx) => {
    let text = String(normalizeCellValue(cell) || '').trim();
    if (!text) return;
    if (seenHeaders.has(text)) {
      text = `${text}_${idx + 1}`;
    }
    seenHeaders.add(text);
    headers.push(text);
    colIndexToHeader.set(idx, text);
  });

  if (headers.length === 0) {
    throw new Error('No column headers detected in the first row.');
  }

  const dataSlice = matrix.slice(1);
  if (dataSlice.length > MAX_IMPORT_ROWS) {
    throw new Error(`File contains ${dataSlice.length} rows, exceeding the maximum batch limit of ${MAX_IMPORT_ROWS} rows.`);
  }

  const rows: Array<{ rowNumber: number; values: Record<string, unknown> }> = [];
  for (let i = 0; i < dataSlice.length; i++) {
    const rowArr = (dataSlice[i] || []) as unknown[];
    const record: Record<string, unknown> = {};
    let hasAnyValue = false;

    for (const [colIdx, header] of colIndexToHeader.entries()) {
      const val = normalizeCellValue(rowArr[colIdx]);
      if (val !== '' && val !== null && val !== undefined) {
        hasAnyValue = true;
      }
      record[header] = val;
    }

    if (hasAnyValue) {
      rows.push({
        rowNumber: i + 2, // 1-indexed spreadsheet row (row 1 = header)
        values: record,
      });
    }
  }

  if (rows.length === 0) {
    throw new Error('No non-empty data rows found below the header row.');
  }

  return {
    fileName: cleanName,
    ext: ext as '.xlsx' | '.xls' | '.csv',
    sizeBytes: params.buffer.length,
    sha256,
    sheetName: firstSheetName,
    headers,
    rows,
  };
}
