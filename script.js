/* =========================================================
   Cartão de Natal interativo
   Estados: 0 capa · 1 presente · 2 envelope · 3 carta (intro) · 4 carta 1 · 5 carta 2
   ========================================================= */

/* ---- configurações fáceis de editar ---- */
const CONFIG = {
  musicVolume: 0.55,      // 0 a 1
  sfxVolume: 0.5,
  snowDensity: 60,        // flocos na capa/presente
  snowDensityLetter: 16   // flocos nas cartas (menos, para não atrapalhar a leitura)
};

const stage   = document.getElementById('stage');
const layers  = [...document.querySelectorAll('.layer')];
const bgblur  = document.getElementById('bgblur');
const backBtn = document.getElementById('back');
const musicBtn= document.getElementById('music');
const flashEl = document.getElementById('flash');
const clone   = document.getElementById('giftClone');
const prevBtn = document.getElementById('prevLetter');
const nextBtn = document.getElementById('nextLetter');
const IMGS    = layers.map(l => l.querySelector('img').getAttribute('src'));
const reduce  = matchMedia('(prefers-reduced-motion: reduce)').matches;

let state = 0, busy = false;

/* ---------------- carregamento ---------------- */
Promise.all(IMGS.map(src => new Promise(res => {
  const im = new Image(); im.onload = im.onerror = res; im.src = src;
}))).then(() => {
  document.getElementById('loader').classList.add('done');
  stage.classList.add('ready');
  render(0, true);
});

/* ---------------- luzes da capa ---------------- */
(function glows(){
  const pts = [[30,60],[155,148],[305,255],[478,235],[623,340],[798,322],[947,243],[1107,243],[1262,195],[1385,75],
               [1300,865],[1385,930],[1290,990],[1350,1075]];
  const box = document.getElementById('glows');
  pts.forEach(([x,y],i) => {
    const d = document.createElement('div');
    d.className = 'glow';
    d.style.left = (x/1414*100)+'%';
    d.style.top  = (y/2000*100)+'%';
    d.style.animationDelay = (-(i*0.37)%2.6)+'s';
    d.style.animationDuration = (2.1 + (i%4)*.45)+'s';
    box.appendChild(d);
  });
})();

/* ---------------- máquina de estados ---------------- */
function render(n, instant){
  state = n;
  stage.className = stage.className.replace(/\bs\d\b/g,'').trim() + ' s' + n;
  layers.forEach((el,i) => {
    if (instant) el.style.transition = 'none';
    el.classList.toggle('on', i === n);
    el.style.transform = i === n ? 'none' : (i < n ? 'translateX(-5%) scale(.97)' : 'translateX(5%) scale(.97)');
  });
  if (instant) { void stage.offsetWidth; layers.forEach(el => el.style.transition = ''); }
  bgblur.style.backgroundImage = `url(${IMGS[n]})`;
  backBtn.hidden = n === 0;
  // navegação da carta
  prevBtn.disabled = n === 3;
  nextBtn.innerHTML = n === 5 ? '&#8635;' : '&#8594;';
  nextBtn.setAttribute('aria-label', n === 5 ? 'Reler a carta' : 'Próxima página');
  fx.setDensity(n >= 3 ? CONFIG.snowDensityLetter : CONFIG.snowDensity, n >= 3);
}
function lock(ms){ busy = true; stage.classList.add('locked'); setTimeout(()=>{ busy=false; stage.classList.remove('locked'); }, ms); }
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- ações ---------------- */
async function startGift(){            // 0 → 1
  if (busy || state !== 0) return;
  lock(1100); sfx.rustle(); render(1);
}

async function openGift(){             // 1 → 2
  if (busy || state !== 1) return;
  lock(3200);
  sfx.rustle();
  clone.className = 'gift-clone shake';
  await wait(reduce ? 100 : 950);
  // laço se desfaz: brilho + partículas
  flashEl.style.setProperty('--fx','49.5%'); flashEl.style.setProperty('--fy','43.5%');
  flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
  fx.burst(.495*fx.w, .435*fx.h, 70);
  fx.burst(.5*fx.w, .55*fx.h, 40);
  sfx.chime();
  clone.className = 'gift-clone pop';
  await wait(350);
  render(2);
  await wait(900);
  clone.className = 'gift-clone';
}

async function openEnvelope(){         // 2 → 3
  if (busy || state !== 2) return;
  lock(2600);
  sfx.crack();
  flashEl.style.setProperty('--fx','60%'); flashEl.style.setProperty('--fy','50.5%');
  flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
  fx.burst(.601*fx.w, .505*fx.h, 55);
  await wait(reduce ? 100 : 700);
  layers[3].style.transition = 'none';
  layers[3].style.transform = 'translateY(7%) scale(.93)';
  void layers[3].offsetWidth;
  layers[3].style.transition = '';
  sfx.rustle();
  render(3);
}

function goLetter(delta){
  if (busy) return;
  const n = state + delta;
  if (n < 3 || n > 5) return;
  lock(900); sfx.flip(); render(n);
}
function nextLetter(){ if (state === 5) { if(!busy){ lock(900); sfx.flip(); render(3);} } else goLetter(1); }

function back(){
  if (busy || state === 0) return;
  lock(900); sfx.flip(); render(state - 1);
}

document.getElementById('startBtn').addEventListener('click', startGift);
document.getElementById('giftHot').addEventListener('click', openGift);
document.getElementById('openHot').addEventListener('click', openGift);
document.getElementById('envHot').addEventListener('click', openEnvelope);
prevBtn.addEventListener('click', () => goLetter(-1));
nextBtn.addEventListener('click', nextLetter);
backBtn.addEventListener('click', back);

addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') { state >= 3 ? nextLetter() : (state===0 ? startGift() : state===1 ? openGift() : openEnvelope()); }
  if (e.key === 'ArrowLeft')  { state >= 4 ? goLetter(-1) : back(); }
});

/* deslizar para virar a página da carta */
(function swipe(){
  let x0 = null, y0 = 0;
  stage.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
  stage.addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (state >= 3 && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)*1.4) dx < 0 ? nextLetter() : goLetter(-1);
  });
})();

/* =========================================================
   Neve e partículas (canvas)
   ========================================================= */
const fx = (() => {
  const c = document.getElementById('fx'), g = c.getContext('2d');
  const o = { w: 0, h: 0 };
  let flakes = [], sparks = [], target = CONFIG.snowDensity, subtle = false, twinkles = [];

  function resize(){
    const r = stage.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    c.width = r.width * d; c.height = r.height * d;
    g.setTransform(d,0,0,d,0,0);
    o.w = r.width; o.h = r.height;
  }
  addEventListener('resize', resize);

  const mkFlake = (top) => ({
    x: Math.random()*o.w, y: top ? -10 : Math.random()*o.h,
    r: 1.2 + Math.random()*3.2, vy: .35 + Math.random()*.9,
    ph: Math.random()*6.28, sw: .4 + Math.random()*.9, a: .45 + Math.random()*.5
  });
  const mkTwinkle = () => ({ x: Math.random()*o.w, y: Math.random()*o.h, t: Math.random()*6.28, s: 2 + Math.random()*5 });

  o.setDensity = (n, sub) => { target = n; subtle = sub; };

  o.burst = (x, y, n) => {
    if (reduce) return;
    for (let i = 0; i < n; i++){
      const a = Math.random()*6.28, v = 1.5 + Math.random()*5.5;
      sparks.push({ x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v - 1.5, life: 1, dec: .008 + Math.random()*.012,
                    s: 3 + Math.random()*8, rot: Math.random()*6.28 });
    }
  };

  function star(x, y, s, rot, alpha, col){
    g.save(); g.translate(x,y); g.rotate(rot); g.globalAlpha = alpha; g.fillStyle = col;
    g.beginPath();
    for (let i=0;i<8;i++){ const rr = i%2 ? s*.28 : s; const a = i*Math.PI/4; g.lineTo(Math.cos(a)*rr, Math.sin(a)*rr); }
    g.closePath(); g.fill(); g.restore();
  }

  function frame(t){
    g.clearRect(0,0,o.w,o.h);
    // ajusta a quantidade de flocos
    while (flakes.length < target) flakes.push(mkFlake(false));
    if (flakes.length > target) flakes.length = target;
    const scale = o.w / 700;
    for (const f of flakes){
      f.y += f.vy * (reduce ? 0 : 1) * scale; f.x += Math.sin(t/1000*f.sw + f.ph) * .35 * scale;
      if (f.y > o.h + 10){ Object.assign(f, mkFlake(true)); }
      g.beginPath(); g.globalAlpha = f.a * (subtle ? .55 : 1);
      g.fillStyle = '#fff'; g.arc(f.x, f.y, f.r*scale*(subtle?.8:1), 0, 6.28); g.fill();
    }
    // cintilar dourado
    if (!reduce){
      while (twinkles.length < (subtle ? 8 : 16)) twinkles.push(mkTwinkle());
      if (twinkles.length > (subtle ? 8 : 16)) twinkles.length = subtle ? 8 : 16;
      for (const w of twinkles){
        w.t += .025;
        const a = Math.max(0, Math.sin(w.t));
        if (a > 0) star(w.x, w.y, w.s*scale*a, w.t, a*(subtle?.55:.85), '#ffe08a');
        if (w.t > 6.28*50) Object.assign(w, mkTwinkle());
        if (Math.sin(w.t) < -.99) Object.assign(w, mkTwinkle());
      }
    }
    // partículas de abertura
    for (let i = sparks.length-1; i >= 0; i--){
      const p = sparks[i];
      p.x += p.vx; p.y += p.vy; p.vy += .07; p.vx *= .985; p.life -= p.dec; p.rot += .05;
      if (p.life <= 0){ sparks.splice(i,1); continue; }
      star(p.x, p.y, p.s*scale, p.rot, Math.min(1,p.life*1.4), Math.random()<.15 ? '#fff6d0' : '#ffc94d');
    }
    g.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  resize(); requestAnimationFrame(frame);
  new ResizeObserver(resize).observe(stage);
  return o;
})();

/* =========================================================
   Áudio: música de caixinha (Noite Feliz, domínio público)
   e efeitos discretos — tudo gerado no navegador
   ========================================================= */
const sfx = (() => {
  let ac, master, musicBus, sfxBus, delay;
  let playing = false, timer = null, idx = 0, nextT = 0, fadeT = null;
  const track = new Audio('assets/musica.mp3');
  track.loop = true; track.preload = 'auto';
  let trackOk = true;
  track.addEventListener('error', () => { trackOk = false; });
  const EIGHTH = 0.36;
  const m2f = m => 440 * Math.pow(2, (m-69)/12);
  // [nota MIDI, duração em colcheias]
  const N = { C4:60,D4:62,E4:64,F4:65,G4:67,A4:69,B4:71,C5:72,D5:74,E5:76,F5:77 };
  const song = [
    [N.G4,3],[N.A4,1],[N.G4,2],[N.E4,6],
    [N.G4,3],[N.A4,1],[N.G4,2],[N.E4,6],
    [N.D5,3],[N.D5,1.5],[N.B4,1.5],[N.B4,6],
    [N.C5,3],[N.C5,1.5],[N.G4,1.5],[N.G4,6],
    [N.A4,3],[N.A4,1.5],[N.C5,1.5],[N.B4,2],[N.A4,1],[N.G4,3],[N.A4,1],[N.G4,2],[N.E4,6],
    [N.A4,3],[N.A4,1.5],[N.C5,1.5],[N.B4,2],[N.A4,1],[N.G4,3],[N.A4,1],[N.G4,2],[N.E4,6],
    [N.D5,3],[N.D5,1.5],[N.F5,1.5],[N.D5,2],[N.B4,1],[N.C5,6],
    [N.E5,6],[N.C5,3],[N.G4,1.5],[N.E4,1.5],[N.G4,2],[N.F4,1],[N.D4,6],[N.C4,6],[0,6]
  ];

  function init(){
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.connect(ac.destination);
    // eco suave
    delay = ac.createDelay(1); delay.delayTime.value = .42;
    const fb = ac.createGain(); fb.gain.value = .32;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    delay.connect(lp); lp.connect(fb); fb.connect(delay);
    musicBus = ac.createGain(); musicBus.gain.value = CONFIG.musicVolume * .35;
    sfxBus   = ac.createGain(); sfxBus.gain.value   = CONFIG.sfxVolume * .45;
    musicBus.connect(master); musicBus.connect(delay); delay.connect(master);
    sfxBus.connect(master);
  }

  function bell(freq, t, dur, vol, dest){
    [[1,1],[2.01,.35],[4.1,.14]].forEach(([mul,amp]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = freq*mul;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol*amp, t+.006);
      g.gain.exponentialRampToValueAtTime(.0001, t+dur/mul**.3);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t+dur+.1);
    });
  }
  function noise(t, dur, vol, f0, f1, q){
    const len = Math.floor(ac.sampleRate*dur), buf = ac.createBuffer(1,len,ac.sampleRate), d = buf.getChannelData(0);
    for (let i=0;i<len;i++) d[i] = (Math.random()*2-1);
    const s = ac.createBufferSource(); s.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t+dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+dur*.25); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
  }

  function schedule(){
    while (nextT < ac.currentTime + 1.4){
      const [n,d] = song[idx];
      if (n) bell(m2f(n), nextT, Math.max(1.2, d*EIGHTH*1.6), .5, musicBus);
      nextT += d*EIGHTH;
      idx = (idx+1) % song.length;
      if (idx === 0) nextT += EIGHTH*2;
    }
  }

  return {
    toggle(){
      init();
      // faixa enviada pelo usuário (assets/musica.mp3); a caixinha de música fica de reserva
      if (trackOk){
        playing = !playing;
        musicBtn.setAttribute('aria-pressed', playing);
        musicBtn.setAttribute('aria-label', playing ? 'Desativar música' : 'Ativar música');
        musicBtn.classList.remove('pulse');
        clearInterval(fadeT);
        if (playing){
          track.volume = 0;
          const p = track.play();
          if (p && p.catch) p.catch(() => { trackOk = false; playing = false; sfx.toggle(); });
          fadeT = setInterval(() => {
            track.volume = Math.min(CONFIG.musicVolume, track.volume + .04);
            if (track.volume >= CONFIG.musicVolume) clearInterval(fadeT);
          }, 60);
        } else {
          fadeT = setInterval(() => {
            track.volume = Math.max(0, track.volume - .06);
            if (track.volume <= 0){ track.pause(); clearInterval(fadeT); }
          }, 50);
        }
        return;
      }
      playing = !playing;
      musicBtn.setAttribute('aria-pressed', playing);
      musicBtn.setAttribute('aria-label', playing ? 'Desativar música' : 'Ativar música');
      musicBtn.classList.remove('pulse');
      if (playing){ idx = 0; nextT = ac.currentTime + .1; schedule(); timer = setInterval(schedule, 400); }
      else { clearInterval(timer); musicBus.gain.cancelScheduledValues(0); const v = musicBus.gain.value; musicBus.gain.setValueAtTime(v, ac.currentTime); musicBus.gain.linearRampToValueAtTime(0, ac.currentTime+.4); setTimeout(()=>{ musicBus.gain.value = CONFIG.musicVolume*.35; }, 2500); }
    },
    chime(){ init(); const t = ac.currentTime; [76,79,83,88,91].forEach((m,i) => bell(m2f(m), t+i*.09, 1.4, .35, sfxBus)); },
    crack(){ init(); const t = ac.currentTime; noise(t, .18, .5, 2400, 700, 4); bell(m2f(84), t+.12, 1.2, .25, sfxBus); },
    rustle(){ init(); const t = ac.currentTime; noise(t, .5, .35, 3200, 900, .8); },
    flip(){ init(); const t = ac.currentTime; noise(t, .32, .28, 1800, 600, .7); }
  };
})();

musicBtn.addEventListener('click', () => sfx.toggle());
