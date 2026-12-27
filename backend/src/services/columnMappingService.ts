import { ImportEntityConfig } from './importConfigRegistry.ts';

function normalizeToken(value: string): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[_\-\s./()%₹$]+/g, '');
}

function tokenizeWords(value: string): string[] {
  return String(value || '')
    .trim()
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function detectColumnTypes(
  headers: string[],
  rows: Array<{ rowNumber: number; values: Record<string, unknown> }>
): Record<string, string> {
  const sample = rows.slice(0, 25);
  const result: Record<string, string> = {};

  for (const header of headers) {
    const vals = sample
      .map((r) => String(r.values[header] ?? '').trim())
      .filter((v) => v.length > 0);

    if (vals.length === 0) {
      result[header] = 'empty';
      continue;
    }

    let emailHits = 0;
    let dateHits = 0;
    let currencyHits = 0;
    let numberHits = 0;
    let boolHits = 0;
    let phoneHits = 0;

    for (const v of vals) {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) emailHits++;
      if (/^(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})$/.test(v)) dateHits++;
      if (/^(₹|inr|aed|\$)\s*-?[\d,.]+$/i.test(v)) currencyHits++;
      if (/^-?[\d,]+(\.\d+)?$/.test(v)) numberHits++;
      if (/^(true|false|yes|no|1|0)$/i.test(v)) boolHits++;
      if (/^\+?[\d\s\-()]{8,18}$/.test(v) && !/^\d{4}-\d{2}-\d{2}$/.test(v)) phoneHits++;
    }

    const threshold = Math.ceil(vals.length * 0.7);
    if (emailHits >= threshold) result[header] = 'email';
    else if (dateHits >= threshold) result[header] = 'date';
    else if (currencyHits >= threshold) result[header] = 'currency';
    else if (boolHits >= threshold && numberHits < threshold) result[header] = 'boolean';
    else if (numberHits >= threshold) result[header] = 'number';
    else if (phoneHits >= threshold) result[header] = 'phone';
    else result[header] = 'text';
  }

  return result;
}

export function buildAutoColumnMapping(
  headers: string[],
  entity: ImportEntityConfig,
  overrideMapping?: Record<string, string | null>
): {
  mapping: Record<string, string | null>;
  unmappedColumns: string[];
  missingRequiredFields: string[];
} {
  const validFieldKeys = new Set(entity.fields.map((f) => f.key));
  const mapping: Record<string, string | null> = {};
  const assignedFields = new Set<string>();

  if (overrideMapping && typeof overrideMapping === 'object') {
    for (const header of headers) {
      const target = overrideMapping[header];
      if (target && validFieldKeys.has(target) && !assignedFields.has(target)) {
        mapping[header] = target;
        assignedFields.add(target);
      } else {
        mapping[header] = null;
      }
    }
  } else {
    // Score each (header, field) pair and match highest-confidence unambiguous pairs first
    const candidates: Array<{ header: string; fieldKey: string; score: number }> = [];

    for (const header of headers) {
      const hNorm = normalizeToken(header);
      const hWords = new Set(tokenizeWords(header));
      if (!hNorm) continue;

      for (const field of entity.fields) {
        const terms = [field.key, field.label, ...field.aliases];
        let best = 0;

        for (const term of terms) {
          const tNorm = normalizeToken(term);
          if (!tNorm) continue;
          if (hNorm === tNorm) {
            best = Math.max(best, 100);
          } else if (hNorm.includes(tNorm) || tNorm.includes(hNorm)) {
            best = Math.max(best, 78);
          } else {
            const tWords = tokenizeWords(term);
            const overlap = tWords.filter((w) => hWords.has(w)).length;
            if (overlap > 0 && tWords.length > 0) {
              best = Math.max(best, Math.round((overlap / Math.max(tWords.length, hWords.size)) * 68));
            }
          }
        }

        if (best >= 52) {
          candidates.push({ header, fieldKey: field.key, score: best });
        }
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    for (const header of headers) {
      mapping[header] = null;
    }

    for (const cand of candidates) {
      if (mapping[cand.header] === null && !assignedFields.has(cand.fieldKey)) {
        mapping[cand.header] = cand.fieldKey;
        assignedFields.add(cand.fieldKey);
      }
    }
  }

  const unmappedColumns = headers.filter((h) => !mapping[h]);
  const missingRequiredFields = entity.fields
    .filter((f) => f.required && !assignedFields.has(f.key))
    .map((f) => f.key);

  return {
    mapping,
    unmappedColumns,
    missingRequiredFields,
  };
}
