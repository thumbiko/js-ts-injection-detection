'use strict';
// ESLint baseline runner (eslint-plugin-security + eslint-plugin-no-unsanitized), SARIF output.
// Works on folders outside the repo (e.g. ../juice-shop) by linting from the parent folder.
// Usage: node scripts/run-eslint.js <out.sarif> <folder> [<folder> ...]
//   node scripts/run-eslint.js results/eslint.sarif corpus
//   node scripts/run-eslint.js results/juiceshop-eslint.sarif ../juice-shop/routes ../juice-shop/frontend/src/app
const fs = require('fs');
const path = require('path');
const { ESLint } = require('eslint');
(async () => {
  const [out, ...targets] = process.argv.slice(2);
  if (!out || !targets.length) { console.error('Usage: node scripts/run-eslint.js <out.sarif> <folder>...'); process.exit(1); }
  const cwd = path.resolve('..'); // ESLint ignores files outside cwd, so lint from the repo's parent folder
  const eslint = new ESLint({ cwd, overrideConfigFile: path.resolve('baseline/eslint.config.mjs') });
  const patterns = targets.map((t) => path.relative(cwd, path.resolve(t)).split(path.sep).join('/') + '/**/*.{js,jsx,ts,tsx}');
  const results = await eslint.lintFiles(patterns);
  const fmt = await eslint.loadFormatter(require.resolve('@microsoft/eslint-formatter-sarif'));
  fs.writeFileSync(out, await fmt.format(results));
  const n = results.reduce((a, r) => a + r.messages.length, 0);
  console.log(`ESLint ${ESLint.version}: ${results.length} files, ${n} messages -> ${out}`);
})().catch((e) => { console.error(e); process.exit(1); });
