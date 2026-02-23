const fs = require('fs');
const { execSync } = require('child_process');
try {
  execSync('npx jest --json', { encoding: 'utf8', stdio: 'pipe' });
  console.log("All passed");
} catch (e) {
  if (e.stdout) {
    // try to parse json from stdout, it might have warnings at the top.
    const match = e.stdout.match(/\{[\s\S]*\}$/);
    if (match) {
      const data = JSON.parse(match[0]);
      if (data.testResults && data.testResults.length > 0) {
        data.testResults[0].assertionResults.filter(a => a.status === 'failed').forEach(a => {
          console.log(`[TEST FAILED] ${a.title}`);
          console.log(a.failureMessages.join('\n'));
        });
      }
    } else {
      console.log("No JSON found in stdout");
      console.log(e.stdout);
    }
  } else {
    console.error(e);
  }
}
