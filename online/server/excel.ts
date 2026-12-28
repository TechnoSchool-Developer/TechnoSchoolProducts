import * as XLSX from 'xlsx';
import { CatalogData, SeriesSelection } from './types.ts';

export function generateOrderTemplateBuffer(catalog: CatalogData): Buffer {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Series x Class Matrix
  const headers = [
    'Series ID',
    'Series Name',
    'Grade 1 / L1',
    'Grade 2 / L2',
    'Grade 3 / L3',
    'Grade 4 / L4',
    'Grade 5 / L5',
    'Grade 6 / L6',
    'Grade 7',
    'Grade 8',
    'Grade 9',
    'Grade 10',
  ];

  const rows: (string | number)[][] = [headers];
  for (const s of catalog.series) {
    const availableGrades = new Set(s.grades.map((g) => g.grade));
    const row: (string | number)[] = [s.id, s.name];
    for (let g = 1; g <= 10; g++) {
      row.push(availableGrades.has(g) ? 'NO' : 'N/A');
    }
    rows.push(row);
  }

  const wsMatrix = XLSX.utils.aoa_to_sheet(rows);
  wsMatrix['!cols'] = [
    { wch: 18 },
    { wch: 22 },
    ...Array.from({ length: 10 }, () => ({ wch: 13 })),
  ];
  XLSX.utils.book_append_sheet(wb, wsMatrix, 'Series_Order_Matrix');

  // Sheet 2: Elite Single Content Modules
  const eliteRows: string[][] = [['Module ID', 'Module Name', 'Level', 'Include (YES/NO)']];
  for (const m of catalog.eliteModules) {
    eliteRows.push([m.id, m.name, m.levelLabel, 'NO']);
  }
  const wsElite = XLSX.utils.aoa_to_sheet(eliteRows);
  wsElite['!cols'] = [{ wch: 24 }, { wch: 28 }, { wch: 12 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsElite, 'Elite_Modules');

  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}

function isTruthyCell(val: unknown): boolean {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') {
    const norm = val.trim().toLowerCase();
    return norm === 'yes' || norm === 'y' || norm === '1' || norm === 'true' || norm === 'x';
  }
  return false;
}

export function parseOrderExcelBuffer(
  buffer: Buffer,
  catalog: CatalogData
): { selections: SeriesSelection[]; eliteModuleIds: string[] } {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const selections: SeriesSelection[] = [];
  const eliteModuleIds: string[] = [];

  const matrixSheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('matrix')) || wb.SheetNames[0];

  if (matrixSheetName) {
    const ws = wb.Sheets[matrixSheetName];
    const rows = XLSX.utils.sheet_to_json<(string | number | boolean)[]>(ws, { header: 1 });
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || !row[0]) continue;
      const seriesId = String(row[0]).trim();
      const seriesDef = catalog.series.find((s) => s.id === seriesId);
      if (!seriesDef) continue;

      const availableGrades = new Set(seriesDef.grades.map((g) => g.grade));
      const chosenGrades: number[] = [];
      for (let g = 1; g <= 10; g++) {
        const cell = row[g + 1];
        if (availableGrades.has(g) && isTruthyCell(cell)) {
          chosenGrades.push(g);
        }
      }
      if (chosenGrades.length > 0) {
        selections.push({ seriesId, grades: chosenGrades });
      }
    }
  }

  const eliteSheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('elite'));
  if (eliteSheetName) {
    const ws = wb.Sheets[eliteSheetName];
    const rows = XLSX.utils.sheet_to_json<(string | number | boolean)[]>(ws, { header: 1 });
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || !row[0]) continue;
      const modId = String(row[0]).trim();
      if (catalog.eliteModules.some((m) => m.id === modId) && isTruthyCell(row[3])) {
        eliteModuleIds.push(modId);
      }
    }
  }

  return { selections, eliteModuleIds };
}

export interface BulkSchoolRow {
  schoolName: string;
  city: string;
  executiveName?: string;
  maxSystems?: number;
  platform: 'win7' | 'win10' | 'android';
  deliverables: string[];
  selections: SeriesSelection[];
  eliteModuleIds: string[];
}

function parseGradesSpec(spec: unknown, availableGrades: Set<number>): number[] {
  const str = String(spec || '').trim();
  if (!str) return [];
  if (str.toLowerCase() === 'all') return Array.from(availableGrades).sort((a, b) => a - b);

  const result = new Set<number>();
  for (const part of str.split(',')) {
    const p = part.trim();
    const rangeMatch = /^(\d+)\s*[-–—]\s*(\d+)$/.exec(p);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      for (let g = Math.min(start, end); g <= Math.max(start, end); g++) {
        if (availableGrades.has(g)) result.add(g);
      }
    } else {
      const num = Number(p.replace(/[^0-9]/g, ''));
      if (num && availableGrades.has(num)) result.add(num);
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

export function parseBulkSchoolsExcelBuffer(
  buffer: Buffer,
  catalog: CatalogData
): BulkSchoolRow[] {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('school')) || wb.SheetNames[0];
  if (!sheetName) return [];

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName]);
  const results: BulkSchoolRow[] = [];

  for (const row of rows) {
    const schoolName = String(
      row['School Name'] || row['schoolName'] || row['School'] || ''
    ).trim();
    if (!schoolName) continue;

    const city = String(row['City'] || row['city'] || row['City / Branch'] || '').trim();
    const executiveName = String(
      row['Executive Name'] ||
        row['School Executive'] ||
        row['Executive'] ||
        row['Name'] ||
        ''
    ).trim();
    const rawSystem =
      row['System'] || row['Systems'] || row['System Limit'] || row['Max Systems'] || row['Seats'];
    const parsedSys = Number(String(rawSystem || '').replace(/[^0-9]/g, ''));
    const maxSystems = parsedSys > 0 ? parsedSys : 30;
    const rawPlat = String(row['Platform'] || 'win7').trim().toLowerCase();
    const platform: 'win7' | 'win10' | 'android' =
      rawPlat === 'android' ? 'android' : rawPlat === 'win10' ? 'win10' : 'win7';

    const rawDeliv = String(row['Deliverables'] || 'ppt,video,exam,template').trim();
    const deliverables = rawDeliv
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);

    const seriesRaw = String(row['Series & Classes'] || row['Orders'] || '').trim();
    const singleSeriesCol = String(
      row['Series ID'] || row['Series'] || row['Series Name'] || ''
    ).trim();
    const selections: SeriesSelection[] = [];

    if (seriesRaw) {
      // Format: "regular:1-5; ai-future-skills:6-8"
      for (const seg of seriesRaw.split(';')) {
        const [sKey, gSpec] = seg.split(':').map((x) => (x || '').trim());
        if (!sKey || !gSpec) continue;
        const sDef = catalog.series.find(
          (s) => s.id.toLowerCase() === sKey.toLowerCase() || s.name.toLowerCase() === sKey.toLowerCase()
        );
        if (!sDef) continue;
        const avail = new Set(sDef.grades.map((g) => g.grade));
        const grades = parseGradesSpec(gSpec, avail);
        if (grades.length > 0) selections.push({ seriesId: sDef.id, grades });
      }
    } else if (singleSeriesCol) {
      const sDef = catalog.series.find(
        (s) =>
          s.id.toLowerCase() === singleSeriesCol.toLowerCase() ||
          s.name.toLowerCase() === singleSeriesCol.toLowerCase()
      );
      if (sDef) {
        const avail = new Set(sDef.grades.map((g) => g.grade));
        const grades = parseGradesSpec(row['Classes'] || row['Grades'] || row['Class'], avail);
        if (grades.length > 0) selections.push({ seriesId: sDef.id, grades });
      }
    }

    const eliteRaw = String(row['Elite Modules'] || '').trim();
    const eliteModuleIds = eliteRaw
      ? eliteRaw
          .split(',')
          .map((e) => e.trim())
          .filter((id) => catalog.eliteModules.some((m) => m.id === id))
      : [];

    if (selections.length > 0 || eliteModuleIds.length > 0) {
      results.push({
        schoolName,
        city,
        executiveName: executiveName || undefined,
        maxSystems,
        platform,
        deliverables: deliverables.length > 0 ? deliverables : ['ppt', 'video', 'exam', 'template'],
        selections,
        eliteModuleIds,
      });
    }
  }

  return results;
}
