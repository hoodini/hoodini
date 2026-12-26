// yuv-edit motion-graphics templates. Every template is a pure function of time:
// draw(ctx, t, props, W, H) paints the frame at t seconds on a TRANSPARENT canvas.
// Colours and faces: Neon Studio (yuv-design-system v5, tokens/neon-studio.css). Do not invent new ones here.
(function () {
  const C = {
    bg: '#08080C', panel: '#14141B', panel2: '#1D1D26', line: 'rgba(255,255,255,.14)', dark: '#0E0E14',
    white: '#FFFFFF', soft: '#B9B9C9', violet: '#4645AA', violet2: '#7A6BFF', cyan: '#17BCCF', cyan2: '#5DE1EE',
  };
  const NEON = [C.cyan, C.violet2];
  const GLOW = [C.cyan, C.violet2, C.violet, C.cyan2, C.cyan];
  const F = {
    he: (s) => `700 ${s * 0.72}px Assistant`,                       // Hebrew headlines
    en: (s) => `500 ${s * 0.78}px "Inter Tight", Assistant`,        // English headlines and numbers
    heBig: (s) => `700 ${s}px Karantina`, enBig: (s) => `${s}px Anton`,   // short lockups over footage only (title)
    text: (s) => `500 ${s}px Assistant`, textB: (s) => `700 ${s}px Assistant`,
    mono: (s) => `600 ${s}px "JetBrains Mono"`,
  };
  const isHe = (s) => /[֐-׿]/.test(s || '');

  // ---- closed-form motion -------------------------------------------------
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  // damped spring 0 -> 1. w = angular freq, z = damping ratio (<1 overshoots).
  function spring(t, w = 22, z = 0.45) {
    if (t <= 0) return 0;
    if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
  }
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const easeInOut = (x) => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  // exit: everything leaves by changing shape (scale/clip), never a plain fade.
  function life(t, dur, inT = 0, outLen = 0.28) {
    const out = clamp((t - (dur - outLen)) / outLen);
    return { k: spring(t - inT), out: easeInOut(out) };
  }

  // ---- primitives ---------------------------------------------------------
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function neonPaint(ctx, x0, x1) { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, NEON[0]); g.addColorStop(1, NEON[1]); return g; }
  // a dark panel with a hairline; depth comes from the lighter surface, not from a shadow
  function card(ctx, x, y, w, h, r, { fill = 'rgba(20,20,27,.94)', border = C.line } = {}) {
    ctx.save(); rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
    if (border) { rr(ctx, x + .5, y + .5, w - 1, h - 1, r); ctx.strokeStyle = border; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.restore();
  }
  function glowRing(ctx, x, y, w, h, r, angle, power = 1) {
    ctx.save();
    const g = ctx.createConicGradient(angle, x + w / 2, y + h / 2);
    GLOW.forEach((c, i) => g.addColorStop(i / (GLOW.length - 1), c));
    ctx.globalAlpha = 0.8 * power; ctx.filter = 'blur(22px)';
    rr(ctx, x - 6, y - 6, w + 12, h + 12, r + 6); ctx.strokeStyle = g; ctx.lineWidth = 14; ctx.stroke();
    ctx.filter = 'none'; ctx.globalAlpha = 1;
    rr(ctx, x - 3, y - 3, w + 6, h + 6, r + 3); ctx.lineWidth = 3; ctx.strokeStyle = g; ctx.stroke();
    ctx.restore();
  }
  function setDir(ctx, s) { ctx.direction = isHe(s) ? 'rtl' : 'ltr'; }
  function measure(ctx, font, s) { ctx.font = font; setDir(ctx, s); return ctx.measureText(s).width; }

  // Words that slam in (two per beat by default) with a visible overshoot.
  // The marker word is the ONE word in the neon gradient.
  function slamLine(ctx, words, { x, y, size, align = 'right', color = C.white, t, step = 0.16, marker = -1, font = null }) {
    const he = isHe(words.join(' '));
    const fnt = font || (he ? F.he(size) : F.en(size));
    ctx.font = fnt; ctx.direction = he ? 'rtl' : 'ltr'; ctx.textBaseline = 'alphabetic';
    const gap = size * 0.22;
    const ws = words.map((w) => ctx.measureText(w).width);
    const total = ws.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
    // reading-direction layout: Hebrew runs right->left
    let cursor = align === 'right' ? x : align === 'center' ? x + (he ? total / 2 : -total / 2) : x;
    if (align === 'left' && he) cursor = x + total;
    if (align === 'right' && !he) cursor = x - total;
    words.forEach((w, i) => {
      const ww = ws[i];
      const wx = he ? cursor - ww : cursor; // left edge of this word
      cursor = he ? cursor - ww - gap : cursor + ww + gap;
      const k = spring(t - i * step, 24, 0.42);
      if (k <= 0) return;
      const s = 1.55 - 0.55 * k; // from 1.55x down to 1 with overshoot
      ctx.save();
      ctx.translate(wx + ww / 2, y - size * 0.32); ctx.scale(s, s); ctx.translate(-(wx + ww / 2), -(y - size * 0.32));
      ctx.fillStyle = i === marker ? neonPaint(ctx, wx, wx + ww) : color;
      ctx.textAlign = 'left'; ctx.direction = 'ltr';
      // draw each word as a unit (direction ltr on a single RTL word still renders correctly in Chromium
      // because the word itself is shaped by the bidi algorithm)
      ctx.direction = he ? 'rtl' : 'ltr'; ctx.textAlign = he ? 'right' : 'left';
      ctx.fillText(w, he ? wx + ww : wx, y);
      ctx.restore();
    });
    return total;
  }

  // In a Hebrew line, consecutive non-Hebrew words ("Claude Code") form one LTR unit, or the RTL word
  // layout would reverse them. Returns the merged words and the marker index mapped onto them.
  function bidiWords(words, marker = -1) {
    if (!isHe(words.join(' '))) return { words, marker };
    const out = [], map = [];
    words.forEach((w, i) => {
      const prev = out.length - 1;
      if (prev >= 0 && !isHe(w) && !isHe(out[prev])) out[prev] += ' ' + w; else out.push(w);
      map[i] = out.length - 1;
    });
    return { words: out, marker: marker >= 0 ? map[marker] : -1 };
  }

  // ---- templates ----------------------------------------------------------
  const T = {};

  // Big kinetic headline. props: {text, marker(word index), x, y (0..1), size, align, color:'dark'|'paper', kicker}
  T.title = (ctx, t, p, W, H) => {
    const u = Math.min(W, H) / 1080;
    const { k, out } = life(t, p.dur);
    const bw = bidiWords(String(p.text).split(/ +/), p.marker ?? -1);
    const words = bw.words; p = { ...p, marker: bw.marker };
    const size = (p.size || 150) * u;
    ctx.save();
    if (p.shadow !== false) { ctx.shadowColor = 'rgba(8,8,12,.6)'; ctx.shadowBlur = 34 * u; ctx.shadowOffsetY = 6 * u; }
    // exit = shape change: the line is pulled up out of a mask, never faded
    if (out > 0) { const cy = (p.y ?? .5) * H; ctx.beginPath(); ctx.rect(0, 0, W, cy + size * 0.3); ctx.clip(); ctx.translate(0, -out * size * 1.6); }
    if (p.kicker) {
      const kk = easeOut((t - 0.05) / 0.4);
      ctx.save(); ctx.beginPath(); ctx.rect(0, (p.y ?? .5) * H - size * 1.25, W, size * .35); ctx.clip();
      ctx.font = F.mono(28 * u); ctx.fillStyle = C.cyan2; ctx.textAlign = (p.align || 'right') === 'right' ? 'right' : 'left';
      ctx.direction = 'ltr';
      ctx.fillText(String(p.kicker).toUpperCase().split('').join(' '), (p.x ?? .92) * W, (p.y ?? .5) * H - size * 1.0 + (1 - kk) * 40 * u);
      ctx.restore();
    }
    // fit: wrap into lines (max 4 words, max width), then shrink if a single word is still too wide
    const he = isHe(p.text), maxW = (p.maxW || 0.84) * W;
    let sz = size;
    const fnt = (z) => he ? F.heBig(z) : F.enBig(z);   // over footage
    const layout = (z) => {
      ctx.font = fnt(z); const gap = z * 0.22, lines = [[]]; let w = 0;
      words.forEach((wd, i) => {
        const ww = ctx.measureText(wd).width;
        const cur = lines[lines.length - 1];
        if (cur.length && (cur.length >= 4 || w + gap + ww > maxW)) { lines.push([]); w = 0; }
        lines[lines.length - 1].push(i); w += (lines[lines.length - 1].length > 1 ? gap : 0) + ww;
      });
      return lines;
    };
    let lines = layout(sz);
    const widest = () => { ctx.font = fnt(sz); return Math.max(...words.map((wd) => ctx.measureText(wd).width)); };
    while ((widest() > maxW || lines.length > 3) && sz > size * 0.5) { sz *= 0.92; lines = layout(sz); }
    const lh = sz * 1.02, y0 = (p.y ?? .5) * H - (lines.length - 1) * lh / 2;
    lines.forEach((idx, li) => {
      const m = idx.indexOf(p.marker ?? -1);
      slamLine(ctx, idx.map((i) => words[i]), { x: (p.x ?? .92) * W, y: y0 + li * lh, size: sz, align: p.align || 'right',
        t: t - li * 0.12, marker: m, font: fnt(sz), color: p.color === 'paper' ? C.dark : C.white });
    });
    ctx.restore();
  };

  // Code chip: a command as Yuval types it. Dark glass card, JetBrains Mono, cyan prompt.
  // props: {text, x, y (0..1 centre), prompt:'$'|'>'|''}
  T.code = (ctx, t, p, W, H) => {
    const u = Math.min(W, H) / 1080;
    const { out } = life(t, p.dur);
    const k = spring(t, 22, 0.5) * (1 - out);
    if (k <= 0.01) return;
    const f = F.mono(52 * u), pr = p.prompt ?? '$';
    const tw = measure(ctx, f, (pr ? pr + ' ' : '') + p.text);
    const w = tw + 96 * u, h = 116 * u, x = (p.x ?? .5) * W - w / 2, y = (p.y ?? .2) * H - h / 2;
    // typing: characters appear at 28/s after the card lands
    const n = Math.max(0, Math.min(p.text.length, Math.floor((t - 0.18) * 28)));
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(k, k); ctx.translate(-(x + w / 2), -(y + h / 2));
    card(ctx, x, y, w, h, 40 * u, {});
    ctx.font = f; ctx.textBaseline = 'middle'; ctx.direction = 'ltr'; ctx.textAlign = 'left';
    let cx = x + 48 * u;
    if (pr) { ctx.fillStyle = C.cyan2; ctx.fillText(pr, cx, y + h / 2 + 2 * u); cx += measure(ctx, f, pr + ' '); }
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(p.text.slice(0, n), cx, y + h / 2 + 2 * u);
    if (n < p.text.length || Math.floor(t * 2) % 2 === 0) { // caret
      const cw = measure(ctx, f, p.text.slice(0, n)); ctx.fillStyle = C.cyan2; ctx.fillRect(cx + cw + 4 * u, y + h / 2 - 26 * u, 4 * u, 52 * u);
    }
    ctx.restore();
  };

  // Lower third: dark glass card, name, role line, a cyan bar.
  T.lower_third = (ctx, t, p, W, H) => {
    const u = Math.min(W, H) / 1080;
    const { out } = life(t, p.dur);
    const he = isHe(p.name);
    const k = spring(t, 18, 0.55);
    const nameF = he ? F.he(64 * u) : F.en(52 * u), roleF = F.textB(28 * u);
    const nw = measure(ctx, nameF, p.name), rw = measure(ctx, roleF, p.role || '');
    const w = Math.max(nw, rw) + 80 * u, h = (p.role ? 150 : 104) * u;
    const margin = 72 * u;
    const x = he ? W - margin - w : margin, y = H - margin - h - (p.lift ?? (H > W ? 0.16 : 0)) * H;
    const sw = w * (1 - out) * k;
    ctx.save();
    ctx.beginPath(); ctx.rect(he ? x + w - sw - 40 * u : x - 40 * u, y - 60 * u, sw + 80 * u, h + 140 * u); ctx.clip();
    card(ctx, x, y, w, h, 40 * u, {});
    ctx.fillStyle = C.cyan; rr(ctx, he ? x + w - 14 * u : x + 6 * u, y + 26 * u, 8 * u, h - 52 * u, 4 * u); ctx.fill();
    ctx.textAlign = he ? 'right' : 'left'; ctx.direction = he ? 'rtl' : 'ltr';
    const tx = he ? x + w - 40 * u : x + 40 * u;
    ctx.font = nameF; ctx.fillStyle = C.white; ctx.fillText(p.name, tx, y + 76 * u);
    if (p.role) { ctx.font = roleF; ctx.fillStyle = C.soft; ctx.fillText(p.role, tx, y + 120 * u); }
    ctx.restore();
  };

  // Callout chip with a dotted connector to a point. props: {text, to:[x,y], at:[x,y]} (0..1)
  T.callout = (ctx, t, p, W, H) => {
    const u = Math.min(W, H) / 1080;
    const { out } = life(t, p.dur);
    const [tx, ty] = [p.to[0] * W, p.to[1] * H], [cx, cy] = [p.at[0] * W, p.at[1] * H];
    const lk = easeOut(t / 0.35) * (1 - out);
    // connector: black under-stroke, cyan dots on top
    const ex = cx + (tx - cx) * lk, ey = cy + (ty - cy) * lk;
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(8,8,12,.8)'; ctx.lineWidth = 10 * u; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.setLineDash([2 * u, 12 * u]); ctx.strokeStyle = C.cyan2; ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.setLineDash([]);
    const dk = spring(t - 0.3, 26, 0.45) * (1 - out);
    ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(tx, ty, 16 * u * dk, 0, 7); ctx.fill();
    ctx.fillStyle = C.cyan; ctx.beginPath(); ctx.arc(tx, ty, 9 * u * dk, 0, 7); ctx.fill();
    ctx.restore();
    const he = isHe(p.text), f = F.textB(34 * u);
    const w = measure(ctx, f, p.text) + 56 * u, h = 72 * u;
    const k = spring(t - 0.1, 22, 0.45) * (1 - out);
    if (k <= 0) return;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
    card(ctx, -w / 2, -h / 2, w, h, h / 2, {});
    ctx.fillStyle = C.white; ctx.font = f; ctx.textAlign = 'center'; ctx.direction = he ? 'rtl' : 'ltr'; ctx.textBaseline = 'middle';
    ctx.fillText(p.text, 0, 2 * u); ctx.restore();
  };

  // Stat: big count-up number (white on dark, or dark on paper) + label. props: {value, prefix, suffix, decimals, label, x, y, color}
  T.stat = (ctx, t, p, W, H) => {
    const u = Math.min(W, H) / 1080;
    const { out } = life(t, p.dur);
    const v = (p.value || 0) * easeOut(t / (p.count || 0.9));
    const num = (p.prefix || '') + v.toFixed(p.decimals || 0) + (p.suffix || '');
    const k = spring(t, 20, 0.45) * (1 - out);
    const x = (p.x ?? .5) * W, y = (p.y ?? .5) * H;
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(0.6 + 0.4 * k, k);
    ctx.textAlign = 'center'; ctx.direction = 'ltr';
    ctx.font = F.en((p.size || 220) * u); ctx.fillStyle = p.color === 'paper' ? C.dark : C.white;
    ctx.fillText(num, 0, 0);
    if (p.label) {
      const he = isHe(p.label); ctx.direction = he ? 'rtl' : 'ltr';
      ctx.font = he ? F.he(64 * u) : F.mono(34 * u); ctx.fillStyle = p.color === 'paper' ? C.violet : C.soft;
      ctx.fillText(p.label, 0, 80 * u);
    }
    ctx.restore();
  };

  // Chapter card: a full-frame studio spread with a giant folio numeral and the chapter name.
  // Enters by an iris/shape change, leaves the same way. props: {n, title, kicker}
  T.chapter = (ctx, t, p, W, H) => {
    const u = Math.min(W, H) / 1080;
    const inK = spring(t, 9, 1), outK = easeInOut((t - (p.dur - 0.35)) / 0.35);
    const R = Math.hypot(W, H) * (inK * (1 - outK));
    ctx.save(); ctx.beginPath(); ctx.arc(W * 0.85, H * 0.5, Math.max(0, R), 0, 7); ctx.clip();
    stage(ctx, W, H, t, 'right');
    ctx.textAlign = 'left'; ctx.direction = 'ltr'; ctx.font = F.en(560 * u);
    ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillText(String(p.n).padStart(2, '0'), 60 * u, H * 0.5 + 200 * u);
    slamLine(ctx, String(p.title).split(/\s+/), { x: W - 110 * u, y: H * 0.56, size: 170 * u, align: 'right', t: t - 0.15, marker: p.marker ?? -1 });
    if (p.kicker) { ctx.font = F.mono(30 * u); ctx.fillStyle = C.cyan2; ctx.textAlign = 'right'; ctx.direction = 'ltr'; ctx.fillText(String(p.kicker).toUpperCase(), W - 110 * u, H * 0.56 - 190 * u); }
    ctx.restore();
  };

  // White CTA pill with the rotating glow ring (the ONLY place the glow lives). props: {text, sub, x, y}
  T.cta = (ctx, t, p, W, H) => {
    const u = Math.min(W, H) / 1080;
    const { out } = life(t, p.dur);
    const he = isHe(p.text), sc = p.scale || 1.3, f = F.textB(44 * u * sc);
    const tw = measure(ctx, f, p.text + (he ? '  ←' : '  →'));
    const w = tw + 110 * u * sc, h = 112 * u * sc;
    const x = (p.x ?? .5) * W - w / 2, y = (p.y ?? .78) * H - h / 2;
    const k = spring(t, 20, 0.5) * (1 - out);
    if (k <= 0) return;
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(k, k); ctx.translate(-(x + w / 2), -(y + h / 2));
    glowRing(ctx, x, y, w, h, h / 2, (t / 6) * Math.PI * 2, 0.7 + 0.3 * Math.sin(t * 6));
    rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = C.white; ctx.fill();
    ctx.fillStyle = C.dark; ctx.font = f; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = he ? 'rtl' : 'ltr';
    ctx.fillText(p.text + (he ? '  ←' : '  →'), x + w / 2, y + h / 2 + 2 * u);
    if (p.sub) { ctx.font = F.textB(34 * u * sc); ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = 'rgba(8,8,12,.7)'; ctx.shadowBlur = 24 * u; ctx.fillText(p.sub, x + w / 2, y + h + 50 * u * sc); }
    ctx.restore();
  };

  // Spec compare bars. props: {title, rows:[{label, a, b}], aName, bName, max, unit}
  T.compare = (ctx, t, p, W, H) => {
    const u = Math.min(W, H) / 1080;
    const { out } = life(t, p.dur);
    const k = spring(t, 14, 0.8) * (1 - out);
    const w = Math.min(W * 0.78, 1400 * u), rows = p.rows || [], rh = 120 * u, h = 190 * u + rows.length * rh;
    const x = (W - w) / 2, y = (H - h) / 2;
    ctx.save(); const sc = 0.9 + 0.1 * k; ctx.translate(W / 2, H / 2); ctx.scale(sc, sc * k); ctx.translate(-W / 2, -H / 2);
    if (k <= 0.01) { ctx.restore(); return; }
    card(ctx, x, y, w, h, 44 * u, {});
    const he = isHe(p.title || rows.map((r) => r.label).join(''));
    ctx.direction = he ? 'rtl' : 'ltr'; ctx.textAlign = he ? 'right' : 'left';
    const sx = he ? x + w - 60 * u : x + 60 * u;
    ctx.font = he ? F.he(84 * u) : F.en(64 * u); ctx.fillStyle = C.white; ctx.fillText(p.title || '', sx, y + 110 * u);
    const max = p.max || Math.max(...rows.flatMap((r) => [r.a, r.b]));
    const barW = w - 520 * u;
    rows.forEach((r, i) => {
      const ry = y + 190 * u + i * rh, bk = easeOut((t - 0.2 - i * 0.12) / 0.6);
      ctx.font = F.textB(32 * u); ctx.fillStyle = C.soft; ctx.direction = he ? 'rtl' : 'ltr'; ctx.textAlign = he ? 'right' : 'left';
      ctx.fillText(r.label, sx, ry + 40 * u);
      [[r.a, C.cyan], [r.b, C.violet2]].forEach(([v, col], j) => {
        const bw = barW * (v / max) * bk, by = ry + 6 * u + j * 44 * u;
        const bx = he ? x + w - 300 * u - bw : x + 300 * u;
        rr(ctx, bx, by, Math.max(bw, 1), 34 * u, 17 * u); ctx.fillStyle = col; ctx.fill();
        ctx.font = F.mono(26 * u); ctx.fillStyle = C.white; ctx.direction = 'ltr'; ctx.textAlign = he ? 'right' : 'left';
        ctx.fillText(`${(v * bk).toFixed(r.decimals || 0)}${p.unit || ''}`, he ? bx - 14 * u : bx + bw + 14 * u, by + 27 * u);
      });
    });
    ctx.restore();
  };

  // End card / signature: name, wordmark bottom-right, optional next-video slot.
  // props: {sig:'יובל אבידני', line, url}
  T.endcard = (ctx, t, p, W, H) => {
    const u = Math.min(W, H) / 1080;
    stage(ctx, W, H, t, 'right');
    const k = spring(t - 0.1, 14, 0.7);
    ctx.save(); ctx.globalAlpha = clamp(k * 1.4);
    if (p.line) slamLine(ctx, String(p.line).split(/\s+/), { x: W - 140 * u, y: H * 0.42, size: 150 * u, align: 'right', t: t - 0.1, marker: p.marker ?? -1 });
    // the name wipes on in the reading direction over 1.5s
    const sk = easeInOut((t - 0.5) / 1.5);
    ctx.save(); ctx.translate(W - 160 * u, H * 0.62); 
    ctx.font = F.he(110 * u); ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.fillStyle = C.white;
    const sw = measure(ctx, F.he(110 * u), p.sig || 'יובל אבידני');
    ctx.beginPath(); ctx.rect(-sw * sk, -140 * u, sw * sk + 10, 200 * u); ctx.clip();
    ctx.fillText(p.sig || 'יובל אבידני', 0, 0);
    ctx.restore();
    // underline draws in .65s after the name
    const uk = easeOut((t - 2.0) / 0.65);
    ctx.strokeStyle = neonPaint(ctx, W - 680 * u, W - 160 * u); ctx.lineWidth = 6 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(W - 160 * u, H * 0.66); ctx.lineTo(W - 160 * u - 520 * u * uk, H * 0.66); ctx.stroke();
    // wordmark set in type (the PNG is composited by compose.py when available)
    ctx.direction = 'ltr'; ctx.textAlign = 'right'; ctx.font = F.en(54 * u); ctx.fillStyle = C.white;
    ctx.fillText('YUV.AI', W - 80 * u, H - 92 * u);
    ctx.font = F.mono(20 * u); ctx.fillStyle = C.cyan2; ctx.fillText("LET'S FLY HIGH", W - 80 * u, H - 60 * u);
    if (p.url) { ctx.font = F.mono(30 * u); ctx.fillStyle = C.soft; ctx.textAlign = 'left'; ctx.fillText(p.url, 80 * u, H - 72 * u); }
    ctx.restore();
  };

  // Caption still (karaoke): one chunk, the active word in cyan. Rendered as a still per active word;
  // compose.py springs it in. props: {words:[...], active, size}
  T.caption = (ctx, t, p, W, H) => {
    const u = p.unit || Math.min(W, H) / 1080; // stills are a strip: scale from the FRAME, not the strip
    const words = p.words, he = isHe(words.join(' '));
    const size = (p.size || 96) * u, font = he ? F.he(size) : F.en(size * 0.8);
    ctx.font = font; ctx.direction = he ? 'rtl' : 'ltr'; ctx.textBaseline = 'alphabetic';
    const gap = size * 0.24, ws = words.map((w) => ctx.measureText(w).width);
    const total = ws.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
    let cursor = he ? W / 2 + total / 2 : W / 2 - total / 2; const y = H / 2 + size * 0.34;
    words.forEach((w, i) => {
      const ww = ws[i], wx = he ? cursor - ww : cursor;
      cursor = he ? cursor - ww - gap : cursor + ww + gap;
      ctx.textAlign = he ? 'right' : 'left';
      // white with a black stroke so it reads on any footage; the active word is cyan
      ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.12; ctx.strokeStyle = 'rgba(8,8,12,.85)';
      ctx.strokeText(w, he ? wx + ww : wx, y); ctx.fillStyle = i === p.active ? C.cyan2 : C.white; ctx.fillText(w, he ? wx + ww : wx, y);
    });
  };

  // ---- stages -------------------------------------------------------------
  // the black studio: cyan light on one side, violet on the other, violet-blue rising from below
  function stage(ctx, W, H, t, side = 'right') {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    const sx = side === 'right' ? 0.8 : 0.2, k = 1 + 0.06 * Math.sin(t * 0.5), M = Math.max(W, H);
    [[W * sx, H * 0.15, '23,188,207', 0.16 * k, 0.42], [W * (1 - sx), H * 0.36, '122,107,255', 0.2, 0.42], [W * 0.5, H * 1.12, '42,34,150', 0.75, 0.6]]
      .forEach(([x, y, c, a, r]) => { const g = ctx.createRadialGradient(x, y, 0, x, y, M * r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); });
  }
  T.stage = T.night = (ctx, t, p, W, H) => stage(ctx, W, H, t, p.side || 'right');

  window.YUVGFX = { T, C, F, spring, easeOut, easeInOut, stage, rr, card, glowRing, slamLine };
})();
