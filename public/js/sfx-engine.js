/**
 * WebDND — Lightweight Procedural Web Audio API SFX Engine (UMD)
 * Works in Browser (window.__webdnd_sfx / window.WebDndSfx) and Node.js (module.exports).
 * Zero external audio files, zero DB/SQL dependencies; preferences stored in localStorage.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    var api = factory();
    root.WebDndSfx = api;
    root.__webdnd_sfx = api;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SFX_PREFS_STORAGE_KEY = 'webdnd_sfx_prefs_v1';

  var DEFAULT_SFX_PREFS = Object.freeze({
    muted: false,
    volume: 0.5,
    categories: Object.freeze({
      combat: true,
      alerts: true,
      environment: true
    })
  });

  var CUE_CATEGORY_MAP = Object.freeze({
    melee_hit: 'combat',
    crit_hit: 'combat',
    miss: 'combat',
    immune_block: 'combat',
    explosion: 'combat',
    spell_cast: 'combat',
    heal_potion: 'combat',
    concentration_break: 'combat',
    downed_death: 'combat',
    your_turn: 'alerts',
    reaction_prompt: 'alerts',
    dice_roll: 'alerts',
    jump: 'environment',
    door_open: 'environment',
    door_close: 'environment',
    door_locked: 'environment',
    surface_trigger: 'environment'
  });

  var CUE_COOLDOWN_MS = Object.freeze({
    melee_hit: 90,
    crit_hit: 110,
    miss: 85,
    immune_block: 100,
    explosion: 120,
    spell_cast: 100,
    heal_potion: 110,
    concentration_break: 150,
    downed_death: 220,
    your_turn: 350,
    reaction_prompt: 300,
    dice_roll: 85,
    jump: 110,
    door_open: 100,
    door_close: 100,
    door_locked: 110,
    surface_trigger: 110
  });

  var IMPACT_CUE_PRIORITY = Object.freeze([
    'crit_hit',
    'immune_block',
    'explosion',
    'heal_potion',
    'melee_hit',
    'spell_cast',
    'miss'
  ]);

  function cloneDefaultPrefs() {
    return {
      muted: DEFAULT_SFX_PREFS.muted,
      volume: DEFAULT_SFX_PREFS.volume,
      categories: {
        combat: DEFAULT_SFX_PREFS.categories.combat,
        alerts: DEFAULT_SFX_PREFS.categories.alerts,
        environment: DEFAULT_SFX_PREFS.categories.environment
      }
    };
  }

  /**
   * Normalizes SFX preferences safely, preserving explicit 0 volume.
   */
  function normalizeSfxPreferences(raw) {
    if (!raw || typeof raw !== 'object') {
      return cloneDefaultPrefs();
    }

    var rawVol = raw.volume;
    var parsedVol = (rawVol !== null && rawVol !== undefined && rawVol !== '') ? Number(rawVol) : NaN;
    var volume = Number.isFinite(parsedVol)
      ? Math.max(0, Math.min(1, parsedVol))
      : DEFAULT_SFX_PREFS.volume;

    var rawCats = (raw.categories && typeof raw.categories === 'object') ? raw.categories : {};
    return {
      muted: Boolean(raw.muted),
      volume: volume,
      categories: {
        combat: rawCats.combat !== false,
        alerts: rawCats.alerts !== false,
        environment: rawCats.environment !== false
      }
    };
  }

  function getCueCategory(cueName, explicitCategory) {
    if (explicitCategory && typeof explicitCategory === 'string') {
      var trimmed = explicitCategory.trim();
      if (trimmed === 'combat' || trimmed === 'alerts' || trimmed === 'environment') {
        return trimmed;
      }
    }
    if (!cueName || typeof cueName !== 'string') return null;
    return CUE_CATEGORY_MAP[cueName.trim()] || null;
  }

  function readLastPlayedTimestamp(lastPlayedMap, cue) {
    if (!lastPlayedMap) return null;
    if (typeof lastPlayedMap.get === 'function') {
      return lastPlayedMap.has(cue) ? lastPlayedMap.get(cue) : null;
    }
    if (typeof lastPlayedMap === 'object') {
      return Object.prototype.hasOwnProperty.call(lastPlayedMap, cue) ? lastPlayedMap[cue] : null;
    }
    return null;
  }

  function writeLastPlayedTimestamp(lastPlayedMap, cue, ts) {
    if (!lastPlayedMap) return;
    if (typeof lastPlayedMap.set === 'function') {
      lastPlayedMap.set(cue, ts);
    } else if (typeof lastPlayedMap === 'object') {
      lastPlayedMap[cue] = ts;
    }
  }

  /**
   * Pure gate checking mute, volume, category enablement, and per-cue AoE cooldown.
   */
  function shouldPlaySfx(cue, category, prefs, lastPlayedMap, nowMs, cooldownMs) {
    if (!cue || typeof cue !== 'string') return false;
    var normCue = cue.trim();
    var resolvedCat = getCueCategory(normCue, category);
    if (!resolvedCat) return false;

    var normPrefs = normalizeSfxPreferences(prefs);
    if (normPrefs.muted || normPrefs.volume <= 0) return false;
    if (normPrefs.categories[resolvedCat] === false) return false;

    var now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    var cd = (cooldownMs !== null && cooldownMs !== undefined && Number.isFinite(Number(cooldownMs)))
      ? Math.max(0, Number(cooldownMs))
      : (CUE_COOLDOWN_MS[normCue] !== undefined ? CUE_COOLDOWN_MS[normCue] : 100);

    var prevTs = readLastPlayedTimestamp(lastPlayedMap, normCue);
    if (prevTs !== null && prevTs !== undefined && Number.isFinite(Number(prevTs))) {
      if ((now - Number(prevTs)) < cd) {
        return false;
      }
    }

    writeLastPlayedTimestamp(lastPlayedMap, normCue, now);
    return true;
  }

  /**
   * Drops audio before first user gesture rather than queuing; allows unlocked audio even when tab is hidden.
   */
  function canPlayWithAudioState(audioState, options) {
    var opts = (options && typeof options === 'object') ? options : {};
    if (opts.fromUserGesture === true) {
      return audioState !== 'closed';
    }
    return audioState === 'running';
  }

  /**
   * Anti-spoiler spatial filter: hides secret lock toggles and Fog-of-War hidden events from players.
   */
  function shouldPlaySpatialSfx(options) {
    var opts = (options && typeof options === 'object') ? options : {};
    if (opts.isDm) return true;
    if (opts.isSecretLockAction) return false;
    if (!opts.fogEnabled) return true;
    return Boolean(opts.isVisibleToPlayer);
  }

  function hasImmunityFloatingText(item) {
    if (!item) return false;
    var texts = [];
    if (Array.isArray(item.floatingTexts)) {
      for (var i = 0; i < item.floatingTexts.length; i++) {
        var ft = item.floatingTexts[i];
        var txt = typeof ft === 'string' ? ft : (ft && ft.text);
        if (txt) texts.push(String(txt));
      }
    }
    if (item.floatingText) texts.push(String(item.floatingText));
    if (item.missReason) texts.push(String(item.missReason));
    for (var j = 0; j < texts.length; j++) {
      if (/bağışık|immune|kalkan|shield|engellendi/i.test(texts[j])) {
        return true;
      }
    }
    return false;
  }

  /**
   * Deterministically picks SFX cue for a combat impact item.
   * Priority: crit_hit > immune_block > explosion > heal_potion > melee_hit / spell_cast > miss
   */
  function resolveImpactSfxCue(impactItem, batchCtx) {
    var item = (impactItem && typeof impactItem === 'object') ? impactItem : {};
    var ctx = (batchCtx && typeof batchCtx === 'object') ? batchCtx : {};
    var outcomes = Array.isArray(item.attackOutcomes) ? item.attackOutcomes : [];
    var dmg = Number(item.damage) || 0;
    var heal = Number(item.heal) || 0;

    // 1. crit_hit
    if (Boolean(item.isCritical) || outcomes.some(function (o) { return o && o.isCritical && o.hit !== false; })) {
      return 'crit_hit';
    }

    // 2. immune_block (structural fields first, string fallback second)
    var badgeUpper = String(item.badge || '').toUpperCase();
    var badgeCode = String(item.badgeCode || '').toLowerCase();
    var itemStatus = String(item.status || '').toLowerCase();
    var itemEvent = String(item.eventType || '').toLowerCase();
    if (
      Boolean(
        item.isImmune ||
        item.shieldBlocked ||
        item.blocked ||
        itemStatus === 'immune' ||
        badgeCode === 'immune' ||
        itemEvent === 'immune_block' ||
        itemEvent === 'shield_block' ||
        badgeUpper === 'IMMUNE' ||
        badgeUpper === 'BLOCKED' ||
        badgeUpper === 'BAĞIŞIK'
      ) ||
      (dmg === 0 && hasImmunityFloatingText(item))
    ) {
      return 'immune_block';
    }

    // 3. explosion (damage AoE / throwable; AoE heals without damage fall through to heal_potion)
    var delivery = String(item.deliveryType || ctx.deliveryType || (ctx.vfx && ctx.vfx.kind) || '').toLowerCase();
    var consumableType = String(item.consumableType || ctx.consumableType || '').toLowerCase();
    var isAoeKind = delivery === 'aoe' || delivery === 'ranged_aoe' || delivery === 'explosion';
    var actionNature = String(item.actionNature || ctx.actionNature || '').toLowerCase();
    if (
      Boolean(item.isExplosion) ||
      (isAoeKind && (dmg > 0 || Boolean(item.isEmptyAoeExplosion) || consumableType === 'throwable')) ||
      (consumableType === 'throwable' && actionNature !== 'heal' && dmg > 0)
    ) {
      return 'explosion';
    }

    // 4. heal_potion
    if (heal > 0 || actionNature === 'heal' || consumableType === 'potion') {
      return 'heal_potion';
    }

    // 5. melee_hit / spell_cast
    var atkType = String(item.attackType || ctx.attackType || '').toLowerCase();
    var isSpell = atkType === 'spell' || atkType === 'magic' || consumableType === 'scroll' || Boolean(item.isSpell);
    var hasHitOutcome = outcomes.some(function (o) { return o && o.hit; });
    var hasHitDmg = dmg > 0 || hasHitOutcome;
    if (hasHitDmg) {
      return isSpell ? 'spell_cast' : 'melee_hit';
    }
    var hasMissFlag = Boolean(item.isMiss) || (Number(item.missCount) || 0) > 0 || outcomes.some(function (o) { return o && !o.hit; });
    if (isSpell && !hasMissFlag) {
      return 'spell_cast';
    }

    // 6. miss
    if (hasMissFlag) {
      return 'miss';
    }

    return null;
  }

  function isTargetDownedOrDead(item) {
    if (!item || typeof item !== 'object') return false;
    var oldHp = item.oldHp;
    var newHp = item.newHp;
    if (oldHp !== null && oldHp !== undefined && Number.isFinite(Number(oldHp)) && Number(oldHp) > 0 &&
        newHp !== null && newHp !== undefined && Number.isFinite(Number(newHp)) && Number(newHp) <= 0) {
      return true;
    }
    var dsStatus = String((item.deathSaves && item.deathSaves.status) || '').toLowerCase();
    return dsStatus === 'downed' || dsStatus === 'dead';
  }

  /**
   * Resolves highest-priority SFX cue and death state for an entire combatImpactBatch.
   */
  function resolveBatchImpactSfx(batch) {
    var b = (batch && typeof batch === 'object') ? batch : {};
    var targets = Array.isArray(b.targets) ? b.targets : [];
    var batchCtx = {
      deliveryType: b.deliveryType,
      vfx: b.vfx,
      consumableType: b.consumableType,
      actionNature: b.actionNature
    };

    var bestCue = null;
    var bestRank = 999;
    var bestDamageType = '';
    var hasDownedOrDead = false;

    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (!t || typeof t !== 'object') continue;
      if (isTargetDownedOrDead(t)) hasDownedOrDead = true;
      var cue = resolveImpactSfxCue(t, batchCtx);
      if (!cue) continue;
      var rank = IMPACT_CUE_PRIORITY.indexOf(cue);
      if (rank !== -1 && rank < bestRank) {
        bestRank = rank;
        bestCue = cue;
        bestDamageType = String(t.damageType || '');
      }
    }

    if (!bestCue && targets.length === 0) {
      var delivery = String(b.deliveryType || (b.vfx && b.vfx.kind) || '').toLowerCase();
      var consType = String(b.consumableType || '').toLowerCase();
      if (consType === 'potion') {
        bestCue = 'heal_potion';
      } else if (consType === 'scroll') {
        bestCue = 'spell_cast';
      } else if (consType === 'throwable' || (b.vfx && b.vfx.aoeInfo) || delivery === 'aoe' || delivery === 'ranged_aoe' || delivery === 'explosion') {
        bestCue = 'explosion';
      }
    }

    return {
      cue: bestCue,
      damageType: bestDamageType,
      hasDownedOrDead: hasDownedOrDead
    };
  }

  /**
   * Detects whether combatStateUpdated should play the 'your_turn' alert.
   * Ignores initial page load and same-turn HP/status updates; resets cleanly when combat ends.
   */
  function detectTurnAlertTransition(prevState, combatState, viewerContext) {
    var prev = (prevState && typeof prevState === 'object')
      ? prevState
      : { initialized: false, active: false, turnKey: null };
    var viewer = (viewerContext && typeof viewerContext === 'object') ? viewerContext : {};

    if (!combatState || !combatState.active || !Array.isArray(combatState.combatants) || combatState.combatants.length === 0) {
      return {
        shouldPlay: false,
        nextState: { initialized: true, active: false, turnKey: null }
      };
    }

    var activeIdx = Number.isFinite(Number(combatState.currentTurnIndex)) ? Number(combatState.currentTurnIndex) : 0;
    var active = combatState.combatants[activeIdx] || null;
    if (!active || active.id === undefined || active.id === null) {
      return {
        shouldPlay: false,
        nextState: { initialized: true, active: true, turnKey: null }
      };
    }

    var roundVal = Number.isFinite(Number(combatState.round)) ? Number(combatState.round) : 1;
    var nextTurnKey = roundVal + ':' + activeIdx + ':' + String(active.id);

    if (!prev.initialized) {
      return {
        shouldPlay: false,
        nextState: { initialized: true, active: true, turnKey: nextTurnKey }
      };
    }

    if (prev.active && prev.turnKey === nextTurnKey) {
      return {
        shouldPlay: false,
        nextState: { initialized: true, active: true, turnKey: nextTurnKey }
      };
    }

    var isDm = viewer.role === 'dm';
    var matches = false;
    if (isDm) {
      matches = (viewer.alertDmOnNpcTurn !== false) && Boolean(active.isMarker) && active.objectType !== 'terrain';
    } else if (!active.isMarker) {
      var mySid = viewer.mySocketId ? String(viewer.mySocketId) : '';
      var myCid = viewer.myCharacterId ? String(viewer.myCharacterId) : '';
      var actId = String(active.id);
      var actCid = active.characterId != null ? String(active.characterId) : '';
      if ((mySid && actId === mySid) || (myCid && (actCid === myCid || actId === myCid))) {
        matches = true;
      }
    }

    return {
      shouldPlay: matches,
      nextState: { initialized: true, active: true, turnKey: nextTurnKey }
    };
  }

  // ============================================================
  // Runtime Web Audio Engine & LocalStorage Preferences
  // ============================================================

  var audioCtx = null;
  var masterGainNode = null;
  var compressorNode = null;
  var noiseBufferCache = null;
  var unlockBound = false;
  var lastPlayedMap = new Map();
  var customHandlers = new Map();
  var cachedPrefs = loadPrefsFromStorage();
  var uiBound = false;

  function hasWindow() {
    return typeof window !== 'undefined';
  }

  function hasDocument() {
    return typeof document !== 'undefined';
  }

  function loadPrefsFromStorage() {
    try {
      if (hasWindow() && window.localStorage) {
        var raw = window.localStorage.getItem(SFX_PREFS_STORAGE_KEY);
        if (raw) {
          return normalizeSfxPreferences(JSON.parse(raw));
        }
      }
    } catch (_) {}
    return cloneDefaultPrefs();
  }

  function savePrefsToStorage(prefs) {
    try {
      if (hasWindow() && window.localStorage) {
        window.localStorage.setItem(SFX_PREFS_STORAGE_KEY, JSON.stringify(prefs));
      }
    } catch (_) {}
  }

  function getPrefs() {
    return {
      muted: cachedPrefs.muted,
      volume: cachedPrefs.volume,
      categories: {
        combat: cachedPrefs.categories.combat,
        alerts: cachedPrefs.categories.alerts,
        environment: cachedPrefs.categories.environment
      }
    };
  }

  function syncAudioMasterGain() {
    if (!audioCtx || !masterGainNode) return;
    var vol = cachedPrefs.muted ? 0 : cachedPrefs.volume;
    try {
      masterGainNode.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.015);
    } catch (_) {
      masterGainNode.gain.value = vol;
    }
  }

  function setPrefs(patch) {
    var p = (patch && typeof patch === 'object') ? patch : {};
    var nextCats = {
      combat: p.categories && p.categories.combat !== undefined ? Boolean(p.categories.combat) : cachedPrefs.categories.combat,
      alerts: p.categories && p.categories.alerts !== undefined ? Boolean(p.categories.alerts) : cachedPrefs.categories.alerts,
      environment: p.categories && p.categories.environment !== undefined ? Boolean(p.categories.environment) : cachedPrefs.categories.environment
    };
    cachedPrefs = normalizeSfxPreferences({
      muted: p.muted !== undefined ? Boolean(p.muted) : cachedPrefs.muted,
      volume: p.volume !== undefined ? p.volume : cachedPrefs.volume,
      categories: nextCats
    });
    savePrefsToStorage(cachedPrefs);
    syncAudioMasterGain();
    syncUiFromPrefs();
    return getPrefs();
  }

  function toggleMute() {
    return setPrefs({ muted: !cachedPrefs.muted });
  }

  function ensureAudioGraph() {
    if (!hasWindow()) return null;
    var AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;

    if (!audioCtx) {
      try {
        audioCtx = new AudioCtor();
        masterGainNode = audioCtx.createGain();
        masterGainNode.gain.value = cachedPrefs.muted ? 0 : cachedPrefs.volume;

        if (typeof audioCtx.createDynamicsCompressor === 'function') {
          compressorNode = audioCtx.createDynamicsCompressor();
          compressorNode.threshold.setValueAtTime(-14, audioCtx.currentTime);
          compressorNode.knee.setValueAtTime(18, audioCtx.currentTime);
          compressorNode.ratio.setValueAtTime(8, audioCtx.currentTime);
          compressorNode.attack.setValueAtTime(0.003, audioCtx.currentTime);
          compressorNode.release.setValueAtTime(0.15, audioCtx.currentTime);
          masterGainNode.connect(compressorNode);
          compressorNode.connect(audioCtx.destination);
        } else {
          masterGainNode.connect(audioCtx.destination);
        }
        noiseBufferCache = null;
      } catch (_) {
        audioCtx = null;
        masterGainNode = null;
        compressorNode = null;
        return null;
      }
    }
    return audioCtx;
  }

  function getOutputNode(overrideVolume) {
    if (!audioCtx || !masterGainNode) return null;
    if (overrideVolume !== null && overrideVolume !== undefined && Number.isFinite(Number(overrideVolume))) {
      var previewGain = audioCtx.createGain();
      previewGain.gain.value = Math.max(0, Math.min(1, Number(overrideVolume)));
      previewGain.connect(compressorNode || audioCtx.destination);
      return previewGain;
    }
    return masterGainNode;
  }

  function getNoiseBuffer(ctx) {
    if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
      return noiseBufferCache;
    }
    var len = Math.max(1, Math.floor(ctx.sampleRate * 1.0));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var ch = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    noiseBufferCache = buf;
    return buf;
  }

  function unlockFromUserGesture() {
    var ctx = ensureAudioGraph();
    if (!ctx) return Promise.resolve(false);
    if (ctx.state === 'running') return Promise.resolve(true);
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        return ctx.resume().then(function () {
          return ctx.state === 'running';
        }).catch(function () {
          return false;
        });
      } catch (_) {
        return Promise.resolve(false);
      }
    }
    return Promise.resolve(false);
  }

  function bindAutoplayUnlock() {
    if (unlockBound || !hasDocument()) return;
    unlockBound = true;
    var onGesture = function () {
      unlockFromUserGesture().then(function (ok) {
        if (ok) {
          document.removeEventListener('pointerdown', onGesture, true);
          document.removeEventListener('keydown', onGesture, true);
          document.removeEventListener('click', onGesture, true);
        }
      });
    };
    document.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    document.addEventListener('keydown', onGesture, { capture: true, passive: true });
    document.addEventListener('click', onGesture, { capture: true, passive: true });
  }

  function spawnNoise(ctx, out, startTime, duration, filterType, freqStart, freqEnd, qVal, gainPeak) {
    var src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    var filter = ctx.createBiquadFilter();
    filter.type = filterType || 'bandpass';
    filter.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    if (freqEnd && freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }
    if (qVal) filter.Q.setValueAtTime(qVal, startTime);

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.015, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  function spawnTone(ctx, out, startTime, duration, type, freqStart, freqEnd, gainPeak, attackSec) {
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    var atk = attackSec !== undefined ? attackSec : 0.008;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(gainPeak, startTime + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(g);
    g.connect(out);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  function synthesizeCue(ctx, out, cue, opts) {
    var t = ctx.currentTime;
    var o = opts || {};

    switch (cue) {
      case 'melee_hit': {
        var dt = String(o.damageType || '').toLowerCase();
        if (dt === 'bludgeoning') {
          spawnTone(ctx, out, t, 0.22, 'triangle', 135, 38, 0.52, 0.005);
          spawnNoise(ctx, out, t, 0.12, 'lowpass', 520, 120, 1.0, 0.35);
        } else {
          // Slashing / Piercing crisp metallic slice
          spawnTone(ctx, out, t, 0.16, 'triangle', 220, 52, 0.38, 0.004);
          spawnNoise(ctx, out, t, 0.11, 'bandpass', 2600, 950, 2.2, 0.36);
          spawnTone(ctx, out, t, 0.12, 'sine', 1320, 640, 0.14, 0.003);
        }
        break;
      }
      case 'crit_hit': {
        spawnTone(ctx, out, t, 0.36, 'sawtooth', 165, 28, 0.42, 0.004);
        spawnTone(ctx, out, t, 0.38, 'sine', 880, 1480, 0.22, 0.006);
        spawnTone(ctx, out, t + 0.06, 0.32, 'triangle', 1320, 660, 0.18, 0.008);
        spawnNoise(ctx, out, t, 0.16, 'highpass', 1200, 600, 1.2, 0.35);
        break;
      }
      case 'miss': {
        spawnNoise(ctx, out, t, 0.16, 'bandpass', 1100, 320, 1.7, 0.24);
        break;
      }
      case 'immune_block': {
        spawnTone(ctx, out, t, 0.26, 'triangle', 540, 260, 0.30, 0.003);
        spawnTone(ctx, out, t, 0.22, 'sine', 1080, 720, 0.22, 0.003);
        spawnNoise(ctx, out, t, 0.08, 'highpass', 1800, 900, 1.5, 0.15);
        break;
      }
      case 'explosion': {
        spawnTone(ctx, out, t, 0.48, 'sine', 140, 28, 0.56, 0.008);
        spawnNoise(ctx, out, t, 0.44, 'lowpass', 720, 90, 0.9, 0.46);
        spawnNoise(ctx, out, t + 0.04, 0.26, 'bandpass', 1400, 380, 1.2, 0.18);
        break;
      }
      case 'spell_cast': {
        spawnTone(ctx, out, t, 0.26, 'sine', 523.25, 783.99, 0.20, 0.015);
        spawnTone(ctx, out, t + 0.05, 0.28, 'triangle', 659.25, 1046.5, 0.16, 0.015);
        spawnNoise(ctx, out, t, 0.20, 'bandpass', 2400, 4200, 2.5, 0.12);
        break;
      }
      case 'heal_potion': {
        var notes = [523.25, 659.25, 783.99, 1046.5];
        for (var i = 0; i < notes.length; i++) {
          spawnTone(ctx, out, t + i * 0.07, 0.36, 'sine', notes[i], notes[i] * 1.01, 0.16, 0.015);
        }
        break;
      }
      case 'concentration_break': {
        spawnTone(ctx, out, t, 0.18, 'triangle', 920, 440, 0.24, 0.004);
        spawnTone(ctx, out, t + 0.07, 0.24, 'sine', 640, 240, 0.22, 0.004);
        spawnNoise(ctx, out, t, 0.14, 'highpass', 2800, 1200, 1.4, 0.20);
        break;
      }
      case 'downed_death': {
        spawnTone(ctx, out, t, 0.58, 'sine', 96, 36, 0.52, 0.01);
        spawnTone(ctx, out, t + 0.18, 0.45, 'triangle', 74, 30, 0.34, 0.01);
        break;
      }
      case 'your_turn': {
        spawnTone(ctx, out, t, 0.32, 'sine', 587.33, 587.33, 0.24, 0.01);
        spawnTone(ctx, out, t + 0.11, 0.42, 'sine', 880, 880, 0.26, 0.01);
        spawnTone(ctx, out, t + 0.11, 0.36, 'triangle', 1174.66, 1174.66, 0.10, 0.01);
        break;
      }
      case 'reaction_prompt': {
        spawnTone(ctx, out, t, 0.14, 'triangle', 740, 880, 0.22, 0.006);
        spawnTone(ctx, out, t + 0.13, 0.18, 'triangle', 880, 1108.73, 0.24, 0.006);
        break;
      }
      case 'dice_roll': {
        spawnTone(ctx, out, t, 0.06, 'triangle', 320, 160, 0.18, 0.003);
        spawnTone(ctx, out, t + 0.055, 0.06, 'triangle', 410, 190, 0.16, 0.003);
        spawnNoise(ctx, out, t, 0.09, 'bandpass', 1500, 900, 2.0, 0.18);
        break;
      }
      case 'jump': {
        spawnNoise(ctx, out, t, 0.16, 'bandpass', 420, 980, 1.4, 0.22);
        spawnTone(ctx, out, t + 0.14, 0.13, 'sine', 130, 48, 0.26, 0.006);
        break;
      }
      case 'door_open': {
        spawnTone(ctx, out, t, 0.18, 'sawtooth', 190, 275, 0.14, 0.015);
        spawnNoise(ctx, out, t + 0.03, 0.16, 'bandpass', 650, 420, 2.4, 0.18);
        break;
      }
      case 'door_close': {
        spawnTone(ctx, out, t, 0.15, 'triangle', 165, 55, 0.34, 0.004);
        spawnNoise(ctx, out, t, 0.10, 'lowpass', 480, 140, 1.0, 0.26);
        break;
      }
      case 'door_locked': {
        spawnTone(ctx, out, t, 0.07, 'square', 280, 140, 0.16, 0.003);
        spawnTone(ctx, out, t + 0.075, 0.08, 'square', 240, 120, 0.16, 0.003);
        spawnNoise(ctx, out, t, 0.12, 'bandpass', 1900, 1100, 2.2, 0.18);
        break;
      }
      case 'surface_trigger': {
        var st = String(o.surfaceType || '').toLowerCase();
        if (st === 'ice') {
          spawnNoise(ctx, out, t, 0.18, 'highpass', 3200, 1400, 1.5, 0.22);
          spawnTone(ctx, out, t, 0.14, 'sine', 1650, 1100, 0.14, 0.004);
        } else if (st === 'water' || st === 'grease') {
          spawnNoise(ctx, out, t, 0.22, 'bandpass', 780, 320, 2.2, 0.24);
          spawnTone(ctx, out, t + 0.03, 0.12, 'sine', 340, 520, 0.12, 0.008);
        } else if (st === 'web' || st === 'spike_growth') {
          spawnNoise(ctx, out, t, 0.20, 'bandpass', 1600, 820, 1.8, 0.20);
        } else {
          // fire / acid / custom sizzle
          spawnNoise(ctx, out, t, 0.26, 'highpass', 1900, 950, 1.1, 0.26);
          spawnTone(ctx, out, t, 0.20, 'triangle', 220, 90, 0.14, 0.01);
        }
        break;
      }
      default:
        break;
    }
  }

  function registerCustomSound(cueName, handlerOrUrl) {
    if (!cueName || typeof cueName !== 'string') return false;
    if (!handlerOrUrl) {
      customHandlers.delete(cueName.trim());
      return true;
    }
    customHandlers.set(cueName.trim(), handlerOrUrl);
    return true;
  }

  /**
   * Plays a procedural or custom SFX cue. Never queues pre-gesture audio.
   */
  function play(cueName, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var normCue = typeof cueName === 'string' ? cueName.trim() : '';
    if (!normCue) return false;

    var cat = getCueCategory(normCue, o.category);
    if (!cat) return false;

    var fromGesture = Boolean(o.fromUserGesture);
    var curState = audioCtx ? audioCtx.state : 'uninitialized';

    if (!canPlayWithAudioState(curState, { fromUserGesture: fromGesture })) {
      return false;
    }

    if (!o.bypassGate) {
      if (!shouldPlaySfx(normCue, cat, cachedPrefs, lastPlayedMap, o.nowMs, o.cooldownMs)) {
        return false;
      }
    }

    var ctx = fromGesture ? ensureAudioGraph() : audioCtx;
    if (!ctx) return false;

    if (fromGesture && ctx.state === 'suspended') {
      unlockFromUserGesture().then(function (ok) {
        if (ok) {
          play(normCue, {
            category: cat,
            damageType: o.damageType,
            surfaceType: o.surfaceType,
            bypassGate: true,
            fromUserGesture: false,
            overrideVolume: o.overrideVolume
          });
        }
      });
      return true;
    }

    if (ctx.state !== 'running') return false;

    var custom = customHandlers.get(normCue);
    if (typeof custom === 'function') {
      try {
        custom(ctx, getOutputNode(o.overrideVolume), o);
        return true;
      } catch (_) {}
    } else if (typeof custom === 'string' && hasWindow() && typeof window.Audio === 'function') {
      try {
        var el = new window.Audio(custom);
        el.volume = cachedPrefs.muted ? 0 : cachedPrefs.volume;
        var p = el.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
        return true;
      } catch (_) {}
    }

    try {
      var out = getOutputNode(o.overrideVolume);
      if (!out) return false;
      synthesizeCue(ctx, out, normCue, o);
      return true;
    } catch (_) {
      return false;
    }
  }

  function testSound() {
    var previewVol = cachedPrefs.volume > 0 ? cachedPrefs.volume : 0.4;
    return play('your_turn', {
      fromUserGesture: true,
      bypassGate: true,
      overrideVolume: cachedPrefs.muted ? previewVol : null
    });
  }

  function syncUiFromPrefs() {
    if (!hasDocument()) return;
    var btn = document.getElementById('bg3-sfx-toggle-btn');
    var iconEl = document.getElementById('bg3-sfx-icon');
    var muteCb = document.getElementById('bg3-sfx-mute-cb');
    var slider = document.getElementById('bg3-sfx-volume-slider');
    var volVal = document.getElementById('bg3-sfx-volume-val');

    var isEffectivelyMuted = cachedPrefs.muted || cachedPrefs.volume <= 0;
    if (btn) {
      btn.classList.toggle('is-muted', isEffectivelyMuted);
      btn.title = isEffectivelyMuted ? 'Sound Effects (Muted)' : 'Sound Effects (On)';
    }
    if (iconEl) {
      iconEl.textContent = isEffectivelyMuted ? '🔇' : '🔊';
    }
    if (muteCb) {
      muteCb.checked = !cachedPrefs.muted;
    }
    var pct = Math.round(cachedPrefs.volume * 100);
    if (slider && document.activeElement !== slider) {
      slider.value = String(pct);
    }
    if (volVal) {
      volVal.textContent = pct + '%';
    }
    document.querySelectorAll('[data-sfx-cat]').forEach(function (cb) {
      var k = cb.getAttribute('data-sfx-cat');
      if (k && Object.prototype.hasOwnProperty.call(cachedPrefs.categories, k)) {
        cb.checked = Boolean(cachedPrefs.categories[k]);
      }
    });
  }

  function initSfxPopoverUi() {
    if (uiBound || !hasDocument()) return;
    var wrap = document.getElementById('bg3-sfx-wrap');
    var toggleBtn = document.getElementById('bg3-sfx-toggle-btn');
    var popover = document.getElementById('bg3-sfx-popover');
    if (!wrap || !toggleBtn || !popover) return;
    uiBound = true;

    var closePopover = function () {
      popover.classList.add('hidden');
      toggleBtn.setAttribute('aria-expanded', 'false');
    };

    var stopEvent = function (e) {
      e.stopPropagation();
    };
    wrap.addEventListener('mousedown', stopEvent);
    wrap.addEventListener('click', stopEvent);

    toggleBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var willOpen = popover.classList.contains('hidden');
      popover.classList.toggle('hidden', !willOpen);
      toggleBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      syncUiFromPrefs();
    });

    var muteCb = document.getElementById('bg3-sfx-mute-cb');
    if (muteCb) {
      muteCb.addEventListener('change', function () {
        setPrefs({ muted: !muteCb.checked });
      });
    }

    var slider = document.getElementById('bg3-sfx-volume-slider');
    if (slider) {
      slider.addEventListener('input', function () {
        var val = Math.max(0, Math.min(100, Number(slider.value) || 0)) / 100;
        setPrefs({ volume: val, muted: val <= 0 ? true : false });
      });
    }

    document.querySelectorAll('[data-sfx-cat]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var key = cb.getAttribute('data-sfx-cat');
        if (!key) return;
        var patchCats = {};
        patchCats[key] = Boolean(cb.checked);
        setPrefs({ categories: patchCats });
      });
    });

    var testBtn = document.getElementById('bg3-sfx-test-btn');
    if (testBtn) {
      testBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        testSound();
      });
    }

    document.addEventListener('mousedown', function (e) {
      if (!popover.classList.contains('hidden') && !e.target.closest('#bg3-sfx-wrap')) {
        closePopover();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !popover.classList.contains('hidden')) {
        closePopover();
      }
    });

    syncUiFromPrefs();
  }

  if (hasDocument()) {
    bindAutoplayUnlock();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initSfxPopoverUi);
    } else {
      initSfxPopoverUi();
    }
  }

  return {
    SFX_PREFS_STORAGE_KEY: SFX_PREFS_STORAGE_KEY,
    DEFAULT_SFX_PREFS: DEFAULT_SFX_PREFS,
    CUE_CATEGORY_MAP: CUE_CATEGORY_MAP,
    CUE_COOLDOWN_MS: CUE_COOLDOWN_MS,
    IMPACT_CUE_PRIORITY: IMPACT_CUE_PRIORITY,
    normalizeSfxPreferences: normalizeSfxPreferences,
    shouldPlaySfx: shouldPlaySfx,
    canPlayWithAudioState: canPlayWithAudioState,
    shouldPlaySpatialSfx: shouldPlaySpatialSfx,
    resolveImpactSfxCue: resolveImpactSfxCue,
    resolveBatchImpactSfx: resolveBatchImpactSfx,
    detectTurnAlertTransition: detectTurnAlertTransition,
    play: play,
    testSound: testSound,
    getPrefs: getPrefs,
    setPrefs: setPrefs,
    toggleMute: toggleMute,
    registerCustomSound: registerCustomSound,
    initSfxPopoverUi: initSfxPopoverUi,
    getAudioState: function () { return audioCtx ? audioCtx.state : 'uninitialized'; }
  };
}));
