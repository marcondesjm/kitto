/* Kitto Creative · vitrine 3D de sites (home e Trabalhos)
   three.js r171 com WebGPU (WebGL 2 de reserva). Os sites de window.NX_SITES orbitam num carrossel:
   cada um é um monitor feito de blocos, com o celular ao lado, passando o próprio site.
   Arraste para girar. Ao clicar num site ele vem para a frente e a rolagem passa a navegar por ele:
     01 traço      a tela vira só as linhas do layout (bordas do quadro, calculadas na GPU)
     02 render     uma varredura pinta o site com as cores reais
     03 navegação  a roda do mouse (ou o dedo) rola o site dentro do monitor e do celular
     04 matéria    no fim, os blocos sobem em onda pelo brilho de cada pixel
   Sai pelo botão Voltar, Esc, clique fora ou rolando além do começo ou do fim.
   <section class="sites-sec"> recebe o palco; o conteúdo vem de assets/sites.js. */
import * as THREE from 'three/webgpu';
import { Fn, If, texture, uniform, uv, vec2, vec3, vec4, float, instanceIndex, varying, positionLocal, normalLocal,
  mix, clamp, abs, max, floor, sin, dot, length, step, time } from 'three/tsl';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const SITES = window.NX_SITES || [];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
const pad = n => String(n).padStart(2, '0');
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const seg = (q, a, b) => smooth((q - a) / (b - a));
const lin = (q, a, b) => clamp01((q - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;

/* navegação dentro do site em foco (v de 0 a 1, conduzido pela roda do mouse ou pelo dedo) */
const NAV_D = [0, .82], NAV_M = [.02, .84], MAT = [.84, .97];
const STEPS = [
  ['Traço', 'Tudo começa no desenho: grid, hierarquia e ritmo.'],
  ['Render', 'Cor, tipografia e movimento entram em cena.'],
  ['Navegação', 'Role para descer pelo site, cena por cena.'],
  ['Matéria', 'Código sob medida, com 3D e animação na rolagem.']
];

function canGL(){
  if ('gpu' in navigator) return true;
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
}

/* interface: lista de sites, passos (só no foco), cartão, dicas e botão de voltar */
function buildUI(sec, list){
  const ui = sec.querySelector('.sites-ui');
  const nav = document.createElement('div'); nav.className = 'sites-list';
  nav.innerHTML = `<span class="label sites-tip"><span class="hd">Clique em um site para navegar por ele</span><span class="hm">Toque em um site para navegar</span></span>` +
    list.map((s, i) => `<button type="button" data-i="${i}" aria-label="Navegar pelo site ${esc(s.name)}"><span class="label">${pad(i + 1)}</span><b>${esc(s.name)}</b></button>`).join('');
  const steps = document.createElement('ol'); steps.className = 'sites-steps';
  steps.innerHTML = STEPS.map((s, i) => `<li><span class="label">${pad(i + 1)}</span><b>${s[0]}</b><p>${s[1]}</p><i></i></li>`).join('');
  const card = document.createElement('div'); card.className = 'sites-card';
  const hint = document.createElement('p'); hint.className = 'sites-hint label'; hint.textContent = 'Arraste para girar';
  const fhint = document.createElement('p'); fhint.className = 'sites-fhint label'; fhint.textContent = 'Role para navegar pelo site';
  const close = document.createElement('button'); close.type = 'button'; close.className = 'sites-close';
  close.setAttribute('aria-label', 'Voltar ao carrossel de sites'); close.innerHTML = '<span aria-hidden="true">←</span> Voltar';
  const flat = document.createElement('div'); flat.className = 'sites-flat';
  /* o modo sem 3D só monta os vídeos se for usado (escondido, o autoplay baixaria os arquivos à toa) */
  flat.dataset.html = list.map(s => `<figure><div class="mon"><video src="${esc(s.desktop.lite || s.desktop.src)}" poster="${esc(s.desktop.poster)}" muted loop playsinline autoplay preload="metadata" aria-label="Navegação pelo site ${esc(s.name)}"></video></div>` +
    `<figcaption><b>${esc(s.name)}</b><span class="label">${esc(s.kind)}</span></figcaption></figure>`).join('');
  ui.append(nav, steps, card, hint, fhint, close, flat);
  let shown = -1;
  const fill = i => {
    if (i === shown) return; shown = i;
    const s = list[i];
    card.innerHTML = `<div class="top"><span class="label sites-count">Site ${pad(i + 1)} / ${pad(list.length)}</span><span class="label">${esc(s.year)}</span></div>` +
      `<h3>${esc(s.name)}</h3><span class="label">${esc(s.kind)}</span><p>${esc(s.summary)}</p>` +
      `<div class="row"><span class="label scrub">${esc(s.domain)}</span>` +
      (s.live ? `<a class="sites-go arrow" href="${esc(s.url)}" target="_blank" rel="noopener">Visitar site ↗</a>` : `<span class="sites-go" aria-disabled="true">No ar em breve</span>`) + '</div>';
    [...nav.querySelectorAll('button')].forEach(b => b.classList.toggle('on', +b.dataset.i === i));
  };
  fill(0);
  return {nav, steps: [...steps.children], card, hint, fhint, close, flat, fill, scrub: () => card.querySelector('.scrub')};
}

function goFlat(sec, UI){
  sec.classList.add('flat');
  UI.flat.innerHTML = UI.flat.dataset.html || '';
  if (reduce) UI.flat.querySelectorAll('video').forEach(v => { v.removeAttribute('autoplay'); v.pause(); v.controls = true; });
  if (window.NX) window.NX.pauseGL = false;
  if (window.ScrollTrigger) requestAnimationFrame(() => window.ScrollTrigger.refresh());
}

/* vídeo do site. No carrossel toca em loop; no foco acompanha a navegação: para a frente toca mais rápido
   ou mais devagar até alcançar o ponto pedido (sem engasgar o decodificador); para trás ou para longe, salta. */
function siteVideo(src, w, h){
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.loop = false;
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  v.width = w; v.height = h; /* o three lê o tamanho da textura destes atributos */
  v.src = src;
  const st = {v, ready:false, last:-1, dirty:false};
  v.addEventListener('loadeddata', () => { st.ready = true; st.dirty = true; });
  v.addEventListener('seeked', () => { st.dirty = true; });
  st.update = T => {
    if (!st.ready || !v.duration) return;
    v.loop = false;
    T = Math.min(Math.max(T, 0), v.duration - .08);
    const d = T - v.currentTime;
    if (d > .03 && d < 1.2 && !v.seeking){
      const r = Math.min(3, Math.max(.6, d * 2.4));
      if (Math.abs(v.playbackRate - r) > .1) v.playbackRate = r;
      if (v.paused) v.play().catch(() => {});
    } else {
      if (!v.paused) v.pause();
      if (Math.abs(d) > .03 && !v.seeking) v.currentTime = T;
    }
  };
  st.loop = () => {
    if (!st.ready) return;
    v.loop = true;
    if (Math.abs(v.playbackRate - 1) > .01) v.playbackRate = 1;
    if (v.paused) v.play().catch(() => {});
  };
  st.stop = () => { if (!v.paused) v.pause(); };
  /* quadro novo para a GPU: ao saltar, currentTime muda na hora mas o quadro só chega no 'seeked' */
  st.fresh = () => {
    if (!st.ready || v.readyState < 2 || v.seeking) return false;
    const t = v.currentTime; if (t === st.last && !st.dirty) return false;
    st.last = t; st.dirty = false; return true;
  };
  return st;
}

async function start(sec, list, UI){
  const canvas = sec.querySelector('.sites-gl');
  const stage = sec.querySelector('.sites-stick');
  const small = innerWidth < 768;
  const N = list.length;
  const renderer = new THREE.WebGPURenderer({canvas, antialias:true, alpha:true});
  await renderer.init();
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 120);

  const uInk = uniform(new THREE.Color(0xF2F2EF)), uBase = uniform(new THREE.Color(0x0B0B0C));
  const LUMA = vec3(.299, .587, .114);

  /* cada tela tem uma textura fixa, do tamanho do vídeo: o pôster é desenhado num canvas e, quando o vídeo
     tem quadro, a textura passa a ler o próprio vídeo. A textura nunca é trocada (bind groups sempre válidos). */
  const mkScreen = (w, h) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#0B0B0C'; x.fillRect(0, 0, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return {c, x, t, w, h, texel: uniform(new THREE.Vector2(1 / w, 1 / h))};
  };
  const showImage = (s, el) => { s.x.drawImage(el, 0, 0, s.w, s.h); s.t.image = s.c; s.t.needsUpdate = true; };
  const showVideo = (s, v) => {
    if (v.videoWidth === s.w && v.videoHeight === s.h){ s.t.image = v; s.t.needsUpdate = true; }
    else showImage(s, v);
  };

  /* cor da tela: traço (bordas por Sobel, só enquanto a varredura não terminou) → varredura → site */
  const screenColor = tex => Fn(([pu, texel, scanU, gridW]) => {
    const c = texture(tex, pu);
    const edge = float(0).toVar();
    If(scanU.lessThan(1.02), () => {
      const L = o => dot(texture(tex, pu.add(o)).level(0).rgb, LUMA);
      const tx = texel.x.mul(1.3), ty = texel.y.mul(1.3);
      const tl = L(vec2(tx.negate(), ty)), tc = L(vec2(0, ty)), tr = L(vec2(tx, ty));
      const ml = L(vec2(tx.negate(), 0)), mr = L(vec2(tx, 0));
      const bl = L(vec2(tx.negate(), ty.negate())), bc = L(vec2(0, ty.negate())), br = L(vec2(tx, ty.negate()));
      const gx = tr.add(mr.mul(2)).add(br).sub(tl.add(ml.mul(2)).add(bl));
      const gy = tl.add(tc.mul(2)).add(tr).sub(bl.add(bc.mul(2)).add(br));
      edge.assign(clamp(length(vec2(gx, gy)).mul(2.4).sub(.05), 0, 1));
    });
    const lum = dot(c.rgb, LUMA);
    const blue = mix(uBase, uInk, clamp(edge.add(lum.mul(.07)), 0, 1)).add(uInk.mul(gridW).mul(.1));
    const pageY = float(1).sub(pu.y);
    const rev = clamp(scanU.sub(pageY).div(.035), 0, 1);
    const glow = float(1).sub(clamp(abs(pageY.sub(scanU)).div(.006), 0, 1)).mul(step(.001, scanU)).mul(step(scanU, 1));
    return mix(blue, c.rgb, rev).add(uInk.mul(glow).mul(.85));
  });

  /* geometrias compartilhadas */
  const SW = 3.2, SH = 2.0, BAR = .17, COLS = small ? 32 : 48, ROWS = Math.round(COLS * 10 / 16), cw = SW / COLS, ch = SH / ROWS;
  const PW = .92, PH = PW * 866 / 400, PR = .1;
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const bodyGeo = new RoundedBoxGeometry(SW + .16, SH + BAR + .2, .1, 5, .05);
  const barGeo = new THREE.PlaneGeometry(SW, BAR);
  const pBodyGeo = new RoundedBoxGeometry(PW + .09, PH + .09, .08, 6, .045);
  const pScreenGeo = new THREE.PlaneGeometry(PW, PH);
  const hitGeo = new THREE.PlaneGeometry(SW + .4, SH + BAR + .5);
  const hitMat = new THREE.MeshBasicNodeMaterial({visible:false});
  const bodyMat = new THREE.MeshPhysicalNodeMaterial({color:0x1B1B1D, roughness:.32, metalness:.7, clearcoat:.6, clearcoatRoughness:.2});

  /* um site = monitor de blocos + celular, com texturas e uniforms próprios */
  const makeRig = (site, i) => {
    const scrD = small ? mkScreen(800, 500) : mkScreen(1280, 800), scrM = mkScreen(400, 866);
    const uScan = uniform(1.06), uScanM = uniform(1.06), uMat = uniform(0);
    const idx = float(instanceIndex);
    const row = floor(idx.div(COLS)), col = idx.sub(row.mul(COLS));
    const cellUV = vec2(col.add(.5).div(COLS), float(1).sub(row.add(.5).div(ROWS)));
    const lumV = dot(texture(scrD.t, cellUV).level(0).rgb, LUMA);
    /* onda: cada bloco começa a subir um pouco depois do vizinho à esquerda e acima */
    const dly = col.div(COLS).mul(.45).add(row.div(ROWS).mul(.25));
    const tl = clamp(uMat.mul(1.7).sub(dly), 0, 1);
    const k = tl.mul(tl).mul(float(3).sub(tl.mul(2)));
    const wave = sin(col.mul(.31).add(row.mul(.23)).add(time.mul(1.6))).mul(.035);
    const sz = mix(float(.03), lumV.mul(.32).add(.06), k);
    const zOff = k.mul(lumV.mul(.58).add(.06).add(wave));
    const g = mix(float(1.006), float(.8), k);
    const center = vec3(col.add(.5).mul(cw).sub(SW / 2), float(SH / 2).sub(row.add(.5).mul(ch)), 0);
    const tileMat = new THREE.MeshBasicNodeMaterial(); tileMat.toneMapped = false;
    tileMat.positionNode = center.add(positionLocal.mul(vec3(g.mul(cw), g.mul(ch), sz))).add(vec3(0, 0, zOff.add(sz.mul(.5))));
    const vCell = varying(vec2(col, row), 'vCell');
    const fu = uv();
    const pu = vec2(vCell.x.add(fu.x).div(COLS), float(1).sub(vCell.y.add(float(1).sub(fu.y)).div(ROWS)));
    const front = step(.5, normalLocal.z);
    const gridLines = max(step(.955, fu.x), step(.955, fu.y)).mul(front);
    const dcol = screenColor(scrD.t)(pu, scrD.texel, uScan, gridLines);
    tileMat.colorNode = vec4(mix(dcol.mul(.42), dcol, front), 1);
    const tiles = new THREE.InstancedMesh(boxGeo, tileMat, COLS * ROWS); tiles.frustumCulled = false;

    const body = new THREE.Mesh(bodyGeo, bodyMat); body.position.set(0, BAR / 2 + .02, -.065);
    const barCv = document.createElement('canvas'); barCv.width = 1280; barCv.height = 68;
    const barTex = new THREE.CanvasTexture(barCv); barTex.colorSpace = THREE.SRGBColorSpace; barTex.anisotropy = 4;
    const drawBar = () => {
      const x = barCv.getContext('2d'); x.clearRect(0, 0, 1280, 68);
      x.fillStyle = '#202023'; x.fillRect(0, 0, 1280, 68);
      ['#5A5A5E', '#4A4A4E', '#3C3C40'].forEach((c, j) => { x.beginPath(); x.arc(34 + j * 30, 34, 8.5, 0, Math.PI * 2); x.fillStyle = c; x.fill(); });
      x.fillStyle = '#2E2E32'; x.beginPath(); x.roundRect(400, 14, 480, 40, 20); x.fill();
      x.fillStyle = '#C9C9C5'; x.font = '600 21px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(site.domain, 640, 35);
      barTex.needsUpdate = true;
    };
    drawBar();
    const bar = new THREE.Mesh(barGeo, new THREE.MeshBasicNodeMaterial({map:barTex, toneMapped:false}));
    bar.position.set(0, SH / 2 + BAR / 2 + .012, .002);
    const hit = new THREE.Mesh(hitGeo, hitMat); hit.position.set(0, BAR / 2, .06); hit.userData.rig = i;
    const desk = new THREE.Group(); desk.add(body, bar, tiles, hit);

    const pMat = new THREE.MeshBasicNodeMaterial(); pMat.toneMapped = false;
    const puv = uv();
    pMat.colorNode = vec4(screenColor(scrM.t)(puv, scrM.texel, uScanM, float(0)), 1);
    const pq = abs(puv.sub(.5).mul(vec2(PW, PH))).sub(vec2(PW / 2 - PR, PH / 2 - PR));
    pMat.opacityNode = step(length(max(pq, vec2(0, 0))).sub(PR), 0);
    pMat.alphaTest = .5;
    const pScreen = new THREE.Mesh(pScreenGeo, pMat); pScreen.position.z = .001;
    const pBody = new THREE.Mesh(pBodyGeo, bodyMat); pBody.position.z = -.045;
    const phone = new THREE.Group(); phone.add(pBody, pScreen);
    desk.add(phone);

    const group = new THREE.Group(); group.add(desk); scene.add(group);
    const rig = {site, i, group, desk, phone, scrD, scrM, uScan, uScanM, uMat, drawBar, hit, d:null, m:null, hover:0};
    [['scrD', site.desktop.poster], ['scrM', site.mobile.poster]].forEach(([k, src]) => {
      const img = new Image(); img.decoding = 'async';
      img.onload = () => { const st = k === 'scrD' ? rig.d : rig.m; if (!st || !st.ready) showImage(rig[k], img); };
      img.src = src;
    });
    return rig;
  };
  const rigs = list.map(makeRig);
  const hits = rigs.map(r => r.hit);
  if (document.fonts) document.fonts.ready.then(() => rigs.forEach(r => r.drawBar()));
  const ensureD = r => { if (!r.d) r.d = siteVideo(small && r.site.desktop.lite ? r.site.desktop.lite : r.site.desktop.src, r.scrD.w, r.scrD.h); return r.d; };
  const ensureM = r => { if (!r.m) r.m = siteVideo(r.site.mobile.src, r.scrM.w, r.scrM.h); return r.m; };

  /* tema */
  const applyTheme = () => {
    const t = window.NX_THEME ? window.NX_THEME() : 'dark';
    uInk.value.setHex(t === 'dark' ? 0xF2F2EF : 0x0E0E0F);
    uBase.value.setHex(t === 'dark' ? 0x0B0B0C : 0xF5F5F3);
  };
  applyTheme(); addEventListener('nx-theme', applyTheme);

  /* órbita */
  const R = Math.max(2.9, N * .95 + 1), RZ = R * .62;
  const ZF = RZ + .9; /* profundidade do site em foco, à frente da órbita */

  /* enquadramento: carrossel (D0) e foco (DF); no retrato, a projeção vai para a faixa livre entre o título e o cartão */
  let W = 1, H = 1, portrait = false, D0 = 12, DF = 8;
  const headEl = sec.querySelector('.sites-head');
  const fit = () => {
    W = stage.clientWidth; H = stage.clientHeight; portrait = W / H < .9;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    if (portrait){
      const s0 = stage.getBoundingClientRect().top;
      const top = headEl.getBoundingClientRect().bottom - s0 + 12;
      const bottom = UI.card.getBoundingClientRect().top - s0 - 84;
      const band = Math.max(H * .24, bottom - top), mid = top + band / 2;
      DF = Math.max((SW + .45) / (.94 * 2 * tanV * camera.aspect), (SH + BAR + .35) / (2 * tanV) * (H / band));
      /* no retrato a órbita encolhe e o site da frente ocupa quase a largura; os outros entram e saem pelas bordas */
      D0 = Math.max((SW + .9) / (.96 * 2 * tanV * camera.aspect), (SH + BAR + .9) / (2 * tanV) * (H / band)) + RZ * .7 * .55;
      camera.setViewOffset(W, H, 0, H / 2 - mid, W, H);
    } else {
      camera.clearViewOffset();
      DF = Math.max((SW + .5) / (.5 * 2 * tanV * camera.aspect), (SH + BAR + .6) / (.62 * 2 * tanV));
      D0 = (Math.max((2 * R + SW) / (.82 * 2 * tanV * camera.aspect), (SH + BAR + 1.3) / (.6 * 2 * tanV)) + RZ * .5) * 1.18;
    }
    camera.updateProjectionMatrix();
  };
  fit(); addEventListener('resize', fit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);
  setTimeout(fit, 600); if (document.fonts) document.fonts.ready.then(fit);

  /* estado */
  let t0F = 0, ring = 0, ringVel = 0, ringGoal = null, focus = -1, fRig = null, fT = 0, introT = 0, vq = 0, vqT = 0, over = 0, front = 0, hovered = -1;
  let px = 0, py = 0, tpx = 0, tpy = 0, pIn = false, mx = 0, my = 0;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pick = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(hits, false)[0];
    return h ? h.object.userData.rig : -1;
  };

  /* trava a rolagem da página enquanto um site está em foco (a rolagem passa a navegar o site) */
  const L = () => window.NX_LENIS;
  const lock = () => {
    const top = sec.getBoundingClientRect().top + scrollY;
    const done = () => { if (focus >= 0 && window.NX) window.NX.pauseGL = true; };
    if (L()){ L().stop(); L().scrollTo(top, {duration:.7, force:true, onComplete:done}); }
    else { scrollTo({top, behavior:'smooth'}); document.documentElement.classList.add('sites-lock'); setTimeout(done, 700); }
  };
  const unlock = () => { if (L()) L().start(); document.documentElement.classList.remove('sites-lock'); };

  const enter = i => {
    if (focus === i) return;
    focus = i; fRig = rigs[i]; introT = 0; vq = vqT = 0; over = 0; t0F = performance.now();
    fRig.uScan.value = 0; fRig.uScanM.value = 0;
    ensureD(fRig); ensureM(fRig);
    sec.classList.add('is-focus'); UI.fill(i);
    lock();
    /* o anel gira (devagar, com os outros sites recuados) até este site ficar na frente para a volta */
    const base = -i * Math.PI * 2 / N;
    ringGoal = base + Math.round((ring - base) / (Math.PI * 2)) * Math.PI * 2;
    requestAnimationFrame(fit);
    UI.close.focus({preventScroll:true});
  };
  const leave = dir => {
    if (focus < 0) return;
    const r = fRig; focus = -1;
    if (r.m) r.m.stop();
    sec.classList.remove('is-focus');
    unlock();
    if (window.NX) window.NX.pauseGL = false;
    requestAnimationFrame(fit);
    if (dir && L()) L().scrollTo(scrollY + dir * innerHeight * .9, {duration:1.1});
    ringGoal = null; ringVel = 0;
  };
  UI.close.addEventListener('click', () => leave(0));
  UI.nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) enter(+b.dataset.i); });

  /* arrastar gira; clique sem arrasto escolhe o site */
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = {x:e.clientX, y:e.clientY, t:performance.now(), lx:e.clientX, moved:0}; });
  addEventListener('pointermove', e => {
    tpx = e.clientX / innerWidth * 2 - 1; tpy = e.clientY / innerHeight * 2 - 1;
    const r = canvas.getBoundingClientRect();
    pIn = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; mx = e.clientX; my = e.clientY;
    if (!down || focus >= 0) return;
    const dx = e.clientX - down.lx; down.lx = e.clientX; down.moved += Math.abs(dx);
    if (down.moved > 6){ ring += dx * .006; ringVel = dx * .006 * 60; }
  }, {passive:true});
  const up = e => {
    if (!down) return;
    const d = down; down = null;
    if (d.moved > 8 || performance.now() - d.t > 600) return;
    const i = pick(e.clientX, e.clientY);
    if (focus < 0){ if (i >= 0) enter(i); }
    else if (i !== focus) leave(0);
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', () => { down = null; });

  /* no foco, roda / dedo / teclado navegam o site; passando do começo ou do fim, volta ao carrossel */
  const nudge = dv => {
    if ((vqT >= 1 && dv > 0) || (vqT <= 0 && dv < 0)){
      over += Math.abs(dv);
      if (over > .12) leave(dv > 0 ? 1 : -1);
      return;
    }
    over = 0; vqT = clamp01(vqT + dv);
  };
  addEventListener('wheel', e => {
    if (focus < 0) return;
    e.preventDefault();
    const px1 = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    if (performance.now() - t0F > 500) nudge(px1 / 2400);
  }, {passive:false});
  let ty0 = null;
  addEventListener('touchstart', e => { if (focus >= 0) ty0 = e.touches[0].clientY; }, {passive:true});
  addEventListener('touchmove', e => {
    if (focus < 0 || ty0 === null) return;
    e.preventDefault();
    const y = e.touches[0].clientY, dy = ty0 - y; ty0 = y;
    if (performance.now() - t0F > 500) nudge(dy / (innerHeight * 2.4));
  }, {passive:false});
  addEventListener('touchend', () => { ty0 = null; }, {passive:true});
  addEventListener('keydown', e => {
    if (focus < 0) return;
    const k = e.key;
    if (k === 'Escape'){ e.preventDefault(); leave(0); }
    else if (k === 'ArrowDown' || k === 'PageDown' || k === ' '){ e.preventDefault(); nudge(.05); }
    else if (k === 'ArrowUp' || k === 'PageUp'){ e.preventDefault(); nudge(-.05); }
    else if (k === 'End'){ e.preventDefault(); vqT = 1; }
    else if (k === 'Home'){ e.preventDefault(); vqT = 0; }
  });

  if (/[?&]debug/.test(location.search)) window.__sites = {renderer, scene, camera, rigs, enter, leave, state: () => ({focus, fT, introT, vq, vqT, front})};

  /* interface: só escreve no DOM quando o valor muda */
  let uiStep = -2, uiP = -1, uiHint = null, uiPct = -1;
  const ui = () => {
    const si = focus < 0 ? -1 : introT < .9 ? 0 : introT < 1.6 ? 1 : vq < MAT[0] ? 2 : 3;
    if (si !== uiStep){
      UI.steps.forEach((li, i) => { li.classList.toggle('on', i === si); li.style.setProperty('--p', i < si ? '1' : '0'); });
      uiStep = si; uiP = -1;
    }
    if (si >= 0){
      const p = Math.round((si === 0 ? lin(introT, 0, .9) : si === 1 ? lin(introT, .9, 1.6) : si === 2 ? lin(vq, 0, MAT[0]) : lin(vq, MAT[0], 1)) * 50) / 50;
      if (p !== uiP){ UI.steps[si].style.setProperty('--p', String(p)); uiP = p; }
    }
    const h = focus >= 0 && introT > 1.4 && vq < .03;
    if (h !== uiHint){ UI.fhint.classList.toggle('show', h); uiHint = h; }
    const pct = focus < 0 ? -1 : Math.round(lin(vq, NAV_D[0], NAV_D[1]) * 100);
    if (pct !== uiPct){
      const sc = UI.scrub(), s = list[focus < 0 ? front : focus];
      if (sc) sc.textContent = s.domain + (pct >= 0 ? ' · ' + pct + '%' : '');
      uiPct = pct;
    }
  };

  const tmp = new THREE.Vector3(), look = new THREE.Vector3(), c0 = new THREE.Vector3(), c1 = new THREE.Vector3(), l0 = new THREE.Vector3(), l1 = new THREE.Vector3();
  let last = performance.now(), running = false;
  const clock = new THREE.Clock();
  function frame(){
    const now = performance.now(), rdt = Math.min(.25, (now - last) / 1000), dt = Math.min(.05, rdt); last = now;
    const t = clock.getElapsedTime();
    px += (tpx - px) * .05; py += (tpy - py) * .05;

    /* transição carrossel ↔ foco (pelo relógio real, como a abertura) */
    fT = clamp01(fT + (focus >= 0 ? rdt / .9 : -rdt / .8));
    const f = smooth(fT);
    if (focus < 0 && fT === 0) fRig = null;
    /* abertura pelo relógio real: mesma duração em qualquer máquina, mesmo com poucos quadros por segundo */
    if (focus >= 0){ introT = (now - t0F) / 1000; vq += (vqT - vq) * Math.min(1, rdt * 7); }

    /* órbita: gira sozinha, acelera com o arrasto e desacelera com inércia; parada no foco */
    if (ringGoal !== null) ring += (ringGoal - ring) * Math.min(1, dt * 2.5);
    else if (!down && focus < 0){ ringVel *= Math.pow(.05, dt); ring += (ringVel + (reduce ? 0 : .2)) * dt * (1 - f); }

    /* hover (só no carrossel, com o ponteiro sobre o palco) */
    const hv = focus < 0 && pIn && !down ? pick(mx, my) : -1;
    if (hv !== hovered){ hovered = hv; canvas.style.cursor = hv >= 0 ? 'pointer' : ''; }

    let best = -2;
    rigs.forEach((r, i) => {
      const th = ring + i * Math.PI * 2 / N, c = Math.cos(th), s = Math.sin(th);
      if (c > best){ best = c; front = i; }
      r.hover += ((hovered === i ? 1 : 0) - r.hover) * Math.min(1, dt * 8);
      const isF = r === fRig;
      /* celular na frente do canto do monitor (esquerdo no desktop, direito no retrato) */
      if (portrait){ r.phone.position.set(SW / 2 - .2, -SH / 2 + .35, .7); r.phone.scale.setScalar(.5); r.phone.rotation.set(-.04, -.3, .02); }
      else { r.phone.position.set(-SW / 2 + .1 - .5 * r.uMat.value, -.5 + Math.sin(t * .9 + i) * .03, .7); r.phone.scale.setScalar(.86); r.phone.rotation.set(-.04, .32, -.03); }
      const kr = portrait ? .7 : 1;
      const rx = R * kr * s, ry = Math.sin(t * .7 + i * 2.1) * .06, rz = RZ * kr * c;
      const yaw = s * .9, sc = 1 + .05 * r.hover;
      if (isF){
        const fx = portrait ? 0 : .55, fy = portrait ? .05 : .1;
        const mat = r.uMat.value;
        r.group.position.set(lerp(rx, fx, f), lerp(ry, fy, f), lerp(rz, ZF, f));
        r.group.rotation.set(lerp(0, -.05 - .18 * mat + py * .05, f), lerp(yaw, -.14 + .52 * mat + px * .08, f), 0);
        r.group.scale.setScalar(lerp(sc, 1, f));
      } else {
        const back = fRig ? f : 0;
        r.group.position.set(rx * (1 + .25 * back), ry + .35 * back, rz - 3.2 * back);
        r.group.rotation.set(0, yaw, 0);
        r.group.scale.setScalar(sc * (1 - .25 * back));
      }
    });

    /* atos do site em foco */
    if (fRig){
      const r = fRig;
      if (focus >= 0){
        r.uScan.value = clamp01((introT - .2) / 1.1) * 1.06;
        r.uScanM.value = clamp01((introT - .5) / 1) * 1.06;
        r.uMat.value = seg(vq, MAT[0], MAT[1]);
      } else {
        r.uScan.value = 1.06; r.uScanM.value = 1.06;
        r.uMat.value += (0 - r.uMat.value) * Math.min(1, dt * 5);
      }
    }

    /* vídeos: o site em foco segue a navegação; no carrossel só o da frente toca */
    rigs.forEach((r, i) => {
      if (focus >= 0){
        if (r === fRig){
          if (introT > .2){ ensureD(r).update(lin(vq, NAV_D[0], NAV_D[1]) * r.site.desktop.duration); ensureM(r).update(lin(vq, NAV_M[0], NAV_M[1]) * r.site.mobile.duration); }
        } else if (r.d) r.d.stop();
      } else if (i === front && !reduce) ensureD(r).loop();
      else if (r.d) r.d.stop();
      if (r.d && r.d.fresh()) showVideo(r.scrD, r.d.v);
      if (r.m && r.m.fresh()) showVideo(r.scrM, r.m.v);
    });
    if (focus < 0) UI.fill(front);

    /* câmera */
    /* órbita vista de cima, inclinada: o site de trás aparece acima do da frente em vez de ficar escondido */
    c0.set(0, portrait ? 1.6 : 2.6, D0); l0.set(portrait ? 0 : .3, portrait ? .2 : .05, 0);
    const fx = portrait ? 0 : .55, fy = portrait ? .05 : .1, mat = fRig ? fRig.uMat.value : 0;
    c1.set(0, portrait ? 0 : .15, ZF + DF * (1 + .05 * mat)); l1.set(fx * .35, portrait ? 0 : fy * .6, ZF);
    camera.position.lerpVectors(c0, c1, f);
    look.lerpVectors(l0, l1, f);
    if (f < 1){ camera.position.x += px * .3 * (1 - f); camera.position.y += -py * .15 * (1 - f); }
    camera.lookAt(look);

    ui();
    renderer.render(scene, camera);
  }
  const io = new IntersectionObserver(es => {
    const vis = es[0].isIntersecting;
    if (vis && !running){ running = true; last = performance.now(); renderer.setAnimationLoop(frame); }
    else if (!vis && running){
      running = false; renderer.setAnimationLoop(null);
      if (focus >= 0) leave(0);
      rigs.forEach(r => { if (r.d) r.d.stop(); if (r.m) r.m.stop(); });
    }
  }, {rootMargin:'10% 0px'});
  io.observe(sec);
  frame();
}

function mount(sec){
  const list = sec.dataset.sites === 'featured' ? SITES.slice(0, 1) : SITES;
  if (!list.length){ sec.remove(); return; }
  const UI = buildUI(sec, list);
  if (reduce || !canGL() || /[?&]flat\b/.test(location.search)){ goFlat(sec, UI); return; }
  const near = new IntersectionObserver(es => {
    if (!es[0].isIntersecting) return;
    near.disconnect();
    start(sec, list, UI).catch(err => { console.warn('[kitto] vitrine 3D indisponível:', err); goFlat(sec, UI); });
  }, {rootMargin:'150% 0px'});
  near.observe(sec);
}

document.querySelectorAll('.sites-sec').forEach(mount);
