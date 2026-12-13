import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

const base = process.env.BASE ?? "";
const github = "https://github.com/EdinstvoAI/edinstvo-glass";
const engineSource = process.env.GLASS_SOURCE ?? "node_modules/@edinstvo/glass";
const version = JSON.parse(readFileSync(join(engineSource, "package.json"), "utf8")).version;

const nav = [
  ["Getting started", [["", "Introduction"], ["installation", "Installation"], ["first", "Your first glass"], ["frameworks", "Frameworks"]]],
  ["Concepts", [["how", "How glass works"], ["web-components", "Web components"], ["backdrop", "Backdrop"], ["layers", "Layers"]]],
  ["Settings", [["material", "Material"], ["optics", "Optics"], ["adaptation", "Adaptation"], ["geometry", "Geometry"], ["lighting", "Lighting"], ["motion", "Motion"], ["merge", "Merge"]]],
  ["Guides", [["text-on-glass", "Text on glass"], ["text-behind-glass", "Text behind glass"], ["gradients", "CSS gradients"], ["cross-origin", "Images from other domains"], ["figma", "Figma"]]],
  ["Try it", [["playground", "Playground"], ["examples", "Examples"], ["performance", "Load test"]]],
  ["Reference", [["reference", "API"]]],
];

const ru = JSON.parse(readFileSync("content/ru.json", "utf8"));
const icons = {
  "Getting started": '<path d="M5 19c2-6 6-10 14-14-4 8-8 12-14 14Zm0 0 3-1M9 11l4 4"/>',
  Concepts: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  Guides: '<path d="M6 4h12v16l-6-4-6 4Z"/>',
  Settings: '<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4Zm16 0h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6Z"/>',
  "Try it": '<path d="M8 6v12l10-6Z"/>',
  Reference: '<path d="m8 8-4 4 4 4m8-8 4 4-4 4M14 5l-4 14"/>',
};
const icon = (group) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icons[group]}</svg>`;
const pages = nav.flatMap(([group, items]) => items.map(([slug, title]) => ({ group, slug, title })));
let lang = "en";
const t = (text) => (lang === "ru" ? ru.ui[text] ?? text : text);
const home = (language) => `${base}${language === "ru" ? "/ru" : ""}/docs`;
const href = (slug, language = lang) => `${home(language)}/${slug ? `${slug}/` : ""}`;

function translate(slug, raw) {
  if (lang === "en") return raw;
  const standalone = `content/ru/${slug || "index"}.html`;
  if (existsSync(standalone)) return readFileSync(standalone, "utf8");
  const strings = [...ru[slug || "index"]];
  const pattern = /<(p|h2|th|b|span)>(.*?)<\/\1>|<td>(?!<code>)(.*?)<\/td>/g;
  const result = raw.replace(pattern, (match, tag, inner, cell) => {
    if (cell !== undefined && /^-?\d/.test(cell)) return `<td>${cell.replace(" to ", " – ")}</td>`;
    const next = strings.shift();
    if (next === undefined) throw new Error(`ru.json is short for ${slug}: ${match}`);
    return tag ? `<${tag}>${next}</${tag}>` : `<td>${next}</td>`;
  });
  if (strings.length) throw new Error(`ru.json has extra strings for ${slug}: ${strings[0]}`);
  return result.replace(/>(Get started|Open the playground)</g, (_, text) => `>${t(text)}<`);
}
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function highlight(text) {
  const tokens = /<!--[^]*?-->|\/\*[^]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|<\/?[\w-]+\b[^>]*>|\b(?:import|from|export|default|const|let|return|function|new|await|async|true|false|null|undefined)\b|\b\d+(?:\.\d+)?\b/g;
  let result = "", end = 0;
  for (const match of text.matchAll(tokens)) {
    const value = match[0];
    const kind = /^(?:<!--|\/\/|\/\*)/.test(value) ? "comment" : /^["'`]/.test(value) ? "string" : value.startsWith("<") ? "tag" : /^\d/.test(value) ? "number" : "keyword";
    result += escape(text.slice(end, match.index)) + `<span class="syntax-${kind}">${escape(value)}</span>`;
    end = match.index + value.length;
  }
  return result + escape(text.slice(end));
}
const plain = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
const anchor = (text) => plain(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

function render(page, index) {
  const raw = translate(page.slug, readFileSync(`content/${page.slug || "index"}.html`, "utf8"));
  const toc = [];
  const body = raw
    .replace(/<pre data-code="(\w+)">([\s\S]*?)<\/pre>/g, (_, language, code) => `<div class="code" data-language="${language}"><button class="copy" type="button">${t("Copy")}</button><pre><code data-language="${language}">${highlight(code.trim())}</code></pre></div>`)
    .replace(/href="([a-z][a-z-]*)\/"/g, (_, slug) => `href="${href(slug)}"`)
    .replace(/<h2>(.*?)<\/h2>/g, (_, text) => {
      const id = anchor(text);
      toc.push([id, plain(text)]);
      return `<h2 id="${id}"><a href="#${id}">${text}</a></h2>`;
    });
  const sidebar = nav.map(([group, items]) => `<section class="nav-group"><h2 class="nav-caption">${icon(group)}<span>${t(group)}</span></h2><ul>${items.map(([slug, title]) => `<li><a href="${href(slug)}"${slug === page.slug ? ' aria-current="page"' : ""}><span>${t(title)}</span></a></li>`).join("")}</ul></section>`).join("");
  const links = [[github, "GitHub"], ["https://www.npmjs.com/package/@edinstvo/glass", "npm"]];
  const prev = pages[index - 1];
  const next = pages[index + 1];
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="google-site-verification" content="LPvk6OahlUw9GNZasLQtcHLn990oZW30fWNNgVdtgZA" />
<title>${t(page.title)} / Edinstvo Glass</title>
<meta name="description" content="Real glass for the web. One WebGL material, the same on macOS and Windows.">
<link rel="icon" href="${base}/logo.png">
<link rel="stylesheet" href="${base}/site.css">
<script>try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
<script type="module" src="${base}/site.js"></script>
<script type="module" src="${base}/chrome.js"></script>
</head>
<body data-base="${base}" data-home="${home(lang)}">
<canvas id="site-scene" aria-hidden="true"></canvas>
<header>
  <div class="brand">
  <a class="logo" href="${href("")}"><img src="${base}/logo.png" alt="Edinstvo Glass" width="74" height="36"></a>
  <span class="version">${version}</span>
  </div>
  <button class="search-open" type="button" aria-label="${t("Search")}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><span>${t("Search the docs")}</span><kbd data-search-shortcut>⌘ K</kbd></button>
  <div class="tools">
    <a class="tool lang" href="${href(page.slug, lang === "ru" ? "en" : "ru")}">${lang === "ru" ? "EN" : "RU"}</a>
    <button class="tool theme" type="button" aria-label="Theme"><svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg><svg class="moon" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg></button>
    <a class="tool" href="${github}" aria-label="GitHub"><svg viewBox="0 0 24 24" class="solid"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.700c-2.800.6-3.400-1.300-3.400-1.300-.4-1.200-1.100-1.500-1.100-1.500-.9-.6.1-.6.1-.6 1 .1 1.500 1 1.500 1 .9 1.500 2.300 1.100 2.900.8.1-.6.3-1.100.6-1.300-2.200-.3-4.500-1.100-4.500-5a3.900 3.900 0 0 1 1-2.700c-.1-.3-.4-1.300.1-2.600 0 0 .8-.3 2.700 1a9.400 9.400 0 0 1 5 0c1.900-1.300 2.700-1 2.700-1 .5 1.300.2 2.300.1 2.600a3.900 3.900 0 0 1 1 2.700c0 3.900-2.300 4.700-4.500 5 .4.300.7.900.7 1.900V21c0 .3.200.6.700.5A10 10 0 0 0 12 2Z"/></svg></a>
    <button class="tool menu" type="button" aria-label="${t("Menu")}" aria-controls="docs-navigation" aria-expanded="false"><svg viewBox="0 0 24 24"><path d="M4 8h16M4 16h16"/></svg></button>
  </div>
</header>
<div class="nav-scrim" aria-hidden="true"></div>
<div class="layout">
  <aside class="sidebar" id="docs-navigation" aria-label="${t("Docs")}"><div class="nav-heading"><span>${t("Docs")}</span><button class="tool nav-close" type="button" aria-label="${t("Close")}"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div><nav>${sidebar}</nav></aside>
  <main>
    <p class="crumbs">${t(page.group)}<span>›</span><b>${t(page.title)}</b></p>
    <h1>${t(page.title)}</h1>
    ${body}
    <footer>
      ${prev ? `<a href="${href(prev.slug)}"><small>${t("Previous")}</small>${t(prev.title)}</a>` : "<span></span>"}
      ${next ? `<a class="next" href="${href(next.slug)}"><small>${t("Next")}</small>${t(next.title)}</a>` : ""}
    </footer>
  </main>
  <aside class="toc">${toc.length ? `<p>${t("On this page")}</p><ul>${toc.map(([id, text]) => `<li><a href="#${id}">${text}</a></li>`).join("")}</ul><hr>` : ""}<p>${t("Links")}</p><ul>${links.map(([url, text]) => `<li><a href="${url}">${text} ↗</a></li>`).join("")}</ul></aside>
</div>
<footer class="site">
  <div>
    <img src="${base}/logo.png" alt="Edinstvo Glass" width="74" height="36">
    <p>${t("Docs")}<a href="${href("installation")}">${t("Installation")}</a><a href="${href("playground")}">${t("Playground")}</a><a href="${href("examples")}">${t("Examples")}</a></p>
    <p>${t("Project")}<a href="${github}">GitHub</a><a href="https://www.npmjs.com/package/@edinstvo/glass">npm</a><a href="${github}/releases">${t("Releases")}</a><a href="${github}/issues">${t("Issues")}</a></p>
    <small>MIT / Edinstvo</small>
  </div>
</footer>
<dialog class="search"><input type="search" placeholder="${t("Search the docs")}" aria-label="${t("Search the docs")}"><ul></ul></dialog>
</body>
</html>
`;
}

rmSync("dist", { recursive: true, force: true });
cpSync("public", "dist", { recursive: true });
cpSync(join(engineSource, "dist"), "dist/glass", { recursive: true, filter: (file) => !/\.(map|d\.ts)$/.test(file) });

for (lang of ["en", "ru"]) {
  const search = [];
  const root = lang === "ru" ? "dist/ru/docs" : "dist/docs";
  pages.forEach((page, index) => {
    const file = join(root, page.slug, "index.html");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, render(page, index));
    const raw = translate(page.slug, readFileSync(`content/${page.slug || "index"}.html`, "utf8"));
    search.push({ title: t(page.title), url: href(page.slug), text: plain(raw) });
    for (const [, heading] of raw.matchAll(/<h2>(.*?)<\/h2>/g)) search.push({ title: `${t(page.title)} › ${plain(heading)}`, url: `${href(page.slug)}#${anchor(heading)}`, text: "" });
  });
  writeFileSync(`${root}/search.json`, JSON.stringify(search));
}
writeFileSync("dist/404.html", readFileSync("dist/docs/index.html"));
lang = "en";
const asText = (html) => html
  .replace(/<div class="(stage|lights|readout)[\s\S]*?<\/div>\n/g, "")
  .replace(/<h2>(.*?)<\/h2>/g, "\n## $1\n")
  .replace(/<pre data-code="(\w+)">([\s\S]*?)<\/pre>/g, "\n```$1\n$2\n```\n")
  .replace(/<\/t[dh]>\s*<t[dh]>/g, " | ")
  .replace(/<\/?(?!edinstvo|my-glass|style|script)[a-z][^>]*>/g, "")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
  .replace(/\n{3,}/g, "\n\n").trim();
const site = "https://glass.makark.ru/docs";
const url = (slug) => `${site}/${slug ? `${slug}/` : ""}`;
const summary = "Edinstvo Glass is a WebGL web component that draws a glass surface over a page. Package: @edinstvo/glass.";
writeFileSync("dist/llms.txt", `# Edinstvo Glass\n\n> ${summary}\n\nFull text: https://glass.makark.ru/llms-full.txt\n\n${nav.map(([group, items]) => `## ${group}\n\n${items.map(([slug, title]) => `- [${title}](${url(slug)})`).join("\n")}`).join("\n\n")}\n`);
writeFileSync("dist/llms-full.txt", `# Edinstvo Glass\n\n> ${summary}\n\n${pages.map((page) => `# ${page.title}\n\nSource: ${url(page.slug)}\n\n${asText(readFileSync(`content/${page.slug || "index"}.html`, "utf8"))}`).join("\n\n")}\n`);
for (const [file, target] of [["dist/index.html", "docs/"], ["dist/ru/index.html", "docs/"]]) {
  writeFileSync(file, `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${target}"><title>Edinstvo Glass</title><a href="${target}">Edinstvo Glass</a>`);
}
