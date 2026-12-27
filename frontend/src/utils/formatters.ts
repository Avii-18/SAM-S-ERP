import { exportRowsToExcel } from './excelWorkbook';

export function formatINR(amount: number, showDecimals = false): string {
  if (!Number.isFinite(amount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: showDecimals ? 2 : 0,
    minimumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);
}

export function formatCrores(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0.00 Cr';
  const crores = amount / 1_00_00_000;
  if (Math.abs(crores) >= 1) {
    return `₹${crores.toFixed(2)} Cr`;
  }
  const lakhs = amount / 1_00_000;
  if (Math.abs(lakhs) >= 1) {
    return `₹${lakhs.toFixed(2)} L`;
  }
  return formatINR(amount);
}

export function formatNumberIN(num: number): string {
  return new Intl.NumberFormat('en-IN').format(num);
}

export function exportToExcel(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  sheetName = 'Report'
) {
  exportRowsToExcel(filename, sheetName, headers, rows);
}

// Legacy alias kept for compatibility — exports genuine .xlsx Excel workbook
export function exportToCSV(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  exportRowsToExcel(filename, 'Data', headers, rows);
}
