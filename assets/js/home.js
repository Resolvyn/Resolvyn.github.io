/* Resolvyn Labs — homepage motion: hero field, 3D stage, orbit, join form */
(function () {
  'use strict';
  var RV = window.RV; if (!RV) return;
  var doc = document, RM = RV.RM, clamp = RV.clamp, noise3 = RV.noise3;
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeIO = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  /* ======================================================================
     Pixel field — the hero "footage". Four generative scenes that dissolve
     into each other pixel by pixel, with labelled boxes like Scale's.
     ====================================================================== */
  var C = { mint: '#A9E3A4', amber: '#E3BE7D', paper: '#ECEFE8', blue: '#9CC9E0' };
  var SCENES = [
    { cap: 'Scene 01 — An idea you are not sure about yet', anns: [
      { x: 9, y: 22, w: 21, h: 30, l: 'idea_01.txt', c: C.mint },
      { x: 57, y: 30, w: 16, h: 26, l: 'unknown terrain', c: C.amber },
      { x: 37, y: 60, w: 11, h: 20, l: 'you are here', c: C.paper } ] },
    { cap: 'Scene 02 — A team of three or four, one role each', anns: [
      { x: 11, y: 26, w: 17, h: 34, l: 'frontend', c: C.mint },
      { x: 39, y: 18, w: 15, h: 28, l: 'backend', c: C.blue },
      { x: 63, y: 44, w: 19, h: 30, l: 'design', c: C.amber },
      { x: 30, y: 64, w: 10, h: 18, l: 'task #12 done', c: C.paper } ] },
    { cap: 'Scene 03 — What they built, and what went wrong', anns: [
      { x: 18, y: 22, w: 24, h: 40, l: 'guest session', c: C.amber },
      { x: 55, y: 38, w: 18, h: 26, l: 'what went wrong', c: C.paper },
      { x: 77, y: 16, w: 12, h: 20, l: 'notes.md', c: C.mint } ] },
    { cap: 'Scene 04 — The fastest way to learn to finish', anns: [
      { x: 10, y: 40, w: 16, h: 30, l: 'deadline 48h', c: C.amber },
      { x: 43, y: 20, w: 20, h: 34, l: 'v1.0 shipped', c: C.mint },
      { x: 71, y: 52, w: 14, h: 24, l: '1st place', c: C.paper } ] }
  ];
  var PAL = RV.PALETTES.forest;

  function PixelField(canvas, anns, capEl, capBar) {
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var W = 0, H = 0, cols = 0, rows = 0, cell = 11, rnd = null;
    var scene = 0, prev = 0, mix = 1, t = 0, last = 0, running = false;
    var auto = true, autoT = 0, AUTO = 5.2;
    var small = false;

    function resize() {
      W = canvas.offsetWidth; H = canvas.offsetHeight;
      if (!W || !H) return;
      small = W < 640;
      cell = small ? 9 : 11;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
      rnd = new Float32Array(cols * rows);
      for (var i = 0; i < rnd.length; i++) rnd[i] = Math.random();
      draw();
    }

    function val(s, x, y) {
      var n, v, d;
      if (s === 0) { // terrain contours
        n = noise3(x * .045, y * .06, t * .05) * .78 + noise3(x * .12, y * .15, t * .08) * .22;
        var band = ((n + 1) * 5) % 1;
        if (band < .14) return 5;
        if (band < .22) return 3;
        return n > .45 ? 3 : n > .1 ? 2 : n > -.25 ? 1 : 0;
      }
      if (s === 1) { // blocks being assembled
        var bx = Math.floor(x / 4), by = Math.floor(y / 4);
        if (x % 4 === 3 || y % 4 === 3) return 0;
        v = noise3(bx * .23, by * .23, t * .16);
        var front = rows * (.55 + .3 * Math.sin(t * .35 + bx * .25)) / 4;
        if (by < front - 1) return v > .2 ? 1 : 0;
        return v > .45 ? 6 : v > .25 ? 5 : v > .05 ? 4 : v > -.18 ? 3 : v > -.42 ? 2 : 1;
      }
      if (s === 2) { // signal interference
        var ax = cols * (.3 + .08 * Math.sin(t * .3)), ay = rows * .5;
        var bx2 = cols * (.7 + .08 * Math.cos(t * .25)), by2 = rows * .42;
        var d1 = Math.sqrt((x - ax) * (x - ax) + (y - ay) * (y - ay));
        var d2 = Math.sqrt((x - bx2) * (x - bx2) + (y - by2) * (y - by2));
        v = Math.sin(d1 * .42 - t * 2.1) + Math.sin(d2 * .36 - t * 1.6);
        return v > 1.45 ? 6 : v > 1 ? 5 : v > .45 ? 4 : v > -.15 ? 2 : v > -.8 ? 1 : 0;
      }
      // s === 3: pixel-sort streams
      var head = (noise3(x * .05, 3.1, t * .12) * .5 + .5) * rows * 1.25 - rows * .1;
      var len = (.28 + .42 * (noise3(x * .13, 9.7, t * .1) * .5 + .5)) * rows;
      d = head - y;
      if (d >= 0 && d < len) { var q = 1 - d / len; return Math.min(6, 1 + Math.floor(q * q * 5.6)); }
      n = noise3(x * .1, y * .1, t * .05);
      return n > .4 ? 1 : 0;
    }

    function draw() {
      if (!rnd) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = PAL[0]; ctx.fillRect(0, 0, W, H);
      var paths = [], l;
      for (l = 0; l < 7; l++) paths.push(new Path2D());
      var em = easeIO(clamp(mix, 0, 1)), g = 1.6, s2 = cell - g;
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          var i = y * cols + x;
          var lv = (mix >= 1 || rnd[i] < em) ? val(scene, x, y) : val(prev, x, y);
          if (mix < 1 && Math.abs(rnd[i] - em) < .035) lv = 6; // sparkle on the dissolve edge
          if (lv > 0) paths[lv].rect(x * cell + g / 2, y * cell + g / 2, s2, s2);
        }
      }
      for (l = 1; l < 7; l++) { ctx.fillStyle = PAL[l]; ctx.fill(paths[l]); }
      // soft vignette so the labels read
      var gr = ctx.createLinearGradient(0, H * .55, 0, H);
      gr.addColorStop(0, 'rgba(11,18,13,0)'); gr.addColorStop(1, 'rgba(11,18,13,.75)');
      ctx.fillStyle = gr; ctx.fillRect(0, H * .55, W, H * .45);
    }

    function setAnns(s) {
      var old = anns.querySelectorAll('.ann:not(.out)');
      for (var i = 0; i < old.length; i++) { (function (el) { el.classList.add('out'); el.classList.remove('in'); setTimeout(function () { el.remove(); }, 420); })(old[i]); }
      var list = SCENES[s].anns.slice(0, small ? 2 : 4);
      list.forEach(function (a, k) {
        var el = doc.createElement('div');
        el.className = 'ann';
        el.style.cssText = 'left:' + a.x + '%;top:' + a.y + '%;width:' + a.w + '%;height:' + a.h + '%;--c:' + a.c + ';--dd:-' + (k * 1.7) + 's;--mx:' + (k % 2 ? -7 : 6) + 'px;--my:' + (k % 2 ? 5 : -6) + 'px';
        el.innerHTML = '<b>' + a.l + '</b>';
        anns.appendChild(el);
        setTimeout(function () { el.classList.add('in'); }, 240 + k * 140);
      });
      var ce = capEl && capEl.querySelector('[data-cap]');
      if (ce) { ce.setAttribute('data-text', SCENES[s].cap); RV.scramble(ce, { duration: 700 }); }
    }

    function setScene(s) {
      if (s === scene) return;
      prev = scene; scene = s; mix = 0;
      setAnns(s);
    }

    function loop(now) {
      if (!running) return;
      var dt = last ? Math.min((now - last) / 1000, .05) : 0; last = now;
      t += dt;
      if (mix < 1) mix = Math.min(1, mix + dt / 1.1);
      if (auto) {
        autoT += dt;
        if (capBar) capBar.style.transform = 'scaleX(' + clamp(autoT / AUTO, 0, 1).toFixed(3) + ')';
        if (autoT >= AUTO) { autoT = 0; setScene((scene + 1) % SCENES.length); }
      }
      draw();
      requestAnimationFrame(loop);
    }

    resize();
    setAnns(0);
    window.addEventListener('resize', function () { clearTimeout(canvas._rz); canvas._rz = setTimeout(resize, 150); });
    return {
      start: function () { if (running || RM) return; running = true; last = 0; requestAnimationFrame(loop); },
      stop: function () { running = false; },
      setScene: setScene,
      setAuto: function (on) { if (auto === on) return; auto = on; autoT = 0; if (capBar && !on) capBar.style.transform = 'scaleX(0)'; },
      resize: resize
    };
  }

  /* ======================================================================
     Stage: hero → panes tilt into 3D on black → three chapters
     ====================================================================== */
  var stage = doc.querySelector('.stage');
  if (stage) {
    var sticky = stage.querySelector('.stage-sticky');
    var copy = stage.querySelector('.hero-copy');
    var rig = stage.querySelector('.rig');
    var ghosts = [].slice.call(stage.querySelectorAll('.pane-ghost'));
    var mainWire = stage.querySelector('.pane-main .wire');
    var ghostWires = [].slice.call(stage.querySelectorAll('.pane-ghost .wire'));
    var chaptersEl = stage.querySelector('.chapters');
    var chapters = [].slice.call(stage.querySelectorAll('.chapter'));
    var rail = stage.querySelector('.ch-rail');
    var railItems = rail ? [].slice.call(rail.children) : [];
    var cap = stage.querySelector('.pane-cap');
    var cue = stage.querySelector('.scroll-cue');
    var field = PixelField(stage.querySelector('.pane-main canvas'), stage.querySelector('.anns'), cap, cap && cap.querySelector('.bar i'));

    if (RM) {
      stage.classList.add('static');
      chapters.forEach(function (c) { c.classList.add('on'); c.setAttribute('aria-hidden', 'false'); });
      if (mainWire) mainWire.classList.add('drawn');
    } else {
      var geo = {}, cur = { a: -1, idx: -2, theme: '' };
      var BG = [228, 228, 224], DK = [6, 7, 6];
      var layout = function () {
        var vw = sticky.clientWidth, vh = sticky.clientHeight;
        rig.style.setProperty('--rig-top', (copy.offsetTop + copy.offsetHeight + (vw < 860 ? 20 : 28)) + 'px');
        var rw = rig.offsetWidth, rh = rig.offsetHeight;
        var mobile = vw < 860;
        var tw = mobile ? vw * .8 : Math.min(vw * .46, 780);
        var th = mobile ? vh * .33 : vh * .38;
        var s = Math.min(tw / rw, th / rh);
        var cy = mobile ? vh * .3 : vh * .345;
        geo = { s: s, dx: vw / 2 - (rig.offsetLeft + rw / 2) - (mobile ? 12 : 40), dy: cy - (rig.offsetTop + rh / 2), ry: mobile ? 20 : 26, rx: mobile ? 5 : 7, gx: rw * (mobile ? .15 : .19), gy: -rh * .03, gz: rw * (mobile ? .05 : .045) };
        field.resize();
        RV.dirty = true; cur.a = -1;
      };
      layout();
      window.addEventListener('resize', function () { clearTimeout(stage._rz); stage._rz = setTimeout(layout, 120); });
      if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(layout);

      RV.onFrame(function (y, t, moved) {
        if (!moved) return;
        var r = stage.getBoundingClientRect();
        var total = stage.offsetHeight - sticky.clientHeight;
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        var p = clamp(-r.top / total, 0, 1);
        var a = easeIO(clamp(p / .26, 0, 1));
        if (Math.abs(a - cur.a) > .0005) {
          cur.a = a;
          var sc = 1 + (geo.s - 1) * a;
          rig.style.transform = 'translate3d(' + (geo.dx * a).toFixed(1) + 'px,' + (geo.dy * a).toFixed(1) + 'px,0) scale(' + sc.toFixed(4) + ') rotateX(' + (geo.rx * a).toFixed(2) + 'deg) rotateY(' + (geo.ry * a).toFixed(2) + 'deg)';
          ghosts.forEach(function (g, i) {
            var k = i + 1;
            g.style.transform = 'translate3d(' + (geo.gx * k * a).toFixed(1) + 'px,' + (geo.gy * k * a).toFixed(1) + 'px,' + (-geo.gz * k * a).toFixed(1) + 'px)';
            g.style.opacity = (clamp((a - .15) / .5, 0, 1) * (1 - i * .2)).toFixed(3);
          });
          var cp = clamp(p / .09, 0, 1);
          copy.style.opacity = (1 - cp).toFixed(3);
          copy.style.transform = 'translate3d(0,' + (-70 * easeOut(clamp(p / .14, 0, 1))).toFixed(1) + 'px,0)';
          copy.style.visibility = cp >= 1 ? 'hidden' : 'visible';
          var m = easeIO(clamp((p - .02) / .1, 0, 1));
          sticky.style.background = 'rgb(' + Math.round(BG[0] + (DK[0] - BG[0]) * m) + ',' + Math.round(BG[1] + (DK[1] - BG[1]) * m) + ',' + Math.round(BG[2] + (DK[2] - BG[2]) * m) + ')';
          var theme = m > .45 ? 'dark' : 'light';
          if (theme !== cur.theme) { cur.theme = theme; stage.setAttribute('data-theme', theme); RV.dirty = true; }
          var co = (1 - clamp(p / .05, 0, 1)).toFixed(3);
          if (cap) cap.style.opacity = co;
          if (cue) cue.style.opacity = co;
          if (mainWire) mainWire.classList.toggle('drawn', a > .75);
          ghostWires.forEach(function (w) { w.classList.toggle('drawn', a > .55); });
        }
        chaptersEl.style.opacity = clamp((p - .24) / .05, 0, 1).toFixed(3);
        var idx = p < .26 ? -1 : Math.min(2, Math.floor(((p - .26) / .74) * 3));
        if (idx !== cur.idx) {
          cur.idx = idx;
          chaptersEl.classList.toggle('live', idx >= 0);
          if (rail) rail.classList.toggle('live', idx >= 0);
          chapters.forEach(function (c, i) {
            var on = i === idx;
            c.classList.toggle('on', on);
            c.setAttribute('aria-hidden', on ? 'false' : 'true'); c.inert = !on;
            var h = c.querySelector('.h2');
            if (on && h) RV.scramble(h);
          });
          railItems.forEach(function (s, i) { s.classList.toggle('on', i === idx); });
          if (idx >= 0) {
            field.setAuto(false); field.setScene(idx + 1);
            if (mainWire) { mainWire.classList.remove('drawn'); void mainWire.offsetWidth; mainWire.classList.add('drawn'); }
          } else field.setAuto(true);
        }
      });
    }

    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { e[0].isIntersecting && !doc.hidden ? field.start() : field.stop(); }).observe(stage);
    else field.start();
    doc.addEventListener('visibilitychange', function () { doc.hidden ? field.stop() : field.start(); });
    if (RM) { field.start(); }
  }

  /* ======================================================================
     Orbit: tiles fly out from the centre, drift with scroll and the mouse
     ====================================================================== */
  var orbit = doc.querySelector('.orbit');
  if (orbit) {
    var tiles = [].slice.call(orbit.querySelectorAll('.tile'));
    var rot = orbit.querySelector('.rot');
    if (rot) {
      var words = JSON.parse(rot.getAttribute('data-words')); var wi = 0;
      if (!RM) setInterval(function () {
        if (doc.hidden) return;
        var old = rot.querySelector('span:not(.leave)');
        wi = (wi + 1) % words.length;
        var nw = doc.createElement('span'); nw.className = 'enter'; nw.textContent = words[wi];
        if (old) { old.classList.remove('enter'); old.classList.add('leave'); setTimeout(function () { old.remove(); }, 650); }
        rot.appendChild(nw);
      }, 2300);
    }
    if (!RM) {
      var mx = 0, my = 0, tmx = 0, tmy = 0, ogeo = [];
      var olayout = function () {
        var r = orbit.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2;
        ogeo = tiles.map(function (t) { return { dx: cx - (t.offsetLeft + t.offsetWidth / 2), dy: cy - (t.offsetTop + t.offsetHeight / 2), z: parseFloat(t.getAttribute('data-depth') || '1') }; });
        RV.dirty = true;
      };
      olayout(); window.addEventListener('resize', olayout);
      orbit.addEventListener('pointermove', function (e) { var r = orbit.getBoundingClientRect(); tmx = (e.clientX - r.left) / r.width * 2 - 1; tmy = (e.clientY - r.top) / r.height * 2 - 1; });
      orbit.addEventListener('pointerleave', function () { tmx = 0; tmy = 0; });
      RV.onFrame(function () {
        var r = orbit.getBoundingClientRect(), vh = window.innerHeight;
        if (r.bottom < 0 || r.top > vh) return;
        mx += (tmx - mx) * .06; my += (tmy - my) * .06;
        var e = easeOut(clamp((vh - r.top) / (vh * .95), 0, 1));
        var off = (r.top + r.height / 2 - vh / 2);
        for (var i = 0; i < tiles.length; i++) {
          var g = ogeo[i]; if (!g) continue;
          var tx = g.dx * (1 - e) + mx * g.z * 16;
          var ty = g.dy * (1 - e) - off * .12 * g.z + my * g.z * 16;
          tiles[i].style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) scale(' + (.3 + .7 * e).toFixed(3) + ')';
          tiles[i].style.opacity = clamp(e * 1.4, 0, 1).toFixed(3);
        }
      });
    }
  }

  /* ======================================================================
     Process: pinned horizontal run through the five steps
     ====================================================================== */
  var proc = doc.querySelector('.proc');
  if (proc) {
    var track = proc.querySelector('.proc-track'), view = proc.querySelector('.proc-view');
    var pcards = [].slice.call(proc.querySelectorAll('.pcard'));
    var wireEl = proc.querySelector('.proc-wire'), packet = wireEl && wireEl.querySelector('i');
    var pnodes = wireEl ? [].slice.call(wireEl.querySelectorAll('b')) : [];
    var cnt = proc.querySelector('[data-proc-count]');
    var wide = window.matchMedia('(min-width: 861px)');
    var plo = pcards.map(function (c, i) { var cv = c.querySelector('canvas'); return RV.PixelLoop(cv, { w: 40, h: 20, mode: cv.getAttribute('data-mode'), pal: cv.getAttribute('data-pal'), seed: i * 5 + 2 }); });
    var curP = -1, lastDraw = 0;
    var setActive = function (i) {
      if (i === curP) return; curP = i;
      pcards.forEach(function (c, k) { c.classList.toggle('on', k === i); });
      pnodes.forEach(function (n, k) { n.classList.toggle('on', k <= i); });
      if (cnt) cnt.textContent = (i + 1 < 10 ? '0' : '') + (i + 1);
    };
    setActive(0);
    RV.onFrame(function (y, t) {
      var r = proc.getBoundingClientRect(), vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) return;
      if (wide.matches && !RM) {
        var total = proc.offsetHeight - vh;
        var p = clamp(-r.top / total, 0, 1);
        var maxX = Math.max(0, track.scrollWidth - view.clientWidth);
        track.style.transform = 'translate3d(' + (-maxX * p).toFixed(1) + 'px,0,0)';
        if (packet && wireEl) packet.style.transform = 'translate3d(' + (p * (wireEl.clientWidth - 12)).toFixed(1) + 'px,0,0)';
        setActive(Math.min(pcards.length - 1, Math.floor(p * pcards.length * .999)));
      } else {
        var vc = view.getBoundingClientRect(), mid = vc.left + vc.width / 2, best = 0, bd = 1e9;
        pcards.forEach(function (c, k) { var cr = c.getBoundingClientRect(), d = Math.abs(cr.left + cr.width / 2 - mid); if (d < bd) { bd = d; best = k; } });
        setActive(best);
      }
      if (!RM && t - lastDraw > 66) { lastDraw = t; plo[curP] && plo[curP].draw(t / 1000); }
    });
  }

  /* ======================================================================
     Join form → the lab's Google Sheet (same endpoint as before)
     ====================================================================== */
  var form = doc.getElementById('join-form');
  if (form) {
    var ENDPOINT = 'https://script.google.com/macros/s/AKfycbwnXRhjJ8tuCws056VIjyGcy-snSQbNOI2wilMxpAg3n51Y4QthXj28ledDkpTQQLEd/exec';
    var status = form.querySelector('.status'), btn = form.querySelector('button[type="submit"]'), label = btn.querySelector('.lbl');
    var setLbl = function (t) { label.setAttribute('data-text', t); label.textContent = t; };
    var sending = false;
    var say = function (msg, kind) { status.textContent = msg; status.className = 'status' + (kind ? ' ' + kind : ''); };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;
      var f = {}; ['name', 'email', 'year', 'deliver', 'note', 'problem'].forEach(function (k) { f[k] = (form.elements[k].value || '').trim(); });
      form.querySelectorAll('.field').forEach(function (el) { el.classList.remove('bad'); });
      var bad = [];
      if (!f.name) bad.push('name');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) bad.push('email');
      if (!f.year) bad.push('year');
      if (bad.length) {
        bad.forEach(function (k) { form.elements[k].closest('.field').classList.add('bad'); });
        say(bad.indexOf('email') > -1 && f.email ? 'That email does not look right.' : 'Name, email and class or college year are required.', 'err');
        form.elements[bad[0]].focus();
        return;
      }
      if (form.elements.website && form.elements.website.value) { form.reset(); say('Got it. We will be in touch.', 'ok'); return; }
      sending = true; setLbl('Sending…'); say('');
      fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(f).toString() })
        .then(function () { form.reset(); say('Got it. We will be in touch.', 'ok'); })
        .catch(function () { say('Something went wrong. Try again in a bit.', 'err'); })
        .then(function () { sending = false; setLbl('Join the lab'); });
    });
  }
})();
