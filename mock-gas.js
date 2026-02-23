/**
 * ローカルテスト・プレビュー環境用の google.script.run モック
 * GAS環境外（localhost）でUIの動作テストを行うために読み込まれます。
 */

// モック用のインメモリストア（ローカルサーバー再起動時やリロード時にリセットされます）
let mockPractices = [
  {
    id: 'P-001',
    date: '2024/05/11',
    time: '13:00 - 17:00',
    location: '第一公民館',
    target: '全級',
    capacity: 20,
    registeredCount: 5,
  },
  {
    id: 'P-002',
    date: '2024/05/12',
    time: '09:00 - 12:00',
    location: '第二集会所',
    target: 'D級・E級',
    capacity: 15,
    registeredCount: 15,
  }, // 満員テスト用
];

let mockRegistrations = [
  {
    pId: 'P-001',
    name: 'かるた 太郎',
    ruby: 'カルタ タロウ',
    grade: 'C級',
    isKey: true,
    isWatch: false,
    canceled: false,
  },
  {
    pId: 'P-001',
    name: 'かるた 次郎',
    ruby: 'カルタ ジロウ',
    grade: 'D級',
    isKey: false,
    isWatch: true,
    canceled: false,
  },
];

window.google = {
  script: {
    run: {
      withSuccessHandler(callback) {
        this._successHandler = callback;
        return this;
      },
      withFailureHandler(callback) {
        this._failureHandler = callback;
        return this;
      },

      // 非同期シミュレートのためのラッパー
      _execute(logic) {
        setTimeout(() => {
          try {
            const res = logic();
            if (this._successHandler) this._successHandler(res);
          } catch (e) {
            if (this._failureHandler) this._failureHandler(e);
            else console.error('Unhandled GAS Error:', e);
          }
        }, 500); // 500msのネットワーク遅延エミュレート
      },

      // --- API Mocks ---

      getActivePractices() {
        this._execute(() => {
          // registeredCount は mockRegistrations から計算するよう更新（本番同様）
          return mockPractices.map((p) => {
            const count = mockRegistrations.filter((r) => r.pId === p.id && !r.canceled).length;
            return { ...p, registeredCount: count };
          });
        });
      },

      submitRegistration(payload) {
        this._execute(() => {
          const { user, selections } = payload;
          for (const sel of selections) {
            const p = mockPractices.find((p) => p.id === sel.practiceId);
            if (!p) throw new Error('存在しない練習が含まれています。');

            const currentCount = mockRegistrations.filter(
              (r) => r.pId === p.id && !r.canceled
            ).length;
            if (currentCount >= p.capacity) {
              throw new Error(`「${p.date} ${p.time}」の練習は定員に達しました。`);
            }

            mockRegistrations.push({
              pId: sel.practiceId,
              name: user.name,
              ruby: user.ruby,
              grade: user.grade,
              isKey: sel.needKey,
              isWatch: sel.needWatch,
              canceled: false,
            });
          }
          return { success: true };
        });
      },

      addPractice(payload) {
        this._execute(() => {
          const nextNum = mockPractices.length + 1;
          const newId = `P-${String(nextNum).padStart(3, '0')}`;
          mockPractices.push({
            id: newId,
            date: payload.date,
            time: payload.time,
            location: payload.location,
            target: payload.target,
            capacity: payload.capacity,
            registeredCount: 0,
          });
          return { success: true, newId };
        });
      },

      getUserRegistrations(name, ruby) {
        this._execute(() => {
          const results = [];
          mockRegistrations.forEach((r, idx) => {
            if (r.name === name && r.ruby === ruby && !r.canceled) {
              const p = mockPractices.find((p) => p.id === r.pId);
              if (p) results.push({ rowIndex: idx, practice: p });
            }
          });
          return results;
        });
      },

      cancelRegistration(rowIndex) {
        this._execute(() => {
          if (!mockRegistrations[rowIndex]) throw new Error('データが見つかりません。');
          mockRegistrations[rowIndex].canceled = true;
          return { success: true };
        });
      },

      getPracticeResults() {
        this._execute(() => {
          return mockPractices.map((p) => {
            const participants = mockRegistrations
              .filter((r) => r.pId === p.id && !r.canceled)
              .map((r) => ({ name: r.name, grade: r.grade, isKey: r.isKey, isWatch: r.isWatch }));

            return {
              practice: { ...p, registeredCount: participants.length },
              participants,
            };
          });
        });
      },
    },
  },
};
