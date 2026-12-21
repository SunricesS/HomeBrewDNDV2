'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const GAME_HTML_PATH = path.join(ROOT, 'public', 'game.html');
const PUBLIC_JS_DIR = path.join(ROOT, 'public', 'js');
const STYLE_CSS_PATH = path.join(ROOT, 'public', 'css', 'style.css');
const PANEL_CSS_PATH = path.join(ROOT, 'public', 'css', 'panel-modern.css');
const GLOBALS_CSS_PATH = path.join(ROOT, 'app', 'globals.css');

const LEGACY_OPTIONAL_GUARD_IDS = new Set([
  'btn-clear-all-drawings',
  'map-container',
  'map-wrapper',
  'dm-create-marker-modal'
]);

const CRITICAL_HOOK_IDS = [
  'app-container',
  'game-map',
  'map-content',
  'grid-layer',
  'terrain-hazards-layer',
  'drawing-layer',
  'map-draw-toolbar',
  'bg3-combat-bar-container',
  'bg3-bottom-hotbar',
  'bg3-resource-strip',
  'bg3-sfx-popover',
  'bg3-consumables-popover',
  'bg3-rest-popover',
  'bg3-reaction-prefs-popover',
  'bg3-dm-tools-popover',
  'bg3-hotbar-rich-tooltip',
  'control-panel',
  'desktop-panel-collapse-btn',
  'dm-marker-editor-modal',
  'dm-status-toolbox-modal',
  'dm-attack-presets-modal',
  'dm-batch-attacks-modal',
  'token-preset-manager-modal',
  'dm-aoe-modal',
  'dm-ai-importer-modal',
  'map-editor-floating-bar',
  'bg3-altitude-pill'
];

const REQUIRED_DESIGN_TOKENS = [
  '--bg-canvas',
  '--bg-surface-1',
  '--bg-surface-2',
  '--bg-surface-3',
  '--text-primary',
  '--text-secondary',
  '--text-muted',
  '--border-subtle',
  '--border-default',
  '--border-accent',
  '--accent-gold',
  '--accent-gold-hover',
  '--accent-gold-soft',
  '--color-action',
  '--color-bonus',
  '--color-reaction',
  '--color-danger',
  '--color-info'
];

const REQUIRED_Z_TOKENS = [
  '--z-map-base',
  '--z-auras',
  '--z-tokens',
  '--z-surfaces',
  '--z-fog',
  '--z-doors',
  '--z-panels',
  '--z-floating-panels',
  '--z-hud',
  '--z-popovers',
  '--z-modals',
  '--z-toasts',
  '--z-layout-editor'
];

const NO_BACKDROP_FILTER_SELECTORS = [
  '.token',
  '.terrain-center-badge',
  '.map-door-controls-layer',
  '.token-floating-dmg',
  '.map-draw-toolbar',
  '.bg3-combat-inner',
  '.bg3-hotbar-inner',
  '.bg3-resource-strip'
];

function walkJsFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkJsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(full);
    }
  }
  return results;
}

function extractCssBlocks(cssText) {
  const stripped = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks = [];
  let i = 0;
  const len = stripped.length;
  while (i < len) {
    const open = stripped.indexOf('{', i);
    if (open === -1) break;
    const selector = stripped.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (j < len && depth > 0) {
      if (stripped[j] === '{') depth++;
      else if (stripped[j] === '}') depth--;
      j++;
    }
    const body = stripped.slice(open + 1, j - 1);
    if (selector.startsWith('@media') || selector.startsWith('@supports') || selector.startsWith('@layer')) {
      blocks.push(...extractCssBlocks(body));
    } else {
      blocks.push({ selector, body });
    }
    i = j;
  }
  return blocks;
}

test('DOM contract: critical game.html IDs are present', () => {
  const html = fs.readFileSync(GAME_HTML_PATH, 'utf8');
  const htmlIds = new Set([...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]));

  const missingCritical = CRITICAL_HOOK_IDS.filter((id) => !htmlIds.has(id));
  assert.deepEqual(
    missingCritical,
    [],
    `Missing critical IDs in public/game.html: ${missingCritical.join(', ')}`
  );
  assert.ok(htmlIds.size >= 962, `Expected at least 962 IDs in public/game.html, found ${htmlIds.size}`);
});

test('DOM contract: all static JS ID references resolve to game.html, dynamic JS creation, or guarded allowlist', () => {
  const html = fs.readFileSync(GAME_HTML_PATH, 'utf8');
  const htmlIds = new Set([...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]));

  const jsFiles = walkJsFiles(PUBLIC_JS_DIR);
  assert.ok(jsFiles.length >= 20, `Expected at least 20 JS files under public/js, found ${jsFiles.length}`);

  const referencedIds = new Map();
  const dynamicallyCreatedIds = new Set();

  for (const file of jsFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(PUBLIC_JS_DIR, file);

    for (const m of content.matchAll(/\.id\s*=\s*["']([^"']+)["']/g)) dynamicallyCreatedIds.add(m[1]);
    for (const m of content.matchAll(/setAttribute\(\s*["']id["']\s*,\s*["']([^"']+)["']\s*\)/g)) dynamicallyCreatedIds.add(m[1]);
    for (const m of content.matchAll(/\bid\s*=\s*["']([A-Za-z0-9_-]+)["']/g)) dynamicallyCreatedIds.add(m[1]);
    for (const m of content.matchAll(/\bid\s*=\s*\\["']([A-Za-z0-9_-]+)\\["']/g)) dynamicallyCreatedIds.add(m[1]);

    for (const m of content.matchAll(/getElementById\(\s*["']([^"']+)["']\s*\)/g)) {
      if (!referencedIds.has(m[1])) referencedIds.set(m[1], []);
      referencedIds.get(m[1]).push(rel);
    }
    for (const m of content.matchAll(/querySelector(?:All)?\(\s*["']([^"']*#[A-Za-z_][A-Za-z0-9_-]*[^"']*)["']\s*\)/g)) {
      for (const idMatch of m[1].matchAll(/#([A-Za-z_][A-Za-z0-9_-]*)/g)) {
        const id = idMatch[1];
        if (!referencedIds.has(id)) referencedIds.set(id, []);
        referencedIds.get(id).push(rel);
      }
    }
  }

  let matchedHtmlCount = 0;
  const unresolved = [];

  for (const [id, files] of referencedIds.entries()) {
    if (htmlIds.has(id)) {
      matchedHtmlCount++;
    } else if (!dynamicallyCreatedIds.has(id) && !LEGACY_OPTIONAL_GUARD_IDS.has(id)) {
      unresolved.push(`${id} (referenced in ${[...new Set(files)].join(', ')})`);
    }
  }

  assert.deepEqual(
    unresolved,
    [],
    `Unresolved static DOM IDs referenced by public/js: ${unresolved.join('; ')}`
  );
  assert.ok(
    matchedHtmlCount >= 622,
    `Expected at least 622 JS-referenced IDs present in public/game.html, found ${matchedHtmlCount}`
  );
});

test('Design system contract: 60-30-10 tokens and z-index variables defined in style.css and app/globals.css', () => {
  const styleCss = fs.readFileSync(STYLE_CSS_PATH, 'utf8');
  const globalsCss = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8');

  for (const token of [...REQUIRED_DESIGN_TOKENS, ...REQUIRED_Z_TOKENS]) {
    assert.match(
      styleCss,
      new RegExp(`${token}\\s*:`),
      `Missing token ${token} in public/css/style.css`
    );
    assert.match(
      globalsCss,
      new RegExp(`${token}\\s*:`),
      `Missing token ${token} in app/globals.css`
    );
  }
});

test('Canvas FPS contract: no backdrop-filter on map tokens, surfaces, doors, floating texts, or HUD bars', () => {
  for (const cssPath of [STYLE_CSS_PATH, PANEL_CSS_PATH]) {
    const css = fs.readFileSync(cssPath, 'utf8');
    const blocks = extractCssBlocks(css);
    const violations = [];

    for (const block of blocks) {
      if (!/backdrop-filter\s*:/i.test(block.body)) continue;
      const parts = block.selector.split(',').map((s) => s.trim());
      for (const part of parts) {
        for (const banned of NO_BACKDROP_FILTER_SELECTORS) {
          const escaped = banned.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(`(?:^|[\\s>+~])${escaped}(?=$|[\\s>+~:.,\\[])`);
          if (re.test(part)) {
            violations.push(`${path.basename(cssPath)}: "${part}" uses backdrop-filter`);
          }
        }
      }
    }

    assert.deepEqual(violations, [], `Canvas FPS violations: ${violations.join(' | ')}`);
  }
});

test('Typography contract: Cinzel + Inter loaded with latin-ext and display=swap', () => {
  const files = [
    { name: 'app/globals.css', content: fs.readFileSync(GLOBALS_CSS_PATH, 'utf8') },
    { name: 'public/game.html', content: fs.readFileSync(GAME_HTML_PATH, 'utf8') },
    { name: 'public/css/style.css', content: fs.readFileSync(STYLE_CSS_PATH, 'utf8') }
  ];

  for (const file of files) {
    assert.match(file.content, /family=Cinzel/i, `${file.name} must load Cinzel font`);
    assert.match(file.content, /family=Inter/i, `${file.name} must load Inter font`);
    assert.match(file.content, /latin-ext/i, `${file.name} must include latin-ext subset for Turkish characters`);
    assert.match(file.content, /display=swap/i, `${file.name} must use display=swap`);
  }
});
