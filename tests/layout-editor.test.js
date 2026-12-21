'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { math } = require('../public/js/layout-editor.js');

const ROOT = path.resolve(__dirname, '..');
const STYLE_CSS_PATH = path.join(ROOT, 'public', 'css', 'style.css');
const LAYOUT_JS_PATH = path.join(ROOT, 'public', 'js', 'layout-editor.js');
const GAME_HTML_PATH = path.join(ROOT, 'public', 'game.html');

test('computePanelLiveMetrics: collapsed, standard, widened, and scaled panels without double-counting', () => {
  // Collapsed panel always yields 0px
  assert.deepEqual(
    math.computePanelLiveMetrics({
      panelRect: { left: 1920, width: 0 },
      handleRect: { left: 1914, width: 6 },
      viewportWidth: 1920,
      isCollapsed: true
    }),
    { liveWidth: 0, collapseBtnRight: 0 }
  );

  // Standard 320px panel + 6px handle (no double counting)
  assert.deepEqual(
    math.computePanelLiveMetrics({
      panelRect: { left: 1600, width: 320 },
      handleRect: { left: 1594, width: 6 },
      viewportWidth: 1920,
      isCollapsed: false
    }),
    { liveWidth: 326, collapseBtnRight: 326 }
  );

  // Widened 520px panel + 6px handle -> collapse button tracks exact outer left edge
  assert.deepEqual(
    math.computePanelLiveMetrics({
      panelRect: { left: 1400, width: 520 },
      handleRect: { left: 1394, width: 6 },
      viewportWidth: 1920,
      isCollapsed: false
    }),
    { liveWidth: 526, collapseBtnRight: 526 }
  );

  // Scaled panel (320px * 0.8 = 256px visual) + 6px handle
  assert.deepEqual(
    math.computePanelLiveMetrics({
      panelRect: { left: 1664, width: 256 },
      handleRect: { left: 1658, width: 6 },
      viewportWidth: 1920,
      isCollapsed: false
    }),
    { liveWidth: 262, collapseBtnRight: 262 }
  );

  // Scaled panel (320px * 1.2 = 384px visual) + 6px handle
  assert.deepEqual(
    math.computePanelLiveMetrics({
      panelRect: { left: 1536, width: 384 },
      handleRect: { left: 1530, width: 6 },
      viewportWidth: 1920,
      isCollapsed: false
    }),
    { liveWidth: 390, collapseBtnRight: 390 }
  );
});

test('computePanelScaleCompensation: calculates exact height & margin-left compensation and clamps bounds', () => {
  const down = math.computePanelScaleCompensation({ baseWidth: 320, scale: 0.8 });
  assert.equal(down.scale, 0.8);
  assert.equal(down.isScaled, true);
  assert.equal(down.marginLeftPx, -64);
  assert.equal(down.heightCss, 'calc(100vh / 0.8)');
  assert.equal(down.visualWidthPx, 256);

  const up = math.computePanelScaleCompensation({ baseWidth: 320, scale: 1.2 });
  assert.equal(up.scale, 1.2);
  assert.equal(up.isScaled, true);
  assert.equal(up.marginLeftPx, 64);
  assert.equal(up.heightCss, 'calc(100vh / 1.2)');
  assert.equal(up.visualWidthPx, 384);

  const neutral = math.computePanelScaleCompensation({ baseWidth: 320, scale: 1 });
  assert.equal(neutral.isScaled, false);
  assert.equal(neutral.marginLeftPx, 0);
  assert.equal(neutral.heightCss, '');

  assert.equal(math.computePanelScaleCompensation({ baseWidth: 320, scale: 0.2 }).scale, 0.75);
  assert.equal(math.computePanelScaleCompensation({ baseWidth: 320, scale: 2.5 }).scale, 1.25);
});

test('computeScaleFromPointer: zero jump at grab point, stable wide horizontal bar scaling, and strict bounds', () => {
  // Wide horizontal bar: 900 x 100 at (100, 700), startScale = 1
  // Initial grab right at corner (1000, 800) with grabOffset (0, 0)
  assert.equal(
    math.computeScaleFromPointer({
      originLeft: 100,
      originTop: 700,
      baseWidth: 900,
      baseHeight: 100,
      startScale: 1,
      grabOffsetX: 0,
      grabOffsetY: 0,
      mouseX: 1000,
      mouseY: 800
    }),
    1
  );

  // Dragging right +90px, down +10px -> exact 1.10 scale (no compounding!)
  assert.equal(
    math.computeScaleFromPointer({
      originLeft: 100,
      originTop: 700,
      baseWidth: 900,
      baseHeight: 100,
      startScale: 1,
      grabOffsetX: 0,
      grabOffsetY: 0,
      mouseX: 1090,
      mouseY: 810
    }),
    1.1
  );

  // Strict min/max clamping (0.65 - 1.45)
  assert.equal(
    math.computeScaleFromPointer({
      originLeft: 100,
      originTop: 700,
      baseWidth: 400,
      baseHeight: 80,
      mouseX: 110,
      mouseY: 710
    }),
    0.65
  );
  assert.equal(
    math.computeScaleFromPointer({
      originLeft: 100,
      originTop: 700,
      baseWidth: 400,
      baseHeight: 80,
      mouseX: 1900,
      mouseY: 1000
    }),
    1.45
  );
});

test('computePanelScaleFromLeftPointer: zero jump on grab and leftwards grow math', () => {
  // 1920px viewport, 320px panel at left=1600
  assert.equal(
    math.computePanelScaleFromLeftPointer({
      viewportWidth: 1920,
      baseWidth: 320,
      startScale: 1,
      grabOffsetX: 0,
      mouseX: 1600
    }),
    1
  );

  // Drag left by 64px (to 1536) -> visual width 384 -> scale 1.2
  assert.equal(
    math.computePanelScaleFromLeftPointer({
      viewportWidth: 1920,
      baseWidth: 320,
      startScale: 1,
      grabOffsetX: 0,
      mouseX: 1536
    }),
    1.2
  );
});

test('computeDragPosition & clampElementRectToViewport: zero-jump delta and viewport clamp', () => {
  const moved = math.computeDragPosition({
    startLeft: 200,
    startTop: 150,
    startMouseX: 250,
    startMouseY: 180,
    mouseX: 310,
    mouseY: 220,
    renderedWidth: 300,
    renderedHeight: 80,
    viewportWidth: 1920,
    viewportHeight: 1080
  });
  assert.deepEqual(moved, { left: 260, top: 190 });

  // Offscreen clamping keeps element completely inside viewport
  const offRight = math.clampElementRectToViewport({
    left: 5000,
    top: -300,
    width: 300,
    height: 80,
    viewportWidth: 1920,
    viewportHeight: 1080,
    margin: 4
  });
  assert.deepEqual(offRight, { left: 1616, top: 4 });
});

test('normalizeSavedEntry: upgrades legacy positions, auto-heals corrupt coords, and preserves panel scale across collapse/expand', () => {
  // Legacy HUD entry (no scale)
  const legacy = math.normalizeSavedEntry(
    { left: 120, top: 80 },
    { viewportWidth: 1920, viewportHeight: 1080, fallbackWidth: 400, fallbackHeight: 50 }
  );
  assert.deepEqual(legacy, { left: 120, top: 80, bottom: null, right: null, scale: 1, hasCustomPosition: true });

  // Corrupt offscreen entry auto-heals into valid bounds
  const healed = math.normalizeSavedEntry(
    { left: -5000, top: 99999, scale: 99 },
    { viewportWidth: 1920, viewportHeight: 1080, fallbackWidth: 300, fallbackHeight: 60 }
  );
  assert.equal(healed.scale, 1.45);
  assert.equal(healed.left, 4);
  assert.ok(healed.top >= 4 && healed.top <= 1080);

  // Panel collapse -> expand round-trip: saved scale persists & live width matches exact edge
  const panelEntry = math.normalizeSavedEntry(
    { scale: 1.15, width: 340 },
    { viewportWidth: 1920, viewportHeight: 1080, isPanel: true }
  );
  assert.deepEqual(panelEntry, { scale: 1.15, width: 340, isPanel: true });

  const collapsedMetrics = math.computePanelLiveMetrics({
    panelRect: { left: 1920, width: 0 },
    handleRect: null,
    viewportWidth: 1920,
    isCollapsed: true
  });
  assert.equal(collapsedMetrics.collapseBtnRight, 0);

  const comp = math.computePanelScaleCompensation({ baseWidth: panelEntry.width, scale: panelEntry.scale });
  const expandedMetrics = math.computePanelLiveMetrics({
    panelRect: { left: 1920 - comp.visualWidthPx, width: comp.visualWidthPx },
    handleRect: { left: 1920 - comp.visualWidthPx - 6, width: 6 },
    viewportWidth: 1920,
    isCollapsed: false
  });
  assert.equal(expandedMetrics.collapseBtnRight, comp.visualWidthPx + 6);
});

test('CSS & JS invariants: dynamic live-width, click-through overlay, origin 0 0, overflow hidden, ESC exit, no backdrop-filter', () => {
  const styleCss = fs.readFileSync(STYLE_CSS_PATH, 'utf8');
  const layoutJs = fs.readFileSync(LAYOUT_JS_PATH, 'utf8');
  const gameHtml = fs.readFileSync(GAME_HTML_PATH, 'utf8');

  assert.match(styleCss, /--control-panel-live-width\s*:\s*326px/);
  assert.match(styleCss, /right:\s*var\(--control-panel-live-width,\s*326px\)/);
  assert.match(styleCss, /\.bg3-combat-container:not\(\.layout-custom-positioned\)/);
  assert.match(styleCss, /\.bg3-hotbar-container:not\(\.layout-custom-positioned\)/);
  assert.match(styleCss, /\.layout-custom-positioned\s*\{[\s\S]*?position:\s*fixed\s*!important;[\s\S]*?transform-origin:\s*0\s*0\s*!important;[\s\S]*?scale\(var\(--layout-scale,\s*1\)\)\s*!important;/);
  assert.match(styleCss, /\.layout-edit-overlay\s*\{[\s\S]*?pointer-events:\s*none;/);
  assert.match(styleCss, /#app-container\s*\{[\s\S]*?overflow:\s*hidden;/);
  assert.equal((styleCss.match(/backdrop-filter\s*:/gi) || []).length, 0);

  assert.match(layoutJs, /e\.key === 'Escape' && this\.isActive/);
  assert.match(layoutJs, /new ResizeObserver/);
  assert.match(gameHtml, /window\.syncControlPanelLiveWidth/);
  assert.match(gameHtml, /window\.syncControlPanelLayoutState/);
});
