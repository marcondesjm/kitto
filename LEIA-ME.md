# Noxus Digital — cópia recuperada do site publicado

Esta pasta contém os arquivos públicos recuperados de `https://noxusdigital.com/` em 26/11/2026: sete páginas HTML, CSS, scripts, SVGs, imagens e vídeos usados pelo site. Abra a pasta no VS Code e guarde uma cópia do ZIP antes de editar.

## Como abrir no Windows

1. Extraia o ZIP inteiro.
2. Abra a pasta `noxus-recuperado` no VS Code.
3. Execute `iniciar-site.bat` (requer Python instalado) e acesse `http://localhost:8787/`.
4. Se não tiver Python, use a extensão Live Server do VS Code com `index.html`.

Mantenha as subpastas `assets/` e `media/` junto das páginas HTML. Animações 3D, fontes e alguns efeitos carregam bibliotecas externas; é preciso acesso à internet para visualizá-los como no site publicado.

## Onde editar

| Alteração | Arquivo |
| --- | --- |
| Logo horizontal do cabeçalho | `assets/brand/brand.js`: propriedade `logo` de `window.NX_BRAND` |
| Ícone da aba do navegador | `assets/brand/favicon.svg` |
| Monograma SVG | `assets/brand/noxus-n.svg` |
| Objetos 3D da marca | `assets/brand/brand.js`, `assets/sites3d.js`, `assets/team3d.js` |
| Nome, títulos, textos e links | `*.html` e os textos compartilhados em `assets/noxus.js` |
| Cores, fontes, tamanhos e responsividade | `assets/noxus.css` e estilos locais no `<head>` de cada HTML |
| Menu, cabeçalho, rodapé e efeitos compartilhados | `assets/noxus.js` |
| Projetos e imagens dos cases | `assets/cases.js`, `case.html` e `media/` |
| Equipe | `assets/team.js`, `equipe.html` e `sobre.html` |
| Vitrine de sites | `assets/sites.js`, `assets/sites3d.js` e `media/sites/` |
| Formulário | `contato.html` |

O cabeçalho é montado pelo JavaScript: `assets/noxus.js` lê `window.NX_BRAND.logo` de `assets/brand/brand.js`. Trocar apenas `noxus-n.svg` não troca o cabeçalho. O monograma 3D também usa caminhos vetoriais da marca original e exige adaptação específica ao substituir a identidade.

## Limites da recuperação

Esta é a versão entregue ao navegador, não o projeto original de desenvolvimento. Os arquivos privados de origem, histórico de versões, arquivos de Figma e eventual infraestrutura não são publicados pelo site e não podem ser recuperados por esta cópia.

O formulário de `contato.html` impede o envio e mostra a mensagem de que é um protótipo. Para receber contatos de verdade, será necessário implementar uma rota de envio ou um serviço de formulários. Confira os links de redes sociais que usam `#` antes de publicar.

Consulte `recuperacao-manifesto.json` para a lista de arquivos obtidos e seus endereços de origem.
