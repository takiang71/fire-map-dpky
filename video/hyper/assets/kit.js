/* ตัวช่วยวาดแบบฟังก์ชันของเวลา (เรนเดอร์ซ้ำได้ภาพเดิม) */
window.KIT = {
  flame(w, h, t, k) { const a = Math.sin(t * 9 + k) * w * .22, b = Math.sin(t * 13 + k * 2) * h * .05, c = Math.sin(t * 7 + k * 3) * w * .12;
    return `M0 0C${-w * .62} 0 ${-w * .66 + c} ${-h * .38} ${-w * .3 + c} ${-h * .62}C${-w * .2} ${-h * .5} ${-w * .12} ${-h * .5} ${-w * .1} ${-h * .56}C${-w * .12} ${-h * .78} ${a * .5} ${-h * .86} ${a} ${-h - b}C${a + w * .12} ${-h * .8} ${w * .62 + c} ${-h * .62} ${w * .58} ${-h * .28}C${w * .54} ${-h * .06} ${w * .3} 0 0 0Z`; },
  fire(id, w, h, t, s) { const e = document.getElementById(id), p = e.children; [[1, 1, 0], [.68, .68, 1.7], [.38, .42, 3.1]].forEach(([a, b, k], i) => p[i].setAttribute('d', KIT.flame(w * a * s, h * b * s, t, k))); },
  /* ควันเป็นก้อนกระดาษลอยขึ้น */
  smoke(id, t, o) { const c = document.getElementById(id).children, n = c.length; for (let i = 0; i < n; i++) { const u = ((t * o.v + i / n) % 1), r = o.r * (.25 + u * 1.1); c[i].setAttribute('cx', (u * u * o.dx + Math.sin(u * 7 + i) * o.r * .35).toFixed(1)); c[i].setAttribute('cy', (-u * o.h).toFixed(1)); c[i].setAttribute('r', r.toFixed(1)); c[i].setAttribute('opacity', (Math.min(1, u * 6) * (1 - u) * o.a).toFixed(3)); } },
  /* เรียก fn(t) ทุกเฟรมตามเวลาของฉาก */
  tick(tl, d, fn) { fn(0); tl.to({ v: 0 }, { v: 1, duration: d, ease: 'none', onUpdate() { fn(this.time()); } }, 0); },
};
