const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');
const distDir = path.join(__dirname, 'dist');

// Ensure dist directory exists
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir);
}

// 1. Bundle TypeScript to single JS file
esbuild
  .build({
    entryPoints: [path.join(srcDir, 'Code.ts')],
    bundle: true,
    outfile: path.join(distDir, 'Code.js'),
    format: 'iife',
    target: 'es2019',
    globalName: 'GAS_APP', // GAS requires top-level functions
  })
  .then(() => {
    // 2. Append top level functions for GAS to recognise them
    const jsPath = path.join(distDir, 'Code.js');
    let jsContent = fs.readFileSync(jsPath, 'utf8');

    // Expose the necessary functions to the global scope so Apps Script can trigger them
    jsContent += `
function doGet(e) { return GAS_APP.doGet(e); }
function setupSpreadsheet() { return GAS_APP.setupSpreadsheet(); }
function getActivePractices() { return GAS_APP.getActivePractices(); }
function submitRegistration(payload) { return GAS_APP.submitRegistration(payload); }
function addPractice(payload) { return GAS_APP.addPractice(payload); }
function getUserRegistrations(lastName, firstName) { return GAS_APP.getUserRegistrations(lastName, firstName); }
function cancelRegistration(rowIndex) { return GAS_APP.cancelRegistration(rowIndex); }
function getPracticeResults() { return GAS_APP.getPracticeResults(); }
function getVenues() { return GAS_APP.getVenues(); }
function saveVenues(venueNames) { return GAS_APP.saveVenues(venueNames); }
`;
    fs.writeFileSync(jsPath, jsContent);
    console.log('✅ Bundled Code.ts -> dist/Code.js');
  })
  .catch(() => process.exit(1));

// 3. Copy HTML and JSON files directly
// 3. Copy files to dist using correct source paths
const fileConfig = [{ src: path.join(__dirname, 'appsscript.json'), dest: 'appsscript.json' }];

// Dynamically find and include all HTML files from src
fs.readdirSync(srcDir).forEach((file) => {
  if (file.endsWith('.html')) {
    fileConfig.push({ src: path.join(srcDir, file), dest: file });
  }
});

fileConfig.forEach(({ src, dest }) => {
  const distFile = path.join(distDir, dest);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, distFile);
    console.log(`✅ Copied to dist/${dest}`);
  } else {
    console.error(`❌ Could not find source file: ${src}`);
  }
});
