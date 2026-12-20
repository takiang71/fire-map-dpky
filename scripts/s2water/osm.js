// แหล่งน้ำ OSM รอบกลุ่มป่า → D:/cache/s2water/osm.json (ใช้ตั้งชื่อและตรวจความครบใน obj.js/sum.js) · Overpass ตอบ 502 ได้ รันซ้ำ
const fs = require('fs'), B = '(13.4,100.9,15.0,103.3)';
const q = `[out:json][timeout:50];(way[natural=water]${B};way[landuse=reservoir]${B};relation[natural=water]${B};);out geom;`;
(async () => {
  for (let t = 0; t < 4; t++) try {
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'user-agent': 'water-map/1.0', 'content-type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(60000) });
    const j = JSON.parse(await r.text()); fs.writeFileSync('D:/cache/s2water/osm.json', JSON.stringify(j)); return console.log('รูป', j.elements.length);
  } catch (e) { console.log(e.message); await new Promise(r => setTimeout(r, 8000)) }
  process.exitCode = 1;
})();
