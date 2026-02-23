import {
  getActivePractices,
  addPractice,
  submitRegistration,
  cancelRegistration,
  getUserRegistrations,
  getPracticeResults,
} from '../src/Code';
import { NewPracticePayload } from '../src/types/index';

// --- SpreadsheetApp 高機能モック ---

class MockRange {
  sheetData: any[][];
  startRow: number;
  startCol: number;
  numRows: number;
  numCols: number;

  constructor(
    sheetData: any[][],
    startRow: number,
    startCol: number,
    numRows: number,
    numCols: number
  ) {
    this.sheetData = sheetData;
    this.startRow = startRow; // 1-based
    this.startCol = startCol; // 1-based
    this.numRows = numRows;
    this.numCols = numCols;
  }

  getValues() {
    const values: any[][] = [];
    for (let i = 0; i < this.numRows; i++) {
      const row: any[] = [];
      for (let j = 0; j < this.numCols; j++) {
        const rIdx = this.startRow - 1 + i;
        const cIdx = this.startCol - 1 + j;
        // データが存在しないセルは空文字とする
        row.push(
          (this.sheetData[rIdx] && this.sheetData[rIdx][cIdx]) !== undefined
            ? this.sheetData[rIdx][cIdx]
            : ''
        );
      }
      values.push(row);
    }
    return values;
  }

  setValue(val: any) {
    const rIdx = this.startRow - 1;
    const cIdx = this.startCol - 1;
    // 行が存在しなければ拡張する
    while (this.sheetData.length <= rIdx) this.sheetData.push([]);
    this.sheetData[rIdx][cIdx] = val;
  }
}

class MockSheet {
  name: string;
  data: any[][];

  constructor(name: string, initialData: any[][]) {
    this.name = name;
    // シャローコピーだと他テストと干渉するためディープコピーする
    this.data = JSON.parse(JSON.stringify(initialData)) as any[][];
  }

  getDataRange() {
    const rows = Math.max(1, this.data.length);
    const cols = Math.max(1, ...this.data.map((r) => r.length));
    return new MockRange(this.data, 1, 1, rows, cols);
  }

  getRange(row: number, col: number, numRows = 1, numCols = 1) {
    return new MockRange(this.data, row, col, numRows, numCols);
  }

  appendRow(rowArray: any[]) {
    // 現在の最大列数と、追加する行の長さを比較して最大列数を更新する
    const currentMaxCols = this.getLastColumn();
    const newMaxCols = Math.max(currentMaxCols, rowArray.length);

    // 既存のすべての行を新しい最大列数に合わせる（不足分は空文字で埋める）
    for (let i = 0; i < this.data.length; i++) {
      while (this.data[i].length < newMaxCols) {
        this.data[i].push('');
      }
    }

    // 追加する行も同じ長さに合わせる
    const newRow = [...rowArray];
    while (newRow.length < newMaxCols) {
      newRow.push('');
    }
    this.data.push(newRow);
  }

  getLastColumn() {
    return Math.max(1, ...this.data.map((r) => r.length));
  }

  getLastRow() {
    return this.data.length;
  }

  // deleteRowの実装（行の削除：1-based）
  deleteRow(rowPosition: number) {
    if (rowPosition >= 1 && rowPosition <= this.data.length) {
      this.data.splice(rowPosition - 1, 1);
    }
  }
}

class MockSpreadsheet {
  sheets: Map<string, MockSheet>;

  constructor() {
    this.sheets = new Map();
  }

  addSheet(name: string, data: any[][]) {
    const sheet = new MockSheet(name, data);
    this.sheets.set(name, sheet);
    return sheet;
  }

  getSheetByName(name: string) {
    return this.sheets.get(name) || null;
  }
}

let mockSS: MockSpreadsheet;

const mockSpreadsheetApp = {
  getActiveSpreadsheet: () => mockSS,
};

// @ts-ignore
global.SpreadsheetApp = mockSpreadsheetApp;

const mockLockService = {
  getScriptLock: () => ({
    tryLock: () => true,
    releaseLock: () => { },
  }),
};

// @ts-ignore
global.LockService = mockLockService;

const mockCacheService = {
  getScriptCache: () => ({
    get: (key: string) => null,
    put: (key: string, value: string, expiration?: number) => { },
    remove: (key: string) => { }
  })
};

// @ts-ignore
global.CacheService = mockCacheService;

describe('Code.ts API Tests', () => {
  beforeEach(() => {
    mockSS = new MockSpreadsheet();

    // 初期データのセットアップ
    mockSS.addSheet('設定', [
      ['ID', '日付', '開始時刻', '終了時刻', '場所', '対象級', '定員', 'ステータス'],
      ['P-001', '2024/05/11', '13:00', '17:00', '第一公民館', '全級', 20, '受付中'],
    ]);

    mockSS.addSheet('登録データ', [
      [
        'タイムスタンプ',
        '苗字',
        '名前',
        '級・段位',
        '練習ID',
        '鍵当番',
        'みまもり',
        'キャンセル',
      ],
      ['2024-05-01', 'テスト', '太郎', 'C級', 'P-001', '希望する', '', ''],
    ]);
  });

  test('getActivePractices 開催中の練習と登録者数を取得できるか', () => {
    const practices = getActivePractices();
    expect(practices.length).toBe(1);
    expect(practices[0].id).toBe('P-001');
    expect(practices[0].registeredCount).toBe(1); // 1人が登録している
    expect(practices[0].capacity).toBe(20);
  });

  test('addPractice 新しい練習を追加できるか', () => {
    const payload: NewPracticePayload = {
      date: '2024-06-01',
      startTime: '13:00',
      endTime: '17:00',
      location: '第二集会所',
      target: '全級',
      capacity: 15,
    };
    const res = addPractice(payload);

    expect(res.success).toBe(true);
    expect(res.newId).toBe('P-002');

    const settingsSheet = mockSS.getSheetByName('設定');
    expect(settingsSheet?.data.length).toBe(3);
    expect(settingsSheet?.data[2][0]).toBe('P-002');
    expect(settingsSheet?.data[2][4]).toBe('第二集会所');
    expect(settingsSheet?.data[2][7]).toContain('受付中'); // 数式モックはされないのでテスト環境による
  });

  test('submitRegistration 参加登録を行い、登録データシートに追記されるか', () => {
    const payload = {
      user: { lastName: '新規', firstName: '次郎', grade: 'D級' },
      selections: [{ practiceId: 'P-001', needKey: false, needWatch: true }],
    };

    const res = submitRegistration(payload);
    expect(res.success).toBe(true);

    const dataSheet = mockSS.getSheetByName('登録データ');
    expect(dataSheet?.data.length).toBe(3); // ヘッダー + 既存1行 + 今回の1行
    expect(dataSheet?.data[2][1]).toBe('新規');
    expect(dataSheet?.data[2][2]).toBe('次郎');
    expect(dataSheet?.data[2][4]).toBe('P-001'); // 練習ID
    expect(dataSheet?.data[2][6]).toBe('あり'); // みまもり希望
  });

  test('cancelRegistration 登録をキャンセル(ステータス更新)できるか', () => {
    // まずユーザーを検索
    let userRegs = getUserRegistrations('テスト', '太郎'); // 苗字名前で検索
    expect(userRegs.length).toBe(1);
    const targetRowIndex = userRegs[0].rowIndex; // GASのrowは1-based
    expect(targetRowIndex).toBe(2);

    // キャンセル実行
    const res = cancelRegistration(targetRowIndex);
    expect(res.success).toBe(true);

    // シート上で「キャンセル」列（H列 / index 7）に書き込まれているか
    const dataSheet = mockSS.getSheetByName('登録データ');
    expect(dataSheet?.data[1][7]).toBe('キャンセル'); // row 2 (index 1), col 8 (index 7)

    // 再検索するとヒットしなくなる
    userRegs = getUserRegistrations('テスト', '太郎');
    expect(userRegs.length).toBe(0);
  });

  test('submitRegistration 存在しない練習IDを指定した場合はエラーになるか', () => {
    const payload = {
      user: { lastName: '無効', firstName: '太郎', grade: 'D級' },
      selections: [{ practiceId: 'P-999', needKey: false, needWatch: false }],
    };

    expect(() => submitRegistration(payload)).toThrow('受付終了したか、存在しない練習が含まれています');
  });

  test('submitRegistration 定員オーバーの練習に登録しようとするとエラーになるか', () => {
    // 定員1名の練習を追加する
    const newPractice = addPractice({
      date: '2024-07-01',
      startTime: '18:00',
      endTime: '21:00',
      location: '第三集会所',
      target: '全級',
      capacity: 1,
    });

    expect(newPractice.success).toBe(true);
    const pId = newPractice.newId;

    // 1人目の登録（成功するはず）
    const res1 = submitRegistration({
      user: { lastName: '一番', firstName: '太郎', grade: 'A級' },
      selections: [{ practiceId: pId, needKey: false, needWatch: false }],
    });
    expect(res1.success).toBe(true);

    // 2人目の登録（定員オーバーで失敗するはず）
    const payload2 = {
      user: { lastName: '二番', firstName: '次郎', grade: 'B級' },
      selections: [{ practiceId: pId, needKey: false, needWatch: false }],
    };
    expect(() => submitRegistration(payload2)).toThrow(`申し訳ありません。「2024/07/01 18:00-21:00」の練習は先ほど定員に達しました`);
  });

  test('getUserRegistrations 特定ユーザーの有効な登録のみを取得できるか', () => {
    // 初期状態で「テスト 太郎」が「P-001」に登録済み（既存データを使用）
    const regs = getUserRegistrations('テスト', '太郎');
    expect(regs.length).toBe(1);
    expect(regs[0].practice?.id).toBe('P-001');

    // P-001 の登録をキャンセル
    cancelRegistration(regs[0].rowIndex);

    // キャンセルされたものは取得されないはず
    const regsAfterCancel = getUserRegistrations('テスト', '太郎');
    expect(regsAfterCancel.length).toBe(0);
  });

  test('getPracticeResults 練習ごとに参加者が正しくグループ化されるか', () => {
    // 初期状態: P-001 に "テスト 太郎" が1人参加している状態
    const results1 = getPracticeResults();
    expect(results1.length).toBe(1); // activeな練習は P-001 のみ
    expect(results1[0].practice.id).toBe('P-001');
    expect(results1[0].participants.length).toBe(1);
    expect(results1[0].participants[0].lastName).toBe('テスト');
    expect(results1[0].participants[0].firstName).toBe('太郎');
    expect(results1[0].participants[0].isKey).toBe(true); // "希望する" と設定されている

    // もう1人追加
    submitRegistration({
      user: { lastName: '追加', firstName: '太郎', grade: 'C級' },
      selections: [{ practiceId: 'P-001', needKey: false, needWatch: true }],
    });

    const results2 = getPracticeResults();
    expect(results2[0].participants.length).toBe(2);
    expect(results2[0].participants[1].lastName).toBe('追加');
    expect(results2[0].participants[1].firstName).toBe('太郎');
    expect(results2[0].participants[1].isWatch).toBe(true);
  });
});
