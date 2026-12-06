# Configuration Manual

Project: Improving Static Detection of Injection Vulnerabilities in JS/TS Web Applications
Student: Thumbiko Nyasulu (X25234315)

## 1. System requirements
| Item | Version (fill in) | Command used |
|---|---|---|
| OS | Windows __ | `winver` |
| Node.js | | `node -v` |
| npm | | `npm -v` |
| Python | | `python --version` |
| Git | | `git --version` |
| Semgrep | | `semgrep --version` |
| ESLint | | `npx eslint -v` |
| VS Code | | Help > About |
| OWASP Juice Shop commit | | `git -C ..\juice-shop rev-parse HEAD` |

> Screenshot S1: terminal showing all version commands.

## 2. Installation
1. Install Node.js 20 LTS, Python 3, Git, VS Code.
2. `pip install semgrep`
3. Unzip the project, then in the project folder: `npm install`
4. ESLint baseline: `npm install -D eslint@9 eslint-plugin-security eslint-plugin-no-unsanitized @typescript-eslint/parser @microsoft/eslint-formatter-sarif`

> Screenshot S2: successful `npm install`.

## 3. Project structure
| Folder | Contents |
|---|---|
| corpus/ | Labelled samples (vulnerable/, safe/) and labels.json |
| prototype/ | analyser.js (taint analyser), sarif.js (SARIF 2.1.0 writer) |
| baseline/ | ESLint configuration |
| scripts/ | run-all.js, run-semgrep.ps1, evaluate-sarif.js, metrics.js, build-dashboard.js |
| results/ | SARIF outputs, ablation.md, dashboard.html |
| docs/ | This manual, labelling protocol, run log |

> Screenshot S3: VS Code explorer showing the folder tree.

## 4. Running the artefact
| Step | Command | Output |
|---|---|---|
| Prototype (stages 1 to 3) | `node scripts/run-all.js` | results/prototype-stage*.sarif, results/ablation.md |
| Semgrep baseline | `powershell -ExecutionPolicy Bypass -File scripts\run-semgrep.ps1 -Config p/javascript -Target corpus` | results/semgrep-p-javascript.sarif |
| ESLint baseline | `npx eslint -c baseline/eslint.config.mjs -f @microsoft/eslint-formatter-sarif -o results/eslint.sarif corpus` | results/eslint.sarif |
| Score any tool | `node scripts/evaluate-sarif.js results/<file>.sarif "<name>"` | Metrics table in terminal |
| Dashboard | `node scripts/build-dashboard.js` | results/dashboard.html (open in a browser) |

> Screenshots S4 to S8: one per command above, showing the command and its output.

## 5. Adding new samples
1. Add the file to corpus/vulnerable or corpus/safe.
2. Add an entry to corpus/labels.json following docs/labelling-protocol.md.
3. Commit the label BEFORE running any tool.
4. Re-run section 4.

## 6. Troubleshooting
| Problem | Fix |
|---|---|
| `semgrep --config p/typescript` gives InvalidYaml | Registry issue; use p/javascript and record it |
| PowerShell blocks the script | Use `-ExecutionPolicy Bypass` as shown |
| ESLint exits with code 1 | Normal when it finds problems; check the SARIF file was written |
| Dashboard says no SARIF files | Run `node scripts/run-all.js` first |
