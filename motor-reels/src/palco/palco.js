/* Palco: desenha qualquer instante do filme em um canvas 1080x1920.
   Tudo depende só de t (segundos), então o render é determinístico. */
const W = 1080, H = 1920, TAU = Math.PI * 2;
const cv = document.getElementById('c'), X = cv.getContext('2d', { alpha: false, willReadFrequently: true });
let filme, land, papel = {}, svgs = {};

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lin = (t, a, b) => cl((t - a) / (b - a));
const suave = p => p * p * (3 - 2 * p);
const sai = p => 1 - Math.pow(1 - p, 3);
const mola = p => p <= 0 ? 0 : p >= 1 ? 1 : 1 + Math.pow(2, -10 * p) * Math.sin((p * 10 - .75) * TAU / 3);
const mix = (a, b, p) => a + (b - a) * p;
const rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const PAL = {
  pergaminho: { a: '#efe5c8', b: '#d9c79b', borda: '#6b5228', tinta: '#33210f', forte: '#9b1c1f', terra: '#cdb482', mar: '#8c7a50', escuro: false },
  mar:        { a: '#174a5e', b: '#071d2b', borda: '#02090f', tinta: '#f4ead2', forte: '#ffb84d', terra: '#2c6b74', mar: '#7fb7bf', escuro: true },
  floresta:   { a: '#1f4a2a', b: '#0a1c12', borda: '#020704', tinta: '#f6edd6', forte: '#ffae42', terra: '#2b5d36', mar: '#6fa37c', escuro: true },
  noite:      { a: '#28264f', b: '#0c0b20', borda: '#030208', tinta: '#f3eddc', forte: '#ffd166', terra: '#6a68b8', mar: '#8683c4', escuro: true },
  brasa:      { a: '#4a1712', b: '#140605', borda: '#050101', tinta: '#fbeed8', forte: '#ff9d3c', terra: '#6b241a', mar: '#b0604a', escuro: true },
  // formato Arquivo: céus
  aurora:     { ceu: ['#141c38', '#4a2c50', '#b2503f', '#f0a14f'], a: '#4a2c50', b: '#141c38', borda: '#0d0a16', tinta: '#fff6e6', forte: '#ffc247', terra: '#5b4a78', mar: '#8d7bb0', escuro: true, chao: '#130d1a' },
  vinho:      { ceu: ['#1d0410', '#5a0f22', '#a22a2a', '#e8743c'], a: '#5a0f22', b: '#1d0410', borda: '#0f0207', tinta: '#fff3ea', forte: '#ffcf4d', terra: '#7a2436', mar: '#b05560', escuro: true, chao: '#170309' },
  madrugada:  { ceu: ['#04060f', '#0a1230', '#14204d', '#2b2f63'], a: '#14204d', b: '#04060f', borda: '#020309', tinta: '#f4f6ff', forte: '#ffc247', terra: '#3f5796', mar: '#6d86c4', escuro: true, chao: '#04050c' },
};
const F = { mao: 'Caveat', mono: '"JetBrains Mono"', titulo: '"Abril Fatface"', legenda: 'italic 700 ', serifa: '"Playfair Display"', mapa: '"IM Fell English SC"', sans: 'Inter' };

/* ---------- base ---------- */
function fazPapel(nome) {
  const P = PAL[nome], c = new OffscreenCanvas(W, H), x = c.getContext('2d');
  const g = x.createRadialGradient(W / 2, H * .44, 100, W / 2, H * .46, 1250);
  g.addColorStop(0, P.a); g.addColorStop(.62, P.b); g.addColorStop(1, P.borda);
  if (P.ceu) { const l = x.createLinearGradient(0, 0, 0, 1330); P.ceu.forEach((c, i) => l.addColorStop(i / (P.ceu.length - 1), c)); x.fillStyle = l; x.fillRect(0, 0, W, H); return c; }
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) {                       // fibras do papel
    x.strokeStyle = rnd(i) > .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.04)'; x.lineWidth = 1 + rnd(i + 3) * 1.4;
    const px = rnd(i * 2.1) * W, py = rnd(i * 3.7) * H, a = rnd(i * 1.3) * TAU, l = 4 + rnd(i * 5.1) * 16;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  if (!P.escuro) for (let i = 0; i < 14; i++) {           // manchas de tempo
    const px = rnd(i * 9.1) * W, py = rnd(i * 4.3) * H, r = 60 + rnd(i * 7) * 200, q = x.createRadialGradient(px, py, 0, px, py, r);
    q.addColorStop(0, 'rgba(120,84,30,.10)'); q.addColorStop(1, 'rgba(120,84,30,0)'); x.fillStyle = q; x.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  return c;
}
function cabe(txt, fonte, max, larg, peso = '') { let s = max; do { X.font = `${peso}${s}px ${fonte}`; s -= 4; } while (X.measureText(txt).width > larg && s > 20); return s + 4; }
function escreve(txt, x, y, { fonte = F.titulo, max = 180, larg = 900, cor, peso = '', brilho, alfa = 1, alinhar = 'center', esp = 0, contorno }) {
  X.save(); X.letterSpacing = esp + 'px'; X.globalAlpha *= alfa; X.textAlign = alinhar; X.textBaseline = 'alphabetic';
  const s = cabe(txt, fonte, max, larg, peso);
  if (contorno) { X.strokeStyle = contorno; X.lineWidth = Math.max(8, s * .16); X.lineJoin = 'round'; X.strokeText(txt, x, y); }
  X.fillStyle = cor;
  if (brilho) { X.shadowColor = brilho; X.shadowBlur = 60; X.fillText(txt, x, y); X.shadowBlur = 22; }
  X.fillText(txt, x, y); X.restore(); return s;
}
function caminho(d, fill, stroke, lw = 5) { const p = new Path2D(d); if (fill) { X.fillStyle = fill; X.fill(p); } if (stroke) { X.strokeStyle = stroke; X.lineWidth = lw; X.lineJoin = X.lineCap = 'round'; X.stroke(p); } }
function grad(x0, y0, x1, y1, ...c) { const g = X.createLinearGradient(x0, y0, x1, y1); c.forEach((k, i) => g.addColorStop(i / (c.length - 1), k)); return g; }
function em(x, y, s, r, f) { X.save(); X.translate(x, y); X.rotate(r); X.scale(s, s); f(); X.restore(); }

/* ---------- objetos: desenhados em torno de (0,0), caixa ~600x600, base em y=300 ---------- */
const OBJ = {
  vulcao(t, k) {
    if (k > 0) {
      X.save(); X.globalCompositeOperation = 'lighter';
      const g = X.createRadialGradient(0, -190, 0, 0, -190, 420); g.addColorStop(0, `rgba(255,130,40,${.55 * k})`); g.addColorStop(1, 'rgba(255,60,0,0)');
      X.fillStyle = g; X.fillRect(-500, -650, 1000, 1000); X.restore();
    }
    for (let i = 0; i < 46; i++) {                       // coluna de fumaça
      const v = (t * .24 + rnd(i)) % 1, larg = 26 + v * (70 + 230 * k), y = -170 - v * (170 + 430 * k);
      const r = 20 + v * (45 + 85 * k), q = 92 + 60 * rnd(i + 9);
      X.globalAlpha = (1 - v) * (.28 + .5 * k); X.fillStyle = `rgb(${q + 60 * (1 - v) * k},${q},${q})`;
      X.beginPath(); X.arc((rnd(i * 3) - .5) * larg * 1.7 + Math.sin(t + i) * 8, y, r, 0, TAU); X.fill();
    }
    X.globalAlpha = 1;
    if (k > 0) for (let i = 0; i < 70; i++) {            // bombas de lava
      const v = (t * .62 + rnd(i * 7)) % 1, a = -Math.PI / 2 + (rnd(i * 2) - .5) * 1.5, f = 420 + rnd(i * 5) * 420;
      X.globalAlpha = k * (1 - v * v); X.fillStyle = rnd(i) > .5 ? '#ffcf5a' : '#ff6a1f';
      X.beginPath(); X.arc(Math.cos(a) * f * v, -185 + Math.sin(a) * f * v + 560 * v * v, 3 + rnd(i * 4) * 8, 0, TAU); X.fill();
    }
    X.globalAlpha = 1;
    caminho('M-430 300C-300 230-190 20-92-186Q-50-168 0-172Q54-166 92-188C180 20 310 232 430 300Z', grad(-300, 0, 330, 60, '#6d4a3a', '#4a2f28', '#2a1a1a'), '#1c100e', 6);
    X.globalAlpha = .28; caminho('M-120-100C-170 40-240 170-330 262M-40-60C-70 70-110 190-160 285M130-70C170 60 230 180 320 268', null, '#120908', 7); X.globalAlpha = 1;
    const L = k * 1;
    if (L > 0) { X.save(); X.beginPath(); X.rect(-450, -200, 900, 60 + 440 * L); X.clip(); X.shadowColor = '#ff5a14'; X.shadowBlur = 40;
      const lv = grad(0, -180, 0, 300, '#ffe07a', '#ff8a24', '#d3260f');
      caminho('M-84-182C-50-120-34-60-44 0C-56 70-20 110-34 180C-42 230-64 270-58 330H66C76 260 40 220 48 160C56 90 22 60 30 0C36-60 58-120 84-182Z', lv);
      caminho('M-60-170C-84-90-130-40-138 30C-144 90-196 120-214 200L-190 206C-172 140-116 110-110 40C-104-20-60-70-40-150ZM58-170C80-100 112-40 124 10C138 70 190 110 220 176L200 186C168 130 112 90 100 26C90-30 60-70 40-150Z', lv);
      X.restore(); }
    X.fillStyle = L > .1 ? '#ffb13d' : '#1b0f0d'; X.beginPath(); X.ellipse(0, -178, 88, 14, 0, 0, TAU); X.fill();
  },
  navio(t, k) {
    X.rotate(Math.sin(t * 1.3) * .035); X.translate(0, Math.sin(t * 1.7) * 9);
    caminho('M-6 150V-300H6V150ZM-176 150V-190H-166V150ZM166 150V-160H176V150Z', '#3b2413');
    const v = 18 + Math.sin(t * 1.6) * 9 + 22 * k, vela = (x, y, w, h) => { caminho(`M${x - w} ${y}Q${x} ${y + 12} ${x + w} ${y}Q${x + w + v} ${y + h / 2} ${x + w} ${y + h}Q${x} ${y + h - 18} ${x - w} ${y + h}Q${x - w + v} ${y + h / 2} ${x - w} ${y}Z`, grad(x - w, 0, x + w, 0, '#d9ccaa', '#fbf4de', '#e3d6b4'), '#5d4527', 4); };
    vela(0, -276, 96, 130); vela(0, -130, 128, 180); vela(-171, -166, 72, 210); vela(171, -140, 66, 190);
    caminho(`M0-300Q40-${318 + 8 * Math.sin(t * 6)} 84-300Q44-284 0-270Z`, '#a8201f');
    caminho('M-320 90L-268 210Q-250 262-190 262H200Q262 256 290 180L334 60L240 118H-232Z', grad(0, 60, 0, 270, '#7a4b25', '#3d2210'), '#24130a', 6);
    X.globalAlpha = .5; caminho('M-270 160H288M-252 206H276', null, '#24130a', 4); X.globalAlpha = 1;
    X.fillStyle = '#160b05'; for (let i = -3; i < 5; i++) X.fillRect(i * 58 - 24, 172, 20, 18);
    for (let i = 0; i < 3; i++) { let d = ''; for (let x = -460; x <= 460; x += 20) d += `${d ? 'L' : 'M'}${x} ${262 + i * 26 + Math.sin(x * .02 + t * (2 + i * .5) + i) * 9}`; X.globalAlpha = .75 - i * .2; caminho(d, null, '#9cc6cc', 7); } X.globalAlpha = 1;
  },
  arvore(t, k) {
    caminho('M-46 300C-34 180-46 80-120-20L-96-36C-50 20-24 40-14 60C-14-20-10-80 0-130L26-128C22-60 26-10 26 50C50 10 84-10 122-50L142-32C80 40 44 100 52 300Z', grad(-60, 0, 60, 0, '#6b4226', '#3a2113'), '#1f1109', 5);
    [[-150, -90, 130], [150, -100, 126], [0, -200, 160], [-80, -170, 120], [90, -180, 120], [0, -80, 120]].forEach(([x, y, r], i) => { const s = Math.sin(t * 1.1 + i) * 6; X.fillStyle = ['#2c6b38', '#28623a', '#3d8a49', '#357a42', '#2f7040', '#296039'][i]; X.beginPath(); X.arc(x + s, y, r * (1 + .05 * k), 0, TAU); X.fill(); });
    for (let i = 0; i < 40; i++) { const a = rnd(i) * TAU, r = rnd(i * 3) * 220; X.globalAlpha = .25 + .6 * k * rnd(i + 5); X.fillStyle = k > .1 ? '#ffce5a' : '#6cb870'; X.beginPath(); X.arc(Math.cos(a) * r, -140 + Math.sin(a) * r * .7, 6, 0, TAU); X.fill(); } X.globalAlpha = 1;
  },
  castelo(t, k) {
    const p = grad(-300, 0, 300, 0, '#a99a84', '#7d705e', '#4f463c'), torre = (x, w, y) => { let d = `M${x - w} 300V${y}`; const n = 5, q = 2 * w / n; for (let i = 0; i < n; i++) d += `V${y - (i % 2 ? 0 : 34)}H${x - w + q * (i + 1)}`; caminho(d + `V300Z`, p, '#2b241d', 5); };
    torre(0, 110, -150); torre(-240, 74, -60); torre(240, 74, -60); caminho('M-190 300V60H190V300Z', p, '#2b241d', 5);
    caminho('M-60 300V180Q0 100 60 180V300Z', '#1a120c', '#2b241d', 5);
    [[0, -60], [-240, 30], [240, 30], [-120, 140], [120, 140]].forEach(([x, y], i) => { X.save(); X.shadowColor = '#ffb43d'; X.shadowBlur = 40 * k; caminho(`M${x - 13} ${y + 50}V${y}Q${x}${y - 22 < 0 ? '' : ' '}${y - 22} ${x + 13} ${y}V${y + 50}Z`, k > .05 ? `rgb(${mix(40, 255, k)},${mix(28, 190, k)},${mix(18, 80, k)})` : '#1a120c'); X.restore(); });
    [0, -240, 240].forEach((x, i) => { const y = i ? -94 : -184, o = Math.sin(t * 4 + i) * 8; caminho(`M${x} ${y}V${y - 110}`, null, '#2b241d', 6); caminho(`M${x} ${y - 110}Q${x + 40} ${y - 120 + o} ${x + 86} ${y - 92 + o}Q${x + 44} ${y - 76} ${x} ${y - 60}Z`, '#a8201f'); });
  },
  coroa(t, k) {
    X.save(); X.shadowColor = '#ffc846'; X.shadowBlur = 30 + 70 * k;
    caminho('M-270 190L-320-90L-160 40L0-190L160 40L320-90L270 190Z', grad(-300, -100, 300, 200, '#fff0a8', '#e8b434', '#9c6410'), '#5e3a08', 7); X.restore();
    caminho('M-274 170H274L266 262H-266Z', grad(0, 170, 0, 262, '#f5cf5a', '#a56c12'), '#5e3a08', 7);
    [[-320, -90, 26], [0, -190, 34], [320, -90, 26]].forEach(([x, y, r]) => { X.fillStyle = '#c0212a'; X.beginPath(); X.arc(x, y, r, 0, TAU); X.fill(); X.fillStyle = 'rgba(255,255,255,.55)'; X.beginPath(); X.arc(x - r * .3, y - r * .3, r * .25, 0, TAU); X.fill(); });
    for (let i = -2; i <= 2; i++) em(i * 100, 216, 1, Math.PI / 4, () => { X.fillStyle = i % 2 ? '#1c7a66' : '#c0212a'; X.fillRect(-18, -18, 36, 36); });
  },
  espada(t, k) {
    [-1, 1].forEach(s => { X.save(); X.rotate(s * mix(.18, .72, k)); X.translate(0, 20);
      caminho('M-24 120L-20-300L0-350L20-300L24 120Z', grad(-24, 0, 24, 0, '#f4f6f8', '#aeb8c2', '#66717c'), '#2a3036', 4); caminho('M0 110V-300', null, 'rgba(40,50,60,.4)', 5);
      caminho('M-100 112Q0 140 100 112L104 140Q0 166-104 140Z', '#c79a35', '#5e3a08', 4); caminho('M-15 146H15V240H-15Z', '#4a2716', '#24110a', 4); X.fillStyle = '#c79a35'; X.beginPath(); X.arc(0, 262, 26, 0, TAU); X.fill(); X.restore(); });
    if (k > 0 && k < 1.01) for (let i = 0; i < 26; i++) { const v = (t * 1.1 + rnd(i)) % 1, a = rnd(i * 3) * TAU; X.globalAlpha = (1 - v) * k; X.fillStyle = '#ffd77a'; X.beginPath(); X.arc(Math.cos(a) * v * 240, -60 + Math.sin(a) * v * 240, 5, 0, TAU); X.fill(); } X.globalAlpha = 1;
  },
  livro(t, k) {
    const a = mix(.45, 1, k);
    caminho(`M0 220L${-340 * a} 170V-170L0-120L${340 * a}-170V170Z`, '#7a2320', '#35100e', 8);
    [-1, 1].forEach(s => { caminho(`M0 196Q${s * 160 * a} 120 ${s * 316 * a} 150V-186Q${s * 160 * a}-216 0-140Z`, s < 0 ? '#f7eed6' : '#eadfc0', '#6b5228', 4); X.globalAlpha = .45; for (let i = 0; i < 8; i++) caminho(`M${s * 40 * a} ${-98 + i * 34}Q${s * 160 * a} ${-150 + i * 34} ${s * 280 * a} ${-140 + i * 34}`, null, '#6b5228', 5); X.globalAlpha = 1; });
    if (k > 0) for (let i = 0; i < 40; i++) { const v = (t * .35 + rnd(i)) % 1; X.globalAlpha = Math.sin(v * Math.PI) * k; X.fillStyle = '#ffd77a'; X.beginPath(); X.arc((rnd(i * 5) - .5) * 460 * (.4 + v), 0 - v * 480, 4 + rnd(i * 7) * 5, 0, TAU); X.fill(); } X.globalAlpha = 1;
  },
  moeda(t, k) {
    for (let j = 0; j < 7; j++) { X.fillStyle = grad(-260, 0, 260, 0, '#8f5f12', '#f3cf62', '#8f5f12'); X.beginPath(); X.ellipse((rnd(j) - .5) * 26, 270 - j * 30, 210, 44, 0, 0, TAU); X.fill(); X.strokeStyle = '#5e3a08'; X.lineWidth = 4; X.stroke(); }
    const s = Math.cos(t * mix(1.2, 3.2, k)), w = Math.max(.08, Math.abs(s)); X.save(); X.translate(0, -120 - 30 * k); X.scale(w, 1); X.shadowColor = '#ffc846'; X.shadowBlur = 80 * k;
    X.fillStyle = grad(-170, -170, 170, 170, '#fff0a8', '#e0ab30', '#9c6410'); X.beginPath(); X.arc(0, 0, 170, 0, TAU); X.fill(); X.shadowBlur = 0; X.strokeStyle = '#7a4d0c'; X.lineWidth = 8; X.stroke(); X.beginPath(); X.arc(0, 0, 138, 0, TAU); X.stroke();
    caminho('M-80 60L-96-50L-46-4L0-84L46-4L96-50L80 60Z', '#7a4d0c'); X.restore();
  },
  foguete(t, k) {
    X.translate(Math.sin(t * 40) * 3 * k, mix(0, -70, suave(k)));
    if (k > 0) for (let i = 0; i < 60; i++) { const v = (t * 1.3 + rnd(i)) % 1; X.globalAlpha = (1 - v) * k; X.fillStyle = v < .3 ? '#fff1b0' : v < .6 ? '#ffa030' : '#8d8d99'; X.beginPath(); X.arc((rnd(i * 3) - .5) * (50 + v * 300), 250 + v * 330, 16 + v * 46, 0, TAU); X.fill(); } X.globalAlpha = 1;
    caminho('M-86 90L-176 250L-80 214ZM86 90L176 250L80 214Z', '#b3262a', '#3b0c0d', 5);
    caminho('M0-350C90-250 104-60 86 220H-86C-104-60-90-250 0-350Z', grad(-90, 0, 90, 0, '#ffffff', '#d9dde4', '#8d95a3'), '#2a2f3a', 6);
    caminho('M0-350C40-306 66-250 78-196H-78C-66-250-40-306 0-350Z', '#b3262a', '#3b0c0d', 5); X.fillStyle = '#1d4d6b'; X.strokeStyle = '#2a2f3a'; X.lineWidth = 12; X.beginPath(); X.arc(0, -84, 42, 0, TAU); X.fill(); X.stroke(); caminho('M-50 220H50L62 256H-62Z', '#4a505c');
  },
  canhao(t, k) {
    const re = k > 0 && k < 1 ? Math.sin(k * Math.PI) * 46 : 0;
    if (k > 0) { // clarão, fumaça e bala
      const f = Math.sin(Math.min(1, k * 1.2) * Math.PI); X.save(); X.globalCompositeOperation = 'lighter'; const g = X.createRadialGradient(318, -176, 0, 318, -176, 300); g.addColorStop(0, `rgba(255,220,130,${f})`); g.addColorStop(.4, `rgba(255,120,30,${f * .6})`); g.addColorStop(1, 'rgba(255,60,0,0)'); X.fillStyle = g; X.fillRect(0, -500, 700, 640); X.restore();
      for (let i = 0; i < 34; i++) { const v = cl(k * (.55 + rnd(i) * .5)), a = -.42 + (rnd(i * 3) - .5) * .9, r = v * (90 + rnd(i * 5) * 210), q = 150 + rnd(i * 2) * 70; X.globalAlpha = .5 * (1 - v * .45); X.fillStyle = `rgb(${q},${q - 6},${q - 14})`; X.beginPath(); X.arc(300 + Math.cos(a) * r, -170 + Math.sin(a) * r - Math.sin(t * 1.5 + i) * 8, 20 + v * 52, 0, TAU); X.fill(); } X.globalAlpha = 1;
    }
    X.save(); X.translate(-re, 0);
    caminho('M-330 262L-40 40L70 60L110 150L-250 286Z', grad(-300, 40, 60, 280, '#8a5a2c', '#4b2c14'), '#24130a', 6);
    X.save(); X.translate(-20, 30); X.rotate(-.42);
    caminho('M-230-66Q-290-60-290 0Q-290 60-230 66L330 46V-46Z', grad(0, -70, 0, 70, '#c79a55', '#8a5f26', '#4a2f10'), '#24130a', 6);
    [[-222, 74], [-90, 68], [60, 62], [200, 56]].forEach(([x, h]) => { X.beginPath(); X.roundRect(x, -h, 30, 2 * h, 6); X.fillStyle = grad(0, -h, 0, h, '#dcb36c', '#8a5f26', '#4a2f10'); X.fill(); X.strokeStyle = '#24130a'; X.lineWidth = 4; X.stroke(); });
    X.beginPath(); X.roundRect(312, -62, 40, 124, 8); X.fillStyle = grad(0, -62, 0, 62, '#dcb36c', '#8a5f26', '#4a2f10'); X.fill(); X.stroke(); X.beginPath(); X.arc(-300, 0, 24, 0, TAU); X.fill(); X.stroke(); X.restore();
    em(30, 176, 1, -re * .01, () => { X.strokeStyle = '#4b2c14'; X.lineWidth = 26; X.beginPath(); X.arc(0, 0, 112, 0, TAU); X.stroke(); X.strokeStyle = '#24130a'; X.lineWidth = 4; [98, 126].forEach(r => { X.beginPath(); X.arc(0, 0, r, 0, TAU); X.stroke(); }); X.strokeStyle = '#6d4320'; X.lineWidth = 16; for (let i = 0; i < 10; i++) { X.beginPath(); X.moveTo(0, 0); X.lineTo(Math.cos(i * TAU / 10) * 98, Math.sin(i * TAU / 10) * 98); X.stroke(); } X.fillStyle = '#c79a55'; X.beginPath(); X.arc(0, 0, 26, 0, TAU); X.fill(); X.strokeStyle = '#24130a'; X.lineWidth = 4; X.stroke(); });
    X.restore();
    for (let i = 0; i < 6; i++) { const [x, y] = [[-330, 268], [-272, 268], [-214, 268], [-301, 218], [-243, 218], [-272, 168]][i]; X.fillStyle = grad(x - 28, y - 28, x + 28, y + 28, '#8b8f96', '#3a3d43'); X.beginPath(); X.arc(x, y, 28, 0, TAU); X.fill(); X.strokeStyle = '#1b1c20'; X.lineWidth = 3; X.stroke(); }
  },
  muro(t, k) {
    const alt = 58, y0 = -180;
    for (let f = 0; f < 8; f++) for (let c = -4; c < 5; c++) {
      const x = c * 88 + (f % 2 ? 44 : 0) - 44, y = y0 + f * alt, i = f * 11 + c + 50, perto = cl(1 - Math.abs(x + 44) / (90 + (7 - f) * 26)), q = k * perto, lado = x + 44 < 0 ? -1 : 1, cai = q * q;
      if (x < -400 || x > 340) continue; const v = 128 + rnd(i) * 44;
      em(x + 44 + lado * q * (120 + rnd(i * 3) * 150), Math.min(y + alt / 2 + cai * (160 + rnd(i * 5) * 420) - q * 60 * rnd(i * 7), 276), 1, lado * q * (rnd(i * 9) * 2.4), () => { X.beginPath(); X.roundRect(-42, -27, 84, 54, 5); X.fillStyle = grad(-42, -27, 42, 27, `rgb(${v + 22},${v + 10},${v - 8})`, `rgb(${v - 34},${v - 44},${v - 56})`); X.fill(); X.strokeStyle = '#2b241d'; X.lineWidth = 4; X.stroke(); });
    }
    if (k > 0) for (let i = 0; i < 30; i++) { const v = cl(k * (.6 + rnd(i) * .5)); X.globalAlpha = (1 - k * .75) * .5; X.fillStyle = '#cbb99a'; X.beginPath(); X.arc((rnd(i * 3) - .5) * 620 * v, 210 - rnd(i * 5) * 260 * v, 20 + v * 54, 0, TAU); X.fill(); } X.globalAlpha = 1;
  },
  templo(t, k) {
    const m = grad(-320, 0, 320, 0, '#f3e9d2', '#d3c4a0', '#9c8a64'), b = '#3f3420';
    [[-340, 262, 680, 38], [-312, 228, 624, 36]].forEach(r => { X.fillStyle = m; X.strokeStyle = b; X.lineWidth = 5; X.beginPath(); X.rect(...r); X.fill(); X.stroke(); });
    X.save(); X.shadowColor = '#ffb43d'; X.shadowBlur = 70 * k; X.fillStyle = `rgb(${mix(38, 255, k)},${mix(30, 176, k)},${mix(20, 76, k)})`; X.fillRect(-270, -80, 540, 308); X.restore();
    for (let i = 0; i < 6; i++) { const x = -262 + i * 105; caminho(`M${x - 30} 228V210H${x - 22}L${x - 18}-64H${x - 32}V-84H${x + 32}V-64H${x + 18}L${x + 22} 210H${x + 30}V228Z`, m, b, 4); X.globalAlpha = .35; caminho(`M${x - 8} 206V-58M${x + 8} 206V-58`, null, b, 3); X.globalAlpha = 1; }
    caminho('M-322-84H322V-134H-322Z', m, b, 5); caminho('M-344-134L0-296L344-134Z', m, b, 6); caminho('M-250-150L0-266L250-150Z', '#b8a67e', b, 3); X.save(); X.shadowColor = '#ffd36b'; X.shadowBlur = 40 * k; X.fillStyle = '#c79a35'; X.beginPath(); X.arc(0, -190, 30, 0, TAU); X.fill(); X.restore();
  },
  aviao(t, k) {
    X.translate(Math.sin(t * .9) * 14, Math.sin(t * 1.6) * 14 - 40 * k); X.rotate(-.10 - .07 * k + Math.sin(t * 1.2) * .02);
    for (let i = 0; i < 7; i++) { const v = (t * .8 + rnd(i)) % 1; X.globalAlpha = .5 * Math.sin(v * Math.PI) * (.4 + .6 * k); caminho(`M${360 - v * 900} ${-220 + i * 70}h-${90 + rnd(i * 3) * 90}`, null, '#ffffff', 5); } X.globalAlpha = 1;
    caminho('M-40-150H170Q190-150 186-134L170-122H-46Z', '#c9b88f', '#2b1d10', 5);
    caminho('M250 0Q246-56 160-60L-60-50L-300-30L-330-110H-290L-240-34L-300 10L-70 62Q160 80 226 48Q250 34 250 0Z', grad(0, -60, 0, 70, '#c0322c', '#7d1a18'), '#2b0d0c', 6);
    caminho('M-20-126V70M20-126V70M130-126V60M160-126V60M-20-126L160 60', null, '#3b2413', 6); caminho('M-56 56H180Q200 56 196 72L180 86H-62Z', '#dccb9f', '#2b1d10', 5);
    caminho('M60 86L36 150M110 86L134 150', null, '#2b1d10', 9); X.fillStyle = '#222'; X.beginPath(); X.arc(86, 158, 34, 0, TAU); X.fill(); X.fillStyle = '#9a9a9a'; X.beginPath(); X.arc(86, 158, 13, 0, TAU); X.fill();
    X.fillStyle = '#4a2c16'; X.beginPath(); X.arc(40, -76, 25, 0, TAU); X.fill(); X.fillStyle = '#d7b48c'; X.fillRect(44, -80, 20, 20); X.globalAlpha = .4; X.fillStyle = '#e9e2cf'; X.beginPath(); X.ellipse(262, 0, 11, 122, 0, 0, TAU); X.fill(); X.globalAlpha = 1; em(262, 0, 1, 0, () => { X.fillStyle = '#3b2413'; const h = 120 * Math.abs(Math.cos(t * 31)); X.fillRect(-6, -h, 12, 2 * h); X.beginPath(); X.arc(0, 0, 15, 0, TAU); X.fill(); });
  },
  trem(t, k) {
    const ro = (x, y, r) => em(x, y, 1, t * (2 + 5 * k), () => { X.strokeStyle = '#8e1f1c'; X.lineWidth = 14; X.beginPath(); X.arc(0, 0, r, 0, TAU); X.stroke(); X.lineWidth = 7; for (let i = 0; i < 8; i++) { X.beginPath(); X.moveTo(0, 0); X.lineTo(Math.cos(i * TAU / 8) * r, Math.sin(i * TAU / 8) * r); X.stroke(); } X.fillStyle = '#c79a35'; X.beginPath(); X.arc(0, 0, 12, 0, TAU); X.fill(); });
    for (let i = 0; i < 26; i++) { const v = (t * .3 + rnd(i)) % 1, q = 170 + rnd(i * 3) * 60; X.globalAlpha = (1 - v) * (.35 + .4 * k); X.fillStyle = `rgb(${q},${q},${q})`; X.beginPath(); X.arc(196 - v * (260 + 260 * k) + rnd(i) * 20, -190 - v * 240, 22 + v * 70, 0, TAU); X.fill(); } X.globalAlpha = 1;
    X.translate(0, Math.sin(t * 16) * 2 * (.4 + k));
    caminho('M-320 170V-160H-110V170Z', grad(-320, 0, -110, 0, '#28483a', '#16291f'), '#0b140f', 6); caminho('M-344-160H-86L-100-190H-330Z', '#8e1f1c', '#2b0d0c', 5); X.fillStyle = k > .05 ? '#ffce5a' : '#d9c99b'; X.fillRect(-282, -120, 130, 92);
    caminho('M-110-70H240Q276-70 276 20Q276 110 240 110H-110Z', grad(0, -70, 0, 110, '#4c7a64', '#28483a', '#122019'), '#0b140f', 6); [-40, 60, 160].forEach(x => { X.fillStyle = '#c79a35'; X.fillRect(x, -70, 14, 180); });
    caminho('M170-70V-150H156L146-186H246L236-150H222V-70Z', '#1a1f1c', '#0b140f', 5); caminho('M10-70Q10-124 46-124Q82-124 82-70Z', '#c79a35', '#5e3a08', 5); X.save(); X.shadowColor = '#ffe08a'; X.shadowBlur = 80 * k; X.fillStyle = '#ffe9a8'; X.beginPath(); X.arc(282, -40, 22, 0, TAU); X.fill(); X.restore();
    caminho('M-330 110H290V170H-330Z', '#1a1f1c', '#0b140f', 5); caminho('M290 150L372 268H276Z', '#8e1f1c', '#2b0d0c', 5); ro(-230, 200, 70); ro(-50, 200, 70); ro(116, 218, 50); ro(226, 218, 50); caminho('M-230 200H116', null, '#c9ccd1', 12); caminho('M-460 280H460', null, '#8d8f94', 10);
  },
  lua(t, k) {
    const R = 270, g = X.createRadialGradient(0, -20, R * .8, 0, -20, R * 1.9); g.addColorStop(0, `rgba(235,235,215,${.25 + .4 * k})`); g.addColorStop(1, 'rgba(235,235,215,0)'); X.fillStyle = g; X.fillRect(-560, -580, 1120, 1120);
    X.save(); X.beginPath(); X.arc(0, -20, R, 0, TAU); X.clip(); const f = X.createRadialGradient(-90, -120, 30, 0, -20, R); f.addColorStop(0, '#fbf8ec'); f.addColorStop(.6, '#d8d4c4'); f.addColorStop(1, '#8f8b80'); X.fillStyle = f; X.fillRect(-R, -R - 20, 2 * R, 2 * R);
    X.globalAlpha = .28; X.fillStyle = '#77746b'; [[-90, -130, 92, 70], [40, -150, 78, 58], [-60, 0, 110, 66], [110, -40, 62, 80], [20, 90, 70, 44]].forEach(([x, y, a, b]) => { X.beginPath(); X.ellipse(x + Math.sin(t * .15) * 6, y, a, b, .4, 0, TAU); X.fill(); }); X.globalAlpha = 1;
    for (let i = 0; i < 26; i++) { const a = rnd(i * 3) * TAU, d = Math.sqrt(rnd(i * 5)) * R * .92, x = Math.cos(a) * d + Math.sin(t * .15) * 6, y = -20 + Math.sin(a) * d, r = 6 + rnd(i * 7) * 24; X.fillStyle = 'rgba(90,86,78,.34)'; X.beginPath(); X.arc(x, y, r, 0, TAU); X.fill(); X.strokeStyle = 'rgba(255,255,248,.5)'; X.lineWidth = 3; X.beginPath(); X.arc(x + 1, y + 2, r, .2, 2.2); X.stroke(); }
    const s = X.createLinearGradient(-R, 0, R, 60); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(.62, 'rgba(6,8,20,.08)'); s.addColorStop(1, 'rgba(6,8,20,.78)'); X.fillStyle = s; X.fillRect(-R, -R - 20, 2 * R, 2 * R); X.restore();
    if (k > 0) { const u = suave(k), x = mix(330, 60, u), y = mix(-330, -70, u); X.save(); X.setLineDash([4, 14]); X.lineCap = 'round'; X.strokeStyle = '#ffd37a'; X.lineWidth = 6; X.beginPath(); X.moveTo(330, -330); X.lineTo(x, y); X.stroke(); X.restore(); em(x, y, .9, 0, () => { caminho('M-26 6L-44 40M26 6L44 40M-54 40H-34M34 40H54', null, '#e8c465', 6); caminho('M-30 8H30L24-8H-24Z', '#c79a35', '#3a2a08', 3); caminho('M-22-8L-26-34L-10-48H12L26-32L22-8Z', '#e9ebee', '#2a2f3a', 3); X.fillStyle = '#1d2733'; X.beginPath(); X.arc(0, -28, 7, 0, TAU); X.fill(); }); }
  },
  documento(t, k) {
    X.rotate(-.05 + Math.sin(t * 1.1) * .015); X.translate(0, -10 * k); X.save(); X.shadowColor = 'rgba(0,0,0,.5)'; X.shadowBlur = 40; X.shadowOffsetY = 16;
    caminho('M-200-290H130L210-210V290H-200Z', grad(-200, -290, 210, 290, '#fffaf0', '#f0e4c8', '#d8c69c'), '#4d3a1c', 5); X.restore(); caminho('M130-290V-210H210Z', '#cdb98a', '#4d3a1c', 5);
    X.fillStyle = '#4d3a1c'; X.beginPath(); X.arc(-120, -215, 34, 0, TAU); X.fill(); X.fillRect(-66, -236, 150, 14); X.fillRect(-66, -208, 110, 10);
    for (let i = 0; i < 9; i++) { const l = i % 4 == 3 ? 180 : 300 - rnd(i) * 40; X.globalAlpha = .55; X.fillStyle = '#4d3a1c'; X.fillRect(-156, -140 + i * 38, l, 9); } X.globalAlpha = 1;
    if (k > 0) { X.globalAlpha = .45; X.fillStyle = '#ffc93d'; X.fillRect(-166, -76, 320 * k, 32); X.globalAlpha = 1; caminho(`M-160 262Q-120 200-90 250T-20 246T${20 + 40 * k} 236`, null, '#1d3f8a', 7); }
  },
  microfone(t, k) {
    for (let i = 0; i < 4; i++) { const v = (t * .7 + i / 4) % 1; X.globalAlpha = k * (1 - v) * .9; X.strokeStyle = '#ffd37a'; X.lineWidth = 9; X.lineCap = 'round'; [-1, 1].forEach(s => { X.beginPath(); X.arc(0, -150, 130 + v * 240, s < 0 ? Math.PI - .6 : -.6, s < 0 ? Math.PI + .6 : .6); X.stroke(); }); } X.globalAlpha = 1;
    caminho('M-150 290Q-150 246-90 244H90Q150 246 150 290Z', grad(-150, 0, 150, 0, '#5b6068', '#2a2d33'), '#111317', 5); caminho('M-11 60H11V250H-11Z', grad(-11, 0, 11, 0, '#d5d9de', '#7b8189'), '#111317', 4);
    caminho('M-128-150V-90A128 128 0 0 0 128-90V-150', null, '#8d939c', 20);
    X.save(); X.shadowColor = '#ffb43d'; X.shadowBlur = 70 * k; X.beginPath(); X.roundRect(-94, -290, 188, 312, 94); X.fillStyle = grad(-94, 0, 94, 0, '#eef1f4', '#a4abb4', '#575d66'); X.fill(); X.restore(); X.strokeStyle = '#1b1e23'; X.lineWidth = 6; X.stroke();
    X.save(); X.beginPath(); X.roundRect(-94, -290, 188, 312, 94); X.clip(); X.globalAlpha = .55; X.lineWidth = 7; for (let y = -270; y < -110; y += 24) { X.beginPath(); X.moveTo(-94, y); X.lineTo(94, y); X.stroke(); } X.globalAlpha = 1; X.fillStyle = '#c79a35'; X.fillRect(-94, -100, 188, 26); X.restore(); X.fillStyle = k > .05 ? '#ff3b2f' : '#5a1c18'; X.beginPath(); X.arc(0, -36, 14, 0, TAU); X.fill();
  },
  ampulheta(t, k) {
    const c = cl(k * .85 + .08), m = '#8a5a26';
    X.globalAlpha = .22; caminho('M-150-240C-150-80-20-50-20 0C-20 50-150 80-150 240H150C150 80 20 50 20 0C20-50 150-80 150-240Z', '#dff2f5'); X.globalAlpha = 1;
    X.save(); X.clip(new Path2D('M-150-240C-150-80-20-50-20 0C-20 50-150 80-150 240H150C150 80 20 50 20 0C20-50 150-80 150-240Z')); X.fillStyle = '#e8b95a'; X.fillRect(-160, mix(-210, 0, c), 320, 0 - mix(-210, 0, c)); X.beginPath(); X.moveTo(-170, 242); X.lineTo(0, 242 - 190 * c); X.lineTo(170, 242); X.fill(); X.fillRect(-4, -10, 8, 250); X.restore();
    caminho('M-150-240C-150-80-20-50-20 0C-20 50-150 80-150 240M150-240C150-80 20-50 20 0C20 50 150 80 150 240', null, '#e9f6f8', 7);
    X.fillStyle = m; X.strokeStyle = '#3d2210'; X.lineWidth = 6; [[-190, -290, 380, 54], [-190, 238, 380, 54], [-182, -240, 20, 480], [162, -240, 20, 480]].forEach(r => { X.beginPath(); X.roundRect(...r, 10); X.fill(); X.stroke(); });
  },
};
function objeto(c, t, k) {
  if (svgs[c.id]) { X.save(); X.shadowColor = PAL[c.paleta].forte; X.shadowBlur = 20 + 60 * k; X.drawImage(svgs[c.id], -300, -300, 600, 600); X.restore(); return; }
  (OBJ[c.objeto] || OBJ.livro)(t, k);
}

/* ---------- cenários ---------- */
function horizonte(P, t) {
  (P.escuro ? [[.55, 1270, 26], [.8, 1330, 34], [1, 1480, 40]] : [[.5, 1275, 20], [.35, 1330, 20]]).forEach(([a, y, h], j) => {
    let d = `M-20 ${H}`; for (let x = -20; x <= W + 20; x += 20) d += `L${x} ${y - Math.sin(x * .004 + j * 2 + t * .02 * (j + 1)) * h - Math.sin(x * .011 + j) * h * .4}`;
    X.globalAlpha = a * .8; caminho(d + `L${W + 20} ${H}Z`, j == 2 ? P.borda : P.b); X.globalAlpha = 1;
  });
}
function fagulhas(P, t, k) {
  X.save(); X.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 60; i++) { const v = (t * (.05 + rnd(i) * .07) + rnd(i * 3)) % 1; X.globalAlpha = Math.sin(v * Math.PI) * (.18 + .5 * k); X.fillStyle = P.forte; X.beginPath(); X.arc(rnd(i * 7) * W + Math.sin(t + i) * 24, H * (1 - v), 1.5 + rnd(i * 9) * 4, 0, TAU); X.fill(); }
  X.restore();
}
function rosa(x, y, P, t) {
  em(x, y, 1, Math.sin(t * .5) * .25 + .1, () => { X.strokeStyle = P.tinta; X.lineWidth = 3; X.beginPath(); X.arc(0, 0, 66, 0, TAU); X.stroke(); X.lineWidth = 1.5; X.beginPath(); X.arc(0, 0, 56, 0, TAU); X.stroke();
    for (let i = 0; i < 8; i++) em(0, 0, i % 2 ? .62 : 1, i * TAU / 8, () => { caminho('M0-88L13-13L0 0Z', P.forte); caminho('M0-88L-13-13L0 0Z', P.tinta); });
    X.font = `34px ${F.mapa}`; X.fillStyle = P.tinta; X.textAlign = 'center'; X.fillText('N', 0, -98); });
}
function baleia(x, y, t, P) {
  em(x, y + Math.sin(t * 1.4) * 6, 1, Math.sin(t * 1.4) * .05, () => { caminho('M-70 0Q-50-40 6-34Q46-28 66-4L92-26L88 4L96 30L64 10Q30 34-20 28Q-64 24-70 0Z', P.escuro ? '#8fb9c0' : '#5f7f86', P.tinta, 3); X.fillStyle = P.tinta; X.beginPath(); X.arc(-46, -4, 4, 0, TAU); X.fill();
    X.globalAlpha *= .5 + .5 * Math.sin(t * 2.5); caminho('M-24-40Q-26-66-46-70M-24-40Q-24-72-24-78M-24-40Q-22-66-2-70', null, '#5d9fb3', 4); });
}
function navioMini(x, y, t, dir) { em(x, y - 22, .17, 0, () => { if (dir < 0) X.scale(-1, 1); OBJ.navio(t, .3); }); }
function aviaoMini(x, y, ang, P) { em(x, y, 1.1, ang, () => caminho('M44 0Q34-9 14-8L-10-44H-22L-10-8H-30L-40-20H-48L-42 0L-48 20H-40L-30 8H-10L-22 44H-10L14 8Q34 9 44 0Z', P.forte, P.tinta, 3)); }

function projecao(c, p) {
  const pts = c.pontos, z = mix(.86, 1.04, suave(p)), pr = d3.geoMercator(), cx = 540, cy = 890;
  if (pts.length == 1) { pr.rotate([-pts[0].lon, 0]).center([0, pts[0].lat]).scale(mix(560, 1500, suave(cl(p * 1.5)))).translate([cx, cy]); return pr; }
  let sx = 0, sy = 0; pts.forEach(q => { sx += Math.cos(q.lon * Math.PI / 180); sy += Math.sin(q.lon * Math.PI / 180); });
  const lon = Math.atan2(sy, sx) * 180 / Math.PI; pr.rotate([-lon, 0]).fitExtent([[190, 640], [890, 1150]], { type: 'MultiPoint', coordinates: pts.map(q => [q.lon, q.lat]) });
  pr.scale(Math.min(pr.scale(), 2600)); const c0 = pr.invert([cx, cy]); pr.scale(pr.scale() * z).center([0, 0]).translate([0, 0]); const q = pr(c0); pr.translate([cx - q[0], cy - q[1]]); return pr;
}
const masc = {};
function mascara(nome, titulo) { // esmaece o mapa sob o título e a legenda
  const o = masc[nome + !!titulo] ??= (() => { const o = new OffscreenCanvas(W, H), q = o.getContext('2d'); q.drawImage(papel[nome], 0, 0); q.globalCompositeOperation = 'destination-in'; const g = q.createLinearGradient(0, 0, 0, H), tp = titulo ? [[0, 1], [.215, 1], [.31, 0]] : [[0, 1], [.05, .9], [.2, 0]]; [...tp, [.655, 0], [.712, 1], [1, 1]].forEach(([s, a]) => g.addColorStop(s, `rgba(0,0,0,${a})`)); q.fillStyle = g; q.fillRect(0, 0, W, H); return o; })();
  X.drawImage(o, 0, 0);
}
function ondas(c, t, pr, P) {
  const g = c.gatilho, a = c.pontos[0], b = c.pontos[c.pontos.length - 1], dist = c.pontos.length > 1 ? d3.geoDistance([a.lon, a.lat], [b.lon, b.lat]) * 180 / Math.PI : 14, gp = d3.geoPath(pr, X);
  for (let i = 0; i < 7; i++) { const v = lin(t, .25 + i * .3, Math.max(g, 1.2) + .1 + i * .3); if (v <= 0) continue; X.globalAlpha = (1 - i * .1) * (1 - .4 * v); X.strokeStyle = P.forte; X.lineWidth = mix(13, 6, v); X.beginPath(); gp(d3.geoCircle().center([a.lon, a.lat]).radius(Math.max(.05, dist * v * (1 - i * .13))).precision(3)()); X.stroke(); } X.globalAlpha = 1;
}
function mapa(c, t, D, { fundo = false } = {}) {
  const P = PAL[c.paleta], pr = projecao(c, t / D); pr.clipExtent([[-60, -60], [W + 60, H + 60]]);
  for (let i = 0; i < 70; i++) { const x = (rnd(i * 3) * 1300 + t * 9) % 1300 - 110, y = 380 + rnd(i * 7) * 1000, l = 20 + rnd(i) * 60; X.globalAlpha = .28; caminho(`M${x} ${y}q${l / 4}-8 ${l / 2} 0t${l / 2} 0`, null, P.mar, 2.5); }
  X.globalAlpha = 1;
  const p2 = new Path2D(d3.geoPath(pr)(land) || '');
  X.lineJoin = 'round'; [[44, .07], [28, .10], [14, .16]].forEach(([w, a]) => { X.globalAlpha = a; X.strokeStyle = P.mar; X.lineWidth = w; X.stroke(p2); }); X.globalAlpha = 1;
  X.fillStyle = grad(0, 400, 0, 1400, P.terra, P.escuro ? P.terra : '#c2a672'); X.fill(p2);
  X.save(); X.clip(p2); X.globalAlpha = .10; X.strokeStyle = P.tinta; X.lineWidth = 2; X.beginPath(); for (let i = -H; i < W; i += 16) { X.moveTo(i, 0); X.lineTo(i + H, H); } X.stroke(); X.restore();
  X.strokeStyle = P.tinta; X.lineWidth = 3.2; X.stroke(p2);
  if (c.ondas && !fundo) ondas(c, t, pr, P);
  mascara(c.paleta, c.titulo || c.chapeu || fundo);
  if (fundo) return;
  const e = sai(lin(t, .1, .8)); X.save(); X.globalAlpha = e; rosa(890, 1180, P, t); X.restore();
  const S = c.pontos.map(q => pr([q.lon, q.lat])), g = c.gatilho, fim = D - .5;
  if (c.rota && S.length > 1) {
    const v = suave(lin(t, .35, Math.max(g, 1.4))), A = S[0], B = S[S.length - 1], m = [(A[0] + B[0]) / 2 + (B[1] - A[1]) * (c.veiculo == 'aviao' ? .18 : -.16), (A[1] + B[1]) / 2 - Math.abs(B[0] - A[0]) * .18];
    const q = u => [(1 - u) ** 2 * A[0] + 2 * u * (1 - u) * m[0] + u * u * B[0], (1 - u) ** 2 * A[1] + 2 * u * (1 - u) * m[1] + u * u * B[1]];
    X.fillStyle = P.forte; for (let i = 0; i <= 60 * v; i++) { const s = q(i / 60); X.beginPath(); X.arc(...s, 5.5, 0, TAU); X.fill(); }
    const s = q(v), s2 = q(Math.min(1, v + .01)), s1 = q(Math.max(0, v - .01)); if (c.veiculo == 'aviao') aviaoMini(...s, Math.atan2(s2[1] - s1[1], s2[0] - s1[0]), P); else if (c.veiculo != 'nenhum') navioMini(...s, t, s2[0] - s1[0]);
  }
  S.forEach((s, i) => {
    const ult = i && i == S.length - 1, t0 = ult ? Math.max(.4, g - .1) : .35 + i * .25, k = mola(lin(t, t0, t0 + .7)); if (k <= 0) return;
    em(...s, k, 0, () => { X.fillStyle = P.forte; X.strokeStyle = P.escuro ? '#fff' : '#f6ecd0'; X.lineWidth = 5; X.beginPath(); X.arc(0, 0, 15, 0, TAU); X.fill(); X.stroke(); });
    const pu = ((t - t0) * .7) % 1; X.globalAlpha = 1 - pu; X.strokeStyle = P.forte; X.lineWidth = 4; X.beginPath(); X.arc(...s, 15 + pu * 50, 0, TAU); X.stroke(); X.globalAlpha = 1;
    const x = cl(s[0], 230, W - 230), y = s[1] + (c.rota && i ? 84 : s[1] < 760 ? -46 : 74); escreve(c.pontos[i].nome, x, y, { fonte: F.mapa, max: 62, larg: 420, cor: ult ? P.forte : P.tinta, alfa: cl(k), contorno: P.escuro ? P.b : '#e9dcb8' });
    if (c.pontos[i].nota) escreve(c.pontos[i].nota, x, y + 50, { fonte: F.sans, peso: '800 ', max: 40, larg: 420, cor: P.forte, alfa: cl(k), contorno: P.escuro ? P.b : '#e9dcb8' });
  });
}
function cabecalho(c, t, P) {
  if (c.chapeu) escreve(c.chapeu.toUpperCase(), 540, 262, { fonte: F.sans, peso: '800 ', max: 30, larg: 820, esp: 6, cor: P.tinta, alfa: .85 * sai(lin(t, .05, .6)) });
  if (c.titulo) { const k = mola(lin(t, .12, .95)); em(540, 440, .8 + .2 * k, 0, () => escreve(c.titulo, 0, 0, { max: 180, larg: 880, cor: P.tinta, alfa: cl(k) })); }
}
const CENA = {
  mapa(c, t, D, P) { mapa(c, t, D); if (c.pontos.length == 1) { c.temMar ??= [130, 190, 250].every(x => !d3.geoContains(land, projecao(c, 1).invert([x, 1170]))); const s = c.temMar ? suave(lin(t / D, .45, .65)) : 0; X.globalAlpha = .9 * s; baleia(170 + t * 6, 1170, t, P); X.globalAlpha = 1; } cabecalho(c, t, P); },
  objeto(c, t, D, P) {
    const k = suave(lin(t, c.gatilho - .1, c.gatilho + .75)), e = mola(lin(t, 0, .9));
    const g = X.createRadialGradient(540, 960, 0, 540, 960, 720); g.addColorStop(0, P.escuro ? P.a : 'rgba(255,250,232,.75)'); g.addColorStop(1, P.escuro ? 'rgba(0,0,0,0)' : 'rgba(255,250,232,0)'); X.fillStyle = g; X.globalAlpha = .8 + .2 * k; X.fillRect(0, 0, W, H); X.globalAlpha = 1;
    if (k > 0) { X.save(); X.translate(540, 940); X.rotate(t * .08); X.globalAlpha = .10 * k; X.fillStyle = P.forte; for (let i = 0; i < 14; i++) { X.rotate(TAU / 14); X.beginPath(); X.moveTo(0, 0); X.lineTo(-90, -1200); X.lineTo(90, -1200); X.fill(); } X.restore(); }
    const tr = k > 0 && ['vulcao', 'canhao', 'muro'].includes(c.objeto) ? (c.objeto == 'vulcao' ? 7 : 11) * k * Math.max(.25, 1 - (t - c.gatilho) / 2) : 0;
    em(540 + Math.sin(t * 61) * tr, 1000 + Math.cos(t * 53) * tr, mix(.9, 1.06, t / D) * (.7 + .3 * e), 0, () => objeto(c, t, k));
    horizonte(P, t); fagulhas(P, t, k);
    if (c.destaque) { const q = mola(lin(t, c.gatilho, c.gatilho + .7)); if (q > 0) em(540, 430, .6 + .4 * q, 0, () => escreve(c.destaque.toUpperCase(), 0, 0, { max: 190, larg: 900, cor: P.forte, brilho: '#ff5a14', alfa: cl(q) })); }
    if (c.apoio) escreve(c.apoio.toUpperCase(), 540, 515, { fonte: F.sans, peso: '800 ', max: 38, larg: 840, esp: 4, cor: P.tinta, alfa: sai(lin(t, c.gatilho + .45, c.gatilho + 1)) });
    if (!c.destaque) cabecalho(c, t, P); else if (c.titulo || c.chapeu) { X.save(); X.globalAlpha = 1 - sai(lin(t, c.gatilho - .25, c.gatilho + .05)); if (X.globalAlpha > 0) cabecalho({ titulo: c.titulo }, t, P); X.restore(); cabecalho({ chapeu: c.chapeu }, t, P); }
  },
  numero(c, t, D, P) {
    const v = sai(lin(t, .3, Math.max(1.1, c.gatilho + .25))), cy = 1000;
    if (c.visual == 'objeto') { em(540, 1040, .85, 0, () => objeto(c, t, v)); }
    else {
      const R = 300, pr = d3.geoOrthographic().scale(R).translate([540, cy]).rotate([-(c.pontos?.[0]?.lon ?? 0) + 30 - t * 34, -12]).clipAngle(90), gp = d3.geoPath(pr, X);
      X.save(); X.shadowColor = P.forte; X.shadowBlur = 90; X.fillStyle = grad(300, 700, 800, 1300, P.a, P.b); X.beginPath(); X.arc(540, cy, R, 0, TAU); X.fill(); X.restore();
      X.beginPath(); gp(d3.geoGraticule10()); X.strokeStyle = P.mar; X.globalAlpha = .3; X.lineWidth = 2; X.stroke(); X.globalAlpha = 1;
      X.beginPath(); gp(land110); X.fillStyle = P.terra; X.fill(); X.strokeStyle = P.tinta; X.lineWidth = 2; X.stroke();
      const s = X.createRadialGradient(440, cy - 120, 40, 540, cy, R); s.addColorStop(0, 'rgba(255,255,255,.14)'); s.addColorStop(1, 'rgba(0,0,0,.5)'); X.fillStyle = s; X.beginPath(); X.arc(540, cy, R, 0, TAU); X.fill();
      const n = c.voltas || 0; for (let i = 0; i < Math.ceil(n); i++) { const q = cl(v * n - i, 0, n - i < 1 ? n - i : 1); if (q <= 0) continue; X.save(); X.translate(540, cy + (i - (Math.ceil(n) - 1) / 2) * 92); X.rotate(-.16); X.lineCap = 'round'; X.strokeStyle = P.forte; X.shadowColor = P.forte; X.shadowBlur = 26;
        const dy = (i - (Math.ceil(n) - 1) / 2) * 92, rx = Math.sqrt(R * R - dy * dy) + 58, ry = 62, a0 = Math.PI * .9; for (let j = 0; j < 64 * q; j++) { const a = a0 - j / 64 * TAU, fr = Math.sin(a) > 0, x = Math.cos(a) * rx, y = Math.sin(a) * ry; if (!fr && Math.hypot(x, y + dy) < R - 4) continue; X.globalAlpha = fr ? 1 : .4; X.lineWidth = fr ? 9 : 5; X.beginPath(); X.ellipse(0, 0, rx, ry, 0, a - TAU / 64, a); X.stroke(); } X.restore(); }
    }
    fagulhas(P, t, .3);
    const val = c.valor * v, dec = Number.isInteger(c.valor) ? 0 : 1, txt = (c.prefixo || '') + val.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + (c.sufixo || '');
    escreve(txt, 540, 470, { max: 230, larg: 900, cor: P.forte, brilho: P.escuro ? 'rgba(255,140,40,.6)' : null, alfa: sai(lin(t, .1, .5)) });
    if (c.apoio) escreve(c.apoio.toUpperCase(), 540, 560, { fonte: F.sans, peso: '800 ', max: 38, larg: 840, esp: 4, cor: P.tinta, alfa: sai(lin(t, .4, .9)) });
  },
  linha(c, t, D, P) {
    const n = c.eventos.length, y0 = 640, y1 = 1200, p = suave(lin(t, .3, D - .9)); X.strokeStyle = P.tinta; X.lineWidth = 7; X.lineCap = 'round'; X.globalAlpha = .25; X.beginPath(); X.moveTo(250, y0); X.lineTo(250, y1); X.stroke(); X.globalAlpha = 1; X.strokeStyle = P.forte; X.beginPath(); X.moveTo(250, y0); X.lineTo(250, mix(y0, y1, p)); X.stroke();
    c.eventos.forEach((e, i) => { const u = n > 1 ? i / (n - 1) : 0, y = mix(y0, y1, u), k = mola(lin(p * (D - 1.2) + .3, u * (D - 1.2) + .2, u * (D - 1.2) + .9)); if (k <= 0) return; em(250, y, k, 0, () => { X.fillStyle = P.forte; X.strokeStyle = P.tinta; X.lineWidth = 6; X.beginPath(); X.arc(0, 0, 24, 0, TAU); X.fill(); X.stroke(); }); escreve(String(e.ano), 320, y + 20, { max: 104, larg: 560, cor: P.tinta, alinhar: 'left', alfa: cl(k) }); escreve(e.texto, 324, y + 74, { fonte: F.sans, peso: '600 ', max: 40, larg: 600, cor: P.tinta, alinhar: 'left', alfa: cl(k) * .85 }); });
    cabecalho(c, t, P);
  },
  carimbo(c, t, D, P) {
    const g = c.gatilho, k = lin(t, g, g + .16), bate = t >= g + .16 ? Math.exp(-(t - g - .16) * 7) : 0;
    X.save(); X.translate(Math.sin(t * 90) * 16 * bate, Math.cos(t * 77) * 16 * bate);
    if (c.pontos?.length) { mapa(c, t, D, { fundo: true }); X.globalAlpha = .6; X.drawImage(papel[c.paleta], 0, 0); X.globalAlpha = 1; } else if (c.objeto) { X.globalAlpha = .28; em(540, 960, 1, 0, () => objeto(c, t, 0)); X.globalAlpha = 1; }
    if (c.antes) { const e = sai(lin(t, .1, .6)), s = escreve(c.antes, 540, 640, { fonte: F.mapa, max: 130, larg: 820, cor: P.tinta, alfa: e }); X.font = `${s}px ${F.mapa}`; const w = X.measureText(c.antes).width / 2 + 30, q = suave(lin(t, g - .55, g - .15)); if (q > 0) caminho(`M${540 - w} 612L${mix(540 - w, 540 + w, q)} ${mix(612, 596, q)}`, null, P.forte, 12); }
    if (k > 0) {
      const ps = c.depois.toUpperCase().split(' '), ls = []; ps.forEach(w => { const u = ls[ls.length - 1]; if (u && (u + ' ' + w).length <= 11) ls[ls.length - 1] = u + ' ' + w; else ls.push(w); });
      const s = Math.min(...ls.map(l => cabe(l, F.sans, 170, 700, '900 '))), lh = s * 1.04, h = lh * ls.length + 76; X.font = `900 ${s}px ${F.sans}`; const w = Math.max(...ls.map(l => X.measureText(l).width)) + 90;
      em(540, 930, mix(2.6, 1, k * k), -.12, () => { X.globalAlpha = k * .95; X.strokeStyle = X.fillStyle = P.forte; X.lineWidth = 14; X.beginPath(); X.roundRect(-w / 2, -h / 2, w, h, 26); X.stroke(); X.lineWidth = 4; X.beginPath(); X.roundRect(-w / 2 + 17, -h / 2 + 17, w - 34, h - 34, 15); X.stroke(); X.textAlign = 'center'; X.textBaseline = 'middle'; ls.forEach((l, i) => X.fillText(l, 0, (i - (ls.length - 1) / 2) * lh + s * .03));
        X.globalAlpha = .5; X.globalCompositeOperation = 'source-atop'; const cor = P.escuro ? P.b : '#e3d4aa'; for (let i = 0; i < 420; i++) { X.fillStyle = cor; X.fillRect((rnd(i * 3) - .5) * w * 1.05, (rnd(i * 5) - .5) * h * 1.05, 1 + rnd(i) * 7, 1 + rnd(i * 2) * 4); } });
      if (t > g + .16) for (let i = 0; i < 40; i++) { const v = lin(t, g + .16, g + 1.1), a = rnd(i) * TAU, r = 300 + sai(v) * (120 + rnd(i * 4) * 260); X.globalAlpha = (1 - v) * .5; X.fillStyle = P.forte; X.beginPath(); X.arc(540 + Math.cos(a) * r * 1.2, 930 + Math.sin(a) * r * .6, 3 + rnd(i * 6) * 7, 0, TAU); X.fill(); } X.globalAlpha = 1;
    }
    X.restore(); cabecalho({ chapeu: c.chapeu }, t, P);
  },
};

/* ---------- formato Arquivo ---------- */
function cenario(c, T, P) {
  const f = c.fundo || 'campo';
  if (f === 'estrelas' || c.paleta === 'madrugada') for (let i = 0; i < 130; i++) { X.globalAlpha = (.25 + .6 * rnd(i * 3)) * (.65 + .35 * Math.sin(T * (1 + rnd(i) * 2) + i)); X.fillStyle = '#fff'; X.beginPath(); X.arc(rnd(i * 5) * W, rnd(i * 7) * 1250, .8 + rnd(i * 9) * 2, 0, TAU); X.fill(); } X.globalAlpha = 1;
  if (f === 'estrelas') { const g = grad(0, 1200, 0, 1480, 'rgba(0,0,0,0)', P.chao); X.fillStyle = g; X.fillRect(0, 1200, W, H); return; }
  const sy = 1290 - Math.min(T, 40) * 7, sx = 800; let g = X.createRadialGradient(sx, sy, 0, sx, sy, 420); g.addColorStop(0, 'rgba(255,236,190,.95)'); g.addColorStop(.16, 'rgba(255,214,140,.75)'); g.addColorStop(.3, 'rgba(255,170,90,.28)'); g.addColorStop(1, 'rgba(255,150,70,0)'); if (c.paleta !== 'madrugada') { X.fillStyle = g; X.fillRect(0, 500, W, 1000); }
  for (let i = 0; i < 6; i++) { const x = ((rnd(i * 3) * 1500 + T * (7 + i * 2)) % 1500) - 210, y = 520 + i * 105; for (let j = 0; j < 5; j++) { X.globalAlpha = .06; X.fillStyle = '#ffe9cf'; X.beginPath(); X.ellipse(x + j * 62, y + rnd(i + j) * 18, 120, 15 + rnd(j + i * 2) * 10, 0, 0, TAU); X.fill(); } } X.globalAlpha = 1;
  if (f === 'mar') { for (let i = 0; i < 5; i++) { let d = `M-20 ${H}`; for (let x = -20; x <= W + 20; x += 20) d += `L${x} ${1240 + i * 58 + Math.sin(x * .012 + T * (1.1 - i * .12) + i * 2) * (8 + i * 3)}`; X.globalAlpha = .35 + i * .16; caminho(d + `L${W + 20} ${H}Z`, i > 3 ? P.chao : P.a); } X.globalAlpha = 1; return; }
  if (f === 'cidade') { [[.5, 34, 0], [1, 46, 9]].forEach(([a, n, s], j) => { X.globalAlpha = a; X.fillStyle = P.chao; let x = -40 - T * (3 + j * 4) % 60; for (let i = 0; i < n && x < W + 60; i++) { const w = 44 + rnd(i + s) * 72, h = 80 + rnd(i * 3 + s) * (190 - j * 70); X.fillRect(x, 1370 - h, w + 1, H); x += w; } }); X.globalAlpha = 1; X.fillStyle = P.chao; X.fillRect(0, 1365, W, H); return; }
  [[.45, 1255, 34, 3, 1], [1, 1330, 46, 7, 2]].forEach(([a, y, r, v, s]) => { X.globalAlpha = a; X.fillStyle = P.chao; const dx = T * v; X.beginPath(); for (let i = 0; i < 40; i++) { const x = i * 40 - (dx % 40) - 60, k = i + Math.floor(dx / 40) + s * 50, q = r * (.7 + rnd(k) * .8); X.moveTo(x + q, y - rnd(k * 3) * r); X.arc(x, y - rnd(k * 3) * r, q, 0, TAU); X.rect(x - 24, y, 70, 200); } X.fill(); }); X.globalAlpha = 1; X.fillStyle = P.chao; X.fillRect(0, 1370, W, H);
  for (let i = 0; i < 5; i++) { const x = ((T * 46 + i * 58) % 1500) - 180, y = 560 + i * 17 + Math.sin(T * 2 + i) * 12, b = Math.sin(T * 9 + i * 2) * 9; X.globalAlpha = .55; caminho(`M${x - 17} ${y - b}Q${x - 7} ${y - 6} ${x} ${y}Q${x + 7} ${y - 6} ${x + 17} ${y - b}`, null, P.chao, 4); } X.globalAlpha = 1;
}
function poeira(T) { const s = Math.floor(T * 12); for (let i = 0; i < 9; i++) { X.globalAlpha = .10 + rnd(s + i) * .16; X.fillStyle = rnd(s * 3 + i) > .5 ? '#fff' : '#000'; X.beginPath(); X.arc(rnd(s * 7 + i) * W, rnd(s * 5 + i * 3) * H, 1 + rnd(s + i * 9) * 2.6, 0, TAU); X.fill(); } if (rnd(s) > .8) { X.globalAlpha = .10; X.fillStyle = '#fff'; X.fillRect(rnd(s * 2) * W, 0, 1.6, H); } X.globalAlpha = 1; }
// Ano que rola como odômetro, com régua do tempo; fica fora das transições.
function topo(T) {
  const cs = filme.cenas, P = PAL[cs[0].paleta]; let i = cs.findIndex(c => T < c.t0 + c.dur); if (i < 0) i = cs.length - 1;
  const alvo = +cs[i].ano, de = i ? +cs[i - 1].ano : alvo - 12, p = suave(lin(T - cs[i].t0, i ? 0 : .1, i ? 1 : 1.25)), v = mix(de, alvo, p), txt = String(Math.round(alvo)), s = 214, larg = s * .64;
  escreve(cs[0].chapeu.toUpperCase(), 540, 212, { fonte: F.sans, peso: '800 ', max: 29, larg: 860, esp: 6, cor: P.tinta, alfa: .9 * sai(lin(T, .02, .4)) });
  X.save(); X.font = `900 ${s}px ${F.sans}`; X.textAlign = 'center'; X.fillStyle = P.tinta; X.shadowColor = 'rgba(0,0,0,.35)'; X.shadowBlur = 26; X.globalAlpha = sai(lin(T, 0, .25));
  for (let d = 0; d < txt.length; d++) {
    const base = 10 ** (txt.length - 1 - d), q = v / base, fr = base === 1 ? q % 1 : Math.max(0, (q % 1) * base - (base - 1)), n = Math.floor(q) % 10, x = 540 + (d - (txt.length - 1) / 2) * larg;
    X.save(); X.beginPath(); X.rect(x - larg / 2 - 12, 232, larg + 24, 190); X.clip(); if (p > 0 && p < 1 && fr > 0) X.filter = 'blur(2px)'; X.fillText(n, x, 402 - fr * 180); if (fr > 0) X.fillText((n + 1) % 10, x, 402 + (1 - fr) * 180); X.restore();
  }
  X.restore(); X.save(); X.globalAlpha = sai(lin(T, .1, .6)); X.beginPath(); X.rect(190, 425, 700, 70); X.clip(); X.strokeStyle = X.fillStyle = P.tinta; X.font = `700 20px ${F.mono}`; X.textAlign = 'center';
  for (let a = Math.floor(v) - 14; a < v + 14; a++) { const x = 540 + (a - v) * 30, dez = a % 10 === 0; X.globalAlpha = .8 * cl(1 - Math.abs(x - 540) / 340); X.lineWidth = dez ? 3 : 2; X.beginPath(); X.moveTo(x, 440); X.lineTo(x, dez ? 462 : 452); X.stroke(); if (dez) X.fillText(a, x, 486); }
  X.globalAlpha = 1; caminho('M530 426H550L540 441Z', P.forte); X.restore();
}
// Recorta a foto (em pixels da área útil) garantindo que a área essencial fique sempre dentro do quadro.
function janela(iw, ih, ar, u, f, z0, z1) {
  const cheio = Math.min(ih, iw / ar), e = f.essencial, folga = 1.12; let z = mix(z0, z1, u); if (e) z = Math.max(1, Math.min(z, cheio / (e.h * ih * folga), cheio * ar / (e.w * iw * folga)));
  const jh = cheio / z, jw = jh * ar, de = { x: .5, y: .5, ...f.de }, pa = { x: .5, y: .5, ...f.para }; let x = mix(de.x, pa.x, u) * iw - jw / 2, y = mix(de.y, pa.y, u) * ih - jh / 2;
  if (e) { const mx = Math.max(0, (jw - e.w * iw) / 2) * .25, my = Math.max(0, (jh - e.h * ih) / 2) * .25, a = (e.x + e.w) * iw + mx - jw, b = e.x * iw - mx, c = (e.y + e.h) * ih + my - jh, d = e.y * ih - my; x = a <= b ? cl(x, a, b) : (a + b) / 2; y = c <= d ? cl(y, c, d) : d; }
  return [cl(x, 0, iw - jw), cl(y, 0, ih - jh), jw, jh];
}
Object.assign(CENA, {
  foto(c, t, D, P) {
    const f = c.foto, im = fotos[c.id], ct = { x: 0, y: 0, w: 1, h: 1, ...f.corte }, iw = im.width * ct.w, ih = im.height * ct.h, margem = f.nota && !f.seta, ap = iw / ih, L = ap < 1.15 ? Math.round(cl(ap, .82, 1.15) * (margem ? 680 : 710)) : 872, A = ap < 1.15 ? (margem ? 680 : 710) : Math.min(margem ? 650 : 700, L / cl(ap, 1.2, 1.27)), ar = L / A, pe = margem ? 132 : 58, cx = 540, cy = margem ? 868 : 896;
    const e = mola(lin(t, .02, .75)), u = suave(lin(t, 0, D)), [wx, wy, jw, jh] = janela(iw, ih, ar, u, f, 1, f.zoom || 1.28);
    const giro = (c.id % 2 ? 1 : -1) * mix(.12, .026, cl(e)) + Math.sin(t * .8) * .004;
    X.save(); X.translate(cx, cy + (1 - cl(e)) * 260); X.rotate(giro); X.scale(mix(1.18, 1, e), mix(1.18, 1, e)); X.globalAlpha = cl(t / .16);
    X.shadowColor = 'rgba(0,0,0,.55)'; X.shadowBlur = 60; X.shadowOffsetY = 26; X.fillStyle = '#f7f1e2'; X.fillRect(-L / 2 - 20, -A / 2 - 20, L + 40, A + 20 + pe); X.shadowColor = 'transparent';
    X.imageSmoothingQuality = 'high'; X.drawImage(im, im.width * ct.x + wx, im.height * ct.y + wy, jw, jh, -L / 2, -A / 2, L, A);
    const br = 1 - sai(lin(t, .08, .8)); if (br > 0) { X.globalAlpha = br * .95; X.fillStyle = '#fffbe8'; X.fillRect(-L / 2, -A / 2, L, A); X.globalAlpha = 1; }
    if (margem) { const k = lin(t, .45, 1.3); X.save(); X.beginPath(); X.rect(-L / 2, A / 2, L * suave(k), 92); X.clip(); escreve(f.nota, 0, A / 2 + 64, { fonte: F.mao, peso: '700 ', max: 74, larg: L - 20, cor: '#1f3a8a' }); X.restore(); }
    X.font = `600 21px ${F.sans}`; const cs = X.measureText(f.credito).width > L - 8 ? f.credito.replace(/ · (?=Wikimedia|domínio|CC)/, '\n').split('\n') : [f.credito];
    cs.forEach((l, i) => escreve(l, -L / 2 + 4, A / 2 + pe - 19 - (cs.length - 1 - i) * 24 + (cs.length > 1 ? 7 : 0), { fonte: F.sans, peso: '600 ', max: cs.length > 1 ? 21 : 25, larg: L - 8, cor: '#4a4234', alinhar: 'left' }));
    X.fillStyle = 'rgba(240,226,184,.82)'; [[-L / 2 - 4, -A / 2 - 10, -.72], [L / 2 + 4, -A / 2 - 10, .72]].forEach(([x, y, r]) => em(x, y, 1, r, () => X.fillRect(-80, -23, 160, 46)));
    if (f.nota && f.seta) { // anotação à mão, com seta que se desenha
      const k = lin(t, c.gatilho - .1, c.gatilho + .75), sx = -L / 2 + ((f.seta.x * iw - wx) / jw) * L, sy = -A / 2 + ((f.seta.y * ih - wy) / jh) * A, nx = -L / 2 + f.nota_em.x * L, ny = -A / 2 + f.nota_em.y * A;
      if (k > 0) { X.save(); X.font = `700 74px ${F.mao}`; const w = X.measureText(f.nota).width; X.beginPath(); X.rect(nx - w / 2 - 20, ny - 80, (w + 40) * suave(cl(k * 1.7)), 130); X.clip(); X.textAlign = 'center'; X.lineJoin = 'round'; X.strokeStyle = 'rgba(255,250,235,.92)'; X.lineWidth = 14; X.strokeText(f.nota, nx, ny); X.fillStyle = '#c4161c'; X.fillText(f.nota, nx, ny); X.restore();
        const q = suave(cl(k * 2 - .9)); if (q > 0) { const lado = sx > nx ? 1 : -1, sob = Math.abs(sx - nx) < w / 2 + 70, a = sob ? [nx + cl(sx - nx, -w * .32, w * .32), sy < ny ? ny - 70 : ny + 30] : [nx + lado * (w / 2 + 18), ny - 14], b = sob ? [sx, sy] : [sx - lado * 14, sy], m = sob ? [(a[0] + b[0]) / 2 + (sx < nx ? -54 : 54), (a[1] + b[1]) / 2] : [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 46], B = v => [(1 - v) ** 2 * a[0] + 2 * v * (1 - v) * m[0] + v * v * b[0], (1 - v) ** 2 * a[1] + 2 * v * (1 - v) * m[1] + v * v * b[1]]; let d = ''; for (let v = 0; v <= q + .001; v += .04) d += (d ? 'L' : 'M') + B(v).join(' ');
          const h = B(q), h0 = B(Math.max(0, q - .06)), an = Math.atan2(h[1] - h0[1], h[0] - h0[0]), pt = [2.55, -2.55].map(r => `M${h.join(' ')}L${h[0] + Math.cos(an + r) * 30} ${h[1] + Math.sin(an + r) * 30}`).join(''); caminho(d + pt, null, 'rgba(255,250,235,.92)', 17); caminho(d + pt, null, '#c4161c', 8); } } }
    X.restore();
    if (c.local && !margem) { const k = sai(lin(t, .7, 1.2)); X.font = `700 31px ${F.sans}`; const w = X.measureText(c.local).width; X.globalAlpha = k; X.fillStyle = 'rgba(0,0,0,.5)'; X.beginPath(); X.roundRect(540 - w / 2 - 50, 1305, w + 84, 54, 27); X.fill(); em(540 - w / 2 - 20, 1334, .5, 0, () => { caminho('M0 32C-24 2-28-8-28-18A28 28 0 0 1 28-18C28-8 24 2 0 32Z', P.forte); X.fillStyle = '#000'; X.beginPath(); X.arc(0, -18, 10, 0, TAU); X.fill(); }); escreve(c.local, 540 + 12, 1343, { fonte: F.sans, peso: '700 ', max: 31, larg: 800, cor: P.tinta }); X.globalAlpha = 1; }
  },
  globo(c, t, D, P) {
    const [a, b] = [c.pontos[0], c.pontos.at(-1)].map(q => [q.lon, q.lat]), it = d3.geoInterpolate(a, b), v = suave(lin(t, .35, Math.max(1.5, c.gatilho + .15))), R = mix(350, 392, suave(t / D)), cx = 540, cy = 880, dist = d3.geoDistance(a, b) * 180 / Math.PI, perto = cl(34 / Math.max(dist, 1), 1, 6), Z = perto > 1 ? mix(1, perto, suave(lin(t, .1, 1.5))) : 1, m = it(perto > 1.6 ? .5 : mix(.22, .72, v)), pr = d3.geoOrthographic().scale(R * Z).translate([cx, cy]).rotate([-m[0], -m[1] * (Z > 1.6 ? 1 : .85)]).clipAngle(90), gp = d3.geoPath(pr, X);
    X.save(); X.shadowColor = P.mar; X.shadowBlur = 110; X.fillStyle = grad(200, 500, 850, 1300, P.a, P.b); X.beginPath(); X.arc(cx, cy, R, 0, TAU); X.fill(); X.restore();
    X.save(); X.beginPath(); X.arc(cx, cy, R, 0, TAU); X.clip(); X.beginPath(); gp(d3.geoGraticule10()); X.globalAlpha = .28; X.strokeStyle = P.mar; X.lineWidth = 1.6; X.stroke(); X.globalAlpha = 1; X.beginPath(); gp(perto > 1.6 ? land : land110); X.fillStyle = P.terra; X.fill(); X.globalAlpha = .75; X.strokeStyle = P.tinta; X.lineWidth = 1.8; X.stroke(); X.globalAlpha = 1; X.restore();
    const s = X.createRadialGradient(cx - 130, cy - 160, 40, cx, cy, R); s.addColorStop(0, 'rgba(255,255,255,.15)'); s.addColorStop(1, 'rgba(0,0,0,.45)'); X.fillStyle = s; X.beginPath(); X.arc(cx, cy, R, 0, TAU); X.fill(); X.strokeStyle = P.tinta; X.globalAlpha = .6; X.lineWidth = 3; X.stroke(); X.globalAlpha = 1;
    const alt = u => { const q = pr(it(u)), h = 1 + (perto > 1.6 ? 0 : .16) * Math.sin(u * Math.PI); return [cx + (q[0] - cx) * h, cy + (q[1] - cy) * h]; }; X.fillStyle = P.forte; for (let i = 0; i <= 44 * v; i++) { const q = alt(i / 44); X.beginPath(); X.arc(...q, 6, 0, TAU); X.fill(); }
    [[c.pontos[0], .2, pr(a)[1] >= pr(b)[1] ? 72 : -40], [c.pontos.at(-1), Math.max(1.3, c.gatilho - .05), pr(a)[1] >= pr(b)[1] ? -40 : 72]].forEach(([q, t0, dy]) => { const k = mola(lin(t, t0, t0 + .6)); if (k <= 0) return; const p = pr([q.lon, q.lat]); em(...p, k, 0, () => { X.fillStyle = P.forte; X.strokeStyle = '#fff'; X.lineWidth = 5; X.beginPath(); X.arc(0, 0, 15, 0, TAU); X.fill(); X.stroke(); }); escreve(q.nome.toUpperCase(), cl(p[0], 250, 830), p[1] + dy, { fonte: F.sans, peso: '900 ', max: 50, larg: 460, cor: P.tinta, alfa: cl(k), contorno: P.b }); });
    const h = alt(v), h2 = alt(Math.min(1, v + .02)), h1 = alt(Math.max(0, v - .02)); if (v < .995) { if (c.veiculo === 'aviao') aviaoMini(...h, Math.atan2(h2[1] - h1[1], h2[0] - h1[0]), P); else if (c.veiculo === 'navio') navioMini(...h, t, h2[0] - h1[0]); else { X.save(); X.shadowColor = P.forte; X.shadowBlur = 40; X.fillStyle = '#fff'; X.beginPath(); X.arc(...h, 13, 0, TAU); X.fill(); X.restore(); } }
  },
  painel(c, t, D, P) {
    const g = c.gatilho, L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', n = c.linhas.length, alt = n > 2 ? 205 : 270, y0 = 880 - (n - 1) * alt / 2, dur = .5 + (n - 1) * .3 + Math.max(...c.linhas.map(l => l.valor.length)) * .05, ritmo = Math.min(1, Math.max(.7, g + .05) / dur);
    if (c.festa && t > g) { const k = sai(lin(t, g, g + .5)); [[-60, .34], [1140, -.34]].forEach(([x, a], i) => { X.save(); X.translate(x, 1480); X.rotate(a + Math.sin(t * 1.3 + i * 2) * .16); X.globalAlpha = .22 * k; X.fillStyle = grad(0, 0, 0, -1400, '#fff6d8', 'rgba(255,246,216,0)'); X.beginPath(); X.moveTo(-26, 0); X.lineTo(-230, -1400); X.lineTo(230, -1400); X.lineTo(26, 0); X.fill(); X.restore(); }); X.globalAlpha = 1; }
    c.linhas.forEach((l, i) => {
      const txt = l.valor.toUpperCase(), w = Math.min(112, 930 / txt.length), h = Math.min(150, w * 1.45), y = y0 + i * alt; if (l.rotulo) escreve(l.rotulo.toUpperCase(), 540, y - h / 2 - 22, { fonte: F.mono, peso: '700 ', max: 32, larg: 880, esp: 4, cor: P.tinta, alfa: .85 * sai(lin(t, .1, .5)) });
      [...txt].forEach((ch, j) => {
        const x = 540 + (j - (txt.length - 1) / 2) * w, fim = (.5 + i * .3 + j * .05) * ritmo, gira = t < fim, passo = Math.floor(t * 15 + j * 3), ap = sai(lin(t, .05 + j * .03, .3 + j * .03)); if (ap <= 0) return;
        const m = ch === ' ' ? ' ' : gira ? L[Math.floor(rnd(passo * 7 + j * 13 + i * 31) * L.length)] : ch, pop = gira ? 0 : Math.max(0, 1 - (t - fim) / .22);
        em(x, y, ap * (1 + .07 * pop), 0, () => { X.fillStyle = grad(0, -h / 2, 0, h / 2, '#2b2d36', '#15161c', '#23252d'); X.strokeStyle = 'rgba(255,255,255,.14)'; X.lineWidth = 2; X.beginPath(); X.roundRect(-w / 2 + 4, -h / 2, w - 8, h, 10); X.fill(); X.stroke(); X.font = `700 ${h * .72}px ${F.mono}`; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillStyle = l.cor === 'forte' || /\d/.test(ch) ? P.forte : '#fff'; X.fillText(m, 0, h * .035); X.fillStyle = 'rgba(0,0,0,.65)'; X.fillRect(-w / 2 + 4, -2, w - 8, 4); if (gira) { X.fillStyle = 'rgba(0,0,0,.28)'; X.fillRect(-w / 2 + 4, passo % 2 ? -h / 2 : 0, w - 8, h / 2); } });
      });
    });
    if (c.festa && t > g) { const q = t - g, cor = [P.forte, '#ffffff', '#2fa36b', '#ffd94d', '#3d7de0']; for (let i = 0; i < 150; i++) { const lado = i % 2 ? 1 : -1, v0 = 700 + rnd(i) * 1000, an = -Math.PI / 2 - lado * (.18 + rnd(i * 3) * .75), at = q - rnd(i * 5) * .5; if (at < 0) continue; const f = (1 - Math.exp(-at * 1.9)) / 1.9, x = (lado > 0 ? 1100 : -20) + Math.cos(an) * v0 * f + Math.sin(at * 3 + i) * 20, y = 1300 + Math.sin(an) * v0 * f + 150 * at * at; if (y > 1340) continue; em(x, y, 1, at * (3 + rnd(i * 7) * 5) + i, () => { X.fillStyle = cor[i % 5]; X.globalAlpha = .95; X.fillRect(-9, -13 * Math.abs(Math.cos(at * 6 + i)), 18, 26 * Math.abs(Math.cos(at * 6 + i))); }); } X.globalAlpha = 1; }
  },
});

/* ---------- finais que servem aos dois formatos ---------- */
function quebrar(txt, fonte, s, larg) { X.font = fonte.replace('$', s); const ls = ['']; txt.split(' ').forEach(w => { const u = (ls.at(-1) + ' ' + w).trim(); if (X.measureText(u).width > larg && ls.at(-1)) ls.push(w); else ls[ls.length - 1] = u; }); return ls; }
function encaixar(txt, fonte, max, larg, alt, lh) { let s = max, ls; do { ls = quebrar(txt, fonte, s, larg); s -= 4; } while ((ls.length * s * lh > alt || ls.some(l => X.measureText(l).width > larg)) && s > 24); s += 4; X.font = fonte.replace('$', s); return [ls, s]; }
Object.assign(CENA, {
  // Primeira página com o nome do perfil; nunca imita um jornal real.
  manchete(c, t, D, P) {
    const arq = filme.estilo === 'arquivo', k = sai(lin(t, .05, .95)), cy = arq ? 900 : 800, w = 800, h = arq ? 760 : 900, im = fotos[c.id], tinta = '#1d1812';
    X.save(); X.translate(540, cy); X.rotate(mix(-2.6, -.035, k)); const z = mix(.12, 1, k) * mix(1, 1.035, t / D); X.scale(z, z); X.globalAlpha = cl(t / .2);
    X.shadowColor = 'rgba(0,0,0,.6)'; X.shadowBlur = 60; X.shadowOffsetY = 24; X.fillStyle = grad(-w / 2, -h / 2, w / 2, h / 2, '#f3ead2', '#e6d9b8'); X.fillRect(-w / 2, -h / 2, w, h); X.shadowColor = 'transparent';
    for (let i = 0; i < 900; i++) { X.fillStyle = `rgba(70,50,20,${.03 + rnd(i) * .05})`; X.fillRect((rnd(i * 3) - .5) * w, (rnd(i * 5) - .5) * h, 2 + rnd(i * 7) * 5, 1.4); }
    const L = w - 80, topo0 = -h / 2; escreve(filme.cenas[0].chapeu || 'Eventos históricos', 0, topo0 + 86, { fonte: F.titulo, max: 66, larg: L, cor: tinta }); X.fillStyle = tinta; X.fillRect(-L / 2, topo0 + 106, L, 5); X.fillRect(-L / 2, topo0 + 152, L, 2);
    escreve(c.data || '', 0, topo0 + 141, { fonte: F.sans, peso: '700 ', max: 24, larg: L, cor: tinta });
    const cor = '#a3171b', q = lin(t, c.gatilho - .1, c.gatilho + .3), [ls, s] = encaixar(c.destaque.toUpperCase(), `900 $px ${F.sans}`, 150, L, im ? 210 : 330, 1); let y = topo0 + 164 + s * .9;
    ls.forEach((l, i) => { const a = sai(cl(q * ls.length - i)); X.globalAlpha = a; X.textAlign = 'center'; X.fillStyle = cor; X.font = `900 ${s}px ${F.sans}`; X.fillText(l, 0, y + (1 - a) * 18); y += s; }); X.globalAlpha = 1; y -= s * .55;
    const [as, ss] = encaixar(c.apoio || '', `italic 700 $px ${F.serifa}`, 38, L, 100, 1.25); as.forEach(l => { y += ss * 1.25; X.globalAlpha = sai(lin(t, c.gatilho + .3, c.gatilho + .8)); X.fillStyle = tinta; X.fillText(l, 0, y); }); X.globalAlpha = 1; y += 34;
    const base = h / 2 - 40, alt = base - y; if (im) { const ar = Math.min(im.width / im.height, L / 200), aw = Math.min(L * .62, alt * ar), ih = Math.min(im.height, im.width * alt / aw), iw = ih * aw / alt; X.drawImage(im, (im.width - iw) / 2, (im.height - ih) / 2, iw, ih, -L / 2, y, aw, alt); colunas(-L / 2 + aw + 26, y, L - aw - 26, alt, 1); } else colunas(-L / 2, y, L, alt, 3);
    function colunas(x, y, w, h, n) { const g = 26, cw = (w - g * (n - 1)) / n; X.fillStyle = 'rgba(29,24,18,.42)'; for (let a = 0; a < n; a++) for (let j = 0; j * 19 < h - 6; j++) X.fillRect(x + a * (cw + g), y + j * 19, cw * (j % 7 === 6 ? .55 : .94 + rnd(j + a * 40) * .06), 7); }
    X.restore();
  },
  // Tragédias: silêncio visual, uma luz e o essencial.
  memoria(c, t, D, P) {
    X.globalAlpha = .82 * sai(lin(t, 0, .9)); X.fillStyle = '#050507'; X.fillRect(0, 0, W, H); X.globalAlpha = 1;
    const cx = 540, cy = 760, v = .92 + .05 * Math.sin(t * 7) + .03 * Math.sin(t * 13.7), k = sai(lin(t, .2, 1.4)); let g = X.createRadialGradient(cx, cy, 0, cx, cy, 460 * v); g.addColorStop(0, `rgba(255,190,100,${.42 * k})`); g.addColorStop(.4, `rgba(255,150,60,${.13 * k})`); g.addColorStop(1, 'rgba(255,120,40,0)'); X.fillStyle = g; X.fillRect(0, 200, W, 1100);
    X.globalAlpha = k; X.fillStyle = grad(cx - 34, 0, cx + 34, 0, '#cdbd9c', '#f6ecd4', '#a8956e'); X.beginPath(); X.roundRect(cx - 34, cy + 62, 68, 170, 8); X.fill(); caminho(`M${cx} ${cy + 66}V${cy + 40}`, null, '#2a2016', 5);
    const s = Math.sin(t * 3.1) * 5; X.save(); X.shadowColor = '#ff9d3c'; X.shadowBlur = 50; caminho(`M${cx} ${cy + 46}C${cx - 34} ${cy + 30} ${cx - 24 + s * .4} ${cy - 14} ${cx + s} ${cy - 62 * v}C${cx + 26 + s * .4} ${cy - 14} ${cx + 34} ${cy + 30} ${cx} ${cy + 46}Z`, grad(0, cy - 60, 0, cy + 46, '#fff3c4', '#ffc45a', '#f07a22')); X.restore(); X.globalAlpha = 1;
    escreve(c.destaque, cx, 1120, { fonte: F.titulo, max: 120, larg: 880, cor: '#f6ecd8', alfa: sai(lin(t, c.gatilho - .1, c.gatilho + .9)) }); if (c.apoio) escreve(c.apoio, cx, 1190, { fonte: F.sans, peso: '600 ', max: 40, larg: 860, cor: '#cfc3ab', alfa: sai(lin(t, c.gatilho + .5, c.gatilho + 1.4)) });
  },
  // A foto toma a tela e a frase fica.
  retrato(c, t, D, P) {
    const im = fotos[c.id], f = c.foto, ct = { x: 0, y: 0, w: 1, h: 1, ...f.corte }, iw = im.width * ct.w, ih = im.height * ct.h, y0 = 400, alt = 1000, [wx, wy, jw, jh] = janela(iw, ih, W / alt, suave(t / D), { ...f, de: f.para }, 1, 1.16);
    X.globalAlpha = sai(lin(t, 0, .7)); X.imageSmoothingQuality = 'high'; X.drawImage(im, im.width * ct.x + wx, im.height * ct.y + wy, jw, jh, 0, y0, W, alt);
    X.fillStyle = '#08060c'; X.fillRect(0, 0, W, 401); X.fillStyle = grad(0, 400, 0, 640, '#08060c', 'rgba(8,6,12,.45)', 'rgba(8,6,12,0)'); X.fillRect(0, 400, W, 240); X.fillStyle = grad(0, 960, 0, 1400, 'rgba(8,6,12,0)', 'rgba(8,6,12,.82)', '#08060c'); X.fillRect(0, 960, W, 441); X.fillStyle = '#08060c'; X.fillRect(0, 1399, W, H);
    const q = sai(lin(t, c.gatilho - .1, c.gatilho + .6)), [ls, s] = encaixar(c.destaque, `$px ${F.titulo}`, 128, 900, 250, 1.05); ls.forEach((l, i) => escreve(l, 540, 1240 - (ls.length - 1 - i) * s * 1.05 + (1 - q) * 30, { fonte: F.titulo, max: s, larg: 900, cor: P.forte, alfa: q, brilho: 'rgba(0,0,0,.6)' }));
    escreve(f.credito, 540, 1310, { fonte: F.sans, peso: '600 ', max: 25, larg: 860, cor: '#fff', alfa: .75 * sai(lin(t, .5, 1)) });
  },
});

/* ---------- legenda sincronizada, 2 ou 3 linhas por vez ---------- */
function paginar(c) {
  for (const [px, larg] of [[58, 800], [52, 860], [58, 800]]) { c.px = px; X.font = `italic 700 ${px}px ${F.serifa}`; const esp = X.measureText(' ').width, linhas = [[]]; let w = 0;
  c.palavras.forEach(p => { const l = X.measureText(p.w).width; if (w + l > larg && linhas[linhas.length - 1].length) { linhas.push([]); w = 0; } linhas[linhas.length - 1].push({ ...p, l }); w += l + esp; });
  const n = linhas.length === 3 ? 3 : 2; c.pag = []; for (let i = 0; i < linhas.length; i += n) c.pag.push(linhas.slice(i, i + n)); c.esp = esp; if (linhas.length <= 3) break; }
}
function legenda(c, t, P) {
  let i = 0; while (i + 1 < c.pag.length && t >= c.pag[i + 1][0][0].t - .05) i++;
  X.font = `italic 700 ${c.px}px ${F.serifa}`; X.textAlign = 'left'; X.textBaseline = 'alphabetic';
  c.pag[i].forEach((l, j) => { let x = 540 - (l.reduce((s, p) => s + p.l, 0) + c.esp * (l.length - 1)) / 2;
    l.forEach(p => { const k = sai(lin(t, p.t - .06, p.t + .2)); if (k > 0) { X.save(); X.globalAlpha = k; if (k < .95) X.filter = `blur(${(1 - k) * 9}px)`; if (P.escuro) { X.shadowColor = 'rgba(0,0,0,.8)'; X.shadowBlur = 18; } X.fillStyle = P.tinta; X.fillText(p.w, x, (c.pag[i].length > 2 ? 1395 : 1430) + j * 74 + (1 - k) * 14); X.restore(); } x += p.l + c.esp; }); });
}

function cena(c, t) {
  const P = c.tipo === 'memoria' ? { ...PAL[c.paleta], tinta: '#f6ecd8', escuro: true } : PAL[c.paleta]; X.save(); X.drawImage(papel[c.paleta], 0, 0); if (filme.estilo === 'arquivo') { cenario(c, c.t0 + t, P); poeira(c.t0 + t); } CENA[c.tipo](c, t, c.dur, P); legenda(c, t, P);
  const v = X.createRadialGradient(540, 900, 700, 540, 960, 1240); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(20,10,0,${P.escuro ? .5 : .3})`); X.fillStyle = v; X.fillRect(0, 0, W, H); X.restore();
}
let land110; const fotos = {};
window.montar = async (f, topo50, topo110) => {
  filme = f; land = topojson.feature(topo50, topo50.objects.land); land110 = topojson.feature(topo110, topo110.objects.land);
  await Promise.all(['20px "Abril Fatface"', 'italic 700 20px "Playfair Display"', '20px "IM Fell English SC"', '600 20px Inter', '800 20px Inter', '900 20px Inter', '700 20px Inter', '700 20px Caveat', '700 20px "JetBrains Mono"'].map(q => document.fonts.load(q, 'Aáçã1')));
  for (const [i, c] of f.cenas.entries()) { c.id = i; papel[c.paleta] ??= fazPapel(c.paleta); paginar(c); if (c.svg) { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(c.svg); await im.decode(); svgs[i] = im; }
    if (c.foto) { const im = new Image(); im.src = c.foto.src; await im.decode(); fotos[i] = await createImageBitmap(im); } }
};
// Perfil na lateral direita: fora da legenda, das fotos e dos botões do Instagram, e difícil de cortar em cópias.
function marca(c) {
  const claro = !PAL[c.paleta].escuro && c.tipo !== 'memoria'; X.save(); X.translate(1050, 800); X.rotate(-Math.PI / 2); X.font = `700 31px ${F.sans}`; X.textAlign = 'center'; X.textBaseline = 'middle'; X.letterSpacing = '1px';
  X.globalAlpha = claro ? .62 : .78; X.shadowColor = claro ? 'rgba(255,250,232,.6)' : 'rgba(0,0,0,.7)'; X.shadowBlur = 8; X.fillStyle = claro ? '#33210f' : '#ffffff'; if (!claro) { X.strokeStyle = 'rgba(0,0,0,.75)'; X.lineWidth = 6; X.lineJoin = 'round'; X.strokeText(filme.marca, 0, 0); X.shadowColor = 'transparent'; } X.fillText(filme.marca, 0, 0); X.restore();
}
const FUSAO = .4, tmp = new OffscreenCanvas(W, H), tx = tmp.getContext('2d');
window.quadro = T => {
  const cs = filme.cenas; let i = cs.findIndex(c => T < c.t0 + c.dur); if (i < 0) i = cs.length - 1; const c = cs[i], t = T - c.t0;
  X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1;
  if (i && t < FUSAO) { const a = cs[i - 1]; cena(a, a.dur - .001 + t * 0); tx.drawImage(cv, 0, 0); cena(c, t); const p = suave(t / FUSAO); X.save(); X.globalAlpha = 1 - p; const z = filme.estilo === 'arquivo' ? 1 : 1 + .12 * p; X.translate(540, 960); X.scale(z, z); X.drawImage(tmp, -540, -960); X.restore(); }
  else cena(c, t);
  if (filme.estilo === 'arquivo') topo(T);
  if (filme.marca) marca(c);
  return cv.toDataURL('image/jpeg', .93);
};
