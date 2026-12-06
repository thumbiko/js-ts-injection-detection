# Error analysis (draft: verify each row against the code, then rewrite in your own words)

Dataset: OWASP Juice Shop, commit in corpus/juice-shop-commit.txt. Ground truth: official XSS/SQLi challenges.
Semgrep rules: semgrep-rules commit 8eb1ac1. ESLint 9 + eslint-plugin-security + eslint-plugin-no-unsanitized.

## Misses (false negatives)

| File | Missed by | Why | Category |
|---|---|---|---|
| about.component.ts | Prototype (all configs), ESLint | Payload is stored feedback loaded from the API, not a request/URL source. Prototype has no model of stored (second-order) data. Semgrep flags it by pattern (HTML in template string), not by flow. | Second-order source |
| administration.component.ts | Prototype, ESLint | Same: stored user email / feedback from API. | Second-order source |
| last-login-ip.component.ts | Prototype, ESLint | Stored True-Client-IP header, read back from API. | Second-order source |
| videoHandler.ts | Prototype, ESLint | Source is a subtitles file named in config, not user input in the source list. | Unmodelled source |
| track-result.component.ts | Prototype stages 1-2, Prototype without Angular model, ESLint | Order id travels through `this.orderId`, a service call and a `.subscribe()` callback. Only stage 3 + Angular model follows it. | Callback boundary (caught at stage 3) |
| search-result.component.ts | Semgrep, ESLint, Prototype without Angular model | Sink is `bypassSecurityTrustHtml(queryParam)` with no template string, so Semgrep's pattern does not match. Prototype needs the Angular source/sink model. | Framework-specific sink |
| userProfile.ts | Semgrep, ESLint, Prototype stage 1 | Username reaches `res.send(fn(user))` after `await`; caught from stage 2. Semgrep flagged the `eval` (code injection), not the XSS. | Async (caught at stage 2) |
| login.ts, search.ts (SQLi) | ESLint | eslint-plugin-security has no SQL injection rule. | Tool coverage |

## False alarms (false positives)

| File | Flagged by | Why | Category |
|---|---|---|---|
| recycles.ts | Prototype stage 3 | `req.params.id` flows into a DB lookup; the `.then()` callback parameter is then treated as tainted (coarse rule: all callback params tainted) and reaches `res.send`. Output is JSON, not HTML. | Over-approximate callback rule; sink not context-aware |
| verify.ts | Semgrep | HTML inside a template string, but no user input reaches it. | Pattern match without data flow |
| data-export.component.ts | ESLint | `bypassSecurityTrustHtml(data.image)` on a server-generated captcha. | Pattern match without data flow |

## Main observations
1. SQLi: prototype and Semgrep both 1.000; ESLint 0.000 (no SQL rules).
2. XSS: Semgrep best overall (F1 0.769). Prototype + Angular model 0.545.
3. Tools are complementary: the prototype finds search-result and userProfile, which Semgrep misses; Semgrep finds the stored-XSS sinks the prototype cannot model.
4. Staging matters on real code: stage 2 adds userProfile (await), stage 3 adds track-result (callback), and stage 3 also adds the recycles false alarm.
5. Pilot corpus bias: it uses a generic `db.query()` API that Semgrep's framework rules do not match, so Semgrep's SQLi 0.000 there says more about the corpus than the tool.
