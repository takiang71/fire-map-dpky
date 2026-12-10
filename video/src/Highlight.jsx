/* วิดีโอไฮไลต์ FireMapDPKY · 8 ฉาก ~115 วิ · บทอยู่ที่ video/script.md */
import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig, spring } from 'remotion';
import { C, FONT, Fonts, Kicker, Lower, Tag, useFade, useRise } from './ui.jsx';
import { ChatMock, PhoneFrame } from './Phone.jsx';
import CLIPS from './clips.json';

export const FPS = 30;
const s = x => Math.round(x * FPS);

/* ช่วงของแต่ละฉาก (วินาที) — ตรงกับ script.md และ narration.txt */
const SC = [
  ['S1', 0, 10], ['S2', 10, 22], ['S3', 22, 40], ['S4', 40, 55],
  ['S5', 55, 68], ['S6', 68, 80], ['S7', 80, 98], ['S8', 98, 115],
];
export const TOTAL = s(SC[SC.length - 1][2]);

/* คลิปจากเว็บจริง ยืด/หดให้พอดีความยาวที่กำหนด */
const Clip = ({ n, len, style, from = 0 }) => {
  const d = CLIPS[n];
  if (!d) return <AbsoluteFill style={{ background: '#2a3a30', color: '#fff', fontSize: 40, display: 'grid', placeItems: 'center', fontFamily: FONT }}>ยังไม่มีคลิป {n}</AbsoluteFill>;
  const rate = Math.max(.35, Math.min(3, (d - from) / len));
  return <OffthreadVideo src={staticFile(`clips/${n}.mp4`)} playbackRate={rate} startFrom={s(from)} muted style={{ width: '100%', height: '100%', objectFit: 'cover', ...style }} />;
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
      <Clip n="R1" len={len / FPS} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg,rgba(0,0,0,.0) 40%,rgba(0,0,0,.55))' }} />
      <div style={{ position: 'absolute', left: 110, bottom: 130, opacity: o, transform: `translateY(${(1 - r) * 30}px)`, fontFamily: FONT, color: '#fff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <Img src={staticFile('icon.svg')} style={{ width: 96, height: 96 }} />
          <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: -1 }}>FireMap<span style={{ background: C.green2, borderRadius: 14, padding: '0 16px', marginLeft: 10 }}>DPKY</span></div>
        </div>
        <div style={{ fontSize: 46, fontWeight: 600, marginTop: 10, textShadow: '0 2px 12px rgba(0,0,0,.5)' }}>แผนที่สถานการณ์ไฟป่า กลุ่มป่าดงพญาเย็น-เขาใหญ่</div>
      </div>
    </AbsoluteFill>
  );
};

const S2 = ({ len }) => (
  <AbsoluteFill>
    <Clip n="R2" len={len / FPS} />
    <Kicker n="1" title="ผืนป่ามรดกโลกที่ต้องเฝ้าระวัง" />
    <Tag top={150} left={72}>ข้อมูลจริง · ไฟป่าเดือน ก.พ. 2563</Tag>
    <Lower lines={[{ t: 'มรดกโลกทางธรรมชาติ · พื้นที่อนุรักษ์ 7 แห่ง · สถานีควบคุมไฟป่า 8 แห่ง', from: 15, to: s(7) }, { t: 'ไฟเกิดซ้ำทุกฤดูแล้ง', from: s(7), to: len }]} />
  </AbsoluteFill>
);

const S3 = ({ len }) => (
  <AbsoluteFill>
    <Clip n="R3" len={len / FPS} />
    <Kicker n="2" title="เห็นไฟจากดาวเทียม แบบใกล้เวลาจริง" />
    <Tag top={150} left={72}>ตัวอย่างจากข้อมูลจริง ก.พ. 2563</Tag>
    <Lower lines={[{ t: 'ดึงจุดความร้อนจากดาวเทียมอัตโนมัติทุก 5 นาที', from: 15, to: s(7) }, { t: 'บอกพิกัด พื้นที่อนุรักษ์ ชนิดป่า ความลาดชัน และประวัติไฟในบริเวณนั้น', from: s(7), to: s(13) }, { t: 'จุดใหม่: คาดการณ์ทิศทางการลุกลามจากลมและภูมิประเทศ', from: s(13), to: len }]} />
  </AbsoluteFill>
);

const S4 = ({ len }) => (
  <AbsoluteFill>
    <Clip n="R4" len={len / FPS} />
    <Kicker n="3" title="อากาศ ความเสี่ยง และฝุ่น" />
    <Lower lines={[{ t: 'ทิศทางลม', from: 15, to: s(4.5) }, { t: 'ดัชนีอันตรายไฟป่า', from: s(4.5), to: s(8) }, { t: 'ฝุ่น PM2.5', from: s(8), to: s(11) }, { t: 'ภูมิประเทศ 3 มิติ', from: s(11), to: len }]} />
  </AbsoluteFill>
);

const S5 = ({ len }) => (
  <AbsoluteFill>
    <Clip n="R5" len={len / FPS} />
    <Kicker n="4" title="สถิติย้อนหลังเพื่อวางแผน" left={470} />
    <Lower lines={[{ t: 'ข้อมูลย้อนหลังตั้งแต่ปีงบประมาณ 2561', from: 15, to: s(6.5) }, { t: 'เทียบกับปีก่อน และชี้พื้นที่เผาซ้ำซาก', from: s(6.5), to: len }]} />
  </AbsoluteFill>
);

const S6 = ({ len }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const a = spring({ frame: f - 5, fps, config: { damping: 200 } }), b2 = spring({ frame: f - 20, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 30% 30%, #2e5a3e, ${C.green} 60%, #10261a)` }}>
      <Kicker n="5" title="แจ้งเตือนถึงมือเจ้าหน้าที่" />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 130, display: 'flex', justifyContent: 'center', gap: 120 }}>
        <PhoneFrame h={740} style={{ transform: `translateY(${(1 - a) * 400}px) rotate(-3deg)` }}><ChatMock app="line" at={s(1.5)} /></PhoneFrame>
        <PhoneFrame h={740} style={{ transform: `translateY(${(1 - b2) * 400}px) rotate(3deg)` }}><ChatMock app="tg" at={s(3.5)} /></PhoneFrame>
      </div>
      <Tag top={150} color="rgba(214,48,43,.9)">ภาพจำลอง</Tag>
      <Lower lines={[{ t: 'พบจุดใหม่ → แจ้งเตือนอัตโนมัติทาง LINE และ Telegram', from: 15, to: s(7) }, { t: 'แตะลิงก์ เปิดตรงไปยังตำแหน่งไฟบนแผนที่', from: s(7), to: len }]} />
    </AbsoluteFill>
  );
};

const S7 = ({ len }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const a = spring({ frame: f - 5, fps, config: { damping: 200 } }), b2 = spring({ frame: f - s(6), fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(135deg, #1b3a28, #0e1d15)` }}>
      <Kicker n="6" title="ใช้ได้ทั้งในสำนักงานและในป่า" />
      <div style={{ position: 'absolute', left: 90, top: 190, width: 1180, height: 664, borderRadius: 18, overflow: 'hidden', border: '14px solid #222', boxShadow: '0 30px 80px rgba(0,0,0,.5)', opacity: a, transform: `scale(${.9 + a * .1})` }}>
        <Clip n="R7a" len={len / FPS} />
      </div>
      <div style={{ position: 'absolute', left: 1390, top: 120, opacity: b2, transform: `translateX(${(1 - b2) * 300}px)` }}>
        <PhoneFrame w={360} h={740} notch={false}><Clip n="R7b" len={(len - s(6)) / FPS} /></PhoneFrame>
      </div>
      <Lower lines={[{ t: 'แดชบอร์ดสรุปสถานการณ์บนจอใหญ่', from: 15, to: s(6) }, { t: 'โหมดภาคสนาม นำทางถึงจุดไฟ ใช้ได้แม้ไม่มีสัญญาณ', from: s(6), to: s(13) }, { t: 'รายงานประจำเดือนอัตโนมัติ', from: s(13), to: len }]} />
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
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const o1 = useFade(0, s(8.5), 15), o2 = useFade(s(8), len + 30, 15);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 40%, #24503a, #0d1d14)`, fontFamily: FONT, color: '#fff' }}>
      <AbsoluteFill style={{ opacity: o1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 90 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <Img src={staticFile('icon.svg')} style={{ width: 84, height: 84 }} />
            <div style={{ fontSize: 80, fontWeight: 800 }}>FireMap<span style={{ background: C.green2, borderRadius: 12, padding: '0 14px', marginLeft: 8 }}>DPKY</span></div>
          </div>
          <div style={{ fontSize: 44, fontWeight: 600, marginTop: 24, lineHeight: 1.5 }}>เปิดใช้ได้ฟรี ไม่ต้องติดตั้ง ไม่ต้องล็อกอิน<br />ทั้งคอมพิวเตอร์และมือถือ</div>
          <div style={{ fontSize: 46, fontWeight: 800, marginTop: 30, color: '#ffd28a' }}>takiang71.github.io/fire-map-dpky</div>
        </div>
        <div style={{ background: '#fff', padding: 22, borderRadius: 24 }}><Img src={staticFile('qr.svg')} style={{ width: 340, height: 340, display: 'block' }} /></div>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: o2, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: 40, fontWeight: 600, opacity: .85, marginBottom: 50 }}>ร่วมกันเฝ้าระวัง ปกป้องผืนป่ามรดกโลก</div>
        <div style={{ display: 'flex', gap: 60, alignItems: 'flex-start' }}>
          {LOGOS.map(([img, name], i) => {
            const r = spring({ frame: f - s(8.5) - i * 6, fps, config: { damping: 200 } });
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
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const COMP = { S1, S2, S3, S4, S5, S6, S7, S8 };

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
