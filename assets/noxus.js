/* Exibe uma arte provisória quando uma imagem de projeto não está disponível. */
(function () {
  function fallback(img) {
    if (!(img instanceof HTMLImageElement) || img.dataset.fallbackApplied || !img.getAttribute('src') || !img.getAttribute('src').includes('media/')) return;
    img.dataset.fallbackApplied = 'true';
    img.src = 'assets/em-desenvolvimento.svg';
    img.alt = 'Imagem em desenvolvimento';
  }
  document.addEventListener('error', function (event) { fallback(event.target); }, true);
  document.querySelectorAll('img').forEach(function (img) {
    if (img.complete && img.naturalWidth === 0) fallback(img);
  });
})();

/* Kitto Creative · camada compartilhada v2
   Monta cabeçalho, menu sobreposto, cortina e rodapé; scroll suave; revelações; cópia; relógio; kanban. */
(function(){
  const root = document.documentElement;
  root.classList.add('js');
  const reduce = window.NX_REDUCED_MOTION === true;
  /* nome da página sem .html: funciona no servidor local (/equipe.html) e na Vercel (/equipe) */
  const pname = s => (s || '').toLowerCase().replace(/\.html$/, '') || 'index';
  const page = pname(location.pathname.split('/').pop());
  const PAGES = [
    ['index.html', 'Home'],
    ['trabalhos.html', 'Projetos'],
    ['index.html#modality', 'Igreja Criativa'],
    [null, 'Palestras'],
    [null, 'O Valor de uma Marca'],
    ['sobre.html', 'Sobre'],
    ['equipe.html', 'Equipe'],
    ['contato.html', 'Contato']
  ];
  const cur = h => pname(h) === page ? ' aria-current="page"' : '';
  const pageLink = (href, label, animated = false) => '<a' +
    (href ? ' href="' + href + '"' + cur(href) : ' aria-disabled="true"') + '>' +
    (animated ? '<span>' + label + '</span>' : label) + '</a>';
  // Substituir pelas URLs dos perfis oficiais quando forem fornecidas.
  const SOCIAL_LINKS = [
    ['Facebook', 'https://www.facebook.com/'],
    ['Pinterest', 'https://www.pinterest.com/'],
    ['Instagram', 'https://www.instagram.com/'],
    ['LinkedIn', 'https://www.linkedin.com/'],
    ['Behance', 'https://www.behance.net/'],
    ['Google', 'https://www.google.com/']
  ];

  /* cabeçalho + menu (logo exportada do Figma em assets/brand/brand.js) */
  const B = window.NX_BRAND || {};
  const logo = B.logo || '<b>KITTO</b>';
  const hdr = document.createElement('div');
  hdr.innerHTML =
    '<header class="hdr">' +
      '<a class="lockup" href="index.html" aria-label="Kitto Creative, início">' + logo + '</a>' +
      '<span class="hdr-mark nmark" aria-hidden="true"></span>' +
      '<div class="hdr-r"><a class="btn" href="contato.html">Iniciar projeto</a>' +
      '<button class="theme-btn" type="button" aria-label="Alternar tema claro e escuro"><i></i></button>' +
      '<button class="menu-btn" type="button" aria-label="Abrir menu" aria-expanded="false" aria-controls="menu"><i></i><i></i></button></div>' +
    '</header>' +
    '<div class="menu" id="menu" role="dialog" aria-modal="true" aria-label="Menu">' +
      '<div class="menu-pics" aria-hidden="true"><div><img src="assets/projetos/capas/zoe.webp" alt="" loading="lazy"></div><div><img src="assets/projetos/capas/bora-brownie.webp" alt="" loading="lazy"></div><div><img src="assets/projetos/capas/alpha-domus.webp" alt="" loading="lazy"></div><div><img src="assets/projetos/capas/ibpaz-tampa-dezembro.webp" alt="" loading="lazy"></div></div>' +
      '<nav class="menu-nav" aria-label="Páginas">' + PAGES.map(([h, t]) => pageLink(h, t, true)).join('') + '</nav>' +
      '<div class="menu-meta label"><a href="contato.html">Entre em contato</a><a href="#">Instagram</a><a href="#">LinkedIn</a></div>' +
    '</div>';
  const old = document.querySelector('.site-h');
  if (old) old.replaceWith(...hdr.childNodes); else document.body.prepend(...hdr.childNodes);

  /* rodapé em painel */
  const ft = document.createElement('div');
  ft.innerHTML =
    '<footer class="foot">' +
      '<div class="foot-panel dark">' +
        '<span class="foot-tab nmark" aria-hidden="true"></span>' +
        '<h2 class="foot-title">Seu sucesso,<br><em>nossa maior</em> conquista.</h2>' +
        '<nav class="foot-col l" aria-label="Rodapé"><span class="label">Páginas</span>' + PAGES.map(([h, t]) => pageLink(h, t)).join('') + '</nav>' +
        '<div class="foot-mid" data-foot-slot><span class="foot-n nmark" aria-hidden="true"></span></div>' +
        '<nav class="foot-col r" aria-label="Redes sociais"><span class="label">Siga</span>' + SOCIAL_LINKS.map(([label, href]) => '<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + label + '</a>').join('') + '</nav>' +
      '<div class="foot-bot"><span class="label">© 2026 Kitto Creative · São Paulo, BR</span><button class="motion-toggle label" type="button">' + (reduce ? 'Ativar animações' : 'Reduzir movimento') + '</button><span class="label">Agora em São Paulo, BR <span data-clock>--:--</span></span></div>' +
      '</div>' +
    '</footer>';
  const oldF = document.querySelector('.site-f');
  if (oldF) oldF.replaceWith(...ft.childNodes); else document.body.append(...ft.childNodes);

  document.querySelector('.motion-toggle').addEventListener('click', () => {
    try { localStorage.setItem('nx-motion', reduce ? 'full' : 'reduced'); } catch (e) {}
    location.reload();
  });

  /* cortina de saída */
  const curtain = document.createElement('div');
  curtain.className = 'curtain'; curtain.setAttribute('aria-hidden', 'true'); curtain.innerHTML = '<i class="nmark"></i>';

  /* tema: escuro por padrão, claro opcional (preferência guardada no navegador) */
  const themeBtn = document.querySelector('.theme-btn');
  const setTheme = t => {
    if (t === 'light') root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme');
    try { localStorage.setItem('nx-theme', t); } catch (e) {}
    window.dispatchEvent(new CustomEvent('nx-theme', {detail: t}));
  };
  themeBtn.addEventListener('click', () => setTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light'));
  window.NX_THEME = () => root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

  /* vídeos tocam só quando aparecem na tela; revelações ao entrar */
  const hasIO = 'IntersectionObserver' in window;
  const vio = hasIO && !reduce ? new IntersectionObserver(es => es.forEach(en => {
    const v = en.target;
    if (en.isIntersecting){ if (v.preload === 'none') v.preload = 'auto'; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    else v.pause();
  }), {threshold:.2}) : null;
  const rio = hasIO ? new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting){ en.target.classList.add('in'); rio.unobserve(en.target); }
  }), {threshold:.15, rootMargin:'0px 0px -6% 0px'}) : null;
  window.NX_OBSERVE = scope => {
    scope = scope || document;
    scope.querySelectorAll('video[data-auto]').forEach(v => vio ? vio.observe(v) : null);
    scope.querySelectorAll('.rv,[data-lines]').forEach(el => rio ? rio.observe(el) : el.classList.add('in'));
  };
  document.body.append(curtain);
  setTimeout(() => root.classList.remove('enter'), 1300);
  try { sessionStorage.removeItem('nx-nav'); } catch (e) {}

  /* scroll suave. No mobile, a barra de endereço que encolhe não deve recalcular os pins a cada gesto. */
  if (window.ScrollTrigger) ScrollTrigger.config({ignoreMobileResize:true});
  let lenis = null;
  if (!reduce && typeof window.Lenis !== 'undefined'){
    lenis = new Lenis({lerp:.1, smoothWheel:true});
    if (window.gsap && window.ScrollTrigger){
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  window.NX_LENIS = lenis;

  /* menu */
  const btn = document.querySelector('.menu-btn'), menu = document.getElementById('menu');
  const setMenu = open => {
    root.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    if (lenis) open ? lenis.stop() : lenis.start();
    if (open) setTimeout(() => { const a = menu.querySelector('a'); a && a.focus({preventScroll:true}); }, 400);
    else btn.focus({preventScroll:true});
  };
  btn.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) setMenu(false); });

  /* navegação: âncoras suaves e cortina entre páginas */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented) return;
    const href = a.getAttribute('href');
    if (href.startsWith('#')){
      if (href.length < 2) { e.preventDefault(); return; }
      let t = null; try { t = document.querySelector(href); } catch (err) {}
      if (!t) return;
      e.preventDefault(); if (root.classList.contains('menu-open')) setMenu(false);
      lenis ? lenis.scrollTo(t, {offset:-90, duration:1.4}) : t.scrollIntoView({behavior: reduce ? 'auto' : 'smooth'});
      return;
    }
    const internal = /^[\w-]+\.html(#.*)?$/.test(href) && a.target !== '_blank';
    if (!internal || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (pname(href.split('#')[0]) === page && href.includes('#')){ e.preventDefault(); location.hash = href.split('#')[1]; return; }
    e.preventDefault();
    try { sessionStorage.setItem('nx-nav', '1'); } catch (err) {}
    if (reduce){ location.href = href; return; }
    root.classList.add('leaving');
    setTimeout(() => { location.href = href; }, 650);
  });
  addEventListener('pageshow', e => { if (e.persisted) root.classList.remove('leaving'); });

  /* cabeçalho inverte sobre seções escuras */
  const probe = () => {
    const hdrEl = document.querySelector('.hdr');
    hdrEl.style.visibility = 'hidden';
    const under = document.elementFromPoint(Math.min(80, innerWidth / 4), 40);
    hdrEl.style.visibility = '';
    root.classList.toggle('hdr-inv', !!(under && under.closest('.dark, .notice')));
  };
  let pq = false;
  const queueProbe = () => { if (pq) return; pq = true; requestAnimationFrame(() => { pq = false; probe(); }); };
  addEventListener('scroll', queueProbe, {passive:true});
  addEventListener('resize', queueProbe);
  setTimeout(probe, 60);

  /* revelações e vídeos do conteúdo inicial */
  window.NX_OBSERVE(document);

  /* copiar */
  document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => {
    const v = b.dataset.copy, label = b.querySelector('[data-copy-label]') || b, oldT = label.textContent;
    const done = m => { label.textContent = m; setTimeout(() => label.textContent = oldT, 1600); };
    try { navigator.clipboard.writeText(v).then(() => done('Copiado'), () => done(v)); } catch (err) { done(v); }
  }));

  /* hora de São Paulo */
  const fmt = new Intl.DateTimeFormat('pt-BR', {hour:'2-digit', minute:'2-digit', timeZone:'America/Bahia'});
  const tick = () => document.querySelectorAll('[data-clock]').forEach(c => c.textContent = fmt.format(new Date()));
  tick(); setInterval(tick, 20000);

  /* kanban: clique avança o card; um card anda sozinho */
  document.querySelectorAll('[data-kanban]').forEach(kb => {
    const cols = Array.from(kb.querySelectorAll('.kb-col'));
    const count = () => cols.forEach(c => { const n = c.querySelector('.kb-h span'); if (n) n.textContent = c.querySelectorAll('.kb-card').length; });
    const advance = card => {
      const i = cols.findIndex(c => c.contains(card)), next = cols[(i + 1) % cols.length];
      const from = card.getBoundingClientRect();
      next.querySelector('.kb-h').after(card);
      const to = card.getBoundingClientRect();
      if (!reduce) card.animate([{transform:`translate(${from.left - to.left}px,${from.top - to.top}px)`}, {transform:'translate(0,0)'}], {duration:750, easing:'cubic-bezier(.65,.05,0,1)'});
      count();
    };
    kb.addEventListener('click', e => { const c = e.target.closest('.kb-card'); if (c) advance(c); });
    const auto = kb.querySelector('.kb-card.moving');
    if (auto && !reduce) setInterval(() => { if (!document.hidden) advance(auto); }, 2800);
  });
})();
