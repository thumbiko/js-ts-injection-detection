'use strict';
// Runs the prototype on any folder (e.g. Juice Shop) at stages 1-3 and writes SARIF to results/.
// Usage: node scripts/run-target.js <folder> <runName> [--angular]
//   <folder> may be several folders joined with commas:
//   node scripts/run-target.js ../juice-shop/routes,../juice-shop/frontend/src/app juiceshop --angular
const fs = require('fs');
const path = require('path');
const { runAnalysis } = require('../prototype/analyser');
const { toSarif } = require('../prototype/sarif');
const args = process.argv.slice(2);
const angular = args.includes('--angular');
const [target, name] = args.filter((a) => a !== '--angular');
if (!target || !name) { console.error('Usage: node scripts/run-target.js <folder> <runName>'); process.exit(1); }
fs.mkdirSync('results', { recursive: true });
for (const stage of [1, 2, 3]) {
  const t0 = Date.now();
  const findings = target.split(',').flatMap((dir) => runAnalysis(dir, stage, { angular }));
  const out = path.join('results', `${name}-prototype${angular ? '-angular' : ''}-stage${stage}.sarif`);
  fs.writeFileSync(out, JSON.stringify(toSarif(findings, stage), null, 2));
  console.log(`stage ${stage}: ${findings.length} findings in ${Date.now() - t0} ms -> ${out}`);
  if (stage === 3) findings.forEach((f) => console.log(`  ${f.ruleId}  ${f.file}:${f.line}  ${f.message}`));
}
