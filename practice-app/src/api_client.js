/**
 * GASとの通信を担うAPIクライアント
 * 意図: フロントエンドからバックエンド(GAS)への通信とエラーハンドリングを抽象化します。
 */

import { config } from './config.js';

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

  /**
   * 意図: GETリクエストを送信してデータを取得します。
   */
  async _executeGet(action, params = {}) {
    if (!config.GAS_API_URL || config.GAS_API_URL === 'YOUR_GAS_WEB_APP_URL_HERE') {
      const errorMsg = 'GAS_API_URLが設定されていません。config.jsを確認してください。';
      if (this.failureHandler) this.failureHandler(new Error(errorMsg));
      else console.error(errorMsg);
      return;
    }

    const url = new URL(config.GAS_API_URL);
    url.searchParams.append('action', action);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.append(key, value);
    }

    try {
      const response = await fetch(url.toString(), { method: 'GET' });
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

  /**
   * 意図: POSTリクエストを送信してデータの作成・更新・削除を行います。CORS制約回避のためtext/plainを使用します。
   */
  async _executePost(action, payload) {
    if (!config.GAS_API_URL || config.GAS_API_URL === 'YOUR_GAS_WEB_APP_URL_HERE') {
      const errorMsg = 'GAS_API_URLが設定されていません。config.jsを確認してください。';
      if (this.failureHandler) this.failureHandler(new Error(errorMsg));
      else console.error(errorMsg);
      return;
    }

    try {
      const response = await fetch(config.GAS_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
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

  getGrades() {
    this._executeGet('getGrades');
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

  saveGrades(gradeNames) {
    this._executePost('saveGrades', gradeNames);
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
