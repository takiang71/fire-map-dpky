/* วิดีโอโหมดภาคสนาม (Fz00 … Fz12): บท tutorial/script-fz.mjs + เสียง src/fz-voice.json + คลิป/เวลา src/fz-marks/*.json
   จอ: โทรศัพท์ด้านขวา · ด้านซ้าย = หัวข้อท่อน + ภาพขยายของส่วนที่กำลังพูดถึง (จุดที่ look() จดไว้ตอนอัด) หรือรายการหัวข้อของบท */
import React from 'react';
import { AbsoluteFill, Audio, Freeze, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { CH } from '../tutorial/script-fz.mjs';
import V from './fz-voice.json';
import { C, FONT, Fonts } from './ui.jsx';
import { PhoneFrame } from './Phone.jsx';
import { Credit, BG, up, Name } from './Tutorial.jsx';
const ctx = require.context('./fz-marks', false, /\.json$/), MK = Object.fromEntries(ctx.keys().map(k => [k.slice(2, -5), ctx(k)]));
const FPS = 30, GAP = 14, VIN = 5, VH = 989, BAR = 1080 - VH, TITLE = 96, cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
/* เวลาแต่ละท่อน = ค่าที่ยาวกว่าระหว่างภาพกับเสียง — ต้องตรงกับสูตรใน tutorial/render.mjs */
const PLAN = CH.map(c => {
  let at = c.id === '00' ? 0 : Math.max(TITLE, Math.ceil((V['T' + c.id]?.d || 0) * FPS) + 24); const segs = [], T0 = at;
  c.parts.forEach(p => { const p0 = at, L = p.steps.map(s => { const m = p.clip && MK[p.clip]?.steps[s.k], v = Math.ceil(V[s.k].d * FPS) + VIN, len = Math.max(v + GAP, m ? m[1] - m[0] : 0, p.card === 'end' ? 380 : 0), x = { ...s, part: p, at, len, v, a: m ? m[0] : 0, b: m ? m[1] : 1, p0 }; at += len; return x; }); L.forEach(x => { x.p1 = at; segs.push(x); }); });
  return { ...c, segs, len: at, T0 };
});
const ALL = PLAN.reduce((a, x) => a + x.len, 0);
const vis = t => t.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length + 3;
const cues = s => { const L = s.t.split('|'), w = L.map(vis), S = w.reduce((a, b) => a + b), D = V[s.k].d * FPS; let x = VIN; return L.map((t, i) => { const a = x; x = V[s.k].c ? VIN + D * V[s.k].c[i] : x + D * w[i] / S; return { t, a: Math.round(a), b: i === L.length - 1 ? (s.part?.card === 'end' ? s.v + 12 : s.len) : Math.round(x) }; }); };
const Tag = ({ children }) => <div style={{ position: 'absolute', right: 16, bottom: 11, background: '#a34400', color: '#fff', fontSize: 18, lineHeight: 1.45, fontWeight: 600, padding: '6px 14px', borderRadius: 10, whiteSpace: 'pre', textAlign: 'center' }}>{children}</div>;
const Bar = ({ c, s, f, tf, tag }) => { const q = s && cues(s).find(q => f >= (q.a <= VIN ? 0 : q.a) && f < q.b);
  return <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: BAR, background: '#12261a', fontFamily: FONT, color: '#fff' }}>
    <div style={{ position: 'absolute', left: 26, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', whiteSpace: 'nowrap', fontSize: 20, lineHeight: 1.4, color: '#bcd3c3', fontWeight: 600 }}>{c.id !== '00' && <span style={{ color: '#ffb35c' }}>บทที่ {+c.id}</span>}<span>{c.title}</span></div>
    <div style={{ position: 'absolute', left: 290, right: 290, top: 0, bottom: 0, display: 'grid', placeItems: 'center', fontSize: 37, fontWeight: 600, whiteSpace: 'nowrap' }}>{q ? q.t : ''}</div>
    {tag && <Tag>{tag}</Tag>}
    <div style={{ position: 'absolute', top: 0, left: 0, height: 5, width: `${tf / ALL * 100}%`, background: C.fire }} /></div>; };

const LW = 1070, LH = 640;
const Clip = ({ p, segs, f }) => {
  const s = segs.find(s => f < s.at + s.len) || segs[segs.length - 1], loc = f - s.at, src = Math.min(s.a + Math.max(0, loc), s.b - 1), Z = MK[p.clip].zoom, i = segs.indexOf(s);
  const vid = <Freeze frame={src}><OffthreadVideo muted src={staticFile(`tutorial/clips-fz/${p.clip}.mp4`)} style={{ width: '100%', height: '100%', display: 'block' }} /></Freeze>;
  /* ภาพขยาย: จุดล่าสุดที่จดไว้ · ช่วงว่างสั้นกว่า 1.7 วิ ไม่สลับกลับไปที่รายการหัวข้อ */
  const zi = Z.reduce((k, z, n) => z.f <= src ? n : k, -1), z = zi >= 0 ? Z[zi] : null, nx = Z.slice(zi + 1).find(q => q.r), since = z ? loc + s.a - z.f : 999, on = !!z?.r;
  const same = on && zi > 0 && Z[zi - 1].r, lo = on ? interpolate(since, [0, 9], [same ? .55 : 0, 1], cl) : 0;
  const gapStart = z ? z.f : 0, gap = (nx ? nx.f : 1e9) - gapStart, li = on ? 0 : z && gap < 50 ? 0 : interpolate(Math.min(z ? since : 999, nx ? Math.max(0, nx.f - src) : 999), [0, 9], [0, 1], cl);
  const r = z?.r, k = r ? Math.min(LW / r.w, LH / r.h, 3.3) : 1;
  return <AbsoluteFill style={{ height: VH, background: 'linear-gradient(135deg,#1f5132,#0f2c1b)', fontFamily: FONT, color: '#fff' }}>
    <div style={{ position: 'absolute', left: 1330, top: 22 }}><PhoneFrame w={462} h={945} notch={false}>{vid}</PhoneFrame></div>
    <div style={{ position: 'absolute', left: 90, top: 66, display: 'flex', alignItems: 'center', gap: 26, ...up(loc, -4) }}><span style={{ minWidth: 78, height: 78, borderRadius: 20, background: C.fire, display: 'grid', placeItems: 'center', fontSize: 42, fontWeight: 800 }}>{i + 1}</span><span style={{ fontSize: 58, fontWeight: 800, whiteSpace: 'nowrap' }}>{s.h}</span></div>
    <div style={{ position: 'absolute', left: 90, top: 186, width: 1130, height: 740, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, opacity: li }}>
      {segs.map((x, n) => { const a = x === s; return <div key={x.k} style={{ fontSize: a ? 40 : 33, fontWeight: a ? 800 : 400, color: a ? '#fff' : `rgba(255,255,255,${n < i ? .75 : .5})`, display: 'flex', gap: 22, alignItems: 'center', height: 66 }}><span style={{ width: 48, height: 48, borderRadius: 13, display: 'grid', placeItems: 'center', fontSize: 25, fontWeight: 800, background: a ? C.fire : 'rgba(255,255,255,.13)' }}>{n + 1}</span>{x.h}</div>; })}</div>
    {r && lo > 0 && <div style={{ position: 'absolute', left: 90, top: 186, width: 1130, height: 740, display: 'flex', alignItems: 'center', opacity: lo }}>
      <div style={{ position: 'relative', width: r.w * k, height: r.h * k, overflow: 'hidden', borderRadius: 26, border: '6px solid #fff', boxShadow: '0 18px 60px rgba(0,0,0,.5)', background: '#fff', transform: `scale(${.96 + .04 * lo})` }}>
        <div style={{ position: 'absolute', left: -r.x * k, top: -r.y * k, width: 390 * k, height: 844 * k }}>{vid}</div></div></div>}
  </AbsoluteFill>;
};
const Box = ({ children, style }) => <div style={{ background: 'rgba(255,255,255,.96)', color: C.ink, borderRadius: 24, padding: '30px 44px', ...style }}>{children}</div>;
const Card = ({ p, segs, f }) => {
  const g = i => segs[i].at;
  if (p.card === 'intro') { const o = interpolate(f, [g(2) - 6, g(2) + 10], [1, 0], cl); return <BG dim={.5 + .2 * (1 - o)}>
    <AbsoluteFill style={{ opacity: o, alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}><div style={up(f, 4)}><Name size={110} /></div><div style={{ ...up(f, 14), fontSize: 86, fontWeight: 800, marginTop: 30 }}>โหมดภาคสนาม</div><div style={{ ...up(f, 24), fontSize: 44, fontWeight: 600, marginTop: 10 }}>สำหรับเจ้าหน้าที่หน้างาน บนโทรศัพท์มือถือ</div><div style={{ ...up(f, 34), fontSize: 38, marginTop: 34, background: C.fire, borderRadius: 16, padding: '8px 34px', fontWeight: 800 }}>วิดีโอสอนการใช้งาน</div></AbsoluteFill>
    <AbsoluteFill style={{ opacity: 1 - o, alignItems: 'center', justifyContent: 'center' }}><div style={{ display: 'grid', gridTemplateColumns: 'auto auto', gridAutoFlow: 'column', gridTemplateRows: 'repeat(6,auto)', gap: '20px 80px' }}>{CH.slice(1).map((c, i) => <div key={c.id} style={{ ...up(f, g(2) + 6 + i * 4), display: 'flex', alignItems: 'center', gap: 22, fontSize: 36, fontWeight: 600 }}><span style={{ width: 62, height: 62, borderRadius: 16, background: C.fire, display: 'grid', placeItems: 'center', fontWeight: 800 }}>{+c.id}</span>{c.title}</div>)}</div></AbsoluteFill></BG>; }
  if (p.card === 'link') return <BG dim={.7}><AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 44 }}><div style={{ ...up(f, g(0)), fontSize: 58, fontWeight: 800 }}>ลิงก์ตรงเข้าโหมดภาคสนาม</div><div style={{ ...up(f, g(0) + 8), display: 'flex', alignItems: 'center', gap: 60 }}><div style={{ background: '#fff', padding: 20, borderRadius: 24 }}><Img src={staticFile('qr-field.svg')} style={{ width: 330, height: 330, display: 'block' }} /></div><Box style={{ fontSize: 46, fontWeight: 600 }}>takiang71.github.io/fire-map-dpky/<span style={{ color: C.fire, fontWeight: 800 }}>?field</span></Box></div></AbsoluteFill></BG>;
  if (p.card === 'share') return <BG dim={.7}><AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 36 }}><div style={{ ...up(f, g(0)), fontSize: 56, fontWeight: 800 }}>ตัวอย่างข้อความที่ส่ง</div>
    <Box style={{ ...up(f, g(0) + 8), width: 1240, fontSize: 38, lineHeight: 1.65 }}>{[['เวลา', 'ตำแหน่งของฉัน 22 ธ.ค. 14:20 น.'], ['พิกัด UTM', '47P 763633 1596542'], ['องศา', '14.42870, 101.44520 (±6 ม.)'], ['Google Maps', 'ลิงก์นำทางไปยังตำแหน่งนี้'], ['แผนที่ไฟป่า', 'ลิงก์เปิดโหมดภาคสนาม พร้อมหมุดแดง']].map(([a, b], i) => <div key={a} style={{ ...up(f, g(0) + 16 + i * 9), display: 'flex' }}><b style={{ width: 330, color: C.fire }}>{a}</b><span>{b}</span></div>)}</Box></AbsoluteFill></BG>;
  if (p.card === 'warn') return <BG dim={.72}><AbsoluteFill style={{ padding: '0 170px', justifyContent: 'center', gap: 34 }}>{[['ทิศลมและลาดเขา', 'ไม่เข้าจากใต้ลม หรือจากลาดเขาเหนือไฟ และไปเป็นทีม'], ['จุดความร้อน', 'เป็นตำแหน่งโดยประมาณ ค้นหารอบจุดราว 375 เมตร'], ['ตำแหน่ง GPS', 'คลาดได้หลายสิบเมตรใต้ร่มไม้ และหยุดเมื่อจอดับ']].map(([a, b], i) => <Box key={a} style={{ ...up(f, g(i)), display: 'flex', alignItems: 'center', gap: 40 }}><div style={{ fontSize: 44, fontWeight: 800, color: C.fire, width: 380, flex: 'none' }}>{a}</div><div style={{ fontSize: 38, fontWeight: 600 }}>{b}</div></Box>)}</AbsoluteFill></BG>;
  if (p.card === 'offline') return <BG dim={.72}><AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 40 }}><div style={{ ...up(f, g(0)), fontSize: 58, fontWeight: 800 }}>เมื่อไม่มีสัญญาณอินเทอร์เน็ต</div><div style={{ display: 'flex', gap: 50 }}>{[['ใช้ได้', C.green2, ['ตำแหน่ง GPS และเข็มทิศ', 'พิกัด กริด วัด วาด ปักหมุด', 'ถ่ายภาพประทับพิกัด', 'แผนที่ถนนและความสูงที่เก็บไว้']], ['ต้องรอสัญญาณ', C.red, ['สภาพอากาศ', 'ภาพดาวเทียม', 'จุดความร้อนชุดใหม่', 'ข้อความถึงศูนย์และทีม']]].map(([t, co, L], i) => <Box key={t} style={{ ...up(f, g(0) + 10 + i * 70), width: 720, padding: '34px 48px' }}><div style={{ fontSize: 46, fontWeight: 800, color: co, marginBottom: 12 }}>{t}</div>{L.map(x => <div key={x} style={{ fontSize: 37, fontWeight: 600, lineHeight: 1.75 }}>{x}</div>)}</Box>)}</div></AbsoluteFill></BG>;
  if (p.card === 'report') return <BG dim={.7}><AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 44 }}><div style={{ ...up(f, g(0)), fontSize: 58, fontWeight: 800 }}>รายงานผลการดับไฟ</div><div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>{[['เจ้าหน้าที่', 'กรอกแบบรับแจ้งเหตุไฟป่า'], ['ระบบของกรมอุทยานฯ', 'เก็บข้อมูลชุดทางการ'], ['เว็บ FireMapDPKY', 'ดึงมาแสดงให้เอง']].map(([a, b], i) => <React.Fragment key={a}>{i > 0 && <div style={{ ...up(f, g(0) + 10 + i * 26), fontSize: 70, fontWeight: 800 }}>→</div>}<Box style={{ ...up(f, g(0) + 10 + i * 26), width: 470, textAlign: 'center' }}><div style={{ fontSize: 40, fontWeight: 800, color: C.fire }}>{a}</div><div style={{ fontSize: 33, fontWeight: 600, marginTop: 10 }}>{b}</div></Box></React.Fragment>)}</div></AbsoluteFill></BG>;
  if (p.card === 'steps') return <BG dim={.7}><AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 22 }}>{['เตรียมก่อนออก', 'ดูจุดไฟ', 'เดินทางไปที่จุด', 'ถ่ายภาพและวัดพื้นที่', 'แจ้งศูนย์ว่ากลับถึงแล้ว'].map((t, i) => <div key={t} style={{ ...up(f, g(0) + 8 + i * 26), width: 860, display: 'flex', alignItems: 'center', gap: 34, background: 'rgba(255,255,255,.96)', color: C.ink, borderRadius: 24, padding: '20px 34px', fontSize: 46, fontWeight: 800 }}><span style={{ width: 78, height: 78, borderRadius: 20, background: C.fire, color: '#fff', display: 'grid', placeItems: 'center' }}>{i + 1}</span>{t}</div>)}</AbsoluteFill></BG>;
  const cr = g(0) + Math.max(100, ...cues(segs[0]).map(q => q.b + 6));
  return <><BG dim={.68}><AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ ...up(f, g(0)), display: 'flex', alignItems: 'center', gap: 70 }}><div style={{ background: '#fff', padding: 20, borderRadius: 24 }}><Img src={staticFile('qr-field.svg')} style={{ width: 290, height: 290, display: 'block' }} /></div><div><Name size={92} /><div style={{ fontSize: 46, fontWeight: 600, marginTop: 24 }}>takiang71.github.io/fire-map-dpky/?field</div></div></div>
    <div style={{ ...up(f, g(0) + 70), display: 'flex', gap: 60, marginTop: 60, background: 'rgba(255,255,255,.95)', borderRadius: 26, padding: '26px 50px', color: C.ink }}>{[['dnp.png', 'กรมอุทยานแห่งชาติ สัตว์ป่า และพันธุ์พืช'], ['paro1.webp', 'สำนักบริหารพื้นที่อนุรักษ์ที่ 1 (ปราจีนบุรี)'], ['forest-fire-control.webp', 'ส่วนควบคุมและปฏิบัติการไฟป่า'], ['thaplan-south.webp', 'สถานีควบคุมไฟป่าทับลาน|(ด้านทิศใต้)']].map(([a, b]) => <div key={a} style={{ width: 300, textAlign: 'center' }}><Img src={staticFile('logo/' + a)} style={{ height: 130 }} /><div style={{ fontSize: 23, fontWeight: 600, marginTop: 12, lineHeight: 1.4 }}>{b.split('|').map(x => <div key={x}>{x}</div>)}</div></div>)}</div>
  </AbsoluteFill></BG><Credit f={f} cr={cr} /></>;
};
const voice = k => staticFile('tutorial/voice-fz/' + V[k].f);
const Chapter = ({ i }) => {
  const f = useCurrentFrame(), c = PLAN[i], s = c.segs.find(s => f >= s.at && f < s.at + s.len), before = PLAN.slice(0, i).reduce((a, x) => a + x.len, 0);
  return <AbsoluteFill style={{ background: '#12261a' }}><Fonts />
    {f >= c.T0 - 12 && c.parts.map((p, j) => { const g = c.segs.filter(s => s.part === p); return (f >= g[0].p0 || j === 0) && f < g[0].p1 ? (p.clip ? <Clip key={j} p={p} segs={g} f={f} /> : <Card key={j} p={p} segs={g} f={f} />) : null; })}
    {c.id !== '00' && f < c.T0 && <AbsoluteFill style={{ opacity: interpolate(f, [c.T0 - 12, c.T0], [1, 0], cl) }}><BG dim={.62}><AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 20 }}><div style={{ ...up(f, 0), fontSize: 44, fontWeight: 800, background: C.fire, padding: '6px 34px', borderRadius: 16 }}>บทที่ {+c.id}</div><div style={{ ...up(f, 6), fontSize: 82, fontWeight: 800 }}>{c.title}</div></AbsoluteFill></BG></AbsoluteFill>}
    <Bar c={c} s={s} f={s ? f - s.at : 0} tf={before + f} tag={s?.part.tag || (s?.part.card === 'share' ? 'ข้อความตัวอย่าง\nจากตำแหน่งจำลอง' : '')} />
    {c.id !== '00' && <Sequence from={10}><Audio src={voice('T' + c.id)} /></Sequence>}
    {c.segs.map(s => <Sequence key={s.k} from={s.at + VIN} durationInFrames={s.v + 4}><Audio src={voice(s.k)} /></Sequence>)}
  </AbsoluteFill>;
};
export const FIELD = PLAN.map((c, i) => ({ id: 'Fz' + c.id, len: c.len, C: () => <Chapter i={i} /> }));
