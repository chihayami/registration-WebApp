const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const SRC_DIR = path.join(__dirname, 'src');

app.use(express.json());

// mock-gas.js を動的に返すエンドポイント
app.get('/mock-gas.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'mock-gas.js'));
});

// HTMLリクエストのハンドリング (静的ファイルの前に配置して優先させる)
app.get('/', (req, res) => {
  const page = req.query.page || 'index';
  let htmlPath = path.join(SRC_DIR, `${page}.html`);

  if (!fs.existsSync(htmlPath)) {
    htmlPath = path.join(SRC_DIR, 'index.html');
  }

  let htmlContent = fs.readFileSync(htmlPath, 'utf-8');

  // <?!= SCRIPT_URL ?> や <?= SCRIPT_URL ?> のローカルURLへの置換
  // GASのURLが空になり相対パス /?page=xxx として機能するよう空文字に置換する
  htmlContent = htmlContent.replace(/<\?[!=]\s*SCRIPT_URL\s*\?>/g, '');

  // mock-gas.js のスクリプトタグを <head> に注入
  const mockScriptTag = `<script src="/mock-gas.js"></script>`;
  htmlContent = htmlContent.replace('</head>', `${mockScriptTag}\n</head>`);

  res.send(htmlContent);
});

// 静的ファイルの配信（app.get('/')より後ろに配置し、勝手にindex.htmlを返さないようにする）
app.use(express.static(SRC_DIR, { index: false }));

app.listen(PORT, () => {
  console.log(`Local server is running at http://localhost:${PORT}`);
  console.log(`Access http://localhost:${PORT}/?page=index to start testing.`);
});
