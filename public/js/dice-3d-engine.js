/**
 * WebDND — Zero-Dependency 3D Polyhedral Dice Engine & Shared Pool Logic (UMD)
 * Works in Browser (window.__webdnd_dice3d / window.WebDndDice3D) and Node.js (module.exports).
 * Zero external 3D libraries, zero SQL/DB dependencies; preferences stored in localStorage.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    var api = factory(root);
    root.WebDndDice3D = api;
    root.__webdnd_dice3d = api;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DICE_PREFS_STORAGE_KEY = 'webdnd_dice_prefs_v1';
  var VALID_DICE_SIDES = Object.freeze([4, 6, 8, 10, 12, 20, 100]);
  var MAX_TOTAL_DICE = 20;
  var DEFAULT_ROLL_ANIM_MS = 950;
  var DEFAULT_AUTO_HIDE_MS = 3800;
  var FADE_OUT_MS = 280;
  var HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

  var DEFAULT_CUSTOM_FACE_COLOR = '#2A3548';
  var DEFAULT_CUSTOM_NUMBER_COLOR = '#E6C278';

  var DICE_THEMES = Object.freeze({
    obsidian_gold: Object.freeze({
      id: 'obsidian_gold',
      label: 'Obsidian Gold',
      faceColor: '#1B2230',
      edgeColor: '#D4A853',
      numberColor: '#E6C278',
      swatch: '#1B2230',
      swatchAccent: '#D4A853'
    }),
    classic_vivid: Object.freeze({
      id: 'classic_vivid',
      label: 'Classic Vivid',
      perDieFace: Object.freeze({
        4: '#2EB872',
        6: '#16A6C9',
        8: '#7C5CFA',
        10: '#E05297',
        12: '#D94854',
        20: '#E8833A',
        100: '#E05297'
      }),
      faceColor: '#E8833A',
      edgeColor: '#F8FAFC',
      numberColor: '#F8FAFC',
      swatch: 'linear-gradient(135deg,#2EB872 0%,#16A6C9 33%,#7C5CFA 66%,#E8833A 100%)',
      swatchAccent: '#F8FAFC'
    }),
    blood_ruby: Object.freeze({
      id: 'blood_ruby',
      label: 'Blood Ruby',
      faceColor: '#7A1C2A',
      edgeColor: '#E6C278',
      numberColor: '#F5D88E',
      swatch: '#7A1C2A',
      swatchAccent: '#F5D88E'
    }),
    arcane_violet: Object.freeze({
      id: 'arcane_violet',
      label: 'Arcane Violet',
      faceColor: '#45247A',
      edgeColor: '#7DD3FC',
      numberColor: '#BAE6FD',
      swatch: '#45247A',
      swatchAccent: '#BAE6FD'
    }),
    emerald_fate: Object.freeze({
      id: 'emerald_fate',
      label: 'Emerald Fate',
      faceColor: '#145943',
      edgeColor: '#E8DFC5',
      numberColor: '#F5EEDB',
      swatch: '#145943',
      swatchAccent: '#F5EEDB'
    }),
    frost_steel: Object.freeze({
      id: 'frost_steel',
      label: 'Frost Steel',
      faceColor: '#6B8BA4',
      edgeColor: '#E2E8F0',
      numberColor: '#0F172A',
      swatch: '#6B8BA4',
      swatchAccent: '#0F172A'
    }),
    custom: Object.freeze({
      id: 'custom',
      label: 'Custom',
      faceColor: DEFAULT_CUSTOM_FACE_COLOR,
      edgeColor: '#D4A853',
      numberColor: DEFAULT_CUSTOM_NUMBER_COLOR,
      swatch: DEFAULT_CUSTOM_FACE_COLOR,
      swatchAccent: DEFAULT_CUSTOM_NUMBER_COLOR
    })
  });

  var ALLOWED_THEME_IDS = Object.freeze(Object.keys(DICE_THEMES));

  // ============================================================
  // Theme & Preference Helpers
  // ============================================================

  function isValidHexColor(val) {
    return typeof val === 'string' && HEX_COLOR_RE.test(val.trim());
  }

  /**
   * Strict allowlist + #RRGGBB sanitization for dice themes (safe on server & client).
   * Any invalid id or malformed custom hex falls back cleanly to obsidian_gold.
   */
  function sanitizeDiceTheme(rawTheme) {
    var fallback = { id: 'obsidian_gold' };
    if (typeof rawTheme === 'string') {
      var sid = rawTheme.trim().toLowerCase();
      if (sid !== 'custom' && Object.prototype.hasOwnProperty.call(DICE_THEMES, sid)) {
        return { id: sid };
      }
      return fallback;
    }
    if (!rawTheme || typeof rawTheme !== 'object') {
      return fallback;
    }
    var id = typeof rawTheme.id === 'string' ? rawTheme.id.trim().toLowerCase() : '';
    if (!id || !Object.prototype.hasOwnProperty.call(DICE_THEMES, id)) {
      return fallback;
    }
    if (id === 'custom') {
      var fc = typeof rawTheme.faceColor === 'string' ? rawTheme.faceColor.trim() : '';
      var nc = typeof rawTheme.numberColor === 'string' ? rawTheme.numberColor.trim() : '';
      if (!HEX_COLOR_RE.test(fc) || !HEX_COLOR_RE.test(nc)) {
        return fallback;
      }
      return {
        id: 'custom',
        faceColor: fc.toUpperCase(),
        numberColor: nc.toUpperCase()
      };
    }
    return { id: id };
  }

  function resolveDieThemeColors(rawTheme, sides) {
    var safe = sanitizeDiceTheme(rawTheme);
    if (safe.id === 'custom') {
      return {
        id: 'custom',
        faceColor: safe.faceColor,
        edgeColor: adjustHexLuminance(safe.faceColor, 0.28),
        numberColor: safe.numberColor
      };
    }
    var def = DICE_THEMES[safe.id] || DICE_THEMES.obsidian_gold;
    var faceColor = (def.perDieFace && def.perDieFace[sides]) || def.faceColor;
    return {
      id: def.id,
      faceColor: faceColor,
      edgeColor: def.edgeColor || adjustHexLuminance(faceColor, 0.28),
      numberColor: def.numberColor
    };
  }

  function normalizeDicePreferences(raw) {
    var src = (raw && typeof raw === 'object') ? raw : {};
    var customFace = isValidHexColor(src.customFaceColor)
      ? src.customFaceColor.trim().toUpperCase()
      : DEFAULT_CUSTOM_FACE_COLOR;
    var customNum = isValidHexColor(src.customNumberColor)
      ? src.customNumberColor.trim().toUpperCase()
      : DEFAULT_CUSTOM_NUMBER_COLOR;

    var rawTheme = src.theme;
    if (rawTheme && typeof rawTheme === 'object' && String(rawTheme.id || '').trim().toLowerCase() === 'custom') {
      if (isValidHexColor(rawTheme.faceColor)) customFace = rawTheme.faceColor.trim().toUpperCase();
      if (isValidHexColor(rawTheme.numberColor)) customNum = rawTheme.numberColor.trim().toUpperCase();
    }

    var theme = sanitizeDiceTheme(rawTheme);
    return {
      theme: theme,
      customFaceColor: customFace,
      customNumberColor: customNum,
      animationsEnabled: src.animationsEnabled !== false
    };
  }

  function loadDicePreferences() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        var raw = window.localStorage.getItem(DICE_PREFS_STORAGE_KEY);
        if (raw) return normalizeDicePreferences(JSON.parse(raw));
      }
    } catch (_) {}
    return normalizeDicePreferences({});
  }

  function saveDicePreferences(prefs) {
    var norm = normalizeDicePreferences(prefs);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(DICE_PREFS_STORAGE_KEY, JSON.stringify(norm));
      }
    } catch (_) {}
    return norm;
  }

  function hexToRgb(hex) {
    var h = isValidHexColor(hex) ? hex.trim().slice(1) : '1B2230';
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16)
    };
  }

  function rgbToHex(r, g, b) {
    var clamp = function (v) { return Math.max(0, Math.min(255, Math.round(v))); };
    var toHex = function (v) {
      var s = clamp(v).toString(16).toUpperCase();
      return s.length === 1 ? '0' + s : s;
    };
    return '#' + toHex(r) + toHex(g) + toHex(b);
  }

  function adjustHexLuminance(hex, delta) {
    var rgb = hexToRgb(hex);
    if (delta >= 0) {
      return rgbToHex(
        rgb.r + (255 - rgb.r) * delta,
        rgb.g + (255 - rgb.g) * delta,
        rgb.b + (255 - rgb.b) * delta
      );
    }
    var factor = 1 + delta;
    return rgbToHex(rgb.r * factor, rgb.g * factor, rgb.b * factor);
  }

  function shadeColor(hex, intensity) {
    var rgb = hexToRgb(hex);
    var t = Math.max(0.28, Math.min(1.26, intensity));
    if (t <= 1) {
      return rgbToHex(rgb.r * t, rgb.g * t, rgb.b * t);
    }
    var lift = (t - 1) * 0.65;
    return rgbToHex(
      rgb.r + (255 - rgb.r) * lift,
      rgb.g + (255 - rgb.g) * lift,
      rgb.b + (255 - rgb.b) * lift
    );
  }

  // ============================================================
  // 3D Vector & Matrix Math (Right-Handed: +X Right, +Y Up, +Z Out)
  // ============================================================

  function vAdd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vScale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function vDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vCross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }
  function vLen(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  function vNorm(a) {
    var l = vLen(a);
    return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1];
  }
  function vDist(a, b) { return vLen(vSub(a, b)); }

  function mMulVec(m, v) {
    return [
      m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
      m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
      m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]
    ];
  }

  function mMul(a, b) {
    var out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 3; c++) {
        out[r][c] = a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c];
      }
    }
    return out;
  }

  function mFromEulerXYZ(rx, ry, rz) {
    var cx = Math.cos(rx), sx = Math.sin(rx);
    var cy = Math.cos(ry), sy = Math.sin(ry);
    var cz = Math.cos(rz), sz = Math.sin(rz);
    var mx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]];
    var my = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
    var mz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
    return mMul(mz, mMul(my, mx));
  }

  var LIGHT_DIR = vNorm([-0.35, 0.55, 0.76]);

  // ============================================================
  // 6 Real 3D Polyhedral Geometries (d4, d6, d8, d10, d12, d20)
  // ============================================================

  function computeCentroid(verts, indices) {
    var sx = 0, sy = 0, sz = 0;
    for (var i = 0; i < indices.length; i++) {
      var v = verts[indices[i]];
      sx += v[0]; sy += v[1]; sz += v[2];
    }
    var n = indices.length || 1;
    return [sx / n, sy / n, sz / n];
  }

  function orientFaceOutward(verts, indices) {
    var copy = indices.slice();
    var c = computeCentroid(verts, copy);
    var e1 = vSub(verts[copy[1]], verts[copy[0]]);
    var e2 = vSub(verts[copy[2]], verts[copy[0]]);
    var n = vCross(e1, e2);
    if (vDot(n, c) < 0) {
      copy.reverse();
    }
    return copy;
  }

  function computeFaceBasis(verts, indices, normal, center, mode) {
    var rawUp;
    if (mode === 'world_y') {
      rawUp = [0, 1, 0];
      if (Math.abs(vDot(rawUp, normal)) > 0.92) {
        rawUp = normal[1] > 0 ? [0, 0, -1] : [0, 0, 1];
      }
    } else if (mode === 'polar') {
      var pole = center[1] >= 0 ? [0, 1, 0] : [0, -1, 0];
      rawUp = vSub(pole, center);
    } else {
      // Point upright toward vertex 0 projected onto the face plane
      rawUp = vSub(verts[indices[0]], center);
    }
    // Project rawUp onto the face plane perpendicular to normal
    var proj = vSub(rawUp, vScale(normal, vDot(rawUp, normal)));
    if (vLen(proj) < 1e-6) {
      var fallback = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
      proj = vSub(fallback, vScale(normal, vDot(fallback, normal)));
    }
    var up = vNorm(proj);
    var right = vNorm(vCross(up, normal));
    // Re-orthogonalize up to guarantee exact right-handed basis (right x up = normal)
    up = vNorm(vCross(normal, right));
    return { right: right, up: up, normal: normal };
  }

  function finalizeGeometry(sides, rawVerts, faceSpecs, basisMode) {
    // Normalize vertices onto unit sphere
    var maxR = 0;
    for (var i = 0; i < rawVerts.length; i++) {
      var r = vLen(rawVerts[i]);
      if (r > maxR) maxR = r;
    }
    var verts = rawVerts.map(function (v) { return maxR > 0 ? vScale(v, 1 / maxR) : [0, 0, 0]; });

    var faces = faceSpecs.map(function (spec, idx) {
      var idxs = orientFaceOutward(verts, spec.indices);
      var center = computeCentroid(verts, idxs);
      var e1 = vSub(verts[idxs[1]], verts[idxs[0]]);
      var e2 = vSub(verts[idxs[2]], verts[idxs[0]]);
      var normal = vNorm(vCross(e1, e2));
      if (vDot(normal, center) < 0) normal = vScale(normal, -1);
      var basis = computeFaceBasis(verts, idxs, normal, center, spec.basisMode || basisMode);

      // Measure approximate inscribed radius in face plane for font sizing
      var minEdgeDist = Infinity;
      for (var k = 0; k < idxs.length; k++) {
        var a = verts[idxs[k]];
        var b = verts[idxs[(k + 1) % idxs.length]];
        var ab = vSub(b, a);
        var abLen = vLen(ab);
        if (abLen > 1e-8) {
          var ac = vSub(center, a);
          var dist = vLen(vCross(ab, ac)) / abLen;
          if (dist < minEdgeDist) minEdgeDist = dist;
        }
      }

      return {
        index: idx,
        value: spec.value,
        indices: idxs,
        center: center,
        normal: basis.normal,
        right: basis.right,
        up: basis.up,
        inRadius: Number.isFinite(minEdgeDist) ? minEdgeDist : 0.3
      };
    });

    var valueToFace = {};
    for (var f = 0; f < faces.length; f++) {
      valueToFace[faces[f].value] = faces[f];
    }

    return {
      sides: sides,
      vertices: verts,
      faces: faces,
      valueToFace: valueToFace
    };
  }

  function pairOppositeValues(normals, maxValue) {
    var values = new Array(normals.length).fill(0);
    var used = new Array(normals.length).fill(false);
    var nextVal = 1;
    for (var i = 0; i < normals.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      var opp = -1;
      var minDot = Infinity;
      for (var j = i + 1; j < normals.length; j++) {
        if (used[j]) continue;
        var d = vDot(normals[i], normals[j]);
        if (d < minDot) {
          minDot = d;
          opp = j;
        }
      }
      if (opp !== -1 && minDot < -0.95) {
        used[opp] = true;
        values[i] = nextVal;
        values[opp] = (maxValue + 1) - nextVal;
        nextVal++;
      } else {
        values[i] = nextVal++;
      }
    }
    return values;
  }

  function buildD4Geometry() {
    var verts = [
      [1, 1, 1],
      [1, -1, -1],
      [-1, 1, -1],
      [-1, -1, 1]
    ];
    var faceSpecs = [
      { indices: [0, 1, 2], value: 1 },
      { indices: [0, 3, 1], value: 2 },
      { indices: [0, 2, 3], value: 3 },
      { indices: [1, 3, 2], value: 4 }
    ];
    return finalizeGeometry(4, verts, faceSpecs, 'vertex0');
  }

  function buildD6Geometry() {
    var verts = [
      [-1, -1,  1], [ 1, -1,  1], [ 1,  1,  1], [-1,  1,  1], // 0..3 front (+Z)
      [-1, -1, -1], [ 1, -1, -1], [ 1,  1, -1], [-1,  1, -1]  // 4..7 back  (-Z)
    ];
    var faceSpecs = [
      { indices: [0, 1, 2, 3], value: 1 }, // +Z
      { indices: [5, 4, 7, 6], value: 6 }, // -Z
      { indices: [1, 5, 6, 2], value: 3 }, // +X
      { indices: [4, 0, 3, 7], value: 4 }, // -X
      { indices: [3, 2, 6, 7], value: 2 }, // +Y
      { indices: [4, 5, 1, 0], value: 5 }  // -Y
    ];
    return finalizeGeometry(6, verts, faceSpecs, 'world_y');
  }

  function buildD8Geometry() {
    var verts = [
      [ 0,  1,  0], // 0 top pole
      [ 0, -1,  0], // 1 bottom pole
      [ 1,  0,  0], // 2 +X
      [ 0,  0,  1], // 3 +Z
      [-1,  0,  0], // 4 -X
      [ 0,  0, -1]  // 5 -Z
    ];
    var rawFaces = [
      [0, 3, 2], [0, 2, 5], [0, 5, 4], [0, 4, 3],
      [1, 2, 3], [1, 5, 2], [1, 4, 5], [1, 3, 4]
    ];
    var normals = rawFaces.map(function (f) {
      return vNorm(computeCentroid(verts, f));
    });
    var values = pairOppositeValues(normals, 8);
    var specs = rawFaces.map(function (f, i) {
      return { indices: f, value: values[i] };
    });
    return finalizeGeometry(8, verts, specs, 'polar');
  }

  function buildD10Geometry() {
    // Exact planar Pentagonal Trapezohedron (10 kite/deltoid faces)
    var cos36 = Math.cos(Math.PI / 5);
    var z0 = (1 - cos36) / (1 + cos36);
    var verts = [
      [0,  1, 0], // 0 top pole
      [0, -1, 0]  // 1 bottom pole
    ];
    var k;
    for (k = 0; k < 5; k++) {
      var aU = (2 * Math.PI * k) / 5;
      verts.push([Math.cos(aU), z0, Math.sin(aU)]); // 2..6 upper ring
    }
    for (k = 0; k < 5; k++) {
      var aL = (2 * Math.PI * k) / 5 + Math.PI / 5;
      verts.push([Math.cos(aL), -z0, Math.sin(aL)]); // 7..11 lower ring
    }
    var rawFaces = [];
    for (k = 0; k < 5; k++) {
      var u0 = 2 + k;
      var u1 = 2 + ((k + 1) % 5);
      var l0 = 7 + k;
      var lPrev = 7 + ((k + 4) % 5);
      // Upper kite: top pole -> upper[k] -> lower[k] -> upper[k+1]
      rawFaces.push([0, u0, l0, u1]);
      // Lower kite: bottom pole -> lower[k] -> upper[k] -> lower[k-1]
      rawFaces.push([1, l0, u0, lPrev]);
    }
    var normals = rawFaces.map(function (f) {
      var c = computeCentroid(verts, f);
      return vNorm(c);
    });
    // Classic d10 opposite-side pairing sums to 11 (1..10)
    var values = pairOppositeValues(normals, 10);
    var specs = rawFaces.map(function (f, i) {
      return { indices: f, value: values[i] };
    });
    return finalizeGeometry(10, verts, specs, 'polar');
  }

  function buildIcosahedronVertices() {
    var phi = (1 + Math.sqrt(5)) / 2;
    return [
      [0,  1,  phi], [0, -1,  phi], [0,  1, -phi], [0, -1, -phi],
      [ 1,  phi, 0], [-1,  phi, 0], [ 1, -phi, 0], [-1, -phi, 0],
      [ phi, 0,  1], [-phi, 0,  1], [ phi, 0, -1], [-phi, 0, -1]
    ];
  }

  function buildD12Geometry() {
    var phi = (1 + Math.sqrt(5)) / 2;
    var inv = 1 / phi;
    var verts = [];
    var s1, s2, s3;
    for (s1 = -1; s1 <= 1; s1 += 2) {
      for (s2 = -1; s2 <= 1; s2 += 2) {
        for (s3 = -1; s3 <= 1; s3 += 2) {
          verts.push([s1, s2, s3]);
        }
      }
    }
    for (s1 = -1; s1 <= 1; s1 += 2) {
      for (s2 = -1; s2 <= 1; s2 += 2) {
        verts.push([0, s1 * phi, s2 * inv]);
        verts.push([s1 * inv, 0, s2 * phi]);
        verts.push([s1 * phi, s2 * inv, 0]);
      }
    }

    var icoNormals = buildIcosahedronVertices().map(vNorm);
    var rawFaces = icoNormals.map(function (n) {
      // Pick the 5 vertices with largest dot product along n
      var scored = verts.map(function (v, idx) {
        return { idx: idx, dot: vDot(v, n) };
      });
      scored.sort(function (a, b) { return b.dot - a.dot; });
      var ring = scored.slice(0, 5).map(function (s) { return s.idx; });
      var c = computeCentroid(verts, ring);
      var refUp = vSub(verts[ring[0]], c);
      refUp = vNorm(vSub(refUp, vScale(n, vDot(refUp, n))));
      var refRight = vNorm(vCross(refUp, n));
      ring.sort(function (ia, ib) {
        var va = vSub(verts[ia], c);
        var vb = vSub(verts[ib], c);
        var angA = Math.atan2(vDot(va, refUp), vDot(va, refRight));
        var angB = Math.atan2(vDot(vb, refUp), vDot(vb, refRight));
        return angA - angB;
      });
      return ring;
    });

    var values = pairOppositeValues(icoNormals, 12);
    var specs = rawFaces.map(function (f, i) {
      return { indices: f, value: values[i] };
    });
    return finalizeGeometry(12, verts, specs, 'vertex0');
  }

  function buildD20Geometry() {
    var verts = buildIcosahedronVertices();
    var minDist = Infinity;
    var i, j, k;
    for (i = 0; i < verts.length; i++) {
      for (j = i + 1; j < verts.length; j++) {
        var d = vDist(verts[i], verts[j]);
        if (d > 1e-6 && d < minDist) minDist = d;
      }
    }
    var eps = minDist * 0.05;
    var rawFaces = [];
    for (i = 0; i < verts.length; i++) {
      for (j = i + 1; j < verts.length; j++) {
        if (Math.abs(vDist(verts[i], verts[j]) - minDist) > eps) continue;
        for (k = j + 1; k < verts.length; k++) {
          if (Math.abs(vDist(verts[i], verts[k]) - minDist) <= eps &&
              Math.abs(vDist(verts[j], verts[k]) - minDist) <= eps) {
            rawFaces.push([i, j, k]);
          }
        }
      }
    }
    var normals = rawFaces.map(function (f) {
      return vNorm(computeCentroid(verts, f));
    });
    var values = pairOppositeValues(normals, 20);
    var specs = rawFaces.map(function (f, idx) {
      return { indices: f, value: values[idx] };
    });
    return finalizeGeometry(20, verts, specs, 'vertex0');
  }

  var geometryCache = {};

  function createDieGeometry(sides) {
    var s = Number(sides);
    var geomKey = (s === 100) ? 10 : s;
    if (geometryCache[geomKey]) return geometryCache[geomKey];
    var geom;
    switch (geomKey) {
      case 4: geom = buildD4Geometry(); break;
      case 6: geom = buildD6Geometry(); break;
      case 8: geom = buildD8Geometry(); break;
      case 10: geom = buildD10Geometry(); break;
      case 12: geom = buildD12Geometry(); break;
      case 20: geom = buildD20Geometry(); break;
      default: geom = buildD20Geometry(); break;
    }
    geometryCache[geomKey] = geom;
    return geom;
  }

  function resolveFaceForTargetValue(geom, targetValue) {
    var v = Number(targetValue);
    if (geom.valueToFace[v]) return geom.valueToFace[v];
    var idx = ((Math.max(1, Math.floor(v) || 1) - 1) % geom.faces.length);
    return geom.faces[idx];
  }

  /**
   * Computes exact 3x3 rotation matrix that aligns a face's:
   *  - right  -> (1, 0, 0)
   *  - up     -> (0, 1, 0)  (strictly upright on screen)
   *  - normal -> (0, 0, 1)  (directly facing camera)
   */
  function computeTargetRotationMatrix(face) {
    return [
      [face.right[0], face.right[1], face.right[2]],
      [face.up[0], face.up[1], face.up[2]],
      [face.normal[0], face.normal[1], face.normal[2]]
    ];
  }

  function getDieRotationAtProgress(geom, targetValue, progress, spinProfile) {
    var p = Math.max(0, Math.min(1, Number.isFinite(Number(progress)) ? Number(progress) : 1));
    var face = resolveFaceForTargetValue(geom, targetValue);
    var targetRot = computeTargetRotationMatrix(face);
    if (p >= 1) return targetRot;

    var ease = 1 - Math.pow(1 - p, 3);
    var remain = 1 - ease;
    var sp = spinProfile || { rx: Math.PI * 4.5, ry: Math.PI * 3.5, rz: Math.PI * 2.0 };
    var spinRot = mFromEulerXYZ(sp.rx * remain, sp.ry * remain, sp.rz * remain);
    return mMul(spinRot, targetRot);
  }

  function getBounceOffset(progress) {
    var p = Math.max(0, Math.min(1, Number.isFinite(Number(progress)) ? Number(progress) : 1));
    if (p >= 1) return 0;
    return Math.abs(Math.sin(p * Math.PI * 2.5)) * (1 - p) * 0.34;
  }

  function shouldUnderlineDigit(value) {
    var n = Number(value);
    return n === 6 || n === 9;
  }

  /**
   * Pure math 3D -> 2D projection (100% headless Node safe).
   */
  function projectDieGeometry(geom, rotMatrix, options) {
    var opts = (options && typeof options === 'object') ? options : {};
    var cx = Number.isFinite(opts.cx) ? opts.cx : 0;
    var cy = Number.isFinite(opts.cy) ? opts.cy : 0;
    var scale = Number.isFinite(opts.scale) ? opts.scale : 40;
    var camDist = Number.isFinite(opts.camDist) ? opts.camDist : 4.2;
    var bounceY = Number.isFinite(opts.bounceY) ? opts.bounceY : 0;
    var labelOverrides = opts.labelOverrides || null;

    var rotVerts = geom.vertices.map(function (v) {
      return mMulVec(rotMatrix, v);
    });

    var projVerts = rotVerts.map(function (rv) {
      var persp = camDist / Math.max(0.5, camDist - rv[2]);
      return {
        x: cx + rv[0] * scale * persp,
        y: cy - (rv[1] + bounceY) * scale * persp,
        z: rv[2],
        persp: persp
      };
    });

    var faces = [];
    for (var i = 0; i < geom.faces.length; i++) {
      var f = geom.faces[i];
      var rn = mMulVec(rotMatrix, f.normal);
      var ru = mMulVec(rotMatrix, f.up);
      var rr = mMulVec(rotMatrix, f.right);
      var rc = mMulVec(rotMatrix, f.center);

      var cPersp = camDist / Math.max(0.5, camDist - rc[2]);
      var screenCenter = {
        x: cx + rc[0] * scale * cPersp,
        y: cy - (rc[1] + bounceY) * scale * cPersp,
        z: rc[2]
      };

      var diff = Math.max(0, vDot(rn, LIGHT_DIR));
      var lightIntensity = 0.42 + 0.68 * diff;
      var displayValue = (labelOverrides && labelOverrides[f.value] !== undefined)
        ? labelOverrides[f.value]
        : f.value;

      var points = f.indices.map(function (vi) {
        return { x: projVerts[vi].x, y: projVerts[vi].y, z: projVerts[vi].z };
      });

      faces.push({
        index: f.index,
        value: f.value,
        displayValue: displayValue,
        rotatedNormal: rn,
        rotatedUp: ru,
        rotatedRight: rr,
        rotatedCenter: rc,
        screenCenter: screenCenter,
        screenScale: scale * cPersp,
        inRadius: f.inRadius,
        depth: rc[2],
        visible: rn[2] > -0.02,
        lightIntensity: lightIntensity,
        points: points,
        underline: shouldUnderlineDigit(displayValue)
      });
    }

    faces.sort(function (a, b) { return a.depth - b.depth; });
    return { vertices: projVerts, faces: faces };
  }

  // ============================================================
  // Canvas 2D Flat-Shaded Renderer
  // ============================================================

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function renderDieToCanvas(ctx, dieState, rect, progress) {
    if (!ctx || !dieState || !rect) return;
    var p = Math.max(0, Math.min(1, Number.isFinite(Number(progress)) ? Number(progress) : 1));
    var settled = p >= 0.999;
    var sides = Number(dieState.sides) || 20;
    var value = Number(dieState.value) || 1;
    var geom = createDieGeometry(sides);
    var targetFace = resolveFaceForTargetValue(geom, value);

    var labelOverrides = null;
    if (sides === 100) {
      labelOverrides = {};
      labelOverrides[targetFace.value] = value;
    }

    var cx = rect.x + rect.w / 2;
    var cy = rect.y + rect.h / 2 - 4;
    var baseRadius = Math.min(rect.w, rect.h) * (dieState.compact ? 0.34 : 0.36);
    var bounceY = getBounceOffset(p);
    var rotMatrix = getDieRotationAtProgress(geom, sides === 100 ? targetFace.value : value, p, dieState.spinProfile);
    var proj = projectDieGeometry(geom, rotMatrix, {
      cx: cx,
      cy: cy,
      scale: baseRadius,
      bounceY: bounceY,
      labelOverrides: labelOverrides
    });

    var themeColors = resolveDieThemeColors(dieState.theme, sides);
    var isCrit20 = settled && sides === 20 && value === 20 && !dieState.dropped;
    var isCrit1 = settled && sides === 20 && value === 1 && !dieState.dropped;

    ctx.save();
    if (dieState.dropped) {
      ctx.globalAlpha = 0.48;
    }

    // Contact shadow on table surface
    var shadowScale = 1 - bounceY * 0.55;
    ctx.beginPath();
    ctx.ellipse(cx, cy + baseRadius * 0.98, baseRadius * 0.78 * shadowScale, baseRadius * 0.22 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fillStyle = isCrit20
      ? 'rgba(212, 168, 83, 0.42)'
      : (isCrit1 ? 'rgba(224, 90, 102, 0.42)' : 'rgba(5, 8, 14, 0.55)');
    ctx.fill();

    // Nat 20 / Nat 1 halo glow
    if (isCrit20 || isCrit1) {
      var glowGrad = ctx.createRadialGradient(cx, cy, baseRadius * 0.35, cx, cy, baseRadius * 1.48);
      if (isCrit20) {
        glowGrad.addColorStop(0, 'rgba(230, 194, 120, 0.42)');
        glowGrad.addColorStop(0.6, 'rgba(212, 168, 83, 0.16)');
        glowGrad.addColorStop(1, 'rgba(212, 168, 83, 0)');
      } else {
        glowGrad.addColorStop(0, 'rgba(224, 90, 102, 0.42)');
        glowGrad.addColorStop(0.6, 'rgba(224, 90, 102, 0.16)');
        glowGrad.addColorStop(1, 'rgba(224, 90, 102, 0)');
      }
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 1.48, 0, Math.PI * 2);
      ctx.fill();
    }

    var strokeColor = isCrit20 ? '#F5D88E' : (isCrit1 ? '#F6A4AC' : themeColors.edgeColor);

    // Draw visible faces back-to-front (Painter's algorithm)
    for (var i = 0; i < proj.faces.length; i++) {
      var f = proj.faces[i];
      if (!f.visible) continue;

      ctx.beginPath();
      for (var k = 0; k < f.points.length; k++) {
        if (k === 0) ctx.moveTo(f.points[k].x, f.points[k].y);
        else ctx.lineTo(f.points[k].x, f.points[k].y);
      }
      ctx.closePath();

      var shaded = shadeColor(themeColors.faceColor, f.lightIntensity);
      ctx.fillStyle = shaded;
      ctx.fill();

      ctx.lineWidth = (f.value === targetFace.value && settled) ? 1.85 : 1.05;
      ctx.strokeStyle = strokeColor;
      ctx.lineJoin = 'round';
      ctx.globalAlpha = dieState.dropped ? 0.42 : (f.value === targetFace.value && settled ? 0.96 : 0.62);
      ctx.stroke();
      ctx.globalAlpha = dieState.dropped ? 0.48 : 1;

      // Render upright flat-mapped numeral onto face plane
      if (f.rotatedNormal[2] > 0.18) {
        var fontSize = Math.max(9, Math.min(26, f.inRadius * f.screenScale * (String(f.displayValue).length >= 3 ? 0.72 : (String(f.displayValue).length === 2 ? 0.88 : 1.08))));
        var faceAlpha = Math.max(0, Math.min(1, (f.rotatedNormal[2] - 0.15) / 0.45));
        ctx.save();
        ctx.globalAlpha = (dieState.dropped ? 0.48 : 1) * faceAlpha;

        // Affine transform: local X -> rotatedRight, local Y (down) -> -rotatedUp
        var ax = f.rotatedRight[0];
        var ay = -f.rotatedRight[1];
        var bx = -f.rotatedUp[0];
        var by = f.rotatedUp[1];
        ctx.transform(ax, ay, bx, by, f.screenCenter.x, f.screenCenter.y);

        ctx.font = '800 ' + fontSize.toFixed(1) + 'px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        var numText = String(f.displayValue);
        ctx.fillStyle = isCrit20 && f.value === targetFace.value
          ? '#FBE6A6'
          : (isCrit1 && f.value === targetFace.value ? '#FFD2D6' : themeColors.numberColor);
        ctx.fillText(numText, 0, f.underline ? -fontSize * 0.05 : 0.5);

        // Clear underline bar beneath 6 and 9 so orientation is unambiguous
        if (f.underline) {
          var uw = fontSize * 0.52;
          var uy = fontSize * 0.40;
          ctx.fillRect(-uw / 2, uy, uw, Math.max(1.4, fontSize * 0.11));
        }

        ctx.restore();
      }
    }

    // Diagonal strike slash for dropped Adv/Dis die
    if (dieState.dropped && settled) {
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 90, 102, 0.88)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - baseRadius * 0.65, cy + baseRadius * 0.55);
      ctx.lineTo(cx + baseRadius * 0.65, cy - baseRadius * 0.55);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // Small die type label & NAT 20 / NAT 1 / DROP pill beneath die
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var labelY = rect.y + rect.h - 10;
    if (isCrit20 || isCrit1 || (dieState.dropped && settled)) {
      var pillText = isCrit20 ? 'NAT 20' : (isCrit1 ? 'NAT 1' : 'DROP');
      var pillW = isCrit20 || isCrit1 ? 50 : 38;
      var pillH = 15;
      drawRoundedRectPath(ctx, cx - pillW / 2, labelY - pillH / 2, pillW, pillH, 4);
      ctx.fillStyle = isCrit20 ? 'rgba(212, 168, 83, 0.25)' : (isCrit1 ? 'rgba(224, 90, 102, 0.25)' : 'rgba(104, 115, 138, 0.28)');
      ctx.fill();
      ctx.strokeStyle = isCrit20 ? '#E6C278' : (isCrit1 ? '#E05A66' : 'rgba(154, 164, 184, 0.45)');
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = isCrit20 ? '#FBE6A6' : (isCrit1 ? '#F6A4AC' : '#9AA4B8');
      ctx.font = '800 9px Inter, system-ui, sans-serif';
      ctx.fillText(pillText, cx, labelY + 0.5);
    } else {
      ctx.fillStyle = 'rgba(154, 164, 184, 0.85)';
      ctx.font = '700 10px Inter, system-ui, sans-serif';
      ctx.fillText('d' + sides, cx, labelY);
    }
    ctx.restore();
  }

  // ============================================================
  // Shared Server/Client Pool Normalization, Rolling & Log Format
  // ============================================================

  function getNodeCrypto() {
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      try {
        return require('crypto');
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  var nodeCrypto = getNodeCrypto();

  function defaultSecureDieRoll(sides) {
    var s = Math.max(2, Math.floor(Number(sides) || 20));
    if (nodeCrypto && typeof nodeCrypto.randomInt === 'function') {
      return nodeCrypto.randomInt(1, s + 1);
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      var arr = new Uint32Array(1);
      var maxValid = Math.floor(0x100000000 / s) * s;
      var val;
      do {
        crypto.getRandomValues(arr);
        val = arr[0];
      } while (val >= maxValid);
      return (val % s) + 1;
    }
    return Math.floor(Math.random() * s) + 1;
  }

  function normalizeRollMode(mode) {
    var m = String(mode || 'normal').trim().toLowerCase();
    if (m === 'adv' || m === 'advantage') return 'adv';
    if (m === 'dis' || m === 'disadvantage') return 'dis';
    return 'normal';
  }

  function clampModifier(val) {
    if (val === null || val === undefined || val === '') return 0;
    var n = Number(val);
    if (!Number.isFinite(n)) return 0;
    return Math.max(-20, Math.min(20, Math.trunc(n)));
  }

  /**
   * Normalizes legacy { diceType } and modern { dice: [{ sides, count }], modifier, mode, secret, theme, label }
   * Enforces valid sides and MAX_TOTAL_DICE (20) INCLUDING extra Adv/Dis d20 dice.
   */
  function normalizeDicePoolRequest(raw) {
    if (!raw || typeof raw !== 'object') {
      return { valid: false, error: 'Invalid dice roll request.' };
    }

    var mode = normalizeRollMode(raw.mode);
    var modifier = clampModifier(raw.modifier);
    var theme = sanitizeDiceTheme(raw.theme);
    var secret = Boolean(raw.secret);
    var label = (typeof raw.label === 'string' && raw.label.trim())
      ? raw.label.trim().slice(0, 48)
      : null;

    var rawEntries = [];
    if (Array.isArray(raw.dice) && raw.dice.length > 0) {
      rawEntries = raw.dice;
    } else if (raw.diceType !== undefined && raw.diceType !== null) {
      rawEntries = [{ sides: raw.diceType, count: 1 }];
    }

    var countsBySides = {};
    for (var i = 0; i < rawEntries.length; i++) {
      var item = rawEntries[i];
      if (!item || typeof item !== 'object') continue;
      var sides = Number(item.sides);
      if (!Number.isInteger(sides) || VALID_DICE_SIDES.indexOf(sides) === -1) continue;
      var cnt = item.count === undefined ? 1 : Number(item.count);
      if (!Number.isFinite(cnt) || cnt <= 0) continue;
      cnt = Math.floor(cnt);
      countsBySides[sides] = (countsBySides[sides] || 0) + cnt;
    }

    // Preserve requested order without duplicates
    var seen = {};
    var orderedSides = [];
    for (var j = 0; j < rawEntries.length; j++) {
      var entry = rawEntries[j];
      if (!entry || typeof entry !== 'object') continue;
      var sd = Number(entry.sides);
      if (!countsBySides[sd] || seen[sd]) continue;
      seen[sd] = true;
      orderedSides.push(sd);
    }

    if (orderedSides.length === 0) {
      return { valid: false, error: 'No valid dice specified.' };
    }

    // Cap total PHYSICAL dice (d20 with Adv/Dis consumes 2 physical slots per requested die)
    var remainingPhysical = MAX_TOTAL_DICE;
    var normalizedDice = [];
    var totalPhysicalDice = 0;
    var truncated = false;

    for (var k = 0; k < orderedSides.length; k++) {
      if (remainingPhysical <= 0) {
        truncated = true;
        break;
      }
      var dieSides = orderedSides[k];
      var requestedCount = countsBySides[dieSides];
      var slotsPerDie = (dieSides === 20 && (mode === 'adv' || mode === 'dis')) ? 2 : 1;
      var maxAllowed = Math.floor(remainingPhysical / slotsPerDie);
      if (maxAllowed <= 0) {
        truncated = true;
        continue;
      }
      var finalCount = Math.min(requestedCount, maxAllowed);
      if (finalCount < requestedCount) truncated = true;
      remainingPhysical -= finalCount * slotsPerDie;
      totalPhysicalDice += finalCount * slotsPerDie;
      normalizedDice.push({ sides: dieSides, count: finalCount });
    }

    if (normalizedDice.length === 0) {
      return { valid: false, error: 'No valid dice fit within the 20-die limit.' };
    }

    return {
      valid: true,
      dice: normalizedDice,
      modifier: modifier,
      mode: mode,
      secret: secret,
      theme: theme,
      label: label,
      totalPhysicalDice: totalPhysicalDice,
      truncated: truncated
    };
  }

  function formatDiceFormula(diceList, modifier, mode) {
    var m = normalizeRollMode(mode);
    var parts = [];
    for (var i = 0; i < diceList.length; i++) {
      var d = diceList[i];
      var suffix = '';
      if (d.sides === 20 && m === 'adv') suffix = ' (Adv)';
      else if (d.sides === 20 && m === 'dis') suffix = ' (Dis)';
      parts.push(d.count + 'd' + d.sides + suffix);
    }
    var base = parts.join(' + ');
    var mod = clampModifier(modifier);
    if (mod > 0) return base + ' + ' + mod;
    if (mod < 0) return base + ' - ' + Math.abs(mod);
    return base;
  }

  /**
   * Authoritative dice roller (used by server/socket-handlers.js and unit tests).
   * Enforces server identity, theme sanitization, Adv/Dis only on d20, and secret DM guard.
   */
  function executeServerDiceRoll(rawOrNormalized, identity, rngFn) {
    var req = (rawOrNormalized && rawOrNormalized.valid === true && Array.isArray(rawOrNormalized.dice))
      ? Object.assign({}, rawOrNormalized, {
        theme: sanitizeDiceTheme(rawOrNormalized.theme),
        mode: normalizeRollMode(rawOrNormalized.mode),
        modifier: clampModifier(rawOrNormalized.modifier)
      })
      : normalizeDicePoolRequest(rawOrNormalized);

    if (!req || !req.valid) return null;

    var idObj = (identity && typeof identity === 'object') ? identity : {};
    var isDm = Boolean(idObj.isDm);
    var rollerRole = isDm ? 'dm' : 'player';
    var rawName = (typeof idObj.rollerName === 'string' && idObj.rollerName.trim())
      ? idObj.rollerName.trim().slice(0, 40)
      : (isDm ? 'DM' : 'Player');
    var rollerName = isDm ? 'DM' : rawName;
    var secret = Boolean(isDm && req.secret);

    var rollOne = (typeof rngFn === 'function')
      ? function (s) {
        var r = Math.floor(Number(rngFn(s)));
        if (!Number.isFinite(r)) r = defaultSecureDieRoll(s);
        return Math.max(1, Math.min(s, r));
      }
      : defaultSecureDieRoll;

    var rolls = [];
    var groups = [];
    var subtotal = 0;
    var hasNat20 = false;
    var hasNat1 = false;
    var rollSeq = 0;

    for (var i = 0; i < req.dice.length; i++) {
      var spec = req.dice[i];
      var sides = spec.sides;
      var count = spec.count;
      var useAdvDis = (sides === 20 && (req.mode === 'adv' || req.mode === 'dis'));
      var groupRolls = [];

      for (var c = 0; c < count; c++) {
        if (useAdvDis) {
          var pairId = 'pair_' + i + '_' + c;
          var v1 = rollOne(sides);
          var v2 = rollOne(sides);
          var dropFirst = req.mode === 'adv' ? (v1 < v2) : (v1 > v2);
          var r1 = {
            id: 'r_' + (++rollSeq),
            sides: sides,
            value: v1,
            dropped: dropFirst,
            pairId: pairId,
            isNat20: v1 === 20,
            isNat1: v1 === 1
          };
          var r2 = {
            id: 'r_' + (++rollSeq),
            sides: sides,
            value: v2,
            dropped: !dropFirst,
            pairId: pairId,
            isNat20: v2 === 20,
            isNat1: v2 === 1
          };
          rolls.push(r1, r2);
          groupRolls.push(r1, r2);
          var kept = dropFirst ? r2 : r1;
          subtotal += kept.value;
          if (kept.isNat20) hasNat20 = true;
          if (kept.isNat1) hasNat1 = true;
        } else {
          var val = rollOne(sides);
          var entry = {
            id: 'r_' + (++rollSeq),
            sides: sides,
            value: val,
            dropped: false,
            pairId: null,
            isNat20: sides === 20 && val === 20,
            isNat1: sides === 20 && val === 1
          };
          rolls.push(entry);
          groupRolls.push(entry);
          subtotal += val;
          if (entry.isNat20) hasNat20 = true;
          if (entry.isNat1) hasNat1 = true;
        }
      }

      groups.push({
        sides: sides,
        count: count,
        mode: useAdvDis ? req.mode : 'normal',
        rolls: groupRolls
      });
    }

    var total = subtotal + req.modifier;
    var formula = formatDiceFormula(req.dice, req.modifier, req.mode);
    var rollId = 'dice_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    var timestamp = new Date().toISOString();

    // Backward-compatible diceType/result fields for single-die rolls
    var isSingleDie = req.dice.length === 1 && req.dice[0].count === 1;
    var legacyDiceType = isSingleDie ? req.dice[0].sides : (req.dice[0] ? req.dice[0].sides : 20);
    var legacyResult = isSingleDie ? total : total;

    return {
      rollId: rollId,
      timestamp: timestamp,
      rollerName: rollerName,
      rollerRole: rollerRole,
      secret: secret,
      label: req.label || null,
      theme: req.theme,
      mode: req.mode,
      modifier: req.modifier,
      dice: req.dice,
      formula: formula,
      rolls: rolls,
      groups: groups,
      subtotal: subtotal,
      total: total,
      hasNat20: hasNat20,
      hasNat1: hasNat1,
      truncated: Boolean(req.truncated),
      // Legacy compatibility fields
      diceType: legacyDiceType,
      result: legacyResult
    };
  }

  function escapeHtmlSafe(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatShortTime(ts) {
    var d = ts ? new Date(ts) : new Date();
    if (Number.isNaN(d.getTime())) return '';
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var ss = String(d.getSeconds()).padStart(2, '0');
    return hh + ':' + mm + ':' + ss;
  }

  /**
   * Formats a diceRolled payload into a clean, XSS-safe incremental Game Logs entry.
   */
  function formatDiceRollLogEntry(payload) {
    var p = (payload && typeof payload === 'object') ? payload : {};
    var isDm = p.rollerRole === 'dm';
    var isSecret = Boolean(p.secret);
    var rollerName = escapeHtmlSafe(p.rollerName || (isDm ? 'DM' : 'Player'));
    var roleIcon = isDm ? '👑' : '🎲';
    var roleClass = isDm ? 'is-dm' : 'is-player';
    var timeStr = formatShortTime(p.timestamp);

    var groups = Array.isArray(p.groups) ? p.groups : [];
    var breakdownParts = [];
    if (groups.length > 0) {
      for (var i = 0; i < groups.length; i++) {
        var g = groups[i];
        var rs = Array.isArray(g.rolls) ? g.rolls : [];
        var valsHtml = rs.map(function (r) {
          var v = Number(r.value);
          if (r.dropped) {
            return '<del class="dice-log-dropped">' + v + '</del>';
          }
          if (r.isNat20) return '<strong class="dice-log-nat20">' + v + '</strong>';
          if (r.isNat1) return '<strong class="dice-log-nat1">' + v + '</strong>';
          return String(v);
        }).join(', ');
        breakdownParts.push('[' + valsHtml + ']');
      }
    } else if (Array.isArray(p.rolls) && p.rolls.length > 0) {
      var flatHtml = p.rolls.map(function (r) {
        var v = Number(r.value);
        if (r.dropped) return '<del class="dice-log-dropped">' + v + '</del>';
        if (r.isNat20) return '<strong class="dice-log-nat20">' + v + '</strong>';
        if (r.isNat1) return '<strong class="dice-log-nat1">' + v + '</strong>';
        return String(v);
      }).join(', ');
      breakdownParts.push('[' + flatHtml + ']');
    } else {
      breakdownParts.push('[' + escapeHtmlSafe(p.total ?? p.result ?? 0) + ']');
    }

    var mod = clampModifier(p.modifier);
    var modHtml = '';
    if (mod > 0) modHtml = ' + ' + mod;
    else if (mod < 0) modHtml = ' - ' + Math.abs(mod);

    var formulaText = escapeHtmlSafe(p.formula || ('d' + (Number(p.diceType) || 20)));
    var totalVal = Number.isFinite(Number(p.total)) ? Number(p.total) : (Number(p.result) || 0);
    var breakdownPlain = breakdownParts.join(' + ').replace(/<[^>]+>/g, '');

    var badge = null;
    var badgeCode = 'dice';
    var badgesHtml = '';
    if (isSecret) {
      badge = 'SECRET';
      badgeCode = 'secret';
      badgesHtml += '<span class="clog-badge is-secret">🔒 SECRET</span>';
    }
    if (p.hasNat20) {
      if (!isSecret) {
        badge = 'NAT 20';
        badgeCode = 'crit';
      }
      badgesHtml += '<span class="clog-badge dice-badge-nat20">NAT 20</span>';
    } else if (p.hasNat1) {
      if (!isSecret) {
        badge = 'NAT 1';
        badgeCode = 'crit_fail';
      }
      badgesHtml += '<span class="clog-badge is-crit-fail">NAT 1</span>';
    }

    var labelHtml = p.label ? ' <span class="dice-log-label">(' + escapeHtmlSafe(p.label) + ')</span>' : '';
    var totalClass = p.hasNat20 ? 'dice-log-total is-nat20' : (p.hasNat1 ? 'dice-log-total is-nat1' : 'dice-log-total');

    var plainHtml = ''
      + '<div class="dice-log-line' + (isSecret ? ' is-secret' : '') + '">'
      +   '<div class="dice-log-head">'
      +     '<span class="dice-log-sender ' + roleClass + '">' + roleIcon + ' ' + rollerName + '</span>'
      +     '<span class="dice-log-action">rolled <strong>' + formulaText + '</strong>' + labelHtml + '</span>'
      +     (badgesHtml ? '<span class="dice-log-badges">' + badgesHtml + '</span>' : '')
      +     (timeStr ? '<span class="dice-log-time">' + escapeHtmlSafe(timeStr) + '</span>' : '')
      +   '</div>'
      +   '<div class="dice-log-breakdown">'
      +     '<span class="dice-log-arrow">→</span> '
      +     '<span class="dice-log-values">' + breakdownParts.join(' + ') + escapeHtmlSafe(modHtml) + '</span>'
      +     ' <span class="dice-log-eq">=</span> '
      +     '<span class="' + totalClass + '">' + totalVal + '</span>'
      +   '</div>'
      + '</div>';

    var summary = (isSecret ? '[SECRET] ' : '')
      + (isDm ? 'DM' : String(p.rollerName || 'Player'))
      + ' rolled ' + (p.formula || ('d' + (Number(p.diceType) || 20)))
      + ' → ' + breakdownPlain + modHtml + ' = ' + totalVal;

    return {
      id: p.rollId || ('dice_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7)),
      timestamp: p.timestamp || new Date().toISOString(),
      category: 'dice',
      badge: badge,
      badgeCode: badgeCode,
      secret: isSecret,
      summary: summary,
      plainHtml: plainHtml
    };
  }

  // ============================================================
  // Shared 3D Dice Stage Controller (Strict RAF & Timer Hygiene)
  // ============================================================

  function computeDieGridLayout(count, maxCanvasWidth) {
    var safeCount = Math.max(1, count);
    var cols = safeCount <= 5 ? safeCount : (safeCount <= 10 ? 5 : (safeCount <= 15 ? 5 : 6));
    var maxW = Number.isFinite(maxCanvasWidth) && maxCanvasWidth > 0 ? maxCanvasWidth : 540;
    var cellW = Math.max(66, Math.min(104, Math.floor(maxW / cols)));
    var cellH = safeCount <= 4 ? 104 : (safeCount <= 10 ? 88 : 74);
    var rows = Math.ceil(safeCount / cols);
    return {
      cols: cols,
      rows: rows,
      cellW: cellW,
      cellH: cellH,
      width: cols * cellW,
      height: rows * cellH,
      compact: safeCount > 6
    };
  }

  function makeSpinProfile(seed) {
    var base = Number(seed) || 1;
    var dirX = (base % 2 === 0) ? 1 : -1;
    var dirY = (base % 3 === 0) ? -1 : 1;
    return {
      rx: dirX * (Math.PI * (3.6 + ((base * 37) % 10) * 0.18)),
      ry: dirY * (Math.PI * (2.8 + ((base * 53) % 10) * 0.16)),
      rz: dirX * (Math.PI * (1.5 + ((base * 19) % 10) * 0.12))
    };
  }

  /**
   * Creates a controllable 3D stage instance. Injectable timers/RAF enable
   * deterministic headless Node unit testing for rapid roll cancellation.
   */
  function createStageController(adapters) {
    var ad = (adapters && typeof adapters === 'object') ? adapters : {};
    var reqRaf = ad.requestAnimationFrame || function (cb) {
      return (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function')
        ? window.requestAnimationFrame(cb)
        : 0;
    };
    var cancelRaf = ad.cancelAnimationFrame || function (id) {
      if (id && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(id);
      }
    };
    var setTm = ad.setTimeout || setTimeout;
    var clearTm = ad.clearTimeout || clearTimeout;
    var nowFn = ad.now || function () { return Date.now(); };
    var getPrefsFn = ad.getPrefs || loadDicePreferences;
    var onRenderFrame = ad.onRenderFrame || null;

    var activeRafId = null;
    var autoHideTimerId = null;
    var fadeOutTimerId = null;
    var activeRollToken = 0;
    var isVisible = false;
    var currentProgress = 1;
    var currentPayload = null;
    var overlayEl = null;

    function cancelStage(options) {
      var opts = (options && typeof options === 'object') ? options : {};
      if (activeRafId !== null && activeRafId !== 0) {
        cancelRaf(activeRafId);
        activeRafId = null;
      }
      if (autoHideTimerId !== null) {
        clearTm(autoHideTimerId);
        autoHideTimerId = null;
      }
      if (fadeOutTimerId !== null) {
        clearTm(fadeOutTimerId);
        fadeOutTimerId = null;
      }
      if (opts.hideImmediate && overlayEl) {
        overlayEl.classList.remove('is-visible', 'is-fading-out');
        overlayEl.classList.add('hidden');
        isVisible = false;
      }
    }

    function ensureOverlayElement() {
      if (typeof document === 'undefined') return null;
      if (overlayEl && overlayEl.isConnected) return overlayEl;
      var el = document.getElementById('bg3-dice-stage-overlay');
      if (!el) {
        el = document.createElement('div');
        el.id = 'bg3-dice-stage-overlay';
        el.className = 'bg3-dice-stage-overlay hidden';
        el.setAttribute('aria-live', 'polite');
        var host = document.getElementById('game-map') || document.body;
        if (host) host.appendChild(el);
      }
      overlayEl = el;
      return overlayEl;
    }

    function scheduleAutoHide(token, delayMs) {
      if (autoHideTimerId !== null) {
        clearTm(autoHideTimerId);
        autoHideTimerId = null;
      }
      autoHideTimerId = setTm(function () {
        if (token !== activeRollToken) return;
        autoHideTimerId = null;
        if (overlayEl) {
          overlayEl.classList.add('is-fading-out');
          overlayEl.classList.remove('is-visible');
        }
        fadeOutTimerId = setTm(function () {
          if (token !== activeRollToken) return;
          fadeOutTimerId = null;
          if (overlayEl) {
            overlayEl.classList.add('hidden');
            overlayEl.classList.remove('is-fading-out');
          }
          isVisible = false;
        }, FADE_OUT_MS);
      }, delayMs);
    }

    function showRollStage(payload, opts) {
      if (!payload || typeof payload !== 'object') return false;
      var options = (opts && typeof opts === 'object') ? opts : {};

      // Strictly cancel prior animation loop and pending hide timers first
      cancelStage({ hideImmediate: false });
      activeRollToken++;
      var myToken = activeRollToken;
      currentPayload = payload;
      isVisible = true;

      var prefs = getPrefsFn();
      var animate = options.animationsEnabled !== undefined
        ? Boolean(options.animationsEnabled)
        : (prefs.animationsEnabled !== false);
      var animMs = Number.isFinite(Number(options.animMs)) ? Number(options.animMs) : DEFAULT_ROLL_ANIM_MS;
      var autoHideMs = Number.isFinite(Number(options.autoHideMs)) ? Number(options.autoHideMs) : DEFAULT_AUTO_HIDE_MS;

      var rolls = Array.isArray(payload.rolls) && payload.rolls.length > 0
        ? payload.rolls
        : [{ sides: Number(payload.diceType) || 20, value: Number(payload.result ?? payload.total) || 1, dropped: false }];

      var dieStates = rolls.map(function (r, idx) {
        return {
          sides: Number(r.sides) || 20,
          value: Number(r.value) || 1,
          dropped: Boolean(r.dropped),
          theme: payload.theme,
          spinProfile: makeSpinProfile((idx + 1) * 13 + (Number(r.value) || 1) * 7)
        };
      });

      var el = ensureOverlayElement();
      var ctx = null;
      var layout = computeDieGridLayout(dieStates.length, 540);
      var totalEl = null;
      var statusBadgeEl = null;

      if (el) {
        var isDm = payload.rollerRole === 'dm';
        var isSecret = Boolean(payload.secret);
        var cardClasses = ['bg3-dice-stage-card'];
        if (isSecret) cardClasses.push('is-secret');
        if (payload.hasNat20) cardClasses.push('is-nat20');
        else if (payload.hasNat1) cardClasses.push('is-nat1');

        var badgeParts = [];
        if (isSecret) badgeParts.push('<span class="bg3-stage-pill is-secret">🔒 SECRET</span>');
        if (payload.hasNat20) badgeParts.push('<span class="bg3-stage-pill is-nat20">NAT 20</span>');
        else if (payload.hasNat1) badgeParts.push('<span class="bg3-stage-pill is-nat1">NAT 1</span>');

        var mod = clampModifier(payload.modifier);
        var modText = mod > 0 ? (' + ' + mod) : (mod < 0 ? (' - ' + Math.abs(mod)) : '');
        var roleLabel = isDm ? '👑 DM' : ('🎲 ' + escapeHtmlSafe(payload.rollerName || 'Player'));
        var totalVal = Number.isFinite(Number(payload.total)) ? Number(payload.total) : (Number(payload.result) || 0);

        el.innerHTML = ''
          + '<div class="' + cardClasses.join(' ') + '" role="button" tabindex="0" title="Click to dismiss">'
          +   '<div class="bg3-dice-stage-header">'
          +     '<span class="bg3-dice-stage-roller">' + roleLabel + '</span>'
          +     '<span class="bg3-dice-stage-formula">' + escapeHtmlSafe(payload.formula || ('d' + (payload.diceType || 20))) + '</span>'
          +     '<span class="bg3-dice-stage-pills">' + badgeParts.join('') + '</span>'
          +   '</div>'
          +   '<div class="bg3-dice-stage-canvas-wrap">'
          +     '<canvas class="bg3-dice-stage-canvas"></canvas>'
          +   '</div>'
          +   '<div class="bg3-dice-stage-footer">'
          +     '<span class="bg3-dice-stage-mod">' + (modText ? ('Modifier: ' + escapeHtmlSafe(modText.trim())) : 'Click to dismiss') + '</span>'
          +     '<div class="bg3-dice-stage-total-wrap">'
          +       '<span class="bg3-dice-stage-total-label">Total</span>'
          +       '<span class="bg3-dice-stage-total">' + (animate ? '…' : totalVal) + '</span>'
          +     '</div>'
          +   '</div>'
          + '</div>';

        var card = el.querySelector('.bg3-dice-stage-card');
        totalEl = el.querySelector('.bg3-dice-stage-total');
        statusBadgeEl = el.querySelector('.bg3-dice-stage-pills');
        var canvas = el.querySelector('.bg3-dice-stage-canvas');

        if (canvas && typeof canvas.getContext === 'function') {
          var dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(2, window.devicePixelRatio) : 1;
          canvas.width = Math.round(layout.width * dpr);
          canvas.height = Math.round(layout.height * dpr);
          canvas.style.width = layout.width + 'px';
          canvas.style.height = layout.height + 'px';
          ctx = canvas.getContext('2d');
          if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        if (card) {
          card.addEventListener('click', function () {
            cancelStage({ hideImmediate: true });
          });
          card.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Escape') {
              ev.preventDefault();
              cancelStage({ hideImmediate: true });
            }
          });
        }

        el.classList.remove('hidden', 'is-fading-out');
        el.classList.add('is-visible');
      }

      function drawFrame(progress) {
        currentProgress = progress;
        if (ctx) {
          ctx.clearRect(0, 0, layout.width, layout.height);
          for (var i = 0; i < dieStates.length; i++) {
            var col = i % layout.cols;
            var row = Math.floor(i / layout.cols);
            var cellRect = {
              x: col * layout.cellW,
              y: row * layout.cellH,
              w: layout.cellW,
              h: layout.cellH
            };
            dieStates[i].compact = layout.compact;
            renderDieToCanvas(ctx, dieStates[i], cellRect, progress);
          }
        }
        if (typeof onRenderFrame === 'function') {
          onRenderFrame({ token: myToken, progress: progress, dieStates: dieStates });
        }
      }

      function finishRoll() {
        drawFrame(1);
        var finalTotal = Number.isFinite(Number(payload.total)) ? Number(payload.total) : (Number(payload.result) || 0);
        if (totalEl) totalEl.textContent = String(finalTotal);
        if (statusBadgeEl) statusBadgeEl.classList.add('is-revealed');
        scheduleAutoHide(myToken, autoHideMs);
      }

      if (!animate || animMs <= 0) {
        if (statusBadgeEl) statusBadgeEl.classList.add('is-revealed');
        finishRoll();
        return true;
      }

      if (statusBadgeEl) statusBadgeEl.classList.remove('is-revealed');
      var startTs = nowFn();
      drawFrame(0);

      var tick = function () {
        if (myToken !== activeRollToken) return;
        activeRafId = null;
        var elapsed = Math.max(0, nowFn() - startTs);
        var prog = Math.min(1, elapsed / animMs);
        if (prog < 1) {
          drawFrame(prog);
          activeRafId = reqRaf(tick);
        } else {
          finishRoll();
        }
      };

      activeRafId = reqRaf(tick);
      return true;
    }

    function getStageState() {
      return {
        isVisible: isVisible,
        activeRafId: activeRafId,
        autoHideTimerId: autoHideTimerId,
        fadeOutTimerId: fadeOutTimerId,
        activeRollToken: activeRollToken,
        currentProgress: currentProgress,
        currentRollId: currentPayload ? currentPayload.rollId : null
      };
    }

    return {
      showRollStage: showRollStage,
      cancelStage: cancelStage,
      getStageState: getStageState
    };
  }

  var defaultStage = createStageController();

  return {
    DICE_PREFS_STORAGE_KEY: DICE_PREFS_STORAGE_KEY,
    VALID_DICE_SIDES: VALID_DICE_SIDES,
    MAX_TOTAL_DICE: MAX_TOTAL_DICE,
    DEFAULT_ROLL_ANIM_MS: DEFAULT_ROLL_ANIM_MS,
    DEFAULT_AUTO_HIDE_MS: DEFAULT_AUTO_HIDE_MS,
    DICE_THEMES: DICE_THEMES,
    ALLOWED_THEME_IDS: ALLOWED_THEME_IDS,
    HEX_COLOR_RE: HEX_COLOR_RE,
    isValidHexColor: isValidHexColor,
    sanitizeDiceTheme: sanitizeDiceTheme,
    resolveDieThemeColors: resolveDieThemeColors,
    normalizeDicePreferences: normalizeDicePreferences,
    loadDicePreferences: loadDicePreferences,
    saveDicePreferences: saveDicePreferences,
    createDieGeometry: createDieGeometry,
    resolveFaceForTargetValue: resolveFaceForTargetValue,
    computeTargetRotationMatrix: computeTargetRotationMatrix,
    getDieRotationAtProgress: getDieRotationAtProgress,
    shouldUnderlineDigit: shouldUnderlineDigit,
    projectDieGeometry: projectDieGeometry,
    renderDieToCanvas: renderDieToCanvas,
    normalizeDicePoolRequest: normalizeDicePoolRequest,
    formatDiceFormula: formatDiceFormula,
    executeServerDiceRoll: executeServerDiceRoll,
    formatDiceRollLogEntry: formatDiceRollLogEntry,
    computeDieGridLayout: computeDieGridLayout,
    createStageController: createStageController,
    showRollStage: defaultStage.showRollStage,
    cancelStage: defaultStage.cancelStage,
    getStageState: defaultStage.getStageState
  };
}));
