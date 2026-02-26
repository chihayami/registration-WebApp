import {
  CACHE_KEY_PRACTICES,
  CACHE_TTL_PRACTICES,
  SETTINGS_SHEET_NAME,
  DATA_SHEET_NAME,
} from '../constants';
import { Practice, NewPracticePayload } from '../types/index';
import { clearPracticesCache } from '../utils/cache';
import { getSpreadsheet, formatDate, mapRowToHeaders, appendRowByHeaders } from '../utils/spreadsheet';

/**
 * 開催中の練習一覧と残枠を取得するAPI
 */
export function getActivePractices(): Practice[] {
  const cache = CacheService.getScriptCache();
  if (cache) {
    const cachedData = cache.get(CACHE_KEY_PRACTICES);
    if (cachedData) {
      try {
        return JSON.parse(cachedData) as Practice[];
      } catch (error) {
        // JSONパースエラー時は無視して再取得する
      }
    }
  }

  const spreadsheet = getSpreadsheet();

  const settingsSheet = spreadsheet.getSheetByName(SETTINGS_SHEET_NAME);
  if (!settingsSheet) {
    throw new Error('設定シートが見つかりません。setupSpreadsheet()を実行してください。');
  }

  const settingsData = settingsSheet.getDataRange().getValues();
  const settingsHeaders = settingsData[0] as string[];

  const practices: Practice[] = [];
  for (let rowIndex = 1; rowIndex < settingsData.length; rowIndex++) {
    const row = settingsData[rowIndex];
    const mappedRow = mapRowToHeaders(settingsHeaders, row);

    // 全ての練習(過去も含む)を配列に詰めて返す。フィルタリングはフロントエンドが行う。
    const practiceId = String(mappedRow['ID'] || '');
    if (practiceId) {
      practices.push({
        id: practiceId,
        date: formatDate(mappedRow['日付']),
        startTime: String(mappedRow['開始時刻']),
        endTime: String(mappedRow['終了時刻']),
        location: String(mappedRow['場所']),
        target: String(mappedRow['対象級']),
        capacity: Number(mappedRow['定員']) || 0,
        status: String(mappedRow['ステータス']),
        registeredCount: 0,
      });
    }
  }

  const dataSheet = spreadsheet.getSheetByName(DATA_SHEET_NAME);
  if (!dataSheet) {
    throw new Error('登録データシートが見つかりません。');
  }

  const dataValues = dataSheet.getDataRange().getValues();
  if (dataValues.length > 1) {
    const dataHeaders = dataValues[0] as string[];

    const registrationsCountById: Record<string, number> = {};
    for (let rowIndex = 1; rowIndex < dataValues.length; rowIndex++) {
      const row = dataValues[rowIndex];
      const mappedRow = mapRowToHeaders(dataHeaders, row);

      const practiceId = String(mappedRow['練習ID']);
      const isCanceled = !!mappedRow['キャンセル'];

      if (!isCanceled && practiceId) {
        registrationsCountById[practiceId] = (registrationsCountById[practiceId] || 0) + 1;
      }
    }

    practices.forEach((practice) => {
      practice.registeredCount = registrationsCountById[practice.id] || 0;
    });
  }

  if (cache) {
    cache.put(CACHE_KEY_PRACTICES, JSON.stringify(practices), CACHE_TTL_PRACTICES);
  }

  return practices;
}

/**
 * 新しい練習・会場情報を追加するAPI
 */
export function addPractice(payload: NewPracticePayload): { success: boolean; newId: string } {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('サーバーが混み合っています。少し時間をおいて再実行してください。');
  }

  try {
    const spreadsheet = getSpreadsheet();
    const settingsSheet = spreadsheet.getSheetByName(
      SETTINGS_SHEET_NAME
    ) as GoogleAppsScript.Spreadsheet.Sheet;

    // 現在の最大IDを調べる
    const data = settingsSheet.getDataRange().getValues();
    const headers = data[0] as string[];
    let maxNumber = 0;

    for (let rowIndex = 1; rowIndex < data.length; rowIndex++) {
      const mappedRow = mapRowToHeaders(headers, data[rowIndex]);
      const currentIdString = String(mappedRow['ID'] || '');

      if (currentIdString.startsWith('P-')) {
        const idNumber = parseInt(currentIdString.replace('P-', ''), 10);
        if (!isNaN(idNumber) && idNumber > maxNumber) {
          maxNumber = idNumber;
        }
      }
    }

    const nextId = `P-${String(maxNumber + 1).padStart(3, '0')}`;

    // ステータスセルを堅牢に生成するため、列名を元にアルファベットを検索する
    const idColumnLetter = String.fromCharCode(65 + headers.indexOf('ID')); // A
    const dateColumnLetter = String.fromCharCode(65 + headers.indexOf('日付')); // B
    const capacityColumnLetter = String.fromCharCode(65 + headers.indexOf('定員')); // G

    // セル位置に依存せずINDIRECTと列記号を使うが、列の記号そのものは動的に探索しているため列の増減に強い。
    // ※ A-Z の26列まで対応。それ以上の列がある場合は列名変換関数が必要になりますが現在のスキーマは8列です。
    const formulaStatus = `=IF(INDIRECT("${dateColumnLetter}"&ROW())="","",IF(TODAY()>DATEVALUE(INDIRECT("${dateColumnLetter}"&ROW())), "過去", IF(COUNTIFS(INDIRECT("'登録データ'!E:E"), INDIRECT("${idColumnLetter}"&ROW()), INDIRECT("'登録データ'!H:H"), "")>=INDIRECT("${capacityColumnLetter}"&ROW()), "満員", "受付中")))`;

    // 堅牢な書き込み関数を使用する
    appendRowByHeaders(settingsSheet, {
      'ID': nextId,
      '日付': payload.date,
      '開始時刻': payload.startTime,
      '終了時刻': payload.endTime,
      '場所': payload.location,
      '対象級': payload.target,
      '定員': payload.capacity,
      'ステータス': formulaStatus
    });

    clearPracticesCache();

    return { success: true, newId: nextId };
  } catch (error: any) {
    throw new Error(error.message);
  } finally {
    lock.releaseLock();
  }
}
