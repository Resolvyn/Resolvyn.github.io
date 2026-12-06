/* Resolvyn Labs — shared motion + UI (no framework) */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  root.classList.add('js');

  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  /* ---------- Frame loop + smooth scroll ---------- */
  var lenis = null;
  if (!RM && window.Lenis) {
    lenis = new window.Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
  }
  var tickers = [];
  var RV = window.RV = { RM: RM, FINE: FINE, lenis: lenis, clamp: clamp, lerp: lerp, onFrame: function (f) { tickers.push(f); }, dirty: true, vel: 0 };
  var vh = window.innerHeight;
  window.addEventListener('resize', function () { vh = window.innerHeight; RV.dirty = true; }, { passive: true });
  RV.vh = function () { return vh; };
  var lastY = -1, prevT = 0;
  function frame(t) {
    if (lenis) lenis.raf(t);
    var y = window.scrollY;
    var dt = prevT ? Math.max(1, t - prevT) : 16; prevT = t;
    RV.vel = lerp(RV.vel, lastY < 0 ? 0 : (y - lastY) / dt * 16, .2);
    var moved = y !== lastY || RV.dirty;
    lastY = y; RV.dirty = false;
    for (var i = 0; i < tickers.length; i++) tickers[i](y, t, moved);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- Pixel veil page transitions ---------- */
  var veil = doc.querySelector('.veil');
  function veilRun(cover, done) {
    if (!veil || RM) { done && done(); return; }
    var cv = veil.querySelector('canvas'), ctx = cv.getContext('2d');
    var W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cs = Math.max(28, Math.round(W / 26)), cols = Math.ceil(W / cs), rows = Math.ceil(H / cs);
    var order = [];
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) order.push({ x: x, y: y, k: (x / cols) * .55 + (y / rows) * .25 + Math.random() * .3 });
    veil.classList.add('live'); veil.style.opacity = 1;
    var start = performance.now(), dur = 520;
    (function step(now) {
      var p = clamp((now - start) / dur, 0, 1);
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < order.length; i++) {
        var o = order[i], on = cover ? o.k < p * 1.1 : o.k >= p * 1.1;
        if (!on) continue;
        var edge = Math.abs(o.k - p * 1.1) < .06;
        ctx.fillStyle = edge ? '#C9F27A' : '#0D0E0D';
        ctx.fillRect(o.x * cs, o.y * cs, cs + .5, cs + .5);
      }
      if (p < 1) requestAnimationFrame(step);
      else {
        if (!cover) { veil.style.opacity = 0; veil.classList.remove('live'); root.classList.remove('veil-on'); }
        done && done();
      }
    })(start);
  }
  if (root.classList.contains('veil-on')) {
    try { sessionStorage.removeItem('rv-veil'); } catch (e) {}
    requestAnimationFrame(function () { veilRun(false); });
  }
  window.addEventListener('pageshow', function (e) { if (e.persisted && veil) { veil.style.opacity = 0; veil.classList.remove('live'); root.classList.remove('veil-on'); } });
  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (a.target && a.target !== '_self') return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(mailto|tel|javascript):/i.test(href)) return;
    var url; try { url = new URL(a.href, location.href); } catch (er) { return; }
    if (url.origin !== location.origin || !/\.html$|\/$/.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.hash) return;
    if (RM || !veil) return;
    e.preventDefault();
    try { sessionStorage.setItem('rv-veil', '1'); } catch (er) {}
    if (RV.closeMenu) RV.closeMenu();
    veilRun(true, function () { location.href = url.href; });
  });

  /* ---------- Logo assemble ---------- */
  function assemble(logo) {
    var px = logo.querySelectorAll('.px');
    for (var i = 0; i < px.length; i++) {
      px[i].style.setProperty('--d', Math.round(i * 9 + Math.random() * 140) + 'ms');
      px[i].style.setProperty('--tx', Math.round((Math.random() - .5) * 60) + 'px');
      px[i].style.setProperty('--ty', Math.round((Math.random() - .5) * 60) + 'px');
    }
    logo.classList.remove('is-assembling'); void logo.offsetWidth; logo.classList.add('is-assembling');
  }
  if (!RM) {
    doc.querySelectorAll('.nav .logo').forEach(function (l) {
      setTimeout(function () { assemble(l); }, root.classList.contains('veil-on') ? 350 : 0);
      var busy = false;
      l.addEventListener('mouseenter', function () { if (busy) return; busy = true; assemble(l); setTimeout(function () { busy = false; }, 1400); });
    });
  }

  /* ---------- Nav: scrolled state, theme under nav, hide on scroll down ---------- */
  var nav = doc.querySelector('.nav');
  var meter = doc.querySelector('.meter');
  var themed = [].slice.call(doc.querySelectorAll('[data-theme]'));
  var prevY = 0, hideAcc = 0;
  RV.onFrame(function (y, t, moved) {
    if (!moved) return;
    if (meter) { var max = doc.documentElement.scrollHeight - vh; meter.style.setProperty('--sp', max > 0 ? (y / max).toFixed(4) : 0); }
    if (!nav) return;
    nav.classList.toggle('is-scrolled', y > 10);
    var theme = 'light';
    for (var i = 0; i < themed.length; i++) {
      var r = themed[i].getBoundingClientRect();
      if (r.top <= 34 && r.bottom > 34) theme = themed[i].getAttribute('data-theme');
    }
    if (nav.getAttribute('data-theme') !== theme) nav.setAttribute('data-theme', theme);
    var dy = y - prevY; prevY = y;
    if (root.classList.contains('menu-open')) return;
    hideAcc = dy > 0 ? Math.min(hideAcc + dy, 200) : Math.max(hideAcc + dy * 2, 0);
    nav.classList.toggle('is-hidden', y > 600 && hideAcc > 120);
  });

  /* ---------- Mobile menu ---------- */
  var menuBtn = doc.querySelector('.menu-btn');
  function setMenu(open) {
    root.classList.toggle('menu-open', open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    var m = doc.getElementById('menu');
    if (m) { m.setAttribute('aria-hidden', open ? 'false' : 'true'); m.inert = !open; }
    if (lenis) { open ? lenis.stop() : lenis.start(); }
    if (nav) nav.classList.remove('is-hidden');
  }
  RV.closeMenu = function () { if (root.classList.contains('menu-open')) setMenu(false); };
  var menuEl = doc.getElementById('menu'); if (menuEl) menuEl.inert = true;
  if (menuBtn) menuBtn.addEventListener('click', function () { setMenu(!root.classList.contains('menu-open')); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); menuBtn && menuBtn.focus(); } });

  /* ---------- In-page anchors through smooth scroll ---------- */
  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a) return;
    var href = a.getAttribute('href'), i = href.indexOf('#');
    var path = href.slice(0, i), id = href.slice(i);
    if (id.length < 2) return;
    if (path && path.replace(/^\.\//, '') !== location.pathname.split('/').pop() && !(path === 'index.html' && /\/$|index\.html$/.test(location.pathname))) return;
    var el = doc.querySelector(id);
    if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    RV.closeMenu();
    if (lenis) lenis.scrollTo(el, { offset: -76, duration: 1.4 });
    else el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
    history.replaceState(null, '', id);
  }, true);

  /* ---------- Split helpers ---------- */
  function splitWords(el) {
    if (el.dataset.split) return;
    el.dataset.split = '1';
    var walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var parts = n.nodeValue.split(/(\s+)/);
      var frag = doc.createDocumentFragment();
      parts.forEach(function (p) {
        if (!p) return;
        if (/^\s+$/.test(p)) { frag.appendChild(doc.createTextNode(p)); return; }
        var s = doc.createElement('span'); s.className = 'w'; s.textContent = p; frag.appendChild(s);
      });
      n.parentNode.replaceChild(frag, n);
    });
  }

  /* ---------- Scramble text (decode effect) ---------- */
  var GLYPHS = '▖▗▘▙▚▛▜▝▞▟░▒▓█01/\\<>{}#*+=';
  function scramble(el, opts) {
    opts = opts || {};
    var finalText = el.getAttribute('data-text');
    if (finalText == null) { finalText = el.textContent; el.setAttribute('data-text', finalText); }
    if (RM) { el.textContent = finalText; return; }
    var sr = el.querySelector(':scope > .sr'), out = el.querySelector(':scope > .scr-out');
    if (!out) { el.innerHTML = '<span class="sr"></span><span class="scr-out" aria-hidden="true"></span>'; sr = el.firstChild; out = el.lastChild; }
    sr.textContent = finalText;
    var dur = opts.duration || Math.min(1100, 380 + finalText.length * 14);
    var start = performance.now();
    var token = (el._scr || 0) + 1; el._scr = token;
    var chars = finalText.split('');
    var reveal = chars.map(function (c, i) { return (i / chars.length) * .7 + Math.random() * .3; });
    var keep = opts.keep;
    (function step(now) {
      if (el._scr !== token) return;
      var p = clamp((now - start) / dur, 0, 1), s = '';
      for (var i = 0; i < chars.length; i++) {
        var c = chars[i];
        if (c === ' ' || c === '\n') { s += c; continue; }
        s += p >= reveal[i] ? c : (p > reveal[i] - .35 || keep ? GLYPHS[(Math.random() * GLYPHS.length) | 0] : ' ');
      }
      out.textContent = s;
      if (p < 1) requestAnimationFrame(step); else out.textContent = finalText;
    })(start);
  }
  RV.scramble = scramble;

  /* ---------- Buttons: label scramble on hover + magnetic pull ---------- */
  doc.querySelectorAll('.btn').forEach(function (b) {
    var lbl = b.querySelector('.lbl');
    if (lbl && FINE && !RM) b.addEventListener('mouseenter', function () { scramble(lbl, { duration: 420, keep: true }); });
    if (FINE && !RM && !b.closest('.nav')) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.translate = ((e.clientX - r.left - r.width / 2) * .18).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * .3).toFixed(1) + 'px';
      });
      b.addEventListener('pointerleave', function () { b.style.translate = '0 0'; });
    }
  });

  /* ---------- "resolve": dot-matrix letters resolving into clean type ---------- */
  doc.querySelectorAll('[data-resolve]').forEach(function (el) {
    if (RM) return;
    var hovering = false, introT = null;
    // Lock the word's box to its clean width so switching fonts never moves
    // the edge under the cursor (which would flicker hover on and off).
    function lockWidth() {
      // Measure a hidden copy in both fonts, then size the pixel letters so
      // they take exactly the same width as the clean word.
      var probe = doc.createElement('span');
      probe.className = 'resolve';
      probe.textContent = el.getAttribute('data-text') || el.textContent;
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;width:auto;left:-9999px';
      el.parentNode.appendChild(probe);
      var w = probe.getBoundingClientRect().width;
      probe.classList.add('px'); probe.style.setProperty('--pxs', 1);
      var pw = probe.getBoundingClientRect().width;
      probe.remove();
      el.style.setProperty('--pxs', pw > 0 ? Math.min(1, w / pw).toFixed(4) : 1);
      el.style.width = Math.ceil(w) + 'px';
    }
    el.style.whiteSpace = 'nowrap';
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(lockWidth); else lockWidth();
    window.addEventListener('resize', function () { clearTimeout(el._rw); el._rw = setTimeout(lockWidth, 150); });
    function pixelate(d) { el.classList.add('px'); scramble(el, { duration: d, keep: true }); }
    function clean() { el.classList.remove('px'); scramble(el, { duration: 380, keep: true }); }
    // Intro: once on load, pixels resolve into clean letters.
    introT = setTimeout(function () {
      pixelate(1100);
      introT = setTimeout(function () { introT = null; if (!hovering) clean(); }, 1250);
    }, root.classList.contains('veil-on') ? 900 : 500);
    // Hover: stays pixelated while the cursor is on the word, clean when it leaves.
    if (FINE) {
      el.addEventListener('pointerenter', function () {
        hovering = true;
        if (introT) { clearTimeout(introT); introT = null; }
        pixelate(520);
      });
      el.addEventListener('pointerleave', function () { hovering = false; clean(); });
    }
  });

  /* ---------- Count up + pixel meters ---------- */
  function countUp(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    if (RM || isNaN(target)) { el.textContent = el.getAttribute('data-count'); return; }
    var start = performance.now(), dur = 1400;
    (function step(now) {
      var p = clamp((now - start) / dur, 0, 1);
      var e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      el.textContent = p < 1 && Math.random() < .35 ? Math.floor(Math.random() * Math.max(10, target * 2)) : Math.round(target * e);
      if (p < 1) requestAnimationFrame(step); else el.textContent = target;
    })(start);
  }
  function fillMeter(m) {
    var cells = [].slice.call(m.children), n = Math.round(cells.length * parseFloat(m.getAttribute('data-fill-to') || '.5'));
    cells.forEach(function (c, i) { setTimeout(function () { if (i < n) c.classList.add(i === n - 1 ? 'hot' : 'on'); }, RM ? 0 : 300 + i * 45); });
  }
  doc.querySelectorAll('.meter-px').forEach(function (m) { if (!m.children.length) for (var i = 0; i < 24; i++) m.appendChild(doc.createElement('i')); });

  /* ---------- Reveal on view ---------- */
  doc.querySelectorAll('[data-lines]').forEach(function (el) {
    el.querySelectorAll('.line-mask>span').forEach(function (s, i) { s.style.setProperty('--i', i); });
  });
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target;
      el.classList.add('in');
      if (el.hasAttribute('data-scramble')) scramble(el);
      if (el.hasAttribute('data-count')) countUp(el);
      if (el.classList.contains('meter-px')) fillMeter(el);
      el.dispatchEvent(new CustomEvent('reveal'));
      io.unobserve(el);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .12 }) : null;
  var ioPx = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); ioPx.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0 }) : null;
  doc.querySelectorAll('[data-reveal],[data-lines],[data-scramble],[data-count],.checks,.meter-px').forEach(function (el) {
    if (el.getAttribute('data-reveal') === 'px' && ioPx) { ioPx.observe(el); return; }
    if (io) io.observe(el); else { el.classList.add('in'); if (el.classList.contains('meter-px')) fillMeter(el); }
  });
  RV.observe = function (el) { if (io) io.observe(el); else el.classList.add('in'); };

  /* ---------- Word fill on scroll ---------- */
  var fills = [].slice.call(doc.querySelectorAll('[data-fill]'));
  fills.forEach(function (el) { splitWords(el); el._w = [].slice.call(el.querySelectorAll('.w')); el._lit = -1; });
  if (fills.length && !RM) RV.onFrame(function (y, t, moved) {
    if (!moved) return;
    fills.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      var p = clamp((vh * .92 - r.top) / (r.height + vh * .2), 0, 1);
      var n = Math.round(p * el._w.length);
      if (n === el._lit) return;
      el._lit = n;
      for (var i = 0; i < el._w.length; i++) el._w[i].classList.toggle('lit', i < n);
    });
  });

  /* ---------- Parallax ---------- */
  var par = [].slice.call(doc.querySelectorAll('[data-speed]'));
  if (par.length && !RM) RV.onFrame(function (y, t, moved) {
    if (!moved) return;
    par.forEach(function (el) {
      var r = el.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      var c = (r.top + r.height / 2 - vh / 2);
      el.style.transform = 'translate3d(0,' + (c * -parseFloat(el.getAttribute('data-speed'))).toFixed(1) + 'px,0)';
    });
  });

  /* ---------- Tapes: ticker speed follows scroll velocity ---------- */
  var tapes = [].slice.call(doc.querySelectorAll('[data-tape]'));
  tapes.forEach(function (tp) {
    var track = tp.querySelector('.tape-track');
    track.innerHTML += track.innerHTML + track.innerHTML;
    tp._x = 0; tp._dir = parseFloat(tp.getAttribute('data-tape')) || 1; tp._w = 0;
  });
  if (tapes.length) RV.onFrame(function () {
    var v = RV.vel;
    tapes.forEach(function (tp) {
      var r = tp.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var track = tp.firstElementChild;
      if (!tp._w) tp._w = track.scrollWidth / 3;
      var speed = RM ? 0 : (1.1 + Math.min(Math.abs(v) * .35, 14)) * tp._dir * (v < -0.5 ? -1 : 1);
      tp._x -= speed;
      if (tp._x <= -tp._w) tp._x += tp._w;
      if (tp._x > 0) tp._x -= tp._w;
      track.style.transform = 'translate3d(' + tp._x.toFixed(1) + 'px,0,0)';
    });
  });
  window.addEventListener('resize', function () { tapes.forEach(function (tp) { tp._w = 0; }); });

  /* ---------- Rails (carousel) ---------- */
  doc.querySelectorAll('[data-rail]').forEach(function (wrap) {
    var rail = wrap.querySelector('.rail');
    var prev = wrap.querySelector('[data-prev]'), next = wrap.querySelector('[data-next]');
    function step() { var c = rail.querySelector('.card'); return c ? c.getBoundingClientRect().width + 16 : 320; }
    function update() {
      var max = rail.scrollWidth - rail.clientWidth - 2;
      if (prev) prev.disabled = rail.scrollLeft <= 2;
      if (next) next.disabled = rail.scrollLeft >= max;
    }
    prev && prev.addEventListener('click', function () { rail.scrollBy({ left: -step(), behavior: RM ? 'auto' : 'smooth' }); });
    next && next.addEventListener('click', function () { rail.scrollBy({ left: step(), behavior: RM ? 'auto' : 'smooth' }); });
    rail.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    rail.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); next && next.click(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); prev && prev.click(); }
    });
    update();
    var down = false, sx = 0, sl = 0, moved = 0;
    rail.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = 0; sx = e.clientX; sl = rail.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx));
      if (moved > 4) rail.classList.add('dragging');
      rail.scrollLeft = sl - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!down) return; down = false;
      if (rail.classList.contains('dragging')) {
        var s = step(); var target = Math.round(rail.scrollLeft / s) * s;
        rail.classList.remove('dragging');
        rail.scrollTo({ left: target, behavior: RM ? 'auto' : 'smooth' });
      }
    });
    rail.addEventListener('click', function (e) { if (moved > 4) { e.preventDefault(); e.stopPropagation(); } }, true);
  });

  /* ---------- Card tilt + glare ---------- */
  if (FINE && !RM) doc.querySelectorAll('[data-tilt-card]').forEach(function (c) {
    c.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.transform = 'rotateX(' + ((.5 - y) * 10).toFixed(2) + 'deg) rotateY(' + ((x - .5) * 12).toFixed(2) + 'deg) translateY(-4px)';
      c.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    c.addEventListener('pointerleave', function () { c.style.transform = ''; });
  });

  /* ---------- Simplex noise ---------- */
  var perm = new Uint8Array(512);
  (function () { var p = new Uint8Array(256), i, s = 1337; for (i = 0; i < 256; i++) p[i] = i; for (i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; var j = s % (i + 1); var t = p[i]; p[i] = p[j]; p[j] = t; } for (i = 0; i < 512; i++) perm[i] = p[i & 255]; })();
  var G3 = [1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1];
  function noise3(x, y, z) {
    var F3 = 1 / 3, G = 1 / 6;
    var s = (x + y + z) * F3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
    var t = (i + j + k) * G, x0 = x - (i - t), y0 = y - (j - t), z0 = z - (k - t);
    var i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
    else { if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } }
    var x1 = x0 - i1 + G, y1 = y0 - j1 + G, z1 = z0 - k1 + G, x2 = x0 - i2 + 2 * G, y2 = y0 - j2 + 2 * G, z2 = z0 - k2 + 2 * G, x3 = x0 - 1 + .5, y3 = y0 - 1 + .5, z3 = z0 - 1 + .5;
    var ii = i & 255, jj = j & 255, kk = k & 255, n = 0, g, tt;
    tt = .6 - x0 * x0 - y0 * y0 - z0 * z0; if (tt > 0) { g = (perm[ii + perm[jj + perm[kk]]] % 12) * 3; tt *= tt; n += tt * tt * (G3[g] * x0 + G3[g + 1] * y0 + G3[g + 2] * z0); }
    tt = .6 - x1 * x1 - y1 * y1 - z1 * z1; if (tt > 0) { g = (perm[ii + i1 + perm[jj + j1 + perm[kk + k1]]] % 12) * 3; tt *= tt; n += tt * tt * (G3[g] * x1 + G3[g + 1] * y1 + G3[g + 2] * z1); }
    tt = .6 - x2 * x2 - y2 * y2 - z2 * z2; if (tt > 0) { g = (perm[ii + i2 + perm[jj + j2 + perm[kk + k2]]] % 12) * 3; tt *= tt; n += tt * tt * (G3[g] * x2 + G3[g + 1] * y2 + G3[g + 2] * z2); }
    tt = .6 - x3 * x3 - y3 * y3 - z3 * z3; if (tt > 0) { g = (perm[ii + 1 + perm[jj + 1 + perm[kk + 1]]] % 12) * 3; tt *= tt; n += tt * tt * (G3[g] * x3 + G3[g + 1] * y3 + G3[g + 2] * z3); }
    return 32 * n;
  }
  RV.noise3 = noise3;

  var PALETTES = {
    forest: ['#0B120D', '#14231A', '#1F3A2A', '#2F5C40', '#5E9C6C', '#A9E3A4', '#E9F4E4'],
    lime:   ['#0C0F08', '#171D0F', '#26311A', '#3D5226', '#6E9A3A', '#C9F27A', '#F1FBDD'],
    steel:  ['#0C1114', '#152027', '#203440', '#335466', '#5F8EA3', '#A8CFDD', '#EAF4F7'],
    amber:  ['#110E09', '#211A10', '#382B19', '#5E4626', '#A57D45', '#E3BE7D', '#F7ECD7'],
    stone:  ['#0E0E0D', '#1A1A18', '#2A2A27', '#45443F', '#77756C', '#B9B6AA', '#EEECE4'],
    mint:   ['#0A110F', '#12201B', '#1C352C', '#2A5546', '#4F9179', '#94D9BC', '#E3F6EC']
  };
  RV.PALETTES = PALETTES;

  /* ---------- Small generative pixel loops (cards, previews, tiles) ---------- */
  var MODES = {
    contour: function (x, y, t, s) { var n = noise3(x * .09, y * .09, t * .12 + s); var b = ((n + 1) * 4) % 1; return b < .16 ? 5 : n > .3 ? 2 : n > -.1 ? 1 : 0; },
    bars: function (x, y, t, s, W, H) { var hd = (noise3(x * .16, s, t * .25) * .5 + .5) * H * 1.2; var d = hd - y; return d >= 0 && d < H * .55 ? 1 + Math.floor((1 - d / (H * .55)) * 5) : 0; },
    rings: function (x, y, t, s, W, H) { var d = Math.sqrt((x - W / 2) * (x - W / 2) + (y - H / 2) * (y - H / 2)); var v = Math.sin(d * .7 - t * 2.4 + s); return v > .75 ? 5 : v > .2 ? 2 : 0; },
    blocks: function (x, y, t, s) { if (x % 5 === 4 || y % 5 === 4) return 0; var v = noise3(Math.floor(x / 5) * .5, Math.floor(y / 5) * .5, t * .3 + s) * .5 + .5; return 1 + Math.floor(v * 5.9); },
    wave: function (x, y, t, s, W, H) { var v = Math.sin(x * .35 + t * 2 + s) * H * .25 + H * .5; var d = Math.abs(y - v); return d < 1 ? 6 : d < 3 ? 3 : (noise3(x * .2, y * .2, t * .1) > .45 ? 1 : 0); },
    glyph: function (x, y, t, s, W) { var gx = x < W / 2 ? x : W - 1 - x; var h = Math.sin((Math.floor(gx / 3) * 12.9898 + Math.floor(y / 3) * 78.233 + s + Math.floor(t * 1.5)) * 43758.5453); return (h - Math.floor(h)) > .55 ? 5 : 1; },
    rain: function (x, y, t, s, W, H) { var sp = 6 + (Math.sin(x * 91.7 + s) * .5 + .5) * 10; var hd = ((t * sp + Math.sin(x * 12.3 + s) * 99) % (H + 14)); var d = hd - y; return d >= 0 && d < 10 ? Math.max(1, 6 - Math.floor(d / 2)) : 0; }
  };
  function put(b, W, H, x, y, v) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H && b[y * W + x] < v) b[y * W + x] = v; }
  function person(b, W, H, cx, gy, v, step) {
    put(b, W, H, cx, gy - 5, v); put(b, W, H, cx + 1, gy - 5, v);                       // head
    for (var yy = gy - 4; yy <= gy - 2; yy++) for (var xx = cx - 1; xx <= cx + 2; xx++) put(b, W, H, xx, yy, v - 1); // body
    put(b, W, H, cx - (step ? 0 : 1), gy - 1, v - 1); put(b, W, H, cx + 1 + (step ? 1 : 0), gy - 1, v - 1);          // legs
  }
  // Team projects: four people building one wall together, brick by brick.
  MODES.team = { frame: function (b, W, H, t) {
    var gy = H - 2;
    for (var x = 0; x < W; x++) put(b, W, H, x, gy, 2);
    var cols = 6, rows = 6, total = cols * rows, n = Math.floor((t * 6) % (total + 10));
    for (var i = 0; i < Math.min(n, total); i++) {
      var r = Math.floor(i / cols), c = i % cols, x0 = 10 + c * 4 + (r % 2 ? 2 : 0) - (r % 2 && c === cols - 1 ? 0 : 0), y0 = gy - 2 - r * 2;
      var v = i === n - 1 ? 6 : 4;
      for (var dx = 0; dx < 3; dx++) { put(b, W, H, x0 + dx, y0, v); put(b, W, H, x0 + dx, y0 + 1, v - (v === 6 ? 0 : 1)); }
    }
    var st = Math.floor(t * 4) % 2;
    person(b, W, H, 3 + Math.round(Math.sin(t * 2) * 1.5), gy, 6, st);
    person(b, W, H, W - 6 + Math.round(Math.sin(t * 2 + 2) * 1.5), gy, 6, 1 - st);
    // two builders carrying bricks up to the wall
    var k = (t * .5) % 1, side = Math.floor(t * .5) % 2;
    var px = side ? (W - 6) - k * 6 : 3 + k * 6;
    put(b, W, H, px, gy - 7, 6); put(b, W, H, px + 1, gy - 7, 6); put(b, W, H, px + 2, gy - 7, 6);
  } };
  // Competitions: three runners racing in lanes towards a checkered finish line.
  MODES.race = { frame: function (b, W, H, t) {
    var lanes = [Math.round(H * .25), Math.round(H * .52), Math.round(H * .79)], fx = W - 5;
    for (var y = 0; y < H; y++) for (var k = 0; k < 2; k++) put(b, W, H, fx + k, y, (Math.floor(y / 2) + k) % 2 ? 6 : 2);
    var speeds = [9.5, 8.2, 10.6], best = 0, pos = [];
    for (var i = 0; i < 3; i++) {
      var ly = lanes[i];
      for (var x = 0; x < fx; x += 3) put(b, W, H, x, ly + 3, 1);
      var p = (t * speeds[i] + i * 7) % (fx + 8) - 6; pos.push(p);
      if (p > pos[best]) best = i;
    }
    for (i = 0; i < 3; i++) {
      var ry = lanes[i], rx = pos[i], v = i === best ? 6 : 4;
      for (var dx = 0; dx < 3; dx++) for (var dy = -1; dy < 2; dy++) put(b, W, H, rx + dx, ry + dy, v);
      for (var tr = 1; tr <= 6; tr++) put(b, W, H, rx - tr - 1, ry + (tr % 2 ? 0 : -1), tr < 3 ? 3 : 1);
    }
  } };
  // Research: an atom, electrons orbiting a nucleus.
  MODES.atom = { frame: function (b, W, H, t) {
    var cx = W / 2 - .5, cy = H / 2 - .5, rx = W * .34, ry = H * .17;
    for (var x = 0; x < W; x += 4) for (var y = 0; y < H; y += 4) put(b, W, H, x, y, 1);
    for (var o = 0; o < 3; o++) {
      var rot = o * Math.PI / 3 + t * .15, cr = Math.cos(rot), sr = Math.sin(rot);
      for (var a = 0; a < Math.PI * 2; a += .09) {
        var ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
        put(b, W, H, cx + ex * cr - ey * sr, cy + ex * sr + ey * cr, 2);
      }
      for (var k = 0; k < 4; k++) {
        var ang = t * (1.6 + o * .35) + o * 2.1 - k * .14;
        var px = Math.cos(ang) * rx, py = Math.sin(ang) * ry;
        put(b, W, H, cx + px * cr - py * sr, cy + px * sr + py * cr, k === 0 ? 6 : 5 - k);
        if (k === 0) put(b, W, H, cx + px * cr - py * sr + 1, cy + px * sr + py * cr, 6);
      }
    }
    for (var nx = -1; nx <= 1; nx++) for (var ny = -1; ny <= 1; ny++) put(b, W, H, cx + nx, cy + ny, (nx === 0 && ny === 0) || Math.sin(t * 6) > 0 ? 6 : 5);
  } };
  function PixelLoop(cv, opts) {
    var W = opts.w || 32, H = opts.h || 18;
    cv.width = W; cv.height = H;
    var c = cv.getContext('2d'), pal = PALETTES[opts.pal] || PALETTES.forest, fn = MODES[opts.mode] || MODES.contour, s = opts.seed || 1;
    var img = c.createImageData(W, H), rgb = pal.map(function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; });
    var buf = new Uint8Array(W * H);
    function draw(t) {
      var d = img.data, k = 0, i = 0, lv, col;
      if (fn.frame) { buf.fill(0); fn.frame(buf, W, H, t, s); }
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++, i++) {
        lv = fn.frame ? buf[i] : fn(x, y, t, s, W, H); col = rgb[lv > 6 ? 6 : lv < 0 ? 0 : lv];
        d[k++] = col[0]; d[k++] = col[1]; d[k++] = col[2]; d[k++] = 255;
      }
      c.putImageData(img, 0, 0);
    }
    draw(0);
    return { draw: draw, set: function (m, p) { fn = MODES[m] || fn; if (p) { pal = PALETTES[p] || pal; rgb = pal.map(function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }); } } };
  }
  RV.PixelLoop = PixelLoop;
  var loops = [];
  doc.querySelectorAll('canvas[data-loop]').forEach(function (cv, i) {
    var o = { mode: cv.getAttribute('data-loop'), pal: cv.getAttribute('data-pal'), seed: i * 3.7 + 1, w: +cv.getAttribute('data-w') || 32, h: +cv.getAttribute('data-h') || 18 };
    var l = PixelLoop(cv, o); l.cv = cv; l.vis = false; loops.push(l);
  });
  if (loops.length && 'IntersectionObserver' in window) {
    var lio = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target._loop.vis = e.isIntersecting; }); });
    loops.forEach(function (l) { l.cv._loop = l; lio.observe(l.cv); });
  }
  var lt = 0;
  if (loops.length && !RM) RV.onFrame(function (y, t) {
    if (t - lt < 66 || doc.hidden) return; lt = t;
    for (var i = 0; i < loops.length; i++) if (loops[i].vis) loops[i].draw(t / 1000);
  });

  /* ---------- Hover peek: pixel preview that follows the cursor ---------- */
  var peekRows = [].slice.call(doc.querySelectorAll('[data-peek]'));
  if (peekRows.length && FINE && !RM) {
    var peek = doc.createElement('div'); peek.className = 'peek'; peek.setAttribute('aria-hidden', 'true');
    peek.innerHTML = '<canvas></canvas><span></span>'; doc.body.appendChild(peek);
    var pcv = peek.querySelector('canvas');
    var pl = PixelLoop(pcv, { w: 40, h: 27, mode: 'contour', pal: 'lime' });
    var bandMode = null, bt = 0, bLast = 0, pdpr = Math.min(window.devicePixelRatio || 1, 2);
    var bgl = { on: false, y: 0, h: 0 }, bNext = 1800;
    var px = 0, py = 0, tx = 0, ty = 0, active = false;
    peekRows.forEach(function (r) {
      r.addEventListener('pointerenter', function () {
        var p = r.getAttribute('data-peek').split(',');
        if (p[0] === 'band') {
          if (!bandMode || bandMode.seed !== +p[2] || bandMode.pal !== p[1]) { bandMode = { pal: p[1], seed: +p[2] }; bt = +p[2] * 10; }
          pcv.width = Math.round(250 * pdpr); pcv.height = Math.round(170 * pdpr); pcv.style.imageRendering = 'auto';
          peek.querySelector('span').textContent = p[3] || '';
        } else {
          bandMode = null; pcv.width = 40; pcv.height = 27; pcv.style.imageRendering = '';
          pl.set(p[0], p[1]); peek.querySelector('span').textContent = p[2] || '';
        }
        active = true; peek.classList.add('on');
      });
      r.addEventListener('pointerleave', function () { active = false; peek.classList.remove('on'); });
    });
    window.addEventListener('pointermove', function (e) { tx = e.clientX + 150; ty = e.clientY - 20; if (!active) { px = tx; py = ty; } });
    RV.onFrame(function (y, t) {
      if (!active && !peek.classList.contains('on')) return;
      px += (tx - px) * .14; py += (ty - py) * .14;
      peek.style.left = px.toFixed(1) + 'px'; peek.style.top = py.toFixed(1) + 'px';
      if (bandMode) {
        var dt = bLast ? Math.min((t - bLast) / 1000, .05) : 0; bLast = t; bt += dt;
        bNext -= dt * 1000;
        if (bNext <= 0) { bgl.on = true; bgl.y = Math.random() * 170 * .8; bgl.h = 10 + Math.random() * 30; bNext = 2600 + Math.random() * 3000; setTimeout(function () { bgl.on = false; }, 220); }
        bandDraw(pcv.getContext('2d'), 250, 170, pdpr, 7, PALETTES[bandMode.pal] || PALETTES.forest, bandMode.seed, bt, bgl, -1, -1);
      } else { bLast = 0; pl.draw(t / 1000); }
    });
  }

  /* ---------- Pixel-sort band (inner page headers, dark blocks, hover peeks) ---------- */
  function bandDraw(ctx, W, H, dpr, cell, pal, seed, t, gl, mx, my) {
    var cols = Math.ceil(W / cell), rows = Math.ceil(H / cell), g = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, W, H);
    var paths = []; for (var l = 0; l < 7; l++) paths.push(new Path2D());
    for (var c = 0; c < cols; c++) {
      var n1 = noise3(c * .045, seed, t * .06), n2 = noise3(c * .11 + 40, seed * 2, t * .09);
      var head = (n1 * .5 + .5) * rows * 1.1 - rows * .05;
      var len = (.25 + .45 * (n2 * .5 + .5)) * rows;
      for (var r = 0; r < rows; r++) {
        var y = r * cell;
        var cc = (gl && gl.on && y >= gl.y && y < gl.y + gl.h) ? c + 3 : c;
        var d = (head - r), lv;
        if (d >= 0 && d < len) { var q = 1 - d / len; lv = 1 + Math.floor(q * q * 5.6); }
        else { var b = noise3(cc * .09, r * .09, t * .05 + seed); lv = b > .35 ? 2 : (b > -.1 ? 1 : 0); }
        if (mx >= 0) { var dd = (c - mx) * (c - mx) + (r - my) * (r - my); if (dd < 30) lv = dd < 8 ? 6 : Math.max(lv, 4); }
        if (lv > 6) lv = 6;
        if (lv > 0) paths[lv].rect(cc * cell + g * .5, y + g * .5, cell - g, cell - g);
      }
    }
    for (l = 1; l < 7; l++) { ctx.fillStyle = pal[l]; ctx.fill(paths[l]); }
  }
  RV.bandDraw = bandDraw;
  function PixelBand(canvas) {
    var pal = PALETTES[canvas.getAttribute('data-palette')] || PALETTES.forest;
    var seed = parseFloat(canvas.getAttribute('data-seed') || '1');
    var ctx = canvas.getContext('2d'), W = 0, H = 0, cols = 0, rows = 0, cell = 8, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var running = false, t = seed * 10, last = 0, glitchUntil = 0, glitchY = 0, glitchH = 0, nextGlitch = 2500;
    var cap = canvas.parentElement.querySelector('.pane-cap .bar i');
    var mx = -1, my = -1;
    canvas.parentElement.addEventListener('pointermove', function (e) { var r = canvas.getBoundingClientRect(); mx = (e.clientX - r.left) / cell; my = (e.clientY - r.top) / cell; });
    canvas.parentElement.addEventListener('pointerleave', function () { mx = my = -1; });
    function resize() {
      W = canvas.offsetWidth; H = canvas.offsetHeight;
      cell = W < 600 ? 7 : 9;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
      draw(0);
    }
    function draw(dt) {
      t += dt;
      bandDraw(ctx, W, H, dpr, cell, pal, seed, t, { on: glitchUntil > 0, y: glitchY, h: glitchH }, mx, my);
    }
    function loop(now) {
      if (!running) return;
      var dt = last ? Math.min((now - last) / 1000, .05) : 0; last = now;
      nextGlitch -= dt * 1000;
      if (nextGlitch <= 0) { glitchUntil = 220; glitchY = Math.random() * H * .8; glitchH = 20 + Math.random() * 60; nextGlitch = 2600 + Math.random() * 3000; }
      if (glitchUntil > 0) glitchUntil -= dt * 1000;
      draw(dt);
      if (cap) cap.style.transform = 'scaleX(' + ((t % 6) / 6).toFixed(3) + ')';
      requestAnimationFrame(loop);
    }
    function start() { if (running || RM) return; running = true; last = 0; requestAnimationFrame(loop); }
    function stop() { running = false; }
    resize();
    window.addEventListener('resize', function () { clearTimeout(canvas._rz); canvas._rz = setTimeout(resize, 120); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { e[0].isIntersecting && !doc.hidden ? start() : stop(); }).observe(canvas);
    else start();
    doc.addEventListener('visibilitychange', function () { doc.hidden ? stop() : start(); });
  }
  doc.querySelectorAll('canvas[data-band]').forEach(function (c) { PixelBand(c); });

  /* ---------- Footer: the logo as a field of pixels you can push around ---------- */
  var LOGO = [[49,8,20,20],[28,29,20,20],[28,49,20,20],[28,69,20,21],[8,90,20,20],[28,111,20,20],[28,131,20,20],[28,151,20,21],[48,172,20,20]];
  var fl = doc.querySelector('.foot-logo');
  if (fl) {
    var svgRects = [].slice.call(doc.querySelectorAll('.nav .logo .px'));
    var blocks = svgRects.length ? svgRects.map(function (r) { return [+r.getAttribute('x') + 8, +r.getAttribute('y') + 8, +r.getAttribute('width'), +r.getAttribute('height')]; }) : LOGO;
    var fhint = fl.querySelector('.hint'); if (fhint && !FINE) fhint.textContent = 'Tap it to scatter the pixels';
    var fcv = fl.querySelector('canvas'), fctx = fcv.getContext('2d');
    var FW = 0, FH = 0, S = 1, parts = [], fmx = -9999, fmy = -9999, fon = false, settled = false, born = 0;
    var fdpr = Math.min(devicePixelRatio || 1, 2);
    function flay() {
      FW = fl.clientWidth; FH = fl.clientHeight; S = FW / 630;
      fcv.width = FW * fdpr; fcv.height = FH * fdpr;
      var old = parts;
      parts = blocks.map(function (b, i) {
        var hx = (b[0] - 8) * S, hy = (b[1] - 8) * S;
        var o = old[i];
        return { hx: hx, hy: hy, w: b[2] * S, h: b[3] * S, x: o ? o.x : (Math.random() * FW), y: o ? o.y : FH + Math.random() * FH * .6, vx: 0, vy: 0, d: Math.random() * 600 };
      });
      settled = false;
    }
    flay(); window.addEventListener('resize', function () { clearTimeout(fl._rz); fl._rz = setTimeout(flay, 150); });
    fl.addEventListener('pointermove', function (e) { var r = fcv.getBoundingClientRect(); fmx = e.clientX - r.left; fmy = e.clientY - r.top; settled = false; });
    fl.addEventListener('pointerleave', function () { fmx = fmy = -9999; settled = false; });
    fl.addEventListener('pointerdown', function (e) {
      var r = fcv.getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top;
      parts.forEach(function (p) { var dx = p.x - cx, dy = p.y - cy, d = Math.sqrt(dx * dx + dy * dy) + 1; p.vx += dx / d * 26; p.vy += dy / d * 26; });
      settled = false;
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { fon = e[0].isIntersecting; if (fon && !born) born = performance.now(); settled = false; }, { threshold: .15 }).observe(fl);
    RV.onFrame(function (y, t) {
      if (!fon || settled) return;
      fctx.setTransform(fdpr, 0, 0, fdpr, 0, 0);
      fctx.clearRect(0, 0, FW, FH);
      var age = t - born, energy = 0, R = Math.max(90, FW * .09);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (RM) { p.x = p.hx; p.y = p.hy; }
        else if (age > p.d) {
          p.vx += (p.hx - p.x) * .075; p.vy += (p.hy - p.y) * .075;
          var dx = p.x + p.w / 2 - fmx, dy = p.y + p.h / 2 - fmy, d2 = dx * dx + dy * dy;
          if (d2 < R * R) { var d = Math.sqrt(d2) + .01, f = (1 - d / R) * 9; p.vx += dx / d * f; p.vy += dy / d * f; }
          p.vx *= .78; p.vy *= .78; p.x += p.vx; p.y += p.vy;
        }
        energy += Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.hx - p.x) + Math.abs(p.hy - p.y);
        var off = Math.abs(p.hx - p.x) + Math.abs(p.hy - p.y);
        fctx.fillStyle = off > 6 ? '#C9F27A' : '#ECEFE8';
        fctx.fillRect(p.x, p.y, p.w, p.h);
      }
      fctx.fillStyle = '#ECEFE8';
      fctx.font = '500 ' + (23 * S).toFixed(1) + 'px "Geist Mono", monospace';
      fctx.fillText('LABS', 59 * S, 145 * S);
      if (energy < .5 && fmx < -999 && age > 2000) settled = true;
    });
  }

  /* ---------- Tilt-up ---------- */
  var tilts = [].slice.call(doc.querySelectorAll('[data-tilt]'));
  if (tilts.length && !RM) RV.onFrame(function (y, t, moved) {
    if (!moved) return;
    tilts.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var p = clamp((vh - r.top) / (vh * .7), 0, 1);
      el.style.setProperty('--rx', (16 * (1 - p)).toFixed(2) + 'deg');
      el.style.setProperty('--cs', (.94 + .06 * p).toFixed(3));
    });
  });

  /* ---------- Typewriter terminal ---------- */
  doc.querySelectorAll('[data-term]').forEach(function (term) {
    var lines = JSON.parse(term.getAttribute('data-term'));
    var body = term.querySelector('.term-body');
    if (RM) {
      body.innerHTML = lines.map(function (l) { return '<div><span class="who ' + (l[0] === 'you' ? 'u' : '') + '">' + l[0] + '</span>' + l[1] + '</div>'; }).join('');
      return;
    }
    var started = false;
    function run() {
      body.innerHTML = '';
      var li = 0;
      (function nextLine() {
        if (li >= lines.length) { setTimeout(run, 3800); return; }
        var l = lines[li++];
        var row = doc.createElement('div');
        row.innerHTML = '<span class="who ' + (l[0] === 'you' ? 'u' : '') + '">' + l[0] + '</span><span class="tx"></span><span class="caret"></span>';
        body.appendChild(row);
        var tx = row.querySelector('.tx'), ci = 0, isUser = l[0] === 'you';
        (function type() {
          tx.textContent = l[1].slice(0, ++ci);
          if (ci < l[1].length) setTimeout(type, isUser ? 42 + Math.random() * 60 : 18);
          else { setTimeout(function () { row.querySelector('.caret').remove(); nextLine(); }, isUser ? 650 : 900); }
        })();
      })();
    }
    term.addEventListener('reveal', function () { if (!started) { started = true; setTimeout(run, 300); } });
    RV.observe(term);
  });

  /* ---------- Table of contents highlight ---------- */
  doc.querySelectorAll('[data-toc]').forEach(function (toc) {
    var links = [].slice.call(toc.querySelectorAll('a'));
    var secs = links.map(function (a) { return doc.querySelector(a.getAttribute('href')); }).filter(Boolean);
    RV.onFrame(function (y, t, moved) {
      if (!moved) return;
      var cur = 0;
      for (var i = 0; i < secs.length; i++) if (secs[i].getBoundingClientRect().top < vh * .35) cur = i;
      links.forEach(function (a, i) { a.classList.toggle('on', i === cur); });
    });
  });

  doc.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
