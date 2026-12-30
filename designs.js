// 대화 → 게시물에 넣을 HTML. 스타일은 모두 각 태그의 style에 직접 쓴다(<style>, 스크립트, 글꼴 파일이 필요 없게).
// 필기체와 선 장식은 SVG 배경으로 넣는다.
const LogDesign = (() => {
  const INK = '#0b0b0c', PAPER = '#fff', DOT = '#cbccd1';
  const SANS = "'Inter Tight','Pretendard Variable',Pretendard,'Apple SD Gothic Neo',sans-serif", MONO = "'Cutive Mono','Courier New',monospace";
  const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  let font = null;

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const text = s => esc(s).replace(/\n/g, '<br>');
  const uri = svg => `url('data:image/svg+xml,${encodeURIComponent(svg).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%2C/g, ',').replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29')}')`;
  const svg = (w, h, inner, attr = '') => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' ${attr}>${inner}</svg>`;
  const el = (style, inner = '', tag = 'div', attr = '') => `<${tag}${attr ? ' ' + attr : ''} style="${style}">${inner}</${tag}>`;
  const blank = '&nbsp;';
  const pic = (w, h, image, more = '') => `display:block;flex:none;width:${w}px;height:${h}px;font-size:0;line-height:0;background:${image} center/contain no-repeat;${more}`;
  const small = `font:400 10px/1.3 ${MONO};letter-spacing:0;white-space:nowrap;color:#8b8d94;`;
  const dots = (g, r, c = '#d5d6db') => `radial-gradient(circle,${c} ${r}px,transparent ${r + .35}px) 0 0/${g}px ${g}px,radial-gradient(circle,${c} ${r}px,transparent ${r + .35}px) ${g / 2}px ${g / 2}px/${g}px ${g}px`;

  // ── 필기체: 글자를 윤곽선으로 바꾼다. 한글처럼 필기체에 없는 글자가 있으면 보통 글자로 쓴다
  const cache = {};
  const canScript = s => !!s && /^[\u0020-\u007e\u00c0-\u017f]+$/.test(s) && !/[A-Z]{2}|^[^A-Za-z]+$/.test(s); // DUX-4처럼 대문자가 이어지면 필기체가 엉켜서 보통 글자로
  function script(s, size, color = INK) {
    if (!canScript(s)) return el(`font:500 ${Math.round(size * .42)}px/1.5 ${SANS};letter-spacing:-.03em;color:${color};padding:${Math.round(size * .3)}px 0;`, esc(s) || blank);
    if (!font) return el(`font:400 ${size}px/1.4 Ballet,cursive;letter-spacing:0;color:${color};`, esc(s));
    const key = s + '|' + color;
    const g = cache[key] || (cache[key] = (() => {
      const U = 300, p = font.getPath(s, 0, 0, U, { kerning: true }), b = p.getBoundingBox();
      const top = Math.min(b.y1 - 4, -U * .9), x0 = Math.floor(b.x1 - 4), w = Math.ceil(b.x2 - x0 + 4), h = Math.ceil(Math.max(b.y2 + 4, U * .42) - top);
      let d = '', cx = 0, cy = 0; const n = (x, y) => { const X = Math.round(x - x0), Y = Math.round(y - top), t = [X - cx, Y - cy]; return [t, X, Y]; };
      const put = (c, ...a) => { d += c + a.flat().join(' ').replace(/ -/g, '-'); };
      p.commands.forEach(c => {
        if (c.type === 'Z') return void (d += 'z');
        const [e, X, Y] = n(c.x, c.y);
        if (c.type === 'M') { d += `M${X} ${Y}`; } else if (c.type === 'L') { if (e[0] || e[1]) put('l', e); }
        else if (c.type === 'Q') put('q', n(c.x1, c.y1)[0], e); else put('c', n(c.x1, c.y1)[0], n(c.x2, c.y2)[0], e);
        cx = X; cy = Y;
      });
      return { w: w / U, h: h / U, r: `${w}/${h}`, bg: uri(svg(w, h, `<path fill='${color}' d='${d}'/>`)) };
    })());
    return el(`display:inline-block;vertical-align:top;width:${Math.round(g.w * size)}px;max-width:100%;aspect-ratio:${g.r};font-size:0;line-height:0;background:${g.bg} center/contain no-repeat;`, blank, 'span', `role="img" aria-label="${esc(s)}"`);
  }

  // ── 인물 사진: 없으면 이름 첫 글자
  function oval(p, w, h, gap = 3, extra = '') {
    const inner = p.photo ? el(`display:block;width:100%;height:100%;border-radius:50%;font-size:0;background:url('${esc(p.photo)}') center/cover no-repeat;${p.gray ? 'filter:grayscale(1);' : ''}`, blank, 'span')
      : el(`display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:50%;background:${dots(4, .9, DOT)};`, el(`font:500 ${Math.max(10, Math.round(w * .3))}px/1 ${SANS};color:${INK};background:#fff;border-radius:50%;padding:.35em .45em;`, esc([...(p.show || '?')][0]), 'span'), 'span');
    return el(`display:block;flex:none;box-sizing:border-box;width:${w}px;height:${h}px;padding:${gap}px;border:1px solid ${INK};border-radius:50%;background:#fff;${extra}`, inner, 'span');
  }

  // ── 공통: 같은 사람이 이어서 한 말을 묶고, 시각은 마지막 말에만 보인다
  function groups(items, o) {
    const out = [];
    items.forEach((it, i) => {
      if (it.type === 'day') return out.push({ day: it, next: items.slice(i + 1).find(x => x.type === 'msg')?.time || '' });
      const g = out[out.length - 1], n = items[i + 1];
      const m = { ...it, stamp: o.time && it.time && !(!it.rule && n && n.type === 'msg' && n.who === it.who && n.time === it.time) ? it.time : '' };
      if (g && g.p && g.p.key === it.who) g.list.push(m); else out.push({ p: o.people[it.who], list: [m] });
      if (it.rule) out.push({ rule: m });
    });
    return out;
  }
  const weekday = d => d && (d[0] ? WEEK[new Date(d[0], d[1] - 1, d[2]).getDay()] : d[3] != null ? WEEK[d[3]] : '');
  const dateNum = d => d && [d[0] || '', d[1], d[2]].filter(Boolean).join('. ');
  const label = (g, o) => { const w = weekday(g.day.date); return w ? w + (o.time && g.next ? ' ' + g.next : '') : g.day.date ? dateNum(g.day.date) : g.day.text; };
  const number = g => g.day.date ? dateNum(g.day.date) : g.day.text;
  const line = (s, pad) => el(`font:400 11px/1.5 ${MONO};letter-spacing:0;text-align:center;color:${INK};padding:${pad};`, esc(s) || blank);
  const photo = (m, style) => m.src ? `<img src="${esc(m.src)}" alt="" style="display:block;width:100%;height:auto;margin:0;${m.gray ? 'filter:grayscale(1);' : ''}${style}">`
    : el(`display:flex;align-items:center;justify-content:center;aspect-ratio:4/5;box-sizing:border-box;background:${dots(5, 1.2, DOT)};${style}`, el(`font:400 11px/1 ${MONO};background:#fff;padding:6px 9px;border-radius:12px;`, 'photo', 'span'));
  // 셋 이상이 말할 때만 왼쪽 사람 위에 이름을 단다
  const tag = (g, o, style = '') => o.crowd && !g.p.me ? el(`font:500 12px/1.4 ${SANS};padding:0 0 5px;${style}`, esc(g.p.show)) : '';
  const wrap = inner => `<div data-log="1" style="max-width:484px;margin:0 auto;padding:0 0 40px;box-sizing:border-box;font:400 15px/1.5 ${SANS};letter-spacing:-.02em;word-break:keep-all;overflow-wrap:anywhere;text-align:left;color:${INK};">${inner}</div>`;
  const icon = (w, inner, sw = 1.3) => el(pic(w, w, uri(svg(20, 20, inner, `fill='none' stroke='${INK}' stroke-width='${sw}'`))), blank, 'span');

  // ── 글자: 크기(배율), 정렬(both 양쪽 / left / center), 줄바꿈 단위(char 글자 / word 단어). 디자인은 원래 크기와 마지막 줄의 정렬만 알려 준다
  let TYPE = { size: 1, align: 'both', unit: 'char' };
  const px = n => `${+(n * TYPE.size).toFixed(2)}px`;
  const words = (n, last = 'left', balance = false) => `font-size:${typeof n === 'number' ? px(n) : n};` + (TYPE.align === 'both' ? `text-align:justify;text-align-last:${last};text-wrap:pretty;` : `text-align:${TYPE.align};text-wrap:${balance ? 'balance' : 'pretty'};`) + (TYPE.unit === 'char' ? 'word-break:normal;' : 'word-break:keep-all;');

  // 둥근 테두리 안에 글자가 다 들어가게 위아래 여백을 정한다. f 글자 크기, lh 줄 높이, x 옆 여백, W 말풍선이 가질 수 있는 폭(PC, 폰)
  const long = t => [...t].reduce((q, c) => q + (c.codePointAt(0) > 0x2e7f ? .9 : .52), 0); // 한 줄로 썼을 때의 길이(글자 크기의 몇 배)
  const inOval = (m, base, f, lh, x, W) => Math.round(Math.max(base, ...W.map(w => {
    const em = f * TYPE.size, room = w - 2 * x, n = m.text.split('\n').reduce((a, t) => a + Math.max(1, Math.ceil(long(t) * em * 1.08 / room)), 0);
    return n < 2 ? 0 : n * em * lh * (1 / Math.sqrt(1 - Math.min(.96, (room + 12) / w) ** 2) - 1) / 2;
  })));

  // 말풍선마다 정하는 것: cap 아래 작은 글씨, dash 점선, cut 줄 긋기. 미리보기에서는 눌러서 고칠 수 있게 번호를 단다
  const EDGE = m => `1px ${m.dash ? 'dashed' : 'solid'} ${INK}`;
  const fade = m => m.cut ? 'text-decoration:line-through;text-decoration-thickness:1px;color:#a3a5ad;' : '';
  const after = (m, me, pad = 0) => m.cap ? el(`max-width:290px;box-sizing:border-box;padding:4px ${pad}px 0;margin-${me ? 'left' : 'right'}:auto;font-size:${px(11.5)};line-height:1.5;color:#9a9ca3;text-wrap:balance;text-align:${me ? 'right' : 'left'};`, text(m.cap)) : '';
  const at = m => m.i === undefined ? '' : `data-i="${m.i}" role="button" tabindex="0"`;

  // ── 구분선: 말풍선 아래에 놓는다(m.rule 모양, m.ruleText 글자)
  const RULE = (() => {
    const art = (w, h, inner) => [w, h, uri(svg(w, h, inner, `fill='none' stroke='${INK}'`))];
    const half = "M1 17H56C71 17 80 13 80 7 80 3.500 77.500 1.500 75 1.500 72.500 1.500 70.800 3.200 70.800 5.300 70.800 7.200 72.200 8.500 74 8.500";
    const tone = {}; for (let y = 0; y < 7; y++) for (let x = 0; x < 45; x++) { if ((x + y) % 2) continue; const q = 1 - Math.hypot((x - 22) / 22.5, (y - 3) / 3.7); if (q > 0) { const k = Math.min(5, Math.ceil(q * 6.5)); (tone[k] = tone[k] || []).push(`M${4 + x * 4} ${4 + y * 4}h.01`); } }
    return {
      ring: art(196, 26, `<path d='M6 13H70M126 13H190'/><ellipse cx='98' cy='13' rx='20' ry='12'/><ellipse cx='98' cy='13' rx='15' ry='8.500'/><g fill='${INK}' stroke='none'><circle cx='98' cy='13' r='2'/><circle cx='4' cy='13' r='2'/><circle cx='192' cy='13' r='2'/></g>`),
      tone: art(184, 32, `<g stroke='#b9bbc2' stroke-linecap='round'>${Object.entries(tone).map(([k, d]) => `<path stroke-width='${(.5 + k * .72).toFixed(1)}' d='${d.join('')}'/>`).join('')}</g>`),
      vine: art(184, 22, `<path stroke-width='1.100' d='${half}'/><path stroke-width='1.100' transform='translate(184 0) scale(-1 1)' d='${half}'/><circle cx='92' cy='17' r='3.600'/><g fill='${INK}' stroke='none'><circle cx='73.800' cy='6.500' r='1.700'/><circle cx='110.200' cy='6.500' r='1.700'/></g>`),
      moon: art(248, 26, `<defs><pattern id='p' width='4' height='4' patternUnits='userSpaceOnUse'><g fill='#a9abb3' stroke='none'><circle cx='1' cy='1' r='.95'/><circle cx='3' cy='3' r='.95'/></g></pattern></defs><circle cx='13' cy='13' r='11' /><circle cx='50' cy='13' r='11' /><path fill='url(#p)' d='M50 2A11 11 0 0 1 50 24A5.5 11 0 0 0 50 2z'/><circle cx='87' cy='13' r='11' /><path fill='url(#p)' d='M87 2A11 11 0 0 1 87 24z'/><circle cx='124' cy='13' r='11' /><circle cx='124' cy='13' r='8' fill='url(#p)' stroke='none'/><circle cx='124' cy='13' r='8' /><circle cx='161' cy='13' r='11' /><path fill='url(#p)' d='M161 2A11 11 0 0 0 161 24z'/><circle cx='198' cy='13' r='11' /><path fill='url(#p)' d='M198 2A11 11 0 0 0 198 24A5.5 11 0 0 1 198 2z'/><circle cx='235' cy='13' r='11' />`),
      amp: art(300, 60, `<g transform='translate(0 7)'><path d='M20 23H108.31M191.69 23H280'/><path transform='translate(120.47 33.33)' fill='${INK}' stroke='none' d='M30.4-25.0L30.4-25.0Q12.4-17.7 12.4-6.9L12.4-6.9Q12.4-3.9 13.7-1.3Q14.9 1.3 17.2 3.2Q19.5 5.2 22.5 6.3Q25.6 7.4 29.1 7.4L29.1 7.4Q33.0 7.4 36.4 6.3Q39.9 5.1 42.5 3.1Q45.2 1.0 46.7-1.6Q48.2-4.3 48.2-7.2L48.2-7.2Q48.2-10.6 46.5-13.2Q44.7-15.8 41.6-17.2Q38.4-18.7 34.3-18.7L34.3-18.7Q31.2-18.7 28.5-17.8Q25.8-16.9 23.7-15.4Q21.6-13.8 20.4-11.8Q19.2-9.8 19.2-7.5L19.2-7.5Q19.2-5.2 20.7-3.3Q22.2-1.4 24.7-0.3Q27.3 0.7 30.6 0.7L30.6 0.7Q33.6 0.7 35.9-0.2Q38.2-1.1 39.5-2.8Q40.8-4.5 40.8-6.6L40.8-6.6Q40.8-9.3 38.8-11.0Q36.8-12.7 33.4-12.7L33.4-12.7Q30.4-12.7 28.3-11.4Q26.3-10.2 26.3-8.2L26.3-8.2Q26.3-7.1 26.8-6.4Q27.4-5.6 28.3-5.4L28.3-5.4L27.9-5.1Q27.0-5.4 26.4-6.2Q25.9-7.0 25.9-8.1L25.9-8.1Q25.9-10.3 28.0-11.7Q30.1-13.1 33.4-13.1L33.4-13.1Q36.9-13.1 39.1-11.3Q41.4-9.5 41.4-6.6L41.4-6.6Q41.4-4.3 40.0-2.6Q38.6-0.8 36.2 0.2Q33.7 1.2 30.5 1.2L30.5 1.2Q27.1 1.2 24.4 0.1Q21.8-1.1 20.3-3.0Q18.8-5.0 18.8-7.5L18.8-7.5Q18.8-9.9 20.0-12.0Q21.2-14.1 23.3-15.7Q25.3-17.3 28.1-18.2Q30.9-19.1 34.1-19.1L34.1-19.1Q38.4-19.1 41.7-17.6Q44.9-16.1 46.8-13.5Q48.7-10.8 48.7-7.4L48.7-7.4Q48.7-4.2 47.0-1.3Q45.4 1.6 42.5 3.8Q39.6 6.1 35.9 7.4Q32.2 8.6 28.0 8.6L28.0 8.6Q24.0 8.6 20.6 7.5Q17.1 6.4 14.5 4.4Q11.9 2.4 10.4-0.3Q8.9-2.9 8.9-6.0L8.9-6.0Q8.9-11.5 14.3-16.4Q19.7-21.4 30.0-25.4L30.0-25.4Q35.4-27.5 38.6-28.8Q41.9-30.1 43.5-30.9Q45.2-31.6 45.7-32.2Q46.3-32.8 46.3-33.4L46.3-33.4Q46.3-33.9 45.9-34.3Q45.5-34.6 44.9-34.6L44.9-34.6Q43.2-34.6 41.4-33.1Q39.6-31.6 37.8-29.1Q36.1-26.6 34.6-23.5Q33.2-20.3 32.4-17.1Q31.5-13.8 31.5-10.9L31.5-10.9Q31.5-7.4 32.9-4.7Q34.3-1.9 36.8-0.4Q39.2 1.2 42.4 1.2L42.4 1.2Q45.2 1.2 47.7-0.1Q50.2-1.3 52.2-3.5Q54.1-5.7 55.2-8.5Q56.3-11.4 56.3-14.5L56.3-14.5Q56.3-19.6 53.7-23.4Q51.0-27.2 46.3-29.3Q41.5-31.4 35.1-31.4L35.1-31.4Q29.7-31.4 24.9-30.1Q20.1-28.8 16.1-26.5Q12.1-24.2 9.2-21.1Q6.2-17.9 4.6-14.2Q3.0-10.4 3.0-6.2L3.0-6.2Q3.0-1.8 4.8 1.9Q6.6 5.7 9.8 8.4Q13.1 11.2 17.4 12.7Q21.8 14.3 26.9 14.3L26.9 14.3Q29.4 14.3 31.9 13.6Q34.4 13.0 36.4 12.0Q38.5 10.9 39.4 9.6L39.4 9.6L39.7 9.9Q38.7 11.3 36.6 12.4Q34.5 13.4 32.0 14.1Q29.4 14.7 26.9 14.7L26.9 14.7Q21.5 14.7 17.0 13.1Q12.4 11.5 9.0 8.7Q5.6 5.8 3.7 2.0Q1.8-1.8 1.8-6.3L1.8-6.3Q1.8-10.5 3.5-14.4Q5.2-18.2 8.2-21.4Q11.2-24.6 15.4-26.9Q19.5-29.3 24.5-30.5Q29.5-31.8 35.0-31.8L35.0-31.8Q41.8-31.8 46.8-29.7Q51.8-27.6 54.5-23.6Q57.2-19.7 57.2-14.5L57.2-14.5Q57.2-11.3 56.0-8.3Q54.8-5.4 52.8-3.2Q50.7-0.9 48.0 0.4Q45.4 1.7 42.4 1.7L42.4 1.7Q39.1 1.7 36.5 0.0Q33.9-1.6 32.5-4.4Q31.0-7.3 31.0-10.9L31.0-10.9Q31.0-13.9 31.9-17.3Q32.8-20.7 34.3-23.9Q35.8-27.1 37.7-29.7Q39.6-32.3 41.6-33.8Q43.5-35.4 45.3-35.4L45.3-35.4Q47.2-35.4 47.2-33.8L47.2-33.8Q47.2-33.1 46.9-32.6Q46.6-32.1 45.6-31.5Q44.6-31.0 42.8-30.1Q40.9-29.3 37.9-28.1Q34.9-26.9 30.4-25.0Z'/></g>`),
      drop: art(40, 84, `<path d='M20 0V52'/><ellipse cx='20' cy='66' rx='9' ry='13.500'/><ellipse cx='20' cy='66' rx='5.500' ry='9'/><circle cx='20' cy='66' r='1.7' fill='${INK}' stroke='none'/>`),
      bead: art(260, 42, `<circle cx='110.34' cy='25.46' r='2.19' /><circle cx='149.66' cy='25.46' r='2.19' /><circle cx='100.14' cy='24.76' r='2.08' /><circle cx='159.86' cy='24.76' r='2.08' /><circle cx='89.93' cy='23.78' r='1.97' /><circle cx='170.07' cy='23.78' r='1.97' /><circle cx='79.73' cy='22.5' r='1.86' /><circle cx='180.27' cy='22.5' r='1.86' /><circle cx='69.52' cy='20.93' r='1.75' /><circle cx='190.48' cy='20.93' r='1.75' /><circle cx='59.31' cy='19.08' r='1.64' fill='${INK}' stroke='none'/><circle cx='200.69' cy='19.08' r='1.64' fill='${INK}' stroke='none'/><circle cx='49.11' cy='16.93' r='1.53' fill='${INK}' stroke='none'/><circle cx='210.89' cy='16.93' r='1.53' fill='${INK}' stroke='none'/><circle cx='38.9' cy='14.5' r='1.42' fill='${INK}' stroke='none'/><circle cx='221.1' cy='14.5' r='1.42' fill='${INK}' stroke='none'/><circle cx='28.7' cy='11.78' r='1.31' fill='${INK}' stroke='none'/><circle cx='231.3' cy='11.78' r='1.31' fill='${INK}' stroke='none'/><circle cx='18.49' cy='8.77' r='1.21' fill='${INK}' stroke='none'/><circle cx='241.51' cy='8.77' r='1.21' fill='${INK}' stroke='none'/><circle cx='8.28' cy='5.47' r='1.1' fill='${INK}' stroke='none'/><circle cx='251.72' cy='5.47' r='1.1' fill='${INK}' stroke='none'/><circle cx='130' cy='31' r='8' /><circle cx='130' cy='31' r='4.6' /><circle cx='130' cy='31' r='1.4' fill='${INK}' stroke='none'/>`)
    };
  })();
  function rule(m, top, bottom) {
    const s = (m.ruleText || '').trim(), a = RULE[m.rule], word = s && (canScript(s) ? script(s, 34) : el('font-size:12.5px;line-height:1.5;', text(s), 'span'));
    const bar = (w, st = 'solid') => el(`display:block;flex:${w ? `none;width:${w}px` : '1'};height:0;border-top:1px ${st} ${INK};font-size:0;`, blank, 'span');
    const st = m.rule === 'dash' ? 'dashed' : 'solid';
    const inner = a ? el(pic(a[0], a[1], a[2], 'max-width:100%;margin:0 auto;'), blank, 'span') + (s ? el('padding-top:9px;', word) : '')
      : m.rule === 'short' ? el('display:flex;justify-content:center;', bar(96)) + (s ? el('padding-top:11px;', word) : '')
      : el('display:flex;align-items:center;gap:16px;', bar(0, st) + (s ? el('max-width:70%;', word, 'span') + bar(0, st) : ''));
    return el(`padding:${top}px 0 ${bottom}px;text-align:center;`, inner, 'div', at(m));
  }

  const D = {};

  // ── 고리 말풍선 (시안 3)
  D.ring = (G, o) => {
    const halo = [[1, 88, 100], [1.6, 62, 78], [2.15, 30, 48]].map(([r, a, b]) => [`radial-gradient(closest-side,transparent ${a}%,#fff ${b}%)`, ['50% 50%', 'calc(50% + 2.5px) calc(50% + 2.5px)'].map(p => `radial-gradient(circle,${DOT} ${r}px,transparent ${r + .4}px) ${p}/5px 5px`).join()].join()).join();
    return G.map((g, gi) => {
      if (g.rule) return rule(g.rule, 20, 34);
      if (g.day) { const w = weekday(g.day.date) || g.day.text; return el(`text-align:center;padding:${gi ? 30 : 0}px 0 22px;`, canScript(w) ? script(w, 54) : line(w, '14px 0 6px')); }
      return el('margin:0 0 14px;', tag(g, o, 'padding-left:14px;') + g.list.map((m, i) => {
        const time = m.stamp ? el(small + 'flex:none;', m.stamp, 'span') : '';
        const ring = m.dash ? `border:${EDGE(m)};background:#fff;` : `border:1px solid ${INK};box-shadow:inset 0 0 0 4px #fff,inset 0 0 0 5px ${INK};background:#fff;`;
        const round = o.round ? 'border-radius:50%;' : '';
        const b = m.photo ? el(`flex:none;box-sizing:border-box;width:176px;max-width:66%;border:1px solid ${INK};padding:8px;background:#fff;${round}`, photo(m, round), 'div', at(m))
          : el(`box-sizing:border-box;min-width:96px;max-width:68%;padding:${g.p.me && !m.dash ? `${inOval(m, 32, 15, 1.4, 42, [329, 243])}px 42px` : `${inOval(m, 26, 15, 1.4, 38, [329, 243])}px 38px`};${words(15, 'center')}border-radius:50%;font-weight:500;line-height:1.4;${fade(m)}${g.p.me && !m.dash ? `background:${halo},#fff;` : ring}`, text(m.text), 'div', at(m));
        return el(`display:flex;align-items:center;gap:8px;${g.p.me ? 'flex-direction:row-reverse;' : ''}${i ? 'margin-top:' + (g.list[i - 1].cap ? 12 : m.photo || g.list[i - 1].photo ? 6 : -7) + 'px;' : ''}`, b + time) + after(m, g.p.me, 14);
      }).join(''));
    }).join('');
  };

  // ── 큰 글자 (시안 4)
  D.type = (G, o) => {
    const L = o.list.filter(p => !p.me), R = o.list.filter(p => p.me);
    const head = el('display:flex;justify-content:space-between;gap:20px;padding:0 4px 10px;', el('', L.map(p => script(p.show, 38)).join(' ')) + el('text-align:right;', R.map(p => script(p.show, 38)).join(' ')));
    return head + G.map(g => {
      if (g.rule) return rule(g.rule, 6, 32);
      if (g.day) return line(number(g), '12px 0 24px');
      const t = m => m.stamp ? el(`font:400 9.5px/0 ${MONO};letter-spacing:0;margin-left:5px;color:${INK};vertical-align:1.35em;white-space:nowrap;`, m.stamp, 'span') : '';
      return el('margin:0 0 26px;', tag(g, o) + g.list.map((m, i) => m.photo
        ? el(`width:210px;max-width:70%;margin:${i ? 10 : 0}px 0 0 ${g.p.me ? 'auto' : '0'};`, photo(m, '') + (m.stamp ? el(small + `color:${INK};padding-top:5px;text-align:${g.p.me ? 'right' : 'left'};`, m.stamp) : ''), 'div', at(m)) + after(m, g.p.me)
        : el(`max-width:88%;margin:${i ? 5 : 0}px 0 0 ${g.p.me ? 'auto' : '0'};font-weight:500;${words(`clamp(${px(23)},${+(6.2 * TYPE.size).toFixed(2)}vw,${px(27)})`, g.p.me ? 'right' : 'left', true)}line-height:1.18;letter-spacing:-.045em;${g.p.me ? 'color:#a3a5ad;' : ''}`, (m.dash || m.cut ? el(`${m.dash ? `border-bottom:${EDGE(m)};` : ''}${fade(m)}`, text(m.text), 'span') : text(m.text)) + t(m), 'div', at(m)) + after(m, g.p.me) + (m.cap && g.list[i + 1] ? el('height:10px;font-size:0;', blank) : '')).join(''));
    }).join('');
  };

  // ── 넝쿨 꼬리 (시안 14)
  D.vine = (G, o) => {
    const other = o.list.filter(p => !p.me), curl = me => uri(svg(36, 27, `<g transform='${me ? 'translate(35 1) scale(-1 1)' : 'translate(1 1)'}'><path fill='none' stroke='${INK}' stroke-width='1.150' d='M33 0C31 12 24 20 14 20 7 20 3 16 3 11.500 3 7.500 6 5 9 5c2.800 0 4.700 2 4.700 4.300'/><circle fill='${INK}' cx='13' cy='10.500' r='1.900'/></g>`));
    const C = [curl(false), curl(true)];
    const head = el(`display:flex;justify-content:center;align-items:center;gap:22px;padding:0 0 16px;border-bottom:1px solid ${INK};`, other.slice(0, 4).map(p => oval(p, 40, 56, 4)).join('') + (other.length < 3 ? other.map(p => script(p.show, 36)).join('') : ''));
    const lastMe = G[G.length - 1]?.p?.me;
    return el('max-width:400px;margin:0 auto;', head + el('padding:22px 0 12px;', G.map(g => {
      if (g.rule) return rule(g.rule, 0, 34);
      if (g.day) return line(label(g, o), '4px 0 18px');
      const me = g.p.me, L = g.list, n = L.length;
      return el(`position:relative;margin:0 0 ${L[n - 1].cap ? 26 : 38}px;`, tag(g, o, 'padding-left:14px;') + L.map((m, i) => {
        const time = m.stamp ? el(small + 'flex:none;padding-bottom:4px;', m.stamp, 'span') : '';
        const b = m.photo ? el('flex:none;width:160px;max-width:66%;', photo(m, 'border-radius:19px;'), 'div', at(m))
          : el(`box-sizing:border-box;max-width:76%;padding:6px 14px;border:${EDGE(m)};${fade(m)}border-radius:19px;${words(14)}line-height:1.5;background:${me && !m.dash ? dots(5, 1.25) + ',' : ''}#fff;${me ? 'font-weight:500;' : ''}`, text(m.text), 'div', at(m));
        return el(`display:flex;align-items:flex-end;gap:7px;margin:${i ? (L[i - 1].cap ? 12 : 5) : 0}px 0 0;${me ? 'flex-direction:row-reverse;' : ''}`, b + time) + after(m, me, 14);
      }).join('') + (L[n - 1].photo || L[n - 1].cap || L[n - 1].dash ? '' : el(pic(32, 24, C[+me], `position:absolute;top:calc(100% - 2px);${me ? 'right' : 'left'}:2px;`), blank, 'span')));
    }).join('') + (lastMe ? el(small + `text-align:right;margin-top:${G.length && G[G.length - 1].p?.me && G[G.length - 1].list.slice(-1)[0].cap ? -20 : -22}px;padding:0 44px 6px 0;`, 'Read') : ''))
      + el(`display:flex;align-items:center;gap:10px;padding:7px 10px 7px 16px;border:1px solid ${INK};border-radius:26px;`, icon(18, `<path d='M10 3v14M3 10h14'/>`) + el('flex:1;font-size:13.5px;line-height:1.45;color:#a3a5ad;', 'Message', 'span') + icon(27, `<circle cx='10' cy='10' r='9.300'/><path d='M10 14V6.500M6.800 9.500L10 6.300l3.200 3.200'/>`, .8)));
  };

  // ── 만화 말풍선 (시안 16)
  D.comic = (G, o) => {
    const tail = me => uri(svg(38, 34, `${me ? `<defs><pattern id='d' width='6' height='6' patternUnits='userSpaceOnUse'><path d='M0 0h6v6H0z' fill='#fff'/><g fill='#d5d6db'><circle cx='1.500' cy='1.500' r='1.650'/><circle cx='4.500' cy='4.500' r='1.650'/></g></pattern></defs>` : ''}<path fill='${me ? 'url(#d)' : '#fff'}' stroke='${INK}' stroke-width='1.100' d='${me ? 'M31 1C28 14 30 24 37 33 22 30 11 19 7 1' : 'M7 1C10 14 8 24 1 33 16 30 27 19 31 1'}'/>`));
    const T = [tail(false), tail(true)];
    return G.map(g => {
      if (g.rule) return rule(g.rule, 2, 38);
      if (g.day) return line(label(g, o), '8px 0 20px');
      const me = g.p.me, n = g.list.length;
      return el('margin:0 0 8px;', tag(g, o, 'padding-left:14px;') + g.list.map((m, i) => {
        const round = o.round ? 'border-radius:50%;' : '';
        const end = i === n - 1 || m.cap, side = `margin:0 0 ${m.cap ? 0 : end ? 34 : -11}px ${me ? 'auto' : '0'};`;
        if (m.photo) return el(`position:relative;z-index:1;box-sizing:border-box;width:200px;max-width:66%;padding:7px;border:1px solid ${INK};background:#fff;${round}margin:${i ? 6 : 0}px 0 ${i === n - 1 ? 26 : 6}px ${me ? 'auto' : '0'};`, photo(m, round), 'div', at(m)) + (m.cap ? el('margin-top:-22px;padding-bottom:16px;', after(m, me, 20)) : '');
        return el(`position:relative;display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:fit-content;min-width:108px;min-height:94px;max-width:min(86%,320px);padding:${inOval(m, 24, 21, 1.24, 38, [320, 308])}px 38px;${words(21, 'center', true)}font-weight:500;line-height:1.24;letter-spacing:-.04em;border:${EDGE(m)};${fade(m)}border-radius:50%;background:${me && !m.dash ? dots(6, 1.5) + ',' : ''}#fff;${side}`,
          el('display:block;', text(m.text), 'span') + (end && !m.cap && !m.dash ? el(pic(34, 30, T[+me], `position:absolute;top:calc(100% - 8px);${me ? 'right' : 'left'}:24%;`), blank, 'span') : ''), 'div', at(m)) + (m.cap ? after(m, me, 20) + el('height:18px;font-size:0;', blank) : '');
      }).join(''));
    }).join('');
  };

  // ── 옛날 메신저 창 (시안 17)
  D.window = (G, o) => {
    const other = o.list.filter(p => !p.me), mine = o.list.filter(p => p.me), B = `1px solid ${INK}`;
    const btn = f => el(`display:block;box-sizing:border-box;width:11px;height:11px;border:${B};border-radius:50%;font-size:0;${f ? `background:${INK};box-shadow:inset 0 0 0 1.5px #fff;` : ''}`, blank, 'span');
    const face = p => el('padding:4px 0;', el('width:82px;margin:0 auto;', oval(p, 72, 102, 5, `margin:5px;box-shadow:0 0 0 4px #fff,0 0 0 5px ${INK};`)) + el('padding:7px 5px 0;', script(p.show, 28)));
    const last = o.time ? [...G].reverse().find(g => g.p)?.list.slice(-1)[0].time : '';
    const col = 'flex:none;box-sizing:border-box;width:102px;';
    const sheet = G.map((g, i) => g.rule ? rule(g.rule, 8, 22) : g.day ? el(`font:400 10.5px/1.5 ${MONO};letter-spacing:0;padding:${i ? 12 : 2}px 0 14px;${i ? `border-top:1px dotted ${INK};` : ''}`, esc(number(g)) || blank)
      : el('margin:0 0 14px;', el(small + 'font-size:10.5px;white-space:normal;', esc(g.p.show) + ' says' + (o.time && g.list[0].time ? ', ' + g.list[0].time : '')) + g.list.map(m => el(`padding-left:14px;${words(14)}line-height:1.6;${g.p.me ? 'font-weight:600;' : ''}${fade(m)}`, m.photo ? el('width:150px;max-width:100%;margin:6px 0;', photo(m, '')) : m.dash ? el(`border-bottom:${EDGE(m)};`, text(m.text), 'span') : text(m.text), 'div', at(m)) + (m.cap ? el('padding:0 0 6px;margin-top:-3px;', after(m, false, 14)) : '')).join(''))).join('');
    return el(`border:${B};background:#fff;`,
      el(`display:flex;align-items:center;gap:7px;padding:8px 11px;border-bottom:${B};font-size:12.5px;font-weight:500;`, el('flex:1;', esc(other.map(p => p.show).join(', ')) + ', Conversation', 'span') + btn() + btn() + btn(1))
      + el(`display:flex;gap:18px;padding:5px 11px;border-bottom:${B};font-size:11.5px;`, ['File', 'Edit', 'Actions', 'Help'].map(x => `<span>${x}</span>`).join(''))
      + el('display:flex;', el(`flex:1;min-width:0;padding:14px 14px 22px;border-right:${B};`, sheet) + el(col + 'display:flex;flex-direction:column;justify-content:space-between;padding:14px 0 10px;text-align:center;', el('', other.map(face).join('')) + el('', mine.map(face).join(''))))
      + el(`display:flex;border-top:${B};min-height:58px;`, el(`flex:1;min-width:0;border-right:${B};padding:12px 14px;font-size:14px;line-height:1.5;`, el(`display:block;width:1px;height:17px;margin-top:2px;background:${INK};font-size:0;`, blank, 'span')) + el(col + 'display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:500;', 'Send'))
      + (last ? el(`border-top:${B};padding:6px 11px;font:400 10.5px/1.3 ${MONO};letter-spacing:0;`, 'Last message received at ' + last) : ''));
  };

  // ── 음성 메시지 (시안 21)
  D.voice = (G, o) => {
    const play = uri(svg(34, 34, `<circle cx='17' cy='17' r='16.400'/><circle cx='17' cy='17' r='12.500'/><path fill='${INK}' stroke='none' d='M14.200 11.800l8 5.200-8 5.200z'/>`, `fill='none' stroke='${INK}' stroke-width='1.100'`));
    const wave = (s, me) => {
      let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0;
      const rnd = () => ((h = (h * 1103515245 + 12345) >>> 0) / 4294967296), n = Math.min(40, 12 + [...s].length * 2), w = Math.round(n * 4.2 + 2);
      const d = Array.from({ length: n }, (_, i) => { const a = Math.max(1, Math.round((rnd() + rnd() * rnd() * 1.6) * 6.5 * (.35 + .65 * Math.sin((i + .5) / n * 3.14)))); return `M${(2 + i * 4.2).toFixed(1)} ${15 - a}v${2 * a}`; }).join('');
      return el(`display:block;flex:0 1 ${w}px;min-width:0;height:30px;font-size:0;background:${uri(svg(w, 30, `<path stroke='${me ? '#a6a8b0' : INK}' stroke-width='1.500' stroke-linecap='round' d='${d}'/>`))} ${me ? 'right' : 'left'} center/contain no-repeat;`, blank, 'span');
    };
    return G.map(g => {
      if (g.rule) return rule(g.rule, 6, 32);
      if (g.day) return line(label(g, o), '6px 0 18px');
      const me = g.p.me;
      return el('margin:0 0 26px;', el(`text-align:${me ? 'right' : 'left'};padding:0 12px 4px;`, script(g.p.show, 32)) + g.list.map((m, i) => {
        if (m.photo) return el(`width:170px;margin:${i ? 14 : 0}px ${me ? '45px 0 auto' : '0 0 45px'};`, photo(m, ''), 'div', at(m)) + after(m, me, 45);
        const len = Math.max(1, Math.round([...m.text].length / 3));
        return el(`margin:${i ? 14 : 0}px 0 0;`, el(`display:flex;align-items:center;gap:11px;${me ? 'flex-direction:row-reverse;' : ''}`, el(pic(34, 34, play) + (m.cut ? 'opacity:.4;' : ''), blank, 'span') + wave(m.text, me || m.cut) + el(small, `${Math.floor(len / 60)}:${String(len % 60).padStart(2, '0')}`, 'span'))
          + el(`max-width:80%;${me ? 'margin-left:auto;padding:3px 45px 0 0;' : 'padding:3px 0 0 45px;'}${words(15, me ? 'right' : 'left')}${fade(m)}`, m.dash ? el(`border-bottom:${EDGE(m)};`, text(m.text), 'span') : text(m.text)) + after(m, me, 45), 'div', at(m));
      }).join('') + (g.list[g.list.length - 1].stamp ? el(small + `padding:3px 45px 0;text-align:${me ? 'right' : 'left'};`, g.list[g.list.length - 1].stamp) : ''));
    }).join('');
  };

  const flow = (G, o, r, f, day = '6px 0 20px', side = 0) => G.map((g, i) => g.rule ? (x => side ? el(`padding:0 ${side}px;`, x) : x)(rule(g.rule, r[0], r[1])) : g.day ? line(label(g, o), day) : f(g, i)).join('');
  const box = (m, style, extra = '') => el(style + fade(m), m.photo ? photo(m, extra) : text(m.text), 'div', at(m));

  // ── 모빌: 두 줄이 위에서 아래로 내려오고 말풍선이 꿰어 있다 (시안 22)
  D.mobile = (G, o) => {
    const L = o.list.filter(p => !p.me), R = o.list.filter(p => p.me), X = 38;
    const top = (P, me) => el(`flex:1;min-width:0;display:flex;align-items:center;gap:8px;${me ? 'flex-direction:row-reverse;' : ''}`, P.length ? oval(P[0], 2 * X + 1, 104, 5) + el(`flex:1;min-width:0;text-align:${me ? 'right' : 'left'};`, P.slice(0, 3).map(p => script(p.show, 32)).join('<br>')) : '');
    const end = el(pic(23, 35, uri(svg(23, 35, `<ellipse cx='11.500' cy='17.500' rx='10.900' ry='16.900' fill='#fff'/><ellipse cx='11.500' cy='17.500' rx='7' ry='12'/><circle cx='11.500' cy='17.500' r='1.800' fill='${INK}' stroke='none'/>`, `fill='none' stroke='${INK}'`))), blank, 'span');
    const bead = me => el(`position:absolute;z-index:1;top:-5px;${me ? 'right' : 'left'}:${X - 4}px;box-sizing:border-box;width:9px;height:9px;border:1px solid ${INK};border-radius:50%;background:#fff;font-size:0;`, blank, 'span');
    return el('display:flex;justify-content:space-between;', top(L, false) + top(R, true))
      + el(`padding:30px 0 34px;background:linear-gradient(${INK},${INK}) ${X}px 0/1px 100% no-repeat,linear-gradient(${INK},${INK}) calc(100% - ${X}px) 0/1px 100% no-repeat;`, flow(G, o, [6, 40], g => {
        const me = g.p.me;
        return el('margin:0 0 30px;', tag(g, o, `padding:0 0 9px ${X + 12}px;`) + g.list.map((m, i) => el(`display:flex;align-items:center;gap:8px;margin-top:${i ? 16 : 0}px;${me ? 'flex-direction:row-reverse;' : ''}`,
          el(`position:relative;flex:none;max-width:74%;${m.photo ? 'width:170px;' : ''}`, bead(me) + box(m, m.photo ? `box-sizing:border-box;padding:6px;border:1px solid ${INK};background:#fff;border-radius:24px;overflow:hidden;` : `box-sizing:border-box;min-width:${2 * X + 1}px;padding:10px 18px;border:${EDGE(m)};border-radius:24px;background:${me ? dots(5, 1.25) + ',' : ''}#fff;${words(15, 'center')}line-height:1.45;`, 'border-radius:17px;')) + (m.stamp ? el(small, m.stamp, 'span') : ''))
          + (m.cap ? el(`padding:0 ${X + 10}px;`, after(m, me)) : '')).join(''));
      }, '0 0 26px', 56))
      + el(`display:flex;justify-content:space-between;padding:0 ${X - 11}px;`, end + end);
  };

  // ── 목걸이: 말풍선과 말풍선을 구슬이 잇는다 (시안 23)
  D.necklace = (G, o) => {
    const B = (x, y, r) => `<circle cx='${x.toFixed(1)}' cy='${y.toFixed(1)}' r='${r.toFixed(2)}'${r < 2 ? ` fill='${INK}' stroke='none'` : ''}/>`;
    const swing = me => { // 왼쪽 → 오른쪽으로 넘어가는 줄
      const P = []; for (let i = 0; i <= 400; i++) { const t = i / 400, u = 1 - t; P.push([3 * u * t * t * 364 + t * t * t * 364, 3 * u * u * t * 74 + 3 * u * t * t * 2 + t * t * t * 76]); }
      let len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const N = 37, T = len[400]; let d = '', k = 0;
      for (let i = 0; i < N; i++) { const at = T * i / (N - 1); while (len[k] < at && k < 400) k++; const q = Math.abs(i / (N - 1) - .5) * 2; if (Math.abs(i - 18) === 1) continue; d += i === 18 ? `<circle cx='${P[k][0].toFixed(1)}' cy='${P[k][1].toFixed(1)}' r='8'/><circle cx='${P[k][0].toFixed(1)}' cy='${P[k][1].toFixed(1)}' r='4.500'/>` + B(...P[k], 1.3) : B(P[k][0], P[k][1], 1.3 + 1.7 * (1 - q)); }
      return uri(svg(372, 84, `<g transform='${me ? 'translate(4 4)' : 'translate(368 4) scale(-1 1)'}'>${d}</g>`, `fill='none' stroke='${INK}'`));
    };
    const S = [swing(false), swing(true)], drop = uri(svg(10, 30, B(5, 5, 1.5) + B(5, 11.5, 2) + B(5, 18.5, 2) + B(5, 25, 1.5), `fill='none' stroke='${INK}'`));
    let prev = null; const head = el('display:flex;justify-content:space-between;align-items:flex-end;padding:0 0 8px;', el('min-width:0;', o.list.filter(p => !p.me).map(p => script(p.show, 38)).join(' ')) + el('min-width:0;text-align:right;', o.list.filter(p => p.me).map(p => script(p.show, 38)).join(' ')));
    return head + G.map(g => {
      if (g.rule) { prev = null; return rule(g.rule, 26, 30); }
      if (g.day) { prev = null; return line(label(g, o), '10px 0 20px'); }
      const me = g.p.me;
      return g.list.map((m, i) => {
        const link = prev === null ? '' : prev === me ? el(`display:flex;justify-content:${me ? 'flex-end' : 'flex-start'};padding:3px 41px;`, el(pic(10, 30, drop), blank, 'span')) : el(`margin:3px 42px;aspect-ratio:372/84;font-size:0;background:${S[+me]} center/100% 100% no-repeat;`, blank);
        prev = me;
        return link + el(`display:flex;align-items:center;gap:9px;${me ? 'flex-direction:row-reverse;' : ''}`, box(m, m.photo ? `flex:none;box-sizing:border-box;width:172px;padding:7px;border:1px solid ${INK};border-radius:${o.round ? '50%' : '0'};` : `flex:none;box-sizing:border-box;min-width:92px;max-width:78%;padding:13px 24px;border:${EDGE(m)};border-radius:32px;${m.dash ? '' : `box-shadow:inset 0 0 0 3px #fff,inset 0 0 0 4px ${INK};`}background:${me ? dots(5, 1.25) + ',' : ''}#fff;${words(15, 'center')}line-height:1.45;${me ? 'font-weight:500;' : ''}`, o.round ? 'border-radius:50%;' : '') + (i || !o.crowd || me ? (m.stamp ? el(small, m.stamp, 'span') : '') : el('', el('font-size:12px;font-weight:500;line-height:1.5;', esc(g.p.show)) + (m.stamp ? el(small, m.stamp) : '')))) + after(m, me, 24);
      }).join('');
    }).join('');
  };

  // ── 휴대폰 문자함 화면 (시안 25)
  D.inbox = (G, o) => {
    const B = `1px solid ${INK}`, other = o.list.filter(p => !p.me);
    const last = o.time ? [...G].reverse().find(g => g.p)?.list.slice(-1)[0].time || '' : '';
    const bars = el(pic(20, 12, uri(svg(20, 12, `<path d='M2 12V9M7 12V6.500M12 12V4M17 12V1' stroke='${INK}' stroke-width='1.600'/>`))), blank, 'span'), cell = el(pic(24, 12, uri(svg(24, 12, `<rect x='.6' y='.6' width='19.800' height='10.800' rx='3'/><path d='M22.800 4v4M4 3.500v5M8 3.500v5M12 3.500v5'/>`, `fill='none' stroke='${INK}' stroke-width='1.100'`))), blank, 'span');
    return el('max-width:400px;margin:0 auto;', el(`border:${B};border-radius:26px;box-shadow:inset 0 0 0 4px #fff,inset 0 0 0 5px ${INK};padding:5px;`, el(`display:flex;align-items:center;gap:8px;padding:10px 17px 8px;border-bottom:${B};font:400 11px/1.3 ${MONO};letter-spacing:0;`, bars + el('flex:1;text-align:center;', last || 'Inbox', 'span') + cell)
        + el('text-align:center;padding:4px 0 0;', other.slice(0, 2).map(p => script(p.show, 36)).join(' '))
        + el('padding:6px 18px 18px;', flow(G, o, [8, 22], g => { const me = g.p.me;
          return el(`margin:0 0 16px;text-align:${me ? 'right' : 'left'};`, tag(g, o, 'padding-left:4px;') + g.list.map((m, i) => box(m, `width:${m.photo ? '148px' : 'fit-content'};max-width:84%;box-sizing:border-box;margin:${i ? 5 : 0}px 0 0 ${me ? 'auto' : '0'};${m.photo ? '' : `padding:7px 13px;border:${EDGE(m)};border-radius:${me ? '15px 15px 3px 15px' : '15px 15px 15px 3px'};background:${me ? dots(5, 1.25) + ',' : ''}#fff;${words(14)}line-height:1.45;`}`, 'border-radius:12px;') + after(m, me, 6)).join('') + (g.list[g.list.length - 1].stamp ? el(small + 'padding:5px 4px 0;', g.list[g.list.length - 1].stamp) : '')); }, '2px 0 14px'))
        + el(`display:flex;justify-content:space-between;padding:8px 20px 10px;border-top:${B};font-size:12.5px;`, '<span>답장</span><span>메뉴</span><span>닫기</span>')));
  };

  // ── 달: 가운데 달이 차고 기울며 시간이 흐른다 (시안 26)
  D.lunar = (G, o) => {
    const total = G.filter(g => g.p).reduce((n, g) => n + g.list.length, 0); let k = 0;
    const moon = t => { // t 0..1: 삭 → 보름 → 삭
      const r = 12.4, p = t <= .5 ? t * 2 : 2 - t * 2, w = t <= .5 ? 1 : 0, q = Math.abs(r * (1 - 2 * p));
      const lit = p > .97 ? `<circle cx='13' cy='13' r='${r}' fill='url(#p)'/>` : p < .03 ? '' : `<path fill='url(#p)' d='M13 .6A${r} ${r} 0 0 ${w} 13 25.4A${q.toFixed(2)} ${r} 0 0 ${p < .5 ? 1 - w : w} 13 .6z'/>`;
      return uri(svg(26, 26, `<defs><pattern id='p' width='3.600' height='3.600' patternUnits='userSpaceOnUse'><g fill='#8e9098' stroke='none'><circle cx='.9' cy='.9' r='.95'/><circle cx='2.700' cy='2.700' r='.95'/></g></pattern></defs><circle cx='13' cy='13' r='${r}' fill='#fff'/>${lit}<circle cx='13' cy='13' r='${r}'/>`, `fill='none' stroke='${INK}'`));
    };
    const side = me => o.list.filter(p => p.me === me).map(p => script(p.show, 38)).join(' ');
    return el('display:flex;gap:46px;padding:0 0 14px;', el('flex:1;min-width:0;text-align:right;', side(false)) + el('flex:1;min-width:0;', side(true)))
      + el(`background:linear-gradient(${INK},${INK}) 50% 0/1px 100% no-repeat;padding:4px 0 26px;`, G.map(g => {
        if (g.rule) return el('background:#fff;', rule(g.rule, 16, 22));
        if (g.day) return el('margin-top:-1px;background:#fff;', line(label(g, o), '11px 0 10px'));
        const me = g.p.me;
        return (o.crowd && !me ? el('display:flex;gap:46px;', el('flex:1;text-align:right;', tag(g, o, 'padding:8px 6px 0;')) + el('flex:1;font-size:0;', blank)) : '') + g.list.map(m => { const t = total > 1 ? k++ / (total - 1) : .5;
          const bub = el('flex:1;min-width:0;', box(m, `width:${m.photo ? '130px' : 'fit-content'};max-width:100%;box-sizing:border-box;margin-${me ? 'right' : 'left'}:auto;${m.photo ? '' : `padding:8px 15px;border:${EDGE(m)};border-radius:20px;${words(14.5)}line-height:1.45;background:${me ? dots(5, 1.25) + ',' : ''}#fff;`}`, 'border-radius:16px;') + after(m, !me, 6));
          const time = el('flex:1;min-width:0;' + small + (me ? 'text-align:right;' : ''), m.stamp || blank);
          return el('display:flex;align-items:center;gap:10px;padding:7px 0;', (me ? time : bub) + el(pic(26, 26, moon(t), 'background-color:#fff;border-radius:50%;'), blank, 'span') + (me ? bub : time)); }).join('');
      }).join(''));
  };

  // ── 꼬리표: 구멍에 끈을 꿴 종이 꼬리표 (시안 27)
  D.label = (G, o) => {
    const string = me => uri(svg(62, 46, `<g transform='${me ? 'translate(62 0) scale(-1 1)' : ''}'><path d='M40 30C30 34 14 40 7 31 0 21 10 9 20 13 29 17 27 28 39 28.500'/></g>`, `fill='none' stroke='${INK}'`));
    const S = [string(false), string(true)];
    return flow(G, o, [6, 34], g => { const me = g.p.me;
      return el('margin:0 0 26px;', el(`text-align:${me ? 'right' : 'left'};padding:0 34px 2px;`, script(g.p.show, 32)) + g.list.map((m, i) => el(`position:relative;width:${m.photo ? '230px' : 'fit-content'};max-width:88%;box-sizing:border-box;padding-${me ? 'right' : 'left'}:24px;margin:${i ? 9 : 0}px 0 0 ${me ? 'auto' : '0'};`,
        el(`display:flex;align-items:stretch;${me ? 'flex-direction:row-reverse;' : ''}border:${EDGE(m)};border-radius:${me ? '3px 24px 24px 3px' : '24px 3px 3px 24px'};background:${me && !m.photo ? dots(5, 1.25) + ',' : ''}#fff;min-height:44px;`,
          el('flex:none;display:flex;align-items:center;padding:0 6px 0 9px;' + (me ? 'padding:0 9px 0 6px;' : ''), el(`box-sizing:border-box;width:13px;height:13px;border:1px solid ${INK};border-radius:50%;background:#fff;box-shadow:0 0 0 2.5px #fff,0 0 0 3.5px ${INK};font-size:0;`, blank, 'span'), 'span')
          + el(`flex:1;min-width:0;align-self:center;padding:${m.photo ? '9px 10px' : '10px 14px 10px 10px'};${words(14.5)}line-height:1.45;${me ? 'font-weight:500;' : ''}${fade(m)}`, m.photo ? photo(m, '') : text(m.text))
          + (o.time && m.time ? el(`flex:none;display:flex;align-items:center;border-${me ? 'right' : 'left'}:1px dashed ${INK};background:#fff;${me ? 'border-radius:2px 0 0 2px;' : 'border-radius:0 2px 2px 0;'}`, el(small + `color:${INK};writing-mode:vertical-rl;padding:7px 6px;`, m.time, 'span'), 'span') : ''))
        + el(pic(62, 46, S[+me], `position:absolute;top:calc(50% - 29px);${me ? 'right' : 'left'}:0;`), blank, 'span'), 'div', at(m)) + after(m, me, 34)).join('')); });
  };

  // ── 거품: 말의 길이만 한 동그라미가 서로 닿으며 이어진다 (시안 28)
  D.bubble = (G, o) => {
    let n = 0;
    return el('display:flex;justify-content:space-between;padding:0 4px 22px;', el('min-width:0;', o.list.filter(p => !p.me).map(p => script(p.show, 38)).join(' ')) + el('min-width:0;text-align:right;', o.list.filter(p => p.me).map(p => script(p.show, 38)).join(' ')))
      + flow(G, o, [24, 34], (g, k) => { const me = g.p.me, x = [0, 34, 12, 48][n++ % 4], side = me ? 'right' : 'left', big = Math.max(...g.list.map(m => m.photo ? 184 : size(m)));
        const low = G[k + 1]?.p && G[k + 1].p.me === me ? 14 : -12; // 같은 쪽이 이어지면 이름이 가려지지 않게 띄운다
        return el(`margin:0 ${me ? `${x}px ${low}px 0` : `0 ${low}px ${x}px`};`, tag(g, o, `width:${big}px;text-align:center;`) + g.list.map((m, i) => { const d = m.photo ? 184 : size(m), in_ = Math.round((big - d) / 2);
          // 첫 동그라미 어깨에 닿은 작은 방울 둘
          const mini = (r0, gap) => { const a = .72, q = d / 2 + gap + r0; return el(`position:absolute;${side}:${(d / 2 + q * Math.cos(a) - r0).toFixed(1)}px;top:${(d / 2 - q * Math.sin(a) - r0).toFixed(1)}px;box-sizing:border-box;width:${r0 * 2}px;height:${r0 * 2}px;border:1px solid ${INK};border-radius:50%;font-size:0;`, blank, 'span'); };
          const c = m.photo ? el(`width:${d}px;box-sizing:border-box;padding:7px;border:1px solid ${INK};border-radius:${o.round ? '50%' : '0'};background:#fff;`, photo(m, o.round ? 'border-radius:50%;' : ''), 'div', at(m))
            : el(`box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:${d}px;min-height:${d}px;padding:${d < WIDE ? 16 : inOval(m, 16, 15, 1.42, 34, [WIDE])}px ${d < WIDE ? 16 : 34}px;border:${EDGE(m)};border-radius:50%;${words(15, 'center', true)}font-weight:500;line-height:1.42;background:${me ? dots(6, 1.5) + ',' : ''}#fff;${m.dash ? '' : `box-shadow:inset 0 0 0 3px #fff,inset 0 0 0 4px ${INK};`}${fade(m)}`, el('display:block;', text(m.text), 'span'), 'div', at(m));
          return el(`position:relative;width:fit-content;margin:${i && !g.list[i - 1].cap ? -1 : 0}px ${me ? in_ + 'px 0 auto' : `0 0 ${in_}px`};`, c + (i || m.photo ? '' : mini(6.5, -1) + mini(3, 13.5)) + (m.stamp ? el(small + `position:absolute;${side}:${d + 9}px;top:calc(50% - 6px);`, m.stamp, 'span') : '')) + (m.cap ? el(`padding:3px 0 ${g.list[i + 1] ? 12 : 22}px;`, el(`width:${big}px;${me ? 'margin-left:auto;' : ''}text-align:center;font-size:${px(11.5)};line-height:1.5;color:#9a9ca3;`, text(m.cap))) : ''); }).join('')); });
  };
  const WIDE = 266, line1 = m => Math.max(...m.text.split('\n').map(long)) * 15 * TYPE.size; // 짧은 말은 한 줄에 들어가게
  const size = m => Math.round(Math.min(WIDE, Math.max(84, line1(m) < 120 * TYPE.size ? line1(m) + 44 : 0, Math.sqrt([...m.text].length * 640) * TYPE.size + 34)));

  return {
    setFont: f => { font = f; for (const k in cache) delete cache[k]; },
    // size 글자 배율, align both|left|center, unit char|word
    // people: { 이름: { key, show, me, photo } }, items: parseLog 결과에 사진 src를 채운 것
    render(kind, items, opt) {
      const list = Object.values(opt.people).filter(p => items.some(i => i.who === p.key)).map(p => ({ ...p, gray: opt.gray }));
      const people = Object.fromEntries(list.map(p => [p.key, p]));
      TYPE = { size: opt.size || 1, align: opt.align || 'both', unit: opt.unit || 'char' };
      const o = { ...opt, people, list, crowd: list.filter(p => !p.me).length > 1 };
      return wrap(D[kind](groups(items.map((x, i) => ({ ...x, gray: opt.gray, i: opt.edit ? i : undefined })), o), o));
    }
  };
})();
