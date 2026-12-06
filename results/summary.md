# Evaluation summary

Generated 2026-12-06T02:19:37.138Z. File-level scoring.

## Pilot corpus (author-written, 26 files)

| Run | XSS P | XSS R | XSS F1 | SQLi P | SQLi R | SQLi F1 |
|---|---|---|---|---|---|---|
| eslint | 0.600 | 0.857 | 0.706 | 0.000 | 0.000 | 0.000 |
| prototype-stage1 | 1.000 | 0.429 | 0.600 | 1.000 | 0.600 | 0.750 |
| prototype-stage2 | 1.000 | 0.571 | 0.727 | 1.000 | 0.800 | 0.889 |
| prototype-stage3 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 |
| semgrep | 0.667 | 0.857 | 0.750 | 0.000 | 0.000 | 0.000 |

## OWASP Juice Shop (real app, official challenges as ground truth)

| Run | XSS P | XSS R | XSS F1 | SQLi P | SQLi R | SQLi F1 |
|---|---|---|---|---|---|---|
| juiceshop-eslint | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| juiceshop-prototype-angular-stage1 | 1.000 | 0.143 | 0.250 | 1.000 | 1.000 | 1.000 |
| juiceshop-prototype-angular-stage2 | 1.000 | 0.286 | 0.444 | 1.000 | 1.000 | 1.000 |
| juiceshop-prototype-angular-stage3 | 0.750 | 0.429 | 0.545 | 1.000 | 1.000 | 1.000 |
| juiceshop-prototype-stage1 | 0.000 | 0.000 | 0.000 | 1.000 | 1.000 | 1.000 |
| juiceshop-prototype-stage2 | 1.000 | 0.143 | 0.250 | 1.000 | 1.000 | 1.000 |
| juiceshop-prototype-stage3 | 0.500 | 0.143 | 0.222 | 1.000 | 1.000 | 1.000 |
| juiceshop-semgrep | 0.833 | 0.714 | 0.769 | 1.000 | 1.000 | 1.000 |
