export interface ParsedIFCSummary {
  schema: string;
  storeys: Array<{ name: string; elevation: number }>;
  elementCounts: {
    walls: number;
    slabs: number;
    columns: number;
    beams: number;
    openings: number;
  };
  totalEntities: number;
  meshElements: Array<{
    guid: string;
    ifcType: string;
    name: string;
    storeyIndex: number;
  }>;
}

/**
 * Pure-TypeScript IFC STEP (ISO-10303-21) parser that extracts spatial storeys,
 * structural entities (walls, slabs, columns, beams, openings), and stable GlobalIds
 * without requiring external WASM binaries that can fail to load in sandboxed runtimes.
 */
export function parseIFCStepText(ifcText: string): ParsedIFCSummary {
  const cleaned = ifcText.replace(/\/\*[\s\S]*?\*\//g, '');
  if (!cleaned.trim() || !/ISO-10303-21|FILE_SCHEMA|#\d+\s*=\s*IFC/i.test(cleaned)) {
    throw new Error('Invalid IFC STEP file: missing ISO-10303-21 or IFC entity declarations.');
  }

  const schemaMatch = cleaned.match(/FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i);
  const schema = schemaMatch ? schemaMatch[1] : 'IFC4 / STEP';

  const storeys: Array<{ name: string; elevation: number }> = [];
  const storeyRegex = /#\d+\s*=\s*IFCBUILDINGSTOREY\s*\(([^;]+)\);/gi;
  let match: RegExpExecArray | null;

  while ((match = storeyRegex.exec(cleaned)) !== null) {
    const args = match[1];
    const strMatches = [...args.matchAll(/'([^']*)'/g)].map((m) => m[1]);
    const name = strMatches[1] || strMatches[2] || `Level ${storeys.length + 1}`;
    const numMatches = [
      ...args.matchAll(/,\s*(-?\d+(?:\.\d*)?(?:[eE][-+]?\d+)?)\s*(?=,|\)|$)/g),
    ].map((m) => Number(m[1]));
    const elevation =
      numMatches.length > 0 ? numMatches[numMatches.length - 1] : storeys.length * 3.4;
    storeys.push({
      name,
      elevation: Number.isFinite(elevation)
        ? Math.abs(elevation) > 200
          ? elevation / 1000
          : elevation
        : storeys.length * 3.4,
    });
  }

  storeys.sort((a, b) => a.elevation - b.elevation);

  const countEntity = (pattern: RegExp) => {
    const matches = cleaned.match(pattern);
    return matches ? matches.length : 0;
  };

  const walls = countEntity(/IFC(?:CURTAIN)?WALL(?:STANDARDCASE|ELEMENTEDCASE)?\s*\(/gi);
  const slabs = countEntity(/IFCSLAB(?:STANDARDCASE|ELEMENTEDCASE)?\s*\(/gi);
  const columns = countEntity(/IFCCOLUMN(?:STANDARDCASE)?\s*\(/gi);
  const beams = countEntity(/IFCBEAM(?:STANDARDCASE)?\s*\(/gi);
  const openings = countEntity(/IFC(?:WINDOW|DOOR)(?:STANDARDCASE)?\s*\(/gi);
  const totalEntities = countEntity(/^#\d+\s*=/gm);

  const meshElements: ParsedIFCSummary['meshElements'] = [];
  const entityRegex =
    /#(\d+)\s*=\s*(IFC(?:CURTAIN)?WALL(?:STANDARDCASE|ELEMENTEDCASE)?|IFCSLAB(?:STANDARDCASE|ELEMENTEDCASE)?|IFCCOLUMN(?:STANDARDCASE)?|IFCBEAM(?:STANDARDCASE)?|IFCFOOTING|IFCROOF|IFC(?:WINDOW|DOOR)(?:STANDARDCASE)?)\s*\(\s*'([^']+)'[^;]*\);/gi;
  let entMatch: RegExpExecArray | null;
  let idx = 0;
  const storeyCount = Math.max(1, storeys.length);

  while ((entMatch = entityRegex.exec(cleaned)) !== null && meshElements.length < 180) {
    const entityId = entMatch[1];
    const ifcType = entMatch[2].toUpperCase();
    const guid = entMatch[3];
    const nameMatch = entMatch[0].match(/'[^']*',\s*(?:#\d+|\$),\s*'([^']*)'/);
    const cleanName = nameMatch?.[1] || `${ifcType.replace('IFC', '')} #${entityId}`;
    meshElements.push({
      guid,
      ifcType,
      name: cleanName,
      storeyIndex: idx % storeyCount,
    });
    idx++;
  }

  return {
    schema,
    storeys:
      storeys.length > 0
        ? storeys
        : [
            { name: 'Foundation & Plinth', elevation: 0 },
            { name: 'Ground Floor', elevation: 3.6 },
            { name: 'Level 1', elevation: 7.0 },
          ],
    elementCounts: { walls, slabs, columns, beams, openings },
    totalEntities: totalEntities || meshElements.length,
    meshElements,
  };
}

export function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read model file.'));
    reader.readAsDataURL(file);
  });
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read IFC file text.'));
    reader.readAsText(file);
  });
}

export function formatFileSizeKB(bytes: number): number {
  return Math.max(1, Math.round(bytes / 1024));
}
