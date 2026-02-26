/**
 * スクリプトと紐付いているスプレッドシートのIDを取得する。
 */
export const getSpreadsheet = (): GoogleAppsScript.Spreadsheet.Spreadsheet =>
  SpreadsheetApp.getActiveSpreadsheet();

/**
 * 日付オブジェクトをYYYY/MM/DD形式にフォーマットする
 */
export function formatDate(dateObj: any): string {
  if (!(dateObj instanceof Date)) {
    // 文字列等からパースを試みる
    const parsedDate = new Date(dateObj);
    if (!isNaN(parsedDate.getTime())) {
      dateObj = parsedDate;
    } else {
      return String(dateObj);
    }
  }
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}/${month}/${day}`;
}

/**
 * ヘッダー名に基づいて指定したシートの末尾に1行追加する。
 * 列順序が変更されても、ヘッダー名が一致する列に正しくデータを挿入する設計。
 * 
 * @param sheet 対象のシート
 * @param rowDataKeyValues ヘッダー名をキー、追加する値をバリューとしたオブジェクト
 */
export function appendRowByHeaders(
  sheet: GoogleAppsScript.Spreadsheet.Sheet,
  rowDataKeyValues: Record<string, any>
): void {
  // 1行目のヘッダーを取得
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] as string[];
  const newRow: any[] = new Array(headers.length).fill('');

  let maxIndex = -1;
  headers.forEach((header, index) => {
    if (header in rowDataKeyValues) {
      newRow[index] = rowDataKeyValues[header];
      maxIndex = Math.max(maxIndex, index);
    }
  });

  // 末尾の空列分を切り詰める（無駄な空セル追加を防ぐため）
  const finalRow = newRow.slice(0, maxIndex + 1);
  sheet.appendRow(finalRow);
}

/**
 * 行データからヘッダー名をキーとして値を取得するオブジェクトを生成する
 * 列の追加・削除があってもインデックスのズレを吸収する。
 * 
 * @param headers ヘッダー配列
 * @param rowData 行データ配列
 */
export function mapRowToHeaders(headers: string[], rowData: any[]): Record<string, any> {
  const mappedData: Record<string, any> = {};
  headers.forEach((header, index) => {
    mappedData[header] = rowData[index];
  });
  return mappedData;
}
