/* Resolvyn Labs — the shared notebook (opportunities.html)
   Same Google Apps Script endpoint and payload as the previous site, so
   existing notes keep showing up and new ones land in the same sheet. */
(function () {
  'use strict';
  var doc = document;
  var root = doc.getElementById('notebook'); if (!root) return;
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbxZ03IKMXGSlHQTvVr0YTW-LYMvJjC9qgaZPK9tD86nM-o1IhF7Oo2RSpw4B-glZ6N8eA/exec';
  var KINDS = { opportunity: 'Opportunity', learned: 'Learned this', resource: 'This helped' };

  var state = { filter: 'all', kind: 'opportunity', posts: [], loaded: false, failed: false, sending: false, mine: readMine() };

  var list = root.querySelector('.notes');
  var tabs = [].slice.call(root.querySelectorAll('[data-filter]'));
  var kinds = [].slice.call(root.querySelectorAll('[data-kind]'));
  var compose = root.querySelector('.compose');
  var toggle = root.querySelector('[data-toggle]');
  var form = root.querySelector('form');
  var err = form.querySelector('.status');
  var count = form.querySelector('.count');
  var sendBtn = form.querySelector('button[type="submit"] .lbl');

  function readMine() { try { return JSON.parse(localStorage.getItem('resolvyn_my_posts')) || {}; } catch (e) { return {}; } }
  function saveMine(m) { try { localStorage.setItem('resolvyn_my_posts', JSON.stringify(m)); } catch (e) {} }
  function lastPost() { try { return Number(localStorage.getItem('resolvyn_last_post')) || 0; } catch (e) { return 0; } }
  function hex(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); var o = ''; for (var i = 0; i < a.length; i++) o += ('0' + a[i].toString(16)).slice(-2); return o; }
  function safeUrl(raw) {
    if (!raw) return null;
    var s = String(raw).trim(); if (!s) return null;
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    try { var u = new URL(s); return (u.protocol === 'http:' || u.protocol === 'https:') ? u : null; } catch (e) { return null; }
  }
  function ago(ms) {
    var s = Math.floor((Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    var m = Math.floor(s / 60); if (m < 60) return m + 'm ago';
    var h = Math.floor(m / 60); if (h < 24) return h + 'h ago';
    var d = Math.floor(h / 24); if (d < 30) return d + 'd ago';
    return new Date(ms).toLocaleDateString();
  }
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function render() {
    list.innerHTML = '';
    var visible = state.posts.filter(function (n) { return state.filter === 'all' || n.category === state.filter; });
    var note = '';
    if (!state.loaded) note = 'Loading the notes…';
    else if (state.failed && !state.posts.length) note = 'Could not load the notes right now. Try again in a bit.';
    else if (!visible.length) note = state.posts.length ? 'Nothing under this tab yet.' : 'Nothing on this page yet. Be the first to write something.';
    if (note) { list.appendChild(el('p', 'nb-empty', note)); return; }
    visible.forEach(function (n, i) {
      var card = el('article', 'note ' + (KINDS[n.category] ? n.category : 'opportunity'));
      card.style.animationDelay = Math.min(i, 12) * 45 + 'ms';
      var k = el('div', 'k'); k.appendChild(el('span', '', KINDS[n.category] || KINDS.opportunity));
      card.appendChild(k);
      card.appendChild(el('p', '', n.text));
      var u = safeUrl(n.link);
      if (u) {
        var a = el('a', 'lnk', u.hostname.replace(/^www\./, '') + ' ↗');
        a.href = u.href; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow';
        card.appendChild(a);
      }
      var by = el('div', 'by');
      by.appendChild(el('span', '', n.name + ' · ' + ago(n.time)));
      if (state.mine[n.id]) {
        var tear = el('button', 'tear', 'Tear up'); tear.type = 'button';
        tear.addEventListener('click', function () { tearUp(n); });
        by.appendChild(tear);
      }
      card.appendChild(by);
      list.appendChild(card);
    });
  }

  function load() {
    fetch(ENDPOINT).then(function (r) { return r.json(); }).then(function (d) {
      var server = (d && d.posts) ? d.posts : [];
      var onServer = {}; server.forEach(function (p) { onServer[p.id] = true; });
      var now = Date.now();
      var recent = state.posts.filter(function (p) { return p.local && !onServer[p.id] && now - p.time < 30000; });
      state.posts = recent.concat(server); state.loaded = true; state.failed = false; render();
    }).catch(function () { state.loaded = true; state.failed = true; render(); });
  }

  function tearUp(n) {
    var token = state.mine[n.id] || '';
    var prev = state.posts;
    state.posts = prev.filter(function (x) { return x.id !== n.id; });
    var mine = readMine(); delete mine[n.id]; saveMine(mine); state.mine = mine;
    render();
    fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ action: 'delete', id: n.id, token: token }).toString() })
      .catch(function () { state.posts = prev; render(); say('Could not tear that one up. Try again?'); });
  }

  function say(msg, ok) { err.textContent = msg; err.className = 'status' + (msg ? (ok ? ' ok' : ' err') : ''); }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      state.filter = t.getAttribute('data-filter');
      tabs.forEach(function (x) { x.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
      render();
    });
  });
  kinds.forEach(function (t) {
    t.addEventListener('click', function () {
      state.kind = t.getAttribute('data-kind');
      kinds.forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
    });
  });
  function setOpen(open) {
    compose.classList.toggle('open', open);
    compose.setAttribute('aria-hidden', open ? 'false' : 'true');
    compose.querySelectorAll('input,textarea,button').forEach(function (x) { x.tabIndex = open ? 0 : -1; });
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    var tl = toggle.querySelector('.lbl'), tt = open ? 'Close' : 'New note'; tl.setAttribute('data-text', tt); tl.textContent = tt;
    if (open) setTimeout(function () { form.elements.name.focus(); }, 300);
    say('');
  }
  setOpen(false);
  toggle.addEventListener('click', function () { setOpen(!compose.classList.contains('open')); });
  form.elements.text.addEventListener('input', function () {
    if (form.elements.text.value.length > 280) form.elements.text.value = form.elements.text.value.slice(0, 280);
    count.textContent = form.elements.text.value.length + ' / 280';
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (state.sending) return;
    if (form.elements.website.value) { form.reset(); setOpen(false); return; }
    var name = form.elements.name.value.trim(), text = form.elements.text.value.trim();
    if (!name || !text) { say('Add your name and a note first.'); return; }
    var link = form.elements.link.value.trim();
    if (link) { var u = safeUrl(link); if (!u) { say('That link does not look right. Paste the full address.'); return; } link = u.href; }
    var wait = 60000 - (Date.now() - lastPost());
    if (wait > 0) { say('Hang on, wait ' + Math.ceil(wait / 1000) + ' seconds before the next one.'); return; }
    var id = hex(12), token = hex(16);
    state.sending = true; sendBtn.setAttribute('data-text', 'Pinning…'); sendBtn.textContent = 'Pinning…'; say('');
    var body = new URLSearchParams({ id: id, token: token, name: name, category: state.kind, text: text, link: link, website: '' }).toString();
    fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
      .then(function () {
        var mine = readMine(); mine[id] = token; saveMine(mine); state.mine = mine;
        try { localStorage.setItem('resolvyn_last_post', String(Date.now())); } catch (er) {}
        state.posts = [{ id: id, name: name, category: state.kind, text: text, link: link, time: Date.now(), local: true }].concat(state.posts);
        state.filter = 'all';
        tabs.forEach(function (x) { x.setAttribute('aria-selected', x.getAttribute('data-filter') === 'all' ? 'true' : 'false'); });
        form.reset(); count.textContent = '0 / 280'; setOpen(false); render();
      })
      .catch(function () { say('Something went wrong. Try again in a bit.'); })
      .then(function () { state.sending = false; sendBtn.setAttribute('data-text', 'Pin it up'); sendBtn.textContent = 'Pin it up'; });
  });

  render();
  load();
  setInterval(function () { if (!doc.hidden) load(); }, 45000);
})();
