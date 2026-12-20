(() => {
  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  const msg = document.getElementById('msg'), hint = document.getElementById('hint');
setTimeout(() => hint.classList.add('hide'), 9000);
  let W, H, dpr = Math.min(window.devicePixelRatio || 1, 2);
  function resize() {
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize(); addEventListener('resize', resize);

  // Pre-rendered glow sprites (gold, white, pale pink)
  const colors = ['255,236,170', '255,255,255', '255,214,140', '255,200,220'];
  const sprites = colors.map(c => {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const g = s.getContext('2d'), gr = g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0, `rgba(${c},1)`); gr.addColorStop(.25, `rgba(${c},.55)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(0,0,64,64); return s;
  });

  const flakes = [], sparks = [];
  let mx = -100, my = -100, active = false, firstMove = 0, lastSpawn = 0;
  const rand = (a, b) => a + Math.random() * (b - a);

  let hovering = false, wind = 0, opened = false;
  // z = depth: 0 is far away (small, slow, faint), 1 is close (bigger, faster, brighter)
  function addFlake() {
    const z = Math.pow(Math.random(), 1.6);
    flakes.push({
      x: rand(-40, W + 40), y: -rand(10, 50), z,
      size: 1.2 + z * 4.5, vy: .35 + z * 1.0,
      amp: rand(.15, .5) * (.5 + z), sway: rand(0, 6.28), swaySpd: rand(.006, .016),
      tw: rand(0, 6.28), twSpd: rand(.02, .06),
      sp: Math.random() < .7 ? 1 : (Math.random() < .5 ? 0 : 2)
    });
  }
  function addSpark(x, y, burst) {
    if (opened) return;
    const a = rand(0, 6.28), v = burst ? rand(.4, 2.2) : rand(.1, .8);
    sparks.push({ x: x + rand(-6, 6), y: y + rand(-6, 6), vx: Math.cos(a) * v, vy: Math.sin(a) * v + .3,
      life: 1, decay: rand(.01, .025), size: rand(4, 14), sp: Math.floor(rand(0, sprites.length)), tw: rand(0, 6.28) });
  }

  function onMove(x, y) {
    mx = x; my = y; hovering = true;
    if (!active) {
      active = true; firstMove = performance.now(); hint.classList.add('hide');
      setTimeout(() => msg.classList.add('show'), 2500);
    }
    for (let i = 0; i < 3; i++) addSpark(mx, my, false);
  }
  addEventListener('pointermove', e => onMove(e.clientX, e.clientY));
  addEventListener('pointerdown', e => { onMove(e.clientX, e.clientY); for (let i = 0; i < 30; i++) addSpark(e.clientX, e.clientY, true); });
  document.documentElement.addEventListener('pointerleave', () => { hovering = false; mx = my = -100; });

  function star(x, y, r, rot, alpha) {   // 4-point sparkle
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha; ctx.fillStyle = '#fff';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .18 : r, a = i * Math.PI / 4; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  function frame(t) {
    if (opened) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    if (active) {
      // glitter only begins falling while the cursor is on the card, starting gently from the top
      if (hovering && flakes.length < 320 && t - lastSpawn > 45) { addFlake(); lastSpawn = t; }
      wind = Math.sin(t / 5000) * .22;
      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i];
        f.sway += f.swaySpd; f.tw += f.twSpd;
        f.y += f.vy;
        f.x += wind * (.4 + f.z) + Math.cos(f.sway) * f.amp;
        if (f.y > H + 20) { flakes.splice(i, 1); continue; }
        const tw = .5 + .5 * Math.sin(f.tw);
        const fade = Math.min(1, (f.y + 50) / 120);            // ease in from above the screen
        const a = (.25 + f.z * .55) * (.7 + .3 * tw) * fade;
        const s = f.size * 2.4;
        ctx.globalAlpha = a; ctx.drawImage(sprites[f.sp], f.x - s, f.y - s, s * 2, s * 2);   // soft halo
        ctx.globalAlpha = Math.min(1, a * 1.6); ctx.drawImage(sprites[1], f.x - f.size * .6, f.y - f.size * .6, f.size * 1.2, f.size * 1.2);   // bright core
        if (f.z > .8 && tw > .92) star(f.x, f.y, f.size * 2.2, 0, .8);   // rare glint on the nearest flakes
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]; p.x += p.vx; p.y += p.vy; p.vy += .004; p.life -= p.decay; p.tw += .2;
        if (p.life <= 0) { sparks.splice(i, 1); continue; }
        const s = p.size * p.life * (1.4 + Math.sin(p.tw) * .4);
        ctx.globalAlpha = p.life; ctx.drawImage(sprites[p.sp], p.x - s, p.y - s, s * 2, s * 2);
        if (p.size > 9) star(p.x, p.y, s * .9, p.tw * .3, p.life);
      }
      // glowing star that hovers at the cursor
      const pulse = 1 + Math.sin(t / 220) * .15, hover = Math.sin(t / 500) * 3;
      ctx.globalAlpha = .9; ctx.drawImage(sprites[0], mx - 36 * pulse, my + hover - 36 * pulse, 72 * pulse, 72 * pulse);
      star(mx, my + hover, 15 * pulse, t / 900, 1);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  const page = document.getElementById('page'), btn = document.getElementById('openBtn');
  const snc = document.getElementById('snow'), sx = snc.getContext('2d');
  const sflakes = []; let snowOn = false;
  function newSnow(any) { const z = Math.pow(Math.random(), 1.5);
    return { x: rand(0, W), y: any ? rand(0, H) : -10, z, r: 1.2 + z * 3.6, vy: .35 + z * 1, ph: rand(0, 6.28), gold: Math.random() < .18 }; }
  function snowLoop() {
    if (snc.width !== Math.round(W * dpr)) { snc.width = W * dpr; snc.height = H * dpr; }
    sx.setTransform(dpr, 0, 0, dpr, 0, 0); sx.clearRect(0, 0, W, H);
    for (const f of sflakes) {
      f.y += f.vy; f.ph += .012; f.x += Math.sin(f.ph) * .4 * (.4 + f.z);
      if (f.y > H + 10) Object.assign(f, newSnow(false));
      sx.globalAlpha = .35 + f.z * .5; sx.fillStyle = f.gold ? '#e3b64d' : '#a9cbe6';
      sx.beginPath(); sx.arc(f.x, f.y, f.r, 0, 6.28); sx.fill();
    }
    requestAnimationFrame(snowLoop);
  }
  let ry = 0, rFrom = 0, rTo = 0, hold = 0, drag = null, hov = false, last = 0;
  const rbox = document.getElementById('scroll'), rise = document.getElementById('rise');
  function riseLoop(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (!(hov || drag || t < hold)) ry -= 28 * dt;
    ry = Math.max(rTo, Math.min(rFrom, ry));
    rise.style.transform = `translateY(${ry}px)`;
    requestAnimationFrame(riseLoop);
  }
  function startRise() {
    rFrom = rbox.clientHeight; rTo = rFrom * .74 - rise.offsetHeight; ry = rFrom;
    document.getElementById('replay').classList.add('show');
    last = performance.now(); requestAnimationFrame(riseLoop);
  }
  rbox.addEventListener('wheel', e => { e.preventDefault(); ry -= e.deltaY; hold = performance.now() + 2500; }, { passive: false });
  rbox.addEventListener('pointerdown', e => { drag = { y: e.clientY, ry }; rbox.setPointerCapture(e.pointerId); });
  rbox.addEventListener('pointermove', e => { if (drag) ry = drag.ry + (e.clientY - drag.y); });
  const endDrag = () => { if (drag) { drag = null; hold = performance.now() + 2500; } };
  rbox.addEventListener('pointerup', endDrag); rbox.addEventListener('pointercancel', endDrag);
  rbox.addEventListener('pointerenter', e => { hov = e.pointerType === 'mouse'; });
  rbox.addEventListener('pointerleave', () => { hov = false; });
  document.getElementById('replay').addEventListener('click', () => { ry = rFrom; hold = 0; });
  const gcols = ['#0f4222', '#1b5e30', '#237a3c', '#2f8f4a', '#3fa35a'], lcols = ['#ffd36b', '#ff6b5e', '#fff1c4', '#7cc9ff', '#9be28a'];
  const f1 = v => v.toFixed(1);
  function swag(i) {
    const pt = t => [2 * (1 - t) * t * 120 + t * t * 240, (1 - t) * (1 - t) * 10 + 2 * (1 - t) * t * 80 + t * t * 10];
    let g = '<path d="M0 10Q120 80 240 10" fill="none" stroke="#0d3318" stroke-width="13" stroke-linecap="round"/>';
    for (let k = 0; k < 200; k++) {
      const [x, y] = pt(Math.random()), a = rand(0, 6.28), l = rand(10, 21);
      g += `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x + Math.cos(a) * l)}" y2="${f1(y + Math.sin(a) * l * .85)}" stroke="${gcols[Math.floor(rand(0, 5))]}" stroke-width="1.9" stroke-linecap="round"/>`;
    }
    [.17, .33, .67, .83].forEach((t, j) => {
      const [x, y] = pt(t), c = lcols[(i + j * 2) % 5];
      g += `<path d="M${f1(x)} ${f1(y)}v8" stroke="#1a1a1a"/><circle class="tw" cx="${f1(x)}" cy="${f1(y + 14)}" r="9" fill="${c}" style="animation-delay:-${f1(rand(0, 3))}s"/><ellipse cx="${f1(x)}" cy="${f1(y + 13)}" rx="3" ry="4.6" fill="${c}"/><ellipse cx="${f1(x - .8)}" cy="${f1(y + 11.5)}" rx=".9" ry="1.6" fill="#fff" opacity=".8"/>`;
    });
    g += '<g transform="translate(120 44)"><ellipse rx="7" ry="11" cy="6" fill="#6b4425"/>' + [0, 5, 10, 15].map(y => `<path d="M-6 ${y - 1}Q0 ${y + 4} 6 ${y - 1}" stroke="#3a2111" fill="none" stroke-width="1.3"/>`).join('') + '</g>';
    g += '<g transform="translate(0 14)"><path d="M0 0C-8-18-34-20-32-2C-31 12-12 10 0 0Z" fill="#b3171d"/><path d="M0 0C8-18 34-20 32-2C31 12 12 10 0 0Z" fill="#c4202a"/><path d="M0 0C-8-12-26-14-25-3C-24 6-10 6 0 0Z" fill="#8f0f16" opacity=".55"/><path d="M-3 4L-16 34L-7 29L-3 38Z" fill="#a3131a"/><path d="M3 4L16 34L7 29L3 38Z" fill="#b3171d"/><circle r="6" fill="#d92a33"/><circle r="2.2" cx="-1.5" cy="-1.5" fill="#ff8a8a"/></g>';
    return g;
  }
  function buildGarland() {
    let out = '';
    for (let i = 0, n = Math.ceil(W / 240) + 2; i < n; i++)
      out += `<svg width="240" height="110" viewBox="0 0 240 110" style="position:absolute;top:0;left:${i * 240 - 120}px;overflow:visible">${swag(i)}</svg>`;
    document.getElementById('garland').innerHTML = out;
  }
  function leaf(x, y, a, L, Wd) {
    let t = '', b = '';
    for (let k = 0; k <= 12; k++) { const u = k / 12, w = Wd * Math.sin(Math.PI * u) * (k % 2 ? 1.3 : .75); t += `${f1(u * L)},${f1(-w)} `; b = `${f1(u * L)},${f1(w)} ` + b; }
    return `<g transform="translate(${x} ${y}) rotate(${a})"><polygon points="${t}${b}" fill="url(#hg)" stroke="#0a3317" stroke-width=".8" stroke-linejoin="round"/><line x1="2" y1="0" x2="${L - 3}" y2="0" stroke="rgba(255,255,255,.3)"/></g>`;
  }
  const berry = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#berry)"/><circle cx="${x - r * .35}" cy="${y - r * .4}" r="${r * .25}" fill="#fff" opacity=".8"/>`;
  const holly = [-160, -120, -60, 15, 70, 125].map(a => leaf(70, 60, a, 50, 13)).join('') + berry(70, 58, 7) + berry(82, 66, 7) + berry(60, 68, 7);
  document.getElementById('h1').innerHTML = holly; document.getElementById('h2').innerHTML = holly;
  const petal = (a, sc) => `<g transform="rotate(${a}) scale(${sc})"><path d="M0 0C-17-18-15-50 0-64C15-50 17-18 0 0Z" fill="url(#pet)" stroke="#5a070c" stroke-width=".7"/><path d="M0-4L0-52" stroke="rgba(255,255,255,.22)"/></g>`;
  let pn = '';
  for (let i = 0; i < 7; i++) pn += leaf(0, 0, i * 51 + 10, 64, 9);
  for (let i = 0; i < 8; i++) pn += petal(i * 45 + 8, 1);
  for (let i = 0; i < 6; i++) pn += petal(i * 60 + 30, .68);
  for (let i = 0; i < 9; i++) { const a = i * .698; pn += `<circle cx="${f1(Math.cos(a) * 6)}" cy="${f1(Math.sin(a) * 6)}" r="3" fill="#e9c94a" stroke="#a8841a" stroke-width=".5"/>`; }
  document.getElementById('poin').innerHTML = pn + '<circle r="3.2" fill="#f4dc78"/>';
  buildGarland(); addEventListener('resize', buildGarland);
  // ---- Music: public-domain "Jingle Bells", soft, slowly fading ambient tone ----
  const MUSIC_FILE = '';   // to use your own licensed mp3 instead, e.g. 'audio/my-song.mp3'
  const soundBtn = document.getElementById('sound');
  const NOTE = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 };
  const TUNE = 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 G1 G1 F1 D1 C4'.split(' ');
  let ac, master, fileAudio, soundOn = true;
  function bell(f, t, d) {
    const g = ac.createGain();
    [[f / 2, 'sine', 1], [f, 'sine', .22]].forEach(([fr, type, v]) => {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = type; o.frequency.value = fr; og.gain.value = v; o.connect(og); og.connect(g);
      o.start(t); o.stop(t + d + 2.6);
    });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + .15);
    g.gain.exponentialRampToValueAtTime(.0001, t + d + 2.5);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; g.connect(lp); lp.connect(master);
  }
  function loopTune() {
    let t = ac.currentTime + .15;
    for (const n of TUNE) { const d = parseFloat(n.slice(1)) * .6; bell(NOTE[n[0]], t, d); t += d; }
    setTimeout(loopTune, (t - ac.currentTime + 7) * 1000);
  }
  function startMusic() {
    soundBtn.classList.add('show');
    if (MUSIC_FILE) { fileAudio = new Audio(MUSIC_FILE); fileAudio.loop = true; fileAudio.volume = .6; fileAudio.play().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); ac.resume(); master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination); master.gain.setTargetAtTime(.35, ac.currentTime + .3, 2.5); loopTune();
  }
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; soundBtn.textContent = soundOn ? '\U0001F50A' : '\U0001F507';
    if (fileAudio) fileAudio.muted = !soundOn; else if (master) master.gain.setTargetAtTime(soundOn ? .35 : 0, ac.currentTime, .05);
  });
  btn.addEventListener('click', () => {
    const b = btn.getBoundingClientRect();
    page.style.setProperty('--x', (b.left + b.width / 2) + 'px'); page.style.setProperty('--y', (b.top + b.height / 2) + 'px');
    opened = true; page.classList.add('open'); startMusic(); btn.style.display = 'none';
    if (!snowOn) { snowOn = true; for (let i = 0; i < 110; i++) sflakes.push(newSnow(true)); snowLoop(); }
    setTimeout(() => page.classList.add('settled'), 4200);
    setTimeout(startRise, 5600);
  });
})();