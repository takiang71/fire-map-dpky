/* การ์ตูนแนะนำเว็บ FireMap DPKY · 9 ฉาก · บท cartoon/script.json · เวลา cartoon-time.json (cartoon/mix.mjs สร้าง) */
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { FONT, Fonts } from './ui.jsx';
import { Bubble, Cloud, Deer, Elephant, Flame, Forest, Front, Hornbill, K, Ranger, Sat, Tree, Truck, boing, cl, ease, hill } from './toons.jsx';
import TM from './cartoon-time.json';
import MAP from './cartoon-map.json';

const FPS = 30, sin = Math.sin;
export const CTOTAL = Math.round(TM.total * FPS);
const Svg = ({ children }) => <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>{children}</svg>;
const T = ({ x, y, s = 36, c = K.ink, w = 800, a = 'middle', children, ...p }) => <text x={x} y={y} fontSize={s} fontWeight={w} fill={c} textAnchor={a} fontFamily={FONT} {...p}>{children}</text>;
const talking = (seg, t) => seg.some(g => g.p.some(([a, b]) => t >= a && t <= b));
const Pop = ({ x, y, k, r = 0, children }) => k > 0 ? <g transform={`translate(${x} ${y}) rotate(${r}) scale(${k})`}>{children}</g> : null;
const Note = ({ children, right = 40, dark = false }) => <div style={{ position: 'absolute', right, bottom: 26, fontFamily: FONT, fontSize: 26, fontWeight: 600, color: dark ? '#fff' : K.ink, background: dark ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.78)', padding: '6px 20px', borderRadius: 14 }}>{children}</div>;

/* 1 ทักทาย */
const C1 = ({ t, seg }) => {
  const x = cl(t, 0, 1.25, -260, 420), in2 = seg[1].a;
  const d = boing(t, in2 + .5, .7), mk = boing(t, in2 + 1.1, .6);
  return <>
    <Svg><Forest t={t}>
      <Pop x={1350} y={890} k={boing(t, 2.2, .6)}><rect x={-14} y={-60} width={28} height={80} fill={K.trunk} /><rect x={-270} y={-230} width={540} height={180} rx={26} fill="#96683f" /><rect x={-256} y={-216} width={512} height={152} rx={18} fill="#b98452" /><T x={0} y={-148} s={46} c="#fff">ดงพญาเย็น-เขาใหญ่</T><T x={0} y={-92} s={34} c="#fff3c4" w={600}>ผืนป่ามรดกโลก</T></Pop>
      {d > 0 && <Deer x={880} y={970 + (1 - d) * 420} s={1.1} t={t} flip />}
      <Hornbill x={cl(t, in2 - .3, in2 + 4.6, -250, 2150)} y={420 + sin(t * 2) * 24} s={.95} t={t} />
      <Hornbill x={cl(t, in2 + .2, in2 + 5.2, -250, 1900)} y={540 + sin(t * 2 + 2) * 20} s={.62} t={t + .3} />
      <Pop x={1750} y={985} k={mk}><Elephant x={0} y={0} s={.62} t={t + 1} flip hat={false} wave={t > in2 + 1.6} /></Pop>
    </Forest>
      <Elephant x={x} y={985} s={1.35} t={t} walk={t < 1.25 ? 1 : 0} wave={t > 1.3 && t < seg[0].b + .3} talk={talking(seg, t)} look={t > in2 ? 1 : 0} /><Front t={t} /></Svg>
    <Bubble seg={seg} t={t} tail={470} />
  </>;
};

/* 2 ไฟป่ามา */
const FL = [[1180, 770, .8, 1.5], [1560, 745, .95, 2.0], [900, 880, .9, 2.6], [1380, 925, 1.25, 3.0], [1760, 900, 1.1, 3.4]];
const C2 = ({ t, seg }) => {
  const q = seg[1].a;
  return <>
    <Svg><Forest t={t} dry>
      {FL.map(([x, y, s, a], i) => <g key={i}>{[0, 1, 2].map(j => { const u = ((t - a) * .45 + j / 3) % 1; return t > a + .3 ? <circle key={j} cx={x + 30 + u * 70} cy={y - 170 * s - u * 210} r={24 + u * 54} fill="#6e625a" opacity={.42 * (1 - u)} /> : null; })}<Flame x={x + sin(t * 3 + i) * 12} y={y} s={s} t={t + i} k={boing(t, a, .6)} /></g>)}
      <Deer x={cl(t, .3, 2.6, 700, 2250)} y={1000 - Math.abs(sin(t * 7)) * 46} s={1} t={t} worry />
      {[[760, 520], [1130, 470], [1500, 440]].map(([x, y], i) => <Pop key={i} x={x} y={y + sin(t * 4 + i) * 12} k={boing(t, q + .5 + i * .3)} r={sin(t * 3 + i) * 10}><circle r={62} fill="#fff" /><T x={0} y={32} s={92} c={K.fire}>?</T></Pop>)}
    </Forest><rect width={1920} height={1080} fill="#ff7a2e" opacity={cl(t, 1.4, 4, 0, .13)} />
      <Elephant x={420} y={985} s={1.35} t={t} mood="worry" talk={talking(seg, t)} look={sin(t * 2.4)} /><Front dry t={t} /></Svg>
    <Bubble seg={seg} t={t} tail={470} />
  </>;
};

/* 3 ดาวเทียม */
const C3 = ({ t, len, seg }) => {
  const u = cl(t, .3, len - .5), a = -30 + u * 55, sx = 1120 + sin(a * Math.PI / 180) * 760, sy = 800 - Math.cos(a * Math.PI / 180) * 460 + 60, R = 1500, cx = 1120, cy = 2230;
  const hot = [[-11, .145], [-4, .4], [3, .655], [10, .91]], pt = d => [cx + sin(d * Math.PI / 180) * R, cy - Math.cos(d * Math.PI / 180) * R], gx = pt(a * .5);
  const dish = [560, 935];
  return <>
    <Svg><defs><linearGradient id="sp" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#101c46" /><stop offset="1" stopColor="#3c5fa8" /></linearGradient></defs><rect width={1920} height={1080} fill="url(#sp)" />
      {Array.from({ length: 70 }, (_, i) => <circle key={i} cx={(i * 397) % 1920} cy={(i * 211) % 800} r={2 + i % 4} fill="#fff" opacity={.45 + .45 * sin(t * 3 + i)} />)}
      <g transform="translate(1740 130)"><circle r={70} fill="#fdf2c8" /><circle cx={-20} cy={-14} r={12} fill="#e8d79c" /><circle cx={22} cy={20} r={17} fill="#e8d79c" /></g>
      <circle cx={cx} cy={cy} r={R + 46} fill="#8fd3ff" opacity={.25} /><circle cx={cx} cy={cy} r={R} fill="#5fb067" />
      {Array.from({ length: 34 }, (_, i) => { const d = -34 + i * 2.05, [x, y] = pt(d); return <g key={i} transform={`translate(${x} ${y + 8 + i % 3 * 22}) rotate(${d})`}><circle cy={-16} r={24 + i % 3 * 5} fill={i % 2 ? K.leaf2 : '#4a9a56'} /><circle cx={18} cy={-6} r={18} fill={K.leaf2} /></g>; })}
      <path d={`M${sx - 24} ${sy + 95} L${gx[0] - 150} ${gx[1] + 20} Q${gx[0]} ${gx[1] + 60} ${gx[0] + 150} ${gx[1] + 20} L${sx + 24} ${sy + 95}Z`} fill="#fff27a" opacity={.32 + .1 * sin(t * 10)} />
      {hot.map(([d, v], i) => { const [x, y] = pt(d), f = u > v, k = boing(t, .3 + v * (len - .8), .5); return <g key={i}><g transform={`rotate(${d} ${x} ${y})`}><Flame x={x} y={y + 8} s={.42} t={t + i} /></g>{f && <><circle cx={x} cy={y - 40} r={60 + sin(t * 6) * 8} fill="none" stroke="#ff4d3d" strokeWidth={9} /><Pop x={x} y={y - 150} k={k}><circle r={36} fill="#ff4d3d" /><T x={0} y={19} s={54} c="#fff">!</T></Pop></>}</g>; })}
      <Sat x={sx} y={sy} s={.86} t={t} r={a * .4} happy={u > .3} />
      {t > seg[1].a && Array.from({ length: 9 }, (_, i) => { const p = ((t * .75 + i / 9) % 1), k = sin(Math.PI * p); return <circle key={i} cx={sx + (dish[0] - sx) * p} cy={sy + 90 + (dish[1] - 150 - sy) * p - k * 90} r={8 + 9 * k} fill="#ffe45e" stroke="#fff" strokeWidth={3} />; })}
      <Pop x={dish[0] + 10} y={dish[1] + 20} k={boing(t, seg[1].a - .3)}><path d="M-12 0 L-34 74 H34 L12 0Z" fill="#cfd8e0" /><g transform="rotate(38)"><path d="M-84 -30 A84 84 0 0084 -30Z" fill="#fff" /><ellipse cy={-30} rx={84} ry={19} fill="#dce6ee" /><line y1={-30} y2={-96} stroke="#8b98a5" strokeWidth={7} /><circle cy={-98} r={12} fill="#ff5a4d" /></g></Pop>
      <Elephant x={280 + sin(t * .9) * 12} y={985 + sin(t * 1.4) * 14} s={1.08} t={t} helmet point={t > 1} talk={talking(seg, t)} look={1} /></Svg>
    <Bubble seg={seg} t={t} tail={330} y={56} />
  </>;
};

/* 4 หน้าเว็บ */
/* เวลาเริ่มวลีที่ i ของท่อนพูด (เสียงใหม่แบ่งวลีไม่ครบ = ใช้เวลาสำรอง) */
const ph = (g, i, n, d) => g.cue ? g.cue[i] : g.p.length === n ? g.p[i][0] : g.a + d;
const PT = [[205, 175, 1], [400, 120, 0], [560, 190, 1], [505, 265, 0], [720, 235, 1], [860, 200, 0], [300, 215, 0]];
const C4 = ({ t, seg }) => {
  const q = seg[1].a, cur = [cl(ease(cl(t, q - .9, q + .1)), 0, 1, 1700, 1284), cl(ease(cl(t, q - .9, q + .1)), 0, 1, 1010, 590)], ck = t > q + .1 && t < q + .4 ? .82 : 1, rows = [['พิกัด', '14.25, 102.31'], ['ชนิดป่า', 'ป่าเต็งรัง'], ['ความลาดชัน', '12°'], ['อากาศ', '34°C · ลม 8 กม./ชม.']];
  const sp = boing(t, .25, .7), mx = 720, my = 392, ms = 1.0, s2 = seg[0].t2a ?? 2, up = seg[0].p.at(-1)[0];
  return <>
    <Svg><rect width={1920} height={1080} fill="#bfe8d2" />{Array.from({ length: 40 }, (_, i) => <circle key={i} cx={(i % 10) * 210 + (i / 10 | 0) % 2 * 105} cy={(i / 10 | 0) * 280 + ((t * 14) % 280) - 60} r={34} fill="#d3f1e0" />)}<ellipse cx={960} cy={1090} rx={1300} ry={150} fill="#86c96f" />
      <g transform={`translate(1220 610) scale(${sp}) translate(-1220 -610)`}>
        <rect x={650} y={258} width={1190} height={690} rx={40} fill="#33424d" /><rect x={676} y={284} width={1138} height={638} rx={20} fill="#eef6e6" /><rect x={676} y={284} width={1138} height={82} rx={20} fill="#1f5132" /><rect x={676} y={330} width={1138} height={36} fill="#1f5132" />
        <image href={staticFile('icon.svg')} x={696} y={296} width={58} height={58} /><T x={772} y={342} s={42} c="#fff" a="start">FireMap DPKY</T>
        <path d="M676 700 Q960 640 1160 760 T1814 720 V902 a20 20 0 01-20 20 H696 a20 20 0 01-20 -20Z" fill="#dcecc9" /><path d="M690 860 Q900 780 1100 850 T1500 830 T1810 880" stroke="#8fcdf0" strokeWidth={11} fill="none" />
        <g transform={`translate(${mx} ${my}) scale(${ms})`}>{MAP.areas.map((a, i) => <path key={i} d={a.d} fill={['#7cc06a', '#5fae5f', '#8ccb72', '#6fbb78', '#9bd38a', '#9bd38a', '#a9d69a'][i]} stroke="#2e7d4f" strokeWidth={4} strokeLinejoin="round" />)}
          {PT.map(([x, y, r], i) => { const k = boing(t, i < 4 ? 1.4 + i * .28 : up + .1 + (i - 4) * .3, .5), u = (t * .9 + i * .3) % 1; return k > 0 && <g key={i} transform={`translate(${x} ${y})`}><circle r={16 + u * 34} fill={r ? '#e5322d' : '#f28c28'} opacity={.4 * (1 - u)} /><circle r={16 * k} fill={r ? '#e5322d' : '#f28c28'} stroke="#fff" strokeWidth={5} /></g>; })}</g>
      </g>
      {t > s2 - .3 && t < s2 + 3.4 && <Sat x={cl(t, s2 - .3, s2 + 3.4, 1040, 2080)} y={136} s={.5} t={t} happy r={4} />}
      <Pop x={1590} y={652} k={boing(t, q + .35, .55)}><path d="M-270 -60 L-238 -92 V-24Z" fill="#fff" /><rect x={-244} y={-178} width={490} height={346} rx={30} fill="#fff" stroke="#e5322d" strokeWidth={6} /><circle cx={-200} cy={-132} r={14} fill="#e5322d" /><T x={-172} y={-119} s={36} a="start">จุดความร้อน</T>
        {rows.map(([a, b], i) => <g key={i} opacity={cl(t, ph(seg[1], i + 1, 5, .8 + i * .55), ph(seg[1], i + 1, 5, .8 + i * .55) + .25)}><rect x={-220} y={-92 + i * 62} width={442} height={52} rx={14} fill={i % 2 ? '#f3f8ef' : '#e7f2df'} /><T x={-204} y={-55 + i * 62} s={28} a="start" w={600}>{a}</T><T x={208} y={-55 + i * 62} s={28} a="end" c="#1f5132">{b}</T></g>)}</Pop>
      {t > q - .9 && <g transform={`translate(${cur[0]} ${cur[1]}) scale(${1.5 * ck})`}><path d="M0 0 L0 46 L11 36 L19 54 L28 50 L20 32 L35 31Z" fill="#fff" stroke={K.ink} strokeWidth={4} strokeLinejoin="round" /></g>}
      <Elephant x={340} y={1010} s={1.25} t={t} point talk={talking(seg, t)} look={1} /></Svg>
    <Bubble seg={seg} t={t} tail={390} y={40} size={48} /><Note>ภาพประกอบ ไม่ใช่ข้อมูลจริง</Note>
  </>;
};

/* 5 คาดการณ์ + อากาศ */
const House = ({ x, y, s = 1, c = '#e98a6a' }) => <g transform={`translate(${x} ${y}) scale(${s})`}><rect x={-44} y={-64} width={88} height={66} fill="#fff3da" /><path d="M-62 -58 L0 -116 L62 -58Z" fill={c} /><rect x={-14} y={-36} width={28} height={38} fill={K.trunk} /></g>;
const Card = ({ x, y, k, name, c, children }) => <Pop x={x} y={y} k={k}><rect x={-118} y={-118} width={236} height={236} rx={40} fill="#fff" stroke={c} strokeWidth={8} />{children}<T x={0} y={92} s={29}>{name}</T></Pop>;
const C5 = ({ t, seg }) => {
  const g = ease(cl(t, seg[0].a + .6, seg[0].b + .8)), q = seg[1].a, fx = 960, fy = 880, blow = 1 + sin(t * 7) * .04;
  return <>
    <Svg><Forest t={t} skip={[2, 3, 4, 5, 6, 7, 8, 9]} sun={false}>
      <path d={hill(800, 14, 2, .7)} fill="#9bd07a" />
      {[4, 3, 2, 1].map(i => { const k = cl(g, (i - 1) * .16, .4 + (i - 1) * .2), r = i * 84 * k; return k > 0 && <ellipse key={i} cx={fx + r * .72} cy={fy} rx={r} ry={r * .3} fill={['', '#e5322d', '#f2622e', '#ffa23d', '#ffd166'][i]} opacity={.78} stroke="#fff" strokeWidth={4} strokeDasharray="16 12" />; })}
      {[[1690, 860, 1.1], [1800, 905, 1.25, '#6aa3d8'], [1600, 920, 1.05, '#d9a441']].map((h, i) => <House key={i} x={h[0]} y={h[1]} s={h[2]} c={h[3]} />)}<Tree x={1885} y={890} s={.8} t={t} />
      {t > q - .2 && Array.from({ length: 9 }, (_, i) => { const p = (t * .22 + i / 9) % 1, o = cl(t, q - .2, q + .8); return <circle key={i} cx={fx + 30 + p * 760} cy={fy - 150 - sin(p * 2.2) * 150 + sin(t * 2 + i) * 8} r={34 + p * 66} fill="#7d7a80" opacity={.5 * o * sin(Math.PI * Math.min(1, p * 1.05))} />; })}
      <Flame x={fx} y={fy + 10} s={1.05} t={t} />
      {g > .55 && t < q + .4 && <g opacity={cl(g, .55, .8) * cl(t, q, q + .4, 1, 0)}><path d={`M${fx + 130} ${fy - 60} H${fx + 400 + sin(t * 6) * 14}`} stroke="#c22418" strokeWidth={20} strokeLinecap="round" /><path d={`M${fx + 395 + sin(t * 6) * 14} ${fy - 100} L${fx + 465 + sin(t * 6) * 14} ${fy - 60} L${fx + 395 + sin(t * 6) * 14} ${fy - 20}Z`} fill="#c22418" /><T x={fx + 290} y={fy - 110} s={42} c="#c22418">อาจลามทางนี้</T></g>}
    </Forest>
      <g transform={`translate(${cl(t, .2, 1, 500, 760)} 480) scale(${blow * cl(t, .2, .9)} ${blow * cl(t, .2, .9)})`}><Cloud x={0} y={0} s={1.25} c="#fff" /><Cloud x={0} y={8} s={1.05} c="#dff1fb" /><ellipse cx={14} cy={-26} rx={9} ry={12} fill={K.ink} /><ellipse cx={66} cy={-26} rx={9} ry={12} fill={K.ink} /><circle cx={72} cy={14} r={24} fill="#f9b8b0" /><ellipse cx={98} cy={14} rx={11} ry={14} fill="#7d4a56" /></g>
      {t > .9 && [0, 1, 2].map(i => { const p = (t * .8 + i / 3) % 1; return <path key={i} d={`M${880 + p * 260} ${470 + i * 34} q50 -26 100 0 t100 0`} stroke="#fff" strokeWidth={11} fill="none" strokeLinecap="round" opacity={sin(Math.PI * p)} />; })}
      <Card x={1230} y={190} k={boing(t, ph(seg[1], 1, 4, 1.3))} name="ลม" c="#4aa3df"><g transform="translate(0 -26)"><circle r={56} fill="#e3f3fc" /><g transform={`rotate(${62 + sin(t * 3) * 12})`}><path d="M0 -48 L20 30 L0 16 L-20 30Z" fill="#2f7fb8" /></g></g></Card>
      <Card x={1490} y={190} k={boing(t, ph(seg[1], 2, 4, 1.75))} name="ฝุ่น PM2.5" c="#8d86a8">{Array.from({ length: 11 }, (_, i) => <circle key={i} cx={sin(i * 2.4 + t * .8) * (18 + i * 5)} cy={-28 + Math.cos(i * 2.4 + t * .8) * (12 + i * 4)} r={7 + i % 4 * 3} fill={i % 2 ? '#a79fc4' : '#7a7296'} />)}</Card>
      <Card x={1750} y={190} k={boing(t, ph(seg[1], 3, 4, 2.3))} name="อันตรายไฟป่า" c="#f2622e"><g transform="translate(0 8)">{['#4caf50', '#cddc39', '#ffc107', '#ff7a2e', '#e5322d'].map((c, i) => { const a = Math.PI + i * Math.PI / 5, b = a + Math.PI / 5; return <path key={i} d={`M${Math.cos(a) * 80} ${sin(a) * 80} A80 80 0 01${Math.cos(b) * 80} ${sin(b) * 80} L${Math.cos(b) * 46} ${sin(b) * 46} A46 46 0 00${Math.cos(a) * 46} ${sin(a) * 46}Z`} fill={c} />; })}<g transform={`rotate(${-70 + 105 * boing(t, ph(seg[1], 3, 4, 2.3) + .4, .8) + sin(t * 6) * 3})`}><path d="M-8 0 L0 -68 L8 0Z" fill={K.ink} /></g><circle r={13} fill={K.ink} /></g></Card>
      <Elephant x={360} y={985} s={1.25} t={t} point talk={talking(seg, t)} look={1} /><Front t={t} /></Svg>
    <Bubble seg={seg} t={t} tail={410} size={48} /><Note>ภาพประกอบ ไม่ใช่ข้อมูลจริง</Note>
  </>;
};

/* 6 แจ้งเตือน */
const C6 = ({ t, seg }) => {
  const a = 1.1, buzz = t > a && t < a + 1.1 ? sin(t * 70) * 7 : 0, q = seg[1].a, up = t > a + .5, p = ease(cl(t, q - .1, q + 1.8));
  return <>
    <Svg><defs><linearGradient id="ng" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1c2b5a" /><stop offset="1" stopColor="#5b6fae" /></linearGradient></defs><rect width={1920} height={1080} fill="url(#ng)" />
      {Array.from({ length: 46 }, (_, i) => <circle key={i} cx={(i * 397) % 1920} cy={(i * 173) % 620} r={2 + i % 3} fill="#fff" opacity={.4 + .4 * sin(t * 2 + i)} />)}
      <path d={hill(720, 40, 2)} fill="#2b4a55" /><path d={hill(880, 18, .4)} fill="#38624f" />{[80, 700, 860, 1850].map((x, i) => <Tree key={x} x={x} y={905} s={.95} t={t} k={i + 1} />)}
      <g transform={`translate(${1160 + buzz} 1000) rotate(${buzz * .3})`}>
        {t > a && t < a + 1.3 && [0, 1].map(i => <g key={i} opacity={.8}>{[-1, 1].map(d => <path key={d} d={`M${d * (222 + i * 34)} -470 q${d * (26 + i * 8)} 70 0 140`} stroke="#ffe08a" strokeWidth={11} fill="none" strokeLinecap="round" />)}</g>)}
        <rect x={-196} y={-740} width={392} height={740} rx={54} fill="#1b242c" /><rect x={-174} y={-716} width={348} height={692} rx={36} fill="#dcebf5" /><rect x={-54} y={-704} width={108} height={22} rx={11} fill="#1b242c" />
        <T x={0} y={-616} s={62} c="#3a5668">02:20</T>
        <Pop x={0} y={-440} k={boing(t, a, .5)}><rect x={-160} y={-122} width={320} height={270} rx={28} fill="#fff" /><path d="M-128 -98 c4 12 13 17 13 30 a13 13 0 01-26 0 c0 -13 9 -18 13 -30Z" fill={K.fire} /><T x={-100} y={-62} s={29} a="start" c="#c22418">จุดความร้อนใหม่</T><T x={-138} y={-10} s={27} a="start" w={600}>พบ 2 จุด</T><T x={-138} y={32} s={27} a="start" w={600}>อช.ทับลาน</T><rect x={-138} y={62} width={276} height={62} rx={18} fill="#2e7d4f" /><T x={0} y={103} s={28} c="#fff">เปิดแผนที่</T></Pop>
      </g>
      <g transform={`translate(0 ${up ? -Math.abs(sin((t - a - .5) * 9)) * 60 * cl(t, a + .5, a + 1.7, 1, 0) : 0})`}><Ranger x={1610} y={1000} s={1.65} t={t} flip sleep={!up} wave={up} /></g>
      {!up && [0, 1, 2].map(i => <T key={i} x={1700 + i * 44} y={560 - i * 52 + sin(t * 3 + i) * 8} s={44 + i * 16} c="#fff">z</T>)}
      <Pop x={1540} y={330} k={boing(t, a + .55) * cl(t, q - .5, q - .3, 1, 0)}><path d="M0 -70 L18 -22 L70 -18 L30 16 L44 68 L0 40 L-44 68 L-30 16 L-70 -18 L-18 -22Z" fill="#ffd45e" /><T x={0} y={26} s={64} c="#c22418">!</T></Pop>
      <Pop x={1640} y={250} k={boing(t, q - .15)}><rect x={-250} y={-150} width={500} height={300} rx={40} fill="#fff" /><g transform="translate(-130 0)"><circle r={92} fill="#e9f4ec" stroke="#2e7d4f" strokeWidth={12} />{Array.from({ length: 12 }, (_, i) => <rect key={i} x={-3} y={-80} width={6} height={14} fill={K.ink} transform={`rotate(${i * 30})`} />)}<path d={`M0 0 L0 -74 A74 74 0 ${p * 240 > 180 ? 1 : 0} 1 ${sin(p * 240 * Math.PI / 180) * 74} ${-Math.cos(p * 240 * Math.PI / 180) * 74}Z`} fill="#ffb02e" opacity={.7} /><rect x={-5} y={-66} width={10} height={70} rx={5} fill={K.ink} transform={`rotate(${p * 240})`} /><circle r={9} fill={K.ink} /></g><T x={110} y={-26} s={38}>ราว</T><T x={110} y={48} s={78} c="#c22418">{Math.round(p * 40)}</T><T x={110} y={100} s={38}>นาที</T></Pop>
      <Elephant x={380} y={1000} s={1.25} t={t} point talk={talking(seg, t)} look={1} /></Svg>
    <Bubble seg={seg} t={t} tail={430} size={48} /><Note dark>ภาพจำลองข้อความแจ้งเตือน</Note>
  </>;
};

/* 7 เจ้าหน้าที่ออกปฏิบัติการ */
const C7 = ({ t, seg }) => {
  const q = seg[1].a, wn = seg[1].p.at(-1)[0], st = q - 1.6, stop = cl(t, st - .9, st), dist = t < st - .9 ? t * 760 : (st - .9) * 760 + 760 * .9 * (stop - stop * stop / 2), go = t < st;
  const die = ease(cl(t, q - 1, wn - .05)), spr = t > q - 1.4 && t < wn, fx = 1530 + (1 - ease(cl(t, st - 1.5, st))) * 700, out = cl(t, st, st + .4);
  const R1 = 980 + out * 120, win = t > wn + .05, tx = 640;
  return <>
    <Svg><defs><linearGradient id="day" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#9ddcf5" /><stop offset="1" stopColor="#fdf0d2" /></linearGradient></defs><rect width={1920} height={1080} fill="url(#day)" />
      <Cloud x={1300 - dist * .02} y={150} s={.9} /><Cloud x={1760 - dist * .02} y={300} s={.6} /><g transform={`translate(${-dist * .06} 0)`}><path d={hill(600, 60, 1)} fill="#a9cfb6" /><path d={hill(600, 60, 1)} fill="#a9cfb6" transform="translate(1900 0)" /></g>
      <rect y={760} width={1920} height={330} fill="#8cc673" />
      {Array.from({ length: 12 }, (_, i) => { const w = 2640, x = ((i * 220 - dist * .55) % w + w) % w - 200; return <Tree key={i} x={x} y={800 + i % 3 * 12} s={.95 + i % 3 * .12} t={t} k={i} dry={i % 4 === 3} />; })}
      <rect y={890} width={1920} height={130} fill="#c99a63" /><rect y={890} width={1920} height={10} fill="#b48450" />
      {Array.from({ length: 14 }, (_, i) => { const x = ((i * 170 - dist) % 2380 + 2380) % 2380 - 200; return <ellipse key={i} cx={x} cy={930 + i * 37 % 70} rx={26} ry={7} fill="#b48450" />; })}
      {go && [0, 1, 2, 3].map(i => { const p = (t * 1.6 + i / 4) % 1; return <circle key={i} cx={tx - 300 - p * 170} cy={960 - p * 50} r={18 + p * 38} fill="#ead2ac" opacity={.8 * (1 - p)} />; })}
      <Truck x={tx} y={990} s={1.28} t={t} go={go}><Elephant x={-120} y={-132} s={.82} t={t} talk={talking(seg, t)} wave={win} look={1} /></Truck>
      {die < 1 && <><Flame x={fx} y={985} s={1.75} t={t} k={1 - die} mood={spr ? 'sad' : 'sly'} /><Flame x={fx + 130} y={945} s={1.1} t={t + 1} k={1 - die} mood={spr ? 'sad' : 'sly'} /></>}
      {t > q - .9 && t < q + 3.6 && Array.from({ length: 6 }, (_, i) => { const p = cl(t, q - .9 + i * .42, q + 1 + i * .42); return p > 0 && p < 1 && <circle key={i} cx={1540 + sin(i * 2) * 90} cy={930 - p * 340} r={40 + p * 70} fill="#fff" opacity={.75 * (1 - p)} />; })}
      {out > 0 && <><Ranger x={R1} y={1000} s={1.25 * Math.min(1, out + .2)} t={t} run={out < 1} spray={spr} wave={win} ph={.5} /><Ranger x={2100 - out * 280} y={1015} s={1.25} t={t} flip run={out < 1} spray={spr} wave={win} c="#e56b3a" /></>}
      {spr && [[R1 + 200, 812], [1622, 827]].map(([x, y], j) => <g key={j}>{Array.from({ length: 16 }, (_, i) => { const p = (t * 1.7 + i / 16) % 1, ex = 1530 - x; return <circle key={i} cx={x + ex * p} cy={y - 90 * sin(Math.PI * p * .9) + 100 * p * p + sin(i * 5) * 12 * p} r={9 + p * 11} fill={i % 2 ? '#5db9f0' : '#a6defa'} />; })}</g>)}
      {win && Array.from({ length: 26 }, (_, i) => { const u = t - wn - .05, x = 1300 + sin(i * 9.1) * 560, y = 300 + (i * 67 % 260) + u * (150 + i * 13 % 90); return <rect key={i} x={x} y={y} width={20} height={12} rx={3} fill={['#ffd45e', '#ff7a5c', '#5db9f0', '#7cc06a'][i % 4]} transform={`rotate(${u * 200 + i * 40} ${x} ${y})`} />; })}
      <Pop x={1465} y={800} k={boing(t, wn + .1)}><circle r={92} fill="#2e8b57" /><path d="M-42 2 L-12 34 L46 -32" stroke="#fff" strokeWidth={22} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Pop></Svg>
    <Bubble seg={seg} t={t} tail={510} y={56} th={64} />
  </>;
};

/* 8 สถิติ — จำนวนจริงจากหน้าสถิติย้อนหลัง (Excel กรมอุทยานฯ SNPP ไม่รวม ขสป.ดงใหญ่) */
const FY = [[2561, 194], [2562, 474], [2563, 988], [2564, 73], [2565, 90], [2566, 430], [2567, 292], [2568, 164], [2569, 96]];
const C8 = ({ t, seg }) => <>
  <Svg><rect width={1920} height={1080} fill="#ffe9bd" />{Array.from({ length: 16 }, (_, i) => <path key={i} d="M960 1500 L900 -300 L1020 -300Z" fill="#fff4d8" transform={`rotate(${i * 22.5 + t * 3} 960 700)`} />)}<ellipse cx={960} cy={1100} rx={1300} ry={150} fill="#86c96f" />
    <Pop x={1245} y={650} k={boing(t, .2, .7)}><rect x={-605} y={-340} width={1210} height={660} rx={36} fill="#8a5a3b" /><rect x={-581} y={-316} width={1162} height={612} rx={22} fill="#2f5d4a" />
      <T x={0} y={-256} s={40} c="#fff">จำนวนจุดความร้อน แต่ละปีงบประมาณ</T><line x1={-540} x2={540} y1={205} y2={205} stroke="#fff" strokeWidth={6} strokeLinecap="round" />
      {FY.map(([y, v], i) => { const k = boing(t, 1.1 + i * .16, .6), h = v / 988 * 350 * k, x = -480 + i * 120; return <g key={y}><rect x={x - 38} y={202 - h} width={76} height={Math.max(0, h)} rx={10} fill={v > 400 ? '#ff7a4d' : '#ffc84a'} />{k > .5 && <T x={x} y={186 - h} s={32} c="#fff">{v}</T>}<T x={x} y={252} s={30} c="#d6eadf" w={600}>{y}</T></g>; })}</Pop>
    <Elephant x={330} y={1000} s={1.25} t={t} point talk={talking(seg, t)} look={1} /></Svg>
  <Bubble seg={seg} t={t} tail={390} y={50} size={48} /><Note>ข้อมูลจริง กรมอุทยานฯ · ดาวเทียม Suomi NPP · ไม่รวม ขสป.ดงใหญ่</Note>
</>;

/* 9 ชวนใช้งาน */
const C9 = ({ t, len, seg }) => {
  const e = seg[1].b + .7, z = boing(t, e, .7), q = boing(t, .7, .7), url = boing(t, 1.6, .6);
  return <>
    <Svg><Forest t={t} skip={[3, 4, 5, 6, 7]}>
      <Hornbill x={860 + sin(t * .8) * 50} y={470 + sin(t * 1.7) * 24} s={.8} t={t} />
      <Deer x={700} y={975} s={1.1} t={t} /><Ranger x={925} y={985} s={1.3} t={t} wave ph={.4} /><Ranger x={1085} y={1000} s={1.3} t={t} wave c="#e56b3a" />
    </Forest><Elephant x={400} y={985} s={1.35} t={t} wave={t > seg[1].a} talk={talking(seg, t)} /><Front t={t} />
      <Pop x={1540} y={560} k={q}><rect x={-300} y={-330} width={600} height={700} rx={48} fill="#fff" /><image href={staticFile('icon.svg')} x={-262} y={-300} width={82} height={82} /><T x={-164} y={-240} s={56} a="start">FireMap DPKY</T><image href={staticFile('qr.svg')} x={-190} y={-196} width={380} height={380} /><g transform={`scale(${url})`}><T x={0} y={250} s={30} c="#1f5132">takiang71.github.io/fire-map-dpky</T><T x={0} y={318} s={36} c={K.fire}>สแกนแล้วใช้ได้เลย</T></g></Pop></Svg>
    <Bubble seg={seg} t={t} tail={450} y={60} size={50} />
    {z > 0 && <div style={{ position: 'absolute', left: 90, top: 90, width: 1090, textAlign: 'center', transform: `scale(${z})`, fontFamily: FONT, fontWeight: 800, color: '#1f5132', textShadow: '0 0 14px #fff, 0 0 14px #fff, 0 0 14px #fff, 0 0 6px #fff' }}><div style={{ fontSize: 82, lineHeight: 1.4 }}>ร่วมกันเฝ้าระวังไฟป่า</div><div style={{ fontSize: 46, fontWeight: 600, lineHeight: 1.6 }}>ผืนป่ามรดกโลกดงพญาเย็น-เขาใหญ่</div></div>}
    {/* เครดิต: ตัวหนังสือ 21 px ห่างขอบล่าง 22 ขอบขวา 40 (ผู้ใช้กำหนด) — แถบเข้มยื่นออกนอกตัวหนังสือ */}
    <div style={{ position: 'absolute', right: 40, bottom: 22, whiteSpace: 'nowrap', fontFamily: FONT, color: '#fff', fontSize: 21, fontWeight: 600, lineHeight: 1.5, opacity: cl(t, .9, 1.7) }}><div style={{ position: 'absolute', inset: '-3px -16px', borderRadius: 12, background: 'rgba(18,58,34,.78)' }} /><span style={{ position: 'relative' }}>พัฒนาระบบโดย <b style={{ fontWeight: 800 }}>นายเกรียงไกร โพธิงาม</b> นักวิชาการป่าไม้ชำนาญการ</span></div>
  </>;
};

/* เปิด/ปิดฉากแบบวงกลม */
const Iris = ({ t, len, first, last }) => {
  const r = Math.min(first ? cl(t, 0, .5, 0, 1300) : cl(t, 0, .4, 0, 1300), last ? 1300 : cl(t, len - .36, len - .02, 1300, 0)); if (r >= 1300) return null;
  return <Svg><path fillRule="evenodd" d={`M-10 -10 H1930 V1090 H-10Z M${960 - r} 540 a${r} ${r} 0 10${2 * r} 0 a${r} ${r} 0 10${-2 * r} 0Z`} fill="#1f5132" /></Svg>;
};
const COMP = { C1, C2, C3, C4, C5, C6, C7, C8, C9 };
const Scene = ({ sc, i }) => { const t = useCurrentFrame() / FPS, X = COMP[sc.id]; return <AbsoluteFill><X t={t} len={sc.len} seg={sc.seg} /><Iris t={t} len={sc.len} first={!i} last={i === TM.scenes.length - 1} /></AbsoluteFill>; };

export const Cartoon = ({ audio = 'mix.wav' }) => (
  <AbsoluteFill style={{ background: '#1f5132' }}><Fonts /><Audio src={staticFile('cartoon/' + audio)} />
    {TM.scenes.map((sc, i) => { const a = Math.round(sc.at * FPS), b = Math.round((sc.at + sc.len) * FPS); return <Sequence key={sc.id} from={a} durationInFrames={b - a} name={sc.id}><Scene sc={sc} i={i} /></Sequence>; })}
  </AbsoluteFill>
);
