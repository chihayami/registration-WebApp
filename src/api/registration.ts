import { DATA_SHEET_NAME } from '../constants';
import { RegistrationPayload, RegistrationResult, UserRegistration, PracticeResult } from '../types/index';
import { getActivePractices } from './practice';
import { clearPracticesCache } from '../utils/cache';
import { getSpreadsheet, appendRowByHeaders, mapRowToHeaders } from '../utils/spreadsheet';

/**
 * 登録データを送信するAPI
 */
export function submitRegistration(payload: RegistrationPayload): RegistrationResult {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(10000)) {
    throw new Error('現在サーバーが混み合っています。少し時間をおいて再度お試しください。');
  }

  try {
    const spreadsheet = getSpreadsheet();
    const practices = getActivePractices();

    for (const selection of payload.selections) {
      const practiceId = String(selection.practiceId);
      const practice = practices.find((p) => p.id === practiceId);

      if (!practice) {
        throw new Error(`受付終了したか、存在しない練習が含まれています。画面を更新してください。`);
      }
      if (practice.registeredCount >= practice.capacity) {
        throw new Error(
          `申し訳ありません。「${practice.date} ${practice.startTime}-${practice.endTime}」の練習は先ほど定員に達しました。`
        );
      }
    }

    const dataSheet = spreadsheet.getSheetByName(DATA_SHEET_NAME) as GoogleAppsScript.Spreadsheet.Sheet;
    const timestamp = new Date();

    payload.selections.forEach((selection) => {
      // 空白文字の除去
      const lastName = payload.user.lastName.replace(/[\s　]+/g, '');
      const firstName = payload.user.firstName.replace(/[\s　]+/g, '');

      // 堅牢な書き込み関数を使用する
      appendRowByHeaders(dataSheet, {
        'タイムスタンプ': timestamp,
        '苗字': lastName,
        '名前': firstName,
        '級・段位': payload.user.grade,
        '練習ID': selection.practiceId,
        '鍵当番': selection.needKey ? '希望する' : '',
        'みまもり': selection.needWatch ? 'あり' : '',
        'キャンセル': '',
      });
    });

    clearPracticesCache();

    return { success: true };
  } catch (error: any) {
    throw new Error(error.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * ユーザーの有効な登録一覧を取得する
 */
export function getUserRegistrations(lastName: string, firstName: string): UserRegistration[] {
  const spreadsheet = getSpreadsheet();
  const dataSheet = spreadsheet.getSheetByName(DATA_SHEET_NAME);
  if (!dataSheet) return [];

  const data = dataSheet.getDataRange().getValues();
  if (data.length <= 1) return [];

  const headers = data[0] as string[];
  const practices = getActivePractices();
  const results: UserRegistration[] = [];

  // GASの範囲は1始まり。ヘッダーが1行目なのでデータは2行目から。
  for (let rowIndex = 1; rowIndex < data.length; rowIndex++) {
    const row = data[rowIndex];
    const mappedRow = mapRowToHeaders(headers, row);

    // 空白を削除して比較する
    const queryLastName = lastName.replace(/[\s　]+/g, '');
    const queryFirstName = firstName.replace(/[\s　]+/g, '');
    const rowLastName = String(mappedRow['苗字'] || '').replace(/[\s　]+/g, '');
    const rowFirstName = String(mappedRow['名前'] || '').replace(/[\s　]+/g, '');

    if (rowLastName === queryLastName && rowFirstName === queryFirstName) {
      if (!mappedRow['キャンセル']) {
        const practiceId = String(mappedRow['練習ID']);
        const practice = practices.find((p) => p.id === practiceId);
        if (practice) {
          results.push({
            // getRangeで使用するための行番号（配列インデックス + 1）
            rowIndex: rowIndex + 1,
            practice: practice,
          });
        }
      }
    }
  }

  return results;
}

/**
 * 参加をキャンセルする
 */
export function cancelRegistration(rowIndex: number): { success: boolean } {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('サーバーが混み合っています。');
  }
  try {
    const spreadsheet = getSpreadsheet();
    const dataSheet = spreadsheet.getSheetByName(DATA_SHEET_NAME) as GoogleAppsScript.Spreadsheet.Sheet;

    const headers = dataSheet.getRange(1, 1, 1, dataSheet.getLastColumn()).getValues()[0] as string[];
    const cancelColumnIndex = headers.indexOf('キャンセル') + 1; // 1-based columns

    dataSheet.getRange(rowIndex, cancelColumnIndex).setValue('キャンセル');

    clearPracticesCache();

    return { success: true };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 全練習の参加者一覧を取得する
 */
export function getPracticeResults(): PracticeResult[] {
  const spreadsheet = getSpreadsheet();
  const practices = getActivePractices();

  const dataSheet = spreadsheet.getSheetByName(DATA_SHEET_NAME);
  if (!dataSheet) return [];

  const data = dataSheet.getDataRange().getValues();
  if (data.length <= 1) {
    return practices.map((practice) => ({ practice, participants: [] }));
  }

  const headers = data[0] as string[];

  // 練習IDごとに参加者をグルーピングするマップ
  const participantsMap: Record<string, { lastName: string; firstName: string; grade: string; isKey: boolean; isWatch: boolean }[]> = {};

  for (let rowIndex = 1; rowIndex < data.length; rowIndex++) {
    const row = data[rowIndex];
    const mappedRow = mapRowToHeaders(headers, row);

    if (!mappedRow['キャンセル']) {
      const practiceId = String(mappedRow['練習ID']);
      if (!participantsMap[practiceId]) {
        participantsMap[practiceId] = [];
      }

      const lastName = String(mappedRow['苗字'] || '');
      const firstName = String(mappedRow['名前'] || '');

      participantsMap[practiceId].push({
        lastName: lastName,
        firstName: firstName,
        grade: String(mappedRow['級・段位']),
        isKey: !!mappedRow['鍵当番'],
        isWatch: !!mappedRow['みまもり'],
      });
    }
  }

  return practices.map((practice) => ({
    practice: practice,
    participants: participantsMap[practice.id] || [],
  }));
}
