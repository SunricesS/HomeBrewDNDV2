const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn, execSync } = require('child_process');
const axios = require('axios');

const ROOT_DIR = path.resolve(__dirname, '..');
const BIN_DIR = path.join(ROOT_DIR, '.cloudflared');
const BIN_PATH = path.join(BIN_DIR, process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
const PORT = process.env.PORT || 3000;
const isDev = process.argv.includes('--dev');
const isProd = !isDev;
const forceBuild = process.argv.includes('--build');

const CLOUDFLARED_WIN_URL = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe';

let serverProc = null;
let tunnelProc = null;
let isShuttingDown = false;

/**
 * Sistemde veya .cloudflared klasöründe cloudflared binary'si var mı kontrol eder,
 * yoksa GitHub üzerinden otomatik indirir.
 */
async function ensureCloudflared() {
  // 1. Önce yerel .cloudflared klasörüne bak
  if (fs.existsSync(BIN_PATH)) {
    return BIN_PATH;
  }

  // 2. Sistem PATH'inde kurulu mu kontrol et
  try {
    execSync('cloudflared --version', { stdio: 'ignore' });
    return 'cloudflared';
  } catch {
    // Sistemde kurulu değil, yerel klasöre indir
  }

  console.log('============================================================');
  console.log('⏳ Cloudflare Tunnel (cloudflared) ilk kez indiriliyor...');
  console.log('   (Bu işlem yalnızca ilk çalıştırmada bir kez yapılır)');
  console.log('============================================================');

  if (!fs.existsSync(BIN_DIR)) {
    fs.mkdirSync(BIN_DIR, { recursive: true });
  }

  const response = await axios({
    method: 'GET',
    url: CLOUDFLARED_WIN_URL,
    responseType: 'stream',
    maxRedirects: 5
  });

  const totalLength = parseInt(response.headers['content-length'] || '0', 10);
  let downloaded = 0;
  let lastPercent = -1;

  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(BIN_PATH);
    response.data.on('data', (chunk) => {
      downloaded += chunk.length;
      if (totalLength > 0) {
        const percent = Math.floor((downloaded / totalLength) * 100);
        if (percent !== lastPercent && percent % 10 === 0) {
          lastPercent = percent;
          process.stdout.write(`\r📥 İndiriliyor: %${percent} (${(downloaded / 1024 / 1024).toFixed(1)} MB)`);
        }
      }
    });
    response.data.pipe(writer);
    writer.on('finish', resolve);
    writer.on('error', reject);
  });

  console.log('\n✅ cloudflared başarıyla indirildi!\n');
  return BIN_PATH;
}

/**
 * Sunucunun /ping rotasından yanıt gelene kadar bekler
 */
function waitForServerReady(port, timeoutMs = 90000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(`http://localhost:${port}/ping`, (res) => {
        if (res.statusCode === 200) {
          resolve();
        } else {
          retry();
        }
      });
      req.on('error', retry);
      req.setTimeout(1500, () => {
        req.destroy();
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        reject(new Error('Sunucu başlatma zaman aşımına uğradı.'));
      } else {
        setTimeout(check, 1000);
      }
    };

    check();
  });
}

/**
 * Windows panosuna (clipboard) metin kopyalar
 */
function copyToClipboard(text) {
  if (process.platform !== 'win32') return false;
  try {
    const proc = spawn('clip');
    proc.stdin.write(text);
    proc.stdin.end();
    return true;
  } catch {
    return false;
  }
}

function getLatestMtimeMs(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  let maxMtime = 0;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const subMtime = getLatestMtimeMs(full);
      if (subMtime > maxMtime) maxMtime = subMtime;
    } else if (entry.isFile()) {
      const st = fs.statSync(full);
      if (st.mtimeMs > maxMtime) maxMtime = st.mtimeMs;
    }
  }
  return maxMtime;
}

function ensureProductionBuild() {
  if (isDev) return;
  const buildIdPath = path.join(ROOT_DIR, '.next', 'BUILD_ID');
  const tailwindCssPath = path.join(ROOT_DIR, 'public', 'css', 'tailwind.css');

  let needsBuild = forceBuild || !fs.existsSync(buildIdPath) || !fs.existsSync(tailwindCssPath);
  if (!needsBuild) {
    const buildMtime = fs.statSync(buildIdPath).mtimeMs;
    const appMtime = getLatestMtimeMs(path.join(ROOT_DIR, 'app'));
    const cfgFiles = ['tailwind.config.js', 'next.config.mjs', 'next.config.js']
      .map(f => path.join(ROOT_DIR, f))
      .filter(f => fs.existsSync(f))
      .reduce((mx, f) => Math.max(mx, fs.statSync(f).mtimeMs), 0);
    if (Math.max(appMtime, cfgFiles) > buildMtime) {
      needsBuild = true;
    }
  }

  if (needsBuild) {
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    console.log('🔨 Next.js & Tailwind CSS üretim derlemesi (build) alınıyor...');
    execSync(`${npmCmd} run build`, { cwd: ROOT_DIR, stdio: 'inherit' });
    console.log('✅ Üretim derlemesi tamamlandı!\n');
  }
}

async function main() {
  try {
    ensureProductionBuild();
    const cloudflaredBin = await ensureCloudflared();

    console.log(`🚀 WebDND Sunucusu başlatılıyor... (${isProd ? 'Production Modu' : 'Geliştirme Modu'})`);
    console.log('   Harita verileri Canlı Kampanya Slotuna (Slot #1) kaydedilecek.\n');

    const env = {
      ...process.env,
      PORT: String(PORT),
      MAP_STATE_ID: process.env.MAP_STATE_ID || '1',
      NODE_ENV: isProd ? 'production' : 'development'
    };

    serverProc = spawn(process.execPath, [path.join(ROOT_DIR, 'server.js')], {
      cwd: ROOT_DIR,
      env,
      stdio: 'inherit'
    });

    serverProc.on('exit', (code) => {
      if (!isShuttingDown) {
        console.log(`\n⚠️ Sunucu kapandı (Kod: ${code}). Tünel sonlandırılıyor...`);
        shutdown();
      }
    });

    // Sunucu hazır olana kadar bekle
    await waitForServerReady(PORT);

    console.log('\n🌐 Cloudflare Tunnel başlatılıyor, paylaşılabilir link oluşturuluyor...');

    tunnelProc = spawn(cloudflaredBin, ['tunnel', '--url', `http://localhost:${PORT}`, '--no-autoupdate'], {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let urlFound = false;
    const handleTunnelOutput = (data) => {
      const text = data.toString();
      if (!urlFound) {
        const match = text.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
        if (match) {
          urlFound = true;
          const publicUrl = match[0];
          const copied = copyToClipboard(publicUrl);

          console.log('\n╔══════════════════════════════════════════════════════════════════════╗');
          console.log('║                 🎲 WEBDND CANLI OYUN LİNKİ HAZIR! 🎲                 ║');
          console.log('╠══════════════════════════════════════════════════════════════════════╣');
          console.log(`║  🌍 Arkadaşlarınız İçin Link:                                        ║`);
          console.log(`║     ${publicUrl.padEnd(65, ' ')}║`);
          console.log('║                                                                      ║');
          console.log(`║  💻 Sizin Yerel Adresiniz (DM):                                      ║`);
          console.log(`║     http://localhost:${String(PORT).padEnd(48, ' ')}║`);
          if (copied) {
            console.log('║                                                                      ║');
            console.log('║  📋 Link otomatik olarak panonuza (Clipboard) kopyalandı!            ║');
            console.log('║     Discord veya WhatsApp\'a doğrudan Ctrl+V ile yapıştırabilirsiniz. ║');
          }
          console.log('╠══════════════════════════════════════════════════════════════════════╣');
          console.log('║  🛑 Oyunu kapatmak için bu pencerede Ctrl+C tuşlarına basın.         ║');
          console.log('╚══════════════════════════════════════════════════════════════════════╝\n');
        }
      }
    };

    tunnelProc.stdout.on('data', handleTunnelOutput);
    tunnelProc.stderr.on('data', handleTunnelOutput);

    tunnelProc.on('exit', (code) => {
      if (!isShuttingDown) {
        console.log(`\n⚠️ Cloudflare Tunnel kapandı (Kod: ${code}).`);
      }
    });

  } catch (err) {
    console.error('\n❌ Başlatma hatası:', err.message);
    shutdown(1);
  }
}

function shutdown(exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log('\n🛑 Oyun sunucusu ve tünel kapatılıyor...');
  if (tunnelProc && !tunnelProc.killed) {
    tunnelProc.kill();
  }
  if (serverProc && !serverProc.killed) {
    serverProc.kill('SIGINT');
    setTimeout(() => {
      process.exit(exitCode);
    }, 1500);
  } else {
    process.exit(exitCode);
  }
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

main();
