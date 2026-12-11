/* Onion Shop · анимированный глобус: точки материков, маршрут «склад в Китае → к вам», самолёт, карточка посылки.
   В новогоднем оформлении (класс s-ny) глобус синий со снежными материками, маршрут золотой, вокруг летит Санта. */
(function () {
  'use strict';
  var box = document.querySelector('[data-globe]');
  if (!box) return;
  var cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
  var lblFrom = box.querySelector('[data-pin="from"]'), lblTo = box.querySelector('[data-pin="to"]');
  var bar = document.querySelector('[data-parcel-bar]'), pct = document.querySelector('[data-parcel-pct]');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var D = Math.PI / 180;
  var FROM = [23.1, 113.3], TO = [55.75, 37.6]; // склад в Китае → к вам (точка на карте условная)
  var PAL = {
    blue: { glow: '47,114,255', s: ['#8fdcff', '#2f72ff', '#0d1f55', '#060d27'], grid: '127,211,255', dot: '160,226,255', rim: 'rgba(23,205,247,.55)', route: '127,211,255', shadow: 'rgba(23,205,247,.8)', core: '#17cdf7', plane: 'rgba(127,211,255,.9)', planeLine: 'rgba(47,114,255,.9)' },
    ny: { glow: '79,157,255', s: ['#d6ecff', '#4f9dff', '#10306b', '#071433'], grid: '190,225,255', dot: '255,255,255', rim: 'rgba(160,215,255,.6)', route: '255,209,102', shadow: 'rgba(255,209,102,.85)', core: '#e63946', plane: 'rgba(255,209,102,.95)', planeLine: 'rgba(230,57,70,.9)' }
  };

  // Грубые очертания материков эллипсами: [широта, долгота, радиус по широте, радиус по долготе]
  var LAND = [[55, 40, 12, 30], [48, 10, 9, 16], [62, 100, 12, 46], [41, 70, 9, 22], [33, 106, 12, 17], [22, 79, 9, 7], [15, 102, 7, 6],
    [24, 46, 8, 10], [38, 34, 4, 9], [65, 16, 7, 9], [36, 138, 6, 3], [-2, 114, 5, 13], [18, 10, 12, 25], [1, 22, 12, 14], [-18, 26, 11, 10],
    [-20, 47, 5, 2.5], [56, -105, 13, 32], [40, -98, 10, 22], [20, -100, 6, 8], [71, -42, 8, 14], [-5, -62, 13, 15], [-25, -60, 12, 10],
    [-42, -68, 10, 5], [-25, 134, 10, 16], [64, 160, 8, 18]];
  var dots = [];
  for (var la = -60; la <= 78; la += 3.4) {
    var step = 3.4 / Math.max(.25, Math.cos(la * D));
    for (var lo = -180; lo < 180; lo += step) {
      for (var k = 0; k < LAND.length; k++) {
        var L = LAND[k], dl = ((lo - L[1] + 540) % 360) - 180;
        if (Math.pow((la - L[0]) / L[2], 2) + Math.pow(dl / L[3], 2) <= 1) { dots.push([la * D, lo * D]); break; }
      }
    }
  }

  function vec(lat, lon) { return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]; }
  function slerp(a, b, t) {
    var dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], om = Math.acos(Math.min(1, Math.max(-1, dot))), s = Math.sin(om);
    var k1 = Math.sin((1 - t) * om) / s, k2 = Math.sin(t * om) / s;
    return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
  }
  var A = vec(FROM[0] * D, FROM[1] * D), B = vec(TO[0] * D, TO[1] * D);

  var W = 0, H = 0, R = 0, cx = 0, cy = 0, dpr = 1;
  function resize() {
    var r = box.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    R = W * 0.36; cx = W * 0.5; cy = H * 0.47;
  }
  // орфографическая проекция; поворот: долгота центра lam0, наклон phi0
  var lam0 = 75 * D, phi0 = 26 * D, sp = Math.sin(phi0), cp = Math.cos(phi0);
  function projV(v, alt) {
    // v — единичный вектор (x к 0°/0°, y к 90°E, z к полюсу)
    var cl = Math.cos(-lam0), sl = Math.sin(-lam0);
    var x = v[0] * cl - v[1] * sl, y = v[0] * sl + v[1] * cl, z = v[2];
    var X = y, Y = z * cp - x * sp, Z = x * cp + z * sp, s = R * (alt || 1);
    return [cx + X * s, cy - Y * s, Z];
  }
  function proj(lat, lon, alt) { return projV(vec(lat, lon), alt); }

  // Санта на санях с тремя оленями: спрайт смотрит вправо, начало координат — центр упряжки
  function deer(x, y, ph, t, lead) {
    var sw = Math.sin(t / 105 + ph) * .75;
    ctx.fillStyle = '#a8743f'; ctx.beginPath(); ctx.ellipse(x, y, 10, 5.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f0dcc0'; ctx.beginPath(); ctx.ellipse(x - 1, y + 2.4, 6.5, 2.4, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#a8743f'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(x + 6, y + 3); ctx.lineTo(x + 11 + sw * 5, y + 11 - Math.abs(sw) * 2);
    ctx.moveTo(x + 3, y + 4); ctx.lineTo(x + 3 - sw * 5, y + 11);
    ctx.moveTo(x - 6, y + 3); ctx.lineTo(x - 9 + sw * 5, y + 11);
    ctx.moveTo(x - 9, y + 2); ctx.lineTo(x - 13 - sw * 4, y + 9 - Math.abs(sw) * 2); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 7, y - 2); ctx.lineTo(x + 12, y - 9); ctx.stroke();
    ctx.fillStyle = '#a8743f'; ctx.beginPath(); ctx.ellipse(x + 15, y - 10, 4.6, 3.2, .35, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e8cfa6'; ctx.lineWidth = 1.3; ctx.beginPath();
    ctx.moveTo(x + 13, y - 13); ctx.lineTo(x + 11, y - 20); ctx.moveTo(x + 12, y - 17); ctx.lineTo(x + 8, y - 18);
    ctx.moveTo(x + 14, y - 13); ctx.lineTo(x + 17, y - 19); ctx.moveTo(x + 15, y - 16.5); ctx.lineTo(x + 19, y - 17); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + 2, y - 5); ctx.lineTo(x + 2, y + 5); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 10, y - 2, 2.2, 0, 7); ctx.fill();
    ctx.save(); if (lead) { ctx.shadowColor = '#ff3b4a'; ctx.shadowBlur = 10; }
    ctx.fillStyle = '#ff3b4a'; ctx.beginPath(); ctx.arc(x + 19, y - 9, 1.7, 0, 7); ctx.fill(); ctx.restore();
  }
  function sleigh(t) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-32, 15); ctx.lineTo(8, 15); ctx.quadraticCurveTo(16, 15, 14, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-24, 15); ctx.lineTo(-24, 10); ctx.moveTo(-4, 15); ctx.lineTo(-4, 10); ctx.stroke();
    ctx.fillStyle = '#c1121f'; ctx.beginPath(); ctx.moveTo(-32, -5); ctx.lineTo(-32, 4); ctx.quadraticCurveTo(-30, 11, -22, 11); ctx.lineTo(4, 11); ctx.quadraticCurveTo(12, 10, 14, 2); ctx.lineTo(12, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-31, 1); ctx.lineTo(13, 1); ctx.stroke();
    ctx.fillStyle = '#2fa37c'; ctx.beginPath(); ctx.ellipse(-24, -10, 10, 9, -.25, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(-27, -22, 5, 5); ctx.fillStyle = '#4f9dff'; ctx.fillRect(-20, -20, 5, 4);
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.ellipse(-6, -6, 7, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2c9a5'; ctx.beginPath(); ctx.arc(-5, -17, 4.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-3, -14, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.moveTo(-10, -19); ctx.lineTo(-6, -30); ctx.lineTo(1, -19); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-10.5, -20.5, 12, 3.4); ctx.beginPath(); ctx.arc(-6, -30.5, 2.2, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e63946'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(8, -3); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(8, -3); ctx.lineTo(40, -4); ctx.lineTo(72, -4); ctx.lineTo(104, -4); ctx.stroke();
    deer(38, 0, 0, t, false); deer(70, 0, 2.1, t, false); deer(102, 0, 4.2, t, true);
  }
  function routePos(pts, u) {
    var N = pts.length - 1, fi = Math.max(0, Math.min(1, u)) * N, i0 = Math.min(N - 1, Math.floor(fi)), fr = fi - i0;
    return [pts[i0][0] + (pts[i0 + 1][0] - pts[i0][0]) * fr, pts[i0][1] + (pts[i0 + 1][1] - pts[i0][1]) * fr, pts[i0 + 1][0] - pts[i0][0], pts[i0 + 1][1] - pts[i0][1]];
  }
  function easeIO(p) { return p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }

  function frame(t) {
    var ny = document.documentElement.classList.contains('s-ny'), P = ny ? PAL.ny : PAL.blue;
    lam0 = (72 + 16 * Math.sin(t * 0.00022)) * D;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // свечение
    var g = ctx.createRadialGradient(cx, cy, R * .6, cx, cy, R * 1.55);
    g.addColorStop(0, 'rgba(' + P.glow + ',.42)'); g.addColorStop(1, 'rgba(' + P.glow + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.55, 0, 7); ctx.fill();
    // сфера
    var s = ctx.createRadialGradient(cx - R * .38, cy - R * .42, R * .05, cx, cy, R);
    s.addColorStop(0, P.s[0]); s.addColorStop(.22, P.s[1]); s.addColorStop(.7, P.s[2]); s.addColorStop(1, P.s[3]);
    ctx.fillStyle = s; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    // сетка
    ctx.strokeStyle = 'rgba(' + P.grid + ',.16)'; ctx.lineWidth = 1;
    var la, lo, p, started;
    for (la = -60; la <= 60; la += 30) { ctx.beginPath(); started = false; for (lo = -180; lo <= 180; lo += 4) { p = proj(la * D, lo * D); if (p[2] > 0) { started ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); started = true; } else started = false; } ctx.stroke(); }
    for (lo = -180; lo < 180; lo += 30) { ctx.beginPath(); started = false; for (la = -88; la <= 88; la += 4) { p = proj(la * D, lo * D); if (p[2] > 0) { started ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); started = true; } else started = false; } ctx.stroke(); }
    // материки
    var r0 = Math.max(1, R / 120);
    for (var i = 0; i < dots.length; i++) {
      p = proj(dots[i][0], dots[i][1]);
      if (p[2] <= 0.02) continue;
      ctx.fillStyle = 'rgba(' + P.dot + ',' + (0.18 + 0.7 * p[2]).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p[0], p[1], r0 * (0.6 + 0.6 * p[2]), 0, 7); ctx.fill();
    }
    // обод
    ctx.strokeStyle = P.rim; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();

    // маршрут по дуге большого круга, приподнятый над поверхностью
    var pts = [], N = 64;
    for (i = 0; i <= N; i++) { var u = i / N; pts.push(projV(slerp(A, B, u), 1 + 0.2 * Math.sin(Math.PI * u))); }
    ctx.save();
    ctx.strokeStyle = 'rgba(' + P.route + ',.95)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.setLineDash([2, 8]); ctx.lineDashOffset = reduce ? 0 : -t * 0.02;
    ctx.shadowColor = P.shadow; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (i = 1; i <= N; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
    ctx.restore();

    // точки отправления и прибытия
    var pf = proj(FROM[0] * D, FROM[1] * D), pt = proj(TO[0] * D, TO[1] * D);
    [pf, pt].forEach(function (q, j) {
      var ph = reduce ? 0.4 : ((t / 1600 + j * .5) % 1);
      ctx.strokeStyle = 'rgba(' + P.route + ',' + (0.9 * (1 - ph)).toFixed(3) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(q[0], q[1], 5 + ph * 14, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, 7); ctx.fill();
      ctx.fillStyle = P.core; ctx.beginPath(); ctx.arc(q[0], q[1], 2.4, 0, 7); ctx.fill();
    });
    if (lblFrom) lblFrom.style.transform = 'translate(' + (pf[0] - 12).toFixed(1) + 'px,' + (pf[1] + 12).toFixed(1) + 'px) translateX(-100%)';
    if (lblTo) lblTo.style.transform = 'translate(' + (pt[0] - 10).toFixed(1) + 'px,' + (pt[1] - 14).toFixed(1) + 'px) translate(-100%,-100%)';

    // Санта с оленями летит по маршруту и оставляет за собой звёздную пыль
    var prog = reduce ? 0.55 : ((t / 9500) % 1), e = easeIO(prog);
    for (var kk = 14; kk >= 1; kk--) {
      var q = routePos(pts, e - kk * .012), tw = .5 + .5 * Math.sin(t / 140 + kk * 1.7);
      ctx.fillStyle = 'rgba(255,225,140,' + ((1 - kk / 15) * .75 * tw).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(q[0] + Math.sin(kk * 3.1) * 3, q[1] + Math.cos(kk * 2.3) * 3, 1.1 + (1 - kk / 15) * 1.6, 0, 7); ctx.fill();
    }
    var pp = routePos(pts, e), dirX = pp[2] >= 0 ? 1 : -1, tilt = Math.atan2(pp[3], Math.abs(pp[2])) * .6 * dirX;
    var sc = Math.max(.5, Math.min(.8, W / 700));
    ctx.save(); ctx.translate(pp[0], pp[1]); ctx.rotate(tilt); ctx.scale(dirX * sc, sc); ctx.translate(-40, 0);
    ctx.globalAlpha = reduce ? 1 : Math.min(1, prog * 14, (1 - prog) * 14);
    ctx.shadowColor = 'rgba(255,209,102,.65)'; ctx.shadowBlur = 12; sleigh(t);
    ctx.restore();
    if (bar) bar.style.width = Math.round(e * 100) + '%';
    if (pct) pct.textContent = Math.round(e * 100) + '%';
  }

  var raf = 0, visible = true;
  function loop(t) { frame(t); raf = (visible && !reduce) ? requestAnimationFrame(loop) : 0; }
  function start() { if (!raf) raf = requestAnimationFrame(loop); }
  resize(); frame(0);
  if (!reduce) start();
  window.addEventListener('resize', function () { resize(); frame(performance.now()); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting && !document.hidden; if (visible && !reduce) start(); }).observe(box);
  }
  document.addEventListener('visibilitychange', function () { visible = !document.hidden; if (visible && !reduce) start(); });
  window.OnionGlobe = { redraw: function () { resize(); frame(performance.now()); } };
})();
