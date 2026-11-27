/* Kitto Creative · equipe em 3D (three.js r171, WebGPU com recuo automático para WebGL 2)
   Cada pessoa de team.js vira um card físico: frente com a foto, verso com o currículo.
   Arranjos: fila, órbita (em volta do "n" da marca), espiral e pilha. Clique traz o card para a frente;
   clique de novo vira o card. Tudo é calculado para qualquer número de pessoas. */
import * as THREE from 'three/webgpu';
import { texture, uniform, uv, vec3, mix, dot } from 'three/tsl';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

const root = document.documentElement;
const T = window.NX_TEAM || [];
const N = T.length;
const stage = document.getElementById('stage');
const canvas = document.getElementById('teamGL');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BR = (window.NX_BRAND || {}).paths || {};

/* medidas do card em unidades da cena */
const W = 1.6, H = 2.1, TH = .05, BT = .012, RAD = .1;
const FW = 768, FH = Math.round(FW * H / W);
const MODES = ['fila', 'orbita', 'espiral', 'pilha'];
const pad = n => String(n).padStart(2, '0');

function fail(err){
  console.warn('[equipe 3D] usando a grade:', err);
  root.classList.remove('team-3d'); root.classList.add('team-flat');
  window.NX_OBSERVE && window.NX_OBSERVE(document.getElementById('lista'));
}

/* ---------- texturas desenhadas a partir dos dados ---------- */
const loadImg = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
function coverDraw(x, img, w, h, px, py){
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  x.drawImage(img, (w - dw) * px, (h - dh) * py, dw, dh);
}
function wrap(x, text, maxW){
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = []; let line = '';
  for (const w of words){ const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line){ lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}
function rr(x, X, Y, w, h, r){ x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
const spacing = (x, v) => { try { x.letterSpacing = v; } catch (e) {} };
const nPath = BR.n ? new Path2D(BR.n) : null;
function mark(x, X, Y, s, color){ if (!nPath) return; x.save(); x.translate(X, Y); x.scale(s, s); x.fillStyle = color; x.fill(nPath); x.restore(); }

function frontCanvas(m, i, img){
  const c = document.createElement('canvas'); c.width = FW; c.height = FH;
  const x = c.getContext('2d');
  x.fillStyle = '#18181A'; x.fillRect(0, 0, FW, FH);
  if (img) coverDraw(x, img, FW, FH, .5, .18);
  else {
    x.strokeStyle = 'rgba(242,242,239,.08)'; x.lineWidth = 2;
    for (let p = 0; p < FW; p += 48){ x.beginPath(); x.moveTo(p, 0); x.lineTo(p, FH); x.stroke(); }
    for (let p = 0; p < FH; p += 48){ x.beginPath(); x.moveTo(0, p); x.lineTo(FW, p); x.stroke(); }
    x.fillStyle = 'rgba(242,242,239,.5)'; x.font = '400 520px "Instrument Serif", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(m.name.charAt(0), FW / 2, FH * .42); x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  }
  const g = x.createLinearGradient(0, FH * .42, 0, FH);
  g.addColorStop(0, 'rgba(8,8,9,0)'); g.addColorStop(.55, 'rgba(8,8,9,.55)'); g.addColorStop(1, 'rgba(8,8,9,.92)');
  x.fillStyle = g; x.fillRect(0, FH * .42, FW, FH * .58);
  /* número e selo */
  x.font = '600 24px Archivo, sans-serif'; spacing(x, '2px');
  const idx = pad(i + 1) + ' / ' + pad(N), iw = x.measureText(idx).width + 28;
  x.fillStyle = '#F2F2EF'; rr(x, 40, 40, iw, 44, 8); x.fill();
  x.fillStyle = '#0B0B0C'; x.fillText(idx, 54, 70);
  if (m.status === 'em-breve'){ const t = 'EM BREVE', tw = x.measureText(t).width + 28; x.strokeStyle = '#F2F2EF'; x.lineWidth = 2; rr(x, FW - 40 - tw, 40, tw, 44, 8); x.stroke(); x.fillStyle = '#F2F2EF'; x.fillText(t, FW - 26 - tw, 70); }
  /* nome e função */
  spacing(x, '-1px'); x.font = '800 70px Archivo, sans-serif'; x.fillStyle = '#F2F2EF';
  const lines = wrap(x, m.name.toUpperCase(), FW - 96).slice(0, 3);
  spacing(x, '0px'); x.font = '400 30px Archivo, sans-serif';
  const roleLines = wrap(x, m.role, FW - 96).slice(0, 2);
  let y = FH - 64 - roleLines.length * 38 - 18 - (lines.length - 1) * 68;
  spacing(x, '-1px'); x.font = '800 70px Archivo, sans-serif'; x.fillStyle = '#F2F2EF';
  lines.forEach(l => { x.fillText(l, 48, y); y += 68; });
  y += -68 + 18 + 38;
  spacing(x, '0px'); x.font = '400 30px Archivo, sans-serif'; x.fillStyle = 'rgba(242,242,239,.74)';
  roleLines.forEach(l => { x.fillText(l, 48, y); y += 38; });
  x.fillStyle = 'rgba(242,242,239,.14)'; x.fillRect(48, FH - 40, FW - 96, 2);
  return c;
}

function backCanvas(m, i){
  const c = document.createElement('canvas'); c.width = FW; c.height = FH;
  const x = c.getContext('2d'), P = 56, MAXY = FH - 120;
  x.fillStyle = '#0E0E10'; x.fillRect(0, 0, FW, FH);
  x.strokeStyle = 'rgba(242,242,239,.12)'; x.lineWidth = 2; rr(x, 24, 24, FW - 48, FH - 48, 18); x.stroke();
  x.font = '600 20px Archivo, sans-serif'; spacing(x, '4px'); x.fillStyle = 'rgba(242,242,239,.55)';
  x.fillText('CURRÍCULO', P, 82);
  const idx = pad(i + 1) + ' / ' + pad(N); x.fillText(idx, FW - P - x.measureText(idx).width, 82);
  spacing(x, '0px');
  let y = 160;
  x.fillStyle = '#F2F2EF'; x.font = '400 66px "Instrument Serif", serif';
  wrap(x, m.name, FW - P * 2).slice(0, 2).forEach(l => { x.fillText(l, P, y); y += 62; });
  x.font = '500 27px Archivo, sans-serif'; x.fillStyle = 'rgba(242,242,239,.78)';
  wrap(x, m.role, FW - P * 2).slice(0, 2).forEach(l => { x.fillText(l, P, y); y += 34; });
  y += 18; x.fillStyle = 'rgba(242,242,239,.16)'; x.fillRect(P, y, FW - P * 2, 2); y += 46;

  const label = t => { x.font = '600 17px Archivo, sans-serif'; spacing(x, '3px'); x.fillStyle = 'rgba(242,242,239,.5)'; x.fillText(t.toUpperCase(), P, y); spacing(x, '0px'); y += 30; };
  if (m.status === 'em-breve'){
    x.font = '400 30px Archivo, sans-serif'; x.fillStyle = 'rgba(242,242,239,.8)';
    wrap(x, 'Perfil em preparação. Trajetória, formação e trabalhos entram aqui em breve.', FW - P * 2).forEach(l => { x.fillText(l, P, y); y += 40; });
  } else {
    /* dados rápidos em duas colunas */
    const meta = (m.meta || []).slice(0, 4), colW = (FW - P * 2 - 32) / 2;
    for (let k = 0; k < meta.length; k += 2){
      let hMax = 0;
      [meta[k], meta[k + 1]].forEach((it, j) => {
        if (!it) return;
        const X = P + j * (colW + 32);
        x.font = '600 16px Archivo, sans-serif'; spacing(x, '3px'); x.fillStyle = 'rgba(242,242,239,.5)'; x.fillText(it[0].toUpperCase(), X, y); spacing(x, '0px');
        x.font = '400 24px Archivo, sans-serif'; x.fillStyle = '#F2F2EF';
        const ls = wrap(x, it[1], colW).slice(0, 2); ls.forEach((l, q) => x.fillText(l, X, y + 34 + q * 30));
        hMax = Math.max(hMax, 34 + ls.length * 30);
      });
      y += hMax + 22;
    }
    /* trajetória ou formação, as 3 primeiras linhas */
    const rows = (m.trajectory || []).length ? ['Trajetória', m.trajectory] : (m.education || []).length ? ['Formação', m.education] : null;
    if (rows && y < MAXY - 120){
      y += 8; label(rows[0]);
      for (const r of rows[1].slice(0, 3)){
        if (y > MAXY - 60) break;
        x.font = '600 22px Archivo, sans-serif'; x.fillStyle = '#F2F2EF'; x.fillText(r[0], P, y);
        x.font = '400 22px Archivo, sans-serif'; x.fillStyle = 'rgba(242,242,239,.78)';
        const ls = wrap(x, r[1] + ' · ' + r[2], FW - P * 2 - 170).slice(0, 2);
        ls.forEach((l, q) => x.fillText(l, P + 170, y + q * 28));
        y += Math.max(1, ls.length) * 28 + 16;
      }
    }
    /* habilidades ou ferramentas em etiquetas */
    const chips = (m.tools || []).flatMap(t => t[1]).slice(0, 9);
    if (chips.length && y < MAXY - 70){
      y += 10; label(m.toolsLabel || 'Ferramentas');
      x.font = '500 20px Archivo, sans-serif';
      let cx = P, cy = y - 22;
      for (const t of chips){
        const w = x.measureText(t).width + 30;
        if (cx + w > FW - P){ cx = P; cy += 46; }
        if (cy > MAXY - 20) break;
        x.strokeStyle = 'rgba(242,242,239,.32)'; x.lineWidth = 2; rr(x, cx, cy, w, 36, 18); x.stroke();
        x.fillStyle = 'rgba(242,242,239,.9)'; x.fillText(t, cx + 15, cy + 25);
        cx += w + 10;
      }
    }
  }
  mark(x, P, FH - P - 40, .155, '#F2F2EF');
  x.font = '500 18px Archivo, sans-serif'; x.fillStyle = 'rgba(242,242,239,.5)';
  const url = 'equipe#' + m.slug; x.fillText(url, FW - P - x.measureText(url).width, FH - P - 10);
  return c;
}

/* ---------- geometria ---------- */
function rrShape(w, h, r){
  const s = new THREE.Shape(), X = -w / 2, Y = -h / 2;
  s.moveTo(X + r, Y); s.lineTo(X + w - r, Y); s.quadraticCurveTo(X + w, Y, X + w, Y + r);
  s.lineTo(X + w, Y + h - r); s.quadraticCurveTo(X + w, Y + h, X + w - r, Y + h);
  s.lineTo(X + r, Y + h); s.quadraticCurveTo(X, Y + h, X, Y + h - r);
  s.lineTo(X, Y + r); s.quadraticCurveTo(X, Y, X + r, Y);
  return s;
}
function faceGeometry(w, h, r){
  const g = new THREE.ShapeGeometry(rrShape(w, h, r), 12), p = g.attributes.position, u = g.attributes.uv;
  for (let k = 0; k < p.count; k++) u.setXY(k, (p.getX(k) + w / 2) / w, (p.getY(k) + h / 2) / h);
  u.needsUpdate = true; return g;
}

async function start(){
  if (!N || !root.classList.contains('team-3d')) return;
  const renderer = new THREE.WebGPURenderer({canvas, antialias:true, alpha:true});
  await renderer.init();
  root.dataset.gl = renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 768 ? 1.5 : 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3a3a, .55));
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(3, 6, 7); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, .8); rim.position.set(-5, 2, -6); scene.add(rim);

  const camera = new THREE.PerspectiveCamera(30, 1, .1, 200);
  let camDist = 12, aspect = 1;
  function resize(){
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); aspect = w / h; camera.aspect = aspect; camera.updateProjectionMatrix();
  }
  resize(); new ResizeObserver(resize).observe(stage);

  /* fontes e fotos antes de desenhar as texturas */
  try { await Promise.all(['800 70px Archivo', '600 24px Archivo', '400 30px Archivo', '400 66px "Instrument Serif"'].map(f => document.fonts.load(f))); } catch (e) {}
  const imgs = await Promise.all(T.map(m => loadImg(m.photo)));

  /* materiais compartilhados */
  const bodyGeo = new THREE.ExtrudeGeometry(rrShape(W, H, RAD), {depth:TH, bevelEnabled:true, bevelThickness:BT, bevelSize:BT, bevelSegments:3, curveSegments:12});
  bodyGeo.translate(0, 0, -TH / 2);
  const fGeo = faceGeometry(W - .02, H - .02, RAD - .01), bGeo = fGeo.clone().rotateY(Math.PI);
  const bodyMat = new THREE.MeshPhysicalNodeMaterial({color:0x101012, roughness:.32, metalness:.25, clearcoat:1, clearcoatRoughness:.12});
  const ZF = TH / 2 + BT + .002;

  const blobC = document.createElement('canvas'); blobC.width = blobC.height = 128;
  const bx = blobC.getContext('2d'), bg = bx.createRadialGradient(64, 64, 0, 64, 64, 64);
  bg.addColorStop(0, 'rgba(0,0,0,.55)'); bg.addColorStop(.5, 'rgba(0,0,0,.2)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
  bx.fillStyle = bg; bx.fillRect(0, 0, 128, 128);
  const blobTex = new THREE.CanvasTexture(blobC);
  const FLOOR = -H / 2 - .5;

  const mkTex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

  const cards = T.map((m, i) => {
    const uColor = uniform(0), uGlare = uniform(0), uDim = uniform(0), uPt = uniform(new THREE.Vector2(.5, .5));
    const ft = texture(mkTex(frontCanvas(m, i, imgs[i])));
    const lum = dot(ft.rgb, vec3(.2126, .7152, .0722));
    const glare = uv().sub(uPt).length().mul(1.7).oneMinus().max(0).pow(3).mul(uGlare).mul(.3);
    const fMat = new THREE.MeshBasicNodeMaterial();
    fMat.colorNode = mix(vec3(lum).mul(1.04), ft.rgb, uColor).add(glare).mul(uDim.mul(-.6).add(1));
    fMat.toneMapped = false;
    const bMat = new THREE.MeshBasicNodeMaterial();
    bMat.colorNode = texture(mkTex(backCanvas(m, i))).rgb.mul(uDim.mul(-.6).add(1));
    bMat.toneMapped = false;

    const g = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    const front = new THREE.Mesh(fGeo, fMat); front.position.z = ZF;
    const back = new THREE.Mesh(bGeo, bMat); back.position.z = -ZF;
    [body, front, back].forEach(o => { o.userData.card = i; });
    front.userData.face = 'front';
    g.add(body, front, back);
    g.position.set((i - (N - 1) / 2) * .6, -6, 0); g.scale.setScalar(.55);
    scene.add(g);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, W * 1.5), new THREE.MeshBasicNodeMaterial({map:blobTex, transparent:true, depthWrite:false, opacity:0}));
    blob.rotation.x = -Math.PI / 2; blob.position.y = FLOOR; scene.add(blob);
    return {m, i, g, front, body, back, blob, u:{uColor, uGlare, uDim, uPt}, born: performance.now() + 250 + i * 140, via: null, tilt: new THREE.Vector2()};
  });
  const pickables = cards.flatMap(c => [c.body, c.front, c.back]);

  /* o "n" da marca no centro da órbita e da espiral */
  let nMesh = null;
  const nMat = new THREE.MeshPhysicalNodeMaterial({roughness:.28, metalness:0, clearcoat:.7, clearcoatRoughness:.15});
  const setTheme = () => { const light = root.getAttribute('data-theme') === 'light'; nMat.color.set(light ? 0x141414 : 0xEDEDEA); ringMat.color.set(light ? 0x0E0E0F : 0xF2F2EF); };
  if (BR.n){
    const shapes = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg"><path d="' + BR.n + '"/></svg>').paths.flatMap(p => SVGLoader.createShapes(p));
    const S = 1.15 / 455, ng = new THREE.ExtrudeGeometry(shapes, {depth:110, bevelEnabled:true, bevelThickness:16, bevelSize:11, bevelSegments:6, curveSegments:24});
    ng.scale(S, S, S); ng.rotateX(Math.PI); ng.center();
    nMesh = new THREE.Mesh(ng, nMat); nMesh.scale.setScalar(.001); scene.add(nMesh);
  }
  const ringMat = new THREE.MeshBasicNodeMaterial({transparent:true, opacity:0, depthWrite:false});
  const ring = new THREE.Mesh(new THREE.RingGeometry(.995, 1.005, 160), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = FLOOR + .002; scene.add(ring);
  setTheme(); addEventListener('nx-theme', setTheme);

  /* ---------- estado ---------- */
  let mode = N <= 3 ? 'fila' : 'orbita';
  let focus = -1, flipped = false, hover = -1, top = 0;
  let yaw = 0, yawV = 0, down = null;
  const ringR = () => Math.max(2.3, N * W * 1.32 / (Math.PI * 2));
  const portrait = () => aspect < .9;

  function lay(i){
    switch (mode){
      case 'orbita': { const R = ringR(), a = i / N * Math.PI * 2; return {x:Math.sin(a) * R, y:0, z:Math.cos(a) * R, ry:a, rz:0}; }
      case 'espiral': { const R = 2.3, a = i * 1.05; return {x:Math.sin(a) * R, y:(i - (N - 1) / 2) * .8, z:Math.cos(a) * R, ry:a, rz:0}; }
      case 'pilha': { const k = (i - top + N) % N; return {x:k * .17, y:-k * .06, z:-k * .45, ry:-.1 * k, rz:(k % 2 ? 1 : -1) * .035 * k}; }
      default:
        if (portrait()) return {x:(i - (N - 1) / 2) * .38, y:-i * .04, z:-i * 1.55 + (N - 1) * .78, ry:-.16, rz:0};
        return {x:(i - (N - 1) / 2) * W * 1.22, y:0, z:0, ry:0, rz:0};
    }
  }
  function fitDist(){
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    let hw, hh, extra = 0;
    if (mode === 'orbita'){ const R = ringR(); hw = R + W / 2 + .2; hh = H / 2 + .9; extra = R * .55; }
    else if (mode === 'espiral'){ hw = 2.3 + W / 2 + .1; hh = (N - 1) / 2 * .8 + H / 2 + .5; extra = 1.2; }
    else if (mode === 'pilha'){ hw = W / 2 + (N - 1) * .17 + .4; hh = H / 2 + .6; }
    else if (portrait()){ hw = W / 2 + (N - 1) * .19 + .35; hh = H / 2 + .5; extra = (N - 1) * .7; }
    else { hw = (N - 1) / 2 * W * 1.22 + W / 2 + .35; hh = H / 2 + .55; }
    const d = Math.max(hw / (tanV * aspect), hh / tanV) + extra;
    return Math.min(Math.max(d * (portrait() ? 1.22 : 1.3), 6.5), 48);
  }

  /* ---------- interface ---------- */
  const $ = id => document.getElementById(id);
  $('stCount').textContent = pad(N);
  const modeBtns = Array.from(stage.querySelectorAll('[data-mode]'));
  const roster = $('stRoster');
  roster.innerHTML = T.map((m, i) => '<button type="button" data-i="' + i + '" aria-pressed="false"><span class="av">' + (m.photo ? '<img src="' + m.photo + '" alt="">' : m.name.charAt(0)) + '</span><span class="n">' + pad(i + 1) + '</span><span>' + m.short + '</span></button>').join('');
  const rosterBtns = Array.from(roster.querySelectorAll('button'));
  const flipBtn = $('stFlip');

  function setMode(md){
    if (!MODES.includes(md)) return;
    mode = md; if (focus >= 0) setFocus(-1);
    modeBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    if (mode === 'fila' || mode === 'pilha') yawV = 0;
  }
  function setFlip(v){ flipped = v; flipBtn.setAttribute('aria-pressed', String(v)); flipBtn.textContent = v ? 'Ver foto' : 'Ver currículo'; }
  function setFocus(i, fromPage){
    focus = i; setFlip(false);
    stage.classList.toggle('focused', i >= 0);
    rosterBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    if (i >= 0){
      const m = T[i];
      $('stIdx').textContent = pad(i + 1) + ' / ' + pad(N);
      $('stName').textContent = m.name; $('stRole').textContent = m.role;
      if (mode === 'pilha') top = i;
      if (!fromPage && window.NX_TEAM_UI) window.NX_TEAM_UI.select(m.slug);
    }
  }
  const step = d => setFocus(((focus < 0 ? (d > 0 ? -1 : 0) : focus) + d + N) % N);
  function cycle(d){
    if (N < 2) return;
    const leaving = cards[d > 0 ? top : (top - 1 + N) % N];
    top = (top + d + N) % N;
    leaving.via = {x:(d > 0 ? 1 : -1) * W * 1.35, y:.25, z:.9, until: performance.now() + 320};
  }

  modeBtns.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  rosterBtns.forEach((b, i) => b.addEventListener('click', () => setFocus(focus === i ? -1 : i)));
  flipBtn.addEventListener('click', () => setFlip(!flipped));
  $('stClose').addEventListener('click', () => setFocus(-1));
  addEventListener('nx-member', e => {
    const d = e.detail || {}; if (d.source === '3d' || d.source === 'init') return;
    const i = T.findIndex(m => m.slug === d.slug); if (i >= 0 && i !== focus) setFocus(i, true);
  });
  let inView = true;
  addEventListener('keydown', e => {
    if (!inView || /input|textarea|select/i.test((e.target.tagName || ''))) return;
    if (e.key === 'ArrowRight'){ e.preventDefault(); focus < 0 && mode === 'pilha' ? cycle(1) : step(1); }
    else if (e.key === 'ArrowLeft'){ e.preventDefault(); focus < 0 && mode === 'pilha' ? cycle(-1) : step(-1); }
    else if (e.key === 'Escape' && focus >= 0) setFocus(-1);
    else if ((e.key === 'Enter' || e.key === 'f') && focus >= 0 && e.target === document.body) setFlip(!flipped);
  });

  /* ---------- ponteiro: passar, arrastar, clicar ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ptr = new THREE.Vector2();
  function pick(e){
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    return hit ? {i: hit.object.userData.card, uv: hit.object.userData.face === 'front' ? hit.uv : null} : null;
  }
  canvas.addEventListener('pointerdown', e => {
    down = {x: e.clientX, y: e.clientY, yaw, moved: 0, t: performance.now(), lastX: e.clientX, lastT: performance.now()};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    ptr.set((e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5);
    if (down){
      const dx = e.clientX - down.x; down.moved = Math.max(down.moved, Math.abs(dx), Math.abs(e.clientY - down.y));
      if (down.moved > 6) canvas.classList.add('drag');
      if (focus < 0 && mode !== 'pilha'){
        const k = mode === 'fila' ? .0025 : .0065;
        yaw = down.yaw + dx * k;
        const now = performance.now(); yawV = (e.clientX - down.lastX) * k / Math.max(.008, (now - down.lastT) / 1000); down.lastX = e.clientX; down.lastT = now;
      }
      return;
    }
    const h = pick(e);
    hover = h ? h.i : -1;
    if (h && h.uv) cards[h.i].u.uPt.value.copy(h.uv);
    if (h) cards[h.i].tilt.set(h.uv ? h.uv.x - .5 : 0, h.uv ? h.uv.y - .5 : 0);
    canvas.classList.toggle('hov', hover >= 0);
  });
  const end = e => {
    if (!down) return;
    const dx = e.clientX - down.x, moved = down.moved; down = null;
    canvas.classList.remove('drag');
    if (e.type === 'pointercancel') return;
    if (moved < 7){
      const h = pick(e);
      if (h){ h.i === focus ? setFlip(!flipped) : setFocus(h.i); }
      else if (focus >= 0) setFocus(-1);
      return;
    }
    if (Math.abs(dx) > 50){
      if (focus >= 0) step(dx < 0 ? 1 : -1);
      else if (mode === 'pilha') cycle(dx < 0 ? 1 : -1);
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { if (!down){ hover = -1; canvas.classList.remove('hov'); } });

  /* ---------- quadro a quadro ---------- */
  const clock = new THREE.Clock();
  const tp = new THREE.Vector3(), tq = new THREE.Quaternion(), eul = new THREE.Euler(), qFlip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const qTilt = new THREE.Quaternion(), camPos = new THREE.Vector3(), look = new THREE.Vector3(), dir = new THREE.Vector3(), camUp = new THREE.Vector3();
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  function loop(){
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime, now = performance.now();
    /* giro do arranjo */
    if (!down){
      const auto = (mode === 'orbita' || mode === 'espiral') && focus < 0 && hover < 0 && !reduce ? .16 : 0;
      yawV = damp(yawV, auto, 2.2, dt); yaw += yawV * dt;
      if (mode === 'fila' || mode === 'pilha'){ yaw = damp(yaw, 0, 4, dt); yawV = damp(yawV, 0, 6, dt); }
    }
    /* câmera */
    camDist = damp(camDist, fitDist(), 3, dt);
    const pt = portrait(), lookY = pt ? -.2 : .05;
    camPos.set(0, camDist * .11 + .4, camDist); look.set(0, lookY, 0);
    camera.position.copy(camPos); camera.lookAt(look);
    dir.subVectors(look, camPos).normalize();
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    /* no celular o card em foco fica menor e mais alto, livre do painel de informações embaixo */
    const fd = Math.max((H / (pt ? .5 : .6)) / (2 * tanV), (W / (pt ? .7 : .74)) / (2 * tanV * aspect));
    const cy = Math.cos(yaw), sy = Math.sin(yaw);

    for (const c of cards){
      const born = now >= c.born;
      let s = 1;
      if (c.i === focus){
        tp.copy(camPos).addScaledVector(dir, fd);
        if (pt) tp.addScaledVector(camUp, fd * tanV * 2 * .1);
        tq.copy(camera.quaternion);
        eul.set(-ptr.y * .16, ptr.x * .24, 0); qTilt.setFromEuler(eul); tq.multiply(qTilt);
        if (flipped) tq.multiply(qFlip);
      } else {
        const L = lay(c.i);
        const fl = reduce ? 0 : Math.sin(t * .9 + c.i * 1.7) * .05;
        tp.set(L.x * cy + L.z * sy, L.y + fl, -L.x * sy + L.z * cy);
        if (c.via && now < c.via.until) tp.set(c.via.x, c.via.y, c.via.z); else c.via = null;
        eul.set(0, L.ry + yaw, L.rz); tq.setFromEuler(eul);
        if (c.i === hover && focus < 0){ eul.set(c.tilt.y * .35, c.tilt.x * .45, 0); qTilt.setFromEuler(eul); tq.multiply(qTilt); tp.y += .08; }
        if (focus >= 0){ s = .84; tp.multiplyScalar(1.08); tp.y -= .15; }
      }
      if (!born){ tp.set(c.g.position.x, -6, 0); s = .55; }
      const k = c.via ? 9 : 5.2;
      c.g.position.x = damp(c.g.position.x, tp.x, k, dt);
      c.g.position.y = damp(c.g.position.y, tp.y, k, dt);
      c.g.position.z = damp(c.g.position.z, tp.z, k, dt);
      c.g.quaternion.slerp(tq, 1 - Math.exp(-6 * dt));
      c.g.scale.setScalar(damp(c.g.scale.x, s, 5, dt));
      const lit = c.i === focus || (c.i === hover && focus < 0);
      c.u.uColor.value = damp(c.u.uColor.value, lit ? 1 : 0, 5, dt);
      c.u.uGlare.value = damp(c.u.uGlare.value, c.i === hover ? 1 : 0, 6, dt);
      c.u.uDim.value = damp(c.u.uDim.value, focus >= 0 && c.i !== focus ? 1 : 0, 5, dt);
      if (c.i === focus) c.u.uPt.value.set(.5 + ptr.x * .8, .5 - ptr.y * .8);
      /* sombra de contato no chão */
      c.blob.position.x = c.g.position.x; c.blob.position.z = c.g.position.z;
      const hgt = c.g.position.y - FLOOR;
      c.blob.material.opacity = c.i === focus ? damp(c.blob.material.opacity, 0, 6, dt) : Math.max(0, .55 - Math.max(0, hgt - H / 2) * .18) * (born ? 1 : 0);
      c.blob.scale.setScalar(.8 + Math.max(0, hgt - H / 2) * .15);
    }
    if (nMesh){
      const want = (mode === 'orbita' || mode === 'espiral') && focus < 0 ? 1 : .001;
      nMesh.scale.setScalar(damp(nMesh.scale.x, want, 4, dt));
      nMesh.rotation.y += dt * (reduce ? 0 : .35);
      nMesh.position.y = reduce ? 0 : Math.sin(t * .8) * .06;
    }
    const rW = mode === 'orbita' && focus < 0 ? .22 : mode === 'espiral' && focus < 0 ? .12 : 0;
    ringMat.opacity = damp(ringMat.opacity, rW, 3, dt);
    const rs = mode === 'espiral' ? 2.3 : ringR(); ring.scale.setScalar(damp(ring.scale.x, rs, 3, dt));
    renderer.render(scene, camera);
  }

  /* só desenha quando o palco aparece na tela */
  new IntersectionObserver(es => { inView = es[0].isIntersecting; renderer.setAnimationLoop(inView ? loop : null); }, {threshold:.02}).observe(stage);
  setMode(mode);
  camDist = fitDist() * 1.25;
  stage.classList.add('ready');

  /* chegou com #pessoa no endereço: traz o card para a frente */
  const slug = decodeURIComponent((location.hash || '').slice(1)).split('/')[0];
  const fi = T.findIndex(m => m.slug === slug);
  if (fi >= 0) setTimeout(() => setFocus(fi, true), 900 + N * 140);
}

start().catch(fail);
