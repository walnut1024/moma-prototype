import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const version = 'versions/moma_5.12.0_estack';
// Use the parsers declared by the tenant workspace, including non-hoisted installs.
const require = createRequire(join(root, version, 'tenant-xa27/package.json'));
const ts = require('typescript');
const { parse } = require('vue/compiler-sfc');

const rules = [
  ['原型自述', /原型(?![图圖])|\b(?:this|the|our) prototype\b|\bprototype(?:[ -](?:only|defaults?|settings?|telemetry|demo|mode|version|data|build|preview))\b/i],
  ['演示或验收备注', /(?:仅供|仅用于|僅供|僅用於)(?:内部|內部)?(?:演示|测试|測試|验收|驗收)|示例订购|截图配置|截圖配置|已按本机|已按本機|for (?:demonstration|demo|internal testing|acceptance testing)(?: purposes)? only\b/i],
  ['研发计划', /待(?:研发|研發|开发|開發|实现|實現)|(?:后续|後續)由(?:研发|研發)|功能待接入|研发实现边界|pending (?:implementation|development|integration)|to be implemented\b/i],
  ['设计依据', /(?:默认值|預設值|默認值)\s*(?:参考|參考|(?:来自|取自|沿用|源自)\s*LiteLLM)|参考\s*Router\s*(?:构造|未显式)|\breference Router\b|\bdefaults? (?:reference|taken from|based on) LiteLLM|(?:verified|checked) against (?:the )?local (?:CC Switch|client)/i],
];
const review = /模拟|模擬|演示|示例|範例|参考|參考|尚未接入|本地预览|待联调|研发备注|内部验收|\b(?:LiteLLM|localStorage|D1)\b|(?<![-./@\w])(?:mock|demo|simulated|example|prototype)(?![-./\w])|(?:(?:版本|version)\s*v?|[a-z]\s+v?)\d+\.\d+\.\d+\b(?!\.\d)/i;
const candidate = text => rules.some(([, pattern]) => pattern.test(text)) || review.test(text);

function scanScript(file, source, offset, inspect) {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  function visit(node) {
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node) || ts.isJsxText(node)) {
      // Only the input column of the old sample-to-display mapping is historical.
      const pair = node.parent;
      if (file === version + '/src/display-copy.mjs' && ts.isArrayLiteralExpression(pair)
          && pair.elements[0] === node && pair.parent.parent.name?.text === 'phrases') return;
      if (file === version + '/src/display-copy.mjs' && ts.isBinaryExpression(pair)
          && pair.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken && pair.right === node
          && ['用于原型模拟', '原型模拟服务商'].includes(node.text)) return;
      if (ts.isImportDeclaration(pair) || ts.isExportDeclaration(pair)) return;
      const { line } = ast.getLineAndCharacterOfPosition(node.getStart(ast));
      inspect(node.text, line + offset);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
}

function scanVue(file, source, inspect) {
  const { descriptor, errors } = parse(source, { filename: file });
  if (errors.length) throw Error(file + ': ' + errors[0]);
  for (const block of [descriptor.script, descriptor.scriptSetup]) {
    if (block) scanScript(file + '.' + (block.lang || 'js'), block.content, block.loc.start.line, inspect);
  }
  function walk(node) {
    // Vue template text and simple expressions (including bound attributes).
    if (node.type === 2 || node.type === 4) inspect(node.content, node.loc.start.line);
    for (const prop of node.props || []) {
      if (prop.value) walk(prop.value);
      if (prop.exp) walk(prop.exp);
    }
    if (node.content?.loc) walk(node.content);
    for (const child of node.children || []) walk(child);
  }
  if (descriptor.template?.ast) walk(descriptor.template.ast);
}

export function scanCopy(file, source) {
  if (file === version + '/src/admin-v2/DevelopmentNotesDialog.jsx') return [];
  const findings = [];
  function inspect(value, line) {
    const text = value.replace(/\s+/g, ' ').trim();
    const rule = rules.find(([, pattern]) => pattern.test(text));
    // Technical IDs, URLs and sample addresses are not prose.
    if (!rule && /^(?:prototype|mock|demo|simulated|example|https?:\/\/\S+)$/.test(text)) return;
    const match = (rule?.[1] || review).exec(text);
    if (!match) return;
    const sample = text.slice(Math.max(0, match.index - 16), match.index + match[0].length + 28);
    findings.push({ file, line, sample, problem: rule?.[0] });
  }
  if (file.endsWith('.vue')) {
    scanVue(file, source, inspect);
  } else if (/\.(?:html|css|scss|md)$/.test(file)) {
    const clean = source.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, ' '));
    clean.split('\n').forEach((line, i) => {
      if (!/\.s?css$/.test(file) || /['"]/.test(line)) inspect(line, i + 1);
    });
  } else {
    scanScript(file, source, 1, inspect);
  }
  return findings.sort((a, b) => a.line - b.line);
}

const entries = [
  'index.html', 'portal', 'functions', 'worker',
  ...['index.html', 'src', 'public', 'server', 'tenant-xa27', 'database', 'vite.config.mjs',
    'MODEL_OPERATIONS_GUIDE_FIELDS.md', 'OPERATING_MODES.html'].map(path => version + '/' + path),
];

function* files(path) {
  if (/\.(?:[cm]?[jt]sx?|vue|json|html|s?css|md)$/.test(path)) {
    yield path;
    return;
  }
  for (const item of readdirSync(join(root, path), { withFileTypes: true })) {
    if (item.name.startsWith('.')) continue;
    const name = path + '/' + item.name;
    if (item.isDirectory()) {
      if (!['node_modules', 'dist', 'tests', '__tests__', 'vendor'].includes(item.name)) yield* files(name);
    } else if (item.isFile() && /\.(?:[cm]?[jt]sx?|vue|json|html|s?css)$/.test(name)
      && !/\.(?:test|spec|min|d)\.[cm]?[tj]sx?$/.test(name)
      && !/^database\/(?:dev|verify-preview|export-initial|preview)\.js$/.test(name.slice(version.length + 1))) yield name;
  }
}

export function checkCopy(showReview, paths = []) {
  let count = 0, errors = 0, warnings = 0, shown = 0;
  const samples = new Map();
  for (const entry of entries) {
    for (const file of files(entry)) {
      const source = readFileSync(join(root, file), 'utf8');
      count++;
      if (!candidate(source) && !source.includes('\\u')) continue;
      for (const { line, sample, problem } of scanCopy(file, source)) {
        if (problem) {
          errors++;
          console.error(`${file}:${line} [${problem}] ${sample}`);
        } else {
          warnings++;
          if (showReview && (!paths.length || paths.some(path => file.includes(path)))) {
            shown++;
            if (!samples.has(sample)) samples.set(sample, new Map());
            const locations = samples.get(sample);
            if (!locations.has(file)) locations.set(file, new Set());
            locations.get(file).add(line);
          }
        }
      }
    }
  }
  console.log(`产品文案检查：${count} 个文件，${errors} 项违规，${warnings} 处提示（含业务术语与样例来源）。`);
  if (showReview) {
    console.log(`复核范围内共 ${shown} 处提示，按相同片段合并为 ${samples.size} 组。违规项始终检查全部路径。`);
    for (const [sample, locations] of samples) {
      const sources = [...locations].map(([file, lines]) => file + ':' + [...lines].join(','));
      console.log(`[复核] ${sample}  ${sources.join('  ')}`);
    }
  }
  if (warnings && !showReview) console.log('运行 npm run check:copy -- --review 查看复核明细。');
  if (errors) console.error('请移除研发备注，保留业务条件和结果来源。详见 docs/PAGE-SPEC.md「正式文案与交互」。');
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const [, , flag, ...paths] = process.argv;
  if (checkCopy(flag === '--review', paths)) process.exitCode = 1;
}
