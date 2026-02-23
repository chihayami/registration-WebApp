const fs = require('fs');
const files = [
  'src/index.html',
  'src/register.html',
  'src/create.html',
  'src/cancel.html',
  'src/results.html',
];

for (const file of files) {
  let content = fs.readFileSync(file, 'utf-8');
  let originalMatches = content.match(/<\?[!=]\s*SCRIPT_URL\s*\?>/g);
  let replaced = content.replace(/<\?[!=]\s*SCRIPT_URL\s*\?>/g, '');
  let remainingHref = replaced.match(/href="[^"]+"/g)?.filter((h) => h.includes('page='));
  console.log(`--- ${file} ---`);
  console.log('Original Matches:', originalMatches);
  console.log('Remaining Hrefs with page=:', remainingHref);
}
