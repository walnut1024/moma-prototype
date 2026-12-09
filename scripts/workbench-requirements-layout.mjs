import { renderRequirementsMarkup } from './model-operations-requirements.mjs';

const styles = `
:root {color-scheme:light; --ink:#182b42; --muted:#526479; --line:#dbe4ef;
  --surface:#fff; --page:#f3f6fb; --action:#164f9b;
  font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;
  font-size:100%; line-height:1.75; color:var(--ink); background:var(--page)}
*, *::before, *::after {box-sizing:border-box}
body {margin:0}
a {color:var(--action); text-underline-offset:.18em}
a:focus-visible, summary:focus-visible, .table-wrap:focus-visible {outline:3px solid #2b71c9; outline-offset:2px}
.skip {position:absolute; z-index:2; inset-block-start:0; inset-inline-start:1rem; translate:0 -110%; padding:.5rem 1rem; background:var(--surface)}
.skip:focus {translate:0 0}
.page {max-inline-size:94rem; margin-inline:auto; padding:clamp(.8rem,3vw,2.5rem)}
.layout {display:grid; grid-template-columns:16.5rem minmax(0,1fr); gap:clamp(.75rem,2.5vw,2rem); align-items:start}
.title {font-size:clamp(1.5rem,3vw,2.45rem); letter-spacing:-.028em; line-height:1.25; margin:0 0 1.25rem}
nav, article {background:var(--surface); border:1px solid var(--line); border-radius:.8rem}
nav {position:sticky; inset-block-start:1rem; max-block-size:calc(100dvh - 2rem); overflow:auto; padding:.6rem 1rem .9rem; font-size:.875rem}
summary {cursor:pointer; font-weight:720; font-size:1rem; color:var(--ink); padding-block:.25rem}
.outline {list-style:none; padding:0; margin:.4rem 0 0}
.outline a {display:block; border-radius:.3rem; padding:.11rem .3rem; text-decoration:none; overflow-wrap:anywhere}
.outline a:hover {background:#edf4ff; text-decoration:underline}
.outline .level-1 {font-weight:720; margin-block-start:.55rem}
.outline .level-2 {padding-inline-start:.25rem}
.outline .level-3 {padding-inline-start:.65rem}
.outline .level-4 {padding-inline-start:1.05rem}
article {min-inline-size:0; padding:clamp(.85rem,3vw,2.75rem); overflow-wrap:anywhere}
article h2, article h3, article h4, article h5, article h6 {line-height:1.4; margin:1.65em 0 .5em; scroll-margin-top:1rem; color:#173c63}
article h2 {font-size:1.45rem; border-block-end:1px solid var(--line); padding-block-end:.35rem}
article h2:first-child {margin-block-start:0}
article h3, article h4 {font-size:1.15rem}
article h5, article h6 {font-size:1rem}
article :target {background:#eaf3ff}
article p {margin:.65rem 0}
article ul, article ol {padding-inline-start:1.5rem}
article li > p {margin:.2rem 0}
.table-wrap {max-inline-size:100%; overflow:auto; margin-block:1rem; border:1px solid var(--line); border-radius:.45rem}
table {border-collapse:collapse; inline-size:100%; font-size:.93rem; line-height:1.55}
th, td {border-block-end:1px solid var(--line); padding:.5rem .7rem; text-align:start; vertical-align:top}
th {background:#eaf1f9; font-weight:720}
tr:nth-child(even) td {background:#f7f9fc}
td > p, th > p {margin-block:0}
tr:last-child td {border-block-end:0}
code {font:.9em ui-monospace, Menlo, monospace}
@media (max-width:58rem) {
  .layout {grid-template-columns:minmax(0,1fr)}
  nav {position:static; max-block-size:19rem}
}
@media (max-width:42rem) {
  table {min-inline-size:34rem}
  article {padding:.9rem}
  .outline a {padding-block:.22rem}
}
@media print {
  body, article {background:white}
  .page, article {padding:0}
  .layout {display:block}
  nav, .skip {display:none}
  article {border:0}
  table {min-inline-size:0}
  .table-wrap {overflow:visible; border:0}
}
`;

export function renderWorkbenchRequirements(markdown) {
  const { body, headings } = renderRequirementsMarkup(markdown, { fragmentPrefix: '#', omitChapterNumberFromId: true });
  const title = headings[0];
  if (title?.rank !== 1) throw new Error('管理工作台需求文档缺少标题');
  const outline = headings
    .filter(({ rank, label }) => rank >= 2 && rank <= 5 && /^\d+(?:\.\d+)*\s/.test(label))
    .map(({ rank, id, label }) => `<li class="level-${rank - 1}"><a href="#${encodeURIComponent(id)}">${label}</a></li>`)
    .join('\n');
  let tables = 0;
  const article = body
    .replace(/^<h1 id="[^"]+">[^\n]*<\/h1>\n?/, '')
    .replace(/(<h[2-6] id="[^"]+")>/g, '$1 tabindex="-1">')
    .replaceAll('<table>', () => `<div class="table-wrap" tabindex="0" role="region" aria-label="需求表 ${++tables}"><table>`)
    .replaceAll('</table>', '</table></div>');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title.label}</title>
<style>${styles}</style>
</head>
<body>
<a class="skip" href="#content">跳到正文</a>
<main class="page">
<h1 class="title">${title.label}</h1>
<div class="layout">
<nav aria-label="目录"><details open><summary>目录</summary><ol class="outline">
${outline}
</ol></details></nav>
<article id="content" tabindex="-1">${article}</article>
</div>
</main>
</body>
</html>`;
}
