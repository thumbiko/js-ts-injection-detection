# Prototype ablation (generated 2026-12-09T01:42:49.802Z)

Toy corpus of 26 samples. Results are a sanity check of the code, NOT evidence of performance (see README.md, section "Threats to validity").

## Prototype stage 1

| class | TP | FP | FN | TN | precision | recall | F1 |
|---|---|---|---|---|---|---|---|
| xss | 3 | 0 | 4 | 19 | 1.000 | 0.429 | 0.600 |
| sqli | 3 | 0 | 2 | 21 | 1.000 | 0.600 | 0.750 |

## Prototype stage 2

| class | TP | FP | FN | TN | precision | recall | F1 |
|---|---|---|---|---|---|---|---|
| xss | 4 | 0 | 3 | 19 | 1.000 | 0.571 | 0.727 |
| sqli | 4 | 0 | 1 | 21 | 1.000 | 0.800 | 0.889 |

## Prototype stage 3

| class | TP | FP | FN | TN | precision | recall | F1 |
|---|---|---|---|---|---|---|---|
| xss | 7 | 0 | 0 | 19 | 1.000 | 1.000 | 1.000 |
| sqli | 5 | 0 | 0 | 21 | 1.000 | 1.000 | 1.000 |

