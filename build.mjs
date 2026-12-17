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

const landingHref = (language = lang) => `${base}${language === "ru" ? "/ru/" : "/"}`;
const fontsLink = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap">`;
const themeBoot = `<script>try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=t||"dark"}catch(e){document.documentElement.dataset.theme="dark"}</script>`;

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
  const links = [[github, "GitHub"], ["https://www.npmjs.com/package/@edinstvo/glass", "npm"], [`${base}/llms.txt`, "llms.txt"]];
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
${fontsLink}
<link rel="stylesheet" href="${base}/site.css">
${themeBoot}
<script type="module" src="${base}/site.js"></script>
<script type="module" src="${base}/chrome.js"></script>
</head>
<body data-base="${base}" data-home="${home(lang)}">
<canvas id="site-scene" aria-hidden="true"></canvas>
<header>
  <span class="frame-node left" aria-hidden="true"></span>
  <span class="frame-node right" aria-hidden="true"></span>
  <div class="brand">
  <a class="logo" href="${landingHref()}"><img src="${base}/logo.png" alt="Edinstvo Glass" width="74" height="36"></a>
  <span class="version">v${version}</span>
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
  <aside class="sidebar" id="docs-navigation" aria-label="${t("Docs")}">
    <div class="nav-heading"><span>${t("Docs")}</span><button class="tool nav-close" type="button" aria-label="${t("Close")}"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div>
    <nav>${sidebar}</nav>
    <a class="sidebar-pill" href="${href("playground")}"><span class="status-dot" aria-hidden="true"></span><span>${t("Playground")}</span><small>v${version} ›</small></a>
  </aside>
  <main>
    <div class="doc-head">
      <p class="crumbs">${t(page.group)}<span>›</span><b>${t(page.title)}</b></p>
      <div class="doc-pager">
        ${prev ? `<a href="${href(prev.slug)}" aria-label="${t("Previous")}: ${t(prev.title)}" title="${t(prev.title)}"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></a>` : `<span class="disabled" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></span>`}
        ${next ? `<a href="${href(next.slug)}" aria-label="${t("Next")}: ${t(next.title)}" title="${t(next.title)}"><svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg></a>` : `<span class="disabled" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg></span>`}
      </div>
    </div>
    <h1>${t(page.title)}</h1>
    <div class="doc-actions">
      <button class="doc-action copy-page" type="button"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>${t("Copy page")}</span></button>
      <a class="doc-action" href="${base}/llms-full.txt"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg><span>llms.txt</span></a>
      <a class="doc-action" href="${github}"><svg viewBox="0 0 24 24"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg><span>${t("Source")}</span></a>
    </div>
    ${body}
    <footer>
      ${prev ? `<a href="${href(prev.slug)}"><small>${t("Previous")}</small>${t(prev.title)}</a>` : "<span></span>"}
      ${next ? `<a class="next" href="${href(next.slug)}"><small>${t("Next")}</small>${t(next.title)}</a>` : ""}
    </footer>
  </main>
  <aside class="toc">
    ${toc.length ? `<p>${t("On this page")}</p><ul class="toc-list">${toc.map(([id, text]) => `<li><a href="#${id}">${text}</a></li>`).join("")}</ul>` : ""}
    <button class="back-to-top" type="button">↑ ${t("Back to top")}</button>
    <div class="toc-card">
      <p>${t("Links")}</p>
      <ul>${links.map(([url, text]) => `<li><a href="${url}">${text} ↗</a></li>`).join("")}</ul>
    </div>
  </aside>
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

function renderLanding(language) {
  lang = language;
  const isRu = language === "ru";
  const docsUrl = href("");
  const copy = isRu
    ? {
        title: "Edinstvo Glass — Живое WebGL-стекло для веба",
        headline: "Стекло, которое изгибает страницу.",
        subtitle: "Один WebGL-компонент. Настоящее преломление, матовость и физическое слияние.",
        gateHint: "Сведите капли",
        gateOpening: "Открываем...",
        skip: "или сразу к документации →",
        cloudLead: "Одна поверхность.",
        cloudSub: "Каждая настройка отвечает за реальную физику оптики — ничего лишнего, работает в любом фреймворке.",
        allDocs: "Вся документация →",
        specsTitle: "Сделано, чтобы не мешать вёрстке",
        specs: [
          ["Fig 0.1", "WebGL", "оптика в реальном времени"],
          ["Fig 0.2", "0 deps", "нативный веб-компонент"],
          ["Fig 0.3", "CSS", "автоматический фолбэк"],
        ],
        installTitle: "Установка одной командой",
        installSub: "Подключите пакет один раз и используйте <edinstvo-glass> в HTML, React, Vue, Svelte или Solid.",
        aiTitle: "Для AI-агентов",
        aiBody: "Полный индекс документации доступен в формате llms.txt и llms-full.txt.",
      }
    : {
        title: "Edinstvo Glass — Real WebGL glass for the web",
        headline: "Glass that bends the page.",
        subtitle: "One WebGL web component. Real refraction, gaussian frost, and liquid merge.",
        gateHint: "Slide to merge",
        gateOpening: "Opening...",
        skip: "or open the docs directly →",
        cloudLead: "One surface.",
        cloudSub: "Every setting maps to real optical physics — zero bloat, works natively in any framework.",
        allDocs: "All documentation →",
        specsTitle: "Built to stay out of your way",
        specs: [
          ["Fig 0.1", "WebGL", "real-time optics"],
          ["Fig 0.2", "0 deps", "native web component"],
          ["Fig 0.3", "CSS", "graceful fallback"],
        ],
        installTitle: "Install in one command",
        installSub: "Import the component once and drop <edinstvo-glass> into HTML, React, Vue, Svelte, or Solid.",
        aiTitle: "For AI agents",
        aiBody: "The complete documentation index is published at llms.txt and llms-full.txt.",
      };
  const topicSlugs = ["material", "optics", "adaptation", "geometry", "lighting", "motion", "merge", "layers", "backdrop", "text-on-glass", "gradients", "figma", "playground", "examples", "reference"];
  const topicLinks = topicSlugs
    .map((slug) => {
      const p = pages.find((item) => item.slug === slug);
      return p ? `<a href="${href(p.slug)}">${t(p.title)}</a>` : "";
    })
    .join("");
  const frameworks = [
    ["HTML", '<path d="M4 4h16l-1.5 14L12 20l-6.5-2Z"/><path d="M8 9h8M8.5 13h7"/>'],
    ["React", '<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="9" ry="3.8"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(120 12 12)"/>'],
    ["Vue", '<path d="M3 5h4l5 9 5-9h4L12 20Z"/><path d="M7 5h3l2 3.6L14 5h3"/>'],
    ["Svelte", '<path d="M16 5.5c2 1.2 2.4 3.8 1 5.6l-1.4 1.8c.9 1.6.4 3.7-1.2 4.8l-3.6 2.2c-2 1.2-4.6.6-5.8-1.4-1-1.6-.7-3.7.6-5l1.4-1.7c-.9-1.6-.4-3.7 1.2-4.8l3.6-2.2c1.4-.9 3.1-.7 4.2.7Z"/>'],
    ["Solid", '<path d="M4 15 9 6h11l-5 9Z"/><path d="M4 15h11l5 4H9Z"/>'],
  ];
  const sampleCode = highlight(`<script type="module">
  import "@edinstvo/glass/define";
</script>

<edinstvo-glass
  refraction="0.6"
  frost="0.2"
  dispersion="0.35">
  Glass surface
</edinstvo-glass>`);

  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${copy.title}</title>
<meta name="description" content="${copy.subtitle}">
<link rel="icon" href="${base}/logo.png">
${fontsLink}
<link rel="stylesheet" href="${base}/site.css">
${themeBoot}
<script type="module" src="${base}/landing.js"></script>
</head>
<body class="landing" data-base="${base}" data-docs="${docsUrl}">
<div class="landing-shell">
  <header class="landing-header">
    <span class="frame-node left" aria-hidden="true"></span>
    <span class="frame-node right" aria-hidden="true"></span>
    <div class="brand">
      <a class="logo" href="${landingHref(language)}"><img src="${base}/logo.png" alt="Edinstvo Glass" width="74" height="36"></a>
      <span class="version">v${version}</span>
    </div>
    <nav class="pill-nav" aria-label="${t("Docs")}">
      <a href="${href("")}">${t("Docs")}</a>
      <a href="${href("playground")}">${t("Playground")}</a>
      <a href="${href("examples")}">${t("Examples")}</a>
      <a href="${href("reference")}">${t("API")}</a>
    </nav>
    <div class="tools">
      <a class="tool lang" href="${landingHref(isRu ? "en" : "ru")}">${isRu ? "EN" : "RU"}</a>
      <button class="tool theme" type="button" aria-label="Theme"><svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg><svg class="moon" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg></button>
      <a class="tool" href="${github}" aria-label="GitHub"><svg viewBox="0 0 24 24" class="solid"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.700c-2.800.6-3.400-1.300-3.400-1.300-.4-1.200-1.100-1.500-1.100-1.500-.9-.6.1-.6.1-.6 1 .1 1.500 1 1.500 1 .9 1.500 2.300 1.100 2.900.8.1-.6.3-1.100.6-1.300-2.200-.3-4.500-1.100-4.500-5a3.900 3.900 0 0 1 1-2.700c-.1-.3-.4-1.300.1-2.600 0 0 .8-.3 2.700 1a9.400 9.400 0 0 1 5 0c1.900-1.300 2.700-1 2.700-1 .5 1.300.2 2.300.1 2.600a3.900 3.900 0 0 1 1 2.700c0 3.900-2.300 4.700-4.500 5 .4.300.7.900.7 1.900V21c0 .3.200.6.700.5A10 10 0 0 0 12 2Z"/></svg></a>
    </div>
  </header>

  <section class="landing-hero">
    <span class="frame-node left bottom" aria-hidden="true"></span>
    <span class="frame-node right bottom" aria-hidden="true"></span>
    <div class="hero-inner">
      <h1 class="hero-title">${copy.headline}</h1>
      <p class="hero-sub">${copy.subtitle}</p>
      <div class="merge-gate" role="slider" tabindex="0" aria-label="${copy.gateHint}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-hint="${copy.gateHint}" data-opening="${copy.gateOpening}">
        <canvas class="gate-backdrop" aria-hidden="true"></canvas>
        <div class="gate-track-label" aria-hidden="true">${copy.gateHint}</div>
        <edinstvo-glass-group class="gate-group" frost="0" transparency="0.98" lift="0" refraction="0.72" depth="26" dispersion="0.48" rim="0.58" jelly="0.9" morph="0.82">
          <edinstvo-glass class="gate-orb gate-drag" merge="58"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></edinstvo-glass>
          <edinstvo-glass class="gate-orb gate-target" merge="58"><span class="target-core" aria-hidden="true"></span></edinstvo-glass>
        </edinstvo-glass-group>
        <div class="gate-pulse" aria-hidden="true"></div>
      </div>
      <a class="hero-skip" href="${docsUrl}">${copy.skip}</a>
    </div>
  </section>

  <section class="landing-band cloud-band">
    <span class="frame-node left bottom" aria-hidden="true"></span>
    <span class="frame-node right bottom" aria-hidden="true"></span>
    <p class="band-statement"><strong>${copy.cloudLead}</strong> ${copy.cloudSub}</p>
    <div class="topic-cloud">${topicLinks}<a class="topic-all" href="${docsUrl}">${copy.allDocs}</a></div>
  </section>

  <section class="landing-band frameworks-band">
    <span class="frame-node left bottom" aria-hidden="true"></span>
    <span class="frame-node right bottom" aria-hidden="true"></span>
    <div class="fw-grid">
      ${frameworks.map(([name, path]) => `<a class="fw-cell" href="${href("frameworks")}"><svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg><b>${name}</b><span>${t("Ready")}</span></a>`).join("")}
    </div>
  </section>

  <section class="landing-band specs-band">
    <span class="frame-node left bottom" aria-hidden="true"></span>
    <span class="frame-node right bottom" aria-hidden="true"></span>
    <h2 class="band-title">${copy.specsTitle}</h2>
    <div class="spec-grid">
      ${copy.specs.map(([fig, value, label]) => `<div class="spec-cell"><span class="spec-fig">${fig}</span><strong>${value}</strong><span>${label}</span></div>`).join("")}
    </div>
  </section>

  <section class="landing-band install-band">
    <span class="frame-node left bottom" aria-hidden="true"></span>
    <span class="frame-node right bottom" aria-hidden="true"></span>
    <h2 class="band-title">${copy.installTitle}</h2>
    <p class="band-sub">${copy.installSub}</p>
    <div class="install-grid">
      <div class="install-card">
        <div class="pm-bar" role="tablist">
          <button type="button" role="tab" aria-selected="true" data-pm="npm i @edinstvo/glass">npm</button>
          <button type="button" role="tab" aria-selected="false" data-pm="pnpm add @edinstvo/glass">pnpm</button>
          <button type="button" role="tab" aria-selected="false" data-pm="yarn add @edinstvo/glass">yarn</button>
          <button type="button" role="tab" aria-selected="false" data-pm="bun add @edinstvo/glass">bun</button>
          <button type="button" class="pm-copy" data-copied="${t("Copied")}">${t("Copy")}</button>
        </div>
        <pre class="pm-cmd"><code id="pm-command">npm i @edinstvo/glass</code></pre>
        <div class="ai-callout">
          <b>${copy.aiTitle}</b>
          <p>${copy.aiBody}</p>
          <div class="ai-links"><a href="${base}/llms.txt">llms.txt ↗</a><a href="${base}/llms-full.txt">llms-full.txt ↗</a></div>
        </div>
      </div>
      <div class="install-card code-card">
        <div class="code-card-head"><span>index.html</span><button type="button" class="code-card-copy" data-copied="${t("Copied")}">${t("Copy")}</button></div>
        <pre><code>${sampleCode}</code></pre>
      </div>
    </div>
  </section>

  <footer class="site landing-footer">
    <div>
      <img src="${base}/logo.png" alt="Edinstvo Glass" width="74" height="36">
      <p>${t("Docs")}<a href="${href("")}">${t("Introduction")}</a><a href="${href("installation")}">${t("Installation")}</a><a href="${href("playground")}">${t("Playground")}</a><a href="${href("examples")}">${t("Examples")}</a></p>
      <p>${t("Project")}<a href="${github}">GitHub</a><a href="https://www.npmjs.com/package/@edinstvo/glass">npm</a><a href="${github}/releases">${t("Releases")}</a><a href="${github}/issues">${t("Issues")}</a></p>
      <small>MIT / Edinstvo · v${version}</small>
    </div>
  </footer>
</div>
</body>
</html>`;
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
writeFileSync("dist/index.html", renderLanding("en"));
writeFileSync("dist/ru/index.html", renderLanding("ru"));
