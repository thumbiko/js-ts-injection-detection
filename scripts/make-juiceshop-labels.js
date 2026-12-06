'use strict';
// Generates corpus/juice-shop-labels.json: file-level ground truth for OWASP Juice Shop.
// Ground truth = the official Juice Shop XSS and SQLi challenges (data/static/challenges.yml),
// mapped to the file where the payload reaches its sink. NOT derived from any tool output.
// Usage: node scripts/make-juiceshop-labels.js ../juice-shop
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const root = process.argv[2] || '../juice-shop';
const SCOPE = ['routes', 'frontend/src/app'];
const POSITIVES = {
  'routes/login.ts': ['sqli', 'loginAdmin, loginBender, loginJim, ephemeralAccountant: req.body.email in SQL template'],
  'routes/search.ts': ['sqli', 'unionSqlInjection, dbSchema, christmasSpecial: req.query.q in SQL template'],
  'routes/userProfile.ts': ['xss', 'usernameXss: stored username inserted into pug template, sent with res.send'],
  'routes/videoHandler.ts': ['xss', 'videoXss: subtitles file content injected into page (config/file source)'],
  'frontend/src/app/search-result/search-result.component.ts': ['xss', 'localXss, xssBonus (query param), restfulXss (API data) to bypassSecurityTrustHtml'],
  'frontend/src/app/track-result/track-result.component.ts': ['xss', 'reflectedXss: order id from query param, echoed by API, to bypassSecurityTrustHtml in subscribe callback'],
  'frontend/src/app/last-login-ip/last-login-ip.component.ts': ['xss', 'httpHeaderXss: stored True-Client-IP header to bypassSecurityTrustHtml'],
  'frontend/src/app/about/about.component.ts': ['xss', 'persistedXssFeedback: stored feedback comment to bypassSecurityTrustHtml'],
  'frontend/src/app/administration/administration.component.ts': ['xss', 'persistedXssUser, persistedXssFeedback: stored email/comment to bypassSecurityTrustHtml'],
};
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : (/\.ts$/.test(e.name) && !/\.spec\.ts$/.test(e.name) ? [p] : []);
  });
}
const commit = execSync(`git -C "${root}" rev-parse HEAD`).toString().trim();
const files = SCOPE.flatMap((s) => walk(path.join(root, s))).map((f) => path.relative(root, f).split(path.sep).join('/')).sort();
let n = 0;
const labels = files.map((rel) => {
  const pos = POSITIVES[rel];
  n++;
  return { id: `J${String(n).padStart(3, '0')}`, file: `juice-shop/${rel}`, class: pos ? pos[0] : 'none',
    label: pos ? 1 : 0, gap: 'real-app', rationale: pos ? pos[1] : 'no official XSS/SQLi challenge in this file' };
});
const missing = Object.keys(POSITIVES).filter((p) => !files.includes(p));
if (missing.length) { console.error('Positive files not found at this commit:', missing); process.exit(1); }
fs.writeFileSync('corpus/juice-shop-labels.json', JSON.stringify(labels, null, 1));
fs.writeFileSync('corpus/juice-shop-commit.txt', commit + '\n');
console.log(`Wrote ${labels.length} labels (${labels.filter((l) => l.label).length} positive) for Juice Shop ${commit}`);
