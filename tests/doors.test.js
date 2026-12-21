const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const fogVisibility = require('../lib/fog-visibility');
const movementAbilities = require('../lib/movement-abilities');
const conditions = require('../lib/conditions');
const { createServerState } = require('../server/state');
const { createPersistenceManager, normalizeSavedMapRecord } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { registerSocketHandlers } = require('../server/socket-handlers');
const presets = require('../data/bg3-presets');

function createHarness() {
  const emitted = [];
  const sockEmitsById = new Map();
  const io = {
    emit(ev, payload) { emitted.push({ ev, payload }); },
    to(sid) {
      return {
        emit(ev, payload) {
          if (!sockEmitsById.has(sid)) sockEmitsById.set(sid, []);
          sockEmitsById.get(sid).push({ ev, payload });
        }
      };
    }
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
    sockEmitsById.set(socketId, sockEmitted);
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

  return { emitted, sockEmitsById, state, persistence, combatEngine, connectFakeSocket };
}

test('Doors: Smart wall splitting (3 parts), short wall conversion, corner clamping & <5px micro-remnant prevention', () => {
  const longWall = fogVisibility.normalizeWallSegment({ id: 'w_long', x1: 100, y1: 200, x2: 400, y2: 200 }, 2000, 1500);
  const shortWall = fogVisibility.normalizeWallSegment({ id: 'w_short', x1: 100, y1: 400, x2: 160, y2: 400 }, 2000, 1500);

  // 1. Uzun duvar (300px) ortadan tıklanınca [duvar 125px] - [kapı 50px] - [duvar 125px] olarak 3 parçaya bölünür
  const midSplit = fogVisibility.insertDoorOnWallSegment([longWall], 'w_long', { x: 250, y: 200 }, { gridSize: 50 });
  assert.equal(midSplit.changed, true);
  assert.equal(midSplit.split, true);
  assert.equal(midSplit.walls.length, 3);
  assert.equal(midSplit.walls[0].isDoor, false);
  assert.equal(Math.round(midSplit.walls[0].x2 - midSplit.walls[0].x1), 125);
  assert.equal(midSplit.walls[1].isDoor, true);
  assert.equal(midSplit.walls[1].isOpen, false);
  assert.equal(midSplit.walls[1].isLocked, false);
  assert.equal(Math.round(midSplit.walls[1].x2 - midSplit.walls[1].x1), 50);
  assert.equal(midSplit.walls[2].isDoor, false);
  assert.equal(Math.round(midSplit.walls[2].x2 - midSplit.walls[2].x1), 125);

  // 2. Kısa duvar (60px <= 1.5*50) doğrudan kapıya dönüşür
  const shortConv = fogVisibility.insertDoorOnWallSegment([shortWall], 'w_short', { x: 130, y: 400 }, { gridSize: 50 });
  assert.equal(shortConv.changed, true);
  assert.equal(shortConv.split, false);
  assert.equal(shortConv.walls.length, 1);
  assert.equal(shortConv.walls[0].isDoor, true);
  assert.equal(shortConv.walls[0].isOpen, false);

  // 3. Köşe/uç sınır koruması: sol uca çok yakın tıklama (x=102 veya x=128 -> <5px artık oluşacak)
  const nearStart = fogVisibility.insertDoorOnWallSegment([longWall], 'w_long', { x: 128, y: 200 }, { gridSize: 50 });
  assert.equal(nearStart.walls.length, 2);
  assert.equal(nearStart.walls[0].isDoor, true);
  assert.equal(nearStart.walls[0].x1, 100);
  assert.equal(nearStart.walls[0].x2, 150);
  assert.equal(nearStart.walls[1].isDoor, false);
  assert.equal(nearStart.walls[1].x1, 150);
  assert.equal(nearStart.walls[1].x2, 400);
  nearStart.walls.forEach(seg => {
    assert.ok(Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1) >= 5);
  });

  const nearEnd = fogVisibility.insertDoorOnWallSegment([longWall], 'w_long', { x: 398, y: 200 }, { gridSize: 50 });
  assert.equal(nearEnd.walls.length, 2);
  assert.equal(nearEnd.walls[0].isDoor, false);
  assert.equal(nearEnd.walls[0].x1, 100);
  assert.equal(nearEnd.walls[0].x2, 350);
  assert.equal(nearEnd.walls[1].isDoor, true);
  assert.equal(nearEnd.walls[1].x1, 350);
  assert.equal(nearEnd.walls[1].x2, 400);
  nearEnd.walls.forEach(seg => {
    assert.ok(Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1) >= 5);
  });

  // 4. Legacy isOpen:true normalize edilince isDoor:true olur; isLocked:true ise isOpen otomatik false kalır
  const legacyOpen = fogVisibility.normalizeWallSegment({ id: 'w_leg', x1: 0, y1: 0, x2: 50, y2: 0, isOpen: true });
  assert.equal(legacyOpen.isDoor, true);
  assert.equal(legacyOpen.isOpen, true);

  const lockedNorm = fogVisibility.normalizeWallSegment({ id: 'w_lock', x1: 0, y1: 0, x2: 50, y2: 0, isDoor: true, isOpen: true, isLocked: true });
  assert.equal(lockedNorm.isDoor, true);
  assert.equal(lockedNorm.isLocked, true);
  assert.equal(lockedNorm.isOpen, false);
});

test('Doors: Closed door blocks Walk, Jump, LoS & LoE; Open door permits all four', () => {
  const closedDoor = fogVisibility.normalizeWallSegment({ id: 'd1', x1: 150, y1: 50, x2: 150, y2: 150, isDoor: true, isOpen: false });
  const openDoor = fogVisibility.normalizeWallSegment({ id: 'd1', x1: 150, y1: 50, x2: 150, y2: 150, isDoor: true, isOpen: true });
  const viewers = [{ id: 'p1', x: 75, y: 100, visionRange: 6 }];

  assert.equal(movementAbilities.validateWalkMovement({ startPos: { x: 50, y: 75, size: 50 }, targetPos: { x: 200, y: 75 }, walls: [closedDoor] }).valid, false);
  assert.equal(movementAbilities.validateJumpDestination({ startPos: { x: 50, y: 75, size: 50 }, targetPos: { x: 200, y: 75 }, maxJumpFt: 25, walls: [closedDoor] }).valid, false);
  assert.equal(fogVisibility.hasLineOfSight(75, 100, 225, 100, [closedDoor], [], viewers), false);
  assert.equal(fogVisibility.hasLineOfEffect(75, 100, 225, 100, [closedDoor], [], viewers), false);
  assert.equal(fogVisibility.isPointVisibleToViewers(225, 100, viewers, [closedDoor], [], 50), false);

  assert.equal(movementAbilities.validateWalkMovement({ startPos: { x: 50, y: 75, size: 50 }, targetPos: { x: 200, y: 75 }, walls: [openDoor] }).valid, true);
  assert.equal(movementAbilities.validateJumpDestination({ startPos: { x: 50, y: 75, size: 50 }, targetPos: { x: 200, y: 75 }, maxJumpFt: 25, walls: [openDoor] }).valid, true);
  assert.equal(fogVisibility.hasLineOfSight(75, 100, 225, 100, [openDoor], [], viewers), true);
  assert.equal(fogVisibility.hasLineOfEffect(75, 100, 225, 100, [openDoor], [], viewers), true);
  assert.equal(fogVisibility.isPointVisibleToViewers(225, 100, viewers, [openDoor], [], 50), true);
});

test('Doors Socket toggleDoor: proximity, altitude band, incapacitation, DM lock/auto-close & server isLocked spoiler masking', async () => {
  const { emitted, sockEmitsById, state, connectFakeSocket } = createHarness();
  const dmSock = connectFakeSocket('dm_door');
  const pSock = connectFakeSocket('p_door');

  const door = fogVisibility.normalizeWallSegment({
    id: 'door_main',
    x1: 200,
    y1: 100,
    x2: 200,
    y2: 150,
    isDoor: true,
    isOpen: false,
    isLocked: false
  }, 2000, 1500);
  state.fogState = fogVisibility.normalizeFogState({ enabled: true, walls: [door] }, 2000, 1500);
  state.mapGridSettings = { enabled: true, size: 50, snapToGrid: true };
  state.combatState.active = true;
  state.combatState.combatants = [];

  state.players['dm_door'] = { id: 'dm_door', role: 'dm' };
  state.players['p_door'] = {
    id: 'p_door',
    role: 'player',
    x: 150, // merkez (175, 125) -> kapıya (200, 125) 25px = 0.5 kare (<= 1.5 kare)
    y: 100,
    size: 50,
    altitude: 0,
    activeEffects: [],
    character: { id: 'c_door', name: 'Shadowheart', current_hp: 24, max_hp: 24, altitude: 0 }
  };

  // 1. Yakındaki sağlıklı oyuncu kilitsiz kapıyı açar + combat log düşer
  emitted.length = 0;
  await pSock.trigger('toggleDoor', { wallId: 'door_main', action: 'toggle_open', tokenId: 'p_door' });
  assert.equal(state.fogState.walls[0].isOpen, true);
  assert.ok(emitted.some(e => e.ev === 'combatLogEntry' && e.payload.summary.includes('Shadowheart') && e.payload.summary.includes('opened')));

  // 2. Oyuncu 2 kare (100px > 75px) uzağa gidince sunucu reddeder
  state.players['p_door'].x = 50; // merkez 75 -> mesafe 125px (2.5 kare)
  pSock.sockEmitted.length = 0;
  await pSock.trigger('toggleDoor', { wallId: 'door_main', action: 'toggle_open' });
  assert.equal(state.fogState.walls[0].isOpen, true); // değişmedi
  assert.ok(pSock.sockEmitted.some(e => e.ev === 'doorActionFeedback' && e.payload.reasonCode === 'too_far'));

  // 3. Oyuncu farklı irtifadayken (15 ft balkonda, kapı 0 ft) sunucu reddeder
  state.players['p_door'].x = 150;
  state.players['p_door'].altitude = 15;
  state.players['p_door'].character.altitude = 15;
  pSock.sockEmitted.length = 0;
  await pSock.trigger('toggleDoor', { wallId: 'door_main', action: 'toggle_open' });
  assert.equal(state.fogState.walls[0].isOpen, true);
  assert.ok(pSock.sockEmitted.some(e => e.ev === 'doorActionFeedback' && e.payload.reasonCode === 'altitude_mismatch'));

  // 4. Oyuncu unconscious/paralyzed durumundayken sunucu reddeder
  state.players['p_door'].altitude = 0;
  state.players['p_door'].character.altitude = 0;
  state.players['p_door'].activeEffects = [conditions.createConditionInstance({ key: 'paralyzed', duration: 2 })];
  pSock.sockEmitted.length = 0;
  await pSock.trigger('toggleDoor', { wallId: 'door_main', action: 'toggle_open' });
  assert.equal(state.fogState.walls[0].isOpen, true);
  assert.ok(pSock.sockEmitted.some(e => e.ev === 'doorActionFeedback' && e.payload.reasonCode === 'incapacitated'));
  state.players['p_door'].activeEffects = [];

  // 5. DM açık kapıyı uzaktan kilitler -> kapı otomatik kapanır + DM gerçek isLocked:true görür ama oyuncu soketi maskeli isLocked:false alır!
  dmSock.sockEmitted.length = 0;
  pSock.sockEmitted.length = 0;
  emitted.length = 0;
  await dmSock.trigger('toggleDoor', { wallId: 'door_main', action: 'toggle_lock' });
  assert.equal(state.fogState.walls[0].isLocked, true);
  assert.equal(state.fogState.walls[0].isOpen, false);

  const dmFog = sockEmitsById.get('dm_door').find(e => e.ev === 'fogStateUpdated');
  const dmDoorEv = sockEmitsById.get('dm_door').find(e => e.ev === 'doorStateUpdated');
  assert.equal(dmFog.payload.walls[0].isLocked, true);
  assert.equal(dmDoorEv.payload.isLocked, true);

  const playerFog = sockEmitsById.get('p_door').find(e => e.ev === 'fogStateUpdated');
  const playerDoorEv = sockEmitsById.get('p_door').find(e => e.ev === 'doorStateUpdated');
  const publicFog = emitted.find(e => e.ev === 'fogStateUpdated');
  assert.equal(playerFog.payload.walls[0].isLocked, false);
  assert.equal(playerDoorEv.payload.isLocked, false);
  assert.equal(publicFog.payload.walls[0].isLocked, false);

  // 6. Kilitli kapıyı oyuncu tıklayınca sunucu doorActionFeedback(locked) ile reddeder
  pSock.sockEmitted.length = 0;
  await pSock.trigger('toggleDoor', { wallId: 'door_main', action: 'toggle_open' });
  assert.equal(state.fogState.walls[0].isOpen, false);
  assert.ok(pSock.sockEmitted.some(e => e.ev === 'doorActionFeedback' && e.payload.reasonCode === 'locked'));

  // 7. DM kilitli kapıyı açınca kilit açılır ve kapı açılır
  await dmSock.trigger('toggleDoor', { wallId: 'door_main', action: 'toggle_open' });
  assert.equal(state.fogState.walls[0].isOpen, true);
  assert.equal(state.fogState.walls[0].isLocked, false);
});

test('Doors Persistence & Legacy Supabase Protection', () => {
  const saved = normalizeSavedMapRecord({
    id: 'map_door_test',
    name: 'Zindan Kapıları',
    walls: [
      { id: 'd_save', x1: 100, y1: 100, x2: 150, y2: 100, isDoor: true, isOpen: false, isLocked: true }
    ],
    ref_width: 2000,
    ref_height: 1500
  });
  assert.equal(saved.walls[0].isDoor, true);
  assert.equal(saved.walls[0].isOpen, false);
  assert.equal(saved.walls[0].isLocked, true);

  const fogSrc = fs.readFileSync(path.join(__dirname, '..', 'lib', 'fog-visibility.js'), 'utf8');
  const sockSrc = fs.readFileSync(path.join(__dirname, '..', 'server', 'socket-handlers.js'), 'utf8');
  assert.equal(/public\.characters|token_presets/.test(fogSrc), false);
  assert.equal(/from\(['"]characters['"]\)|from\(['"]token_presets['"]\)/.test(sockSrc), false);
});
