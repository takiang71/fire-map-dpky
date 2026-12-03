// build ไฟล์ APK ของแอป Android (Capacitor) — แผน docs/android-app-plan.md เฟส 3/6
// ใช้: node scripts/app_apk.js            (debug: app/android/app/build/outputs/apk/debug/app-debug.apk)
//      node scripts/app_apk.js --www      (สร้าง app/www ใหม่จาก _site ที่มีอยู่ + cap sync ก่อน)
//      node scripts/app_apk.js --release  (assembleRelease เซ็นด้วย app/android/key.properties หรือ env AP_KS_* — เฟส 6 · ไม่มีกุญแจ = หยุด)
//      node scripts/app_apk.js --aab      (bundleRelease → .aab สำหรับ Play Store)
//      --vn 1.0.0                         (versionName เอง · ค่าเริ่มต้น 0.9.<versionCode>) · versionCode = จำนวน commit ของ main (เพิ่มขึ้นเสมอ ติดตั้งทับได้)
// ผล release/aab คัดลอกไป app/dist/FireMapDPKY-<versionName>.apk|.aab (ไม่อยู่ใน git) สำหรับแนบ GitHub Releases
// ปัญหาที่แก้: path ของโปรเจกต์มีอักษรไทย → gradlew.bat อ่าน path เพี้ยน และ Android Gradle Plugin ไม่ยอม build (b.android.com/95744)
//   → subst ไดรฟ์ว่างชั่วคราว (เช่น R:) ชี้ไปที่รากโปรเจกต์ แล้วเรียก Gradle wrapper ด้วย java ตรง ๆ จาก R:\app\android · จบแล้วถอดไดรฟ์ออกเสมอ
// ต้องมี: JAVA_HOME (JDK 21) และ ANDROID_HOME (หรือ %LOCALAPPDATA%\Android\Sdk)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync, spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), APP = path.join(ROOT, 'app');
const aab = process.argv.includes('--aab'), rel = aab || process.argv.includes('--release');
/* รุ่นของแอป (เฟส 6) */
function version() {
  const vc = +execFileSync('git', ['rev-list', '--count', 'HEAD'], { cwd: ROOT }).toString().trim();
  const i = process.argv.indexOf('--vn'), vn = i > 0 ? process.argv[i + 1] : '0.9.' + vc;
  if (!(vc > 0) || !/^[0-9]+[.][0-9]+[.][0-9]+$/.test(vn || '')) throw new Error('versionCode/versionName ผิด: ' + vc + ' ' + vn);
  return { vc, vn };
}
/* มีกุญแจเซ็นไหม (key.properties หรือ env ของ CI) — เนื้อหาไม่ถูกพิมพ์ออกจอ */
function hasKey() {
  const p = path.join(APP, 'android', 'key.properties');
  if (fs.existsSync(p)) { const t = fs.readFileSync(p, 'utf8'); return ['storeFile', 'storePassword', 'keyAlias', 'keyPassword'].every(k => new RegExp('^' + k + '=.+', 'm').test(t)) }
  return ['AP_KS_FILE', 'AP_KS_PASS', 'AP_KEY_ALIAS', 'AP_KEY_PASS'].every(k => process.env[k]);
}

function javaHome() {
  if (process.env.JAVA_HOME && fs.existsSync(path.join(process.env.JAVA_HOME, 'bin', 'java.exe'))) return process.env.JAVA_HOME;
  const d = 'C:\\Program Files\\Microsoft';
  const j = fs.existsSync(d) && fs.readdirSync(d).filter(n => /^jdk-21/.test(n)).sort().pop();
  if (j) return path.join(d, j);
  throw new Error('ไม่พบ JDK 21 — ตั้ง JAVA_HOME หรือติดตั้ง Microsoft.OpenJDK.21');
}
const sdk = process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
const ascii = s => /^[\x20-\x7e]*$/.test(s);
// ไดรฟ์ว่างตัวแรกจาก R ถอยลงไป (ไม่ชนไดรฟ์จริง/ที่ subst ไว้แล้ว)
function freeDrive() {
  for (const L of 'RSTUVWXYQPONM') if (!fs.existsSync(L + ':\\')) return L + ':';
  throw new Error('ไม่มีอักษรไดรฟ์ว่างสำหรับ subst');
}

// ปลั๊กอิน npm ที่ build.gradle ยังไม่รองรับ AGP 9 — แก้ใน node_modules ทุกครั้งก่อน build (ทำซ้ำได้ ไม่เปลี่ยนถ้าแก้แล้ว · npm install ใหม่ก็แก้ให้อีก)
//   @capacitor-community/background-geolocation 1.3.2 (เฟส 4b): proguard-android.txt (AGP 9 เลิกรองรับ) · lintOptions → lint
const PATCH = [['@capacitor-community/background-geolocation/android/build.gradle', [
  ["getDefaultProguardFile('proguard-android.txt')", "getDefaultProguardFile('proguard-android-optimize.txt')"],
  ['    lintOptions {', '    lint {'],
]]];
function patchPlugins(root = APP) {
  const done = [];
  for (const [rel, pairs] of PATCH) {
    const f = path.join(root, 'node_modules', ...rel.split('/'));
    if (!fs.existsSync(f)) continue;
    let s = fs.readFileSync(f, 'utf8'); const s0 = s;
    for (const [a, b] of pairs) s = s.split(a).join(b);
    if (s !== s0) { fs.writeFileSync(f, s); done.push(rel) }
  }
  return done;
}

function main() {
  for (const f of patchPlugins()) console.log('แก้ build.gradle ของปลั๊กอินให้เข้ากับ AGP 9: ' + f);
  if (process.argv.includes('--www')) {
    execFileSync(process.execPath, [path.join(__dirname, 'build_app.js'), '--skip-site'], { stdio: 'inherit' });
    execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['cap', 'sync', 'android'], { cwd: APP, stdio: 'inherit', shell: true });
  }
  const V = version();
  if (rel && !hasKey()) throw new Error('ไม่มีกุญแจเซ็น — สร้าง keystore แล้วเขียน app/android/key.properties (storeFile/storePassword/keyAlias/keyPassword) ตาม docs/arch/android-app.md หัวข้อเฟส 6');
  console.log('รุ่น ' + V.vn + ' (versionCode ' + V.vc + ')' + (rel ? ' · release' + (aab ? ' .aab' : '') : ' · debug'));
  const JH = javaHome();
  if (!fs.existsSync(sdk)) throw new Error('ไม่พบ Android SDK ที่ ' + sdk);
  // local.properties (ไม่อยู่ใน git) บอก Gradle ว่า SDK อยู่ไหน — ใช้ / กัน escape
  fs.writeFileSync(path.join(APP, 'android', 'local.properties'), 'sdk.dir=' + sdk.replace(/\\/g, '/') + '\n');
  let drive = null, base = ROOT;
  if (!ascii(ROOT)) { drive = freeDrive(); execFileSync('subst', [drive, ROOT]); base = drive + '\\' }
  try {
    const dir = path.join(base, 'app', 'android');
    const r = spawnSync(path.join(JH, 'bin', 'java.exe'), ['-Dfile.encoding=UTF-8', '-Duser.language=en', '-Duser.country=US', '-classpath', path.join(dir, 'gradle', 'wrapper', 'gradle-wrapper.jar'),
      'org.gradle.wrapper.GradleWrapperMain', aab ? 'bundleRelease' : rel ? 'assembleRelease' : 'assembleDebug', '-PapVc=' + V.vc, '-PapVn=' + V.vn, '--console=plain'],
      { cwd: dir, stdio: 'inherit', env: { ...process.env, JAVA_HOME: JH, ANDROID_HOME: sdk } });
    if (r.status !== 0) throw new Error('Gradle ล้มเหลว (exit ' + r.status + ')');
  } finally {
    /* หยุด daemon ก่อนถอดไดรฟ์ ไม่งั้น daemon ค้างอ้าง R:\ */
    if (drive) { try { spawnSync(path.join(JH, 'bin', 'java.exe'), ['-classpath', path.join(drive + '\\', 'app', 'android', 'gradle', 'wrapper', 'gradle-wrapper.jar'), 'org.gradle.wrapper.GradleWrapperMain', '--stop'], { cwd: path.join(drive + '\\', 'app', 'android'), stdio: 'ignore' }) } catch (e) { }
      try { execFileSync('subst', [drive, '/d']); if (fs.existsSync(drive + '\\')) throw 0 } catch (e) { console.error('ถอดไดรฟ์ ' + drive + ' ไม่สำเร็จ — รัน: subst ' + drive + ' /d') } }
  }
  const out = path.join(APP, 'android', 'app', 'build', 'outputs', aab ? 'bundle' : 'apk', rel ? 'release' : 'debug'), ext = aab ? '.aab' : '.apk';
  for (const f of fs.existsSync(out) ? fs.readdirSync(out).filter(f => f.endsWith(ext)) : []) {
    console.log('✅ ' + path.join(out, f) + ' ' + (fs.statSync(path.join(out, f)).size / 1048576).toFixed(1) + ' MB');
    if (rel) { if (/unsigned/.test(f)) throw new Error('ไฟล์ยังไม่ได้เซ็น (' + f + ') — ตรวจ key.properties'); const d = path.join(APP, 'dist'); fs.mkdirSync(d, { recursive: true }); const t = path.join(d, 'FireMapDPKY-' + V.vn + ext); fs.copyFileSync(path.join(out, f), t); console.log('   → ' + path.relative(ROOT, t)) }
  }
}
try { main() } catch (e) { console.error('❌ ' + e.message); process.exit(1) }
