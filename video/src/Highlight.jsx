/* วิดีโอไฮไลต์ FireMapDPKY · 15 ฉาก · บทอยู่ที่ video/script.md */
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig, spring } from 'remotion';
import { C, FONT, Fonts, Kicker, Lower, Tag, useFade, useRise } from './ui.jsx';
import { ChatMock, PhoneFrame } from './Phone.jsx';
import CLIPS from './clips.json';
import MK from './marks.json';
import VO from './voice.json';
import AREAS from './areas.json';

export const FPS = 30;
const s = x => Math.round(x * FPS);
/* เวลาเริ่มคำสำคัญในเสียงบรรยาย (วินาทีนับจากต้นท่อน) — จาก record/split-all.mjs ภาพทุกฉากผูกกับค่านี้ */
const Q = (n, k) => VO[n].cue[k];

/* เวลาเหตุการณ์ในคลิป (record.mjs จดไว้ใน marks.json) */
const M0 = (n, k, d = 0) => (MK[n] && MK[n][k] != null ? MK[n][k] : d);
/* รายการตัดต่อคลิป (EDL): [[จากวินาทีในคลิป, ถึงวินาที, ความเร็ว], ...] เล่นต่อกันตามลำดับ
   ฉาก 4 ชั้นข้อมูล: เสียง N5 ต่อเนื่อง แล้วตัดคลิปให้ชั้นเปิดตรงคำพูด (ผู้ใช้สั่ง) — เวลาคำในไฟล์ N5 จากการแบ่งช่วงเงียบ
   ฉาก 5 สถิติ: จบประโยค "เปรียบเทียบ…ปีก่อน" แล้วข้ามไปช่วงเปิดกองจุด (ผู้ใช้สั่ง) */
const N5W = VO.N5.cue, N5AT = M0('R4', 'wx', 4.87) - N5W.wx /* ให้ช่วงเปิดแผงเล่นความเร็ว 1 พอดี */, LEAD = 0.5;
const edlR4 = () => {
  /* ld = ภาพเริ่มก่อนคำกี่วิ · 'rep' สั้นกว่า เพราะเสียงพูด "พื้นที่เผาไหม้" แค่ 1 วิ ให้ชั้นนั้นค้างจอนานขึ้น */
  const ld = k => k === 'rep' ? .1 : LEAD, K = Object.keys(N5W), T = k => N5AT + N5W[k], r0 = (M0('R4', 'wx') - LEAD) / (T('wx') - LEAD), E = [[0, M0('R4', 'wx') - LEAD, Math.abs(r0 - 1) < .02 ? 1 : r0]];
  K.forEach((k, i) => {
    const a = M0('R4', k) - ld(k);
    if (i === K.length - 1) return E.push([a, M0('R4', 'end'), 1]);
    /* ชิ้นสั้นกว่าคลิปจริง: เห็นตอนกดสวิตช์ 0.9 วิ แล้วข้ามไปช่วงท้ายที่ชั้นโหลดเสร็จ (ก่อนปิดชั้น ~0.6 วิ) */
    const d = T(K[i + 1]) - ld(K[i + 1]) - T(k) + ld(k), z = Math.min(...Object.values(MK.R4).filter(v => v > a + ld(k) + .1)) - 0.6;
    if (a + d >= z - 0.2) E.push([a, a + d, 1]); else { const h = d < 2 ? .55 : .9; E.push([a, a + h, 1], [z - (d - h), z, 1]); }
  });
  return E;
};
/* ฉาก 2 ผืนป่า: การเล่นย้อนในคลิป R2 จบ (29 ก.พ.) ที่ ~12.7 วิ (ตรวจจากภาพ) — ยืดให้จบพร้อมคำสุดท้ายของ N2 "…ในพื้นที่เดิม" (ผู้ใช้สั่ง) */
const R2END = 12.4, N2END = .6 + VO.N2.seg.at(-1)[1];
/* ฉากเตรียมกำลัง (N10) และภาพก่อน/หลังไฟ (N11): [จาก, ถึง (วินาทีในคลิป), จบที่วินาทีในฉาก] ให้ภาพเปลี่ยนตรงคำ · เสียงเริ่มที่ 0.4 */
const LSA = .4 + (VO.N10?.dur ?? 14) + .8, LSB = .4 + (VO.N11?.dur ?? 14) + 1;
const upto = L => { let o = 0; return L.map(([a, b, z]) => { const x = [a, b, +((b - a) / (z - o)).toFixed(3)]; /* ช่วงกล้องเคลื่อนต้องได้ 1 พอดี ไม่งั้นมีเฟรมซ้ำ/ข้าม = กระตุก */ o = z; return x; }); };
const eR9 = (w => upto([[0, M0('R9', 'axs') + .2, w - 4.78], [M0('R9', 'zoom') - 1, M0('R9', 'zoom') + 3.08, w - .7], [M0('R9', 'wqd') - .7, M0('R9', 'wqd'), w], [M0('R9', 'wqd'), M0('R9', 'wqd') + LSA - w, LSA]]))(.4 + Q('N10', 'water'));
const eR8 = upto([[0, M0('R8', 'drag'), 3.4], [M0('R8', 'drag'), M0('R8', 'drag') + 3.2, 6.6], [M0('R8', 'pts'), 6.1, .4 + Q('N11', 'size')], [M0('R8', 'edge'), 8.55, .45 + Q('N11', 'list')], [M0('R8', 'list'), M0('R8', 'list') + LSB - .45 - Q('N11', 'list'), LSB]]);
/* ฉาก 9 มือถือ: กดเดินเท้า → เดินตามเข็มทิศ → เข้าเขตจุดไฟ (ตัดจากคลิป walk ของวิดีโอโหมดภาคสนาม) */
/* ฉาก "เห็นไฟจากดาวเทียม" ตามเสียง N3 (เริ่มที่ .5): จุดขึ้นตอน "แล้วจุดใหม่จะปรากฏ" · เริ่มแตะจุดตอน "แตะที่จุด" · เลื่อนแผงก่อน "ประวัติการเกิดไฟ" 1.3 วิ (กราฟเข้าจอพอดี) · ตัดช่วงแผงนิ่งก่อนเลื่อน (ช่วงกล้องเคลื่อนเล่นความเร็ว 1) */
const R3C = M0('R3', 'click'), aNew = .5 + Q('N3', 'new') - .05, aTap = .5 + Q('N3', 'tap') - .05, aScr = .5 + Q('N3', 'hist') - 1.3;
const eR3 = [[0, 1.2, 1.2 / aNew], [1.2, R3C, (R3C - 1.2) / (aTap - aNew)], [R3C, R3C + aScr - aTap, 1], [M0('R3', 'scroll'), M0('R3', 'end'), 1]];
/* ฉากดาวเทียมรอบถัดไป: หน่วงต้นคลิป ให้แผงเปิดก่อน "บอกเวลานับถอยหลัง" และเส้นโคจรขึ้นตอน "พร้อมแสดงเส้นทางโคจร" */
const eR3b = [[0, .02, .02 / 2.2], [0, 14, 1]]; /* ค้างเฟรมแรก 2.2 วิ แล้วเล่นความเร็วจริง (ยืดคลิป = เคอร์เซอร์กระตุก) */
const EDL = { R3: eR3, R3b: eR3b, R7b: [[6, 9.3, 1], [20.5, 27, 2], [33.4, 39, 1]], R8: eR8, R9: eR9, R2: [[0, R2END, R2END / N2END], [R2END, R2END + 2.5, 1]], R4: MK.R4 ? edlR4() : null, R5: MK.R5 ? [[0, 9.9, 1], [M0('R5', 'hcl') - 1.2, M0('R5', 'end'), 1]] : null };
const edlLen = n => EDL[n].reduce((t, [a, b, r]) => t + (b - a) / r, 0);
/* เวลาในคลิป → เวลาในฉาก (ช่วงที่ถูกตัดทิ้ง = ต้นชิ้นถัดไป) */
const edlMap = (n, t) => { let o = 0; for (const [a, b, r] of EDL[n]) { if (t < a) return o; if (t <= b) return o + (t - a) / r; o += (b - a) / r; } return o; };
const M = (n, k, d = 0) => { const t = M0(n, k, d); return EDL[n] ? edlMap(n, t) : t; };
/* ข้อความล่างตามจังหวะในคลิป: [[ชื่อเหตุการณ์, ข้อความ], ...] — บรรทัดแรกขึ้นตั้งแต่ต้นฉาก */
const byMarks = (n, items, len) => items.map(([k, t], i) => ({ t, from: i ? s(typeof k === 'number' ? k : M(n, k)) : 15, to: i < items.length - 1 ? s(typeof items[i + 1][0] === 'number' ? items[i + 1][0] : M(n, items[i + 1][0])) : len }));
/* ฉากที่ใช้คลิปยาว (R3 R3b R4 R5) ยาวเท่าคลิป เล่นความเร็วจริง */
const L = (n, d) => (MK[n] ? (EDL[n] ? edlLen(n) : M0(n, 'end')) : d);
/* ฉาก 3: ช่วงเลื่อนแผงท้ายฉาก (หลัง 'rest') เล่นเร็ว 2 เท่า */
/* ฉาก 3 จบเมื่อเสียงบรรยายจบ (ผู้ใช้สั่ง) — ท่อนแบบจำลอง+ควันไฟ วางตอนแผงเลื่อนถึงหัวข้อแบบจำลอง */
const R3V = M('R3', 'model') + VO.N3.seg.at(-1)[1] - Q('N3', 'model') + .1;
/* ฉาก 2 (ผืนป่า): เล่นย้อนจบพร้อมเสียง N2 · ฉาก 6: ยาวตามเสียง N7 */
const PLAN = [['S1', L('R1', 13.5)], ['S2', .6 + (VO.N2?.dur ?? 10.5) + 1.6], ['S3', Math.min(L('R3', 40), R3V + 0.8)], ['S3b', L('R3b', 16)], ['S4', L('R4', 40)], ['SA', LSA], ['S5', L('R5', 45)], ['S5b', .5 + VO.N14.dur + 1], ['SB', LSB], ['S6', .4 + (VO.N7?.dur ?? 12.5) + .6], ['S7', .5 + VO.N8.dur + .9], ['S9', .5 + VO.N12.dur + 1], ['S10', .5 + VO.N13.dur + 1], ['S11', .5 + VO.N15.dur + 1.2], ['S12', .5 + VO.N16.dur + 1.3], ['S8', .3 + VO.N9.dur + 2.6]];
let t0 = 0;
const SC = PLAN.map(([k, d]) => { const a = t0; t0 += d; return [k, a, t0]; });
export const TOTAL = s(SC[SC.length - 1][2]);

/* คลิปจากเว็บจริง ยืด/หดให้พอดีความยาวที่กำหนด */
const Clip = ({ n, len, style, from = 0, rate: r0 }) => {
  const d = CLIPS[n];
  if (!d) return <AbsoluteFill style={{ background: '#2a3a30', color: '#fff', fontSize: 40, display: 'grid', placeItems: 'center', fontFamily: FONT }}>ยังไม่มีคลิป {n}</AbsoluteFill>;
  const rate = r0 || Math.max(.35, Math.min(3, (d - from) / len));
  return <OffthreadVideo src={staticFile(`clips/${n}.mp4`)} playbackRate={rate} startFrom={s(from)} muted style={{ width: '100%', height: '100%', objectFit: 'cover', ...style }} />;
};

/* คลิปที่ตัดต่อตาม EDL */
const EClip = ({ n }) => {
  let o = 0;
  return EDL[n].map(([a, b, r], i) => { const st = o; o += (b - a) / r; return <Sequence key={i} from={s(st)} durationInFrames={s(o) - s(st)} layout="none"><Clip n={n} len={(b - a) / r} from={a} rate={r} /></Sequence>; });
};

/* เสียงบรรยาย public/voice/all.mp3 (ไฟล์เดียว) แบ่งท่อนด้วย off ใน voice.json — parts: [จากวินาที, ถึงวินาที (ในไฟล์), วางที่วินาทีในฉาก]
   เวลาคำจาก record/split-all.mjs → voice.json · ถ้าชนท่อนก่อนจะเลื่อนไปต่อท้าย (เว้น 0.25 วิ) */
const VOL = 1.1; /* พีคไฟล์ต้นฉบับ ~0.88 — มากกว่า 1.14 เสียงแตก */
const Voice = ({ n, parts }) => {
  const v = VO[n]; if (!v) return null;
  let t = 0;
  return (parts || [[0, v.dur, .4]]).map(([a, z, at], i) => {
    const st = Math.max(at, t); t = st + (z - a) + .25;
    return (
      <Sequence key={i} from={s(st)} durationInFrames={s(z - a) + 1} layout="none" name={`${n}.${i + 1}`}>
        <Audio src={staticFile('voice/' + (v.file || 'all.mp3'))} trimBefore={s(v.off + a)} trimAfter={s(v.off + a) + s(z - a) + 1} volume={VOL} />
      </Sequence>
    );
  });
};

/* เฟดดำระหว่างฉาก */
const Dip = ({ len }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 8, len - 8, len], [1, 0, 0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ background: '#000', opacity: o, pointerEvents: 'none' }} />;
};

const S1 = ({ len }) => {
  const o = useFade(s(4), len + 20, 18), r = useRise(s(4));
  return (
    <AbsoluteFill>
      <Clip n="R1" rate={1} />
      <Voice n="N1" />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg,rgba(0,0,0,.0) 40%,rgba(0,0,0,.55))' }} />
      <div style={{ position: 'absolute', left: 110, bottom: 130, opacity: o, transform: `translateY(${(1 - r) * 30}px)`, fontFamily: FONT, color: '#fff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <Img src={staticFile('icon.svg')} style={{ width: 96, height: 96 }} />
          <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: -1 }}>FireMap<span style={{ background: C.green2, borderRadius: 14, padding: '0 16px', marginLeft: 10 }}>DPKY</span></div>
        </div>
        <div style={{ fontSize: 46, fontWeight: 600, marginTop: 10, textShadow: '0 2px 12px rgba(0,0,0,.5)' }}>ระบบติดตาม วิเคราะห์ และแจ้งเตือนไฟป่า กลุ่มป่าดงพญาเย็น-เขาใหญ่</div>
      </div>
    </AbsoluteFill>
  );
};

/* ป้ายชื่อพื้นที่อนุรักษ์ 5 แห่ง + เส้นโยง (ผู้ใช้สั่ง 24 ธ.ค.) — ป้ายอยู่นอกแนวเขตเสมอ ตรวจด้วย node record/areas.mjs · ขึ้นตอนเสียงพูด "ประกอบด้วยพื้นที่ป่าอนุรักษ์ห้าแห่ง" */
const AreaLabels = ({ at }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      {AREAS.map(({ name, box: [x, y, w], from: [a, b], to: [c, d] }, i) => {
        const t0 = at + i * 8, o = interpolate(f, [t0, t0 + 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }), k = interpolate(f, [t0 + 5, t0 + 17], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        const X = a + (c - a) * k, Y = b + (d - b) * k;
        return (
          <div key={name} style={{ opacity: o }}>
            <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0 }}>
              <line x1={a} y1={b} x2={X} y2={Y} stroke="#fff" strokeWidth="9" strokeLinecap="round" /><line x1={a} y1={b} x2={X} y2={Y} stroke="#14532d" strokeWidth="4" strokeLinecap="round" />
              <circle cx={c} cy={d} r={11 * Math.max(0, (k - .8) / .2)} fill="#14532d" stroke="#fff" strokeWidth={k > .8 ? 4 : 0} />
            </svg>
            <div style={{ position: 'absolute', left: x, top: y, width: w, height: 60, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#14532d', color: '#fff', border: '3px solid #fff', borderRadius: 14, fontSize: 32, fontWeight: 700, whiteSpace: 'nowrap', boxShadow: '0 6px 20px rgba(0,0,0,.35)' }}>{name}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const S2 = ({ len }) => (
  <AbsoluteFill>
    <EClip n="R2" />
    <AreaLabels at={s(.6 + Q('N2', 'five'))} />
    <Voice n="N2" parts={[[0, VO.N2.dur, .6]]} />
    <Kicker n="1" title="ผืนป่ามรดกโลกที่ต้องเฝ้าระวัง" />
    <Tag top={150} left={72}>ข้อมูลจริง · ไฟป่าเดือน ก.พ. 2563</Tag>
    <Lower lines={[{ t: 'มรดกโลกทางธรรมชาติ · พื้นที่ป่าอนุรักษ์ 5 แห่ง · สถานีควบคุมไฟป่า 7 แห่ง', from: 15, to: s(.6 + Q('N2', 'repeat')) }, { t: 'ไฟเกิดซ้ำทุกฤดูแล้ง', from: s(.6 + Q('N2', 'repeat')), to: len - s(.8) } /* คำบรรยายหายก่อน แล้วค่อยตัด (ผู้ใช้สั่ง) */]} />
  </AbsoluteFill>
);

const S3 = ({ len }) => (
  <AbsoluteFill>
    <EClip n="R3" />
    <Voice n="N3" parts={[[0, Q('N3', 'model') - .1, .5], [Q('N3', 'model') - .1, VO.N3.dur, M('R3', 'model')]]} />
    <Kicker n="2" title="เห็นไฟจากดาวเทียม แบบใกล้เวลาจริง" />
    <Tag top={150} left={72} from={s(M('R3', 'demo', 1))}>จุดความร้อนจำลอง เพื่อสาธิตการใช้งาน</Tag>
    <Lower right={380} lines={byMarks('R3', [
      ['_', <>จุดความร้อนรอบใหม่ อัปเดตบนแผนที่อัตโนมัติ<br /><span style={{ fontSize: 32, opacity: .85 }}>[ ข้อมูลจาก Land Fire Alerts Thailand (WFSRU/ThaiREN) ]</span></>],
      ['click', 'แตะจุด ดูพิกัด พื้นที่อนุรักษ์ ชนิดป่า ความลาดชัน และสภาพอากาศ'],
      ['scroll', 'ประวัติไฟในบริเวณ ย้อนหลังถึงปีงบประมาณ 2561'],
      ['model', 'แบบจำลองคลื่นแนวไฟ คาดการณ์ทิศทางและพื้นที่การลุกลาม'],
      ['rest', 'ทิศทางควันไฟ ฝุ่น PM2.5 สภาพอากาศ และระดับอันตรายไฟป่า ณ จุดไฟ'],
    ], len)} />
  </AbsoluteFill>
);

const S3b = ({ len }) => (
  <AbsoluteFill>
    <EClip n="R3b" />
    <Voice n="N4" />
    <Kicker n="3" title="รู้ล่วงหน้า ดาวเทียมจะผ่านเมื่อไร" />
    <Lower right={380} lines={byMarks('R3b', [
      ['_', 'นับถอยหลังรอบถัดไปของดาวเทียม NOAA-20 และ NOAA-21 เหนือกลุ่มป่า'],
      ['map', 'แสดงเส้นทางโคจรและแนวสแกนของดาวเทียมบนแผนที่'],
      [12.3, 'วางแผนเฝ้าระวังให้ตรงกับเวลาที่ดาวเทียมผ่าน'],
    ], len)} />
  </AbsoluteFill>
);

const S4 = ({ len }) => (
  <AbsoluteFill>
    <EClip n="R4" />
    <Voice n="N5" parts={[[0, VO.N5.dur, N5AT]]} />
    <Kicker n="4" title="อากาศ ความเสี่ยง และฝุ่น" />
    <Lower right={380} lines={byMarks('R4', [
      ['wx', 'ทิศทางและความเร็วลม'],
      ['fwi', 'ระดับอันตรายไฟป่า (FDRS กรมอุทยานฯ)'],
      ['kdd', 'วันแล้งต่อเนื่อง (CDD) กรมอุตุนิยมวิทยา'],
      ['ndmi', 'ความแห้งของพืช (NDMI) จากภาพดาวเทียม'],
      ['burn', 'พื้นที่เผาไหม้จากภาพดาวเทียม'],
      ['rep', 'พื้นที่เผาซ้ำซาก จากระบบตามรอยเผา (สสน.)'],
      ['vr', 'อัตราการระบายอากาศ'],
      ['pm', 'ฝุ่น PM2.5'],
      ['3d', 'ภูมิประเทศ 3 มิติ'],
    ], len)} />
  </AbsoluteFill>
);

/* ฉากเตรียมกำลัง (เสียง N10) — ไม่แสดงตัวเลข % เวลาเข้าถึง (ผู้ใช้สั่ง) */
const SA = ({ len }) => (
  <AbsoluteFill>
    <EClip n="R9" />
    <Voice n="N10" />
    <Kicker n="5" title="เตรียมกำลังเข้าพื้นที่" />
    <Tag top={150} left={72}>ค่าประมาณจากการคำนวณ</Tag>
    <Lower right={380} lines={[
      { t: 'เวลาเข้าถึงโดยประมาณ จากหน่วยหรือฐานที่ใกล้ที่สุด', from: 15, to: s(M('R9', 'wqd')) },
      { t: 'แหล่งน้ำในป่า ที่พบจากภาพดาวเทียม', from: s(M('R9', 'wqd')), to: len }]} />
  </AbsoluteFill>
);

/* กรอบเน้นแถว "พื้นที่เผาไหม้ (ประมาณจากภาพ)" ตอนเสียงพูดถึงขนาดพื้นที่ */
const Ring = ({ from, to }) => { const f = useCurrentFrame(); return f < from || f >= to ? null : <div style={{ position: 'absolute', left: 1036, top: 564, width: 504, height: 40, borderRadius: 10, border: `4px solid ${C.fire}`, opacity: Math.min(1, (f - from) / 8) }} />; };

/* ฉากภาพก่อน/หลังไฟ (เสียง N11) — ไฟทับลาน ต.ครบุรีใต้ 5–14 ก.พ. 2567 (ผู้ใช้เลือก) */
/* ภาพนิ่งจากเว็บจริง (public/shots, 16:9) ซูมช้าไปหาจุดที่พูดถึง · K = [[วินาที, ซูม, x%, y%], ...] (x,y = จุดกลางที่ต้องการให้เห็น) */
const Zoom = ({ K, style, children }) => {
  const f = useCurrentFrame() / FPS, T = K.map(k => k[0]), o = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: t => t * t * (3 - 2 * t) }, g = i => interpolate(f, T, K.map(k => k[i]), o), z = g(1);
  const cl = v => Math.max(50 / z, Math.min(100 - 50 / z, v)), x = cl(g(2)), y = cl(g(3));
  return <div style={{ position: 'absolute', width: '100%', height: '100%', transformOrigin: '0 0', transform: `scale(${z}) translate(${50 / z - x}%,${50 / z - y}%)`, ...style }}>{children}</div>;
};
const Still = ({ f: file, ...o }) => <Zoom {...o}><Img src={staticFile('shots/' + file)} style={{ width: '100%', height: '100%' }} /></Zoom>;
/* กรอบเน้นบนจอ (พิกัด px ของวิดีโอ) */
const Mark = ({ x, y, w, h, from, to = 99999 }) => <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, border: `7px solid ${C.fire}`, borderRadius: 18, opacity: useFade(from, to, 8), boxShadow: '0 0 0 4px rgba(255,255,255,.75)' }} />;

/* ฉาก 7: บริเวณที่มักเกิดไฟ (NP) + สรุปวันนี้ (DW) — แผนที่ NP เป็นภาพนิ่ง · DW เป็นคลิป R12: เมาส์ชี้ป้ายย่อ คลิก การ์ดขยาย แล้วซูมเข้าช้าๆ เลื่อนลงถึงแถวฝุ่น (ผู้ใช้สั่ง 31 ธ.ค. 69) */
const S5b = ({ len }) => {
  const q = k => .5 + Q('N14', k), d = q('day'), at = d + 1, c0 = at - M0('R12', 'click'), ce = M0('R12', 'end') - .1, end = len / FPS;
  return (
    <AbsoluteFill style={{ background: '#dfe8dc' }}>
      <Voice n="N14" parts={[[0, VO.N14.dur, .5]]} />
      <Still f="np.jpg" K={[[0, 1.02, 50, 50], [q('prone') + .6, 1.02, 50, 50], [q('prone') + 2.8, 1.7, 47, 30], [d, 1.74, 47, 30]]} />
      <AbsoluteFill style={{ opacity: interpolate(useCurrentFrame(), [s(d) - 10, s(d) + 4], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
        <Zoom K={[[0, 1.4, 65, 35], [at + .8, 1.4, 65, 35], [at + 3.7, 2, 86, 33], [at + 4, 2, 86, 33], [end - .7, 2, 86, 63]]}>
          <Sequence from={s(c0)} durationInFrames={s(ce)} layout="none"><Clip n="R12" len={ce} rate={1} /></Sequence>
          <Sequence from={s(c0) + s(ce)} layout="none"><Clip n="R12" len={60} from={ce} rate={.001} /></Sequence>
        </Zoom>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: interpolate(useCurrentFrame(), [s(d) - 16, s(d) - 4], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}><Kicker n="7" title="รู้ว่าควรเฝ้าที่ไหน และวันนี้เสี่ยงแค่ไหน" /></AbsoluteFill>
      <Tag to={s(d)}>คิดจากสถิติ ปีงบประมาณ 2561–2569 · ไม่ใช่ค่าทางการ</Tag>
      <Lower left={760} lines={[{ t: 'บริเวณที่มักเกิดไฟในแต่ละเดือน (ตัวอย่าง: กุมภาพันธ์)', from: 15, to: s(d) }]} />
      <Lower right={1040} lines={[{ t: 'สรุปวันนี้ (ตัวอย่าง: 31 ธ.ค. 2569)', from: s(d), to: len }]} />
    </AbsoluteFill>
  );
};

const SB = ({ len }) => (
  <AbsoluteFill style={{ background: 'linear-gradient(135deg, #1b3a28, #0e1d15)' }}>
    <div style={{ position: 'absolute', left: 200, top: 146, width: 1520, height: 855, borderRadius: 18, overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,.5)' }}><EClip n="R8" /></div>
    <Ring from={s(M('R8', 'edge'))} to={s(M('R8', 'list'))} />
    <Voice n="N11" />
    <Kicker n="8" title="เห็นร่องรอยหลังไฟ จากภาพดาวเทียม" />
    <Tag top={64}>ประมาณจากภาพดาวเทียม ไม่ใช่ข้อมูลทางการ</Tag>
    <Lower lines={[
      { t: 'เทียบภาพก่อนและหลังไฟ · อุทยานแห่งชาติทับลาน ก.พ. 2567', from: 15, to: s(M('R8', 'pts')) },
      { t: 'ร่องรอยไหม้ตรงกับจุดความร้อน พร้อมขนาดพื้นที่โดยประมาณ', from: s(M('R8', 'pts')), to: s(M('R8', 'list')) },
      { t: 'ย้อนดูได้กว่า 900 เหตุการณ์ ตั้งแต่ปีงบประมาณ 2561', from: s(M('R8', 'list')), to: len }]} />
  </AbsoluteFill>
);

const S5 = ({ len }) => (
  <AbsoluteFill>
    <EClip n="R5" />
    <Voice n="N6" parts={[[0, Q('N6', 'grp') - .1, .5], [Q('N6', 'grp') - .1, VO.N6.dur, M('R5', 'hcl')]]} />
    <Kicker n="6" title="สถิติย้อนหลังเพื่อวางแผน" left={470} />
    <Lower left={420} right={380} lines={byMarks('R5', [
      ['_', 'ข้อมูลย้อนหลังตั้งแต่ปีงบประมาณ 2561 แยกรายปี รายเดือน และรายพื้นที่'],
      ['fy', 'ปีงบประมาณ 2569 · เทียบกับปีก่อนและค่าเฉลี่ยหลายปี'],
      ['hcl', 'กองจุดความร้อนรายวัน'],
      ['hgp', 'กองจุดความร้อนรวม และจุดเริ่มต้นของไฟ'],
      ['har', 'พื้นที่จุดความร้อนรวม (ประมาณจากจุด ไม่ใช่รอยไหม้จริง)'],
      ['top', 'กองใหญ่สุดของปีงบ 2569 · ซูมดูรายละเอียดได้ทันที'],
    ], len)} />
  </AbsoluteFill>
);

/* ขั้นในเส้นเวลา ดาวเทียมผ่าน → แจ้งเตือน */
export const TgLogo = ({ size = 64 }) => (
  <svg width={size} height={size} viewBox="0 0 240 240" aria-label="Telegram"><circle cx="120" cy="120" r="120" fill="#229ED9" /><path fill="#fff" d="M53.6 117.4l121-46.6c5.6-2 10.5 1.4 8.7 9.9l-20.6 97c-1.5 6.9-5.6 8.6-11.4 5.3l-31.4-23.2-15.2 14.6c-1.7 1.7-3.1 3.1-6.3 3.1l2.2-31.9 58.1-52.5c2.5-2.2-.6-3.5-3.9-1.3l-71.8 45.2-30.9-9.7c-6.7-2.1-6.8-6.7 1.5-9.9z" /></svg>
);

const Step = ({ at, icon, time, text, color }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), r = spring({ frame: f - at, fps, config: { damping: 200 } });
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 26, opacity: r, transform: `translateX(${(1 - r) * 60}px)` }}>
      <div style={{ width: 96, height: 96, borderRadius: 48, background: color, display: 'grid', placeItems: 'center', fontSize: 48, flex: 'none', boxShadow: '0 8px 24px rgba(0,0,0,.35)' }}>{icon}</div>
      <div><div style={{ fontSize: 54, fontWeight: 800, lineHeight: 1.1 }}>{time}</div><div style={{ fontSize: 30, fontWeight: 600, opacity: .9 }}>{text}</div></div>
    </div>
  );
};

const S6 = ({ len }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const a = spring({ frame: f - 5, fps, config: { damping: 200 } });
  const g = spring({ frame: f - s(6), fps, config: { damping: 200 } }), q = useFade(s(6.8), 99999, 15);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 30% 30%, #2e5a3e, ${C.green} 60%, #10261a)`, fontFamily: FONT, color: '#fff' }}>
      <Kicker n="9" title="แจ้งเตือนถึงมือเจ้าหน้าที่ อย่างรวดเร็ว" />
      <Voice n="N7" />
      <div style={{ position: 'absolute', left: 300, top: 150 }}>
        <PhoneFrame h={760} style={{ transform: `translateY(${(1 - a) * 400}px) rotate(-2deg)` }}><ChatMock app="tg" at={s(2.8)} tapAt={s(10)} /></PhoneFrame>
      </div>
      <Tag top={170} left={72} color="rgba(214,48,43,.9)">ภาพจำลอง</Tag>
      <div style={{ position: 'absolute', right: 72, top: 52, display: 'flex', alignItems: 'center', gap: 18, background: 'rgba(255,255,255,.95)', color: '#16201a', borderRadius: 22, padding: '12px 26px 12px 14px', opacity: a, boxShadow: '0 10px 30px rgba(0,0,0,.3)' }}>
        <TgLogo size={78} />
        <div><div style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.1 }}>Telegram</div><div style={{ fontSize: 22, fontWeight: 600, opacity: .75 }}>แอปส่งข้อความ ติดตั้งฟรีบนมือถือ</div></div>
      </div>
      <div style={{ position: 'absolute', left: 820, top: 230, display: 'flex', flexDirection: 'column', gap: 0 }}>
        <Step at={s(.6)} icon="🛰️" time="13:02 น." text="ดาวเทียมสแกนผ่าน ตรวจพบจุดความร้อน" color="#3a6ea5" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 26, height: 190 }}>
          <div style={{ width: 96, display: 'flex', justifyContent: 'center' }}><div style={{ width: 8, height: 190 * g, background: 'linear-gradient(#7fb2e5,#ffb347)', borderRadius: 4, alignSelf: 'flex-start' }} /></div>
          <div style={{ opacity: g, background: 'rgba(255,179,71,.18)', border: '3px solid #ffb347', borderRadius: 18, padding: '10px 26px', fontSize: 46, fontWeight: 800, color: '#ffd28a' }}>⏱ ภายในราว 40 นาที</div>
        </div>
        <Step at={s(2.8)} icon={<TgLogo size={96} />} time="13:42 น." text="แจ้งเตือนเข้าแอป Telegram อัตโนมัติ" color="#fff" />
        <div style={{ marginTop: 34, fontSize: 24, opacity: q * .8, maxWidth: 820, lineHeight: 1.5 }}>วัดจริงจากระบบ 168 รอบดาวเทียมผ่าน (14 พ.ย.–27 ธ.ค. 2569)<br />ค่ากลาง 40 นาที (กลางวัน 34 · กลางคืน 46) นับจากดาวเทียมสแกนจนระบบพบจุด</div>
      </div>
      <Lower lines={[{ t: 'ดาวเทียมพบจุด → แจ้งเตือนอัตโนมัติทาง Telegram ภายในราว 40 นาที', from: 15, to: s(.4 + Q('N7', 'tap')) }, { t: 'แตะปุ่ม เปิดตรงไปยังตำแหน่งไฟบนแผนที่', from: s(.4 + Q('N7', 'tap')), to: len }]} />
    </AbsoluteFill>
  );
};

const S7 = ({ len }) => {
  const tF = s(.5 + Q('N8', 'field')), tR = s(.5 + Q('N8', 'rep')), f = useCurrentFrame(), { fps } = useVideoConfig();
  const a = spring({ frame: f - 5, fps, config: { damping: 200 } }), b2 = spring({ frame: f - tF, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(135deg, #1b3a28, #0e1d15)` }}>
      <Kicker n="10" title="ใช้ได้ทั้งในสำนักงานและในป่า" />
      <Tag top={40} from={tF}>จุดความร้อนและการเดินจำลอง เพื่อสาธิต</Tag>
      <Voice n="N8" parts={[[0, VO.N8.dur, .5]]} />
      <div style={{ position: 'absolute', left: 90, top: 190, width: 1180, height: 664, borderRadius: 18, overflow: 'hidden', border: '14px solid #222', boxShadow: '0 30px 80px rgba(0,0,0,.5)', opacity: a, transform: `scale(${.9 + a * .1})` }}>
        <Clip n="R7a" len={len / FPS} />
      </div>
      <div style={{ position: 'absolute', left: 1390, top: 120, opacity: b2, transform: `translateX(${(1 - b2) * 300}px)` }}>
        <PhoneFrame w={360} h={740} notch={false}><Sequence from={tF} layout="none"><EClip n="R7b" /></Sequence></PhoneFrame>
      </div>
      <Lower lines={[{ t: 'แดชบอร์ดสรุปสถานการณ์บนจอใหญ่', from: 15, to: tF }, { t: 'โหมดภาคสนาม นำทางถึงจุดไฟ ใช้ได้แม้ไม่มีสัญญาณ', from: tF, to: tR }, { t: 'รายงานประจำเดือนอัตโนมัติ', from: tR, to: len }]} />
    </AbsoluteFill>
  );
};

/* ฉากคู่ มือถือซ้าย + จอศูนย์ขวา (ฉาก 10, 11) z = 0..1 ซูมจอศูนย์ */
const Duo = ({ len, phone, desk, z = 0, k = .55, origin = '100% 78%' }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), sp = at => spring({ frame: f - at, fps, config: { damping: 200 } }), a = sp(5), b2 = sp(12);
  return (<>
    <div style={{ position: 'absolute', left: 80, top: 134, opacity: a, transform: `translateX(${(a - 1) * 200}px)` }}>
      <PhoneFrame w={374} h={777} notch={false}><Clip n={phone} len={len / FPS} rate={1} /></PhoneFrame>
    </div>
    <div style={{ position: 'absolute', left: 510, top: 141, width: 1340, height: 763, borderRadius: 18, overflow: 'hidden', border: '14px solid #222', boxShadow: '0 30px 80px rgba(0,0,0,.5)', opacity: b2, transform: `scale(${.94 + b2 * .06})` }}>
      <div style={{ width: '100%', height: '100%', transform: `scale(${1 + z * k})`, transformOrigin: origin }}><Clip n={desk} len={len / FPS} rate={1} /></div>
    </div>
  </>);
};
/* ฉาก 11 ติดตามทีม (record/team.mjs เวลาตรงเสียง N13) */
const S10 = ({ len }) => {
  const q = k => s(.5 + Q('N13', k));
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(135deg, #1b3a28, #0e1d15)' }}>
      <Voice n="N13" parts={[[0, VO.N13.dur, .5]]} />
      <Duo len={len} phone="R11f" desk="R11c" />
      <Kicker n="12" title="ติดตามทีมในพื้นที่แบบสด" />
      <Tag top={66}>ภาพจำลอง · สำหรับเจ้าหน้าที่ที่ลงทะเบียน</Tag>
      <Lower lines={[{ t: 'ใส่รหัสภารกิจ แล้วแชร์ตำแหน่ง', from: 15, to: q('see') }, { t: 'เห็นทุกทีมบนแผนที่ พร้อมเส้นทางและจุดเช็กอิน', from: q('see'), to: q('lost') }, { t: 'ทีมที่ขาดสัญญาณ แสดงเป็นสีเทาพร้อมเวลาล่าสุด', from: q('lost'), to: q('end') }, { t: 'จบภารกิจ ลบตำแหน่งทั้งหมด', from: q('end'), to: len }]} />
    </AbsoluteFill>
  );
};

/* ฉาก 10 ติดต่อศูนย์สั่งการ: มือถือหน้างาน + จอศูนย์ อัดด้วย record/desk.mjs ให้เวลาตรงเสียง N12 (คลิปเริ่มพร้อมฉาก ความเร็ว 1) */
/* ฉาก 13: นัดเวลากลับ (QB) — ภาพนิ่งจากเว็บจริงต่อ Worker จำลองในเครื่อง ชื่อ/เบอร์สมมุติ */
const S11 = ({ len }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), q = k => s(.5 + Q('N15', k)), sp = at => spring({ frame: f - at, fps, config: { damping: 200 } }), a = sp(5), b2 = sp(12), on = at => interpolate(f, [at - 5, at + 5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }), full = { position: 'absolute', width: '100%', height: '100%', objectFit: 'cover' };
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(135deg, #1b3a28, #0e1d15)' }}>
      <Voice n="N15" parts={[[0, VO.N15.dur, .5]]} />
      <div style={{ position: 'absolute', left: 80, top: 134, opacity: a, transform: `translateX(${(a - 1) * 200}px)` }}>
        <PhoneFrame w={374} h={777} notch={false}><Img src={staticFile('shots/b_form.jpg')} style={full} /><Img src={staticFile('shots/b_field.jpg')} style={{ ...full, opacity: on(q('set') + 62) }} /></PhoneFrame>
      </div>
      <div style={{ position: 'absolute', left: 510, top: 141, width: 1340, height: 763, borderRadius: 18, overflow: 'hidden', border: '14px solid #222', boxShadow: '0 30px 80px rgba(0,0,0,.5)', opacity: b2, transform: `scale(${.94 + b2 * .06})` }}>
        <Still f="b_desk0.jpg" K={[[0, 1, 50, 50], [.5 + Q('N15', 'late') - .3, 1, 50, 50], [.5 + Q('N15', 'late') + 1, 1.5, 0, 40]]} />
        <Still f="b_desk1.jpg" style={{ opacity: on(q('center')) }} K={[[0, 1, 50, 50], [.5 + Q('N15', 'up') - .4, 1, 50, 50], [.5 + Q('N15', 'up') + .9, 1.5, 100, 45]]} />
      </div>
      <Kicker n="13" title="นัดเวลากลับ เลยเวลาแล้วศูนย์รู้เอง" />
      <Tag top={66}>ภาพจำลอง · สำหรับเจ้าหน้าที่ที่ลงทะเบียน</Tag>
      <Lower lines={[{ t: 'ตั้งเวลานัดกลับ ก่อนเข้าป่าทุกครั้ง', from: 15, to: q('late') }, { t: 'เลยเวลาแล้วยังไม่รายงานตัว', from: q('late'), to: q('center') }, { t: 'ศูนย์ของหน่วยงานเห็นตำแหน่งล่าสุด และเบอร์โทร', from: q('center'), to: q('up') }, { t: 'ไม่มีใครตาม เรื่องส่งต่อถึง สบอ.1 ให้เอง', from: q('up'), to: len }]} />
    </AbsoluteFill>
  );
};
const S9 = ({ len }) => {
  const q = k => s(.5 + Q('N12', k)), f = useCurrentFrame();
  const z = interpolate(f, [q('order') - 24, q('order') + 6, q('off') + 78, q('off') + 104], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: t => t * t * (3 - 2 * t) });
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(135deg, #1b3a28, #0e1d15)' }}>
      <Voice n="N12" parts={[[0, VO.N12.dur, .5]]} />
      <Duo len={len} phone="R10f" desk="R10c" z={z} />
      <Kicker n="11" title="หน้างานติดต่อศูนย์สั่งการได้ทันที" />
      <Tag top={66}>ภาพจำลอง · สำหรับเจ้าหน้าที่ที่ลงทะเบียน</Tag>
      <Lower lines={[{ t: 'ส่งข้อความ ภาพถ่าย และพิกัด จากมือถือ', from: 15, to: q('see') }, { t: 'ศูนย์สั่งการเห็นตำแหน่งบนแผนที่', from: q('see'), to: q('order') }, { t: 'ตอบกลับ หรือสั่งการถึงทุกทีมจากจอเดียว', from: q('order'), to: q('off') }, { t: 'ไม่มีสัญญาณ ข้อความส่งเองเมื่อสัญญาณกลับมา', from: q('off'), to: len }]} />
    </AbsoluteFill>
  );
};

const LOGOS = [
  ['dnp.png', 'กรมอุทยานแห่งชาติ|สัตว์ป่า และพันธุ์พืช'],
  ['paro1.webp', 'สำนักบริหารพื้นที่อนุรักษ์ที่ 1|(ปราจีนบุรี)'],
  ['forest-fire-control.webp', 'ส่วนควบคุม|และปฏิบัติการไฟป่า'],
  ['thaplan-south.webp', 'สถานีควบคุมไฟป่าทับลาน|(ด้านทิศใต้)'],
];

const S8 = ({ len }) => {
  const tA = s(.3 + Q('N9', 'apk')), tJ = s(.3 + Q('N9', 'join')), f = useCurrentFrame(), { fps } = useVideoConfig();
  const o1 = useFade(0, tJ, 15), o2 = useFade((tJ - 12), len + 30, 15);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 40%, #24503a, #0d1d14)`, fontFamily: FONT, color: '#fff' }}>
      <Voice n="N9" parts={[[0, VO.N9.dur, .3]]} />
      <AbsoluteFill style={{ opacity: o1, display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 90 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <Img src={staticFile('icon.svg')} style={{ width: 84, height: 84 }} />
            <div style={{ fontSize: 80, fontWeight: 800 }}>FireMap<span style={{ background: C.green2, borderRadius: 12, padding: '0 14px', marginLeft: 8 }}>DPKY</span></div>
          </div>
          <div style={{ fontSize: 44, fontWeight: 600, marginTop: 24, lineHeight: 1.5 }}>เปิดใช้ได้ฟรี ไม่ต้องติดตั้ง ไม่ต้องล็อกอิน<br />ทั้งคอมพิวเตอร์และมือถือ</div>
          <div style={{ fontSize: 46, fontWeight: 800, marginTop: 30, color: '#ffd28a' }}>takiang71.github.io/fire-map-dpky</div>
          <div style={{ opacity: useFade(tA, 99999, 15), display: 'flex', alignItems: 'center', gap: 18, marginTop: 40, background: 'rgba(255,255,255,.1)', border: '2px solid rgba(255,255,255,.22)', borderRadius: 20, padding: '16px 26px', width: 'fit-content' }}>
            <svg width="54" height="54" viewBox="0 0 24 24" aria-hidden="true"><path fill="#3ddc84" d="M6 18c0 .55.45 1 1 1h1v3.5a1.5 1.5 0 003 0V19h2v3.5a1.5 1.5 0 003 0V19h1c.55 0 1-.45 1-1V8H6v10zM3.5 8A1.5 1.5 0 002 9.5v7a1.5 1.5 0 003 0v-7A1.5 1.5 0 003.5 8zm17 0A1.5 1.5 0 0019 9.5v7a1.5 1.5 0 003 0v-7A1.5 1.5 0 0020.5 8zm-4.97-5.84l1.3-1.3a.5.5 0 00-.7-.7l-1.48 1.48A5.96 5.96 0 0012 1c-.96 0-1.86.23-2.66.63L7.85.15a.5.5 0 10-.7.7l1.31 1.31A5.97 5.97 0 006 7h12a5.97 5.97 0 00-2.47-4.84zM10 5H9V4h1v1zm5 0h-1V4h1v1z"/></svg>
            <div style={{ fontSize: 32, fontWeight: 600, lineHeight: 1.4 }}>หรือติดตั้งเป็นแอปพลิเคชันบนมือถือ Android (ไฟล์ APK)<br /><span style={{ opacity: .8, fontSize: 28 }}>ติดต่อขอรับไฟล์ติดตั้งได้ที่ผู้พัฒนาระบบ</span></div>
          </div>
        </div>
        <div style={{ background: '#fff', padding: 22, borderRadius: 24 }}><Img src={staticFile('qr.svg')} style={{ width: 340, height: 340, display: 'block' }} /></div>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: o2, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: 40, fontWeight: 600, opacity: .85, marginBottom: 50 }}>ร่วมกันเฝ้าระวัง ปกป้อง</div>
        <div style={{ fontSize: 60, fontWeight: 800, marginTop: -36, marginBottom: 56, color: '#ffd28a' }}>ผืนป่ามรดกโลกดงพญาเย็น-เขาใหญ่</div>
        <div style={{ display: 'flex', gap: 60, alignItems: 'flex-start' }}>
          {LOGOS.map(([img, name], i) => {
            const r = spring({ frame: f - (tJ + 6) - i * 6, fps, config: { damping: 200 } });
            return (
              <div key={img} style={{ width: 340, textAlign: 'center', opacity: r, transform: `translateY(${(1 - r) * 30}px)` }}>
                <div style={{ height: 250, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Img src={staticFile('logo/' + img)} style={{ maxWidth: 240, maxHeight: 240, objectFit: 'contain', filter: 'drop-shadow(0 6px 16px rgba(0,0,0,.4))' }} />
                </div>
                <div style={{ fontSize: 28, fontWeight: 600, marginTop: 20, lineHeight: 1.45 }}>{name.split('|').map((x, j) => <div key={j}>{x}</div>)}</div>
              </div>
            );
          })}
        </div>
        {/* เครดิตผู้พัฒนา มุมขวาล่าง (ผู้ใช้สั่ง) */}
        <div style={{ position: 'absolute', right: 40, bottom: 22, whiteSpace: 'nowrap', fontSize: 21, fontWeight: 500, lineHeight: 1.5, opacity: useFade(tJ + 36, 99999, 15) * .9 }}>
          พัฒนาระบบโดย <b style={{ fontWeight: 700 }}>นายเกรียงไกร โพธิงาม</b> นักวิชาการป่าไม้ชำนาญการ
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ฉาก 14: วาดแผนที่เอง แล้วสำรองขึ้น Google Drive (R13: ชั้นตัวอย่าง + Google จำลอง ไม่ต่อบัญชีจริง) — วาด → เปิดสำรองอัตโนมัติ → เครื่องใหม่กู้คืน (ผู้ใช้สั่ง 31 ธ.ค. 69) */
const S12 = ({ len }) => {
  const q = k => .5 + Q('N16', k), m = k => M0('R13', k), b = q('bak') - .1, r = q('rest') - .1, a1 = m('saved') + .3, b1 = m('new') - .06, e1 = m('end') - .1, end = len / FPS, e = Math.min(end, r + 3.4);
  const P = [[0, b, 0, a1], [b, r, a1, b1], [r, e, m('new'), e1]], zo = r + (m('back') - m('new')) * (e - r) / (e1 - m('new'));
  return (
    <AbsoluteFill style={{ background: '#dfe8dc' }}>
      <Voice n="N16" parts={[[0, VO.N16.dur, .5]]} />
      <Zoom K={[[0, 1.02, 50, 50], [b - .5, 1.14, 60, 45], [b + .5, 1.14, 60, 45], [b + 1.4, 1.5, 50, 53], [zo - .3, 1.5, 50, 53], [zo + .7, 1.12, 40, 45], [end, 1.16, 40, 45]]}>
        {P.map(([x, y, c, d], i) => <Sequence key={i} from={s(x)} durationInFrames={s(y) - s(x)} layout="none"><Clip n="R13" len={y - x} from={c} rate={(d - c) / (y - x)} /></Sequence>)}
        <Sequence from={s(e)} layout="none"><Clip n="R13" len={60} from={e1} rate={.001} /></Sequence>
      </Zoom>
      <Kicker n="14" title="วาดแผนที่เอง สำรองขึ้น Google Drive" />
      <Tag left={64} top={138}>ข้อมูลจำลอง · สำหรับสมาชิก</Tag>
      <Lower lines={[{ t: 'วาดแนวกันไฟ เส้นทาง และจุดสำคัญ ได้เอง', from: 15, to: s(b) }, { t: 'กดปุ่ม “สำรอง…” แล้วเปิดสำรองอัตโนมัติ', from: s(b), to: s(r) }, { t: 'เปลี่ยนเครื่องหรือข้อมูลหาย กู้คืนได้', from: s(r), to: len }]} />
    </AbsoluteFill>
  );
};
const COMP = { S1, S2, S3, S3b, S4, SA, S5, S5b, SB, S6, S7, S9, S10, S11, S12, S8 };

export const Highlight = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Fonts />
    {SC.map(([k, a, b]) => {
      const X = COMP[k], len = s(b - a);
      return (
        <Sequence key={k} from={s(a)} durationInFrames={len} name={k}>
          <X len={len} />
          <Dip len={len} />
        </Sequence>
      );
    })}
  </AbsoluteFill>
);
