import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ImportEntityPublicConfig } from '../../services/importApi';

interface ColumnMapperProps {
  entity: ImportEntityPublicConfig;
  headers: string[];
  detectedTypes: Record<string, string>;
  mapping: Record<string, string | null>;
  unmappedColumns: string[];
  missingRequiredFields: string[];
  onChangeMapping: (excelColumn: string, targetFieldKey: string | null) => void;
}

export const ColumnMapper: React.FC<ColumnMapperProps> = ({
  entity,
  headers,
  detectedTypes,
  mapping,
  unmappedColumns,
  missingRequiredFields,
  onChangeMapping,
}) => {
  const usedTargets = new Set(
    Object.values(mapping).filter((v): v is string => Boolean(v))
  );

  const missingFieldLabels = entity.fields
    .filter((f) => missingRequiredFields.includes(f.key))
    .map((f) => f.label);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Detected Excel Columns</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#26352F] dark:text-[#F0ECE3]">
            {headers.length}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Mapped to ERP Fields</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#27865A]">
            {headers.length - unmappedColumns.length}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Unmapped Columns</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#D69A28]">
            {unmappedColumns.length}
          </div>
        </div>
      </div>

      {missingFieldLabels.length > 0 ? (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#D69A28]/10 border border-[#D69A28]/30 text-xs text-[#926223] dark:text-[#FBBF24]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Required ERP fields still unmapped: </span>
            <span>{missingFieldLabels.join(', ')}. Map them below before importing.</span>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/30 text-xs text-[#2D624D] dark:text-[#E8C58C]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>All required ERP database fields are mapped and ready for row validation.</span>
        </div>
      )}

      <div className="border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg overflow-hidden">
        <div className="max-h-[340px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7]">
              <tr>
                <th className="py-2.5 px-3">Excel / CSV Column</th>
                <th className="py-2.5 px-3">Detected Type</th>
                <th className="py-2.5 px-3 text-center w-8"></th>
                <th className="py-2.5 px-3">ERP Database Field</th>
                <th className="py-2.5 px-3">Requirement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] bg-white dark:bg-[#0D2620]">
              {headers.map((header) => {
                const mappedKey = mapping[header] || '';
                const matchedField = entity.fields.find((f) => f.key === mappedKey) || null;

                return (
                  <tr key={header}>
                    <td className="py-2.5 px-3 font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                      {header}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#B99A65] dark:text-[#E8C58C] uppercase">
                      {detectedTypes[header] || 'text'}
                    </td>
                    <td className="py-2.5 px-1 text-center text-[#718078]">
                      <ArrowRight className="w-3.5 h-3.5 mx-auto" />
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={mappedKey}
                        onChange={(e) =>
                          onChangeMapping(header, e.target.value ? e.target.value : null)
                        }
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#26352F] dark:text-[#F0ECE3]"
                      >
                        <option value="">-- Ignore / Do Not Import --</option>
                        {entity.fields.map((f) => {
                          const takenElsewhere = usedTargets.has(f.key) && mappedKey !== f.key;
                          return (
                            <option key={f.key} value={f.key} disabled={takenElsewhere}>
                              {f.label} ({f.key}){f.required ? ' *' : ''}
                              {takenElsewhere ? ' [Already Mapped]' : ''}
                            </option>
                          );
                        })}
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      {matchedField ? (
                        matchedField.required ? (
                          <span className="text-[11px] font-semibold text-[#27865A]">Required</span>
                        ) : (
                          <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Optional</span>
                        )
                      ) : (
                        <span className="text-[11px] text-[#D69A28]">Unmapped</span>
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
