/* กรอบมือถือ + ภาพจำลองการแจ้งเตือน LINE / Telegram (ไม่ใช่ภาพแชตจริง ไม่มีชื่อ/รูปสมาชิก) */
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT } from './ui.jsx';

export const PhoneFrame = ({ children, w = 420, h = 860, style, notch = true }) => (
  <div style={{ width: w, height: h, borderRadius: 56, background: '#111', padding: 14, boxShadow: '0 30px 80px rgba(0,0,0,.45)', ...style }}>
    <div style={{ width: '100%', height: '100%', borderRadius: 44, overflow: 'hidden', position: 'relative', background: '#fff' }}>
      {children}
      {notch && <div style={{ position: 'absolute', top: 10, left: '50%', marginLeft: -60, width: 120, height: 30, borderRadius: 20, background: '#111' }} />}
    </div>
  </div>
);

const pop = (f, at, fps) => spring({ frame: f - at, fps, config: { damping: 14, mass: .6 } });

const LineCard = ({ s }) => (
  <div style={{ transform: `scale(${s})`, transformOrigin: 'left top', opacity: s, width: 300, borderRadius: 18, overflow: 'hidden', background: '#fff', boxShadow: '0 2px 10px rgba(0,0,0,.12)', fontFamily: FONT }}>
    <div style={{ background: C.red, color: '#fff', padding: '12px 16px', fontWeight: 800, fontSize: 19 }}>🔥 พบจุดความร้อนใหม่ 3 จุด</div>
    <div style={{ padding: '12px 16px', fontSize: 16, lineHeight: 1.6, color: '#222' }}>
      <div style={{ fontWeight: 800, fontSize: 18 }}>อุทยานแห่งชาติทับลาน</div>
      <div>ต.บุพราหมณ์ อ.นาดี จ.ปราจีนบุรี</div>
      <div style={{ color: '#666' }}>ดาวเทียม NOAA-20 · 13:42 น.</div>
      <div style={{ marginTop: 10, background: C.green2, color: '#fff', textAlign: 'center', borderRadius: 10, padding: '8px 0', fontWeight: 600 }}>ดูจุดบนแผนที่</div>
    </div>
  </div>
);

const TgMsg = ({ s }) => (
  <div style={{ transform: `scale(${s})`, transformOrigin: 'left top', opacity: s, width: 310, fontFamily: FONT }}>
    <div style={{ background: '#fff', borderRadius: '16px 16px 16px 4px', padding: '10px 14px', fontSize: 16, lineHeight: 1.6, color: '#222', boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
      <b>🔥 จุดความร้อนใหม่ 3 จุด</b><br />อช.ทับลาน · NOAA-20<br />ดาวเทียมผ่าน <b>13:02 น.</b><br />
      <span style={{ color: '#2a7ab8' }}>📍Google Maps</span> · <span style={{ color: '#2a7ab8' }}>🔥แผนที่ไฟป่า</span>
    </div>
    <div style={{ marginTop: 6, background: 'rgba(80,110,140,.55)', color: '#fff', textAlign: 'center', borderRadius: 10, padding: '8px 0', fontSize: 16, fontWeight: 600 }}>📍 ดู 3 จุด</div>
  </div>
);

/* app: 'line' | 'tg' · at = เฟรมที่ข้อความเด้ง */
export const ChatMock = ({ app, at }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), s = Math.max(0, Math.min(1, pop(f, at, fps)));
  const line = app === 'line';
  const tap = interpolate(f, [at + 55, at + 62, at + 70], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', inset: 0, background: line ? '#8cabd9' : '#cfe3c6', fontFamily: FONT }}>
      <div style={{ height: 96, background: line ? '#2b3a55' : '#517da2', color: '#fff', display: 'flex', alignItems: 'flex-end', padding: '0 20px 14px', fontSize: 21, fontWeight: 600 }}>
        {line ? 'LINE · Hotspots สบอ.1' : 'Telegram · แจ้งเตือนไฟป่า'}
      </div>
      <div style={{ padding: 18, display: 'flex', gap: 10 }}>
        <div style={{ width: 40, height: 40, borderRadius: 20, background: C.fire, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 22, flex: 'none' }}>🔥</div>
        {line ? <LineCard s={s} /> : <TgMsg s={s} />}
      </div>
      <div style={{ position: 'absolute', left: line ? 210 : 220, top: line ? 330 : 318, width: 60, height: 60, borderRadius: 30, background: 'rgba(255,255,255,.7)', border: '3px solid rgba(0,0,0,.25)', opacity: tap, transform: `scale(${.6 + tap * .4})` }} />
    </div>
  );
};
