/* แผ่นภาพตรวจคลิป: node tutorial/peek.mjs <clip> [คอลัมน์] → tutorial/shots/pk-<clip>.jpg (ภาพกลาง + ท้ายของทุกขั้น) */
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { ROOT, FFMPEG } from '../record/lib.mjs'; import { SET, ARGV, FZ } from './set.mjs';
const [c, col = '4'] = ARGV, mob = FZ || c === 'mobile', M = JSON.parse(fs.readFileSync(path.join(SET.marks, c + '.json'))), S = path.join(ROOT, 'tutorial/shots'), L = [];
for (const [k, [a, b]] of Object.entries(M.steps)) for (const [t, f] of [['mid', Math.round(a + (b - a) * .45)], ['end', b - 3]]) { const o = path.join(S, `pk-${k}-${t}.jpg`); execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-ss', String(f / 30), '-i', path.join(SET.clips, c + '.mp4'), '-frames:v', '1', '-vf', mob ? 'scale=390:-2' : 'scale=960:-2', o]); L.push(o); }
execFileSync('node', [path.join(ROOT, 'tutorial/sheet.mjs'), path.join(S, `pk-${c}.jpg`), col, mob ? '230' : '480', ...L]);
