/**
 * GASとの通信を担うAPIクライアント
 * 従来の google.script.run と同等のインターフェイスを提供します。
 */

import { config } from './config.js';

const isMockMode = config.USE_MOCK === true;

class ApiClient {
  constructor() {
    this.successHandler = null;
    this.failureHandler = null;
  }

  withSuccessHandler(handler) {
    this.successHandler = handler;
    return this;
  }

  withFailureHandler(handler) {
    this.failureHandler = handler;
    return this;
  }

  async _executeGet(action, params = {}) {
    if (isMockMode) {
      console.warn(`[Mock Mode] GET action: ${action}`, params);
      setTimeout(() => this._handleMockGet(action, params), 500);
      return;
    }

    if (!config.GAS_API_URL || config.GAS_API_URL === 'YOUR_GAS_WEB_APP_URL_HERE') {
      const errorMsg = 'GAS_API_URLが設定されていません。config.jsを確認してください。';
      if (this.failureHandler) {
        this.failureHandler(new Error(errorMsg));
      } else {
        console.error(errorMsg);
      }
      return;
    }

    const url = new URL(config.GAS_API_URL);
    url.searchParams.append('action', action);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.append(key, value);
    }

    try {
      const response = await fetch(url.toString(), {
        method: 'GET',
      });

      const json = await response.json();
      if (json.success) {
        if (this.successHandler) this.successHandler(json.data);
      } else {
        throw new Error(json.error || 'API Error');
      }
    } catch (err) {
      if (this.failureHandler) this.failureHandler(err);
      else console.error('API Error:', err);
    }
  }

  async _executePost(action, payload) {
    if (isMockMode) {
      console.warn(`[Mock Mode] POST action: ${action}`, payload);
      setTimeout(() => {
        if (this.successHandler) this.successHandler({ newId: 'MOCK_ID_123' });
      }, 500);
      return;
    }

    if (!config.GAS_API_URL || config.GAS_API_URL === 'YOUR_GAS_WEB_APP_URL_HERE') {
      const errorMsg = 'GAS_API_URLが設定されていません。config.jsを確認してください。';
      if (this.failureHandler) {
        this.failureHandler(new Error(errorMsg));
      } else {
        console.error(errorMsg);
      }
      return;
    }

    try {
      const response = await fetch(config.GAS_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain', // CORS preflight を回避するため text/plain 
        },
        body: JSON.stringify({ action, payload })
      });

      const json = await response.json();
      if (json.success) {
        if (this.successHandler) this.successHandler(json.data);
      } else {
        throw new Error(json.error || 'API Error');
      }
    } catch (err) {
      if (this.failureHandler) this.failureHandler(err);
      else console.error('API Error:', err);
    }
  }

  _handleMockGet(action, params) {
    let data;
    switch (action) {
      case 'getActivePractices':
        data = [
          { id: "P1", date: "2024/05/11", startTime: "13:00", endTime: "17:00", location: "第一公民館", target: "全級", capacity: 20, status: "過去", registeredCount: 5 },
          { id: "P2", date: "2026/02/25", startTime: "09:00", endTime: "17:00", location: "第二公民館", target: "A・B級", capacity: 10, status: "受付中", registeredCount: 10 },
          { id: "P3", date: "2026/02/28", startTime: "13:00", endTime: "17:00", location: "第一公民館", target: "C・D級", capacity: 15, status: "受付中", registeredCount: 14 }
        ];
        break;
      case 'getVenues':
        data = [{ name: "第一公民館" }, { name: "第二集会所" }];
        break;
      case 'getPracticeResults':
        data = [
          {
            practice: { date: "2026/02/25", time: "09:00 - 17:00", location: "第二公民館", target: "A・B級", capacity: 10, registeredCount: 2 },
            participants: [
              { lastName: "かるた", firstName: "太郎", grade: "A", isKey: true, isWatch: false },
              { lastName: "かるた", firstName: "花子", grade: "B", isKey: false, isWatch: true }
            ]
          }
        ];
        break;
      case 'getPastPracticeResults':
        data = [
          {
            practice: { id: "P_OLD", date: "2024/05/11", startTime: "13:00", endTime: "17:00", location: "第一公民館", target: "全級", capacity: 20, registeredCount: 5, status: "過去" },
            participants: [
              { lastName: "過去", firstName: "一郎", grade: "C", isKey: false, isWatch: false }
            ]
          }
        ];
        break;
      case 'getUserRegistrations':
        data = [
          { rowIndex: 3, practice: { date: "2026/02/25", time: "09:00 - 17:00", location: "第二公民館" } }
        ];
        break;
      default:
        data = [];
    }
    if (this.successHandler) this.successHandler(data);
  }

  // ==== API Methods ====

  getActivePractices() {
    this._executeGet('getActivePractices');
  }

  getPracticeResults() {
    this._executeGet('getPracticeResults');
  }

  getVenues() {
    this._executeGet('getVenues');
  }

  getUserRegistrations(lastName, firstName) {
    this._executeGet('getUserRegistrations', { lastName, firstName });
  }

  submitRegistration(payload) {
    this._executePost('submitRegistration', payload);
  }

  addPractice(payload) {
    this._executePost('addPractice', payload);
  }

  cancelRegistration(rowIndex) {
    this._executePost('cancelRegistration', rowIndex);
  }

  saveVenues(venueNames) {
    this._executePost('saveVenues', venueNames);
  }

  archivePastPractices() {
    this._executePost('archivePastPractices');
  }

  getPastPracticeResults() {
    this._executeGet('getPastPracticeResults');
  }
}

// グローバルに露出させる (従来の google.script.run の代わり)
export const api = () => new ApiClient();
