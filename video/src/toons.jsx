/* ตัวละครและฉากของการ์ตูน (SVG ล้วน) — จุดอ้างอิงตัวละคร = เท้ากลางตัว (0,0) · t = วินาที */
import { interpolate } from 'remotion';
import { FONT } from './ui.jsx';

export const K = { eleph: '#8fa9bd', eleph2: '#7a95aa', ink: '#2b3a42', pink: '#f4a6a6', leaf: '#4f9d5b', leaf2: '#3a7f49', leaf3: '#7cc06a', trunk: '#8a5a3b', fire: '#f2622e', fire2: '#ffb02e', fire3: '#fff0a8', dry: '#d9a441', dry2: '#b9822f' };
export const cl = (t, a, b, x = 0, y = 1) => interpolate(t, [a, b], [x, y], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
export const ease = v => v * v * (3 - 2 * v);
/* เด้งเข้า (การ์ตูน): 0 → เกิน 1 เล็กน้อย → 1 */
export const boing = (t, a, d = .55) => { const x = (t - a) / d; if (x <= 0) return 0; if (x >= 1.6) return 1; return 1 - Math.exp(-5.2 * x) * Math.cos(7.5 * x); };
const sin = Math.sin;

export const Elephant = ({ x, y, s = 1, t, talk = false, wave = false, mood = 'happy', look = 0, point = false, helmet = false, flip = false, walk = 0, hat = true }) => {
  const breathe = sin(t * 3) * .012, blink = (t % 3.4) > 3.24 ? .12 : 1, ear = sin(t * 2.6) * 6, m = talk ? 5 + 11 * Math.abs(sin(t * 11) * sin(t * 4.3 + 1)) : 0;
  const worry = mood === 'worry', nod = talk ? sin(t * 5) * 1.6 : 0, step = walk ? sin(t * 11) : 0, sw = sin(t * 1.9) * 9;
  const arm = wave ? -136 + sin(t * 9) * 18 : point ? -82 + sin(t * 3) * 4 : 18 + step * 14, arm2 = worry ? 128 + sin(t * 9) * 3 : -18 + step * 14;
  const Ear = ({ d }) => <g transform={`translate(${d * 92} -262) rotate(${d * ear})`}><ellipse cx={d * 62} cy={6} rx={80} ry={94} fill={K.eleph2} /><ellipse cx={d * 60} cy={10} rx={54} ry={68} fill={K.pink} /></g>;
  return (
    <g transform={`translate(${x} ${y + (walk ? -Math.abs(step) * 10 : 0)}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx={0} cy={2} rx={112} ry={15} fill="#000" opacity={helmet ? 0 : .16} />
      <g transform={`rotate(${step * 2})`}>
        <path d={`M-84 -80 q-34 6 -40 ${30 + sw}`} stroke={K.eleph2} strokeWidth={11} fill="none" strokeLinecap="round" />
        {[-1, 1].map(d => <g key={d} transform={`translate(${d * 44} ${Math.max(0, d * step) * -16})`}><rect x={-31} y={-62} width={62} height={64} rx={24} fill={K.eleph2} />{[-16, 0, 16].map(q => <ellipse key={q} cx={q} cy={-3} rx={7} ry={6} fill="#f3efe4" />)}</g>)}
        <g transform={`translate(0 -20) scale(${1 - breathe} ${1 + breathe}) translate(0 20)`}>
          <ellipse cx={0} cy={-100} rx={92} ry={84} fill={K.eleph} /><ellipse cx={0} cy={-88} rx={60} ry={60} fill="#b9ccd9" />
          <g transform={`translate(-76 -140) rotate(${arm2})`}><rect x={-22} y={-8} width={44} height={88} rx={22} fill={K.eleph2} /></g>
        </g>
        <g transform={`translate(0 -160) rotate(${nod}) translate(0 160)`}>
          <Ear d={-1} /><Ear d={1} />
          <path d="M-70 -172 Q0 -128 70 -172 L52 -150 Q0 -118 -52 -150Z" fill="#2e8b57" /><path d="M-10 -140 l-14 40 l24 -12 l20 14 l-10 -42Z" fill="#247046" />
          <ellipse cx={0} cy={-262} rx={122} ry={106} fill={K.eleph} />
          {talk ? <g><path d={`M-58 -190 Q-34 -180 -10 -190 Q-14 ${-180 + m * 1.5} -34 ${-178 + m * 1.7} Q-54 ${-180 + m * 1.5} -58 -190Z`} fill="#7d2f3a" stroke="#5b2029" strokeWidth={4} strokeLinejoin="round" /><ellipse cx={-34} cy={-181 + m * 1.1} rx={9} ry={m * .3} fill="#f07f86" /></g> : <path d={worry ? 'M-56 -178 Q-34 -194 -14 -180' : 'M-60 -194 Q-38 -170 -12 -186'} stroke="#5b2029" strokeWidth={7} fill="none" strokeLinecap="round" />}
          <ellipse cx={-84} cy={-226} rx={20} ry={13} fill={K.pink} opacity={.8} /><ellipse cx={84} cy={-226} rx={20} ry={13} fill={K.pink} opacity={.8} />
          {[-1, 1].map(d => <g key={d} transform={`translate(${d * 50} -268) scale(1 ${blink})`}><ellipse rx={18} ry={23} fill={K.ink} /><circle cx={-5 + look * 5} cy={-8} r={7.5} fill="#fff" /><circle cx={6 + look * 5} cy={7} r={3.5} fill="#fff" /></g>)}
          {[-1, 1].map(d => <path key={d} d={worry ? `M${d * 32} -312 L${d * 66} -300` : `M${d * 34} -308 Q${d * 52} -322 ${d * 70} -306`} stroke={K.ink} strokeWidth={7} strokeLinecap="round" fill="none" />)}
          <path d={`M0 -236 C6 -190 ${8 + sw} -168 ${26 + sw} -142 S${72 + sw} -128 ${70 + sw * 1.4} -${158 + (talk ? sin(t * 7) * 8 : 0)}`} stroke={K.eleph2} strokeWidth={43} fill="none" strokeLinecap="round" />
          <path d={`M0 -240 C6 -190 ${8 + sw} -168 ${26 + sw} -142 S${72 + sw} -128 ${70 + sw * 1.4} -${158 + (talk ? sin(t * 7) * 8 : 0)}`} stroke={K.eleph} strokeWidth={36} fill="none" strokeLinecap="round" />
          {[-214, -196, -178].map((q, i) => <path key={q} d={`M${-10 + i * 2} ${q} q12 6 24 -1`} stroke={K.eleph2} strokeWidth={4} fill="none" strokeLinecap="round" />)}
          {hat && <><ellipse cx={0} cy={-340} rx={128} ry={24} fill="#7a5230" /><path d="M-76 -344 Q-72 -424 -30 -418 Q0 -404 30 -418 Q72 -424 76 -344 Q0 -322 -76 -344Z" fill="#96683f" /><path d="M-77 -352 Q0 -328 77 -352 L76 -340 Q0 -316 -76 -340Z" fill="#2e8b57" />
          <path d="M0 -392 c4 12 14 18 14 32 a14 14 0 01-28 0 c0 -14 10 -20 14 -32Z" fill={K.fire2} /></>}
          {!hat && <path d="M-6 -362 q-10 -26 -24 -30 M2 -364 q0 -28 6 -38 M10 -362 q12 -20 26 -24" stroke={K.eleph2} strokeWidth={8} fill="none" strokeLinecap="round" />}
        </g>
        {/* แขนขวาอยู่หน้าหัวตอนโบกมือ */}
        <g transform={`translate(${wave ? 92 : 78} -140) rotate(${arm})`}><rect x={-23} y={-8} width={46} height={wave ? 150 : 98} rx={23} fill={K.eleph2} stroke={K.eleph} strokeWidth={wave ? 5 : 0} />{wave && [-12, 0, 12].map(q => <ellipse key={q} cx={q} cy={134} rx={5} ry={6} fill="#f3efe4" />)}</g>
        {helmet && <g><circle cx={0} cy={-272} r={212} fill="#bfe6ff" opacity={.2} stroke="#fff" strokeWidth={9} /><path d="M-150 -350 A170 170 0 01-70 -430" stroke="#fff" strokeWidth={14} fill="none" strokeLinecap="round" opacity={.8} /></g>}
      </g>
    </g>
  );
};

/* เจ้าไฟป่า */
export const Flame = ({ x, y, s = 1, t, mood = 'sly', k = 1 }) => {
  if (k <= 0) return null;
  const w = a => sin(t * 9 + a) * 7, sad = mood === 'sad';
  const body = (q) => `M0 0 C${-78 * q} 0 ${-88 * q} ${-70 * q} ${-54 * q + w(0) * .5} ${-112 * q} C${-50 * q} ${-88 * q} ${-34 * q} ${-84 * q} ${-28 * q} ${-92 * q} C${-34 * q} ${-140 * q} ${-6 * q} ${-168 * q} ${10 * q + w(1)} ${-196 * q} C${12 * q} ${-150 * q} ${42 * q} ${-136 * q} ${44 * q} ${-98 * q} C${54 * q} ${-104 * q} ${58 * q} ${-116 * q} ${62 * q + w(2) * .5} ${-126 * q} C${92 * q} ${-72 * q} ${80 * q} 0 0 0Z`;
  return (
    <g transform={`translate(${x} ${y}) scale(${s * k * (1 + sin(t * 8) * .03)} ${s * k * (1 + sin(t * 8 + 1.5) * .06)})`}>
      <ellipse cx={0} cy={-60} rx={150} ry={130} fill={K.fire2} opacity={.16} />
      <path d={body(1)} fill={K.fire} /><path d={body(.74)} fill={K.fire2} /><path d={body(.44)} fill={K.fire3} opacity={.9} />
      {[-1, 1].map(d => <g key={d}><ellipse cx={d * 24} cy={-60} rx={10} ry={13} fill={K.ink} /><circle cx={d * 24 - 3} cy={-65} r={4} fill="#fff" /><path d={sad ? `M${d * 12} -84 L${d * 36} -76` : `M${d * 10} -76 L${d * 38} -88`} stroke={K.ink} strokeWidth={6} strokeLinecap="round" /></g>)}
      <path d={sad ? 'M-15 -26 Q0 -40 15 -26' : 'M-22 -38 Q0 -12 24 -40 Q0 -28 -22 -38Z'} stroke={K.ink} strokeWidth={5} fill={sad ? 'none' : '#7d2f1a'} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  );
};

export const Sat = ({ x, y, s = 1, t, r = 0, happy = false }) => (
  <g transform={`translate(${x} ${y + sin(t * 2) * 8}) rotate(${r + sin(t * 1.6) * 3}) scale(${s})`}>
    {[-1, 1].map(d => <g key={d}><rect x={d > 0 ? 70 : -110} y={-7} width={40} height={14} fill="#9aa7b5" /><g transform={`translate(${d * 200} 0)`}><rect x={-92} y={-52} width={184} height={104} rx={10} fill="#2f6fb5" stroke="#dfe9f2" strokeWidth={7} />{[-46, 0, 46].map(q => <line key={q} x1={q} x2={q} y1={-48} y2={48} stroke="#8fc0ee" strokeWidth={4} />)}<line x1={-88} x2={88} y1={0} y2={0} stroke="#8fc0ee" strokeWidth={4} /></g></g>)}
    <line x1={0} x2={0} y1={-70} y2={-112} stroke="#9aa7b5" strokeWidth={8} /><circle cx={0} cy={-118} r={13} fill={(t * 2) % 1 > .5 ? '#ff5a4d' : '#ffb9b2'} />
    <rect x={-76} y={-76} width={152} height={152} rx={34} fill="#ffd45e" /><rect x={-76} y={40} width={152} height={36} rx={18} fill="#e9b234" />
    {[-1, 1].map(d => <g key={d}><ellipse cx={d * 30} cy={-14} rx={13} ry={(t % 2.9) > 2.75 ? 2 : 17} fill={K.ink} /><circle cx={d * 30 - 4} cy={-20} r={5} fill="#fff" /><ellipse cx={d * 50} cy={14} rx={11} ry={7} fill="#f79a7a" /></g>)}
    <path d={happy ? 'M-18 12 Q0 42 18 12Z' : 'M-16 14 Q0 28 16 14'} fill={happy ? '#8c3b2c' : 'none'} stroke={K.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M-28 76 L28 76 L42 106 L-42 106Z" fill="#6d7b89" />
  </g>
);

/* เจ้าหน้าที่ดับไฟป่า */
export const Ranger = ({ x, y, s = 1, t, flip = false, spray = false, wave = false, run = false, sleep = false, c = '#e8a33d', ph = 0 }) => {
  const st = run ? sin(t * 13 + ph) : 0, arm = wave ? -116 + sin(t * 9 + ph) * 14 : spray ? -88 + sin(t * 20) * 2 : 14 + st * 30;
  return (
    <g transform={`translate(${x} ${y - Math.abs(st) * 10}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx={0} cy={0} rx={62} ry={9} fill="#000" opacity={.16} />
      {[-1, 1].map(d => <g key={d} transform={`translate(${d * 20} -70) rotate(${d * st * 26})`}><rect x={-15} y={0} width={30} height={62} rx={10} fill="#3d5a45" /><rect x={-17} y={48} width={38} height={22} rx={9} fill="#3a2d25" /></g>)}
      <rect x={-68} y={-156} width={40} height={78} rx={14} fill="#3b82c4" /><rect x={-60} y={-166} width={16} height={14} rx={4} fill="#26598a" />
      <g transform={`translate(-36 -150) rotate(${10 - st * 30})`}><rect x={-12} y={-4} width={24} height={62} rx={12} fill={c} /></g>
      <rect x={-46} y={-164} width={92} height={104} rx={30} fill={c} /><rect x={-46} y={-108} width={92} height={13} fill="#fff6c9" opacity={.9} /><rect x={-46} y={-76} width={92} height={14} fill="#3a2d25" />
      <circle cx={0} cy={-212} r={56} fill="#e9b48c" />
      {[-1, 1].map(d => sleep ? <path key={d} d={`M${d * 20 - 10} -208 q10 8 20 0`} stroke={K.ink} strokeWidth={5} fill="none" strokeLinecap="round" /> : <g key={d}><ellipse cx={d * 20 + 5} cy={-210} rx={6.5} ry={((t + ph) % 3.1) > 2.95 ? 1.5 : 9} fill={K.ink} /></g>)}
      {[-1, 1].map(d => <ellipse key={d} cx={d * 34 + 4} cy={-192} rx={8} ry={5} fill="#e58a72" />)}
      <path d={sleep ? 'M0 -184 q6 -5 12 0' : 'M-9 -190 Q5 -174 19 -190'} stroke={K.ink} strokeWidth={5} fill="none" strokeLinecap="round" />
      <path d="M-62 -226 A62 58 0 0162 -226Z" fill="#f4c531" /><rect x={-68} y={-232} width={144} height={14} rx={7} fill="#d9a514" /><circle cx={4} cy={-256} r={10} fill="#d9402b" />
      <g transform={`translate(36 -150) rotate(${arm})`}><rect x={-12} y={-4} width={24} height={64} rx={12} fill={c} /><circle cx={0} cy={62} r={13} fill="#e9b48c" />{spray && <rect x={-7} y={58} width={14} height={64} rx={5} fill="#4a5560" />}</g>
    </g>
  );
};

export const Truck = ({ x, y, s = 1, t, go = true, children }) => (
  <g transform={`translate(${x} ${y + (go ? sin(t * 17) * 3 : 0)}) scale(${s})`}>
    <ellipse cx={0} cy={2} rx={290} ry={16} fill="#000" opacity={.18} />
    {children}
    <path d="M-270 -150 H40 V-52 H-270Z" fill="#2e7d4f" /><rect x={-278} y={-160} width={326} height={18} rx={9} fill="#25653f" />
    <path d="M30 -52 V-228 Q32 -248 54 -248 H140 Q158 -248 168 -230 L204 -156 L262 -140 Q282 -134 282 -112 V-52Z" fill="#359160" />
    <path d="M58 -224 H134 Q144 -224 150 -212 L176 -156 H58Z" fill="#c9ecff" /><rect x={-262} y={-112} width={286} height={16} fill="#ffd45e" />
    <circle cx={270} cy={-104} r={13} fill="#fff3b0" /><rect x={-284} y={-60} width={574} height={18} rx={9} fill="#4a5560" /><rect x={76} y={-268} width={56} height={22} rx={8} fill={(t * 3) % 1 > .5 ? '#ff4d3d' : '#ffb3a8'} />
    {[-170, 180].map(q => <g key={q} transform={`translate(${q} -42) rotate(${go ? t * 700 : 0})`}><circle r={46} fill="#2c343b" /><circle r={23} fill="#d3dbe2" />{[0, 60, 120].map(a => <rect key={a} x={-22} y={-3} width={44} height={6} fill="#8b98a5" transform={`rotate(${a})`} />)}</g>)}
  </g>
);

export const Deer = ({ x, y, s = 1, t, flip = false, worry = false }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <ellipse cx={0} cy={0} rx={88} ry={9} fill="#000" opacity={.14} />
    {[-52, -30, 32, 54].map((q, i) => <rect key={q} x={q - 8} y={-72} width={16} height={74} rx={8} fill={i % 2 ? '#a8683a' : '#8f5630'} />)}
    <ellipse cx={0} cy={-94} rx={84} ry={44} fill="#b87643" />{[[-40, -108], [-12, -116], [18, -108], [-24, -92], [2, -94]].map(([a, b]) => <circle key={a} cx={a} cy={b} r={6} fill="#f6e3c4" />)}
    <path d={`M-80 -108 q-22 -6 -${18 + sin(t * 8) * 5} -20 q14 -4 24 8Z`} fill="#f6e3c4" />
    <g transform={`rotate(${sin(t * 1.7) * 3} 64 -110)`}><path d="M44 -100 L66 -178 L102 -172 L84 -84Z" fill="#b87643" /><ellipse cx={94} cy={-188} rx={40} ry={31} fill="#c5834e" /><ellipse cx={122} cy={-178} rx={19} ry={15} fill="#f0d4b0" /><ellipse cx={134} cy={-183} rx={7} ry={6} fill={K.ink} />
      <ellipse cx={56} cy={-208} rx={25} ry={11} fill="#a8683a" transform={`rotate(${28 + sin(t * 5) * 8} 56 -208)`} /><ellipse cx={98} cy={-194} rx={7} ry={(t % 2.7) > 2.55 ? 1 : 10} fill={K.ink} /><circle cx={96} cy={-198} r={3} fill="#fff" />
      {worry && <path d="M88 -212 l16 -7" stroke={K.ink} strokeWidth={5} strokeLinecap="round" />}
      <path d="M74 -214 q-10 -30 4 -56 M74 -240 q-16 -6 -20 -22 M92 -216 q6 -28 24 -46 M100 -240 q18 0 26 -12" stroke="#7a5230" strokeWidth={8} fill="none" strokeLinecap="round" /></g>
  </g>
);

/* นกเงือก บินไปทางขวา */
export const Hornbill = ({ x, y, s = 1, t, flip = false }) => {
  const f = sin(t * 9);
  return (
    <g transform={`translate(${x} ${y + f * -6}) scale(${flip ? -s : s} ${s})`}>
      <path d="M-60 4 L-160 -12 L-152 26 L-60 24Z" fill="#fff" /><path d="M-100 -2 L-124 -6 L-120 26 L-98 24Z" fill="#2a2f36" />
      <ellipse cx={0} cy={6} rx={74} ry={33} fill="#2a2f36" /><path d="M50 -4 Q86 -34 108 -20 L104 14 L56 24Z" fill="#f7e2a0" /><circle cx={110} cy={-12} r={25} fill="#2a2f36" />
      <path d="M124 -28 Q178 -30 190 22 Q156 2 122 6Z" fill="#ffc83d" /><path d="M104 -36 Q136 -60 162 -34 L128 -24Z" fill="#f59b23" /><circle cx={116} cy={-15} r={7} fill="#fff" /><circle cx={118} cy={-15} r={4} fill={K.ink} />
      <path d={`M-30 -4 Q-46 ${-104 * f} -4 ${-138 * f} Q44 ${-90 * f} 34 -4Z`} fill="#3b434d" /><path d={`M-26 ${-68 * f} Q-22 ${-110 * f} -4 ${-138 * f} Q18 ${-116 * f} 26 ${-80 * f}Z`} fill="#fff" />
    </g>
  );
};

export const Tree = ({ x, y, s = 1, t, dry = false, k = 0 }) => {
  const a = dry ? ['#c98f36', '#dba94a', '#e9c46a'] : k % 3 === 1 ? ['#2f7a55', '#3f9467', '#63b37f'] : [K.leaf2, K.leaf, K.leaf3], r = sin(t * 1.4 + x) * 1.6;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}><ellipse rx={58} ry={8} fill="#000" opacity={.13} />
      <g transform={`rotate(${r})`}>{k % 2 ? <g><rect x={-9} y={-210} width={18} height={212} rx={8} fill={K.trunk} /><ellipse cx={0} cy={-240} rx={84} ry={52} fill={a[0]} /><ellipse cx={-16} cy={-264} rx={62} ry={40} fill={a[1]} /><ellipse cx={-26} cy={-278} rx={32} ry={18} fill={a[2]} /></g>
        : <g><rect x={-12} y={-110} width={24} height={112} rx={9} fill={K.trunk} /><circle cx={-42} cy={-128} r={52} fill={a[0]} /><circle cx={44} cy={-126} r={50} fill={a[0]} /><circle cx={0} cy={-172} r={64} fill={a[1]} /><circle cx={-20} cy={-194} r={28} fill={a[2]} /></g>}</g></g>
  );
};

export const hill = (y, a, p, f = 1) => { let d = `M-40 1120 L-40 ${y}`; for (let x = -40; x <= 1960; x += 40) d += ` L${x} ${(y + sin(x / 260 * f + p) * a + sin(x / 113 * f + p * 2) * a * .3).toFixed(1)}`; return d + ' L1960 1120Z'; };
export const hy = (x, y, a, p, f = 1) => y + sin(x / 260 * f + p) * a + sin(x / 113 * f + p * 2) * a * .3;

export const Cloud = ({ x, y, s = 1, c = '#fff', o = .95 }) => <g transform={`translate(${x} ${y}) scale(${s})`} fill={c} opacity={o}><circle cx={-60} r={42} /><circle cx={-6} cy={-26} r={58} /><circle cx={58} cy={-4} r={46} /><rect x={-100} y={0} width={204} height={42} rx={21} /></g>;
export const Sun = ({ x, y, s = 1, t, sad }) => <g transform={`translate(${x} ${y}) scale(${s})`}><g transform={`rotate(${t * 9})`}>{Array.from({ length: 12 }, (_, i) => <path key={i} d="M-13 -112 L0 -154 L13 -112Z" fill="#ffd45e" transform={`rotate(${i * 30})`} />)}</g><circle r={96} fill="#ffd45e" />{[-1, 1].map(d => <g key={d}><ellipse cx={d * 30} cy={-10} rx={9} ry={12} fill={K.ink} /><ellipse cx={d * 52} cy={14} rx={14} ry={9} fill="#ff9d5c" /></g>)}<path d={sad ? 'M-18 34 Q0 16 18 34' : 'M-20 16 Q0 40 20 16'} stroke={K.ink} strokeWidth={6} fill="none" strokeLinecap="round" /></g>;

/* ฉากป่า */
const TR = [[90, 1.05, 0], [255, .9, 1], [760, .8, 0], [905, 1.0, 1], [1090, .85, 2], [1250, 1.05, 3], [1430, .9, 0], [1600, 1.1, 1], [1760, 1.0, 2], [1880, 1.1, 3]];
export const Forest = ({ t, dry = false, skip = [], ground = 900, sun = true, children }) => {
  const c = dry ? ['#ffd9a0', '#ffefcf', '#d8a878', '#cf9a56', '#d9b065', '#e2bf78'] : ['#9ddcf5', '#e6f8f0', '#9cc9c4', '#7dbf8a', '#69b26b', '#86c96f'];
  return (
    <g>
      <defs><linearGradient id={'sky' + dry} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={c[0]} /><stop offset="1" stopColor={c[1]} /></linearGradient></defs>
      <rect width={1920} height={1080} fill={`url(#sky${dry})`} />
      {sun && <Sun x={1690} y={170} s={dry ? 1.15 : .9} t={t} sad={dry} />}
      {!dry && <><Cloud x={300 + t * 9} y={150} s={.9} /><Cloud x={1200 + t * 6} y={120} s={.7} /><Cloud x={1480 - t * 5} y={330} s={.55} o={.7} /></>}
      <path d={hill(560, 60, 1.2, 1.1)} fill={c[2]} /><path d={hill(690, 42, 3.1, .9)} fill={c[3]} />
      {TR.map(([x, s, k], i) => skip.includes(i) ? null : <Tree key={i} x={x} y={hy(x, 690, 42, 3.1, .9) + 62} s={s * .82} t={t} k={k} dry={dry} />)}
      <path d={hill(ground - 60, 22, .4, .8)} fill={c[4]} />
      {children}
    </g>
  );
};
export const Front = ({ dry = false, t }) => <g>{Array.from({ length: 40 }, (_, i) => { const x = i * 50 + (i * 37 % 29), h = 34 + (i * 53 % 34), w = sin(t * 2 + i) * 6; return <path key={i} d={`M${x - 16} 1085 Q${x - 12} ${1080 - h * .6} ${x - 24 + w} ${1080 - h * .9} Q${x - 2} ${1080 - h * .6} ${x} 1085 Q${x} ${1080 - h} ${x + 5 + w} ${1072 - h * 1.25} Q${x + 10} ${1080 - h * .7} ${x + 14} 1085Z`} fill={dry ? K.dry2 : '#5aa552'} />; })}</g>;

/* กล่องคำพูด: ทุกฉากอยู่ซ้ายบน หางชี้ไปที่ภูผา */
export const Bubble = ({ seg: sg, t, x = 90, y = 70, tail = 330, th = 90, size = 52 }) => {
  const seg = sg.flatMap(g => g.t2 ? [{ ...g, b: g.t2a - .6 }, { t: g.t2, a: g.t2a, b: g.b }] : [g]), i = seg.findLastIndex(g => t >= g.a - .15); if (i < 0) return null;
  const g = seg[i], nx = seg[i + 1], k = boing(t, g.a - .15, .45), out = cl(t, (nx ? nx.a - .3 : g.b + .55), (nx ? nx.a - .15 : g.b + .75), 1, 0), L = g.t.split('|');
  return (
    <div style={{ position: 'absolute', left: x, top: y, transformOrigin: `${tail - x}px 120%`, transform: `scale(${k * out})`, filter: 'drop-shadow(0 10px 0 rgba(30,50,60,.16))' }}>
      <div style={{ background: '#fff', borderRadius: 48, padding: '24px 52px 30px', fontFamily: FONT, fontWeight: 800, fontSize: size, lineHeight: 1.5, color: K.ink, whiteSpace: 'nowrap', textAlign: 'center', minWidth: tail - x + 110 }}>{L.map((l, j) => <div key={j}>{l}</div>)}</div>
      <svg width={120} height={th} viewBox="0 0 120 90" preserveAspectRatio="none" style={{ position: 'absolute', left: tail - x - 50, top: '100%', marginTop: -4, overflow: 'visible' }}><path d="M14 0 Q46 46 34 88 Q88 58 100 0Z" fill="#fff" /></svg>
    </div>
  );
};
