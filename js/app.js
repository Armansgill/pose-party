/* Pose Party - game logic. No build step, no dependencies. */
(() => {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  // ---------------- saved data ----------------
  const KEY = 'pose-party-v1';
  const fresh = () => ({
    name: '', friend: '', welcomed: false,
    settings: { music: true, voice: true, timer: true, warmup: true },
    look: { skin: '#f2c4a2', hair: '#5b3a29', leo: '#ff5fa2', style: 'sticker', useArt: true },
    level: 'mix', stats: {}, history: [], learning: [], golds: {}, lastWarm: '', routines: 0,
  });
  let data = fresh();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw) {
      data = Object.assign(fresh(), raw, {
        settings: Object.assign(fresh().settings, raw.settings || {}),
        look: Object.assign(fresh().look, raw.look || {}),
      });
    }
  } catch (e) { /* start fresh */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage full or blocked */ } };

  function applyLook() {
    const s = document.documentElement.style;
    s.setProperty('--skin', data.look.skin);
    s.setProperty('--hair', data.look.hair);
    s.setProperty('--leo', data.look.leo);
    FIG.style = data.look.style;
    FIG.useArt = data.look.useArt !== false;
  }
  applyLook();

  const doneCount = id => (data.stats[id] && data.stats[id].done) || 0;
  const tierOf = n => (n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0);
  const TIER_NAMES = ['', 'Bronze', 'Silver', 'Gold'];
  const collectedIn = lv => POSES.filter(p => p.level === lv && doneCount(p.id) > 0).length;
  // The hold grows by 2 seconds each time she completes a pose, but every pose has a top limit:
  // short strength holds (handstand, L-sit) stop 4 seconds above their start, the rest 8 seconds above.
  const holdCap = p => p.secs + (p.secs <= 6 ? 4 : 8);
  const holdSecs = p => Math.min(p.secs + doneCount(p.id) * 2, holdCap(p));

  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function streak() {
    const days = new Set(data.history.filter(h => h.ok).map(h => dayKey(h.t)));
    const d = new Date();
    if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  // ---------------- sound ----------------
  let ctx = null;
  const music = $('#music');
  const MUSIC_VOL = 0.28;
  music.volume = MUSIC_VOL;
  function unlockAudio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    syncMusic();
  }
  function syncMusic() {
    if (data.settings.music && !document.hidden) music.play().catch(() => {});
    else music.pause();
  }
  document.addEventListener('visibilitychange', syncMusic);

  function tone(freq, dur, type, gain, when, slideTo) {
    if (!ctx) return;
    const t = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function swish(when, dur) {
    if (!ctx) return;
    const t = ctx.currentTime + (when || 0), d = dur || 0.16;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * d), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2600, t + d);
    const g = ctx.createGain(); g.gain.value = 0.16;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t);
  }
  const sfx = {
    tap: () => tone(520, 0.09, 'sine', 0.14),
    shuffle: () => { for (let i = 0; i < 7; i++) swish(i * 0.17, 0.14); },
    deal: i => swish(i * 0.09, 0.12),
    flip: () => { swish(0, 0.2); tone(392, 0.2, 'sine', 0.13, 0.05, 784); },
    tick: () => tone(587, 0.14, 'sine', 0.18),
    go: () => { tone(784, 0.32, 'sine', 0.18); tone(1175, 0.32, 'sine', 0.1, 0.03); },
    beat: () => tone(440, 0.07, 'sine', 0.06),
    last: () => tone(698, 0.15, 'sine', 0.17),
    win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'sine', 0.17, i * 0.11)); tone(1319, 0.7, 'sine', 0.12, 0.46); },
    gold: () => { [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone(f, 0.4, 'sine', 0.11, i * 0.07)); },
    skip: () => tone(330, 0.22, 'sine', 0.11, 0, 247),
  };

  const SAY = {
    ready: 'Get ready!', hold: 'Hold it!', win1: 'Amazing!', win2: 'You did it!', win3: 'Superstar!', sticker: 'New sticker!',
    gold: 'Golden card!', warmup: 'Warm up time!', jacks: 'Jumping jacks!', circles: 'Arm circles!', toes: 'Toe touches!',
    march: 'March on the spot!', routine: 'Routine complete!', next: 'Next pose!', turn: 'Your turn!', winner: 'We have a winner!', learned: 'You learned it!',
  };
  POSES.forEach(p => { SAY[p.id] = p.name + '!'; });
  let voiceEl = null;
  // Plays the recorded voice line. Falls back to the tablet's own speech if the file is missing.
  function say(id) {
    return new Promise(resolve => {
      if (!data.settings.voice) return resolve();
      let finished = false;
      const end = () => { if (finished) return; finished = true; music.volume = MUSIC_VOL; resolve(); };
      const fallback = () => {
        if (!('speechSynthesis' in window)) return end();
        try {
          const u = new SpeechSynthesisUtterance(SAY[id] || id);
          u.rate = 1; u.pitch = 1.2; u.onend = end; u.onerror = end;
          speechSynthesis.cancel(); speechSynthesis.speak(u);
        } catch (e) { end(); }
      };
      if (voiceEl) { voiceEl.pause(); voiceEl = null; }
      music.volume = 0.09;
      const a = new Audio('audio/voice/' + id + '.mp3');
      voiceEl = a;
      a.onended = end;
      a.onerror = fallback;
      a.play().catch(fallback);
      setTimeout(end, 3500);
    });
  }

  // ---------------- screens ----------------
  let current = 'home';
  let runToken = 0; // bumping this cancels whatever is running
  let mode = { type: 'solo' };
  function show(name) {
    current = name;
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
    if (name === 'home') renderHome();
    if (name === 'album') renderAlbum();
    if (name === 'home' || name === 'album') releaseWake();
  }
  $$('[data-go]').forEach(b => b.addEventListener('click', () => { runToken++; mode = { type: 'solo' }; sfx.tap(); show(b.dataset.go); }));

  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* not allowed */ } }
  function releaseWake() { if (wake) { wake.release().catch(() => {}); wake = null; } }

  let toastTimer = null;
  function toast(text) {
    const el = $('#toast');
    el.textContent = text; el.hidden = false;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
  }

  function buttons(box, list) {
    box.innerHTML = '';
    list.forEach(a => {
      const b = document.createElement('button');
      b.className = 'btn ' + a.cls;
      b.textContent = a.label;
      b.addEventListener('click', () => { unlockAudio(); sfx.tap(); a.fn(); });
      box.appendChild(b);
    });
  }

  // ---------------- home ----------------
  let heroTimer = null, heroIdx = 0;
  function renderHome() {
    $('#hello').textContent = data.name ? 'Hello, ' + data.name + '!' : 'Hello, gymnast!';
    $('#stat-streak').textContent = streak();
    $('#stat-stickers').textContent = POSES.filter(p => doneCount(p.id) > 0).length + '/' + POSES.length;
    $('#stat-total').textContent = data.history.filter(h => h.ok).length;
    $$('#levels button').forEach(b => b.classList.toggle('active', String(data.level) === b.dataset.level));
    const el = $('#hero-figure');
    const heroes = ['star', 'arabesque', 'tree', 'lunge', 'vsit', 'ybalance', 'straddle'];
    const draw = () => { el.innerHTML = poseFigure(POSE_BY_ID[heroes[heroIdx % heroes.length]]); };
    draw();
    clearInterval(heroTimer);
    heroTimer = setInterval(() => {
      if (current !== 'home') return;
      el.style.opacity = 0;
      setTimeout(() => { heroIdx++; draw(); el.style.opacity = 1; }, 350);
    }, 2800);
  }

  // ---------------- cards ----------------
  function cardFaceHTML(p, opts) {
    const o = opts || {};
    return `<div class="cardface ${LEVELS[p.level].cls} ${o.gold ? 'gold' : ''}">
      <div class="art">${poseFigure(p)}</div>
      <div class="cap"><b>${esc(p.name)}</b><span class="badge">${o.gold ? '\u2605 Gold card' : LEVELS[p.level].name}</span>
        ${o.tip ? `<div class="tip">${esc(p.tip)}</div>` : ''}
        ${o.tip && p.mat ? '<div class="mat">Clear space + soft mat</div>' : ''}
      </div></div>`;
  }

  function pickHand(n) {
    const pool = POSES.filter(p => data.level === 'mix' || p.level === Number(data.level));
    const last = data.history.length ? data.history[data.history.length - 1].id : null;
    // Weighted shuffle: poses she has not collected yet come up more often.
    const bag = pool.filter(p => p.id !== last).map(p => ({ p, k: Math.pow(Math.random(), 1 / (doneCount(p.id) === 0 ? 3 : 1)) }));
    bag.sort((a, b) => b.k - a.k);
    return bag.slice(0, n).map(b => b.p);
  }

  function layout(n) {
    const table = $('#table');
    const W = table.clientWidth, H = table.clientHeight;
    const rows = W >= H * 1.15 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)];
    const gap = Math.max(10, W * 0.018);
    const perRow = Math.max(...rows);
    let cw = (W - gap * (perRow + 1)) / perRow;
    let ch = cw * 1.4;
    const maxH = (H - gap * (rows.length + 1)) / rows.length;
    if (ch > maxH) { ch = maxH; cw = ch / 1.4; }
    cw = Math.min(cw, 250); ch = cw * 1.4;
    const slots = [];
    const totalH = rows.length * ch + (rows.length - 1) * gap;
    rows.forEach((count, r) => {
      const rowW = count * cw + (count - 1) * gap;
      for (let i = 0; i < count; i++) slots.push({ x: (W - rowW) / 2 + i * (cw + gap), y: (H - totalH) / 2 + r * (ch + gap) });
    });
    return { W, H, cw, ch, slots };
  }

  // Shuffles the hand and lays it out face down. Returns null if the player left the table.
  async function dealCards(hand, token) {
    const alive = () => token === runToken;
    show('table');
    keepAwake();
    const table = $('#table');
    table.innerHTML = '';
    $('#table-foot').innerHTML = '';
    $('#table-title').textContent = 'Shuffling...';
    await sleep(320); // let the screen appear so sizes are right
    if (!alive()) return null;
    const L = layout(hand.length);
    const cx = (L.W - L.cw) / 2, cy = (L.H - L.ch) / 2;
    const cards = hand.map((h, i) => {
      const el = document.createElement('div');
      el.className = 'card fast';
      el.style.setProperty('--cw', L.cw + 'px');
      el.style.setProperty('--ch', L.ch + 'px');
      el.style.setProperty('--x', cx + 'px');
      el.style.setProperty('--y', (cy - i * 3) + 'px');
      el.style.setProperty('--r', rand(-3, 3) + 'deg');
      el.style.setProperty('--d', (i * 0.35) + 's');
      el.style.zIndex = i;
      el.innerHTML = `<div class="card-inner"><div class="face back"></div><div class="face front">${cardFaceHTML(h.p, { gold: h.gold })}</div></div>`;
      table.appendChild(el);
      return { el, p: h.p, gold: h.gold };
    });
    await sleep(250);
    if (!alive()) return null;

    // riffle: cards slide out to the sides and back, swapping order
    sfx.shuffle();
    const spread = Math.min(L.cw * 0.75, L.W / 2 - L.cw / 2 - 8);
    for (let round = 0; round < 4; round++) {
      cards.forEach((c, i) => {
        const side = (i + round) % 2 ? 1 : -1;
        c.el.style.setProperty('--x', (cx + side * spread * rand(0.7, 1)) + 'px');
        c.el.style.setProperty('--r', (side * rand(6, 14)) + 'deg');
      });
      await sleep(160);
      if (!alive()) return null;
      cards.forEach(c => {
        c.el.style.zIndex = Math.floor(rand(0, 10));
        c.el.style.setProperty('--x', cx + 'px');
        c.el.style.setProperty('--r', rand(-4, 4) + 'deg');
      });
      await sleep(170);
      if (!alive()) return null;
    }

    // deal out to the table
    const order = cards.map((_, i) => i).sort(() => Math.random() - 0.5);
    cards.forEach(c => c.el.classList.remove('fast'));
    for (let i = 0; i < cards.length; i++) {
      const c = cards[order[i]], s = L.slots[i];
      sfx.deal(0);
      c.el.style.zIndex = 20 + i;
      c.el.style.setProperty('--x', s.x + 'px');
      c.el.style.setProperty('--y', s.y + 'px');
      c.el.style.setProperty('--r', rand(-2.5, 2.5) + 'deg');
      await sleep(110);
      if (!alive()) return null;
    }
    await sleep(450);
    if (!alive()) return null;
    return { cards, L, cx, cy };
  }

  // One card round: used on her own and for each turn when playing with a friend.
  async function startRound() {
    if (mode.type !== 'friend') mode = { type: 'solo' };
    const token = ++runToken;
    const alive = () => token === runToken;
    const hand = pickHand(5).map(p => ({ p, gold: false }));
    if (Math.random() < 0.15) pick(hand).gold = true; // a rare gold card hides in the hand
    const t = await dealCards(hand, token);
    if (!t) return;
    const { cards, L, cx, cy } = t;
    $('#table-title').textContent = mode.type === 'friend' ? mode.names[mode.turn % 2] + ', pick a card!' : 'Pick a card!';
    let chosen = false;
    cards.forEach(c => {
      c.el.classList.add('wiggle');
      c.el.addEventListener('click', async () => {
        if (chosen || !alive()) return;
        chosen = true;
        $('#table-title').textContent = '';
        cards.forEach(o => { o.el.classList.remove('wiggle'); if (o !== c) o.el.classList.add('gone'); });
        const s = Math.min((L.H * 0.92) / L.ch, (L.W * 0.9) / L.cw, 1.9);
        c.el.style.zIndex = 99;
        c.el.style.setProperty('--x', cx + 'px');
        c.el.style.setProperty('--y', cy + 'px');
        c.el.style.setProperty('--r', '0deg');
        c.el.style.setProperty('--s', s);
        await sleep(380);
        if (!alive()) return;
        sfx.flip();
        c.el.classList.add('flipped');
        await sleep(900);
        if (!alive()) return;
        if (c.gold) {
          $('#table-title').textContent = 'A gold card!';
          sfx.gold(); confetti(24);
          await say('gold');
          if (!alive()) return;
          await sleep(300);
          if (!alive()) return;
        }
        beginPose(c.p, token, poseOptions(c.p, c.gold));
      }, { once: true });
    });
  }

  // ---------------- warm-up ----------------
  const WARM = [
    { id: 'jacks', name: 'Jumping jacks', hint: 'Jump your feet out and reach up high.', a: WARM_POSES.stand, b: POSE_BY_ID.star, ms: 450 },
    { id: 'circles', name: 'Arm circles', hint: 'Big slow circles with straight arms.', a: WARM_POSES.armsSide, b: WARM_POSES.armsUp, ms: 750 },
    { id: 'toes', name: 'Toe touches', hint: 'Reach up tall, then fold down to your toes.', a: WARM_POSES.reach, b: WARM_POSES.fold, ms: 1500 },
    { id: 'march', name: 'March on the spot', hint: 'Lift your knees high and swing your arms.', a: WARM_POSES.marchL, b: WARM_POSES.marchR, ms: 450 },
  ];
  const WARM_SECS = 15;
  let warmSkip = null;
  $('#btn-warm-skip').addEventListener('click', () => { sfx.tap(); if (warmSkip) warmSkip(); });
  const needsWarm = poses => data.settings.warmup && data.lastWarm !== dayKey(Date.now()) && poses.some(p => p.level >= 2);

  // One minute of easy moves. Resolves true when finished or skipped, false if the player went home.
  function runWarm(token) {
    return new Promise(resolve => {
      const alive = () => token === runToken;
      let skipped = false;
      const end = ok => { warmSkip = null; if (ok) { data.lastWarm = dayKey(Date.now()); save(); } resolve(ok); };
      warmSkip = () => { skipped = true; };
      show('warm');
      keepAwake();
      (async () => {
        say('warmup');
        $('#warm-name').textContent = 'Get your body ready';
        $('#warm-hint').textContent = 'One minute of easy moves before the tricky poses.';
        $('#warm-num').textContent = '';
        $('#warm-bar').style.width = '0%';
        $('#warm-fig').innerHTML = poseFigure(WARM_POSES.stand);
        for (let t = 0; t < 22; t++) { await sleep(100); if (!alive()) return end(false); if (skipped) return end(true); }
        const total = WARM.length * WARM_SECS * 1000, t0 = performance.now();
        for (let i = 0; i < WARM.length; i++) {
          const m = WARM[i], start = performance.now();
          $('#warm-name').textContent = m.name;
          $('#warm-hint').textContent = m.hint;
          say(m.id);
          let frame = -1, shown = -1;
          while (performance.now() - start < WARM_SECS * 1000) {
            if (!alive()) return end(false);
            if (skipped) return end(true);
            const el = performance.now() - start;
            const f = Math.floor(el / m.ms) % 2;
            if (f !== frame) { frame = f; $('#warm-fig').innerHTML = poseFigure(f ? m.b : m.a); }
            const n = Math.ceil(WARM_SECS - el / 1000);
            if (n !== shown) { shown = n; $('#warm-num').textContent = n; if (n <= 3) sfx.last(); }
            $('#warm-bar').style.width = Math.min(100, (performance.now() - t0) / total * 100) + '%';
            await sleep(50);
          }
        }
        sfx.go();
        end(true);
      })();
    });
  }

  async function beginPose(p, token, o) {
    if (needsWarm([p])) {
      const ok = await runWarm(token);
      if (!ok || token !== runToken) return;
    }
    runPose(p, token, o);
  }

  // ---------------- pose round ----------------
  const RING = 326.7;
  const setRing = frac => { $('#ring').style.strokeDashoffset = RING * (1 - Math.max(0, Math.min(1, frac))); };
  function setNum(n) {
    const el = $('#timer-num');
    el.textContent = n;
    el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
  }
  const actions = list => buttons($('#pose-actions'), list);
  const HOLD_LINES = ['Keep going, you have got this!', 'Stay strong and smile!', 'Point those toes!', 'Squeeze tight and breathe!', 'Nice and steady!'];

  function addLearning(p) {
    if (!data.learning.includes(p.id)) { data.learning.push(p.id); save(); }
  }

  // What the buttons do depends on how she is playing.
  function poseOptions(p, gold) {
    if (mode.type === 'friend') {
      const who = mode.turn % 2, name = mode.names[who];
      const pass = () => { runToken++; sfx.skip(); mode.turn++; friendTurn(); };
      return {
        gold, tag: name, counts: who === 0, skipLabel: 'Pass this turn', onSkip: pass,
        onCant: () => { if (who === 0) addLearning(p); pass(); },
        onDone: () => {
          const pts = p.level * (gold ? 2 : 1);
          mode.scores[who] += pts; mode.turn++;
          $('#pose-msg').textContent = '+' + plural(pts, 'point') + ' for ' + name + '!';
          actions([{ label: mode.turn >= mode.total ? 'See who won' : 'Next turn', cls: 'btn-primary btn-xl', fn: () => { runToken++; friendTurn(); } }]);
        },
      };
    }
    return {
      gold, tag: gold ? '\u2605 Gold card' : '', skipLabel: 'Pick a different card',
      onSkip: () => { runToken++; sfx.skip(); record(p, 0, false); startRound(); },
      onCant: () => { runToken++; sfx.skip(); addLearning(p); toast('Saved to your Learning list. Here are new cards!'); startRound(); },
      onDone: () => actions([
        { label: 'Next card', cls: 'btn-primary btn-xl', fn: startRound },
        { label: 'See my album', cls: 'btn-soft', fn: () => { runToken++; show('album'); } },
      ]),
    };
  }

  async function runPose(p, token, o) {
    const alive = () => token === runToken;
    const secs = o.secs || holdSecs(p);
    const timer = $('#timer');
    $('#bigcard').innerHTML = cardFaceHTML(p, { tip: true, gold: o.gold });
    $('#bigcard').style.animation = 'none'; void $('#bigcard').offsetWidth; $('#bigcard').style.animation = '';
    $('#pose-phase').textContent = 'Your pose';
    $('#pose-tag').textContent = o.tag || '';
    $('#pose-tag').hidden = !o.tag;
    $('#pose-msg').textContent = 'Find your space and get into position.';
    timer.className = 'timer ready';
    $('#timer-label').textContent = 'get ready';
    $('#timer-num').textContent = '3';
    setRing(1);
    show('pose');
    keepAwake();

    const again = () => runPose(p, ++runToken, Object.assign({}, o, { quiet: true }));
    const howBtn = { label: 'How to do it', cls: 'btn-soft', fn: () => { if (alive()) { runToken++; howTo(p, again); } } };
    const cantBtn = { label: "I can't do this yet", cls: 'btn-ghost', fn: () => { if (alive()) o.onCant(); } };
    const skipBtn = o.onSkip ? [{ label: o.skipLabel, cls: 'btn-ghost', fn: () => { if (alive()) o.onSkip(); } }] : [];

    timer.hidden = !data.settings.timer;
    if (!data.settings.timer) {
      // No timer: she does the pose in her own time and taps when she has done it.
      $('#pose-msg').textContent = 'Do the pose, then tap the button!';
      actions([{ label: 'I did it!', cls: 'btn-primary btn-xl', fn: () => { if (alive()) { runToken++; finish(p, 0, o); } } }, howBtn, cantBtn].concat(skipBtn));
      if (!o.quiet) say(p.id);
      return;
    }
    actions([howBtn, cantBtn].concat(skipBtn));
    if (!o.quiet) {
      await say(p.id);
      if (!alive()) return;
      await sleep(500);
      if (!alive()) return;
    }
    say('ready');
    await sleep(1100);
    if (!alive()) return;

    // 3, 2, 1 - starts by itself
    for (let n = 3; n >= 1; n--) {
      setNum(n); setRing(n / 3); sfx.tick();
      await sleep(1000);
      if (!alive()) return;
    }

    // hold
    sfx.go();
    say('hold');
    timer.className = 'timer';
    $('#pose-phase').textContent = 'Hold it!';
    $('#timer-label').textContent = 'seconds';
    $('#pose-msg').textContent = pick(HOLD_LINES);
    actions([{ label: 'Start again', cls: 'btn-soft', fn: () => { if (alive()) again(); } }, cantBtn]);
    await hold(p, token, secs, o);
  }

  function hold(p, token, secs, o) {
    return new Promise(resolve => {
      const endAt = performance.now() + secs * 1000;
      let shown = -1;
      setNum(secs); setRing(1);
      const iv = setInterval(() => {
        if (token !== runToken) { clearInterval(iv); return resolve(); }
        const left = Math.max(0, endAt - performance.now());
        setRing(left / (secs * 1000));
        const n = Math.ceil(left / 1000);
        if (n !== shown) {
          shown = n;
          if (n > 0) { setNum(n); if (n <= 3) sfx.last(); else sfx.beat(); }
        }
        if (left <= 0) { clearInterval(iv); finish(p, secs, o); resolve(); }
      }, 50);
    });
  }

  function record(p, secs, ok, gold) {
    const h = { id: p.id, t: Date.now(), secs, ok };
    if (gold) h.g = 1;
    data.history.push(h);
    if (data.history.length > 600) data.history = data.history.slice(-600);
    if (ok) {
      const s = data.stats[p.id] || (data.stats[p.id] = { done: 0, best: 0 });
      s.done++; s.best = Math.max(s.best, secs);
      if (gold) data.golds[p.id] = (data.golds[p.id] || 0) + 1;
    }
    save();
  }

  function finish(p, secs, o) {
    const counts = o.counts !== false; // a friend's turn does not go into her album
    const before = doneCount(p.id), tierBefore = tierOf(before);
    let learned = false;
    if (counts) {
      record(p, secs, true, o.gold);
      const i = data.learning.indexOf(p.id);
      if (i >= 0) { data.learning.splice(i, 1); learned = true; save(); }
    }
    const tierNow = tierOf(before + 1);
    const timer = $('#timer');
    timer.hidden = false;
    timer.className = 'timer done';
    setRing(1);
    $('#timer-num').textContent = '\u2605';
    $('#timer-label').textContent = 'done';
    $('#pose-phase').textContent = 'You did it!';
    sfx.win();
    confetti();
    let msg, line;
    if (!counts) { msg = 'Great ' + p.name + '!'; line = pick(['win1', 'win2']); }
    else if (learned) { msg = 'You learned the ' + p.name + '! It is off your Learning list.'; line = 'learned'; }
    else if (o.gold) { msg = 'Golden sticker for ' + p.name + '!'; line = 'win3'; }
    else if (before === 0) { msg = 'New sticker for your album: ' + p.name + '!'; line = 'sticker'; }
    else if (tierNow > tierBefore) { msg = p.name + ' is now a ' + TIER_NAMES[tierNow] + ' sticker!'; line = 'win3'; }
    else { msg = secs ? 'You held ' + p.name + ' for ' + secs + ' seconds!' : 'You did the ' + p.name + '!'; line = pick(['win1', 'win2']); }
    if (counts && secs && !o.secs && holdSecs(p) > secs) msg += ' Next time: ' + holdSecs(p) + ' seconds.';
    $('#pose-msg').textContent = msg;
    if (!o.silentWin) say(line);
    actions([]);
    o.onDone();
  }

  function confetti(count) {
    const box = $('#confetti');
    const colors = ['#f0739f', '#f6c453', '#c9b3ee', '#8fd1b0', '#ffb59a', '#ffffff'];
    for (let i = 0; i < (count || 60); i++) {
      const c = document.createElement('i');
      c.style.left = rand(0, 100) + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.setProperty('--dx', rand(-120, 120) + 'px');
      c.style.setProperty('--rot', rand(360, 1080) + 'deg');
      c.style.animationDuration = rand(1.8, 3.4) + 's';
      c.style.animationDelay = rand(0, 0.5) + 's';
      if (i % 3 === 0) c.style.borderRadius = '50%';
      box.appendChild(c);
      setTimeout(() => c.remove(), 4200);
    }
  }

  // ---------------- info sheet: how-to and sticker detail ----------------
  let infoClose = null;
  function openInfo(html, onClose) {
    $('#info-body').innerHTML = html;
    $('#modal-info').hidden = false;
    infoClose = onClose || null;
  }
  function closeInfo() {
    if ($('#modal-info').hidden) return;
    $('#modal-info').hidden = true;
    const fn = infoClose; infoClose = null;
    if (fn) fn();
  }
  $('#modal-info').addEventListener('click', e => { if (e.target.id === 'modal-info') closeInfo(); });
  const tipsHTML = p => `<ol class="tips">${(TIPS[p.id] || [p.tip]).map(t => '<li>' + esc(t) + '</li>').join('')}</ol>` +
    (p.mat ? '<p class="safety">Use a soft mat and a clear space. Ask a grown-up to watch the tricky ones.</p>' : '');

  function howTo(p, onClose) {
    openInfo(`<div class="info-row"><div class="info-fig ${LEVELS[p.level].cls}"><div class="art">${poseFigure(p)}</div></div>
      <div class="info-text"><h3>${esc(p.name)}</h3>${tipsHTML(p)}</div></div>
      <button class="btn btn-primary btn-xl" id="btn-info-close">Got it!</button>`, onClose);
    $('#btn-info-close').addEventListener('click', () => { sfx.tap(); closeInfo(); });
  }

  function stickerDetail(p) {
    const n = doneCount(p.id), t = tierOf(n), g = data.golds[p.id] || 0;
    const left = (t === 1 ? 3 : 5) - n;
    const next = t === 3 ? 'Gold medal! You have mastered this one.'
      : n === 0 ? 'Find this card and do the pose to win its sticker.'
      : 'Do it ' + left + ' more time' + (left === 1 ? '' : 's') + ' for ' + TIER_NAMES[t + 1] + '.';
    const best = n && data.stats[p.id].best ? ' Longest hold: ' + data.stats[p.id].best + ' seconds.' : '';
    openInfo(`<div class="info-row"><div class="info-fig ${LEVELS[p.level].cls} ${g ? 'gold' : ''}"><div class="art">${poseFigure(p)}</div></div>
      <div class="info-text"><h3>${esc(p.name)}</h3>${tipsHTML(p)}
      <p>${n ? 'Done ' + plural(n, 'time') + '.' + best : ''} ${next}${g ? ' Found as a gold card ' + plural(g, 'time') + '!' : ''}</p></div></div>
      <div class="sheet-actions"><button class="btn btn-soft" id="btn-info-try">Try it now</button><button class="btn btn-primary" id="btn-info-close">Close</button></div>`);
    $('#btn-info-close').addEventListener('click', () => { sfx.tap(); closeInfo(); });
    $('#btn-info-try').addEventListener('click', () => { sfx.tap(); closeInfo(); startSingle(p); });
    if (n) say(p.id);
  }

  // Practise one chosen pose (from the album or the Learning list).
  function startSingle(p) {
    mode = { type: 'solo' };
    const token = ++runToken;
    beginPose(p, token, poseOptions(p, false));
  }

  // ---------------- stage: big messages between turns ----------------
  function stage(o) {
    $('#stage-small').textContent = o.small || '';
    $('#stage-title').textContent = o.title;
    $('#stage-sub').textContent = o.sub || '';
    $('#stage-body').innerHTML = o.body || '';
    buttons($('#stage-actions'), o.actions || []);
    show('stage');
  }
  const stripHTML = list => '<div class="strip">' + list.map((p, i) =>
    `<div class="strip-card ${LEVELS[p.level].cls}"><span class="pick-num">${i + 1}</span><div class="art">${poseFigure(p)}</div><b>${esc(p.name)}</b></div>`).join('') + '</div>';

  // ---------------- routine mode ----------------
  async function startRoutine() {
    mode = { type: 'routine', n: 3, picks: [] };
    const m = mode;
    const token = ++runToken;
    const alive = () => token === runToken;
    const t = await dealCards(pickHand(6).map(p => ({ p, gold: false })), token);
    if (!t) return;
    const title = () => { const left = m.n - m.picks.length; $('#table-title').textContent = m.picks.length ? (left ? plural(left, 'more card') + ' to go' : 'Your routine!') : 'Pick ' + m.n + ' cards for your routine!'; };
    const foot = $('#table-foot');
    foot.innerHTML = '<div class="seg"><button data-n="3">3 poses</button><button data-n="4">4 poses</button><button data-n="5">5 poses</button></div>';
    const paint = () => $$('button', foot).forEach(b => b.classList.toggle('active', Number(b.dataset.n) === m.n));
    $$('button', foot).forEach(b => b.addEventListener('click', () => { sfx.tap(); m.n = Number(b.dataset.n); paint(); title(); }));
    paint(); title();
    t.cards.forEach(c => {
      c.el.classList.add('wiggle');
      c.el.addEventListener('click', async () => {
        if (!alive() || m.picks.length >= m.n) return;
        foot.innerHTML = '';
        m.picks.push(c.p);
        sfx.flip();
        c.el.classList.remove('wiggle');
        c.el.classList.add('flipped');
        c.el.insertAdjacentHTML('beforeend', `<span class="pick-num">${m.picks.length}</span>`);
        title();
        if (m.picks.length < m.n) return;
        t.cards.forEach(o => { o.el.classList.remove('wiggle'); if (!o.el.classList.contains('flipped')) o.el.classList.add('gone'); });
        await sleep(1500);
        if (!alive()) return;
        routineIntro();
      }, { once: true });
    });
  }

  function routineIntro() {
    const m = mode;
    stage({
      small: 'Routine', title: 'Your routine!', sub: 'Do the poses one after another, like a real routine.', body: stripHTML(m.picks),
      actions: [{ label: 'Start routine', cls: 'btn-primary btn-xl', fn: async () => {
        const token = ++runToken;
        if (needsWarm(m.picks)) { const ok = await runWarm(token); if (!ok || token !== runToken) return; }
        routineStep(0);
      } }],
    });
  }

  function routineStep(i) {
    const m = mode;
    if (m.type !== 'routine') return;
    const token = ++runToken;
    const p = m.picks[i];
    const advance = () => { const t = ++runToken; setTimeout(() => { if (t !== runToken) return; if (i + 1 < m.picks.length) { say('next'); routineStep(i + 1); } else routineEnd(); }, 1700); };
    runPose(p, token, {
      tag: 'Pose ' + (i + 1) + ' of ' + m.picks.length, secs: Math.min(holdSecs(p), 8), silentWin: true,
      onCant: () => {
        runToken++; sfx.skip(); addLearning(p);
        const easy = POSES.filter(q => q.level === 1 && !m.picks.includes(q));
        m.picks[i] = pick(easy);
        toast('Saved to your Learning list. Try this one instead!');
        routineStep(i);
      },
      onDone: () => { $('#pose-msg').textContent = i + 1 < m.picks.length ? 'Lovely! Get ready for the next pose.' : 'Last pose done!'; advance(); },
    });
  }

  function routineEnd() {
    const m = mode;
    data.routines++; save();
    sfx.win(); confetti(90); say('routine');
    stage({
      small: 'Routine', title: 'Routine complete!', sub: plural(m.picks.length, 'pose') + ' in a row. Take a bow!', body: stripHTML(m.picks),
      actions: [
        { label: 'Do it again', cls: 'btn-primary btn-xl', fn: () => routineStep(0) },
        { label: 'New routine', cls: 'btn-soft', fn: startRoutine },
        { label: 'See my album', cls: 'btn-soft', fn: () => { runToken++; mode = { type: 'solo' }; show('album'); } },
      ],
    });
  }

  // ---------------- playing with a friend ----------------
  let friendRounds = 3;
  function openFriend() {
    $('#friend-players').innerHTML = `<input class="big-input" id="friend-a" maxlength="12" placeholder="Player 1" autocomplete="off" value="${esc(data.name)}">
      <span>and</span><input class="big-input" id="friend-b" maxlength="12" placeholder="Player 2" autocomplete="off" value="${esc(data.friend)}">`;
    $('#modal-friend').hidden = false;
  }
  $$('#friend-rounds button').forEach(b => b.addEventListener('click', () => {
    sfx.tap(); friendRounds = Number(b.dataset.rounds);
    $$('#friend-rounds button').forEach(o => o.classList.toggle('active', o === b));
  }));
  $('#btn-friend-cancel').addEventListener('click', () => { $('#modal-friend').hidden = true; });
  $('#btn-friend-go').addEventListener('click', () => {
    const a = $('#friend-a').value.trim() || 'Player 1', b = $('#friend-b').value.trim() || 'Player 2';
    data.friend = $('#friend-b').value.trim(); save();
    $('#modal-friend').hidden = true;
    sfx.go();
    mode = { type: 'friend', names: [a, b], scores: [0, 0], turn: 0, total: friendRounds * 2 };
    friendTurn();
  });
  const scoreHTML = win => { const m = mode; return '<div class="scores">' + m.names.map((n, i) =>
    `<div class="score ${win === i ? 'win' : ''} ${win == null && m.turn % 2 === i ? 'now' : ''}"><b>${m.scores[i]}</b><span>${esc(n)}</span></div>`).join('') + '</div>'; };

  function friendTurn() {
    const m = mode;
    if (m.type !== 'friend') return;
    runToken++;
    if (m.turn >= m.total) {
      const [a, b] = m.scores, win = a === b ? -1 : a > b ? 0 : 1;
      sfx.win(); confetti(90); say('winner');
      return stage({
        small: 'With a friend', title: win < 0 ? 'It is a tie!' : m.names[win] + ' wins!', sub: win < 0 ? 'You are both superstars.' : 'Well played, both of you!', body: scoreHTML(win),
        actions: [
          { label: 'Play again', cls: 'btn-primary btn-xl', fn: () => { m.scores = [0, 0]; m.turn = 0; friendTurn(); } },
          { label: 'Home', cls: 'btn-soft', fn: () => { mode = { type: 'solo' }; show('home'); } },
        ],
      });
    }
    const name = m.names[m.turn % 2];
    say('turn');
    stage({
      small: 'Turn ' + (Math.floor(m.turn / 2) + 1) + ' of ' + m.total / 2, title: name + "'s turn!", sub: 'Easy poses score 1 point, medium 2, hard 3. Gold cards count double!', body: scoreHTML(null),
      actions: [{ label: 'Deal the cards', cls: 'btn-primary btn-xl', fn: startRound }],
    });
  }

  // ---------------- album ----------------
  function renderAlbum() {
    const box = $('#tab-stickers');
    let html = '';
    [1, 2, 3].forEach(lv => {
      const list = POSES.filter(p => p.level === lv);
      html += `<section class="album-level ${LEVELS[lv].cls}"><h3>${LEVELS[lv].name} <small>${collectedIn(lv)}/${list.length} collected</small></h3>`;
      html += '<div class="grid">' + list.map((p, i) => {
        const n = doneCount(p.id), t = tierOf(n), g = data.golds[p.id];
        const medal = t ? `<span class="medal t${t}">\u2605</span>` : '';
        return `<button class="slot ${n ? 'got' : ''} ${g ? 'gold' : ''}" data-id="${p.id}" style="--tilt:${((i * 37) % 5) - 2}deg">
          ${medal}<div class="art ${n ? '' : 'ghost'}">${poseFigure(p)}</div><b>${n ? esc(p.name) : '???'}</b>
          <small>${n ? TIER_NAMES[t] + ' \u00b7 done ' + n + 'x' : 'not found yet'}</small></button>`;
      }).join('') + '</div></section>';
    });
    box.innerHTML = html;
    $$('.slot', box).forEach(b => b.addEventListener('click', () => { sfx.tap(); stickerDetail(POSE_BY_ID[b.dataset.id]); }));

    const learn = $('#tab-learning');
    const list = data.learning.map(id => POSE_BY_ID[id]).filter(Boolean);
    learn.innerHTML = list.length ? '<p class="note">Poses you are still learning. Practise them whenever you like. When you do one, it moves to your stickers!</p>' + list.map(p =>
      `<div class="entry ${LEVELS[p.level].cls}"><div class="art">${poseFigure(p)}</div>
        <div class="what">${esc(p.name)}<small>${esc(p.tip)}</small></div>
        <button class="btn btn-soft small" data-how="${p.id}">How to</button><button class="btn btn-primary small" data-try="${p.id}">Try it</button></div>`).join('')
      : '<p class="empty">Nothing here yet. If a card is too tricky, tap "I can\'t do this yet" and it waits here for you.</p>';
    $$('[data-how]', learn).forEach(b => b.addEventListener('click', () => { sfx.tap(); howTo(POSE_BY_ID[b.dataset.how]); }));
    $$('[data-try]', learn).forEach(b => b.addEventListener('click', () => { sfx.tap(); startSingle(POSE_BY_ID[b.dataset.try]); }));

    const diary = $('#tab-diary');
    if (!data.history.length) {
      diary.innerHTML = '<p class="empty">Nothing here yet. Play a card and it will show up!</p>';
      return;
    }
    const groups = [];
    data.history.slice().reverse().forEach(h => {
      const k = dayKey(h.t);
      if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, t: h.t, items: [] });
      groups[groups.length - 1].items.push(h);
    });
    const today = dayKey(Date.now()), yest = dayKey(Date.now() - 864e5);
    diary.innerHTML = groups.map(g => {
      const label = g.k === today ? 'Today' : g.k === yest ? 'Yesterday'
        : new Date(g.t).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
      const okN = g.items.filter(h => h.ok).length;
      return `<section class="day"><h3>${label} \u00b7 ${plural(okN, 'pose')} done</h3>` + g.items.map(h => {
        const p = POSE_BY_ID[h.id];
        if (!p) return '';
        const time = new Date(h.t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
        return `<div class="entry ${h.ok ? '' : 'skip'} ${LEVELS[p.level].cls}"><div class="art">${poseFigure(p)}</div>
          <div class="what">${esc(p.name)}${h.g ? ' \u2605' : ''}<small>${time}${h.ok && h.secs ? ' \u00b7 held ' + h.secs + ' seconds' : ''}</small></div>
          <span class="res">${h.ok ? 'Done' : 'Skipped'}</span></div>`;
      }).join('') + '</section>';
    }).join('');
  }

  $$('.tab').forEach(t => t.addEventListener('click', () => {
    sfx.tap();
    $$('.tab').forEach(o => o.classList.toggle('active', o === t));
    ['stickers', 'learning', 'diary'].forEach(k => { $('#tab-' + k).hidden = t.dataset.tab !== k; });
  }));

  // ---------------- settings and welcome ----------------
  const SWATCHES = {
    skin: ['#f8d9c0', '#f2c4a2', '#dca57c', '#b9774f', '#8a5535'],
    hair: ['#2e2327', '#5b3a29', '#a8612f', '#e2b25a', '#c9463d', '#8a63c9'],
    leo: ['#ff5fa2', '#b57be0', '#4fb7d9', '#52c39a', '#f6a73c', '#e8505b'],
  };
  function renderLook() {
    Object.keys(SWATCHES).forEach(k => {
      const box = $('#sw-' + k);
      box.innerHTML = SWATCHES[k].map(c => `<button style="background:${c}" data-c="${c}" class="${data.look[k] === c ? 'active' : ''}" aria-label="${k} colour"></button>`).join('');
      $$('button', box).forEach(b => b.addEventListener('click', () => { sfx.tap(); data.look[k] = b.dataset.c; save(); applyLook(); renderLook(); }));
    });
    $$('#sw-style button').forEach(b => b.classList.toggle('active', b.dataset.style === data.look.style));
    const art = data.look.useArt !== false;
    $$('#sw-art button').forEach(b => b.classList.toggle('active', (b.dataset.art === '1') === art));
    $('#look-custom').hidden = art;
    $('#look-fig').innerHTML = poseFigure(POSE_BY_ID.arabesque);
  }
  $$('#sw-art button').forEach(b => b.addEventListener('click', () => { sfx.tap(); data.look.useArt = b.dataset.art === '1'; save(); applyLook(); renderLook(); renderHome(); }));
  $$('#sw-style button').forEach(b => b.addEventListener('click', () => { sfx.tap(); data.look.style = b.dataset.style; save(); applyLook(); renderLook(); }));

  function openSettings() {
    $('#set-name').value = data.name;
    ['music', 'voice', 'timer', 'warmup'].forEach(k => { $('#set-' + k).checked = data.settings[k]; });
    renderLook();
    $('#modal-settings').hidden = false;
  }
  function closeSettings() {
    data.name = $('#set-name').value.trim();
    save();
    $('#modal-settings').hidden = true;
    renderHome();
  }
  $('#btn-settings').addEventListener('click', () => { unlockAudio(); sfx.tap(); openSettings(); });
  $('#btn-settings-close').addEventListener('click', closeSettings);
  $('#modal-settings').addEventListener('click', e => { if (e.target.id === 'modal-settings') closeSettings(); });
  ['music', 'voice', 'timer', 'warmup'].forEach(k => {
    $('#set-' + k).addEventListener('change', e => { data.settings[k] = e.target.checked; save(); syncMusic(); });
  });
  $('#btn-reset').addEventListener('click', () => {
    if (!confirm('Start the album again? All stickers and the diary will be cleared.')) return;
    data.stats = {}; data.history = []; data.learning = []; data.golds = {}; data.routines = 0; save(); closeSettings();
  });

  $('#btn-welcome-go').addEventListener('click', () => {
    data.name = $('#welcome-name').value.trim();
    data.welcomed = true; save();
    $('#modal-welcome').hidden = true;
    unlockAudio(); sfx.go(); renderHome();
  });

  $$('#levels button').forEach(b => b.addEventListener('click', () => {
    unlockAudio(); sfx.tap();
    data.level = b.dataset.level; save(); renderHome();
  }));
  $('#btn-play').addEventListener('click', () => { unlockAudio(); sfx.tap(); mode = { type: 'solo' }; startRound(); });
  $('#btn-routine').addEventListener('click', () => { unlockAudio(); sfx.tap(); startRoutine(); });
  $('#btn-friend').addEventListener('click', () => { unlockAudio(); sfx.tap(); openFriend(); });
  $('#btn-album').addEventListener('click', () => { unlockAudio(); sfx.tap(); show('album'); });
  document.addEventListener('pointerdown', unlockAudio, { once: true });

  // ---------------- start ----------------
  renderHome();
  if (!data.welcomed) $('#modal-welcome').hidden = false;
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
