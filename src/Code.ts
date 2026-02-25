/**
 * 練習参加登録システム GASバックエンド (TypeScript版)
 * 意図: Webアプリとして公開し、スプレッドシートへの安全な書き込み（排他制御・定員チェック）を行う。
 */

import { SETTINGS_SHEET_NAME, DATA_SHEET_NAME, VENUE_SHEET_NAME, GRADE_SHEET_NAME, PAST_SUMMARY_SHEET_NAME, PAST_DATA_SHEET_NAME } from './constants';
import { getSpreadsheet } from './utils/spreadsheet';

// 各種API関数のエクスポート。これらは build.js を経由してグローバル関数として公開されます。
export { getActivePractices, addPractice } from './api/practice';
export { submitRegistration, getUserRegistrations, cancelRegistration, getPracticeResults } from './api/registration';
export { getVenues, saveVenues } from './api/venue';
export { getGrades, saveGrades } from './api/grade';
export { archivePastPractices, getPastPracticeResults } from './api/archive';

// 自身のファイル内でも利用するため、importも行います
import { getActivePractices as _getActivePractices, addPractice as _addPractice } from './api/practice';
import { submitRegistration as _submitRegistration, getUserRegistrations as _getUserRegistrations, cancelRegistration as _cancelRegistration, getPracticeResults as _getPracticeResults } from './api/registration';
import { getVenues as _getVenues, saveVenues as _saveVenues } from './api/venue';
import { getGrades as _getGrades, saveGrades as _saveGrades } from './api/grade';
import { archivePastPractices as _archivePastPractices, getPastPracticeResults as _getPastPracticeResults } from './api/archive';

/**
 * APIの共通レスポンス作成関数
 */
function createJsonResponse(data: any): GoogleAppsScript.Content.TextOutput {
  const out = ContentService.createTextOutput(JSON.stringify(data));
  out.setMimeType(ContentService.MimeType.JSON);
  return out;
}

/**
 * GET リクエストのエンドポイント (データ取得)
 */
export function doGet(e: GoogleAppsScript.Events.DoGet): GoogleAppsScript.Content.TextOutput {
  const action = e.parameter.action;

  try {
    switch (action) {
      case 'getActivePractices':
        return createJsonResponse({ success: true, data: _getActivePractices() });
      case 'getPracticeResults':
        return createJsonResponse({ success: true, data: _getPracticeResults() });
      case 'getPastPracticeResults':
        return createJsonResponse({ success: true, data: _getPastPracticeResults() });
      case 'getVenues':
        return createJsonResponse({ success: true, data: _getVenues() });
      case 'getGrades':
        return createJsonResponse({ success: true, data: _getGrades() });
      case 'getUserRegistrations':
        return createJsonResponse({
          success: true,
          data: _getUserRegistrations(e.parameter.lastName || '', e.parameter.firstName || '')
        });
      default:
        return createJsonResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error: any) {
    return createJsonResponse({ success: false, error: error.message });
  }
}

/**
 * POST リクエストのエンドポイント (データ書き込み)
 * CORS制約を回避するため、リクエストは text/plain で payload パラメータ等に詰めてもらう前提
 */
export function doPost(e: GoogleAppsScript.Events.DoPost): GoogleAppsScript.Content.TextOutput {
  try {
    // text/plain で送られてきた JSON 文字列をパースする
    const postData = JSON.parse(e.postData.contents);
    const action = postData.action;

    switch (action) {
      case 'submitRegistration':
        _submitRegistration(postData.payload);
        return createJsonResponse({ success: true });
      case 'addPractice':
        _addPractice(postData.payload);
        return createJsonResponse({ success: true });
      case 'cancelRegistration':
        _cancelRegistration(postData.payload); // rowIndex
        return createJsonResponse({ success: true });
      case 'saveVenues':
        _saveVenues(postData.payload); // venueNames array
        return createJsonResponse({ success: true });
      case 'saveGrades':
        _saveGrades(postData.payload); // gradeNames array
        return createJsonResponse({ success: true });
      case 'archivePastPractices':
        return createJsonResponse({ success: true, data: _archivePastPractices() });
      default:
        return createJsonResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error: any) {
    return createJsonResponse({ success: false, error: error.message });
  }
}

/**
 * 初期構築用スクリプト（スプレッドシートの準備）
 */
export function setupSpreadsheet(): void {
  const spreadsheet = getSpreadsheet();

  let settingsSheet = spreadsheet.getSheetByName(SETTINGS_SHEET_NAME);
  if (!settingsSheet) {
    settingsSheet = spreadsheet.insertSheet(SETTINGS_SHEET_NAME);
  }
  settingsSheet
    .getRange('A1:H1')
    .setValues([['ID', '日付', '開始時刻', '終了時刻', '場所', '対象級', '定員', 'ステータス']]);

  // D = 終了時刻, E = 場所, F = 対象級, G = 定員, H = ステータス
  // ステータスは堅牢な数式を使用する(INDIRECTで列ずれを防止)。
  const formulaStatus = `=IF(INDIRECT("B"&ROW())="","",IF(TODAY()>DATEVALUE(INDIRECT("B"&ROW())), "過去", IF(COUNTIFS(INDIRECT("'登録データ'!E:E"), INDIRECT("A"&ROW()), INDIRECT("'登録データ'!H:H"), "")>=INDIRECT("G"&ROW()), "満員", "受付中")))`;

  settingsSheet.getRange('A2:H3').setValues([
    ['P-001', '2026/02/24', '13:00', '17:00', '第一公民館', '全級', 20, formulaStatus],
    ['P-002', '2026/02/25', '09:00', '12:00', '第二集会所', 'D級・E級', 15, formulaStatus],
  ]);

  let dataSheet = spreadsheet.getSheetByName(DATA_SHEET_NAME);
  if (!dataSheet) {
    dataSheet = spreadsheet.insertSheet(DATA_SHEET_NAME);
  }
  dataSheet.getRange('A1:H1').setValues([
    [
      'タイムスタンプ',
      '苗字',
      '名前',
      '級',
      '練習ID',
      '鍵当番',
      'みまもり',
      'キャンセル'
    ]
  ]);

  let venueSheet = spreadsheet.getSheetByName(VENUE_SHEET_NAME);
  if (!venueSheet) {
    venueSheet = spreadsheet.insertSheet(VENUE_SHEET_NAME);
  }
  venueSheet.getRange('A1:A1').setValues([['会場名']]);
  venueSheet.getRange('A2:A3').setValues([['第一公民館'], ['第二集会所']]);

  let gradeSheet = spreadsheet.getSheetByName(GRADE_SHEET_NAME);
  if (!gradeSheet) {
    gradeSheet = spreadsheet.insertSheet(GRADE_SHEET_NAME);
  }
  gradeSheet.getRange('A1:A1').setValues([['級名']]);
  gradeSheet.getRange('A2:A10').setValues([['A級'], ['B級'], ['C級'], ['D級'], ['E級'], ['F級'], ['G級'], ['準G級'], ['入門']]);

  // 過去ログ用シートの作成
  let pastSummarySheet = spreadsheet.getSheetByName(PAST_SUMMARY_SHEET_NAME);
  if (!pastSummarySheet) {
    pastSummarySheet = spreadsheet.insertSheet(PAST_SUMMARY_SHEET_NAME);
    pastSummarySheet.getRange('A1:I1').setValues([
      ['ID', '日付', '開始時刻', '終了時刻', '場所', '対象級', '定員', '参加者数', 'アーカイブ日時']
    ]);
  }

  let pastDataSheet = spreadsheet.getSheetByName(PAST_DATA_SHEET_NAME);
  if (!pastDataSheet) {
    pastDataSheet = spreadsheet.insertSheet(PAST_DATA_SHEET_NAME);
    pastDataSheet.getRange('A1:I1').setValues([
      ['タイムスタンプ', '苗字', '名前', '級', '練習ID', '鍵当番', 'みまもり', 'キャンセル', 'アーカイブ日時']
    ]);
  }

  settingsSheet.setFrozenRows(1);
  dataSheet.setFrozenRows(1);
  venueSheet.setFrozenRows(1);
  gradeSheet.setFrozenRows(1);
  pastSummarySheet.setFrozenRows(1);
  pastDataSheet.setFrozenRows(1);
}
