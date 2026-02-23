/**
 * 練習参加登録システム GASバックエンド (TypeScript版)
 * 意図: Webアプリとして公開し、スプレッドシートへの安全な書き込み（排他制御・定員チェック）を行う。
 */

const SETTINGS_SHEET_NAME = '設定';
const DATA_SHEET_NAME = '登録データ';

// スクリプトと紐付いているスプレッドシートのID。
const getSpreadsheet = (): GoogleAppsScript.Spreadsheet.Spreadsheet =>
  SpreadsheetApp.getActiveSpreadsheet();

/**
 * Webアプリへのアクセス時のエントリーポイント
 */
export function doGet(e: GoogleAppsScript.Events.DoGet): GoogleAppsScript.HTML.HtmlOutput {
  let page = e.parameter.page || 'index';
  try {
    const template = HtmlService.createTemplateFromFile(page);
    const scriptUrl = ScriptApp.getService().getUrl();
    template.SCRIPT_URL = scriptUrl;
    return template
      .evaluate()
      .setTitle('練習参加登録システム')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (error) {
    // 存在しないページが指定された場合は index にフォールバック
    const fallback = HtmlService.createTemplateFromFile('index');
    fallback.SCRIPT_URL = ScriptApp.getService().getUrl();
    return fallback
      .evaluate()
      .setTitle('練習参加登録システム')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
}

/**
 * 初期構築用スクリプト（スプレッドシートの準備）
 */
export function setupSpreadsheet(): void {
  const ss = getSpreadsheet();

  let settingsSheet = ss.getSheetByName(SETTINGS_SHEET_NAME);
  if (!settingsSheet) {
    settingsSheet = ss.insertSheet(SETTINGS_SHEET_NAME);
  }
  settingsSheet
    .getRange('A1:G1')
    .setValues([['ID', '日付', '時間', '場所', '対象級', '定員', 'ステータス']]);
  settingsSheet.getRange('A2:G3').setValues([
    ['P-001', '2024/05/11', '13:00 - 17:00', '第一公民館', '全級', 20, '受付中'],
    ['P-002', '2024/05/12', '09:00 - 12:00', '第二集会所', 'D級・E級', 15, '受付中'],
  ]);

  let dataSheet = ss.getSheetByName(DATA_SHEET_NAME);
  if (!dataSheet) {
    dataSheet = ss.insertSheet(DATA_SHEET_NAME);
  }
  dataSheet
    .getRange('A1:H1')
    .setValues([
      [
        'タイムスタンプ',
        '名前',
        'フリガナ',
        '級・段位',
        '練習ID',
        '鍵当番',
        'みまもり',
        'キャンセル',
      ],
    ]);

  settingsSheet.setFrozenRows(1);
  dataSheet.setFrozenRows(1);
}

// -------------------------------------------------------------
// 型定義群
// -------------------------------------------------------------

interface Practice {
  id: string;
  date: string;
  time: string;
  location: string;
  target: string;
  capacity: number;
  registeredCount: number;
}

interface UserPayload {
  name: string;
  ruby: string;
  grade: string;
}

interface SelectionPayload {
  practiceId: string;
  needKey: boolean;
  needWatch: boolean;
}

interface RegistrationPayload {
  user: UserPayload;
  selections: SelectionPayload[];
}

interface RegistrationResult {
  success: boolean;
}

// -------------------------------------------------------------
// API関数群
// -------------------------------------------------------------

/**
 * 開催中の練習一覧と残枠を取得するAPI
 */
export function getActivePractices(): Practice[] {
  const ss = getSpreadsheet();

  const settingsSheet = ss.getSheetByName(SETTINGS_SHEET_NAME);
  if (!settingsSheet)
    throw new Error('設定シートが見つかりません。setupSpreadsheet()を実行してください。');

  const settingsData = settingsSheet.getDataRange().getValues();
  const settingsHeaders = settingsData[0] as string[];
  const colId = settingsHeaders.indexOf('ID');
  const colDate = settingsHeaders.indexOf('日付');
  const colTime = settingsHeaders.indexOf('時間');
  const colLocation = settingsHeaders.indexOf('場所');
  const colTarget = settingsHeaders.indexOf('対象級');
  const colCapacity = settingsHeaders.indexOf('定員');
  const colStatus = settingsHeaders.indexOf('ステータス');

  const practices: Practice[] = [];
  for (let i = 1; i < settingsData.length; i++) {
    const row = settingsData[i];
    if (row[colStatus] === '受付中') {
      practices.push({
        id: String(row[colId]),
        date: formatDate(row[colDate]),
        time: String(row[colTime]),
        location: String(row[colLocation]),
        target: String(row[colTarget]),
        capacity: Number(row[colCapacity]) || 0,
        registeredCount: 0,
      });
    }
  }

  const dataSheet = ss.getSheetByName(DATA_SHEET_NAME);
  if (!dataSheet) throw new Error('登録データシートが見つかりません。');

  const dataValues = dataSheet.getDataRange().getValues();
  if (dataValues.length > 1) {
    const dataHeaders = dataValues[0] as string[];
    const dataColPracticeId = dataHeaders.indexOf('練習ID');
    const dataColCancel = dataHeaders.indexOf('キャンセル');

    const counts: { [key: string]: number } = {};
    for (let i = 1; i < dataValues.length; i++) {
      const row = dataValues[i];
      const pId = String(row[dataColPracticeId]);
      const isCanceled = !!row[dataColCancel];
      if (!isCanceled) {
        counts[pId] = (counts[pId] || 0) + 1;
      }
    }

    practices.forEach((p) => {
      p.registeredCount = counts[p.id] || 0;
    });
  }

  return practices;
}

/**
 * 登録データを送信するAPI
 */
export function submitRegistration(payload: RegistrationPayload): RegistrationResult {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(10000)) {
    throw new Error('現在サーバーが混み合っています。少し時間をおいて再度お試しください。');
  }

  try {
    const ss = getSpreadsheet();
    const practices = getActivePractices();

    for (const sel of payload.selections) {
      const pId = String(sel.practiceId);
      const practice = practices.find((p) => p.id === pId);

      if (!practice) {
        throw new Error(`受付終了したか、存在しない練習が含まれています。画面を更新してください。`);
      }
      if (practice.registeredCount >= practice.capacity) {
        throw new Error(
          `申し訳ありません。「${practice.date} ${practice.time}」の練習は先ほど定員に達しました。`
        );
      }
    }

    const dataSheet = ss.getSheetByName(DATA_SHEET_NAME) as GoogleAppsScript.Spreadsheet.Sheet;
    const timestamp = new Date();

    const rowsToInsert = payload.selections.map((sel) => [
      timestamp,
      payload.user.name,
      payload.user.ruby,
      payload.user.grade,
      sel.practiceId,
      sel.needKey ? '希望する' : '',
      sel.needWatch ? 'あり' : '',
      '',
    ]);

    rowsToInsert.forEach((row) => {
      dataSheet.appendRow(row);
    });

    return { success: true };
  } catch (error: any) {
    throw new Error(error.message);
  } finally {
    lock.releaseLock();
  }
}

export interface NewPracticePayload {
  date: string; // YYYY-MM-DD
  time: string;
  location: string;
  target: string;
  capacity: number;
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
    const ss = getSpreadsheet();
    const settingsSheet = ss.getSheetByName(
      SETTINGS_SHEET_NAME
    ) as GoogleAppsScript.Spreadsheet.Sheet;

    // 現在の最大IDを調べる
    const data = settingsSheet.getDataRange().getValues();
    let maxNum = 0;
    for (let i = 1; i < data.length; i++) {
      const idStr = String(data[i][0]);
      if (idStr.startsWith('P-')) {
        const num = parseInt(idStr.replace('P-', ''), 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    }

    const nextId = `P-${String(maxNum + 1).padStart(3, '0')}`;

    settingsSheet.appendRow([
      nextId,
      payload.date,
      payload.time,
      payload.location,
      payload.target,
      payload.capacity,
      '受付中',
    ]);

    return { success: true, newId: nextId };
  } catch (error: any) {
    throw new Error(error.message);
  } finally {
    lock.releaseLock();
  }
}

// -------------------------------------------------------------
// キャンセルAPI
// -------------------------------------------------------------

export interface UserRegistration {
  rowIndex: number;
  practice: Practice | undefined;
}

/**
 * ユーザーの有効な登録一覧を取得する
 */
export function getUserRegistrations(name: string, ruby: string): UserRegistration[] {
  const ss = getSpreadsheet();
  const dataSheet = ss.getSheetByName(DATA_SHEET_NAME);
  if (!dataSheet) return [];

  const data = dataSheet.getDataRange().getValues();
  if (data.length <= 1) return [];

  const headers = data[0] as string[];
  const colName = headers.indexOf('名前');
  const colRuby = headers.indexOf('フリガナ');
  const colPracticeId = headers.indexOf('練習ID');
  const colCancel = headers.indexOf('キャンセル');

  const practices = getActivePractices();

  const results: UserRegistration[] = [];

  // rowIndex is base-1 in GAS (row 1 is header, row 2 is first data)
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (String(row[colName]) === name && String(row[colRuby]) === ruby) {
      if (!row[colCancel]) {
        // Not canceled
        const pId = String(row[colPracticeId]);
        const p = practices.find((p) => p.id === pId);
        results.push({
          rowIndex: i + 1, // GAS getRange uses 1-based index
          practice: p,
        });
      }
    }
  }

  return results.filter((r) => r.practice !== undefined);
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
    const ss = getSpreadsheet();
    const dataSheet = ss.getSheetByName(DATA_SHEET_NAME) as GoogleAppsScript.Spreadsheet.Sheet;

    const headers = dataSheet.getRange(1, 1, 1, dataSheet.getLastColumn()).getValues()[0];
    const colCancel = headers.indexOf('キャンセル') + 1; // 1-based columns

    dataSheet.getRange(rowIndex, colCancel).setValue('キャンセル');

    return { success: true };
  } finally {
    lock.releaseLock();
  }
}

// -------------------------------------------------------------
// 参加者一覧API
// -------------------------------------------------------------

export interface PracticeResult {
  practice: Practice;
  participants: { name: string; grade: string; isKey: boolean; isWatch: boolean }[];
}

export function getPracticeResults(): PracticeResult[] {
  const ss = getSpreadsheet();
  const practices = getActivePractices();

  const dataSheet = ss.getSheetByName(DATA_SHEET_NAME);
  if (!dataSheet) return [];
  const data = dataSheet.getDataRange().getValues();
  if (data.length <= 1) return practices.map((p) => ({ practice: p, participants: [] }));

  const headers = data[0] as string[];
  const colName = headers.indexOf('名前');
  const colGrade = headers.indexOf('級・段位');
  const colPId = headers.indexOf('練習ID');
  const colKey = headers.indexOf('鍵当番');
  const colWatch = headers.indexOf('みまもり');
  const colCancel = headers.indexOf('キャンセル');

  // HashMap to group
  const map: Record<string, { name: string; grade: string; isKey: boolean; isWatch: boolean }[]> =
    {};

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (!row[colCancel]) {
      const pId = String(row[colPId]);
      if (!map[pId]) map[pId] = [];
      map[pId].push({
        name: String(row[colName]),
        grade: String(row[colGrade]),
        isKey: !!row[colKey],
        isWatch: !!row[colWatch],
      });
    }
  }

  return practices.map((p) => ({
    practice: p,
    participants: map[p.id] || [],
  }));
}

/**
 * Helper: 日付オブジェクトをYYYY/MM/DD形式にフォーマット
 */
function formatDate(dateObj: any): string {
  if (!(dateObj instanceof Date)) return String(dateObj);
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
}
