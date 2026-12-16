/* Estudio para el 10 — app de estudio (PWA) */
'use strict';
{
/* ============ utilidades ============ */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.random() * a.length | 0];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dstr = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => dstr(new Date());
const yday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dstr(d); };
const fmt = n => n.toFixed(1).replace('.', ',');
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2800); }
function modal(html) { $('#mbox').innerHTML = html; $('#modal').hidden = false; }
function closeModal() { $('#modal').hidden = true; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
function ask(title, text, yes) {
  return new Promise(res => {
    modal(`<h2 style="font-size:24px">${esc(title)}</h2><p class="mut">${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn" id="aNo">Cancelar</button><button class="btn p" id="aYes">${esc(yes || 'Sí')}</button></div>`);
    $('#aNo').onclick = () => { closeModal(); res(false); };
    $('#aYes').onclick = () => { closeModal(); res(true); };
  });
}

/* ============ datos y guardado ============ */
const KEY = 'estudio10';
const blank = () => ({ cur: 'morfo', decks: {}, prog: {}, g: { xp: 0, st: { d: '', n: 0 }, best: {}, ach: {}, vOk: 0, games: 0 }, set: { sound: true, vib: true, rate: 1, voice: '', vtype: 'libre' } });
let D;
try { D = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { D = blank(); }
D.g = Object.assign(blank().g, D.g); D.set = Object.assign(blank().set, D.set);
let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast('No se pudo guardar: memoria llena'); } }, 300); }
window.addEventListener('pagehide', () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const decks = () => Object.assign({ morfo: BUILTIN }, D.decks);
const deck = () => decks()[D.cur] || BUILTIN;
const P = () => D.prog[deck().id] || (D.prog[deck().id] = { c: {}, mq: {} });
const IV = [0, 6e5, 864e5, 2592e5, 6048e5, 13824e5, 3024e6];
const cardM = id => { const c = P().c[id]; return c ? Math.min(c.b, 5) / 5 : 0; };
function temaScore(ti) {
  const t = deck().temas[ti], n = t.tarjetas.length;
  const cm = n ? t.tarjetas.reduce((s, _, i) => s + cardM(ti + ':' + i), 0) / n : 0;
  const mq = P().mq[ti] || []; const qa = mq.length ? mq.reduce((a, b) => a + b, 0) / mq.length : null;
  return qa == null ? cm : (n ? .6 * cm + .4 * qa : qa);
}
const nota = () => { const T = deck().temas; return T.length ? 10 * T.reduce((s, _, i) => s + temaScore(i), 0) / T.length : 0; };
function counts() { let tot = 0, dom = 0, due = 0; const now = Date.now(); deck().temas.forEach((t, a) => t.tarjetas.forEach((_, b) => { tot++; const c = P().c[a + ':' + b]; if (c && c.b >= 4) dom++; if (!c || c.d <= now) due++; })); return { tot, dom, due }; }
function grade(id, q) { // q: 0 otra vez, 1 difícil, 2 bien, 3 fácil
  const C = P().c, c = C[id] || { b: 0, d: 0, n: 0, w: 0 }; c.n++;
  if (q === 0) { c.b = 0; c.w++; } else if (q === 1) c.b = Math.max(1, c.b); else if (q === 2) c.b = Math.min(6, c.b + 1); else c.b = Math.min(6, c.b + 2);
  c.d = Date.now() + IV[c.b]; C[id] = c;
}
function mqPush(ti, ok) { const m = P().mq[ti] = P().mq[ti] || []; m.push(ok ? 1 : 0); if (m.length > 30) m.shift(); }
const lvl = xp => Math.floor(Math.sqrt(xp / 150)) + 1;
const lvlXp = l => 150 * (l - 1) ** 2;
function addXp(n) {
  const before = lvl(D.g.xp); D.g.xp += n;
  const d = today(); if (D.g.st.d !== d) { D.g.st.n = D.g.st.d === yday() ? D.g.st.n + 1 : 1; D.g.st.d = d; }
  if (D.g.st.n >= 3) unlock('racha3'); if (D.g.st.n >= 7) unlock('racha7');
  if (counts().dom >= 50) unlock('domina50');
  save(); drawLvl();
  if (lvl(D.g.xp) > before) { confetti(); sfx('lvl'); toast('¡Subiste al nivel ' + lvl(D.g.xp) + '!'); }
}
function drawLvl() { $('#lvl span').textContent = 'Nv ' + lvl(D.g.xp); }
const ACH = {
  primera: ['1', 'Primera partida'], perfecto: ['10', 'Partida perfecta'], combo10: ['x10', 'Combo de 10'],
  sobrevive20: ['20', '20 seguidas en supervivencia'], racha3: ['3d', '3 días seguidos'], racha7: ['7d', '7 días seguidos'],
  domina50: ['50', '50 tarjetas dominadas'], voz10: ['10', '10 aciertos por voz'], voz50: ['50', '50 aciertos por voz'], examen9: ['9+', 'Examen con 9 o más']
};
function unlock(k) { if (D.g.ach[k]) return; D.g.ach[k] = today(); save(); setTimeout(() => { toast('Logro desbloqueado: ' + ACH[k][1]); sfx('lvl'); }, 600); }
function cardIds(ti) { const ids = []; deck().temas.forEach((t, a) => { if (ti !== 'all' && +ti !== a) return; t.tarjetas.forEach((_, b) => ids.push(a + ':' + b)); }); return ids; }
const card = id => { const [a, b] = id.split(':').map(Number); return { ti: a, ...deck().temas[a].tarjetas[b], tema: deck().temas[a].nombre }; };
const temaOpts = sel => `<option value="all">Todos los temas</option>` + deck().temas.map((t, i) => `<option value="${i}" ${String(sel) === String(i) ? 'selected' : ''}>${i + 1}. ${esc(t.nombre)}</option>`).join('');
function weighted(ids, n) { // prioriza lo débil/pendiente, pero con azar
  const now = Date.now();
  return ids.map(id => { const c = P().c[id]; let w = Math.random() * .8; if (!c) w += .7; else { w += (5 - Math.min(c.b, 5)) * .25 + c.w * .15; if (c.d <= now) w += .5; } return { id, w }; })
    .sort((a, b) => b.w - a.w).slice(0, n).map(x => x.id);
}

/* ============ sonido, vibración, confeti ============ */
let AC;
function sfx(k) {
  if (!D.set.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const seq = { ok: [[660, .08], [880, .12]], no: [[220, .18], [160, .22]], lvl: [[523, .1], [659, .1], [784, .1], [1047, .2]], tick: [[900, .03]] }[k];
    let t = AC.currentTime;
    seq.forEach(([f, d]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = k === 'no' ? 'sawtooth' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d); t += d * .9; });
  } catch (e) {}
}
const vib = p => { if (D.set.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('#fx'), x = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#ff5a4e', '#ffc23d', '#3a6df0', '#3ccf8e', '#7a4be0'];
  const ps = Array.from({ length: 120 }, () => ({ x: innerWidth / 2, y: innerHeight * .35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 4, c: pick(cols), a: Math.random() * 6 }));
  let f = 0;
  (function step() { x.clearRect(0, 0, cv.width, cv.height); ps.forEach(p => { p.vy += .45; p.x += p.vx; p.y += p.vy; p.a += .2; x.fillStyle = p.c; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); }); if (++f < 110) requestAnimationFrame(step); else x.clearRect(0, 0, cv.width, cv.height); })();
}
function plus(t, bad) { const d = document.createElement('div'); d.className = 'plus'; d.textContent = t; if (bad) d.style.color = 'var(--bad)'; document.body.append(d); setTimeout(() => d.remove(), 1000); }

/* ============ generador de preguntas ============ */
const STOP = new Set('el la los las un una unos unas de del al a en y o u que se su sus por para con sin es son lo le les como mas muy entre sobre hacia desde hasta cuando tiene tienen esta estan este esto ese esa ser hay pero si no ya tambien e ni cada otro otra otros otras parte forma hace hacen puede pueden todo toda todos todas mismo misma'.split(' '));
const bigWords = s => [...new Set(String(s).split(/[\s,.;:()«»"]+/).filter(w => w.length >= 6 && !STOP.has(norm(w)) && !/\d/.test(w)))];
function genQ(ti, avoid) {
  const T = deck().temas;
  const tis = ti === 'all' ? T.map((_, i) => i) : [+ti];
  const qpool = tis.flatMap(i => (T[i].preguntas || []).map((q, k) => ({ ti: i, k, ...q })));
  const ids = cardIds(ti);
  const types = [];
  if (qpool.length) types.push('mcq', 'mcq', 'mcq');
  if (ids.length >= 4) types.push('elige', 'elige', 'elige', 'vf', 'vf', 'completa', 'completa');
  if (!types.length) return null;
  for (let tries = 0; tries < 12; tries++) {
    const type = pick(types);
    if (type === 'mcq') {
      const q = pick(qpool); const key = 'q' + q.ti + '.' + q.k; if (avoid && avoid.has(key)) continue;
      const ord = shuf(q.o.map((_, i) => i));
      return { key, type, label: 'Examen', ti: q.ti, prompt: q.q, opts: ord.map(i => q.o[i]), correct: ord.indexOf(q.a), explain: 'Respuesta: ' + q.o[q.a] + (q.e ? '. ' + q.e : '') };
    }
    const id = weighted(ids.filter(i => !avoid || !avoid.has(i)), 6).sort(() => Math.random() - .5)[0] || pick(ids);
    const c = card(id);
    const same = cardIds(c.ti).filter(x => x !== id).map(card).filter(o => o.r !== c.r);
    const others = same.length >= 3 ? same : cardIds('all').filter(x => x !== id).map(card);
    if (type === 'elige') {
      const ds = shuf(others).slice(0, 3).map(o => o.r); if (ds.length < 3) continue;
      const opts = shuf([c.r, ...ds]);
      return { key: id, id, type, label: 'Elige la respuesta', ti: c.ti, prompt: c.p, opts, correct: opts.indexOf(c.r), explain: c.r };
    }
    if (type === 'vf') {
      const truth = Math.random() < .5; const shown = truth ? c.r : pick(others).r;
      return { key: id, id, type, label: '¿Verdadero o falso?', ti: c.ti, prompt: c.p, stmt: shown, opts: ['Verdadero', 'Falso'], correct: truth ? 0 : 1, explain: c.r };
    }
    if (type === 'completa') {
      const ws = bigWords(c.r); if (!ws.length) continue;
      const w = pick(ws); const pool = shuf([...new Set(others.flatMap(o => bigWords(o.r)))].filter(x => norm(x) !== norm(w) && !norm(c.r).includes(norm(x))));
      if (pool.length < 3) continue;
      const opts = shuf([w, ...pool.slice(0, 3)]);
      const blankd = c.r.replace(w, '_____');
      return { key: id, id, type, label: 'Completa la palabra', ti: c.ti, prompt: c.p, stmt: blankd, opts, correct: opts.indexOf(w), explain: c.r };
    }
  }
  return null;
}

/* ============ router ============ */
const V = $('#view');
const routes = { inicio, jugar, voz, tarjetas, mas, examen, resumen, importar, ajustes, logros };
let pref = { ti: 'all' };
function route() {
  stopVoice(); clearInterval(G.timer); clearInterval(EX.timer);
  let h = location.hash.slice(1); if (!routes[h]) h = 'inicio';
  const tab = ['examen', 'resumen', 'importar', 'ajustes', 'logros'].includes(h) ? 'mas' : h;
  $$('#tabs a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + tab));
  routes[h](); scrollTo(0, 0);
}
function go(h, ti) { if (ti != null) pref.ti = String(ti); if (location.hash === '#' + h) route(); else location.hash = h; }
window.addEventListener('hashchange', route);
function fillDecks() { $('#deckSel').innerHTML = Object.values(decks()).map(d => `<option value="${esc(d.id)}" ${d.id === deck().id ? 'selected' : ''}>${esc(d.nombre)}</option>`).join(''); }
$('#deckSel').onchange = e => { D.cur = e.target.value; pref.ti = 'all'; fc = null; save(); route(); };

/* ============ INICIO ============ */
function inicio() {
  const n = nota(), c = counts(), T = deck().temas;
  const sc = T.map((t, i) => ({ i, s: temaScore(i), t }));
  const weak = sc.slice().sort((a, b) => a.s - b.s)[0];
  const st = D.g.st.d === today() || D.g.st.d === yday() ? D.g.st.n : 0;
  V.innerHTML = `
  <div class="hero"><div class="ring"></div>
    <div class="sm" style="opacity:.8;position:relative">Tu nota si el examen fuera hoy</div>
    <div class="nt">${fmt(n)}<small>/ 10</small></div>
    <div class="hstats"><div><b>${c.dom}/${c.tot}</b>dominadas</div><div><b>${st}</b>días de racha</div><div><b>${c.due}</b>pendientes</div></div>
  </div>
  <div class="modes">
    <button class="mode m1" data-go="jugar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="6" width="20" height="12" rx="6"/><path d="M7 10v4M5 12h4"/></svg><b>Jugar</b><span>Preguntas al azar, vidas y combos</span></button>
    <button class="mode m2" data-go="voz"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg><b>Modo voz</b><span>Te pregunta en voz alta y respondes hablando</span></button>
    <button class="mode m3" data-go="tarjetas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/></svg><b>Tarjetas</b><span>${c.due} para repasar hoy</span></button>
    <button class="mode m4" id="sorpresa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/><circle cx="15" cy="9" r="1.3" fill="currentColor"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/></svg><b>Pregunta sorpresa</b><span>Una al azar, ya</span></button>
  </div>
  <div class="sec">Dominio por tema</div>
  <p class="sub" style="margin-bottom:4px">Lo más flojo: <b>${weak ? esc(weak.t.nombre) : '—'}</b>. Toca un tema para jugar con él.</p>
  ${sc.map(x => `<button class="tbar" data-t="${x.i}"><span>${x.i + 1}. ${esc(x.t.nombre)}</span><em>${Math.round(x.s * 100)}%</em><i><u style="width:${Math.round(x.s * 100)}%"></u></i></button>`).join('')}
  <div class="sec">Nivel ${lvl(D.g.xp)}</div>
  <div class="lvbar"><u style="width:${Math.round(100 * (D.g.xp - lvlXp(lvl(D.g.xp))) / (lvlXp(lvl(D.g.xp) + 1) - lvlXp(lvl(D.g.xp))))}%"></u></div>
  <p class="sm mut">${D.g.xp} puntos de experiencia · ${Object.keys(D.g.ach).length} de ${Object.keys(ACH).length} logros</p>
  ${installCard()}`;
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  $$('.tbar').forEach(b => b.onclick = () => go('jugar', b.dataset.t));
  $('#sorpresa').onclick = () => { G.mode = 'sorpresa'; pref.ti = 'all'; startGame('sorpresa'); location.hash = 'jugar'; };
  bindInstall();
}

/* ============ JUGAR ============ */
const G = { timer: null };
const MODES = {
  rapida: { n: 'Partida rápida', d: '10 preguntas, 20 s cada una', lim: 20 },
  superv: { n: 'Supervivencia', d: '3 vidas. ¿Hasta dónde llegas?', lim: 15 },
  reloj: { n: 'Contrarreloj', d: 'Todas las que puedas en 60 s', lim: 0 },
  sorpresa: { n: 'Pregunta sorpresa', d: 'Una pregunta al azar', lim: 0 }
};
function jugar() {
  if (G.on) return drawQ();
  if (G.end) return endGame();
  const best = D.g.best;
  V.innerHTML = `<h1 class="h1">Jugar</h1><p class="sub">Preguntas al azar de 4 tipos: examen, elige la respuesta, verdadero o falso y completa la palabra. Lo que fallas vuelve más seguido.</p>
  <label class="f">Tema<select class="in" id="gT">${temaOpts(pref.ti)}</select></label>
  <div class="col" style="margin-top:16px">${Object.entries(MODES).filter(([k]) => k !== 'sorpresa').map(([k, m]) => `<button class="btn b ${k === 'rapida' ? 'p' : ''}" data-m="${k}" style="flex-direction:column;min-height:72px;gap:0"><span style="font:700 18px Outfit,sans-serif">${m.n}</span><span class="sm" style="font-weight:400;opacity:.85">${m.d}${best[k + pref.ti] ? ' · récord ' + best[k + pref.ti] : ''}</span></button>`).join('')}</div>`;
  $('#gT').onchange = e => { pref.ti = e.target.value; jugar(); };
  $$('[data-m]').forEach(b => b.onclick = () => startGame(b.dataset.m));
}
function startGame(mode) {
  Object.assign(G, { on: true, end: false, mode, ti: pref.ti, i: 0, score: 0, ok: 0, streak: 0, maxStreak: 0, lives: 3, seen: new Set(), q: null, ans: null, left: 0, total: 60, t0: Date.now(), wrong: [] });
  nextQ();
}
function nextQ() {
  clearInterval(G.timer);
  const m = MODES[G.mode];
  if ((G.mode === 'rapida' && G.i >= 10) || (G.mode === 'superv' && G.lives <= 0) || (G.mode === 'reloj' && G.total <= 0) ) return finish();
  G.q = genQ(G.ti, G.seen);
  if (!G.q) { G.seen.clear(); G.q = genQ(G.ti); }
  if (!G.q) { G.on = false; V.innerHTML = '<p>Este tema no tiene suficientes preguntas.</p>'; return; }
  G.seen.add(G.q.key); G.ans = null; G.left = m.lim;
  drawQ();
  if (m.lim) G.timer = setInterval(() => { G.left -= .25; drawTimer(); if (G.left <= 0) answer(-1); }, 250);
  if (G.mode === 'reloj') G.timer = setInterval(() => { G.total -= .25; drawTimer(); if (G.total <= 0) { clearInterval(G.timer); if (G.ans == null) finish(); } }, 250);
}
function drawTimer() {
  const u = $('#gtm'); if (!u) return;
  const p = G.mode === 'reloj' ? G.total / 60 : G.left / MODES[G.mode].lim;
  u.style.width = Math.max(0, p * 100) + '%'; u.classList.toggle('lo', p < .3);
  const s = $('#gsec'); if (s) s.textContent = Math.ceil(G.mode === 'reloj' ? G.total : G.left) + ' s';
}
const heart = on => `<svg viewBox="0 0 24 24" fill="${on ? 'var(--acc)' : 'none'}" stroke="var(--acc)" stroke-width="2"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/></svg>`;
function drawQ() {
  const q = G.q, a = G.ans != null, m = MODES[G.mode];
  const mult = Math.min(3, 1 + Math.floor(G.streak / 3) * .5);
  V.innerHTML = `
  <div class="ghud"><button class="back" id="gq">Salir</button>
    ${G.mode === 'superv' ? `<div class="hearts">${[0, 1, 2].map(i => heart(i < G.lives)).join('')}</div>` : G.mode === 'rapida' ? `<span class="mut sm">${G.i + 1} / 10</span>` : ''}
    ${G.streak >= 3 ? `<span class="combo">x${String(mult).replace('.', ',')} combo</span>` : ''}
    <span class="score">${G.score}</span></div>
  ${m.lim || G.mode === 'reloj' ? `<div class="row" style="gap:8px;flex-wrap:nowrap"><div class="timer" style="flex:1;margin:0"><u id="gtm" style="width:100%"></u></div><b id="gsec" class="sm" style="width:36px;text-align:right"></b></div><div style="height:14px"></div>` : ''}
  <div class="card">
    <span class="qtype">${esc(q.label)}</span><div class="sm mut">${esc(deck().temas[q.ti].nombre)}</div>
    <div class="qt" style="margin-top:6px">${esc(q.prompt)}</div>
    ${q.stmt ? `<div class="stmt">${esc(q.stmt)}</div>` : ''}
    <div class="${q.type === 'vf' ? 'vf' : 'opts'}">${q.opts.map((o, i) => { let cl = ''; if (a) { if (i === q.correct) cl = 'ok'; else if (i === G.ans) cl = 'no'; } return `<button class="opt ${cl}" data-i="${i}" ${a ? 'disabled' : ''}>${q.type === 'vf' ? '' : `<b>${'ABCD'[i]}</b>`}<span>${esc(o)}</span></button>`; }).join('')}</div>
    ${a ? feedback() : ''}
  </div>`;
  drawTimer();
  $('#gq').onclick = async () => { clearInterval(G.timer); if (G.mode === 'sorpresa') { G.on = false; return go('inicio'); } if (await ask('¿Salir de la partida?', 'Se perderá esta partida.', 'Salir')) { G.on = false; G.end = false; go('jugar'); } else if (G.ans == null) { nextQTimerResume(); } };
  $$('.opt').forEach(b => b.onclick = () => answer(+b.dataset.i));
  const nx = $('#gnext'); if (nx) { nx.onclick = nextQ; nx.focus({ preventScroll: true }); }
}
function nextQTimerResume() {
  const m = MODES[G.mode];
  if (m.lim) G.timer = setInterval(() => { G.left -= .25; drawTimer(); if (G.left <= 0) answer(-1); }, 250);
  if (G.mode === 'reloj') G.timer = setInterval(() => { G.total -= .25; drawTimer(); if (G.total <= 0) { clearInterval(G.timer); finish(); } }, 250);
}
function feedback() {
  const q = G.q, ok = G.ans === q.correct;
  if (ok) return `<div class="fbk ok"><h3>${pick(['¡Correcto!', '¡Bien ahí!', '¡Exacto!', '¡Genial!', '¡Perfecto!'])}</h3><p>${esc(q.explain)}</p>${G.mode === 'reloj' ? '' : '<button class="btn p b" id="gnext" style="margin-top:12px">Continuar</button>'}</div>`;
  return `<div class="fbk no"><h3>${G.ans === -1 ? '¡Se acabó el tiempo!' : 'Casi…'}</h3><p><b>La correcta:</b> ${esc(q.explain)}</p><button class="btn p b" id="gnext" style="margin-top:12px">Continuar</button></div>`;
}
function answer(i) {
  if (G.ans != null) return;
  const q = G.q, ok = i === q.correct; G.ans = i;
  if (G.mode !== 'reloj') clearInterval(G.timer);
  if (ok) {
    G.streak++; G.maxStreak = Math.max(G.maxStreak, G.streak); G.ok++;
    const mult = Math.min(3, 1 + Math.floor((G.streak - 1) / 3) * .5);
    const lim = MODES[G.mode].lim; const pts = Math.round((100 + (lim ? 50 * G.left / lim : 0)) * mult);
    G.score += pts; plus('+' + pts); sfx('ok'); vib(25);
    if (G.streak >= 10) unlock('combo10');
    if (G.mode === 'superv' && G.ok >= 20) unlock('sobrevive20');
  } else {
    G.streak = 0; G.lives--; sfx('no'); vib([60, 40, 60]); G.wrong.push(q);
    if (G.mode === 'reloj') { G.total = Math.max(0, G.total - 3); plus('-3 s', true); }
  }
  if (q.id) grade(q.id, ok ? 2 : 0);
  mqPush(q.ti, ok); G.i++;
  addXp(ok ? 5 : 1);
  drawQ();
  if (G.mode === 'reloj' && ok) setTimeout(() => { if (G.on && G.ans != null) nextQ(); }, 650);
}
function finish() {
  clearInterval(G.timer); G.on = false; G.end = true;
  D.g.games++; unlock('primera');
  const k = G.mode + G.ti; G.record = G.mode !== 'sorpresa' && G.score > (D.g.best[k] || 0) && G.score > 0;
  if (G.record) D.g.best[k] = G.score;
  if (G.mode === 'rapida' && G.ok === 10) unlock('perfecto');
  addXp(G.ok * 5 + (G.record ? 50 : 0));
  save(); endGame();
  if (G.record || (G.mode === 'rapida' && G.ok >= 9)) confetti();
}
function endGame() {
  if (G.mode === 'sorpresa') { G.end = false; return inicio(); }
  const n = G.i, acc = n ? Math.round(100 * G.ok / n) : 0;
  V.innerHTML = `<div class="card" style="text-align:center;padding:26px 18px">
    <div class="mut sm">${MODES[G.mode].n}</div>
    <div class="endbig">${G.score}</div><div class="mut">puntos${G.record ? ' · <b style="color:var(--gold)">¡nuevo récord!</b>' : ''}</div>
    <div class="hstats" style="color:var(--ink)"><div style="background:var(--bg)"><b>${G.ok}/${n}</b>aciertos</div><div style="background:var(--bg)"><b>${acc}%</b>precisión</div><div style="background:var(--bg)"><b>x${G.maxStreak}</b>mejor racha</div></div>
    <div class="col" style="margin-top:18px"><button class="btn p b" id="gag">Jugar otra vez</button><button class="btn b" id="gmenu">Cambiar modo</button></div></div>
  ${G.wrong.length ? `<div class="sec">Repasa lo que fallaste</div>${G.wrong.map(q => `<div class="qa"><b>${esc(q.prompt)}</b>${esc(q.explain)}</div>`).join('')}` : ''}`;
  $('#gag').onclick = () => startGame(G.mode);
  $('#gmenu').onclick = () => { G.end = false; jugar(); };
}

/* ============ VOZ ============ */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const VS = { on: false, tok: 0, state: 'idle', q: null, live: '', res: null, ti: 'all', done: 0, ok: 0, rec: null };
const LANG = (navigator.language || 'es-ES').toLowerCase().startsWith('es') ? navigator.language : 'es-ES';
let voices = [];
function loadVoices() { if (!window.speechSynthesis) return; voices = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith('es')); }
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function speak(text) {
  return new Promise(res => {
    if (!window.speechSynthesis) return res();
    const parts = String(text).match(/[^.!?;]+[.!?;]*/g) || [text];
    let i = 0; const tok = VS.tok;
    const next = () => {
      if (i >= parts.length || tok !== VS.tok) return res();
      const u = new SpeechSynthesisUtterance(parts[i++].trim()); u.lang = LANG; u.rate = D.set.rate;
      const v = voices.find(v => v.name === D.set.voice) || voices.find(v => v.lang.replace('_', '-').toLowerCase() === LANG.toLowerCase()) || voices[0]; if (v) u.voice = v;
      u.onend = next; u.onerror = next; speechSynthesis.speak(u);
    };
    speechSynthesis.cancel(); next();
  });
}
function listen() {
  return new Promise(res => {
    if (!SR) return res({ text: '', alts: [], err: 'unsupported' });
    const r = new SR(); r.lang = LANG; r.interimResults = true; r.maxAlternatives = 3; r.continuous = false;
    let fin = '', interim = '', alts = [], err = null, done = false;
    const end = () => { if (done) return; done = true; clearTimeout(kill); res({ text: (fin || interim).trim(), alts, err }); };
    r.onresult = e => { interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const R = e.results[i]; if (R.isFinal) { fin += R[0].transcript + ' '; for (let k = 1; k < R.length; k++) alts.push(R[k].transcript); } else interim += R[0].transcript; } VS.live = (fin + interim).trim(); drawLive(); };
    r.onerror = e => { err = e.error; };
    r.onend = end;
    const kill = setTimeout(() => { try { r.stop(); } catch (e) {} }, 15000);
    VS.rec = r;
    try { r.start(); } catch (e) { err = 'start'; end(); }
  });
}
function stopVoice() { if (!VS.on && !VS.rec) return; VS.on = false; VS.tok++; VS.state = 'idle'; try { VS.rec && VS.rec.abort(); } catch (e) {} VS.rec = null; if (window.speechSynthesis) speechSynthesis.cancel(); }
// compara lo dicho con la respuesta
function lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; const m = []; for (let i = 0; i <= a.length; i++) { m[i] = [i]; for (let j = 1; j <= b.length; j++) m[i][j] = i ? Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; } return m[a.length][b.length]; }
const wmatch = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5)) || (a.length >= 4 && lev(a, b) <= (a.length > 7 ? 2 : 1));
const kw = s => [...new Set(norm(s).split(' ').filter(w => (w.length > 2 || /\d/.test(w)) && !STOP.has(w)))];
function scoreSpeech(said, answer) {
  const A = kw(answer), S = kw(said); if (!A.length) return { s: 0, hits: new Set() };
  const hits = new Set(A.filter(a => S.some(s => wmatch(a, s))));
  const need = A.length <= 3 ? .6 : A.length <= 6 ? .4 : A.length <= 10 ? .35 : .28;
  return { s: Math.min(1, hits.size / A.length / need), hits };
}
function highlight(answer, hits) {
  return String(answer).split(/(\s+)/).map(w => { const n = norm(w); if (!n || STOP.has(n) || (n.length <= 2 && !/\d/.test(n))) return esc(w); return [...hits].some(h => h === n || wmatch(h, n)) ? `<span class="hit">${esc(w)}</span>` : `<span class="miss">${esc(w)}</span>`; }).join('');
}
function letterOf(said, opts) {
  const n = norm(said).replace(/^(la|opcion|letra|es la|es)\s+/, '').trim();
  const L = { a: ['a', 'ah', 'la a'], b: ['b', 'be', 've', 'be larga', 'la b'], c: ['c', 'ce', 'se', 'la c'], d: ['d', 'de', 'la d'] };
  for (const [k, v] of Object.entries(L)) if (v.includes(n) || n.startsWith(k + ' ')) return 'abcd'.indexOf(k);
  let best = -1, bs = 0; opts.forEach((o, i) => { const s = scoreSpeech(said, o).s; if (s > bs) { bs = s; best = i; } });
  return bs >= .6 ? best : -1;
}
const isCmd = (t, ws) => ws.some(w => norm(t).includes(w));
function nextVQ() {
  const t = D.set.vtype;
  const T = deck().temas, tis = VS.ti === 'all' ? T.map((_, i) => i) : [+VS.ti];
  const qpool = tis.flatMap(i => (T[i].preguntas || []).map(q => ({ ti: i, ...q })));
  const useMcq = t === 'opciones' || (t === 'mixto' && qpool.length && Math.random() < .4);
  if (useMcq && qpool.length) { const q = pick(qpool); return { kind: 'mcq', ti: q.ti, p: q.q, o: q.o, a: q.a, r: q.o[q.a], say: q.q + '. ' + q.o.map((o, i) => 'ABCD'[i] + ': ' + o).join('. ') }; }
  const ids = cardIds(VS.ti); const id = weighted(ids.filter(x => x !== (VS.q && VS.q.id)), 5).sort(() => Math.random() - .5)[0];
  const c = card(id); return { kind: 'libre', id, ti: c.ti, p: c.p, r: c.r, say: c.p };
}
function voz() {
  const can = !!SR, tts = !!window.speechSynthesis;
  const st = { idle: 'Listo para empezar', speaking: 'Leyendo la pregunta…', listening: 'Te escucho… responde', checking: 'Revisando…', think: 'Piensa la respuesta…', result: '' }[VS.state] ?? '';
  const q = VS.q, r = VS.res;
  V.innerHTML = `<h1 class="h1">Modo voz</h1>
  ${!tts ? '<div class="card" style="border-color:var(--bad)">Tu navegador no puede leer en voz alta.</div>' : ''}
  ${!can ? '<div class="card sm" style="margin-bottom:12px">Tu navegador no permite responder con la voz (en iPhone, abre la app en Safari; en Android, usa Chrome). Igual puedes usar el modo <b>Solo escuchar</b> o tocar los botones para calificarte.</div>' : ''}
  ${!VS.on ? `<div class="col">
    <label class="f">Tema<select class="in" id="vT">${temaOpts(VS.ti)}</select></label>
    <div class="seg" id="vType">${[['libre', 'Respuesta libre'], ['opciones', 'Opciones A-D'], ['mixto', 'Mixto'], ['escuchar', 'Solo escuchar']].map(([k, n]) => `<button data-k="${k}" class="${D.set.vtype === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <p class="sm mut" style="margin:0">${{ libre: 'Te lee la pregunta, respondes con tus palabras y la app revisa si dijiste las ideas clave.', opciones: 'Te lee la pregunta y las opciones; di la letra («be», «la c») o la respuesta.', mixto: 'Mezcla respuesta libre y opciones.', escuchar: 'Como un podcast: te lee pregunta y respuesta para repasar caminando o en el bus.' }[D.set.vtype]}</p>
  </div>` : `<div class="sm mut" style="text-align:center">${VS.done} preguntas · ${VS.ok} correctas</div>`}
  <button class="mic ${VS.state === 'listening' ? 'lis' : VS.state === 'speaking' ? 'spk' : ''}" id="vMic" aria-label="${VS.on ? 'Pausar' : 'Empezar'}">${VS.on ? '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>'}</button>
  <div class="vst">${VS.on ? esc(st) : 'Toca el micrófono para empezar'}</div>
  ${q ? `<div class="card" style="margin-top:10px"><span class="qtype">${q.kind === 'mcq' ? 'Opciones' : 'Pregunta'}</span><div class="qt">${esc(q.p)}</div>
    ${q.kind === 'mcq' ? `<div class="opts">${q.o.map((o, i) => `<div class="opt ${r && i === q.a ? 'ok' : r && i === r.pick && !r.ok ? 'no' : ''}"><b>${'ABCD'[i]}</b><span>${esc(o)}</span></div>`).join('')}</div>` : ''}
    <div class="live" id="vLive">${VS.live ? '«' + esc(VS.live) + '»' : ''}</div>
    ${r ? `<div class="fbk ${r.ok ? 'ok' : 'no'}"><h3>${r.listen ? 'Respuesta' : r.ok ? '¡Correcto!' : r.part ? 'Casi' : 'No era eso'}</h3>${q.kind === 'libre' ? `<p>${highlight(q.r, r.hits)}</p><p class="sm mut" style="margin-top:6px">Verde: ideas que dijiste. Rojo: lo que faltó.</p>` : `<p>${esc(q.r)}</p>`}</div>` : ''}
  </div>
  ${VS.on && D.set.vtype !== 'escuchar' ? `<div class="vctrl"><button class="btn" id="vRep">Repetir</button><button class="btn" id="vNo">No sé</button>${r && !r.ok && !r.listen ? '<button class="btn" id="vYes" style="grid-column:1/-1;border-color:var(--ok)">Yo tenía razón, cuenta como correcta</button>' : ''}<button class="btn" id="vSkip" style="grid-column:1/-1">Saltar</button></div>` : ''}` : ''}
  ${!VS.on ? `<div class="card" style="margin-top:16px"><label class="f">Velocidad de lectura: <span id="vRv">${D.set.rate}x</span><input type="range" id="vRate" min=".6" max="1.6" step=".1" value="${D.set.rate}" style="accent-color:var(--acc)"></label>
    ${voices.length > 1 ? `<label class="f" style="margin-top:12px">Voz<select class="in" id="vVoice">${voices.map(v => `<option ${v.name === D.set.voice ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>` : ''}
    <p class="sm mut" style="margin:12px 0 0">Di «no sé», «repetir» o «siguiente» en cualquier momento.</p></div>` : ''}`;
  $('#vMic').onclick = () => { if (VS.on) { stopVoice(); voz(); } else startVoice(); };
  const vt = $('#vT'); if (vt) vt.onchange = e => { VS.ti = e.target.value; };
  $$('#vType button').forEach(b => b.onclick = () => { D.set.vtype = b.dataset.k; save(); voz(); });
  const rt = $('#vRate'); if (rt) rt.oninput = e => { D.set.rate = +e.target.value; $('#vRv').textContent = D.set.rate + 'x'; save(); };
  const vv = $('#vVoice'); if (vv) vv.onchange = e => { D.set.voice = e.target.value; save(); speak('Hola, así suena mi voz.'); };
  const rep = $('#vRep'); if (rep) rep.onclick = () => restartQ(false);
  const no = $('#vNo'); if (no) no.onclick = () => { VS.force = 'nose'; try { VS.rec && VS.rec.stop(); } catch (e) {} if (VS.state !== 'listening') restartQ(false, 'nose'); };
  const sk = $('#vSkip'); if (sk) sk.onclick = () => restartQ(true);
  const ys = $('#vYes'); if (ys) ys.onclick = () => { if (VS.q.id) grade(VS.q.id, 2); VS.ok++; D.g.vOk++; VS.res.ok = true; mqPush(VS.q.ti, true); addXp(4); voz(); toast('Contada como correcta'); };
}
function drawLive() { const l = $('#vLive'); if (l) l.textContent = VS.live ? '«' + VS.live + '»' : ''; }
function setVS(s) { VS.state = s; if (location.hash === '#voz') voz(); }
function startVoice() {
  if (!window.speechSynthesis) return toast('Tu navegador no puede leer en voz alta');
  VS.on = true; VS.done = 0; VS.ok = 0; VS.q = null; vLoop(true);
}
function restartQ(next, force) { VS.tok++; try { VS.rec && VS.rec.abort(); } catch (e) {} speechSynthesis.cancel(); VS.on = true; vLoop(next, force); }
async function vLoop(next, force) {
  const tok = ++VS.tok; const alive = () => VS.on && tok === VS.tok;
  while (alive()) {
    if (next || !VS.q) { VS.q = nextVQ(); }
    next = true; VS.live = ''; VS.res = null; VS.force = null;
    const q = VS.q;
    if (force === 'nose') { force = null; await reveal(q, alive); if (!alive()) return; continue; }
    setVS('speaking'); await speak(q.say); if (!alive()) return;
    if (D.set.vtype === 'escuchar' || !SR) {
      if (!SR && D.set.vtype !== 'escuchar') { setVS('result'); VS.on = true; await sleep(4000); if (!alive()) return; }
      setVS('think'); await sleep(2500); if (!alive()) return;
      VS.res = { ok: true, listen: true, hits: new Set(kw(q.r)) }; setVS('result');
      await speak('Respuesta: ' + q.r); if (!alive()) return; VS.done++; if (q.id) addXp(1);
      await sleep(1500); continue;
    }
    let res, tries = 0;
    while (true) {
      setVS('listening'); sfx('tick'); res = await listen(); if (!alive()) return;
      if (VS.force === 'nose') break;
      if (res.err === 'not-allowed' || res.err === 'service-not-allowed') { stopVoice(); voz(); toast('Permite el micrófono para responder con la voz'); return; }
      if (!res.text && tries < 1) { tries++; setVS('speaking'); await speak('No te escuché. Responde de nuevo.'); if (!alive()) return; continue; }
      break;
    }
    const t = res.text;
    if (VS.force === 'nose' || isCmd(t, ['no se', 'no lo se', 'ni idea', 'paso'])) { await reveal(q, alive); if (!alive()) return; continue; }
    if (isCmd(t, ['repetir', 'repite', 'otra vez'])) { next = false; continue; }
    if (isCmd(t, ['siguiente', 'saltar', 'salta'])) continue;
    if (isCmd(t, ['detener', 'parar', 'basta'])) { stopVoice(); voz(); return; }
    if (!t) { await reveal(q, alive); if (!alive()) return; continue; }
    setVS('checking');
    let ok, part = false, hits = new Set(), pickI = -1;
    if (q.kind === 'mcq') { pickI = letterOf(t, q.o); ok = pickI === q.a; }
    else { const cands = [t, ...res.alts].map(x => scoreSpeech(x, q.r)).sort((a, b) => b.s - a.s); hits = cands[0].hits; ok = cands[0].s >= 1; part = !ok && cands[0].s >= .5; }
    VS.res = { ok, part, hits, pick: pickI }; VS.done++;
    if (ok) { VS.ok++; D.g.vOk++; if (D.g.vOk >= 10) unlock('voz10'); if (D.g.vOk >= 50) unlock('voz50'); sfx('ok'); vib(25); }
    else { sfx('no'); vib([60, 40, 60]); }
    if (q.id) grade(q.id, ok ? 2 : part ? 1 : 0);
    mqPush(q.ti, ok); addXp(ok ? 6 : 1);
    setVS('result');
    await speak(ok ? pick(['¡Correcto!', '¡Muy bien!', '¡Exacto!', '¡Eso es!']) : (part ? 'Casi. La respuesta completa es: ' : 'No. La respuesta es: ') + q.r);
    if (!alive()) return;
    await sleep(ok ? 900 : 2200);
  }
}
async function reveal(q, alive) {
  VS.res = { ok: false, hits: new Set(), pick: -1 }; VS.done++;
  if (q.id) grade(q.id, 0); mqPush(q.ti, false); setVS('result');
  await speak('La respuesta es: ' + q.r); if (!alive()) return; await sleep(2000);
}

/* ============ TARJETAS ============ */
let fc = null;
function buildFC(ti, mode) {
  const now = Date.now(), C = P().c, ids = cardIds(ti);
  let q;
  if (mode === 'falladas') q = ids.filter(id => C[id] && (C[id].w > 0 || C[id].b < 3)).sort((x, y) => C[y].w - C[x].w);
  else if (mode === 'azar') q = shuf(ids);
  else q = ids.filter(id => C[id] && C[id].d <= now).concat(shuf(ids.filter(id => !C[id])));
  fc = { ti, mode, q: q.slice(0, mode === 'azar' ? 999 : 20), i: 0, flip: false };
  fc.n = fc.q.length;
}
function tarjetas() {
  if (!fc || fc.ti !== pref.ti) buildFC(pref.ti, 'pend');
  const id = fc.q[fc.i];
  const head = `<h1 class="h1">Tarjetas</h1>
    <div class="col"><select class="in" id="fT" aria-label="Tema">${temaOpts(fc.ti)}</select>
    <div class="seg" id="fM">${[['pend', 'Pendientes'], ['falladas', 'Falladas'], ['azar', 'Al azar']].map(([k, n]) => `<button data-k="${k}" class="${fc.mode === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <div class="prog"><u style="width:${fc.q.length ? Math.round(100 * fc.i / fc.q.length) : 0}%"></u></div>`;
  if (!id) {
    V.innerHTML = head + `<div class="card" style="text-align:center;padding:30px 18px"><div class="endbig" style="font-size:54px">${fc.n ? '¡Listo!' : 'Al día'}</div><p class="mut">${fc.n ? 'Repasaste ' + fc.n + ' tarjetas. Nota estimada: ' + fmt(nota()) : 'No hay tarjetas pendientes aquí.'}</p><div class="col"><button class="btn p b" id="fA">Repasar al azar</button><button class="btn b" id="fG">Jugar con este tema</button></div></div>`;
    $('#fA').onclick = () => { buildFC(fc.ti, 'azar'); tarjetas(); };
    $('#fG').onclick = () => go('jugar', fc.ti);
  } else {
    const c = card(id), s = P().c[id];
    V.innerHTML = head + `<div class="row sm mut" style="justify-content:space-between;margin-bottom:8px"><span>${fc.i + 1} de ${fc.q.length} · ${s ? 'nivel ' + Math.min(s.b, 5) + '/5' : 'nueva'}</span><button class="btn ico" id="fS" aria-label="Leer en voz alta"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg></button></div>
      <div class="fc" id="card" role="button" tabindex="0"><span class="tg">${esc(c.tema)}</span><span class="tq">${esc(c.p)}</span>${fc.flip ? `<span class="ta">${esc(c.r)}</span>` : `<span class="tg">Piensa la respuesta y toca para ver</span>`}</div>
      ${fc.flip ? `<div class="rates"><button class="btn" data-r="0" style="border-color:var(--bad)">Otra vez<small>no sabía</small></button><button class="btn" data-r="1">Difícil<small>con dudas</small></button><button class="btn" data-r="2">Bien<small>la sabía</small></button><button class="btn" data-r="3" style="border-color:var(--ok)">Fácil<small>perfecta</small></button></div><p class="sm mut" style="text-align:center">Desliza la tarjeta: derecha = Bien · izquierda = Otra vez</p>` : ''}`;
    const el = $('#card');
    el.onclick = () => { if (el.dataset.sw) return; fc.flip = !fc.flip; tarjetas(); };
    el.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); el.click(); } };
    let x0 = null;
    el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchmove', e => { if (x0 == null || !fc.flip) return; const dx = e.touches[0].clientX - x0; el.style.transform = `translateX(${dx}px) rotate(${dx / 25}deg)`; }, { passive: true });
    el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; el.style.transform = ''; if (fc.flip && Math.abs(dx) > 90) { el.dataset.sw = 1; rateFC(dx > 0 ? 2 : 0); } });
    $$('[data-r]').forEach(b => b.onclick = () => rateFC(+b.dataset.r));
    $('#fS').onclick = () => speak(c.p + (fc.flip ? '. ' + c.r : ''));
  }
  $('#fT').onchange = e => { pref.ti = e.target.value; buildFC(pref.ti, fc.mode); tarjetas(); };
  $$('#fM button').forEach(b => b.onclick = () => { buildFC(fc.ti, b.dataset.k); tarjetas(); });
}
function rateFC(r) {
  const id = fc.q[fc.i]; grade(id, r);
  if (r === 0) fc.q.splice(Math.min(fc.i + 4, fc.q.length), 0, id);
  r >= 2 ? (sfx('ok'), vib(15)) : r === 0 && vib(40);
  addXp(r ? 2 : 1); fc.i++; fc.flip = false; tarjetas();
}
document.addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select')) return;
  const h = location.hash;
  if (h === '#tarjetas' && fc && fc.q[fc.i]) { if (e.key === ' ') { e.preventDefault(); fc.flip = !fc.flip; tarjetas(); } else if (fc.flip && '1234'.includes(e.key) && e.key.length === 1) rateFC(+e.key - 1); }
  if (h === '#jugar' && G.on && G.q) { if (G.ans == null && '1234'.includes(e.key) && e.key.length === 1 && +e.key <= G.q.opts.length) answer(+e.key - 1); else if (G.ans != null && e.key === 'Enter' && document.activeElement?.id !== 'gnext') nextQ(); }
});

/* ============ MÁS ============ */
const ICO = {
  ex: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></svg>',
  rs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 16V4M6 10l6-6 6 6M4 20h16"/></svg>',
  st: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  tr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>'
};
function mas() {
  V.innerHTML = `<h1 class="h1">Más</h1><div class="menu" style="margin-top:12px">
    <button data-go="examen">${ICO.ex}<div><b>Examen</b><span>Simulacro de opción múltiple con nota</span></div></button>
    <button data-go="resumen">${ICO.rs}<div><b>Resumen</b><span>Todo el contenido, con buscador y lectura en voz alta</span></div></button>
    <button data-go="importar">${ICO.up}<div><b>Subir PDF o materia</b><span>Agrega otra guía de estudio</span></div></button>
    <button data-go="logros">${ICO.tr}<div><b>Logros y récords</b><span>${Object.keys(D.g.ach).length} de ${Object.keys(ACH).length} desbloqueados</span></div></button>
    <button data-go="ajustes">${ICO.st}<div><b>Ajustes y copia de seguridad</b><span>Sonido, vibración, guardar tu progreso</span></div></button>
  </div>${installCard()}`;
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  bindInstall();
}
const backBtn = () => `<button class="back" onclick="location.hash='mas'">‹ Más</button>`;

/* ---- examen ---- */
const EX = { timer: null };
function examen() {
  if (EX.on) return drawEx();
  const T = deck().temas, nq = (pref.ti === 'all' ? T : [T[+pref.ti]]).reduce((s, t) => s + (t.preguntas || []).length, 0);
  V.innerHTML = backBtn() + `<h1 class="h1">Examen</h1><p class="sub">Como el examen real: sin pistas hasta el final.</p>
  <div class="col"><label class="f">Tema<select class="in" id="eT">${temaOpts(pref.ti)}</select></label>
  <label class="f">Preguntas<select class="in" id="eN"><option value="10">10</option><option value="20" selected>20</option><option value="999">Todas (${nq})</option></select></label>
  <button class="btn p b" id="eGo" ${nq ? '' : 'disabled'}>Empezar</button></div>
  ${nq ? '' : '<p class="mut">Este tema no tiene preguntas de opción múltiple. Usa «Jugar», que crea preguntas a partir de las tarjetas.</p>'}`;
  $('#eT').onchange = e => { pref.ti = e.target.value; examen(); };
  $('#eGo').onclick = () => {
    let pool = []; T.forEach((t, i) => { if (pref.ti !== 'all' && +pref.ti !== i) return; (t.preguntas || []).forEach(q => pool.push({ ti: i, ...q })); });
    pool = shuf(pool).slice(0, +$('#eN').value).map(q => { const ord = shuf(q.o.map((_, k) => k)); return { ...q, opts: ord.map(k => q.o[k]), correct: ord.indexOf(q.a) }; });
    Object.assign(EX, { on: true, qs: pool, i: 0, ans: [] }); drawEx();
  };
}
function drawEx() {
  if (EX.i >= EX.qs.length) return endEx();
  const q = EX.qs[EX.i];
  V.innerHTML = `<div class="row" style="justify-content:space-between"><button class="back" id="eQ">Salir</button><span class="mut sm">${EX.i + 1} de ${EX.qs.length}</span></div>
  <div class="prog"><u style="width:${100 * EX.i / EX.qs.length}%"></u></div>
  <div class="card"><div class="sm mut">${esc(deck().temas[q.ti].nombre)}</div><div class="qt" style="margin-top:6px">${esc(q.q)}</div>
  <div class="opts">${q.opts.map((o, i) => `<button class="opt" data-i="${i}"><b>${'ABCD'[i]}</b><span>${esc(o)}</span></button>`).join('')}</div></div>`;
  $$('.opt').forEach(b => b.onclick = () => { EX.ans.push(+b.dataset.i); EX.i++; vib(10); drawEx(); });
  $('#eQ').onclick = async () => { if (await ask('¿Salir del examen?', 'Se perderán tus respuestas.', 'Salir')) { EX.on = false; examen(); } };
}
function endEx() {
  EX.on = false;
  const ok = EX.qs.filter((q, i) => EX.ans[i] === q.correct).length, n = EX.qs.length, s = n ? 10 * ok / n : 0;
  EX.qs.forEach((q, i) => mqPush(q.ti, EX.ans[i] === q.correct));
  if (s >= 9 && n >= 10) unlock('examen9');
  addXp(ok * 3); if (s >= 9) confetti();
  const wrong = EX.qs.map((q, i) => ({ q, a: EX.ans[i] })).filter(x => x.a !== x.q.correct);
  V.innerHTML = `<div class="card" style="text-align:center;padding:26px 18px"><div class="mut sm">Tu nota</div><div class="endbig" style="color:${s >= 7 ? 'var(--ok)' : 'var(--bad)'}">${fmt(s)}</div><p>${ok} de ${n} correctas. ${s >= 9.5 ? '¡Nivel 10!' : s >= 7 ? 'Bien, repasa los errores para el 10.' : 'Repasa estos temas y vuelve a intentarlo.'}</p><button class="btn p b" id="eAg">Otro examen</button></div>
  ${wrong.length ? `<div class="sec">Tus errores</div>${wrong.map(x => `<div class="qa"><b>${esc(x.q.q)}</b><span style="color:var(--bad)">Tu respuesta: ${esc(x.q.opts[x.a])}</span><br><span style="color:var(--ok)">Correcta: ${esc(x.q.opts[x.q.correct])}</span></div>`).join('')}` : ''}`;
  $('#eAg').onclick = examen;
}

/* ---- resumen ---- */
function resumen() {
  V.innerHTML = backBtn() + `<h1 class="h1">Resumen</h1><input class="in" id="rQ" type="search" placeholder="Buscar: masetero, nefrona, rumen…" aria-label="Buscar" style="margin:8px 0 14px"><div id="rL"></div>`;
  const draw = () => {
    const q = norm($('#rQ').value);
    const hl = s => { const e = esc(s); if (!q) return e; return e.replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => '<mark>' + m + '</mark>'); };
    $('#rL').innerHTML = deck().temas.map((t, i) => {
      const cards = t.tarjetas.filter(c => !q || norm(c.p + ' ' + c.r).includes(q)), sum = (t.resumen || []).filter(r => !q || norm(r).includes(q));
      if (q && !cards.length && !sum.length) return '';
      return `<details ${q ? 'open' : ''}><summary>${i + 1}. ${esc(t.nombre)}</summary>
        ${sum.length ? `<ul style="padding-left:20px;margin-top:0">${sum.map(r => `<li>${hl(r)}</li>`).join('')}</ul>` : ''}
        <div class="row" style="margin-bottom:8px"><button class="btn" data-spk="${i}">Escuchar resumen</button><button class="btn" data-play="${i}">Jugar este tema</button></div>
        ${cards.map(c => `<div class="qa"><b>${hl(c.p)}</b>${hl(c.r)}</div>`).join('')}</details>`;
    }).join('') || '<p class="mut">Sin resultados.</p>';
    $$('[data-spk]').forEach(b => b.onclick = () => { const t = deck().temas[+b.dataset.spk]; VS.tok++; speak(t.nombre + '. ' + ((t.resumen || []).join('. ') || t.tarjetas.map(c => c.p + ' ' + c.r).join('. '))); });
    $$('[data-play]').forEach(b => b.onclick = () => go('jugar', b.dataset.play));
  };
  $('#rQ').oninput = draw; draw();
}

/* ---- logros ---- */
function logros() {
  const best = Object.entries(D.g.best);
  V.innerHTML = backBtn() + `<h1 class="h1">Logros</h1><p class="sub">Nivel ${lvl(D.g.xp)} · ${D.g.xp} puntos · ${D.g.games} partidas · ${D.g.vOk} aciertos por voz</p>
  <div class="ach">${Object.entries(ACH).map(([k, [ic, n]]) => `<div class="${D.g.ach[k] ? 'on' : ''}"><b>${ic}</b>${esc(n)}</div>`).join('')}</div>
  <div class="sec">Récords</div>${best.length ? best.map(([k, v]) => { const m = k.match(/^(rapida|superv|reloj)(.*)$/); if (!m) return ''; const t = m[2] === 'all' ? 'Todos los temas' : deck().temas[+m[2]]?.nombre || ''; return `<div class="qa row" style="justify-content:space-between"><span>${MODES[m[1]].n} · ${esc(t)}</span><b>${v}</b></div>`; }).join('') : '<p class="mut">Juega una partida para tener tu primer récord.</p>'}`;
}

/* ---- ajustes ---- */
function ajustes() {
  V.innerHTML = backBtn() + `<h1 class="h1">Ajustes</h1>
  <div class="card" style="margin-top:12px;padding:4px 18px">
    <label class="tog">Sonidos<input type="checkbox" id="sS" ${D.set.sound ? 'checked' : ''}></label>
    <label class="tog" style="border:0">Vibración<input type="checkbox" id="sV" ${D.set.vib ? 'checked' : ''}></label></div>
  <div class="sec">Copia de seguridad</div>
  <p class="sub">Tu progreso se guarda solo en este celular. Descarga una copia para pasarla a otro dispositivo o por si borras la app.</p>
  <div class="col"><button class="btn b" id="bDl">Descargar copia</button><label class="btn b">Restaurar copia<input type="file" id="bUp" accept="application/json,.json" hidden></label>
  <button class="btn b" id="bRs" style="color:var(--bad)">Borrar el progreso de «${esc(deck().nombre)}»</button>
  ${deck().id !== 'morfo' ? `<button class="btn b" id="bDel" style="color:var(--bad)">Eliminar la materia «${esc(deck().nombre)}»</button>` : ''}</div>`;
  $('#sS').onchange = e => { D.set.sound = e.target.checked; save(); sfx('ok'); };
  $('#sV').onchange = e => { D.set.vib = e.target.checked; save(); vib(30); };
  $('#bDl').onclick = () => download('estudio10-copia-' + today() + '.json', JSON.stringify(D));
  $('#bUp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!d.prog || !d.g) throw 0; if (!await ask('Restaurar copia', 'Se reemplazará todo tu progreso actual por el de la copia.', 'Restaurar')) return; D = Object.assign(blank(), d); save(); fillDecks(); drawLvl(); toast('Copia restaurada'); go('inicio'); } catch (er) { toast('Ese archivo no es una copia válida'); } };
  $('#bRs').onclick = async () => { if (await ask('Borrar progreso', 'Se borrará tu avance en «' + deck().nombre + '». No se puede deshacer.', 'Borrar')) { D.prog[deck().id] = { c: {}, mq: {} }; save(); toast('Progreso borrado'); } };
  const bd = $('#bDel'); if (bd) bd.onclick = async () => { if (await ask('Eliminar materia', 'Se borrará «' + deck().nombre + '» y su progreso. No se puede deshacer.', 'Eliminar')) { delete D.decks[deck().id]; delete D.prog[D.cur]; D.cur = 'morfo'; save(); fillDecks(); go('inicio'); } };
}
function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }

/* ---- importar ---- */
function importar() {
  V.innerHTML = backBtn() + `<h1 class="h1">Subir materia</h1>
  <p class="sub">Sube el PDF de tu guía. La app busca los temas, las preguntas con respuesta, los resúmenes y el examen con su clave. Funciona mejor con guías de preguntas y respuestas como la de Morfología.</p>
  <label class="f">Nombre de la materia<input class="in" id="iN" placeholder="Ej.: Fisiología II"></label>
  <label class="btn p b" style="margin-top:14px">Elegir PDF<input type="file" id="iF" accept="application/pdf,.pdf,application/json,.json" multiple hidden></label>
  <div id="iS" class="sm" style="margin-top:12px"></div><div class="prog" id="iP" hidden><u style="width:0"></u></div>
  <details style="margin-top:16px"><summary>O pega el texto de tu guía</summary><textarea class="in" id="iT" style="min-height:160px" placeholder="Tema 1: …&#10;1. ¿Pregunta?&#10;Respuesta…"></textarea><button class="btn b" id="iTG" style="margin:10px 0">Crear desde el texto</button></details>
  <p class="sm mut">También acepta archivos .json de materias exportadas.</p>`;
  $('#iF').onchange = e => importFiles([...e.target.files]);
  $('#iTG').onclick = () => { const t = $('#iT').value.trim(); if (!t) return toast('Pega el texto primero'); makeDeck($('#iN').value.trim() || 'Mi materia', parseGuide(t)); };
}
const ist = (m, p) => { $('#iS').textContent = m; if (p != null) { $('#iP').hidden = false; $('#iP u').style.width = Math.round(p * 100) + '%'; } };
const addScript = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('Necesitas internet la primera vez para leer PDF.')); document.head.append(s); });
async function pdfLib() {
  if (window.pdfjsLib) return pdfjsLib;
  const B = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  await addScript(B + 'pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = B + 'pdf.worker.min.js'; return pdfjsLib;
}
async function importFiles(files) {
  if (!files.length) return;
  const name = $('#iN').value.trim() || files[0].name.replace(/\.(pdf|json)$/i, '').replace(/[_-]+/g, ' ');
  try {
    if (files.length === 1 && /json$/i.test(files[0].name)) { const d = JSON.parse(await files[0].text()); return makeDeck(d.nombre || name, (d.temas || []), true); }
    ist('Abriendo lector de PDF…', .05); const lib = await pdfLib(); let text = '';
    for (const f of files) {
      const pdf = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
      for (let i = 1; i <= pdf.numPages; i++) { const tc = await (await pdf.getPage(i)).getTextContent(); text += tc.items.map(x => x.str + (x.hasEOL ? '\n' : '')).join('') + '\n'; ist(`Leyendo ${f.name}: página ${i} de ${pdf.numPages}`, .1 + .8 * i / pdf.numPages); }
    }
    if (text.replace(/\s/g, '').length < 200) throw new Error('Ese PDF parece escaneado (son fotos). Necesito un PDF con texto seleccionable.');
    makeDeck(name, parseGuide(text));
  } catch (e) { ist(e.message || 'No se pudo leer el archivo.'); }
}
function makeDeck(name, temas, fromJson) {
  temas = (temas || []).filter(t => t && t.nombre).map(t => ({ nombre: String(t.nombre), tarjetas: (t.tarjetas || []).filter(c => c && c.p && c.r).map(c => ({ p: String(c.p), r: String(c.r) })), resumen: (t.resumen || []).map(String), preguntas: (t.preguntas || []).filter(q => q && q.q && Array.isArray(q.o) && q.o.length >= 2 && +q.a >= 0 && +q.a < q.o.length).map(q => ({ q: String(q.q), o: q.o.map(String), a: +q.a, e: q.e ? String(q.e) : '' })) })).filter(t => t.tarjetas.length || t.preguntas.length);
  if (!temas.length) { ist('No encontré preguntas y respuestas. La guía debe tener preguntas (que terminen en «?» o numeradas) seguidas de su respuesta.'); return; }
  const id = 'd' + Date.now().toString(36);
  D.decks[id] = { id, nombre: name, temas }; D.cur = id; save(); fillDecks();
  const n = temas.reduce((s, t) => s + t.tarjetas.length, 0), q = temas.reduce((s, t) => s + t.preguntas.length, 0);
  ist(`Listo: ${temas.length} temas, ${n} tarjetas y ${q} preguntas de examen.`, 1); confetti();
  setTimeout(() => go('inicio'), 1400);
}
// Lector de guías: temas, preguntas numeradas, resúmenes con viñetas y examen con clave
function parseGuide(text) {
  let L = text.split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const cnt = {}; L.forEach(l => cnt[l] = (cnt[l] || 0) + 1);
  L = L.filter(l => !(cnt[l] >= 3 && l.length < 90 && !/^(resumen|preguntas)/i.test(l)) && !/p[aá]gina \d+\s*$/i.test(l));
  const exI = L.findIndex(l => /^examen\b/i.test(l)), keyI = L.findIndex(l => /^clave de respuestas/i.test(l));
  const body = exI >= 0 ? L.slice(0, exI) : keyI >= 0 ? L.slice(0, keyI) : L;
  const exam = exI >= 0 ? L.slice(exI + 1, keyI > exI ? keyI : undefined) : [];
  const key = keyI >= 0 ? L.slice(keyI).join(' ') : '';
  const temas = []; let t = null, q = null, open = false, mode = 'qa';
  const newT = n => { t = { nombre: n, tarjetas: [], resumen: [], preguntas: [] }; temas.push(t); };
  const flush = () => { if (q && q.r.length) t.tarjetas.push({ p: q.p, r: q.r.join(' ') }); q = null; open = false; };
  for (const l of body) {
    let m;
    if ((m = l.match(/^(tema|unidad|cap[ií]tulo|m[oó]dulo|bloque)\s*\d+\s*[:.\-–]?\s*(.*)$/i))) { if (t) flush(); newT(m[2] || l); mode = 'qa'; continue; }
    if (/^resumen\b/i.test(l)) { if (t) flush(); mode = 'sum'; continue; }
    if (/^preguntas( y respuestas)?$/i.test(l)) { mode = 'qa'; continue; }
    if (mode === 'sum') { if (!t) newT('General'); if (/^[•\-\*·▪●]/.test(l)) t.resumen.push(l.replace(/^[•\-\*·▪●]\s*/, '')); else if (t.resumen.length) t.resumen[t.resumen.length - 1] += ' ' + l; else mode = 'qa'; if (mode === 'sum') continue; }
    const numbered = l.match(/^(\d+)\.\s+(.+)$/);
    if ((numbered && (/[?:]$/.test(l) || l.length < 120)) || /^¿.+\?$/.test(l)) { if (!t) newT('General'); flush(); q = { p: numbered ? numbered[2] : l, r: [] }; open = !/[?:.]$/.test(l); continue; }
    if (q && open) { q.p += ' ' + l; open = !/[?:.]$/.test(l); continue; }
    if (q) q.r.push(l);
  }
  if (t) flush();
  // examen
  if (exam.length) {
    const ans = {}; for (const m of key.matchAll(/(\d+)\.\s*([a-dA-D])\)/g)) ans[m[1]] = 'abcd'.indexOf(m[2].toLowerCase());
    let sec = null, cq = null; const qs = [];
    const done = () => { if (cq && cq.o.length >= 2) qs.push(cq); cq = null; };
    for (const l of exam) {
      let m;
      if ((m = l.match(/^([a-dA-D])\)\s*(.*)$/)) && cq) { cq.o.push(m[2]); continue; }
      if ((m = l.match(/^(\d+)\.\s+(.+)$/))) { done(); cq = { n: m[1], q: m[2], o: [], sec }; continue; }
      if (cq && !cq.o.length) { cq.q += ' ' + l; continue; }
      if (cq && cq.o.length && l.length > 40 === false && !/[?:]$/.test(l) && l.length < 70 && !/^[A-ZÁÉÍÓÚ]/.test(l)) { cq.o[cq.o.length - 1] += ' ' + l; continue; }
      done(); sec = l;
    }
    done();
    const find = s => { if (!s) return -1; const ns = norm(s); return temas.findIndex(x => norm(x.nombre) === ns || norm(x.nombre).includes(ns) || ns.includes(norm(x.nombre))); };
    qs.forEach(cq => { if (!(cq.n in ans)) return; let ti = find(cq.sec); if (ti < 0) { if (!temas.length) newT('Examen'); ti = temas.length - 1; } temas[ti].preguntas.push({ q: cq.q, o: cq.o, a: ans[cq.n] }); });
  }
  return temas;
}

/* ============ instalar ============ */
let installEv = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; if (/inicio|mas|^$/.test(location.hash.slice(1))) route(); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
function installCard() {
  if (standalone()) return '';
  if (installEv) return `<div class="card" style="margin-top:20px"><b>Instala la app en tu celu</b><p class="sm mut" style="margin:4px 0 12px">Ábrela desde la pantalla de inicio, a pantalla completa y sin internet.</p><button class="btn n b" id="inst">Instalar app</button></div>`;
  if (isIOS) return `<div class="card" style="margin-top:20px"><b>Instala la app en tu iPhone</b><p class="sm mut" style="margin:4px 0 0">En Safari toca el botón Compartir y luego «Agregar a inicio».</p></div>`;
  return '';
}
function bindInstall() { const b = $('#inst'); if (b) b.onclick = async () => { installEv.prompt(); await installEv.userChoice; installEv = null; route(); }; }

/* ============ arranque ============ */
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
fillDecks(); drawLvl(); route();
}
