const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');
const distDir = path.join(__dirname, 'dist');
const distGasDir = path.join(distDir, 'gas');
const distPublicDir = path.join(distDir, 'public');

// Ensure dist directories exist
[distDir, distGasDir, distPublicDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// 1. Bundle TypeScript to single JS file for GAS
esbuild
  .build({
    entryPoints: [path.join(srcDir, 'Code.ts')],
    bundle: true,
    outfile: path.join(distGasDir, 'Code.js'),
    format: 'iife',
    target: 'es2019',
    globalName: 'GAS_APP', // GAS requires top-level functions
  })
  .then(() => {
    // 2. Append top level functions for GAS to recognise them
    const jsPath = path.join(distGasDir, 'Code.js');
    let jsContent = fs.readFileSync(jsPath, 'utf8');

    // Expose ONLY the necessary API endpoints to the global scope
    jsContent += `
function doGet(e) { return GAS_APP.doGet(e); }
function doPost(e) { return GAS_APP.doPost(e); }
function setupSpreadsheet() { return GAS_APP.setupSpreadsheet(); }
`;
    fs.writeFileSync(jsPath, jsContent);
    console.log('✅ Bundled Code.ts -> dist/gas/Code.js');
  })
  .catch(() => process.exit(1));

// 3. Copy files to dist using correct source paths
// GAS configuration goes to dist/gas
const gasFiles = [{ src: path.join(__dirname, 'appsscript.json'), dest: 'appsscript.json' }];
gasFiles.forEach(({ src, dest }) => {
  const distFile = path.join(distGasDir, dest);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, distFile);
    console.log(`✅ Copied to dist/gas/${dest}`);
  }
});

// HTML/JS configuration goes to dist/public
const publicFiles = [];

// Dynamically find and include all HTML & JS files from src
fs.readdirSync(srcDir).forEach((file) => {
  if (file.endsWith('.html') || file.endsWith('.js') || file.endsWith('.css')) {
    publicFiles.push({ src: path.join(srcDir, file), dest: file });
  }
});

publicFiles.forEach(({ src, dest }) => {
  const distFile = path.join(distPublicDir, dest);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, distFile);
    console.log(`✅ Copied to dist/public/${dest}`);
  } else {
    console.error(`❌ Could not find source file: ${src}`);
  }
});
