/* ชิ้นส่วนที่ใช้ร่วมกัน: ฟอนต์ ข้อความบนจอ ป้ายวันที่ ป้ายภาพจำลอง */
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, staticFile } from 'remotion';

export const C = { green: '#1f5132', green2: '#2e7d4f', fire: '#e8590c', red: '#d6302b', ink: '#16201a', paper: '#f7f5ef', gold: '#c9a227' };
export const FONT = "'Noto Sans Thai', system-ui, sans-serif";

export const Fonts = () => (
  <style>{[400, 600, 800].map(w => `
@font-face{font-family:'Noto Sans Thai';font-weight:${w};src:url(${staticFile(`fonts/noto-sans-thai-thai-${w}.woff2`)}) format('woff2');unicode-range:U+0E01-0E5B,U+200C-200D,U+25CC}
@font-face{font-family:'Noto Sans Thai';font-weight:${w};src:url(${staticFile(`fonts/noto-sans-thai-latin-${w}.woff2`)}) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}`).join('')}</style>
);

/* ค่อยๆ ปรากฏ/หายตามช่วงเฟรม */
export const useFade = (from, to, len = 12) => {
  const f = useCurrentFrame();
  return interpolate(f, [from, from + len, to - len, to], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
};
export const useRise = (from) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  return spring({ frame: f - from, fps, config: { damping: 200 } });
};

/* หัวข้อฉาก มุมซ้ายบน */
export const Kicker = ({ n, title, from = 0, to = 9999, left = 72 }) => {
  const o = useFade(from, to), r = useRise(from);
  return (
    <div style={{ position: 'absolute', left, top: 60, opacity: o, transform: `translateY(${(1 - r) * -20}px)`, fontFamily: FONT,
      display: 'flex', alignItems: 'center', gap: 18 }}>
      <div style={{ background: C.fire, color: '#fff', fontWeight: 800, fontSize: 30, width: 56, height: 56, borderRadius: 14, display: 'grid', placeItems: 'center' }}>{n}</div>
      <div style={{ background: 'rgba(15,30,20,.82)', color: '#fff', fontWeight: 800, fontSize: 40, padding: '8px 26px', borderRadius: 14, backdropFilter: 'blur(6px)' }}>{title}</div>
    </div>
  );
};

/* ข้อความบนจอ (แถบล่าง) — lines = [{t, from, to}] */
export const Lower = ({ lines, left = 0, right = 0 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', left, right, bottom: 70, display: 'flex', justifyContent: 'center', fontFamily: FONT }}>
      {lines.map((l, i) => {
        const o = interpolate(f, [l.from, l.from + 10, l.to - 10, l.to], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        if (o <= 0) return null;
        return (
          <div key={i} style={{ position: 'absolute', bottom: 0, opacity: o, transform: `translateY(${(1 - o) * 16}px)`,
            background: 'rgba(15,30,20,.86)', color: '#fff', fontSize: 44, fontWeight: 600, padding: '14px 40px', borderRadius: 18,
            boxShadow: '0 10px 40px rgba(0,0,0,.35)', maxWidth: 1600, textAlign: 'center', lineHeight: 1.45 }}>{l.t}</div>
        );
      })}
    </div>
  );
};

/* ป้ายเล็กมุมขวาบน เช่น วันที่ของข้อมูล หรือ "ภาพจำลอง" */
export const Tag = ({ children, from = 0, to = 9999, color = 'rgba(15,30,20,.82)', top = 60, left }) => {
  const o = useFade(from, to);
  return (
    <div style={{ position: 'absolute', ...(left != null ? { left } : { right: 72 }), top, opacity: o, fontFamily: FONT, background: color, color: '#fff', fontSize: 28, fontWeight: 600, padding: '8px 22px', borderRadius: 12 }}>{children}</div>
  );
};

export const Fill = AbsoluteFill;
