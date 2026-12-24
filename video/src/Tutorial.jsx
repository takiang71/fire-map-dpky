/* วิดีโอสอนใช้งาน: บท tutorial/script.mjs + เสียง src/tut-voice.json + คลิป/เวลาจาก src/tut-marks/*.json
   เวลาของแต่ละท่อน = ค่าที่ยาวกว่าระหว่างภาพกับเสียง (ภาพสั้นกว่า = ค้างเฟรมสุดท้าย) → เปลี่ยนเสียงได้โดยไม่ต้องอัดภาพใหม่ */
import { AbsoluteFill, Audio, Freeze, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame } from 'remotion';
import { CH } from '../tutorial/script.mjs';
import V from './tut-voice.json';
import { C, FONT, Fonts } from './ui.jsx';
import { PhoneFrame, ChatMock } from './Phone.jsx';
const ctx = require.context('./tut-marks', false, /\.json$/), MK = Object.fromEntries(ctx.keys().map(k => [k.slice(2, -5), ctx(k)]));
const FPS = 30, GAP = 14, VIN = 5, VH = 989, BAR = 1080 - VH, K = 1920 / 1440, cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const TITLE = 96;
/* จัดเวลา: แต่ละบท → ท่อน {at, len, clip, a, b} */
export const PLAN = CH.map(c => {
  let at = c.id === '00' ? 0 : Math.max(TITLE, Math.ceil((V['T' + c.id]?.d || 0) * FPS) + 24); const segs = [], T0 = at;
  for (const p of c.parts) { const p0 = at; for (const s of p.steps) {
    const m = p.clip && MK[p.clip]?.steps[s.k], v = Math.ceil(V[s.k].d * FPS) + VIN, len = Math.max(v + GAP, m ? m[1] - m[0] : 0, p.card === 'end' ? 420 : 0);
    segs.push({ ...s, part: p, at, len, v, a: m ? m[0] : 0, b: m ? m[1] : 1, p0 }); at += len; }
    segs.filter(s => s.part === p).forEach(s => { s.p1 = at; }); }
  return { ...c, segs, len: at, T0 };
});
/* คำบรรยาย: แบ่งช่วงตาม "|" ตามสัดส่วนจำนวนตัวอักษร */
const vis = t => t.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length + 3;
export const cues = s => { const L = s.t.split('|'), w = L.map(vis), S = w.reduce((a, b) => a + b), D = V[s.k].d * FPS; let x = VIN; return L.map((t, i) => { const a = x; x = V[s.k].c ? VIN + D * V[s.k].c[i] : x + D * w[i] / S; return { t, a: Math.round(a), b: i === L.length - 1 ? (s.part?.card === 'end' ? s.v + 12 : s.len) : Math.round(x) }; }); };

const Bar = ({ c, s, f, total, tf }) => {
  const q = s && cues(s).find(q => f >= (q.a <= VIN ? 0 : q.a) && f < q.b);
  return <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: BAR, background: '#12261a', fontFamily: FONT, color: '#fff', display: 'flex', alignItems: 'center' }}>
    <div style={{ width: 370, paddingLeft: 26, whiteSpace: 'nowrap', boxSizing: 'border-box', flex: 'none', fontSize: 20, lineHeight: 1.4, color: '#bcd3c3', fontWeight: 600 }}>{c.id !== '00' && <><span style={{ color: '#ffb35c' }}>บทที่ {+c.id}</span><br /></>}{c.title}</div>
    <div style={{ flex: 1, textAlign: 'center', fontSize: 37, fontWeight: 600, lineHeight: 1.3, whiteSpace: 'nowrap', paddingRight: 40 }}>{q ? q.t : ''}</div>
    <div style={{ position: 'absolute', top: 0, left: 0, height: 5, width: `${tf / total * 100}%`, background: C.fire }} />
  </div>;
};
/* กล้อง: จุดซูมที่จดไว้ตอนอัด (พิกัดหน้าเว็บ 1440×742) */
const view = z => { if (!z?.r) return { z: 1, x: 0, y: 0 }; const r = z.r, w = r.w * K, h = r.h * K, s = Math.max(1, Math.min(z.max || 1.7, 1920 / (w + 60), VH / (h + 50))); const lim = (v, m) => Math.max(m * (1 - s), Math.min(0, v)); return { z: s, x: lim(960 - (r.x * K + w / 2) * s, 1920), y: lim(VH / 2 - (r.y * K + h / 2) * s, VH) }; };
const cam = (Z, f) => { let v = view(null); for (const z of Z) { if (z.f > f) break; const t = interpolate(f, [z.f, z.f + 24], [0, 1], { ...cl, easing: t => t * t * (3 - 2 * t) }), n = view(z); v = { z: v.z + (n.z - v.z) * t, x: v.x + (n.x - v.x) * t, y: v.y + (n.y - v.y) * t }; } return v; };
/* ป้ายอยู่ในแถบคำบรรยายด้านขวา ไม่ทับหน้าเว็บ */
const Tag = ({ children }) => <div style={{ position: "absolute", zIndex: 5, right: 16, bottom: 11, fontFamily: FONT, background: "#a34400", color: "#fff", fontSize: 18, lineHeight: 1.45, fontWeight: 600, padding: "6px 14px", borderRadius: 10, whiteSpace: "pre", textAlign: "center" }}>{children}</div>;

const Clip = ({ p, segs, f }) => {
  const s = segs.find(s => f < s.at + s.len) || segs[segs.length - 1], loc = f - s.at, src = Math.min(s.a + Math.max(0, loc), s.b - 1), M = MK[p.clip];
  /* ซูมเดินต่อได้แม้ภาพค้าง */
  const v = cam(M.zoom.filter(z => z.f < s.b), s.a + loc < s.b ? src : Math.max(src, s.a + loc));
  const vid = <Freeze frame={src}><OffthreadVideo muted src={staticFile(`tutorial/clips/${p.clip}.mp4`)} style={{ width: '100%', height: '100%', display: 'block' }} /></Freeze>;
  if (p.mob) return <AbsoluteFill style={{ height: VH, background: 'linear-gradient(135deg,#1f5132,#0f2c1b)', fontFamily: FONT }}>
    <div style={{ position: 'absolute', left: 1150, top: 22 }}><PhoneFrame w={462} h={945} notch={false}>{vid}</PhoneFrame></div>
    <div style={{ position: 'absolute', left: 190, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 13 }}>
      {segs.map((x, i) => { const on = x === s; return <div key={x.k} style={{ fontSize: on ? 42 : 33, fontWeight: on ? 800 : 400, color: on ? '#fff' : 'rgba(255,255,255,.55)', display: 'flex', gap: 22, alignItems: 'center', height: 70 }}><span style={{ width: 54, height: 54, borderRadius: 14, display: 'grid', placeItems: 'center', fontSize: 28, fontWeight: 800, background: on ? C.fire : 'rgba(255,255,255,.12)' }}>{i + 1}</span>{x.h}</div>; })}
    </div>
    {p.demo && <div style={{ position: 'absolute', left: 190, bottom: 24, color: '#ffc78f', fontSize: 23 }}>จุดความร้อนจำลอง เพื่อสาธิตการใช้งาน</div>}
  </AbsoluteFill>;
  const d0 = p.demo && (p.demo === 1 ? segs[0].at : segs.find(x => x.k === p.demo).at + 45);
  return <><div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: VH, overflow: 'hidden', background: '#e8efe6' }}>
    <div style={{ width: 1920, height: VH, transformOrigin: '0 0', transform: `translate(${v.x}px,${v.y}px) scale(${v.z})` }}>{vid}</div></div>
    {p.demo && f >= d0 && <Tag>{"จุดความร้อนจำลอง\nเพื่อสาธิตการใช้งาน"}</Tag>}{p.tag && <Tag>{p.tag.split(" ").join("\n")}</Tag>}
  </>;
};
export const BG = ({ children, dim = .55 }) => <AbsoluteFill style={{ height: VH, background: '#12261a', overflow: 'hidden', fontFamily: FONT, color: '#fff' }}><Img src={staticFile('tutorial/bg.jpg')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover' }} /><AbsoluteFill style={{ background: `rgba(10,30,18,${dim})` }} />{children}</AbsoluteFill>;
export const up = (f, at) => { const s = spring({ frame: f - at, fps: FPS, config: { damping: 200 } }); return { opacity: s, transform: `translateY(${(1 - s) * 26}px)` }; };
export const Name = ({ size }) => <span style={{ fontSize: size, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: size * .12 }}><Img src={staticFile('icon.svg')} style={{ height: size * .95 }} /><span><span style={{ color: '#ff7a3c' }}>Fire</span>Map</span><span style={{ background: C.green2, borderRadius: size * .14, padding: `0 ${size * .14}px`, fontSize: size * .78 }}>DPKY</span></span>;
/* เครดิตผู้พัฒนาหน้าสุดท้าย (ผู้ใช้สั่ง): 21 px ห่างขอบล่าง 22 ขอบขวา 40 = ในแถบคำบรรยาย → ขึ้น (cr) หลังโลโก้ครบและคำบรรยายจบ ไม่ให้ทับกัน */
export const Credit = ({ f, cr }) => <div style={{ position: 'absolute', zIndex: 5, right: 40, bottom: 22, whiteSpace: 'nowrap', fontFamily: FONT, color: '#fff', fontSize: 21, fontWeight: 500, lineHeight: 1.5, opacity: interpolate(f, [cr, cr + 24], [0, .95], cl) }}>พัฒนาระบบโดย <b style={{ fontWeight: 700 }}>นายเกรียงไกร โพธิงาม</b> นักวิชาการป่าไม้ชำนาญการ</div>;
const Card = ({ p, segs, f }) => {
  const g = i => segs[i].at;
  if (p.card === 'intro') { const o = interpolate(f, [g(2) - 6, g(2) + 10], [1, 0], cl); return <BG dim={.5 + .2 * (1 - o)}>
    <AbsoluteFill style={{ opacity: o, alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}><div style={up(f, 4)}><Name size={120} /></div><div style={{ ...up(f, 14), fontSize: 58, fontWeight: 800, marginTop: 26 }}>ระบบติดตาม วิเคราะห์ และแจ้งเตือนไฟป่า</div><div style={{ ...up(f, 20), fontSize: 46, fontWeight: 600, marginTop: 8 }}>กลุ่มป่าดงพญาเย็น-เขาใหญ่</div><div style={{ ...up(f, 26), fontSize: 40, marginTop: 34, background: C.fire, borderRadius: 16, padding: '8px 34px', fontWeight: 800 }}>วิดีโอสอนการใช้งาน</div></AbsoluteFill>
    <AbsoluteFill style={{ opacity: 1 - o, alignItems: 'center', justifyContent: 'center' }}><div style={{ display: 'grid', gridTemplateColumns: 'auto auto', gridAutoFlow: 'column', gridTemplateRows: 'repeat(6,auto)', gap: '20px 80px' }}>{CH.slice(1).map((c, i) => <div key={c.id} style={{ ...up(f, g(2) + 6 + i * 4), display: 'flex', alignItems: 'center', gap: 22, fontSize: 36, fontWeight: 600 }}><span style={{ width: 62, height: 62, borderRadius: 16, background: C.fire, display: 'grid', placeItems: 'center', fontWeight: 800 }}>{+c.id}</span>{c.title}</div>)}</div></AbsoluteFill></BG>; }
  if (p.card === 'warn') return <BG dim={.72}><AbsoluteFill style={{ padding: '0 190px', justifyContent: 'center', gap: 34 }}>{[['ตำแหน่ง', 'จุดแทนพื้นที่กว้างราว 375 เมตร ควรค้นหารอบจุด'], ['การตรวจพบ', 'เมฆ ควันหนา หรือไฟขนาดเล็ก อาจทำให้ไม่พบจุด'], ['ค่าประมาณ', 'แบบจำลองและภาพดาวเทียม ต้องยืนยันในพื้นที่']].map(([a, b], i) => <div key={a} style={{ ...up(f, g(i)), background: 'rgba(255,255,255,.96)', color: C.ink, borderRadius: 24, padding: '30px 44px', display: 'flex', alignItems: 'center', gap: 40 }}><div style={{ fontSize: 46, fontWeight: 800, color: C.fire, width: 290 }}>{a}</div><div style={{ fontSize: 38, fontWeight: 600 }}>{b}</div></div>)}</AbsoluteFill></BG>;
  if (p.card === 'tg') return <><BG dim={.7}><div style={{ position: 'absolute', left: 1160, top: 40 }}><PhoneFrame w={430} h={900}><Sequence from={g(0)} layout="none"><ChatMock app="tg" at={12} tapAt={150} /></Sequence></PhoneFrame></div>
    <div style={{ position: 'absolute', left: 190, top: 330, width: 860 }}><div style={{ ...up(f, g(0)), fontSize: 60, fontWeight: 800 }}>แจ้งเตือนผ่าน Telegram</div><div style={{ ...up(f, g(0) + 10), fontSize: 36, marginTop: 20, lineHeight: 1.6 }}>พบจุดความร้อนใหม่ → ข้อความเข้ากลุ่ม<br />แตะปุ่ม → เปิดตำแหน่งบนแผนที่</div></div></BG><Tag>{"ภาพจำลอง\nไม่ใช่ข้อความจริง"}</Tag></>;
  const cr = g(0) + Math.max(140, ...cues(segs[0]).map(q => q.b + 6));
  return <><BG dim={.68}><AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ ...up(f, g(0)), display: 'flex', alignItems: 'center', gap: 70 }}><div style={{ background: '#fff', padding: 20, borderRadius: 24 }}><Img src={staticFile('qr.svg')} style={{ width: 290, height: 290, display: 'block' }} /></div><div><Name size={92} /><div style={{ fontSize: 46, fontWeight: 600, marginTop: 24 }}>takiang71.github.io/fire-map-dpky</div></div></div>
    <div style={{ ...up(f, g(0) + 110), display: 'flex', gap: 60, marginTop: 60, background: 'rgba(255,255,255,.95)', borderRadius: 26, padding: '26px 50px', color: C.ink }}>{[['dnp.png', 'กรมอุทยานแห่งชาติ สัตว์ป่า และพันธุ์พืช'], ['paro1.webp', 'สำนักบริหารพื้นที่อนุรักษ์ที่ 1 (ปราจีนบุรี)'], ['forest-fire-control.webp', 'ส่วนควบคุมและปฏิบัติการไฟป่า'], ['thaplan-south.webp', 'สถานีควบคุมไฟป่าทับลาน|(ด้านทิศใต้)']].map(([a, b]) => <div key={a} style={{ width: 300, textAlign: 'center' }}><Img src={staticFile('logo/' + a)} style={{ height: 130 }} /><div style={{ fontSize: 23, fontWeight: 600, marginTop: 12, lineHeight: 1.4 }}>{b.split('|').map(x => <div key={x}>{x}</div>)}</div></div>)}</div>
  </AbsoluteFill></BG>
    <Credit f={f} cr={cr} /></>;
};
const voice = k => staticFile('tutorial/voice/' + V[k].f);
const Chapter = ({ i }) => {
  const f = useCurrentFrame(), c = PLAN[i], s = c.segs.find(s => f >= s.at && f < s.at + s.len), before = PLAN.slice(0, i).reduce((a, x) => a + x.len, 0);
  return <AbsoluteFill style={{ background: '#12261a' }}><Fonts />
    {f >= c.T0 - 12 && c.parts.map((p, j) => { const g = c.segs.filter(s => s.part === p); return (f >= g[0].p0 || j === 0) && f < g[0].p1 ? (p.clip ? <Clip key={j} p={p} segs={g} f={f} /> : <Card key={j} p={p} segs={g} f={f} />) : null; })}
    {c.id !== '00' && f < c.T0 && <AbsoluteFill style={{ opacity: interpolate(f, [c.T0 - 12, c.T0], [1, 0], cl) }}><BG dim={.62}><AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 20 }}><div style={{ ...up(f, 0), fontSize: 44, fontWeight: 800, background: C.fire, padding: '6px 34px', borderRadius: 16 }}>บทที่ {+c.id}</div><div style={{ ...up(f, 6), fontSize: 82, fontWeight: 800 }}>{c.title}</div></AbsoluteFill></BG></AbsoluteFill>}
    <Bar c={c} s={s} f={s ? f - s.at : 0} tf={before + f} total={PLAN.reduce((a, x) => a + x.len, 0)} />
    {c.id !== '00' && <Sequence from={10}><Audio src={voice('T' + c.id)} /></Sequence>}
    {c.segs.map(s => <Sequence key={s.k} from={s.at + VIN} durationInFrames={s.v + 4}><Audio src={voice(s.k)} /></Sequence>)}
  </AbsoluteFill>;
};
export const TUT = PLAN.map((c, i) => ({ id: 'Tut' + c.id, len: c.len, C: () => <Chapter i={i} /> }));
