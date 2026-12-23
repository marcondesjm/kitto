/* Kitto Creative · sites feitos pela agência
   Cada site vira um monitor 3D na vitrine (home e Trabalhos). O primeiro da lista é o destaque da home.
   Os vídeos saem de noxus-lab/tools/capture-site.mjs: rode de novo quando o site mudar e atualize w/h/duration
   com o .json gerado ao lado de cada vídeo.
   live: false mostra "No ar em breve" no lugar do link. */
window.NX_SITES = [
  {
    slug: 'agencia',
    name: 'Agência criativa',
    domain: 'Projeto de cliente',
    url: '',
    live: false,
    year: '2026',
    kind: 'Site imersivo · Agência criativa',
    summary: 'Um site que funciona como um filme: seis cenas, bastidores e rolo de película em 3D, e uma rolagem que conduz a história da agência do roteiro à bilheteria.',
    stack: ['three.js', 'WebGPU', 'GSAP', 'Lenis'],
    desktop: { src: 'media/sites/agencia-desktop.mp4', lite: 'media/sites/agencia-desktop-lite.mp4', poster: 'media/sites/agencia-desktop.webp', w: 1280, h: 800, duration: 31.6 },
    mobile: { src: 'media/sites/agencia-mobile.mp4', poster: 'media/sites/agencia-mobile.webp', w: 400, h: 866, duration: 30.43 }
  },
  {
    slug: 'academia',
    name: 'Academia',
    domain: 'Projeto de cliente',
    url: '',
    live: false,
    year: '2026',
    kind: 'Site institucional · Academia',
    summary: 'Academia de bairro com cara de marca grande: anilhas e halteres em 3D, quadro de aulas que mostra o que está acontecendo agora e agendamento direto pelo WhatsApp.',
    stack: ['three.js', 'WebGPU', 'Lenis'],
    desktop: { src: 'media/sites/academia-desktop.mp4', lite: 'media/sites/academia-desktop-lite.mp4', poster: 'media/sites/academia-desktop.webp', w: 1280, h: 800, duration: 37 },
    mobile: { src: 'media/sites/academia-mobile.mp4', poster: 'media/sites/academia-mobile.webp', w: 400, h: 866, duration: 37.8 }
  }
];
