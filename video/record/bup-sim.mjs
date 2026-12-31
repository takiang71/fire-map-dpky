/* ของจำลองสำหรับฉากสำรองข้อมูล (วิดีโอนำเสนอ R13 + วิดีโอสอนสองเรื่อง): ชั้นตัวอย่าง 3 ชั้น + Google Drive จำลองในหน้า ไม่มีคำขอออกไปหา Google
   full = แนวกันไฟวาดเสร็จแล้ว (วิดีโอสอน) · ปกติว่าง รอวาดในฉาก (R13) */
export const BUPSIM = async full => {
  await UL.rd; MOVED = true; map.jumpTo({ center: [101.955, 14.235], zoom: 12.2 }); ulLS('fm-gcid', 'demo'); ulLS('fm-bka', null);
  const P = (n, x, y) => ({ type: 'Feature', properties: { _id: n, name: n }, geometry: { type: 'Point', coordinates: [x, y] } });
  ulNewL('จุดสำคัญ', { type: 'FeatureCollection', features: [P('แหล่งน้ำ', 101.925, 14.262), P('จุดนัดพบ', 101.902, 14.222), P('หอดูไฟ', 101.972, 14.268)] }, { color: '#1565c0', lab: true });
  ulNewL('เส้นทางลาดตระเวน', { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { _id: 'r1', name: 'เส้นทาง 1' }, geometry: { type: 'LineString', coordinates: [[101.902, 14.222], [101.908, 14.236], [101.917, 14.247], [101.925, 14.262], [101.943, 14.27], [101.972, 14.268]] } }] }, { color: '#6a1b9a' });
  const l = ulNewL('แนวกันไฟ', { type: 'FeatureCollection', features: [] }, { color: '#d84315' }); UL.tg = l.id; ulLS('fm-ultg', l.id); UL.L.forEach(x => ulRender('l' + x.id)); ulList();
  const R = j => ({ ok: true, status: 200, json: async () => j, text: async () => '', headers: { get: () => null } }), ft = window.fetchT; let F = [];
  window.google = { accounts: { oauth2: { hasGrantedAllScopes: () => true, revoke: (t, f) => f(), initTokenClient: c => ({ requestAccessToken: () => c.callback({ access_token: 'demo', expires_in: 3600 }) }) } } };
  window.fetchT = async (u, o, m) => { if (!/^https:[/][/]www[.]googleapis[.]com[/]/.test(u)) return ft(u, o, m); if (/upload/.test(u)) { const t = await o.body.text(), a = t.split('\r\n\r\n'), D = a[2].split('\r\n--')[0], z = new Blob([D]).size, h = JSON.parse(a[1].split('\r\n--')[0]); F = [{ id: 'g1', name: h.name, size: String(z), createdTime: new Date().toISOString(), modifiedTime: new Date().toISOString(), appProperties: h.appProperties }]; window.__bk = D; return R({ id: 'g1', size: String(z) }); } if (/alt=media/.test(u)) return { ...R(null), text: async () => window.__bk }; if (o.method === 'POST') return R({ id: 'dir' }); return R({ files: /folder/.test(decodeURIComponent(u)) ? [] : F }); };
  if (full) { l.fc.features.push({ type: 'Feature', properties: { _id: 'f1', name: 'แนวกันไฟด้านใต้' }, geometry: { type: 'LineString', coordinates: [[101.93, 14.212], [101.944, 14.222], [101.957, 14.226], [101.968, 14.238], [101.979, 14.246]] } }); await ulSave(l); ulRender('l' + l.id); ulList(); }
};
/* เครื่องใหม่: ลบชั้นในเครื่องทั้งหมด แล้วเปิดหน้าต่างสำรองพร้อมรายการไฟล์ใน Drive */
export const BUPNEW = async nols => { for (const l of UL.L.slice()) { UL.L = UL.L.filter(x => x !== l); clearTimeout(ulT[l.id]); await ULDB.del(l.id); ulDrop('l' + l.id); } ulList(); ulLS('fm-bka', null); ulLS('fm-bkt', null); ulLS('fm-bkd', null); await bupOpen(); if (!nols) await bupAct('gls'); };
