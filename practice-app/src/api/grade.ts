import { CACHE_KEY_GRADES, CACHE_TTL_GRADES, GRADE_SHEET_NAME } from '../constants';
import { Grade } from '../types/index';
import { clearGradesCache } from '../utils/cache';
import { getSpreadsheet } from '../utils/spreadsheet';

export function getGrades(): Grade[] {
  const cache = CacheService.getScriptCache();
  if (cache) {
    const cachedData = cache.get(CACHE_KEY_GRADES);
    if (cachedData) {
      try {
        return JSON.parse(cachedData) as Grade[];
      } catch (error) {
        // パースエラーの場合は再取得
      }
    }
  }

  const spreadsheet = getSpreadsheet();
  const gradeSheet = spreadsheet.getSheetByName(GRADE_SHEET_NAME);
  if (!gradeSheet) return [];

  const data = gradeSheet.getDataRange().getValues();
  const grades: Grade[] = [];

  // 1行目はヘッダーなので2行目から
  for (let rowIndex = 1; rowIndex < data.length; rowIndex++) {
    const gradeName = String(data[rowIndex][0]).trim();
    if (gradeName) {
      grades.push({ name: gradeName });
    }
  }

  if (cache) {
    cache.put(CACHE_KEY_GRADES, JSON.stringify(grades), CACHE_TTL_GRADES);
  }

  return grades;
}

export function saveGrades(gradeNames: string[]): { success: boolean } {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('サーバーが混み合っています。少し時間をおいて再実行してください。');
  }

  try {
    const spreadsheet = getSpreadsheet();
    let gradeSheet = spreadsheet.getSheetByName(GRADE_SHEET_NAME);

    if (!gradeSheet) {
      gradeSheet = spreadsheet.insertSheet(GRADE_SHEET_NAME);
    }

    // クリアして書き直し
    gradeSheet.clear();
    gradeSheet.getRange('A1:A1').setValues([['級名']]);

    // データがあれば書き込む
    const distinctGrades = [...new Set(gradeNames.map(gradeName => gradeName.trim()).filter(gradeName => gradeName.length > 0))];
    if (distinctGrades.length > 0) {
      const rows = distinctGrades.map(name => [name]);
      gradeSheet.getRange(2, 1, rows.length, 1).setValues(rows);
    }

    clearGradesCache();

    return { success: true };
  } finally {
    lock.releaseLock();
  }
}
