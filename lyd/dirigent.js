// ===== Musikkdirigent (lyd/dirigent.js) =====
// Én styring for all innspilt musikk på TV-en: lobby + spill.
// - Ingen stille hull: låtene krysstones før stillheten på slutten (lobbyen looper sømløst).
// - Fast låt per spill (stemning): raske spill får den raskeste låten, lure spill den mørkeste.
// - Volum etter fase: lavt mens folk tenker, nesten stille når svaret avsløres, opp på poeng og pall.
// - Siste 10 sekunder: musikken går litt raskere og lysere (stress). Festmodus: høyere.
// - Dukker når elgen snakker og når Djevelelgen tar over. Den gamle synth-melodien tier når låtene spiller.
(function () {
  try {
    // spillets variabler ligger inne i en funksjon; lyd_patch legger dem ut på window.__elg
    function E() { return window.__elg || {}; }
    function isPhone() { try { var m = E().getMode ? E().getMode() : null; if (m) { return m === 'phone'; } } catch (e) {} return /mobil|phone/.test(location.hash) || (!/tv/.test(location.hash) && window.matchMedia('(max-width: 700px)').matches); }
    var MB = window.__musikkBase || '';
    // slutt = sekundet der låtens egen stillhet begynner (målt med ffmpeg silencedetect)
    var TR = { lobby: { f: 'musikk/lobby.mp3', slutt: 141.1 }, jul: { f: 'musikk/julelobby.mp3', slutt: 141.1 }, s1: { f: 'musikk/spill1.mp3', slutt: 126.9 }, s2: { f: 'musikk/spill2.mp3', slutt: 111.1 }, s3: { f: 'musikk/spill3.mp3', slutt: 124.4 },
      js1: { f: 'musikk/jul-spill1.mp3', slutt: 126.9 }, js2: { f: 'musikk/jul-spill2.mp3', slutt: 111.1 }, js3: { f: 'musikk/jul-spill3.mp3', slutt: 124.4 } };
    // s2 = raskest (112 bpm), s3 = mørkest, s1 = lys og jevn
    var GAME = { refleks: 's2', auk: 's2', quiz: 's2', slag: 's2', staf: 's2', svar: 's2', spion: 's3', raad: 's3', bloff: 's3', hvem: 's3', dilem: 's3', tegn: 's1', tid: 's1', est: 's1', skrev: 's1' };
    var ORDER = ['s1', 's2', 's3'];
    var XF = 2.6; // sekunder krysstoning
    var VOL = { lobby: 0.42, tenk: 0.26, stress: 0.32, avslor: 0.11, poeng: 0.40, prat: 0.22, skaal: 0.42 };
    var musV = 1; try { var sv = parseFloat(localStorage.getItem('elgMusV')); if (sv >= 0 && sv <= 1.5) { musV = sv; } } catch (e) {}
    var dipUntil = 0; // musikken «puster» ut et øyeblikk når noe smeller (stempel, klubbe, bang)
    var REV = /reveal|rev$|res$|^asold$|^rshow$|^shshow$|^gallery$|^duel$/;
    var FEST = /^(scores|podium|end|shchamp)$/;
    var julBad = false;
    // Julebord-pakke på: lobbylåten med bjelleklang lagt i takt (musikk/julelobby.mp3, laget med lag_julelobby.py)
    function julOn() { try { var J = E().JUL; return !!(J && J.on) && !julBad; } catch (e) { return false; } }
    function home() { return julOn() ? 'jul' : 'lobby'; }
    function juled(k) { return julOn() ? 'j' + k : k; } // s1 -> js1 når Julebord-pakka er på
    var deck = [mk(), mk()], cur = 0, curKey = null, lastGame = null, rot = {}, primed = false, fails = 0;
    function mk() { var a = new Audio(); a.preload = 'auto'; a.volume = 0; a._v = 0; a._t = 0; a._k = null; a.addEventListener('error', function () { if (/^j/.test(a._k || '')) { julBad = true; } if (a._k) { fails++; a._k = null; } }); try { a.preservesPitch = false; a.mozPreservesPitch = false; a.webkitPreservesPitch = false; } catch (e) {} return a; }
    function gH() { return E().H; }
    function sndOn() { try { if (E().SFX && E().SFX.on) { return E().SFX.on(); } } catch (e) {} try { return localStorage.getItem('elgSnd') !== '0'; } catch (e) { return true; } }
    function talk() { try { var S2 = E().STEMME; return !!(S2 && S2.busy && S2.busy()); } catch (e) { return false; } }
    function fest() { try { return !!(E().FM && E().FM.on); } catch (e) { return false; } }
    var INP0 = ['dpick', 'dguess', 'write', 'vote', 'fwrite', 'fvote', 'draw', 'lie', 'guess', 'wvote', 'wguess', 'sphint', 'spvote', 'spguess', 'tplace', 'eguess', 'rnom', 'rvote', 'rlaw1', 'rlaw2', 'rpow', 'slog', 'svote', 'qsab', 'qask', 'abid', 'swrite', 'sguess', 'sfvote', 'hwrite', 'hguess', 'rplay'];
    function inputPh(p) { try { return (E().INPUT_PH || INP0).indexOf(p) >= 0; } catch (e) { return false; } }
    function wantKey(hh) {
      if (hh.phase === 'lobby') { lastGame = null; return home(); }
      if (hh.phase === 'end') { return home(); } // sluttskjermen får «hjem»-låten, som så glir rett over i lobbyen
      var g = hh.game || '';
      if (g !== lastGame) { lastGame = g; rot[g] = GAME[g] || ORDER[Math.floor(Math.random() * 3)]; if (fest() && rot[g] === 's3') { rot[g] = 's1'; } }
      return juled(rot[g]);
    }
    function level(hh) {
      var p = hh.phase, v;
      if (p === 'lobby') { v = VOL.lobby; }
      else if (/^slurk/.test(p)) { v = VOL.skaal; }
      else if (FEST.test(p)) { v = VOL.poeng; }
      else if (REV.test(p)) { v = VOL.avslor; }
      else if (inputPh(p)) { v = (hh.endsAt && hh.endsAt - Date.now() < 10000 && hh.endsAt > Date.now()) ? VOL.stress : VOL.tenk; }
      else { v = VOL.prat; }
      if (fest() && p !== 'lobby') { v *= 1.25; }
      if (talk()) { v *= 0.32; }
      if (hh.vc && !hh.vc.old) { v *= 0.15; }
      if (Date.now() < dipUntil) { v *= 0.25; }
      return Math.min(0.75, v * musV);
    }
    function rate(hh) {
      if (!inputPh(hh.phase) || !hh.endsAt) { return 1; }
      var left = hh.endsAt - Date.now();
      return left > 10000 || left < 0 ? 1 : left > 5000 ? 1.03 : 1.06;
    }
    function play(a) { try { var p = a.play(); if (p && p.catch) { p.catch(function () {}); } } catch (e) {} }
    function load(a, key, at) { a._k = key; a.src = MB + TR[key].f; a._t = 0; var t0 = at || 0; try { a.currentTime = t0; } catch (e) {} if (t0) { a.addEventListener('loadedmetadata', function f() { a.removeEventListener('loadedmetadata', f); try { if (a._k === key) { a.currentTime = t0 + 0.15; } } catch (e) {} }); } }
    function startOn(key, at) {
      // krysstone til ny låt (eller samme låt fra start, for sømløs loop)
      var nxt = 1 - cur, b = deck[nxt];
      load(b, key, at); b._v = 0; b.volume = 0; play(b);
      cur = nxt; curKey = key;
    }
    function tick() {
      if (isPhone()) { deck.forEach(function (a) { if (!a.paused) { a.pause(); } }); window.MUS_MP3_OK = false; return; }
      var hh = gH(), on = fails < 4 && !!hh && !!hh.phase && sndOn() && !document.hidden;
      var A = deck[cur], B = deck[1 - cur];
      if (on) {
        var key = wantKey(hh);
        // lobby <-> julelobby: samme sted i låten, så bjellene bare glir inn
        var plain = function (k) { return k === 'jul' ? 'lobby' : (k || '').replace(/^j(?=s)/, ''); };
        var same = A._k && !A.paused && key !== curKey && plain(key) === plain(curKey) && A.currentTime < TR[A._k].slutt - XF - 1;
        if (key !== curKey || !A._k) { startOn(key, same ? A.currentTime : 0); A = deck[cur]; B = deck[1 - cur]; }
        else if (A._k && !A.paused && A.currentTime > TR[A._k].slutt - XF) {
          // låten nærmer seg slutten: neste låt (lobbyen looper seg selv)
          var isHome = key === 'lobby' || key === 'jul', base = key.replace(/^j(?=s)/, ''), nk = isHome ? key : ORDER[(ORDER.indexOf(base) + 1) % 3];
          if (!isHome) { rot[lastGame] = nk; nk = juled(nk); }
          startOn(nk); A = deck[cur]; B = deck[1 - cur];
        }
        if (A.paused && A._k) { play(A); }
        A._t = level(hh);
        var r = rate(hh); if (Math.abs((A.playbackRate || 1) - r) > 0.001) { try { A.playbackRate = r; } catch (e) {} }
      } else { A._t = 0; }
      B._t = 0;
      deck.forEach(function (a, i) {
        var up = a._t > a._v, k = i === cur ? (Date.now() < dipUntil ? 0.6 : up ? 0.09 : 0.22) : 0.16;
        a._v += (a._t - a._v) * k; if (Math.abs(a._t - a._v) < 0.004) { a._v = a._t; }
        try { a.volume = Math.max(0, Math.min(1, a._v)); } catch (e) {}
        if (a._v === 0 && !a.paused && (i !== cur || !on)) { a.pause(); }
      });
      var aud = !A.paused && A._v > 0.01;
      if (aud && !tipped && A._v > 0.3) { tipped = true; var seen = false; try { seen = sessionStorage.getItem('elgMusTip') === '1'; sessionStorage.setItem('elgMusTip', '1'); } catch (e) {} if (!seen) { toast('🎵 Musikk: M = av/på · + / − = volum', 4500); } }
      window.LOBBY_MP3_OK = aud && (A._k === 'lobby' || A._k === 'jul');
      window.MUS_MP3_OK = aud;
    }
    setInterval(tick, 120);
    // smell i lydeffektene gir et kort «pust» i musikken, så smellet treffer hardere
    // trommevirvler, rangling og fanfarer får også plass: musikken trekker seg unna mens de varer
    var HIT = { bang: 700, stamp: 450, gavel: 650, thud: 380, clunk: 350, powerdown: 1200, fanfare: 1300, jingle: 2300,
      drum: function (d) { return (d || 1) * 1000 + 350; }, rattle: function (d) { return Math.min(2500, (d || 1.8) * 1000 + 250); } };
    setTimeout(function () { try { var S = E().SFX; if (!S || S.dirHooked) { return; } var p0 = S.play; S.dirHooked = 1; S.play = function (n, a) { if (HIT[n]) { var ms = typeof HIT[n] === 'function' ? HIT[n](a) : HIT[n]; dipUntil = Math.max(dipUntil, Date.now() + ms); } return p0(n, a); }; } catch (e) {} }, 0);
    // Safari: lås opp begge spillerne på første trykk, så krysstoning virker uten nye trykk
    function prime() {
      if (primed) { return; } primed = true;
      deck.forEach(function (a) { if (!a._k) { a.src = MB + TR.s1.f; a.volume = 0; var p = a.play(); if (p && p.then) { p.then(function () { if (!a._k) { a.pause(); } }).catch(function () { primed = false; }); } } });
    }
    ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { window.addEventListener(ev, function () { if (isPhone()) { return; } prime(); var a = deck[cur]; if (a._k && a.paused) { play(a); } }, { passive: true }); });
    // Musikkvolum fra tastaturet på TV-maskinen: M = musikk av/på, + / - = høyere/lavere (lydeffekter og elgen påvirkes ikke)
    var toastEl = null, toastT = 0, lastV = 1, tipped = false;
    function toast(txt, ms) {
      try {
        if (!toastEl) { toastEl = document.createElement('div'); toastEl.setAttribute('role', 'status'); toastEl.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:2147483001;font:700 18px/1 system-ui,-apple-system,sans-serif;color:#1a1230;background:#FFB547;border-radius:999px;padding:12px 20px;box-shadow:0 4px 0 #b97a1c,0 8px 24px rgba(0,0,0,.4);pointer-events:none;transition:opacity .35s;opacity:0'; document.body.appendChild(toastEl); }
        toastEl.textContent = txt; toastEl.style.opacity = '1'; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.style.opacity = '0'; }, ms || 1400);
      } catch (e) {}
    }
    function setMus(v) { musV = Math.max(0, Math.min(1.5, Math.round(v * 4) / 4)); try { localStorage.setItem('elgMusV', String(musV)); } catch (e) {} toast(musV === 0 ? '🎵 Musikk av (trykk M)' : '🎵 Musikk ' + Math.round(musV * 100) + ' %'); }
    window.addEventListener('keydown', function (e) {
      try {
        if (isPhone() || e.metaKey || e.ctrlKey || e.altKey) { return; }
        var t = e.target, tag = t && t.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || (t && t.isContentEditable)) { return; }
        if (e.key === 'm' || e.key === 'M') { if (musV > 0) { lastV = musV; setMus(0); } else { setMus(lastV || 1); } }
        else if (e.key === '+' || e.key === '=') { setMus(musV + 0.25); }
        else if (e.key === '-' || e.key === '_') { setMus(musV - 0.25); }
      } catch (x) {}
    });
    window.__dirigent = { deck: deck, TR: TR, GAME: GAME, cur: function () { return deck[cur]; }, key: function () { return curKey; }, musV: function () { return musV; }, setMus: setMus };
  } catch (e) {}
})();
