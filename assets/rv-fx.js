/*! Resolvyn scroll experience
 *  GSAP + ScrollTrigger + Three.js, driven by the Lenis instance (window.lenis) from each page.
 *  - A different 3D object per page (orb / constellation / thread knot / gyroscope / helix / floating notes)
 *  - Pinned horizontal-scroll sections on desktop
 *  - Masked word-by-word headline reveals, hero fade, certificate tilt, velocity skew
 *  - Curtain page transitions and a follower ring
 *  Everything degrades gracefully: no WebGL / no CDN / reduced motion => the plain site.
 */
(function () {
  'use strict';
  if (window.__rvFx) return;
  window.__rvFx = true;

  var d = document, w = window;
  if (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var INK = '#2B3C31', GOLD = '#CDBF8E';
  var PAGE = (location.pathname.split('/').pop() || 'index.html').replace(/\.html?$/, '') || 'index';
  var isHome = PAGE === 'index';
  var isMobile = w.innerWidth <= 700;
  var finePointer = w.matchMedia && w.matchMedia('(pointer: fine)').matches;

  var CDN = {
    gsap: 'https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js',
    st: 'https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js',
    three: 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'
  };

  /* ------------------------------------------------------------------ utils */
  function load(src) {
    return new Promise(function (res, rej) {
      var s = d.createElement('script');
      s.src = src; s.onload = res; s.onerror = rej;
      d.head.appendChild(s);
    });
  }
  function whenReady(cb) {
    var n = 0;
    (function tick() {
      if (d.querySelector('#dc-root section') || n++ > 80) return cb();
      setTimeout(tick, 100);
    })();
  }
  function pageTop(el) {
    var y = 0;
    while (el) { y += el.offsetTop || 0; el = el.offsetParent; }
    return y;
  }
  function pageLeft(el) {
    var x = 0;
    while (el) { x += el.offsetLeft || 0; el = el.offsetParent; }
    return x;
  }
  function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function scrollNow() { return w.lenis ? w.lenis.scroll : (w.pageYOffset || 0); }
  function velNow() { return w.lenis ? (w.lenis.velocity || 0) : 0; }

  /* ------------------------------------------------------------------ styles */
  var st = d.createElement('style');
  st.textContent =
    '#rv-curtain{position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483600;background:#2B3C31;transform:translate3d(0,100%,0);pointer-events:none;will-change:transform}' +
    '#rv-curtain::before{content:"";position:absolute;left:0;right:0;top:0;height:1px;background:#CDBF8E;opacity:.7}' +
    '#rv-gl{position:fixed;top:0;left:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:0;transition:opacity 1.6s ease}' +
    '#rv-gl.on{opacity:1}' +
    '#rv-cursor{position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border:1px solid #EDF0EC;border-radius:50%;pointer-events:none;z-index:2147483200;mix-blend-mode:difference;opacity:0;transition:opacity .3s;will-change:transform}' +
    '#rv-cursor.on{opacity:1}' +
    '.rv-w{display:inline-block;overflow:hidden;vertical-align:top;padding:0 .08em .14em 0;margin:0 -.08em -.14em 0}' +
    '.rv-wi{display:inline-block;will-change:transform}';
  d.head.appendChild(st);

  /* ------------------------------------------------- page transition curtain */
  var curtain = d.createElement('div');
  curtain.id = 'rv-curtain';
  curtain.setAttribute('aria-hidden', 'true');
  var arriving = false;
  try { arriving = sessionStorage.getItem('rvT') === '1'; sessionStorage.removeItem('rvT'); } catch (e) {}
  if (arriving) curtain.style.transform = 'translate3d(0,0,0)';
  d.body.appendChild(curtain);

  var EASE = 'cubic-bezier(.76,0,.24,1)';
  var lifted = false;
  function liftCurtain() {
    if (lifted || !arriving) return;
    lifted = true;
    var a = curtain.animate(
      [{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(0,-100%,0)' }],
      { duration: 950, easing: EASE, fill: 'forwards' }
    );
    a.onfinish = function () { curtain.style.transform = 'translate3d(0,100%,0)'; a.cancel(); };
  }
  var readyP = new Promise(function (r) { whenReady(r); });
  readyP.then(function () { setTimeout(liftCurtain, 250); });
  setTimeout(liftCurtain, 3200); // safety net

  d.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var u;
    try { u = new URL(a.href, location.href); } catch (_) { return; }
    if (u.protocol !== location.protocol || u.host !== location.host) return;
    if (u.href.split('#')[0] === location.href.split('#')[0]) return;
    if (!/(\.html?|\/)$/.test(u.pathname)) return;
    e.preventDefault();
    if (w.lenis) w.lenis.stop();
    var go = curtain.animate(
      [{ transform: 'translate3d(0,100%,0)' }, { transform: 'translate3d(0,0,0)' }],
      { duration: 700, easing: EASE, fill: 'forwards' }
    );
    var done = false;
    function nav() { if (done) return; done = true; try { sessionStorage.setItem('rvT', '1'); } catch (_) {} location.href = u.href; }
    go.onfinish = nav;
    setTimeout(nav, 1200);
  });
  w.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    curtain.getAnimations().forEach(function (x) { x.cancel(); });
    curtain.style.transform = 'translate3d(0,100%,0)';
    if (w.lenis) w.lenis.start();
  });

  /* ------------------------------------------------------------ follower ring */
  if (finePointer) {
    var cur = d.createElement('div');
    cur.id = 'rv-cursor';
    cur.setAttribute('aria-hidden', 'true');
    d.body.appendChild(cur);
    var cx = 0, cy = 0, tx = 0, ty = 0, cs = 1, ts = 1;
    w.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; cur.classList.add('on'); });
    d.addEventListener('mouseover', function (e) {
      ts = (e.target.closest && e.target.closest('a,button,input,.go')) ? 1.9 : 1;
    });
    d.documentElement.addEventListener('mouseleave', function () { cur.classList.remove('on'); });
    (function loop() {
      cx += (tx - cx) * 0.18; cy += (ty - cy) * 0.18; cs += (ts - cs) * 0.15;
      cur.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) scale(' + cs.toFixed(3) + ')';
      requestAnimationFrame(loop);
    })();
  }

  /* ------------------------------------------------------- GSAP / ScrollTrigger */
  function splitWords(el) {
    var walker = d.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      if (!n.nodeValue || !n.nodeValue.trim()) return;
      var frag = d.createDocumentFragment();
      n.nodeValue.split(/(\s+)/).forEach(function (p) {
        if (!p) return;
        if (/^\s+$/.test(p)) { frag.appendChild(d.createTextNode(p)); return; }
        var o = d.createElement('span'); o.className = 'rv-w';
        var i = d.createElement('span'); i.className = 'rv-wi';
        i.textContent = p; o.appendChild(i); frag.appendChild(o);
      });
      n.parentNode.replaceChild(frag, n);
    });
  }

  // which content turns into a pinned horizontal track, per page
  function hConfigs() {
    var out = [];
    var secs = [].slice.call(d.querySelectorAll('#dc-root .sec'));
    if (PAGE === 'index') {
      var rows = [].slice.call(d.querySelectorAll('#dc-root .sec > .wrap > .reveal')).filter(function (r) { return r.querySelector('h3'); });
      if (rows.length > 1) out.push({ items: rows, width: 'clamp(320px,36vw,520px)', kind: 'cards' });
    } else if (PAGE === 'team') {
      for (var i = 0; i < secs.length; i++) {
        var rr = [].slice.call(secs[i].querySelectorAll('.row'));
        if (rr.length >= 4) { out.push({ items: rr, width: 'clamp(260px,24vw,360px)', kind: 'cards' }); break; }
      }
    } else if (PAGE === 'how-it-works') {
      secs.forEach(function (s) {
        var its = [].slice.call(s.querySelectorAll('.it'));
        if (its.length >= 5) out.push({ items: its, width: 'clamp(300px,28vw,420px)', kind: 'cards' });
      });
    } else if (PAGE === 'projects') {
      var arts = [].slice.call(d.querySelectorAll('#dc-root .sec article.pc'));
      if (arts.length > 1) out.push({ items: arts, width: 'clamp(320px,80vw,960px)', kind: 'panels' });
    }
    return out;
  }

  // turn a list of existing elements into a pinned, scroll-driven horizontal track
  function buildH(conf, gsap) {
    var items = conf.items, first = items[0];
    var parent = first.parentNode, section = first.closest('.sec');
    if (!section || !parent) return null;
    var saved = [];
    function sv(el) { saved.push([el, el.getAttribute('style')]); }

    var track = d.createElement('div');
    track.setAttribute('data-rv-track', '');
    track.style.cssText = 'display:flex;align-items:stretch;gap:56px;width:max-content;will-change:transform';
    parent.insertBefore(track, first);

    var rail = d.createElement('div');
    rail.style.cssText = 'height:1px;margin-top:36px;background:rgba(237,240,236,.22);position:relative;overflow:hidden';
    var railIn = d.createElement('div');
    railIn.style.cssText = 'position:absolute;left:0;top:0;bottom:0;width:100%;background:#CDBF8E;transform:scaleX(0);transform-origin:0 50%';
    rail.appendChild(railIn);
    parent.insertBefore(rail, track.nextSibling);

    sv(section);
    section.style.cssText += ';min-height:100vh;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box;overflow-x:clip';

    items.forEach(function (it) {
      track.appendChild(it);
      sv(it);
      if (conf.kind === 'cards') {
        it.style.cssText += ';display:flex;flex-direction:column;flex:0 0 auto;gap:18px;width:' + conf.width +
          ';box-sizing:border-box;padding:30px 36px 40px 0;margin:0;border-bottom:0;animation:none';
        [].forEach.call(it.children, function (ch) {
          sv(ch);
          ch.style.setProperty('flex', 'none', 'important');
          ch.style.maxWidth = '100%';
        });
      } else {
        it.style.cssText += ';flex:0 0 auto;width:' + conf.width + ';box-sizing:border-box;animation:none';
      }
    });

    function revert() {
      items.forEach(function (it) { parent.insertBefore(it, track); });
      if (track.parentNode) track.parentNode.removeChild(track);
      if (rail.parentNode) rail.parentNode.removeChild(rail);
      saved.forEach(function (p) {
        if (p[1] === null) p[0].removeAttribute('style'); else p[0].setAttribute('style', p[1]);
      });
    }
    function dist() { return Math.max(0, track.scrollWidth + pageLeft(track) - w.innerWidth + 56); }
    if (dist() < 60) { revert(); return null; }

    var tw = gsap.to(track, {
      x: function () { return -dist(); },
      ease: 'none',
      scrollTrigger: {
        trigger: section, start: 'top top',
        end: function () { return '+=' + dist(); },
        pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: function (self) { railIn.style.transform = 'scaleX(' + self.progress.toFixed(4) + ')'; }
      }
    });
    // cards that start off-screen ease in as they slide into view
    items.forEach(function (it) {
      if (it.getBoundingClientRect().left < w.innerWidth * 0.9) return;
      gsap.from(it, {
        opacity: 0.12, y: 40, duration: 0.9, ease: 'power3.out',
        scrollTrigger: { trigger: it, containerAnimation: tw, start: 'left 92%', toggleActions: 'play none none reverse' }
      });
    });
    return { section: section, revert: revert };
  }

  function initGsap() {
    var gsap = w.gsap, ScrollTrigger = w.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    if (w.lenis) w.lenis.on('scroll', ScrollTrigger.update);

    // 1) horizontal tracks first (pins must exist before triggers that sit below them)
    var hSet = [];
    var mm = gsap.matchMedia();
    mm.add('(min-width: 901px)', function () {
      var hs = [];
      hConfigs().forEach(function (c) {
        try { var h = buildH(c, gsap); if (h) { hs.push(h); hSet.push(h.section); } } catch (e) { console.warn('[rv-fx] hscroll', e); }
      });
      return function () {
        hs.forEach(function (h) {
          h.revert();
          var k = hSet.indexOf(h.section); if (k > -1) hSet.splice(k, 1);
        });
      };
    });

    // 2) masked word-by-word headline reveals
    var targets = [].slice.call(d.querySelectorAll(
      '#dc-root h1, #dc-root h2, #dc-root h3, #dc-root .serif.reveal, #dc-root .go .serif'
    )).filter(function (el) {
      return !el.closest('.hc') && !el.closest('[data-rv-track]') && !el.classList.contains('h-rise') && !el.querySelector('.rv-w');
    });
    targets = targets.filter(function (el) {
      return !targets.some(function (o) { return o !== el && o.contains(el); });
    });
    targets.forEach(function (el) {
      try {
        splitWords(el);
        el.style.animation = 'none';
        gsap.from(el.querySelectorAll('.rv-wi'), {
          yPercent: 118, duration: 1.15, ease: 'power4.out',
          stagger: { each: 0.045 },
          scrollTrigger: { trigger: el, start: 'top 90%', once: true }
        });
      } catch (e) {}
    });

    // 3) hero lifts and fades as you leave it
    var hc = d.querySelector('#dc-root .hc');
    if (hc) {
      gsap.to(hc, {
        yPercent: -14, opacity: 0, ease: 'none',
        scrollTrigger: { trigger: hc, start: 'top top', end: '65% top', scrub: true }
      });
    }

    // 4) certificate tilts into place
    [].forEach.call(d.querySelectorAll('#dc-root img.cert'), function (img) {
      gsap.fromTo(img,
        { rotate: -7, scale: 0.9, y: 70 },
        { rotate: -1.6, scale: 1, y: 0, ease: 'none',
          scrollTrigger: { trigger: img, start: 'top 95%', end: 'top 40%', scrub: true } });
    });

    // 5) velocity skew on (non-pinned) sections
    var secs = [].slice.call(d.querySelectorAll('#dc-root .sec'));
    var sk = 0, lastVal = '';
    gsap.ticker.add(function () {
      var target = gsap.utils.clamp(-1.6, 1.6, velNow() * 0.05);
      sk += (target - sk) * 0.12;
      var val = Math.abs(sk) < 0.005 ? '' : 'skewY(' + sk.toFixed(3) + 'deg)';
      if (val === lastVal) return;
      lastVal = val;
      for (var i = 0; i < secs.length; i++) {
        if (hSet.indexOf(secs[i]) > -1) continue;
        secs[i].style.transform = val;
      }
    });

    w.addEventListener('load', function () { ScrollTrigger.refresh(); });
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { ScrollTrigger.refresh(); });
    setTimeout(function () { ScrollTrigger.refresh(); }, 800);
  }

  /* ------------------------------------------------------------- Three.js */
  var NOISE = [
    'vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}',
    'vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}',
    'vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}',
    'vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}',
    'float snoise(vec3 v){',
    ' const vec2 C=vec2(1.0/6.0,1.0/3.0);',
    ' const vec4 D=vec4(0.0,0.5,1.0,2.0);',
    ' vec3 i=floor(v+dot(v,C.yyy));',
    ' vec3 x0=v-i+dot(i,C.xxx);',
    ' vec3 g=step(x0.yzx,x0.xyz);',
    ' vec3 l=1.0-g;',
    ' vec3 i1=min(g.xyz,l.zxy);',
    ' vec3 i2=max(g.xyz,l.zxy);',
    ' vec3 x1=x0-i1+C.xxx;',
    ' vec3 x2=x0-i2+C.yyy;',
    ' vec3 x3=x0-D.yyy;',
    ' i=mod289(i);',
    ' vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));',
    ' float n_=0.142857142857;',
    ' vec3 ns=n_*D.wyz-D.xzx;',
    ' vec4 j=p-49.0*floor(p*ns.z*ns.z);',
    ' vec4 x_=floor(j*ns.z);',
    ' vec4 y_=floor(j-7.0*x_);',
    ' vec4 x=x_*ns.x+ns.yyyy;',
    ' vec4 y=y_*ns.x+ns.yyyy;',
    ' vec4 h=1.0-abs(x)-abs(y);',
    ' vec4 b0=vec4(x.xy,y.xy);',
    ' vec4 b1=vec4(x.zw,y.zw);',
    ' vec4 s0=floor(b0)*2.0+1.0;',
    ' vec4 s1=floor(b1)*2.0+1.0;',
    ' vec4 sh=-step(h,vec4(0.0));',
    ' vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;',
    ' vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;',
    ' vec3 p0=vec3(a0.xy,h.x);',
    ' vec3 p1=vec3(a0.zw,h.y);',
    ' vec3 p2=vec3(a1.xy,h.z);',
    ' vec3 p3=vec3(a1.zw,h.w);',
    ' vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));',
    ' p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;',
    ' vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);',
    ' m=m*m;',
    ' return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));',
    '}'
  ].join('\n');

  var ORB_VERT = NOISE + '\n' + [
    'uniform float uTime; uniform float uDisp; uniform float uVel;',
    'varying float vH; varying vec3 vN; varying vec3 vView;',
    'void main(){',
    ' vec3 p=position;',
    ' float h=snoise(p*0.9+vec3(0.0,uTime*0.08,uTime*0.05))+snoise(p*2.1-vec3(uTime*0.05))*0.35;',
    ' float spike=snoise(p*3.2+vec3(uTime*0.6))*uVel*0.28;',
    ' vec3 pos=p+normal*(h*uDisp+spike);',
    ' vH=h;',
    ' vN=normalize(normalMatrix*normal);',
    ' vec4 mv=modelViewMatrix*vec4(pos,1.0);',
    ' vView=-mv.xyz;',
    ' gl_Position=projectionMatrix*mv;',
    '}'
  ].join('\n');

  var ORB_FRAG = [
    'uniform vec3 uColor; uniform float uAlpha; uniform float uBands;',
    'varying float vH; varying vec3 vN; varying vec3 vView;',
    'void main(){',
    ' float x=vH*uBands;',
    ' float g=abs(fract(x-0.5)-0.5)/fwidth(x);',
    ' float line=1.0-min(g,1.0);',
    ' float fres=pow(1.0-abs(dot(normalize(vN),normalize(vView))),1.4);',
    ' float a=(line*(0.30+0.70*fres)+fres*0.08)*uAlpha;',
    ' gl_FragColor=vec4(uColor,a);',
    '}'
  ].join('\n');

  var KNOT_VERT = [
    'uniform float uTime; uniform float uVel;',
    'varying vec2 vUv; varying vec3 vN; varying vec3 vView;',
    'void main(){',
    ' vUv=uv;',
    ' vec3 pos=position+normal*sin(uv.x*140.0-uTime*2.0)*0.018*(1.0+uVel*3.5);',
    ' vN=normalize(normalMatrix*normal);',
    ' vec4 mv=modelViewMatrix*vec4(pos,1.0);',
    ' vView=-mv.xyz;',
    ' gl_Position=projectionMatrix*mv;',
    '}'
  ].join('\n');

  var KNOT_FRAG = [
    'uniform vec3 uColor; uniform float uAlpha; uniform float uTime;',
    'varying vec2 vUv; varying vec3 vN; varying vec3 vView;',
    'void main(){',
    ' float x=vUv.x*96.0-uTime*0.9;',
    ' float g=abs(fract(x-0.5)-0.5)/fwidth(x);',
    ' float ring=1.0-min(g,1.0);',
    ' float y=vUv.y*6.0;',
    ' float g2=abs(fract(y-0.5)-0.5)/fwidth(y);',
    ' float len=(1.0-min(g2,1.0))*0.45;',
    ' float fres=pow(1.0-abs(dot(normalize(vN),normalize(vView))),1.3);',
    ' float a=(max(ring,len)*(0.32+0.68*fres)+fres*0.07)*uAlpha;',
    ' gl_FragColor=vec4(uColor,a);',
    '}'
  ].join('\n');

  /* ---- one builder per page: returns { group, scale, tiltZ, update(c), apply(col, alpha, appear) } ---- */

  // home: topographic orb with orbit rings and a satellite
  function buildOrb(T) {
    var g = new T.Group();
    var mat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uDisp: { value: 0.38 }, uVel: { value: 0 }, uBands: { value: 9 },
        uColor: { value: new T.Color(INK) }, uAlpha: { value: 0.6 }
      },
      vertexShader: ORB_VERT, fragmentShader: ORB_FRAG,
      transparent: true, depthWrite: false, side: T.DoubleSide,
      extensions: { derivatives: true }
    });
    g.add(new T.Mesh(new T.SphereGeometry(1.45, isMobile ? 96 : 140, isMobile ? 72 : 100), mat));
    var lm = [];
    function ring(r, tilt, op) {
      var pivot = new T.Object3D();
      pivot.rotation.x = tilt;
      var m = new T.MeshBasicMaterial({ color: INK, transparent: true, opacity: op, depthWrite: false });
      lm.push({ m: m, base: op });
      pivot.add(new T.Mesh(new T.TorusGeometry(r, 0.0045, 8, 200), m));
      g.add(pivot);
      return pivot;
    }
    var p1 = ring(2.15, 1.15, 0.55), p2 = ring(2.65, 0.55, 0.35);
    var satMat = new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.95, depthWrite: false });
    var sat = new T.Mesh(new T.SphereGeometry(0.06, 16, 16), satMat);
    sat.position.x = 2.15;
    p1.add(sat);
    return {
      group: g, scale: 1,
      update: function (c) {
        mat.uniforms.uTime.value = c.time;
        mat.uniforms.uVel.value = c.vel;
        p1.rotation.z += c.dt * 0.55; p2.rotation.z -= c.dt * 0.35;
      },
      apply: function (col, a, ap) {
        mat.uniforms.uColor.value.copy(col);
        mat.uniforms.uAlpha.value = a;
        for (var i = 0; i < lm.length; i++) { lm[i].m.color.copy(col); lm[i].m.opacity = lm[i].base * (a / 0.6); }
        satMat.opacity = 0.95 * ap;
      }
    };
  }

  // team: a constellation of connected builders
  function buildTeam(T, tex) {
    var g = new T.Group(), inner = new T.Group();
    g.add(inner);
    var N = isMobile ? 46 : 80, R = 1.55, P = [];
    for (var i = 0; i < N; i++) {
      var y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(Math.max(0, 1 - y * y)), th = i * 2.39996323;
      var rr = R * (0.86 + Math.random() * 0.26);
      P.push(new T.Vector3(Math.cos(th) * r * rr, y * rr, Math.sin(th) * r * rr));
    }
    var pp = new Float32Array(N * 3);
    P.forEach(function (v, k) { pp[k * 3] = v.x; pp[k * 3 + 1] = v.y; pp[k * 3 + 2] = v.z; });
    var pg = new T.BufferGeometry();
    pg.setAttribute('position', new T.BufferAttribute(pp, 3));
    var pm = new T.PointsMaterial({ size: 0.11, map: tex, color: INK, transparent: true, depthWrite: false, sizeAttenuation: true });
    var lines = [];
    for (var a = 0; a < N; a++) for (var b = a + 1; b < N; b++) {
      if (P[a].distanceTo(P[b]) < R * 0.68) lines.push(P[a].x, P[a].y, P[a].z, P[b].x, P[b].y, P[b].z);
    }
    var lg = new T.BufferGeometry();
    lg.setAttribute('position', new T.Float32BufferAttribute(lines, 3));
    var lm = new T.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.4, depthWrite: false });
    inner.add(new T.Points(pg, pm));
    inner.add(new T.LineSegments(lg, lm));
    return {
      group: g, scale: 1.05,
      update: function (c) {
        inner.rotation.y += c.dt * 0.1;
        inner.rotation.x = Math.sin(c.time * 0.2) * 0.15;
        inner.scale.setScalar(1 + c.vel * 0.3 + Math.sin(c.time * 0.8) * 0.02);
      },
      apply: function (col, a) {
        pm.color.copy(col); pm.opacity = Math.min(1, a * 1.7);
        lm.color.copy(col); lm.opacity = Math.min(0.8, a * 0.75);
      }
    };
  }

  // projects: a knot made of flowing threads
  function buildKnot(T) {
    var mat = new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uVel: { value: 0 }, uColor: { value: new T.Color(INK) }, uAlpha: { value: 0.6 } },
      vertexShader: KNOT_VERT, fragmentShader: KNOT_FRAG,
      transparent: true, depthWrite: false, side: T.DoubleSide,
      extensions: { derivatives: true }
    });
    var knot = new T.Mesh(new T.TorusKnotGeometry(1.0, 0.33, isMobile ? 160 : 240, isMobile ? 20 : 32, 2, 3), mat);
    var g = new T.Group();
    g.add(knot);
    return {
      group: g, scale: 1.15,
      update: function (c) {
        mat.uniforms.uTime.value = c.time;
        mat.uniforms.uVel.value = c.vel;
        knot.rotation.x = c.time * 0.18;
        knot.rotation.y = c.time * 0.12;
      },
      apply: function (col, a) {
        mat.uniforms.uColor.value.copy(col);
        mat.uniforms.uAlpha.value = a * 1.1;
      }
    };
  }

  // guest sessions: a gyroscope of rotating rings
  function buildGyro(T) {
    var g = new T.Group(), rings = [], lm = [];
    var radii = [1.0, 1.4, 1.8, 2.2], outer = null;
    radii.forEach(function (r, i) {
      var piv = new T.Object3D();
      piv.rotation.set(i * 0.7, i * 0.4, i * 0.3);
      var base = 0.55 - i * 0.07;
      var m = new T.MeshBasicMaterial({ color: INK, transparent: true, opacity: base, depthWrite: false });
      lm.push({ m: m, base: base });
      piv.add(new T.Mesh(new T.TorusGeometry(r, 0.0065, 8, 220), m));
      g.add(piv);
      rings.push({ piv: piv, sx: (0.25 + i * 0.12) * (i % 2 ? -1 : 1), sy: (0.18 + i * 0.09) * (i % 2 ? 1 : -1) });
      if (i === radii.length - 1) outer = piv;
    });
    var coreMat = new T.MeshBasicMaterial({ color: INK, wireframe: true, transparent: true, opacity: 0.5, depthWrite: false });
    var core = new T.Mesh(new T.IcosahedronGeometry(0.34, 1), coreMat);
    g.add(core);
    var satMat = new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.95, depthWrite: false });
    var sat = new T.Mesh(new T.SphereGeometry(0.07, 16, 16), satMat);
    sat.position.x = radii[radii.length - 1];
    outer.add(sat);
    return {
      group: g, scale: 1.05,
      update: function (c) {
        var boost = 1 + c.vel * 6;
        for (var i = 0; i < rings.length; i++) {
          rings[i].piv.rotation.x += c.dt * rings[i].sx * boost;
          rings[i].piv.rotation.y += c.dt * rings[i].sy * boost;
        }
        core.rotation.y += c.dt * 0.4; core.rotation.x += c.dt * 0.25;
      },
      apply: function (col, a, ap) {
        for (var i = 0; i < lm.length; i++) { lm[i].m.color.copy(col); lm[i].m.opacity = lm[i].base * (a / 0.6); }
        coreMat.color.copy(col); coreMat.opacity = Math.min(0.8, a * 0.9);
        satMat.opacity = 0.95 * ap;
      }
    };
  }

  // how it works: a rising double helix (idea -> shipped)
  function buildHelix(T, tex) {
    var g = new T.Group(), inner = new T.Group();
    g.add(inner);
    var M = isMobile ? 56 : 96, H = 4.6, R = 0.85, turns = 3.0;
    var A = [], B = [];
    for (var i = 0; i < M; i++) {
      var t = i / (M - 1), ang = t * turns * Math.PI * 2, y = (t - 0.5) * H;
      A.push([Math.cos(ang) * R, y, Math.sin(ang) * R]);
      B.push([Math.cos(ang + Math.PI) * R, y, Math.sin(ang + Math.PI) * R]);
    }
    var pp = [], strands = [], rungs = [];
    for (var k = 0; k < M; k++) {
      pp.push(A[k][0], A[k][1], A[k][2], B[k][0], B[k][1], B[k][2]);
      if (k < M - 1) {
        strands.push(A[k][0], A[k][1], A[k][2], A[k + 1][0], A[k + 1][1], A[k + 1][2]);
        strands.push(B[k][0], B[k][1], B[k][2], B[k + 1][0], B[k + 1][1], B[k + 1][2]);
      }
      if (k % 3 === 0) rungs.push(A[k][0], A[k][1], A[k][2], B[k][0], B[k][1], B[k][2]);
    }
    function geoOf(arr) { var ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); return ge; }
    var pm = new T.PointsMaterial({ size: 0.1, map: tex, color: INK, transparent: true, depthWrite: false, sizeAttenuation: true });
    var sm = new T.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.55, depthWrite: false });
    var rm = new T.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.3, depthWrite: false });
    inner.add(new T.Points(geoOf(pp), pm));
    inner.add(new T.LineSegments(geoOf(strands), sm));
    inner.add(new T.LineSegments(geoOf(rungs), rm));
    return {
      group: g, scale: 0.9, tiltZ: 0.3,
      update: function (c) { inner.rotation.y = c.time * 0.3 + c.spin * 1.2; },
      apply: function (col, a) {
        pm.color.copy(col); pm.opacity = Math.min(1, a * 1.7);
        sm.color.copy(col); sm.opacity = Math.min(0.85, a * 0.95);
        rm.color.copy(col); rm.opacity = Math.min(0.6, a * 0.55);
      }
    };
  }

  // opportunities: notebook pages drifting in space
  function buildNotes(T) {
    var g = new T.Group();
    var n = isMobile ? 9 : 15, w2 = 0.8, h2 = 1.1, arr = [];
    function seg(x1, y1, x2, y2) { arr.push(x1, y1, 0, x2, y2, 0); }
    seg(-w2 / 2, -h2 / 2, w2 / 2, -h2 / 2); seg(w2 / 2, -h2 / 2, w2 / 2, h2 / 2);
    seg(w2 / 2, h2 / 2, -w2 / 2, h2 / 2); seg(-w2 / 2, h2 / 2, -w2 / 2, -h2 / 2);
    [[0.28, 0.56], [0.12, 0.5], [-0.04, 0.56], [-0.2, 0.32]].forEach(function (l) { seg(-0.28, l[0], -0.28 + l[1], l[0]); });
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
    var lineMat = new T.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.5, depthWrite: false });
    var fillMat = new T.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.05, side: T.DoubleSide, depthWrite: false });
    var planeGeo = new T.PlaneGeometry(w2, h2);
    var cards = [];
    for (var i = 0; i < n; i++) {
      var c = new T.Group();
      c.add(new T.LineSegments(geo, lineMat));
      c.add(new T.Mesh(planeGeo, fillMat));
      var ang = i / n * Math.PI * 2 + Math.random() * 0.6, rad = 1.1 + Math.random() * 1.5;
      c.position.set(Math.cos(ang) * rad * 1.15, (Math.random() - 0.5) * 3.2, Math.sin(ang) * rad * 0.9 - 0.4);
      c.rotation.set((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.6);
      g.add(c);
      cards.push({ c: c, ph: Math.random() * 6.28, sp: 0.2 + Math.random() * 0.3, y0: c.position.y, rs: (Math.random() - 0.5) * 0.25 });
    }
    return {
      group: g, scale: 1,
      update: function (c) {
        for (var i = 0; i < cards.length; i++) {
          var k = cards[i];
          k.c.position.y = k.y0 + Math.sin(c.time * k.sp + k.ph) * 0.18;
          k.c.rotation.y += c.dt * k.rs * (1 + c.vel * 8);
        }
      },
      apply: function (col, a) {
        lineMat.color.copy(col); lineMat.opacity = Math.min(0.8, a * 1.1);
        fillMat.color.copy(col); fillMat.opacity = Math.min(0.2, a * 0.14);
      }
    };
  }

  var BUILDERS = {
    'index': buildOrb, 'team': buildTeam, 'projects': buildKnot,
    'guest_sessions': buildGyro, 'how-it-works': buildHelix, 'opportunities': buildNotes
  };

  // object keyframes per section: x as a fraction of the half-width, y in world units
  var KF = [
    { x: 0.62, y: -0.55, s: 1.12, a: 0.65 },  // first section
    { x: 0.58, y: 0.10, s: 0.95, a: 0.55 },
    { x: -0.70, y: 0.00, s: 0.85, a: 0.45 },
    { x: 0.74, y: 0.15, s: 0.70, a: 0.40 },
    { x: 0.50, y: 0.00, s: 1.25, a: 0.60 }
  ];

  function initScene() {
    var THREE = w.THREE;
    var canvas = d.createElement('canvas');
    canvas.id = 'rv-gl';
    canvas.setAttribute('aria-hidden', 'true');
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { return; }
    d.body.appendChild(canvas);
    renderer.setPixelRatio(Math.min(w.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
    renderer.setClearColor(0x000000, 0);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.z = 9;
    var group = new THREE.Group();
    scene.add(group);

    // soft round sprite for points
    var tc = d.createElement('canvas'); tc.width = tc.height = 64;
    var tcx = tc.getContext('2d');
    var grad = tcx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    tcx.fillStyle = grad; tcx.fillRect(0, 0, 64, 64);
    var tex = new THREE.CanvasTexture(tc);

    var obj = (BUILDERS[PAGE] || buildOrb)(THREE, tex);
    group.add(obj.group);

    // gold dust, shared by every page
    var N = isMobile ? 260 : 520;
    var pos = new Float32Array(N * 3);
    for (var i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 20;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 2] = -6 + Math.random() * 9;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var dustMat = new THREE.PointsMaterial({
      size: 0.06, color: GOLD, map: tex,
      transparent: true, opacity: 0.5, depthWrite: false, sizeAttenuation: true
    });
    var dust = new THREE.Points(geo, dustMat);
    scene.add(dust);

    // layout measurement
    var anchors = [], lowerTop = -1e9;
    function measure() {
      var secs = [].slice.call(d.querySelectorAll('#dc-root section'));
      anchors = secs.map(function (s, i) {
        return { y: pageTop(s) + s.offsetHeight / 2, k: KF[i % KF.length] };
      }).sort(function (a, b) { return a.y - b.y; });
      var c = d.querySelector('#dc-root .contours');
      lowerTop = c && c.parentElement ? pageTop(c.parentElement) : -1e9;
    }
    function resize() {
      isMobile = w.innerWidth <= 700;
      renderer.setSize(w.innerWidth, w.innerHeight, false);
      camera.aspect = w.innerWidth / w.innerHeight;
      camera.updateProjectionMatrix();
      measure();
    }
    resize();
    w.addEventListener('resize', resize);
    w.addEventListener('load', measure);
    setTimeout(measure, 900);

    function mixKF(a, b, t) {
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s: a.s + (b.s - a.s) * t, a: a.a + (b.a - a.a) * t };
    }
    function targetAt(c) {
      var A = anchors;
      if (!A.length) return KF[0];
      if (c <= A[0].y) return A[0].k;
      for (var i = 1; i < A.length; i++) {
        if (c <= A[i].y) return mixKF(A[i - 1].k, A[i].k, smooth((c - A[i - 1].y) / (A[i].y - A[i - 1].y)));
      }
      return A[A.length - 1].k;
    }

    var mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    w.addEventListener('pointermove', function (e) {
      mouse.x = e.clientX / w.innerWidth * 2 - 1;
      mouse.y = e.clientY / w.innerHeight * 2 - 1;
    });

    var inkC = new THREE.Color(INK), goldC = new THREE.Color(GOLD), tmp = new THREE.Color();
    var S = null, spin = 0, time = 0, velS = 0, frame = 0;
    var t0 = performance.now(), last = t0;
    var appearDelay = isHome ? 3600 : 300;
    var tanHalf = Math.tan(17.5 * Math.PI / 180) * 9;

    setTimeout(function () { canvas.classList.add('on'); }, appearDelay);

    (function render(now) {
      requestAnimationFrame(render);
      if (d.hidden) { last = now; return; }
      var dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
      if (++frame % 45 === 0) measure();

      var sy = scrollNow(), vel = velNow();
      var tg = targetAt(sy + w.innerHeight * 0.5);
      var mob = w.innerWidth <= 700;
      var goal = { x: mob ? tg.x * 0.4 : tg.x, y: tg.y, s: mob ? tg.s * 0.65 : tg.s, a: mob ? tg.a * 0.5 : tg.a };
      if (!S) S = goal;
      var k = 1 - Math.exp(-dt * 3.2);
      S = { x: S.x + (goal.x - S.x) * k, y: S.y + (goal.y - S.y) * k, s: S.s + (goal.s - S.s) * k, a: S.a + (goal.a - S.a) * k };

      // colour follows the background: ink on the light hero, gold on the green page
      var tint = smooth((sy + w.innerHeight * 0.55 - lowerTop) / 280);
      tmp.copy(inkC).lerp(goldC, tint);
      var dip = 1 - 0.3 * (1 - Math.abs(tint * 2 - 1));
      var appear = smooth((now - t0 - appearDelay) / 1800);

      velS += (Math.min(1, Math.abs(vel) / 45) - velS) * 0.08;
      spin += vel * 0.0012;
      mouse.sx += (mouse.x - mouse.sx) * 0.05;
      mouse.sy += (mouse.y - mouse.sy) * 0.05;

      var halfW = tanHalf * camera.aspect;
      group.position.set(S.x * halfW, S.y, 0);
      group.scale.setScalar(S.s * (obj.scale || 1));
      group.rotation.y = time * 0.12 + spin + mouse.sx * 0.35;
      group.rotation.x = 0.25 + mouse.sy * 0.2 + Math.sin(time * 0.3) * 0.05;
      group.rotation.z = obj.tiltZ || 0;

      obj.update({ time: time, dt: dt, vel: velS, spin: spin });
      obj.apply(tmp, S.a * appear * dip, appear);

      dustMat.color.copy(tmp);
      dustMat.opacity = 0.5 * appear;
      dust.position.y = sy * 0.0009;
      dust.rotation.y = time * 0.01 + mouse.sx * 0.05;

      renderer.render(scene, camera);
    })(performance.now());
  }

  /* -------------------------------------------------------------------- boot */
  var gsapP = load(CDN.gsap).then(function () { return load(CDN.st); }).catch(function () { return null; });
  var threeP = load(CDN.three).catch(function () { return null; });
  Promise.all([readyP, gsapP, threeP]).then(function () {
    try { if (w.gsap && w.ScrollTrigger) initGsap(); } catch (e) { console.warn('[rv-fx] gsap', e); }
    try { if (w.THREE) initScene(); } catch (e) { console.warn('[rv-fx] three', e); }
  });
})();
