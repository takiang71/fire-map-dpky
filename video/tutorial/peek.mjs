/* แผ่นภาพตรวจคลิป: node tutorial/peek.mjs <clip> [คอลัมน์] → tutorial/shots/pk-<clip>.jpg (ภาพกลาง + ท้ายของทุกขั้น) */
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { ROOT, FFMPEG } from '../record/lib.mjs';
const [c, col = '4'] = process.argv.slice(2), M = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/tut-marks', c + '.json'))), S = path.join(ROOT, 'tutorial/shots'), L = [];
for (const [k, [a, b]] of Object.entries(M.steps)) for (const [t, f] of [['mid', Math.round(a + (b - a) * .45)], ['end', b - 3]]) { const o = path.join(S, `pk-${k}-${t}.jpg`); execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-ss', String(f / 30), '-i', path.join(ROOT, 'public/tutorial/clips', c + '.mp4'), '-frames:v', '1', '-vf', c === 'mobile' ? 'scale=390:-2' : 'scale=960:-2', o]); L.push(o); }
execFileSync('node', [path.join(ROOT, 'tutorial/sheet.mjs'), path.join(S, `pk-${c}.jpg`), col, c === 'mobile' ? '230' : '480', ...L]);
