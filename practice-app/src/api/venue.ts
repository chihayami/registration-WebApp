import { CACHE_KEY_VENUES, CACHE_TTL_VENUES, VENUE_SHEET_NAME } from '../constants';
import { Venue } from '../types/index';
import { clearVenuesCache } from '../utils/cache';
import { getSpreadsheet } from '../utils/spreadsheet';

export function getVenues(): Venue[] {
  const cache = CacheService.getScriptCache();
  if (cache) {
    const cachedData = cache.get(CACHE_KEY_VENUES);
    if (cachedData) {
      try {
        return JSON.parse(cachedData) as Venue[];
      } catch (error) {
        // パースエラーの場合は再取得
      }
    }
  }

  const spreadsheet = getSpreadsheet();
  const venueSheet = spreadsheet.getSheetByName(VENUE_SHEET_NAME);
  if (!venueSheet) return [];

  const data = venueSheet.getDataRange().getValues();
  const venues: Venue[] = [];

  // 1行目はヘッダーなので2行目から
  for (let rowIndex = 1; rowIndex < data.length; rowIndex++) {
    const venueName = String(data[rowIndex][0]).trim();
    if (venueName) {
      venues.push({ name: venueName });
    }
  }

  if (cache) {
    cache.put(CACHE_KEY_VENUES, JSON.stringify(venues), CACHE_TTL_VENUES);
  }

  return venues;
}

export function saveVenues(venueNames: string[]): { success: boolean } {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('サーバーが混み合っています。少し時間をおいて再実行してください。');
  }

  try {
    const spreadsheet = getSpreadsheet();
    let venueSheet = spreadsheet.getSheetByName(VENUE_SHEET_NAME);

    if (!venueSheet) {
      venueSheet = spreadsheet.insertSheet(VENUE_SHEET_NAME);
    }

    // クリアして書き直し
    venueSheet.clear();
    venueSheet.getRange('A1:A1').setValues([['会場名']]);

    // データがあれば書き込む
    const distinctVenues = [...new Set(venueNames.map(venueName => venueName.trim()).filter(venueName => venueName.length > 0))];
    if (distinctVenues.length > 0) {
      const rows = distinctVenues.map(name => [name]);
      venueSheet.getRange(2, 1, rows.length, 1).setValues(rows);
    }

    clearVenuesCache();

    return { success: true };
  } finally {
    lock.releaseLock();
  }
}
