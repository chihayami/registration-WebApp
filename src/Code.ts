/**
 * 練習参加登録システム GASバックエンド (TypeScript版)
 * 意図: Webアプリとして公開し、スプレッドシートへの安全な書き込み（排他制御・定員チェック）を行う。
 */

import { SETTINGS_SHEET_NAME, DATA_SHEET_NAME, VENUE_SHEET_NAME } from './constants';
import { getSpreadsheet } from './utils/spreadsheet';

// 各種API関数のエクスポート。これらは build.js を経由してグローバル関数として公開されます。
export { getActivePractices, addPractice } from './api/practice';
export { submitRegistration, getUserRegistrations, cancelRegistration, getPracticeResults } from './api/registration';
export { getVenues, saveVenues } from './api/venue';

/**
 * Webアプリへアクセスした際のエントリーポイント
 */
export function doGet(e: GoogleAppsScript.Events.DoGet): GoogleAppsScript.HTML.HtmlOutput {
  const page = e.parameter.page || 'index';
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
    // 存在しないページが指定された場合は index にフォールバックする
    const fallbackTemplate = HtmlService.createTemplateFromFile('index');
    fallbackTemplate.SCRIPT_URL = ScriptApp.getService().getUrl();
    return fallbackTemplate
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
      '級・段位',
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

  settingsSheet.setFrozenRows(1);
  dataSheet.setFrozenRows(1);
  venueSheet.setFrozenRows(1);
}
