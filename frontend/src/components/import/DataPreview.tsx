import React from 'react';
import { ImportEntityPublicConfig, ImportPreviewRow } from '../../services/importApi';

interface DataPreviewProps {
  entity: ImportEntityPublicConfig;
  previewRows: ImportPreviewRow[];
  totalRows: number;
  mapping: Record<string, string | null>;
}

export const DataPreview: React.FC<DataPreviewProps> = ({
  entity,
  previewRows,
  totalRows,
  mapping,
}) => {
  const mappedFields = entity.fields.filter((f) =>
    Object.values(mapping).includes(f.key)
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[#718078] dark:text-[#9BB1A7]">
          Showing first{' '}
          <span className="font-mono font-semibold text-[#26352F] dark:text-[#F0ECE3]">
            {previewRows.length}
          </span>{' '}
          of{' '}
          <span className="font-mono font-semibold text-[#26352F] dark:text-[#F0ECE3]">
            {totalRows}
          </span>{' '}
          parsed rows
        </span>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="text-[#27865A] font-semibold">Valid Row</span>
          <span className="text-[#D69A28] font-semibold">Duplicate (File / DB)</span>
          <span className="text-[#DC5555] font-semibold">Invalid Cell / Missing Required</span>
        </div>
      </div>

      <div className="border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg overflow-hidden">
        <div className="max-h-[360px] overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7]">
              <tr>
                <th className="py-2 px-3 font-mono">Row</th>
                <th className="py-2 px-3">Status</th>
                {mappedFields.map((f) => (
                  <th key={f.key} className="py-2 px-3 whitespace-nowrap">
                    <div>{f.label}</div>
                    <div className="font-mono text-[10px] font-normal opacity-80">{f.type}</div>
                  </th>
                ))}
                <th className="py-2 px-3">Validation / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] bg-white dark:bg-[#0D2620]">
              {previewRows.map((row) => {
                const errByField = new Map(row.errors.map((e) => [e.fieldName, e.errorMessage]));
                const rowBg =
                  row.status === 'INVALID'
                    ? 'bg-[#DC5555]/5'
                    : row.status === 'DUPLICATE_IN_FILE' || row.status === 'DUPLICATE_IN_DB'
                    ? 'bg-[#D69A28]/5'
                    : '';

                return (
                  <tr key={row.rowNumber} className={rowBg}>
                    <td className="py-2 px-3 font-mono tabular-nums text-[#718078]">
                      #{row.rowNumber}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-semibold">
                      {row.status === 'VALID' && <span className="text-[#27865A]">Valid</span>}
                      {row.status === 'INVALID' && <span className="text-[#DC5555]">Invalid</span>}
                      {row.status === 'DUPLICATE_IN_FILE' && (
                        <span className="text-[#D69A28]">Dup (File)</span>
                      )}
                      {row.status === 'DUPLICATE_IN_DB' && (
                        <span className="text-[#D69A28]">Exists in DB</span>
                      )}
                    </td>
                    {mappedFields.map((f) => {
                      const val = row.parsedValues[f.key];
                      const cellErr = errByField.get(f.key);
                      const isMissing = f.required && (val === '' || val === null || val === undefined);
                      return (
                        <td
                          key={f.key}
                          title={cellErr || String(val ?? '')}
                          className={`py-2 px-3 max-w-[200px] truncate ${
                            cellErr || isMissing
                              ? 'bg-[#DC5555]/10 text-[#DC5555] font-semibold'
                              : 'text-[#26352F] dark:text-[#F0ECE3]'
                          }`}
                        >
                          {val !== '' && val !== null && val !== undefined ? (
                            String(val)
                          ) : (
                            <span className="italic opacity-60">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2 px-3 min-w-[220px] text-[11px]">
                      {row.errors.length > 0 ? (
                        <span className="text-[#DC5555]">
                          {row.errors.map((e) => e.errorMessage).join(' | ')}
                        </span>
                      ) : row.warnings.length > 0 ? (
                        <span className="text-[#D69A28]">{row.warnings.join(' | ')}</span>
                      ) : (
                        <span className="text-[#27865A]">Ready</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
