const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const { parse } = require('url');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const axios = require('axios');
const http = require('http');
const { Server } = require('socket.io');
const { createClient } = require('@supabase/supabase-js');
const next = require('next');

const {
  BACKUP_INTERVAL_MS,
  MAP_STATE_ID,
  DISABLE_AUTO_BACKUP,
  createServerState,
  cleanupSessionCache,
  autoMigrateCharacterSpellSlots
} = require('./server/state');
const { createPresetsManager } = require('./server/presets');
const { createPersistenceManager } = require('./server/persistence');
const { createCombatEngine } = require('./server/combat-engine');
const { registerApiRoutes } = require('./server/routes/api');
const { registerSocketHandlers } = require('./server/socket-handlers');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const dev = process.env.NODE_ENV !== 'production';
const nextApp = next({ dev, dir: __dirname });
const handle = nextApp.getRequestHandler();

// === SUPABASE KURULUMU ===
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://fjcnaofzetkoxuyrwfpw.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_oAFX73DbfClKaQVXg8-GSw_qbVX6bWk';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// === PAYLAŞILAN DURUM VE MODÜLLER ===
const state = createServerState();
const persistence = createPersistenceManager({ supabase, state });
const presets = createPresetsManager({ supabase, state });
const combatEngine = createCombatEngine({ io, supabase, state, persistence });

const FALLBACK_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#1e1b2e"/><path d="M32 10 L46 32 L32 54 L18 32 Z" fill="#a855f7" opacity="0.88"/><path d="M32 18 L40 32 L32 46 L24 32 Z" fill="#f3e8ff"/></svg>';
const COMPRESSIBLE_CT_RE = /^(?:text\/|application\/(?:javascript|ecmascript|json|xml)|image\/svg\+xml)/i;

function createGzipCompressionMiddleware() {
  return function gzipCompressionMiddleware(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'POST') return next();
    if (req.url && req.url.startsWith('/_next/')) return next();
    if (req.headers['range']) return next();
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (!/\bgzip\b/i.test(acceptEnc)) return next();

    const origWriteHead = res.writeHead.bind(res);
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    let decided = false;
    let compressing = false;
    let gzipStream = null;
    let downstreamBlocked = false;
    let endCb = null;

    const decideAndInit = () => {
      if (decided) return;
      decided = true;
      if (res.statusCode === 204 || res.statusCode === 304 || res.statusCode === 206) return;
      if (res.getHeader('content-encoding')) return;
      const ct = String(res.getHeader('content-type') || '');
      if (!COMPRESSIBLE_CT_RE.test(ct)) return;

      compressing = true;
      res.removeHeader('content-length');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');

      gzipStream = zlib.createGzip({ level: 6 });
      gzipStream.on('drain', () => {
        if (!downstreamBlocked) res.emit('drain');
      });
      gzipStream.on('data', (chunk) => {
        if (origWrite(chunk) === false && gzipStream) {
          downstreamBlocked = true;
          gzipStream.pause();
          res.once('drain', () => {
            downstreamBlocked = false;
            if (gzipStream) gzipStream.resume();
          });
        }
      });
      gzipStream.on('error', () => {
        try { origEnd(); } catch (_) {}
      });
      gzipStream.on('end', () => {
        if (typeof endCb === 'function') origEnd(endCb);
        else origEnd();
      });
      res.once('close', () => {
        if (gzipStream && !gzipStream.destroyed) gzipStream.destroy();
      });
    };

    res.writeHead = function (statusCode, reasonPhrase, headersObj) {
      let hdrs = headersObj;
      let reason = reasonPhrase;
      if (typeof reasonPhrase === 'object' && reasonPhrase !== null) {
        hdrs = reasonPhrase;
        reason = undefined;
      }
      if (hdrs && typeof hdrs === 'object') {
        for (const [k, v] of Object.entries(hdrs)) {
          if (v !== undefined) res.setHeader(k, v);
        }
      }
      res.statusCode = statusCode;
      decideAndInit();
      return typeof reason === 'string'
        ? origWriteHead(statusCode, reason)
        : origWriteHead(statusCode);
    };

    res.write = function (chunk, encoding, cb) {
      if (!decided) decideAndInit();
      if (!compressing) return origWrite(chunk, encoding, cb);
      return gzipStream.write(chunk, encoding, cb);
    };

    res.end = function (chunk, encoding, cb) {
      if (typeof chunk === 'function') {
        cb = chunk;
        chunk = undefined;
        encoding = undefined;
      } else if (typeof encoding === 'function') {
        cb = encoding;
        encoding = undefined;
      }
      if (!decided) decideAndInit();
      if (!compressing) return origEnd(chunk, encoding, cb);
      endCb = cb || null;
      if (chunk !== undefined) {
        gzipStream.end(chunk, encoding);
      } else {
        gzipStream.end();
      }
      return res;
    };

    next();
  };
}

// === MIDDLEWARE & ROTALAR ===
app.use(createGzipCompressionMiddleware());
app.get('/index.html', (req, res) => res.redirect('/'));
app.get('/gallery.html', (req, res) => res.redirect('/gallery'));
app.get('/game.html', (req, res) => res.redirect('/game'));
app.get('/game', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'public', 'game.html'));
});

app.use('/icons', express.static(path.join(__dirname, 'public', 'icons'), {
  maxAge: '7d',
  immutable: true,
  fallthrough: true
}));
// Eksik ikon isteklerini Next.js _not-found router'ına düşürmeden hafif SVG fallback ile kapat
app.use('/icons', (req, res) => {
  res.status(200)
    .type('image/svg+xml')
    .setHeader('Cache-Control', 'public, max-age=86400')
    .send(FALLBACK_ICON_SVG);
});

app.use('/css', express.static(path.join(__dirname, 'public', 'css'), { maxAge: '1h' }));
app.use('/js', express.static(path.join(__dirname, 'public', 'js'), { maxAge: '1h' }));
app.use(express.static(path.join(__dirname, 'public'), { index: false, maxAge: '10m' }));

const sharedJsOpts = { headers: { 'Cache-Control': 'public, max-age=3600' } };
app.get('/js/fog-visibility.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'fog-visibility.js'), sharedJsOpts);
});
app.get('/js/action-economy.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'action-economy.js'), sharedJsOpts);
});
app.get('/js/conditions.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'conditions.js'), sharedJsOpts);
});
app.get('/js/death-saves-rest.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'death-saves-rest.js'), sharedJsOpts);
});
app.get('/js/item-effects.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'item-effects.js'), sharedJsOpts);
});
app.get('/js/reactions.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'reactions.js'), sharedJsOpts);
});
app.get('/js/content-importer.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'content-importer.js'), sharedJsOpts);
});
app.get('/js/ui-helpers.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'ui-helpers.js'), sharedJsOpts);
});
app.get('/js/combat-preview.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'combat-preview.js'), sharedJsOpts);
});
app.get('/js/movement-abilities.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'movement-abilities.js'), sharedJsOpts);
});
app.get('/js/surfaces.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'surfaces.js'), sharedJsOpts);
});
app.get('/js/consumables.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'lib', 'consumables.js'), sharedJsOpts);
});
app.use(express.json({ limit: '10mb' }));

app.get('/ping', (req, res) => {
  res.status(200).send('pong');
});

registerApiRoutes({ app, express, axios, io, supabase, state, combatEngine, persistence });
registerSocketHandlers({ io, supabase, state, combatEngine, persistence, presets });

// Periyodik görevler
if (!DISABLE_AUTO_BACKUP) {
  setInterval(persistence.backupMapState, BACKUP_INTERVAL_MS);
} else {
  console.log('[Bilgi] Otomatik harita yedeklemesi (DISABLE_AUTO_BACKUP=true) devre dışı bırakıldı.');
}
setInterval(() => cleanupSessionCache(state), 60 * 60 * 1000);

const PORT = process.env.PORT || 3000;

// Sunucu başlamadan önce durumları ve Next.js'i hazırla
Promise.all([
  nextApp.prepare(),
  persistence.restoreMapState(),
  persistence.restoreSavedMaps(),
  presets.restoreAttackPresets(),
  presets.restoreStatusPresets(),
  presets.restoreTokenPresets(),
  presets.restoreBg3Items(),
  autoMigrateCharacterSpellSlots(supabase)
]).then(() => {
  app.all('{*path}', (req, res) => {
    const parsedUrl = parse(req.url, true);
    return handle(req, res, parsedUrl);
  });

  server.listen(PORT, () => {
    const modeLabel = MAP_STATE_ID === 1
      ? 'CANLI OYUN (Canlı Harita Slotu #1)'
      : `GELİŞTİRME / TEST (Harita Slotu #${MAP_STATE_ID})`;
    console.log(`Sunucu ${PORT} portunda aktif! [${modeLabel}]`);
    console.log(`Yerel adres: http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Sunucu başlatılırken kritik hata:', err);
});

// Sunucu kapatılırken son harita durumunu yedekle
let isShuttingDown = false;
async function gracefulShutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  if (typeof persistence.flushBg3CharacterUpdates === 'function') {
    await persistence.flushBg3CharacterUpdates();
  }
  if (!DISABLE_AUTO_BACKUP) {
    console.log('\n[Kapanış] Son harita durumu Supabase\'e yedekleniyor...');
    await persistence.backupMapState({ immediate: true });
  }
  process.exit(0);
}
process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);
