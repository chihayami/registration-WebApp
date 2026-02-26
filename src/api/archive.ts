import {
  SETTINGS_SHEET_NAME,
  DATA_SHEET_NAME,
  PAST_SUMMARY_SHEET_NAME,
  PAST_DATA_SHEET_NAME,
} from '../constants';
import { PracticeResult } from '../types/index';
import { getSpreadsheet, mapRowToHeaders, appendRowByHeaders } from '../utils/spreadsheet';

export function archivePastPractices(): { success: boolean, archivedCount: number } {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('サーバーが混み合っています。少し時間をおいて再実行してください。');
  }

  try {
    const spreadsheet = getSpreadsheet();
    const settingsSheet = spreadsheet.getSheetByName(SETTINGS_SHEET_NAME);
    const dataSheet = spreadsheet.getSheetByName(DATA_SHEET_NAME);
    const pastSummarySheet = spreadsheet.getSheetByName(PAST_SUMMARY_SHEET_NAME);
    const pastDataSheet = spreadsheet.getSheetByName(PAST_DATA_SHEET_NAME);

    if (!settingsSheet || !dataSheet || !pastSummarySheet || !pastDataSheet) {
      throw new Error('アーカイブ用シートが見つかりません。setupSpreadsheet()を再実行して作成してください。');
    }

    const settingsData = settingsSheet.getDataRange().getValues();
    const settingsHeaders = settingsData[0] as string[];
    const now = new Date();
    // Compare dates primarily
    now.setHours(0, 0, 0, 0);

    const rowsToDeleteFromSettings: number[] = [];
    const practiceIdsToArchive: string[] = [];
    const practicesToArchive: any[] = [];

    // アーカイブ対象の練習（過去になったもの）を特定
    for (let i = 1; i < settingsData.length; i++) {
      const row = settingsData[i];
      const mappedParam = mapRowToHeaders(settingsHeaders, row);
      const practiceDateStr = String(mappedParam['日付']);
      const practiceDate = new Date(practiceDateStr);
      practiceDate.setHours(0, 0, 0, 0);

      // GASの数式で評価されたステータスが「過去」であるか、日付が今日より前の場合
      if (mappedParam['ステータス'] === '過去' || practiceDate < now) {
        practiceIdsToArchive.push(String(mappedParam['ID']));
        rowsToDeleteFromSettings.push(i + 1); // 行番号は1-indexed
        practicesToArchive.push(mappedParam);
      }
    }

    if (practiceIdsToArchive.length === 0) {
      return { success: true, archivedCount: 0 };
    }

    const registrationsData = dataSheet.getDataRange().getValues();
    const registrationsHeaders = registrationsData[0] as string[];
    const rowsToDeleteFromData: number[] = [];
    const registrationsToArchive: any[] = [];

    // それぞれの練習に紐づく登録データを取得してカウント
    const participantCounts: Record<string, number> = {};

    for (let i = 1; i < registrationsData.length; i++) {
      const row = registrationsData[i];
      const mappedRow = mapRowToHeaders(registrationsHeaders, row);
      const practiceId = String(mappedRow['練習ID']);

      // 該当の過去の練習の登録データなら
      if (practiceIdsToArchive.includes(practiceId)) {
        rowsToDeleteFromData.push(i + 1);
        registrationsToArchive.push(mappedRow);

        // キャンセルされていなければカウントアップ
        if (!mappedRow['キャンセル']) {
          participantCounts[practiceId] = (participantCounts[practiceId] || 0) + 1;
        }
      }
    }

    // 過去サマリーシートへの書き込み
    practicesToArchive.forEach(p => {
      const pId = String(p['ID']);
      appendRowByHeaders(pastSummarySheet, {
        'ID': pId,
        '日付': p['日付'],
        '開始時刻': p['開始時刻'],
        '終了時刻': p['終了時刻'],
        '場所': p['場所'],
        '対象級': p['対象級'],
        '定員': p['定員'],
        '参加者数': participantCounts[pId] || 0,
        'アーカイブ日時': new Date().toISOString()
      });
    });

    // 過去データシートへの書き込み
    registrationsToArchive.forEach(reg => {
      appendRowByHeaders(pastDataSheet, {
        'タイムスタンプ': reg['タイムスタンプ'],
        '苗字': reg['苗字'],
        '名前': reg['名前'],
        '級・段位': reg['級・段位'],
        '練習ID': reg['練習ID'],
        '鍵当番': reg['鍵当番'],
        'みまもり': reg['みまもり'],
        'キャンセル': reg['キャンセル'],
        'アーカイブ日時': new Date().toISOString()
      });
    });

    // 元シートから行を削除（下から削除しないとインデックスがずれる）
    rowsToDeleteFromData.sort((a, b) => b - a).forEach(rowNum => {
      dataSheet.deleteRow(rowNum);
    });

    rowsToDeleteFromSettings.sort((a, b) => b - a).forEach(rowNum => {
      settingsSheet.deleteRow(rowNum);
    });

    return { success: true, archivedCount: practiceIdsToArchive.length };
  } catch (error: any) {
    throw new Error(error.message);
  } finally {
    lock.releaseLock();
  }
}

export function getPastPracticeResults(): PracticeResult[] {
  const spreadsheet = getSpreadsheet();
  const pastSummarySheet = spreadsheet.getSheetByName(PAST_SUMMARY_SHEET_NAME);
  const pastDataSheet = spreadsheet.getSheetByName(PAST_DATA_SHEET_NAME);

  if (!pastSummarySheet || !pastDataSheet) {
    throw new Error('アーカイブ用シートが見つかりません。setupSpreadsheet()を実行してください。');
  }

  const summaryValues = pastSummarySheet.getDataRange().getValues();
  if (summaryValues.length <= 1) return [];

  const summaryHeaders = summaryValues[0] as string[];
  const results: PracticeResult[] = [];

  for (let i = 1; i < summaryValues.length; i++) {
    const row = summaryValues[i];
    const mapped = mapRowToHeaders(summaryHeaders, row);
    const pId = String(mapped['ID']);

    if (pId) {
      results.push({
        practice: {
          id: pId,
          date: String(mapped['日付']),
          startTime: String(mapped['開始時刻']),
          endTime: String(mapped['終了時刻']),
          location: String(mapped['場所']),
          target: String(mapped['対象級']),
          capacity: Number(mapped['定員']),
          status: '過去',
          registeredCount: Number(mapped['参加者数']) || 0
        },
        participants: []
      });
    }
  }

  const dataValues = pastDataSheet.getDataRange().getValues();
  if (dataValues.length > 1) {
    const dataHeaders = dataValues[0] as string[];

    for (let i = 1; i < dataValues.length; i++) {
      const row = dataValues[i];
      const mapped = mapRowToHeaders(dataHeaders, row);
      const pId = String(mapped['練習ID']);

      if (!mapped['キャンセル']) {
        const result = results.find(r => r.practice.id === pId);
        if (result) {
          result.participants.push({
            lastName: String(mapped['苗字']),
            firstName: String(mapped['名前']),
            grade: String(mapped['級・段位']),
            isKey: !!mapped['鍵当番'],
            isWatch: !!mapped['みまもり']
          });
        }
      }
    }
  }

  // 日付の降順（新しいものが上）になるようにソート
  results.sort((a, b) => {
    return new Date(b.practice.date).getTime() - new Date(a.practice.date).getTime();
  });

  return results;
}
