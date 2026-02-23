const { execSync } = require('child_process');
const fs = require('fs');

try {
  const result = execSync('npx jest test/Code.test.ts', { encoding: 'utf8', stdio: 'pipe' });
  fs.writeFileSync('clean_error.txt', result.toString(), 'utf8');
} catch (e) {
  const stdout = e.stdout ? e.stdout.toString() : '';
  const stderr = e.stderr ? e.stderr.toString() : '';
  const msg = e.message ? e.message.toString() : '';

  const output = stdout + '\n---STDERR---\n' + stderr + '\n---MSG---\n' + msg;
  const clean = output.replace(/\u001b\[.*?[a-zA-Z]/g, '');
  fs.writeFileSync('clean_error.txt', clean, 'utf8');
}
