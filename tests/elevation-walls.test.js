const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const fogVisibility = require('../lib/fog-visibility');
const movementAbilities = require('../lib/movement-abilities');
const combatPreview = require('../lib/combat-preview');
const conditions = require('../lib/conditions');
const actionEconomy = require('../lib/action-economy');
const { createServerState } = require('../server/state');
const { createPersistenceManager, normalizeSavedMapRecord } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { registerApiRoutes } = require('../server/routes/api');
const { registerSocketHandlers } = require('../server/socket-handlers');
const presets = require('../data/bg3-presets');

function createHarness() {
  const emitted = [];
  const io = {
    emit(ev, payload) { emitted.push({ ev, payload }); },
    to() { return { emit: () => {} }; }
  };
  const state = createServerState();
  const persistence = createPersistenceManager({ supabase: null, state, charPatchDebounceMs: 10 });
  const combatEngine = createCombatEngine({ io, supabase: null, state, persistence });

  let connectionHandler = null;
  const fakeIo = {
    ...io,
    on(event, fn) {
      if (event === 'connection') connectionHandler = fn;
    }
  };
  registerSocketHandlers({ io: fakeIo, supabase: null, state, combatEngine, persistence, presets });

  function connectFakeSocket(socketId) {
    const evMap = new Map();
    const sockEmitted = [];
    const sock = {
      id: socketId,
      on(ev, fn) { evMap.set(ev, fn); },
      emit(ev, payload) { sockEmitted.push({ ev, payload }); },
      broadcast: { emit: (ev, payload) => emitted.push({ ev, payload }) },
      async trigger(ev, data) {
        const fn = evMap.get(ev);
        if (!fn) throw new Error(`Missing socket handler: ${ev}`);
        return await fn(data);
      },
      sockEmitted
    };
    connectionHandler(sock);
    return sock;
  }

  return { emitted, state, persistence, combatEngine, connectFakeSocket };
}

test('Bug Fix A: Walk & Jump enforce closed physical walls, allow open doors (sight + walk + jump), DM override, and flying low-wall clearance', () => {
  const closedWall = fogVisibility.normalizeWallSegment({ id: 'w_closed', x1: 150, y1: 0, x2: 150, y2: 300 }, 2000, 1500);
  const openDoor = fogVisibility.normalizeWallSegment({ id: 'w_door', x1: 150, y1: 0, x2: 150, y2: 300, isOpen: true }, 2000, 1500);
  const lowWall = fogVisibility.normalizeWallSegment({ id: 'w_low', x1: 150, y1: 0, x2: 150, y2: 300, heightFt: 10 }, 2000, 1500);

  // Oyuncu kapalı duvardan yürüyemez ve zıplayamaz
  const walkBlocked = movementAbilities.validateWalkMovement({
    startPos: { x: 50, y: 100, size: 50 },
    targetPos: { x: 200, y: 100 },
    walls: [closedWall],
    gridSize: 50
  });
  assert.equal(walkBlocked.valid, false);
  assert.equal(walkBlocked.reasonCode, 'wall_blocked');

  const jumpBlocked = movementAbilities.validateJumpDestination({
    startPos: { x: 50, y: 100, size: 50 },
    targetPos: { x: 200, y: 100 },
    maxJumpFt: 30,
    walls: [closedWall],
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(jumpBlocked.valid, false);
  assert.equal(jumpBlocked.reasonCode, 'wall_blocked');

  // DM her zaman geçebilir
  assert.equal(
    movementAbilities.validateWalkMovement({
      startPos: { x: 50, y: 100, size: 50 },
      targetPos: { x: 200, y: 100 },
      walls: [closedWall],
      isDmOverride: true
    }).valid,
    true
  );
  assert.equal(
    movementAbilities.validateJumpDestination({
      startPos: { x: 50, y: 100, size: 50 },
      targetPos: { x: 200, y: 100 },
      maxJumpFt: 30,
      walls: [closedWall],
      isDmOverride: true
    }).valid,
    true
  );

  // Açık kapı (isOpen: true): yürüme, zıplama, görüş ve büyü hattı serbest!
  assert.equal(
    movementAbilities.validateWalkMovement({
      startPos: { x: 50, y: 100, size: 50 },
      targetPos: { x: 200, y: 100 },
      walls: [openDoor]
    }).valid,
    true
  );
  assert.equal(
    movementAbilities.validateJumpDestination({
      startPos: { x: 50, y: 100, size: 50 },
      targetPos: { x: 200, y: 100 },
      maxJumpFt: 30,
      walls: [openDoor]
    }).valid,
    true
  );
  assert.equal(fogVisibility.hasLineOfSight(75, 125, 225, 125, [openDoor], [], []), true);
  assert.equal(fogVisibility.hasLineOfEffect(75, 125, 225, 125, [openDoor], [], []), true);

  // Uçan token (15 ft) 10 ft alçak duvardan geçebilir ama tam boy duvardan geçemez
  assert.equal(
    movementAbilities.validateWalkMovement({
      startPos: { x: 50, y: 100, size: 50 },
      targetPos: { x: 200, y: 100 },
      walls: [lowWall],
      moverAltitudeFt: 15,
      isFlying: true
    }).valid,
    true
  );
  assert.equal(
    movementAbilities.validateWalkMovement({
      startPos: { x: 50, y: 100, size: 50 },
      targetPos: { x: 200, y: 100 },
      walls: [closedWall],
      moverAltitudeFt: 15,
      isFlying: true
    }).valid,
    false
  );
});

test('Bug Fix B: Jumping into/onto interior/roombox succeeds, walking through open door stays 0 ft, roof viewers do not reveal interior, and 3D occupancy separates floor/roof', () => {
  const room = fogVisibility.normalizeInteriorZone({
    id: 'room_1',
    name: 'Han',
    manuallyRevealed: false,
    roofElevationFt: 15,
    points: [
      { x: 200, y: 100 },
      { x: 400, y: 100 },
      { x: 400, y: 300 },
      { x: 200, y: 300 }
    ]
  }, 2000, 1500);
  const flatRoom = fogVisibility.normalizeInteriorZone({
    id: 'room_flat',
    name: 'Bahçe Çardağı',
    manuallyRevealed: false,
    roofElevationFt: 0,
    points: room.points
  }, 2000, 1500);

  // 1. Düz interior sınırları zıplamayı asla engellemez (viewerPositions boş olsa bile!)
  const jumpIntoFlatRoom = movementAbilities.validateJumpDestination({
    startPos: { x: 100, y: 150, size: 50 },
    targetPos: { x: 250, y: 150 },
    maxJumpFt: 25,
    walls: [],
    interiors: [flatRoom],
    viewerPositions: [],
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(jumpIntoFlatRoom.valid, true);
  assert.equal(jumpIntoFlatRoom.targetElevationFt, 0);

  // 2. Açık kapıdan roofElevationFt: 15 odaya yürüyen oyuncu 0 ft iç zeminde kalır (çatıya çıkmaz)
  const doorWall = fogVisibility.normalizeWallSegment({ id: 'door_han', x1: 200, y1: 100, x2: 200, y2: 300, isOpen: true }, 2000, 1500);
  const walkIntoRoom = movementAbilities.validateWalkMovement({
    startPos: { x: 100, y: 150, size: 50 },
    targetPos: { x: 250, y: 150 },
    walls: [doorWall],
    interiors: [room],
    moverAltitudeFt: 0
  });
  assert.equal(walkIntoRoom.valid, true);
  assert.equal(walkIntoRoom.targetElevationFt, 0);
  assert.equal(walkIntoRoom.nextAltitudeFt, 0);

  // 3. Çatıdaki (15 ft) veya üstünden uçan (20 ft) oyuncu kapalı iç mekânı açmaz; içerdeki (0 ft) açar
  const revealedByRoofWalker = fogVisibility.getRevealedInteriorIds([room], [{ x: 275, y: 175, altitude: 15 }]);
  assert.equal(revealedByRoofWalker.has('room_1'), false);
  const revealedByFlyer = fogVisibility.getRevealedInteriorIds([room], [{ x: 275, y: 175, altitude: 20 }]);
  assert.equal(revealedByFlyer.has('room_1'), false);
  const revealedByInsider = fogVisibility.getRevealedInteriorIds([room], [{ x: 275, y: 175, altitude: 0 }]);
  assert.equal(revealedByInsider.has('room_1'), true);

  // 4. Çatıya (15 ft) zıplama: içeride 0 ft'te başka NPC olsa bile kare dolu sayılmaz; dekorasyon (terrain) asla bloke etmez; çatıdaki NPC bloke eder
  const insideNpc = { id: 'npc_in', name: 'Hancı', x: 250, y: 150, size: 50, hp: 10, altitude: 0 };
  const decorObj = { id: 'decor_1', name: 'Masa', x: 250, y: 150, size: 50, hp: 10, altitude: 15, objectType: 'terrain' };
  const roofJumpOk = movementAbilities.validateJumpDestination({
    startPos: { x: 100, y: 150, size: 50 },
    targetPos: { x: 250, y: 150 },
    maxJumpFt: 45, // enhanced_leap ile maxUpFt = 22
    walls: [],
    interiors: [room],
    occupiedTokens: [insideNpc, decorObj],
    moverId: 'p1',
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(roofJumpOk.valid, true);
  assert.equal(roofJumpOk.targetElevationFt, 15);
  assert.equal(roofJumpOk.isOnRoof, true);

  const roofNpc = { id: 'npc_roof', name: 'Gözcü', x: 250, y: 150, size: 50, hp: 10, altitude: 15 };
  const roofOccupied = movementAbilities.validateJumpDestination({
    startPos: { x: 100, y: 150, size: 50 },
    targetPos: { x: 250, y: 150 },
    maxJumpFt: 45,
    walls: [],
    interiors: [room],
    occupiedTokens: [roofNpc],
    moverId: 'p1',
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(roofOccupied.valid, false);
  assert.equal(roofOccupied.reasonCode, 'occupied');
});

test('Elevation Zones: getGroundElevationAt stacking, blockWalkEdge vs ramps, vertical jump limits, downward jump fall risk & elevated flight fall', async () => {
  const pit = fogVisibility.normalizeElevationZone({ id: 'ez_pit', name: 'Çukur', shape: 'rect', x: 200, y: 100, width: 200, height: 200, elevationFt: -10, blockWalkEdge: true });
  const bridge = fogVisibility.normalizeElevationZone({ id: 'ez_bridge', name: 'Köprü', shape: 'rect', x: 250, y: 150, width: 100, height: 100, elevationFt: 10, blockWalkEdge: true });
  const highRock = fogVisibility.normalizeElevationZone({ id: 'ez_high', name: 'Yüksek Kaya', shape: 'rect', x: 450, y: 100, width: 150, height: 150, elevationFt: 15, blockWalkEdge: true });
  const ramp = fogVisibility.normalizeElevationZone({ id: 'ez_ramp', name: 'Rampa', shape: 'rect', x: 100, y: 100, width: 100, height: 100, elevationFt: 10, blockWalkEdge: false });

  const fogObj = { elevationZones: [pit, bridge, highRock, ramp], interiors: [], walls: [] };

  // En yüksek üst üste binen platform seçilir (çukur -10 üstünde köprü +10 -> +10)
  assert.equal(fogVisibility.getGroundElevationAt(50, 50, fogObj), 0);
  assert.equal(fogVisibility.getGroundElevationAt(220, 120, fogObj), -10);
  assert.equal(fogVisibility.getGroundElevationAt(275, 175, fogObj), 10);

  // blockWalkEdge: true -> yürüyerek 0 -> +10 çıkamaz; rampa (blockWalkEdge: false) -> yürüyebilir
  const cliffWalk = movementAbilities.validateWalkMovement({
    startPos: { x: 200, y: 150, size: 50 }, // pit -10 -> bridge +10
    targetPos: { x: 250, y: 150 },
    elevationZones: [pit, bridge]
  });
  assert.equal(cliffWalk.valid, false);
  assert.equal(cliffWalk.reasonCode, 'elevation_blocked');

  const rampWalk = movementAbilities.validateWalkMovement({
    startPos: { x: 0, y: 100, size: 50 },
    targetPos: { x: 100, y: 100 }, // ramp +10
    elevationZones: [ramp]
  });
  assert.equal(rampWalk.valid, true);
  assert.equal(rampWalk.targetElevationFt, 10);
  assert.equal(rampWalk.nextAltitudeFt, 10);

  // Dikey zıplama limiti: normal 15 ft (maxUp 10 ft) -> +15 ft kayaya yetmez (too_high); enhanced_leap (45 ft -> maxUp 22 ft) çıkar!
  const normalJumpFail = movementAbilities.validateJumpDestination({
    startPos: { x: 350, y: 100, size: 50 },
    targetPos: { x: 450, y: 100 },
    maxJumpFt: 15,
    elevationZones: [highRock],
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(normalJumpFail.valid, false);
  assert.equal(normalJumpFail.reasonCode, 'too_high');

  const leapJumpOk = movementAbilities.validateJumpDestination({
    startPos: { x: 350, y: 100, size: 50 },
    targetPos: { x: 450, y: 100 },
    maxJumpFt: 45,
    elevationZones: [highRock],
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(leapJumpOk.valid, true);
  assert.equal(leapJumpOk.nextAltitudeFt, 15);

  // Aşağı zıplama: 10 ft güvenli, 15 ft düşme hasarı riski
  const safeDrop = movementAbilities.validateJumpDestination({
    startPos: { x: 250, y: 150, size: 50 }, // +10 ft köprü üstü
    targetPos: { x: 0, y: 150 },
    maxJumpFt: 30,
    elevationZones: [bridge],
    moverAltitudeFt: 10,
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(safeDrop.valid, true);
  assert.equal(safeDrop.fallDamageRisk, false);

  const riskyDrop = movementAbilities.validateJumpDestination({
    startPos: { x: 450, y: 100, size: 50 }, // +15 ft kaya üstü
    targetPos: { x: 350, y: 100 },
    maxJumpFt: 30,
    elevationZones: [highRock],
    moverAltitudeFt: 15,
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(riskyDrop.valid, true);
  assert.equal(riskyDrop.fallDamageRisk, true);
  assert.equal(riskyDrop.fallDamageAltitudeFt, 15);

  // Havadan yükseltili balkona düşme (resolveFallingFromFlight): 35 ft'ten +15 ft balkona düşünce 20 ft (2d6) hasar alıp 15 ft'e konar!
  const { state, combatEngine, connectFakeSocket } = createHarness();
  connectFakeSocket('p_fall');
  state.fogState = fogVisibility.normalizeFogState({ elevationZones: [highRock] }, 2000, 1500);
  state.players['p_fall'] = {
    id: 'p_fall',
    role: 'player',
    x: 475,
    y: 125,
    size: 50,
    altitude: 35,
    activeEffects: [],
    character: { id: 'c_fall', name: 'Wyll', str: 10, ac: 14, current_hp: 30, max_hp: 30, altitude: 35, activeEffects: [] }
  };
  const fallRes = await combatEngine.resolveFallingFromFlight('character', 'c_fall', {
    reason: 'Odak kırıldı',
    rollFn: () => 4
  });
  assert.equal(fallRes.fell, true);
  assert.equal(fallRes.groundElevationFt, 15);
  assert.equal(fallRes.fallHeightFt, 20);
  assert.equal(fallRes.diceCount, 2);
  assert.equal(fallRes.finalDamage, 8);
  assert.equal(state.players['p_fall'].altitude, 15);
  assert.equal(state.players['p_fall'].character.current_hp, 22);

  // Balkonun kendisinde (altitude: 15 === groundElevationFt: 15) dururken tekrar düşmez!
  const noFallOnPlatform = movementAbilities.shouldFallFromFlight({
    altitude: 15,
    groundElevationFt: 15,
    entity: state.players['p_fall'].character,
    activeEffects: []
  });
  assert.equal(noFallOnPlatform.shouldFall, false);
});

test('Socket Integration & BG3 High Ground (+2) / Low Ground (-2) in preview and /api/combat/attack', async () => {
  const { emitted, state, persistence, combatEngine, connectFakeSocket } = createHarness();
  const dmSock = connectFakeSocket('dm_elev');
  const pSock = connectFakeSocket('p_elev');

  const wall = fogVisibility.normalizeWallSegment({ id: 'w_sep', x1: 200, y1: 0, x2: 200, y2: 300 }, 2000, 1500);
  const balcony = fogVisibility.normalizeElevationZone({ id: 'ez_balc', name: 'Balkon', shape: 'rect', x: 50, y: 200, width: 100, height: 100, elevationFt: 15, blockWalkEdge: true });
  state.fogState = fogVisibility.normalizeFogState({ walls: [wall], elevationZones: [balcony] }, 2000, 1500);
  state.mapGridSettings = { enabled: true, size: 50, snapToGrid: true };

  state.players['dm_elev'] = { id: 'dm_elev', role: 'dm' };
  state.players['p_elev'] = {
    id: 'p_elev',
    role: 'player',
    x: 50,
    y: 100,
    committedX: 50,
    committedY: 100,
    altitude: 0,
    size: 50,
    activeEffects: [],
    character: { id: 'c_elev', name: 'Astarion', str: 10, dex: 16, level: 5, speed: 30, ac: 15, current_hp: 40, max_hp: 40, altitude: 0 }
  };
  state.markers['gob_low'] = {
    id: 'gob_low',
    name: 'Goblin Okçu',
    isMarker: true,
    x: 350,
    y: 100,
    altitude: 0,
    size: 50,
    hp: 30,
    maxHp: 30,
    ac: 14,
    dex: 14,
    level: 1,
    activeEffects: []
  };

  // Oyuncu duvardan yürüyemez
  pSock.sockEmitted.length = 0;
  await pSock.trigger('playerMovement', { id: 'p_elev', x: 250, y: 100, drop: true });
  assert.equal(state.players['p_elev'].x, 50);
  assert.ok(pSock.sockEmitted.some(e => e.ev === 'turnResourceError' && /Wall/i.test(e.payload.message)));

  // Oyuncu +15 ft balkona yürüyerek çıkamaz (blockWalkEdge: true)
  pSock.sockEmitted.length = 0;
  await pSock.trigger('playerMovement', { id: 'p_elev', x: 50, y: 200, drop: true });
  assert.equal(state.players['p_elev'].y, 100);
  assert.ok(pSock.sockEmitted.some(e => e.ev === 'turnResourceError' && /High Platform|Elevated/i.test(e.payload.message)));

  // DM Override ile oyuncuyu +15 ft balkona taşıyabilir -> altitude otomatik 15 olur!
  await dmSock.trigger('playerMovement', { id: 'p_elev', x: 50, y: 200, drop: true, dmFreeMove: true });
  assert.equal(state.players['p_elev'].y, 200);
  assert.equal(state.players['p_elev'].altitude, 15);

  // Combat Preview: Yüksek Zemin (+2) vs Düz (0) vs Alçak Zemin (-2)
  const rangedBow = { name: 'Uzun Yay', attackType: 'physical', deliveryType: 'projectile', stat: 'DEX', rangeNormal: 12, rangeLong: 24, physicalDamageType: 'piercing' };
  const prevHigh = combatPreview.computeActionPreview({
    attacker: state.players['p_elev'].character,
    target: state.markers['gob_low'],
    action: rangedBow,
    distanceCells: 6,
    attackerAltitude: 15,
    targetAltitude: 0,
    distanceIs3D: true
  });
  const prevFlat = combatPreview.computeActionPreview({
    attacker: state.players['p_elev'].character,
    target: state.markers['gob_low'],
    action: rangedBow,
    distanceCells: 6,
    attackerAltitude: 0,
    targetAltitude: 0,
    distanceIs3D: true
  });
  const prevLow = combatPreview.computeActionPreview({
    attacker: state.markers['gob_low'],
    target: state.players['p_elev'].character,
    action: rangedBow,
    distanceCells: 6,
    attackerAltitude: 0,
    targetAltitude: 15,
    distanceIs3D: true
  });
  assert.equal(prevHigh.attackBonus - prevFlat.attackBonus, 2);
  assert.ok(prevHigh.chancePct > prevFlat.chancePct);
  assert.ok(prevHigh.subTags.includes('↑ High Ground (+2)'));
  assert.equal(prevLow.elevationModifier.bonus, -2);
  assert.ok(prevLow.subTags.includes('↓ Low Ground (-2)'));

  // Yakın dövüşte High Ground uygulanmaz
  const meleeMod = combatPreview.computeElevationAttackModifier({ isMeleeAttack: true, attackerAltitude: 15, targetAltitude: 0 });
  assert.equal(meleeMod.bonus, 0);

  // /api/combat/attack: Yüksek Zeminden menzilli saldırı +2 bonus ve logBreakdown içinde ↑ Yüksek Zemin +2
  const routes = {};
  const fakeApp = { use: () => {}, get: () => {}, post: (p, fn) => { routes[p] = fn; }, put: () => {}, delete: () => {} };
  registerApiRoutes({ app: fakeApp, express: { json: () => (req, res, next) => next && next() }, axios: {}, io: { emit: () => {} }, supabase: null, state, combatEngine, persistence });
  let apiResBody = null;
  await routes['/api/combat/attack']({
    body: {
      attacker: { type: 'character', id: 'c_elev' },
      target: { type: 'marker', id: 'gob_low' },
      actionName: 'Uzun Yay',
      attackType: 'physical',
      deliveryType: 'projectile',
      fixedD20: 10,
      attackerStats: { stat: 16, bonus: 0, level: 5 }, // mod +3, prof +3 = +6; +2 high ground = +8
      targetAC: 14,
      physical: { dice: { d8: 1 }, bonus: 3, damageType: 'piercing' }
    }
  }, { status() { return this; }, json(o) { apiResBody = o; return o; } });
  assert.equal(apiResBody.attacks[0].modifiedRoll, 18);
  assert.ok(apiResBody.attacks[0].logDetails.rollBreakdown.includes('High Ground (+2)'));

  // Saved Maps normalizeSavedMapRecord + persistence uyumu (legacy tablolara dokunmaz)
  const savedRec = normalizeSavedMapRecord({
    id: 'map_elev_1',
    name: 'Kule Savaşı',
    walls: [wall],
    interiors: [{ id: 'i1', name: 'Kule', points: [{ x: 10, y: 10 }, { x: 110, y: 10 }, { x: 110, y: 110 }, { x: 10, y: 110 }], roofElevationFt: 20 }],
    elevationZones: [balcony],
    ref_width: 2000,
    ref_height: 1500
  });
  assert.equal(savedRec.elevationZones.length, 1);
  assert.equal(savedRec.grid_settings._elevationZones.length, 1);
  assert.equal(savedRec.interiors[0].roofElevationFt, 20);

  const fogSrc = fs.readFileSync(path.join(__dirname, '..', 'lib', 'fog-visibility.js'), 'utf8');
  const persistSrc = fs.readFileSync(path.join(__dirname, '..', 'server', 'persistence.js'), 'utf8');
  assert.equal(/public\.characters|token_presets/.test(fogSrc), false);
  assert.equal(/from\(['"]characters['"]\)|from\(['"]token_presets['"]\)/.test(persistSrc), false);
});

test('Regression: DM token context menu initializes activeEffects before flight controls check (no TDZ ReferenceError)', () => {
  const ctxSrc = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'client', 'context-batch-ui.js'), 'utf8');
  const fnStart = ctxSrc.indexOf('function openUniversalTokenContextMenu');
  assert.ok(fnStart >= 0);
  const fnBody = ctxSrc.slice(fnStart, ctxSrc.indexOf('\nfunction ', fnStart + 1));
  const declIdx = fnBody.indexOf('const activeEffects = getTokenEffectsForContextMenu(tokenData)');
  const useIdx = fnBody.indexOf('activeEffects.some(');
  assert.ok(declIdx > 0, 'activeEffects declaration must exist');
  assert.ok(useIdx > declIdx, 'activeEffects must be declared before flight controls use');
});
