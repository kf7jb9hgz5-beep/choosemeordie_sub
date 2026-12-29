// 말풍선 HTML → PNG. 화면에 그려진 그대로 글자와 상자의 위치를 재서 캔버스에 옮겨 그린다.
// (SVG foreignObject로 통째로 찍는 방법은 사파리에서 위치가 어긋나서 쓰지 않는다.)
// designs.js가 쓰는 스타일만 안다. 새 디자인에 다른 스타일을 쓰면 여기에도 넣어야 한다.
const LogImage = (() => {
  const split = s => { const out = []; let d = 0, q = '', c = ''; for (const x of s) { if (q) { if (x === q) q = ''; } else if (x === '"') q = x; else if (x === '(') d++; else if (x === ')') d--; else if (x === ',' && !d) { out.push(c.trim()); c = ''; continue; } c += x; } out.push(c.trim()); return out; };
  const pair = s => { const m = s.match(/calc\([^)]*\)|\S+/g) || []; return [m[0] || 'auto', m[1] || (m[0] === 'contain' || m[0] === 'cover' ? '' : 'auto')]; };
  // '50%', '38px', 'calc(100% - 38px)' → 길이. free는 %의 기준
  const len = (s, free) => { let v = 0; for (const [, sg, n, u] of s.matchAll(/([+-]\s)?(-?[\d.]+)(px|%)/g)) v += (sg?.[0] === '-' ? -1 : 1) * (u === '%' ? n / 100 * free : +n); return v; };
  const graphemes = s => typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(s)].map(x => x.segment) : [...s];
  const clear = c => /^transparent$|,\s*0\)$/.test(c);

  // ── 사진과 그림 불러오기
  const open = src => new Promise((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = no; m.src = src; });
  async function photo(src) {
    if (!/^https?:/.test(src)) return open(src);
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000);
    try { const r = await fetch(src, { mode: 'cors', cache: 'reload', signal: stop.signal }); if (!r.ok) throw 0; const u = URL.createObjectURL(await r.blob()); try { return await open(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 60000); } } finally { clearTimeout(t); }
  }
  const art = (src, w, h) => { // 그릴 크기로 바꿔서 연다. 크기가 없는 SVG는 파이어폭스가 못 그리고 사파리는 흐리게 그린다
    const s = decodeURIComponent(src.slice(src.indexOf(',') + 1)).replace(/^<svg /, `<svg width='${w}' height='${h}' `);
    return open('data:image/svg+xml,' + encodeURIComponent(s));
  };
  const isArt = s => s.startsWith('data:image/svg+xml'), ratio = s => { const m = decodeURIComponent(s.slice(0, 400).replace(/%[^%]?$/, '')).match(/viewBox='0 0 ([\d.]+) ([\d.]+)/); return [+m[1], +m[2]]; };
  function grey(img, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) a[i] = a[i + 1] = a[i + 2] = .2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2]; x.putImageData(d, 0, 0); return c;
  }

  // ── 모양
  const radii = (cs, w, h) => {
    const r = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(k => { const p = cs[`border${k}Radius`].split(' '); return [len(p[0], w), len(p[1] || p[0], h)]; });
    const f = Math.min(1, ...[[r[0][0] + r[1][0], w], [r[3][0] + r[2][0], w], [r[0][1] + r[3][1], h], [r[1][1] + r[2][1], h]].map(([s, z]) => s ? z / s : 1));
    return r.map(([a, b]) => [a * f, b * f]);
  };
  const grow = (b, n) => ({ x: b.x - n, y: b.y - n, w: b.w + n * 2, h: b.h + n * 2, r: b.r.map(([a, c]) => [a ? Math.max(0, a + n) : 0, c ? Math.max(0, c + n) : 0]) });
  const Q = Math.PI / 2;
  // 모서리 넷: 가운데와 시작 각도
  const corners = ({ x, y, w, h, r }) => [[x + r[0][0], y + r[0][1], r[0], -Q * 2], [x + w - r[1][0], y + r[1][1], r[1], -Q], [x + w - r[2][0], y + h - r[2][1], r[2], 0], [x + r[3][0], y + h - r[3][1], r[3], Q]];
  const shape = (c, b) => { corners(b).forEach(([x, y, [rx, ry], a], i) => { if (!i) c.moveTo(rx && ry ? x - rx : x, y); if (rx && ry) c.ellipse(x, y, rx, ry, 0, a, a + Q); else if (i) c.lineTo(x, y); }); c.closePath(); };

  async function render(html, { width, scale = 2, pad = 40, most = 16.5e6 } = {}) {
    const host = document.createElement('div'); host.setAttribute('aria-hidden', 'true'); host.style.cssText = `position:absolute;left:0;top:0;width:${width}px;visibility:hidden;pointer-events:none;`;
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;'; box.append(host); document.body.append(box);
    try {
      const root = host.attachShadow({ mode: 'open' }); root.innerHTML = html; if (root.firstElementChild) root.firstElementChild.style.paddingBottom = 0; // 아래 여백은 pad로 맞춘다
      const all = [...root.querySelectorAll('*')], css = new Map(all.map(e => [e, getComputedStyle(e)])), fontOf = cs => `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      // 쓰는 글꼴이 다 온 다음에 잰다
      const use = {}; all.forEach(e => { const t = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join(''); if (t.trim()) use[fontOf(css.get(e))] = (use[fontOf(css.get(e))] || '') + t; });
      if (document.fonts) await Promise.race([Promise.all(Object.entries(use).map(([f, t]) => document.fonts.load(f, [...new Set(t)].join('')).catch(() => {}))), new Promise(f => setTimeout(f, 8000))]);
      const pics = new Map(); let lost = 0;
      const urls = new Set(all.flatMap(e => [e.tagName === 'IMG' ? e.getAttribute('src') : '', ...[...css.get(e).backgroundImage.matchAll(/url\("([^"]*)"\)/g)].map(m => m[1])]).filter(u => u && !isArt(u)));
      await Promise.all([...[...urls].map(async u => { try { pics.set(u, await photo(u)); } catch { lost++; } }), ...all.filter(e => e.tagName === 'IMG' && !e.complete).map(e => new Promise(f => { e.onload = e.onerror = f; setTimeout(f, 8000); }))]);

      const O = host.getBoundingClientRect(), px = v => Math.round(v * scale) / scale, high = Math.ceil(host.getBoundingClientRect().height), W = width + pad * 2;
      const rect = e => { const q = e.getBoundingClientRect(), x = px(q.left - O.left), y = px(q.top - O.top); return { x, y, w: px(q.right - O.left) - x, h: px(q.bottom - O.top) - y }; };
      // 글꼴마다 글자 상자 위에서 기준선까지의 거리
      const bases = {}, base = cs => { const f = fontOf(cs); if (f in bases) return bases[f]; const d = document.createElement('div'); d.style.cssText = `position:absolute;white-space:nowrap;line-height:2;letter-spacing:0;`; d.style.font = `${cs.fontWeight} ${cs.fontSize}/2 ${cs.fontFamily}`; d.innerHTML = 'x<span style="display:inline-block;width:0;height:0"></span>'; root.append(d); const r = document.createRange(); r.selectNodeContents(d.firstChild); const t = r.getBoundingClientRect(), v = { up: d.lastChild.getBoundingClientRect().bottom - t.top, h: t.height }; d.remove(); return bases[f] = v; };

      // 1. 그릴 것을 순서대로 적는다
      const ops = [], solid = [];
      const add = (top, bottom, f) => ops.push({ top, bottom, f });
      async function boxes(e, cs, a) {
        const b = rect(e); if (!b.w || !b.h) return b; b.r = radii(cs, b.w, b.h);
        const bw = ['Top', 'Right', 'Bottom', 'Left'].map(s => cs[`border${s}Style`] === 'none' ? 0 : parseFloat(cs[`border${s}Width`]));
        const P = { x: b.x + bw[3], y: b.y + bw[0], w: b.w - bw[1] - bw[3], h: b.h - bw[0] - bw[2] }; P.r = b.r.map(([m, n], i) => [Math.max(0, m - (i % 3 ? bw[1] : bw[3])), Math.max(0, n - (i < 2 ? bw[0] : bw[2]))]);
        const shadows = cs.boxShadow === 'none' ? [] : split(cs.boxShadow).reverse().map(s => ({ inset: /inset/.test(s), color: s.match(/rgba?\([^)]*\)/)[0], n: parseFloat(s.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+px/g)[3]) }));
        const put = f => add(b.y - 6, b.y + b.h + 6, c => { c.globalAlpha = a; f(c); });
        shadows.filter(s => !s.inset).forEach(s => put(c => { c.fillStyle = s.color; c.beginPath(); shape(c, grow(b, s.n)); shape(c, b); c.fill('evenodd'); }));
        if (!clear(cs.backgroundColor)) put(c => { c.fillStyle = cs.backgroundColor; c.beginPath(); shape(c, b); c.fill(); });
        const im = split(cs.backgroundImage), L = k => { const v = split(cs[k]); return i => v[i % v.length]; }, pos = L('backgroundPosition'), siz = L('backgroundSize'), rep = L('backgroundRepeat');
        for (let i = im.length - 1; i >= 0; i--) {
          if (im[i] === 'none') continue;
          const src = im[i].match(/^url\("(.*)"\)$/)?.[1], m = src && !isArt(src) ? pics.get(src) : null; if (src && !isArt(src) && !m) continue;
          const [nw, nh] = src ? m ? [m.naturalWidth, m.naturalHeight] : ratio(src) : [P.w, P.h]; let [sw, sh] = pair(siz(i)), w, h;
          if (sw === 'contain' || sw === 'cover') { const k = Math[sw === 'cover' ? 'max' : 'min'](P.w / nw, P.h / nh); w = nw * k; h = nh * k; }
          else { w = sw === 'auto' ? 0 : len(sw, P.w); h = sh === 'auto' ? 0 : len(sh, P.h); if (!w && !h) { w = src ? nw : P.w; h = src ? nh : P.h; } else if (!w) w = src ? h * nw / nh : P.w; else if (!h) h = src ? w * nh / nw : P.h; }
          const [qx, qy] = pair(pos(i)), x = P.x + len(qx, P.w - w), y = P.y + len(qy, P.h - h), many = !/no-repeat/.test(rep(i));
          const inside = f => put(c => { c.save(); c.beginPath(); shape(c, b); c.clip(); f(c); c.restore(); });
          if (src) {
            const dw = Math.max(1, Math.round(w * scale)), dh = Math.max(1, Math.round(h * scale));
            const pic = m ? /grayscale\(1\)/.test(cs.filter) ? grey(m, dw, dh) : m : await art(src, dw, dh);
            inside(c => c.drawImage(pic, x, y, w, h));
          } else {
            const g = split(im[i].slice(im[i].indexOf('(') + 1, -1)), stops = g.filter(s => /^rgb/.test(s)).map(s => ({ c: s.match(/^rgba?\([^)]*\)/)[0], at: s.replace(/^rgba?\([^)]*\)/, '').trim() }));
            if (im[i].startsWith('linear')) inside(c => { c.fillStyle = stops[0].c; c.fillRect(px(x), y, w, h); });
            else if (g[0] === 'circle') { // 망점
              const r = (parseFloat(stops[0].at) + parseFloat(stops[1].at)) / 2;
              inside(c => { c.fillStyle = stops[0].c; c.beginPath(); const x0 = many ? x - Math.ceil((x - b.x) / w) * w : x, y0 = many ? y - Math.ceil((y - b.y) / h) * h : y; for (let v = y0; v < b.y + b.h; v += h) { for (let u = x0; u < b.x + b.w; u += w) { c.moveTo(u + w / 2 + r, v + h / 2); c.arc(u + w / 2, v + h / 2, r, 0, 7); if (!many) break; } if (!many) break; } c.fill(); });
            } else inside(c => { // 가운데만 비치는 흰 막
              const f = c.createRadialGradient(0, 0, 0, 0, 0, 1); stops.forEach((s, k) => { const o = stops[k ? k - 1 : 1].c; f.addColorStop(parseFloat(s.at) / 100, clear(s.c) ? o.replace(/^rgba?\((\d+), (\d+), (\d+).*/, 'rgba($1,$2,$3,0)') : s.c); });
              c.fillStyle = f; c.translate(x + w / 2, y + h / 2); c.scale(w / 2, h / 2); c.fillRect(-1, -1, 2, 2); });
          }
        }
        shadows.filter(s => s.inset).forEach(s => put(c => { c.fillStyle = s.color; c.beginPath(); shape(c, P); shape(c, grow(P, -s.n)); c.fill('evenodd'); }));
        if (bw.some(Boolean)) {
          const S = ['Top', 'Right', 'Bottom', 'Left'].map(s => ({ s: cs[`border${s}Style`], c: cs[`border${s}Color`] })), M = { x: b.x + bw[3] / 2, y: b.y + bw[0] / 2, w: b.w - (bw[1] + bw[3]) / 2, h: b.h - (bw[0] + bw[2]) / 2, r: b.r.map(([m, n]) => [Math.max(0, m - .5), Math.max(0, n - .5)]) };
          const same = bw.every(Boolean) && S.every(x => x.s === S[0].s && x.c === S[0].c), K = corners(M);
          const pen = (c, i) => { c.strokeStyle = S[i].c; c.lineWidth = bw[i]; c.setLineDash(S[i].s === 'dashed' ? [3, 3] : []); };
          put(c => { if (same) { pen(c, 0); c.beginPath(); shape(c, M); c.stroke(); }
            else [0, 1, 2, 3].forEach(i => { if (!bw[i]) return; const j = (i + 1) % 4, [x, y, p, s] = K[i], [u, v, q, t] = K[j]; pen(c, i); c.beginPath(); const flat = [[-1, 0], [0, -1], [1, 0], [0, 1]][i];
              if (p[0] && p[1]) c.ellipse(x, y, p[0], p[1], 0, bw[(i + 3) % 4] ? s + Q / 2 : s, s + Q); else c.moveTo(x + (bw[(i + 3) % 4] ? 0 : flat[0] * .5), y + (bw[(i + 3) % 4] ? 0 : flat[1] * .5));
              if (q[0] && q[1]) c.ellipse(u, v, q[0], q[1], 0, t, bw[j] ? t + Q / 2 : t + Q); else c.lineTo(u, v); c.stroke(); });
            c.setLineDash([]); });
        }
        if (bw.filter(Boolean).length > 2 && b.h < 280) solid.push([b.y - 4, b.y + b.h + 4]);
        return Object.assign(b, { P });
      }
      function words(node, cs, a, strike) {
        const f = fontOf(cs), size = parseFloat(cs.fontSize), B = base(cs), up = cs.writingMode.startsWith('vertical'), r = document.createRange(), G = []; let at = 0;
        for (const g of graphemes(node.data)) { r.setStart(node, at); r.setEnd(node, at += g.length); if (!g.trim()) { if (strike) { const q = r.getClientRects()[0]; if (q?.width) G.push([g, q]); } continue; } const q = [...r.getClientRects()].find(q => q.width || q.height); if (q) G.push([g, q]); }
        if (!G.length) return; const P = G.map(([g, q]) => [g, q.left - O.left, q.top - O.top, q.width, q.height]), top = Math.min(...P.map(p => p[2])), bottom = Math.max(...P.map(p => p[2] + p[4]));
        P.forEach(p => solid.push([p[2] - 3, p[2] + p[4] + 3]));
        add(top, bottom, c => {
          c.globalAlpha = a; c.font = f; c.fillStyle = cs.color; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
          const mid = B.up - B.h / 2; // 글자 상자 가운데에서 기준선까지
          P.forEach(([g, x, y, w, h]) => { if (!g.trim()) return;
            if (!up) return c.fillText(g, x, y + B.up + (h - B.h) / 2);
            c.save(); c.translate(x + w / 2, y); if (/[\u1100-\u11ff\u2e80-\ud7ff\uf900-\ufaff\uff00-\uff60]|\p{Extended_Pictographic}/u.test(g)) { c.textAlign = 'center'; c.fillText(g, 0, h / 2 + mid); } else { c.rotate(Q); c.fillText(g, 0, mid); } c.restore(); });
          if (strike) { c.fillStyle = strike.c; const L = {}; P.forEach(([, x, y, w, h]) => { const k = Math.round(y), l = L[k] = L[k] || { a: x, b: x, y: y + B.up + (h - B.h) / 2 }; l.a = Math.min(l.a, x); l.b = Math.max(l.b, x + w); }); Object.values(L).forEach(l => c.fillRect(l.a, px(l.y - size * .34), l.b - l.a, strike.t)); }
        });
      }
      async function walk(e, a, strike) {
        const cs = css.get(e); a *= +cs.opacity; const b = await boxes(e, cs, a);
        if (/line-through/.test(cs.textDecorationLine)) strike = { c: cs.textDecorationColor, t: parseFloat(cs.textDecorationThickness) || 1 };
        if (e.tagName === 'IMG') { const m = pics.get(e.getAttribute('src')); if (m && b.w) { const pic = /grayscale\(1\)/.test(cs.filter) ? grey(m, Math.round(b.w * scale), Math.round(b.h * scale)) : m; add(b.y, b.y + b.h, c => { c.globalAlpha = a; c.save(); c.beginPath(); shape(c, b); c.clip(); c.drawImage(pic, b.x, b.y, b.w, b.h); c.restore(); }); if (b.h < 280) solid.push([b.y - 4, b.y + b.h + 4]); } return; }
        const cut = cs.overflowX === 'hidden' && b.P; if (cut) add(-1e9, 1e9, c => { c.save(); c.beginPath(); shape(c, b.P); c.clip(); });
        const later = [];
        for (const n of e.childNodes) { if (n.nodeType === 3) { if (n.data.trim()) words(n, cs, a, strike); } else if (n.nodeType === 1) { const q = css.get(n); if (q.position !== 'static') later.push(n); else await walk(n, a, strike); } }
        later.sort((x, y) => (+css.get(x).zIndex || 0) - (+css.get(y).zIndex || 0)); for (const n of later) await walk(n, a, strike);
        if (cut) add(-1e9, 1e9, c => c.restore());
      }
      for (const e of root.children) if (css.has(e)) await walk(e, 1);

      // 2. 휴대폰이 그릴 수 있는 넓이를 넘으면 말풍선 사이에서 나눠 여러 장으로
      const fit = Math.floor(most / (W * scale) / scale) - pad * 2, cuts = [0];
      while (high - cuts[cuts.length - 1] > fit) { const from = cuts[cuts.length - 1]; let y = from + fit; while (y > from + fit * .5 && solid.some(([t, b]) => t < y && b > y)) y--; cuts.push(y > from + fit * .5 ? y : from + fit); }
      cuts.push(high);
      const blobs = [];
      for (let i = 0; i < cuts.length - 1; i++) {
        const [t, z] = [cuts[i], cuts[i + 1]], c = document.createElement('canvas'); c.width = Math.round(W * scale); c.height = Math.round((z - t + pad * 2) * scale);
        const x = c.getContext('2d'); if (!x) throw Error('canvas'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.scale(scale, scale); x.translate(pad, pad - t);
        // 나눠진 곳에서는 옆 장의 그림이 여백에 비치지 않게 막는다
        x.beginPath(); x.rect(-pad, i ? t : t - pad, W, (i ? 0 : pad) + z - t + (i === cuts.length - 2 ? pad : 0)); x.clip();
        ops.forEach(o => { if (o.bottom > t - pad && o.top < z + pad) o.f(x); });
        const b = await new Promise(f => c.toBlob(f, 'image/png')); c.width = c.height = 0; if (!b) throw Error('blob'); blobs.push(b);
      }
      return { blobs, lost };
    } finally { box.remove(); }
  }
  return { render };
})();
