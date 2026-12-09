'use strict';
// Prototype taint analyser for XSS and SQLi in TypeScript/JavaScript.

// Built in three stages, selected with the `stage` argument:
//   stage 1: synchronous intra-procedural flow (variables, templates, concatenation, helper return values)
//   stage 2: + await (taint survives await)
//   stage 3: + callback boundaries (promise/array callbacks, local function calls, JSX component props)
const fs = require('fs');
const path = require('path');
const { Project, Node, SyntaxKind, ts } = require('ts-morph');

// Sources: request and URL inputs. Anything else is untrusted-by-assumption = NOT a source in this study.
const SOURCES = ['req.query', 'req.body', 'req.params', 'req.headers', 'req.cookies',
  'location.search', 'location.hash', 'document.URL', 'window.location'];
// Sanitisers/coercions: their result is treated as untainted.
const SANITIZERS = new Set(['DOMPurify.sanitize', 'sanitizeHtml', 'escapeHtml', 'encodeURIComponent', 'parseInt', 'Number']);
// HTML sinks (XSS)
const HTML_SINK_CALLS = new Set(['document.write', 'document.writeln', 'res.send', 'res.write']);
const HTML_SINK_PROPS = new Set(['innerHTML', 'outerHTML']);
// SQL sinks (SQLi): the first argument is the SQL text
const SQL_METHODS = new Set(['query', 'execute', 'raw']);
const MAX_DEPTH = 4;
// Optional framework model (enabled with { angular: true }). Added AFTER the first Juice Shop run
// showed zero frontend findings: report it as a separate configuration, not as the baseline prototype.
const ANGULAR_SOURCES = ['route.snapshot.queryParams', 'route.snapshot.params', 'route.snapshot.fragment'];
const ANGULAR_HTML_SINKS = new Set(['bypassSecurityTrustHtml', 'bypassSecurityTrustScript']);

function isFnLike(n) {
  return Node.isFunctionDeclaration(n) || Node.isArrowFunction(n) ||
         Node.isFunctionExpression(n) || Node.isMethodDeclaration(n);
}

function bindingNames(nameNode) {
  if (!nameNode) return [];
  if (Node.isIdentifier(nameNode)) return [nameNode.getText()];
  if (Node.isObjectBindingPattern(nameNode) || Node.isArrayBindingPattern(nameNode)) {
    return nameNode.getElements().flatMap((e) => (Node.isBindingElement(e) ? bindingNames(e.getNameNode()) : []));
  }
  return [];
}

// Is this expression tainted, given the set of tainted variable names in `env`?
function isTainted(node, env, ctx) {
  if (!node) return false;
  const stage = ctx.stage;
  if (Node.isParenthesizedExpression(node) || Node.isAsExpression(node) || Node.isNonNullExpression(node)) {
    return isTainted(node.getExpression(), env, ctx);
  }
  if (Node.isAwaitExpression(node)) {
    // Stage 1 deliberately drops taint at await: this is the gap that stage 2 closes.
    return stage >= 2 && isTainted(node.getExpression(), env, ctx);
  }
  if (Node.isIdentifier(node)) return env.has(node.getText());
  if (Node.isPropertyAccessExpression(node)) {
    const text = node.getText();
    if (SOURCES.some((s) => text === s || text.startsWith(s + '.'))) return true;
    if (ctx.angular && ANGULAR_SOURCES.some((s) => text.includes(s))) return true;
    if (env.has(text)) return true; // tainted object property, e.g. this.orderId
    return isTainted(node.getExpression(), env, ctx);
  }
  if (Node.isElementAccessExpression(node)) {
    return env.has(node.getText()) || isTainted(node.getExpression(), env, ctx); // e.g. results.data[0]
  }
  if (Node.isTemplateExpression(node)) {
    return node.getTemplateSpans().some((s) => isTainted(s.getExpression(), env, ctx));
  }
  if (Node.isBinaryExpression(node)) {
    return isTainted(node.getLeft(), env, ctx) || isTainted(node.getRight(), env, ctx);
  }
  if (Node.isConditionalExpression(node)) {
    return isTainted(node.getWhenTrue(), env, ctx) || isTainted(node.getWhenFalse(), env, ctx);
  }
  if (Node.isObjectLiteralExpression(node)) {
    return node.getProperties().some((p) => Node.isPropertyAssignment(p) && isTainted(p.getInitializer(), env, ctx));
  }
  if (Node.isArrayLiteralExpression(node)) {
    return node.getElements().some((e) => isTainted(e, env, ctx));
  }
  if (Node.isCallExpression(node)) {
    const callee = node.getExpression();
    if (SANITIZERS.has(callee.getText())) return false;
    // Conservative default: a call is tainted if its receiver or any argument is tainted.
    const receiverTainted = Node.isPropertyAccessExpression(callee) && isTainted(callee.getExpression(), env, ctx);
    return receiverTainted || node.getArguments().some((a) => isTainted(a, env, ctx));
  }
  return false;
}

function report(ctx, node, ruleId, message) {
  const line = node.getStartLineNumber();
  const key = `${ruleId}:${line}`;
  if (!ctx.findings.has(key)) {
    ctx.findings.set(key, { ruleId, message, file: ctx.file, line });
  }
}

function checkSinks(n, env, ctx) {
  if (Node.isBinaryExpression(n) && n.getOperatorToken().getKind() === SyntaxKind.EqualsToken) {
    const left = n.getLeft();
    if (Node.isPropertyAccessExpression(left) && HTML_SINK_PROPS.has(left.getName()) &&
        isTainted(n.getRight(), env, ctx)) {
      report(ctx, n, 'taint/xss', `tainted value assigned to ${left.getName()}`);
    }
  }
  if (Node.isJsxAttribute(n) && n.getNameNode().getText() === 'dangerouslySetInnerHTML') {
    const init = n.getInitializer();
    if (init && Node.isJsxExpression(init) && isTainted(init.getExpression(), env, ctx)) {
      report(ctx, n, 'taint/xss', 'tainted value in dangerouslySetInnerHTML');
    }
  }
  if (Node.isCallExpression(n)) {
    const callee = n.getExpression();
    const args = n.getArguments();
    const isHtmlCall = HTML_SINK_CALLS.has(callee.getText()) ||
      (Node.isPropertyAccessExpression(callee) && callee.getName() === 'insertAdjacentHTML');
    if (ctx.angular && Node.isPropertyAccessExpression(callee) && ANGULAR_HTML_SINKS.has(callee.getName()) &&
        args.some((a) => isTainted(a, env, ctx))) {
      report(ctx, n, 'taint/xss', `${callee.getName()} receives a tainted argument`);
    }
    if (isHtmlCall && args.some((a) => isTainted(a, env, ctx))) {
      report(ctx, n, 'taint/xss', `${callee.getText()} receives a tainted argument`);
    }
    if (Node.isPropertyAccessExpression(callee) && SQL_METHODS.has(callee.getName()) &&
        args.length > 0 && isTainted(args[0], env, ctx)) {
      report(ctx, n, 'taint/sqli', `tainted value in SQL text passed to ${callee.getText()}`);
    }
  }
}

// Stage 3: a call passes taint into callbacks and local functions.
function handleCall(call, env, ctx, depth) {
  const callee = call.getExpression();
  const args = call.getArguments();
  const receiverTainted = Node.isPropertyAccessExpression(callee) && isTainted(callee.getExpression(), env, ctx);
  const argTainted = args.map((a) => !isFnLike(a) && isTainted(a, env, ctx));
  const anyTainted = receiverTainted || argTainted.some(Boolean);
  args.forEach((a) => {
    // Callback of a tainted promise/array/etc.: all its parameters become tainted (coarse).
    if (isFnLike(a) && anyTainted) analyseFn(a, env, ctx, depth + 1, true);
  });
  if (Node.isIdentifier(callee) && ctx.funcs.has(callee.getText()) && argTainted.some(Boolean)) {
    analyseFn(ctx.funcs.get(callee.getText()), env, ctx, depth + 1, argTainted);
  }
}

// Stage 3: a JSX element passes tainted props into a local component.
function handleJsx(el, env, ctx, depth) {
  const tag = el.getTagNameNode().getText();
  if (!ctx.funcs.has(tag)) return;
  const tainted = el.getAttributes().some((attr) => {
    if (!Node.isJsxAttribute(attr)) return false;
    const init = attr.getInitializer();
    return Boolean(init && Node.isJsxExpression(init) && isTainted(init.getExpression(), env, ctx));
  });
  if (tainted) analyseFn(ctx.funcs.get(tag), env, ctx, depth + 1, true);
}

function analyseFn(fn, outerEnv, ctx, depth, spec) {
  if (depth > MAX_DEPTH) return;
  const key = `${fn.getStart()}:${JSON.stringify(spec)}`;
  if (ctx.seen.has(key)) return;
  ctx.seen.add(key);
  const env = new Set(outerEnv);
  fn.getParameters().forEach((p, i) => {
    const tainted = spec === true || (Array.isArray(spec) && spec[i] === true);
    if (tainted) bindingNames(p.getNameNode()).forEach((x) => env.add(x));
  });
  scan(fn, env, ctx, depth);
}

// Walk one scope in source order. Nested functions are analysed on demand, not inline.
function scan(root, env, ctx, depth) {
  const local = new Set(env);
  root.forEachDescendant((n, traversal) => {
    if (n !== root && isFnLike(n)) {
      traversal.skip();
      analyseFn(n, local, ctx, depth + 1, false);
      return;
    }
    checkSinks(n, local, ctx);
    if (Node.isVariableDeclaration(n)) {
      const init = n.getInitializer();
      if (init && isTainted(init, local, ctx)) bindingNames(n.getNameNode()).forEach((x) => local.add(x));
    }
    if (Node.isBinaryExpression(n) && n.getOperatorToken().getKind() === SyntaxKind.EqualsToken &&
        (Node.isIdentifier(n.getLeft()) || Node.isPropertyAccessExpression(n.getLeft())) &&
        isTainted(n.getRight(), local, ctx)) {
      local.add(n.getLeft().getText());
    }
    if (ctx.stage >= 3) {
      if (Node.isCallExpression(n)) handleCall(n, local, ctx, depth);
      if (Node.isJsxSelfClosingElement(n) || Node.isJsxOpeningElement(n)) handleJsx(n, local, ctx, depth);
    }
  });
}

function analyseFile(sf, stage, opts = {}) {
  const ctx = { stage, angular: Boolean(opts.angular), file: sf.getFilePath(), findings: new Map(), funcs: new Map(), seen: new Set() };
  sf.forEachDescendant((n) => {
    if (Node.isFunctionDeclaration(n) && n.getName()) ctx.funcs.set(n.getName(), n);
    if (Node.isVariableDeclaration(n) && n.getInitializer() && isFnLike(n.getInitializer())) {
      ctx.funcs.set(n.getName(), n.getInitializer());
    }
  });
  scan(sf, new Set(), ctx, 0);
  return [...ctx.findings.values()];
}

function collectFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...collectFiles(p));
    else if (/\.(ts|tsx|js|jsx)$/.test(e.name)) out.push(p);
  }
  return out.sort();
}

// Returns findings with repo-relative, forward-slash file paths.
function runAnalysis(dir, stage, opts = {}) {
  const project = new Project({ skipAddingFilesFromTsConfig: true,
    compilerOptions: { allowJs: true, jsx: ts.JsxEmit.Preserve } });
  const findings = [];
  for (const file of collectFiles(dir)) {
    const sf = project.addSourceFileAtPath(file);
    const rel = path.relative(process.cwd(), file).split(path.sep).join('/');
    for (const f of analyseFile(sf, stage, opts)) findings.push({ ...f, file: rel });
  }
  return findings;
}

module.exports = { runAnalysis, analyseFile };
