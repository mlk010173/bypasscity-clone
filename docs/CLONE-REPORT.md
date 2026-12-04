# Relatório de clonagem — bypass.city

Data: 2026-12-04 · Alvo: `https://bypass.city/` · Backend observado: `https://api2.bypass.city`

## 1. Reconhecimento

### Stack do alvo

| Evidência | Valor |
| --- | --- |
| Servidor | `server: cloudflare`, `cf-cache-status: DYNAMIC`, `alt-svc: h3` |
| Framework | Next.js (Pages Router) — `__NEXT_DATA__`, `/_next/static/chunks/pages/index-*.js` |
| UI | Mantine 7 (`mantine-AppShell-root`, classes `m_89ab340`) + Tabler Icons |
| Estado/HTTP | React Query (`@tanstack/query`), Axios-like fetch wrapper |
| PWA | `manifest.json` com 30+ ícones gerados, `apple-touch-*` |
| Captcha | AceCaptcha (`https://hc.acecaptcha.com/v1/client.js`), sitekey `ace_site_e7nScRUd5UA7eKoYbpu5ns` |
| Build id | `6ukpnOtNMBGjBvBrkhilK` |

### Peso dos assets baixados

```
index.html            136.902 b   (SSR completo, estilos emotion inline)
css/614d9345...css    200.186 b   (Mantine + módulos)
css/bcf20bfb...css      1.066 b
pages/_app-*.js       445.711 b
chunks/main-*.js      122.916 b
chunks/framework-*.js 139.981 b
chunks/373-*.js        78.399 b
chunks/198-*.js        56.475 b
pages/index-*.js       14.603 b
```

### Valores visuais extraídos do CSS inline (reproduzidos 1:1)

```css
/* glow do input */
box-shadow: 0 0 50px #1971c2, 0 0 100px #1864ab, 0 0 200px #1864ab;
border-radius: 10px; padding: 10px; transition: all .5s ease;

/* palavra destacada no título */
color:#339af0; text-decoration: wavy underline #20c997; thickness 2px;

/* título */
font-weight:800; font-size:2.5rem; letter-spacing:-1px;
font-family: Greycliff CF, -apple-system, ...;

/* botão */
background: linear-gradient(45deg, indigo-filled 0%, cyan-filled 100%);

/* shell */
--app-shell-navbar-width: 18.75rem; --app-shell-header-height: 3.4375rem;
/* logo */ .css-cl9kin{filter:invert(100%)}
/* borda do input */ border-color:#424242
/* card de exemplo */ #213136
/* botão de tema */ color:#ffd43b; background:#2e2e2e
```

### Estrutura de navegação (do SSR)

`Join Discord · GET HELP · Donate (Crypto donations) · Get UserScript · Fill out Survey ·
Review us on Trustpilot · Supported Bypasses · About Us · Privacy Policy · Terms of Service ·
[Ads Enabled switch] · <build id> - <data>`

Header: logo 100×34 + 4 ações (ads, tema, discord, burger). Navbar 300px, colapsa em `md`.

### Contrato do backend do alvo

Descoberto no chunk `pages/_app`:

```js
main:   "https://api2.bypass.city"
mirror: "https://api2.adbypass.org"

GET  /available              -> ["Linkvertise", ...] (47 nomes)
GET  /list                   -> [{name, domains[], comment}] (80 provedores)
POST /bypass                 header: token=<AceCaptcha>  body: {url}
GET  /userscript/info        -> {version:"14.0.2", releaseDate}
GET  /long-lived/:id/status
```

Sondagem: `POST /bypass` sem token → `403 {"message":"Forbidden resource"}`.
`GET /available` e `GET /list` são públicos e foram importados como catálogo.

`GET /bypass?bypass=<url>` no front mostra o título "Bypass in Progress" e abre o widget AceCaptcha
("Hold the ring with a gap"), ou seja, o resultado só existe depois do captcha.

### Catálogo de provedores (dados reais)

80 entradas, classificadas por tipo:

| Tipo | Qtd | Exemplos |
| --- | --- | --- |
| ad-link | 35 | Linkvertise, Work.ink, Lootlinks, Sub2Get, AdFoc.us, Boost.ink, Rekonise, shorte.st |
| paste | 33 | Pastebin, Rentry, Telegraph, Gist, Hastebin, ControlC, PrivateBin, JustPaste.it |
| shortener | 7 | bit.ly, tinyurl, is.gd, v.gd, rebrand.ly, google-url |
| resolver | 5 | RedirectResolver, BaseResolver, ParamsResolver, Location Redirect |

## 2. O que foi clonado

- Layout, espaçamentos, cores, tipografia, glow, gradiente, ícones e ordem da navegação.
- Conteúdo textual das 6 páginas institucionais (home com FAQ de 7 itens, supported, about, donate com
  3 carteiras, privacy, terms, userscript).
- Lista de 80 provedores com domínios.
- Rotas equivalentes + `/bypass?bypass=` (deep link que roda o bypass ao abrir).

## 3. O que foi reescrito (backend)

O servidor do alvo não é público e não foi copiado. O clone implementa um engine próprio:

1. **Detecção de provedor** por host, incluindo subdomínio e `www`.
2. **API pública do provedor** quando existe (Rekonise, LootLabs, Work.ink, Lockr, is.gd/v.gd expand).
3. **Cadeia de redirects** com `redirect: manual`, até 10 hops, `Referer` progressivo.
4. **Análise de página**, em ordem de confiança: meta refresh → `location.href`/`replace` → JSON
   (`__NEXT_DATA__`, `application/json`, chaves `destination|target|url|long_url|...`) → `data-*` →
   parâmetro base64 → âncora com texto de ação.
5. **Paste**: endpoint raw/API por provedor, fallback para o maior bloco `<pre>/<textarea>/<code>`.
6. **Motor headless opcional** (Playwright) para os 24 provedores com gate JS, com resposta
   `NEEDS_BROWSER` explícita quando não instalado.

### Correções de robustez aplicadas durante os testes

- Sinais fortes (meta/JS/JSON) ignoram a lista de "hosts a evitar"; sinais fracos (âncoras) não,
  para não capturar link de navegação.
- `findActionAnchor` aceita link no mesmo host quando o texto pede continuação ("click here", "continue").
- Validação de entrada: rejeita `ftp://`, texto sem domínio, credenciais na URL.
- Link sem redirect (ex.: `example.com`) retorna o próprio destino com `note`, em vez de erro.
- 403/429 do alvo → `BLOCKED`; 404 → `NOT_FOUND`; sem destino → `NO_DESTINATION` com dica.

## 4. Testes

```
✔ normalizeInputUrl accepts hosts and rejects junk
✔ extractors find destinations
✔ engine follows redirect chains
✔ engine reads meta refresh, js redirects, json and anchors
✔ engine caches repeated lookups
✔ engine surfaces 404 as a friendly error
✔ paste builders map providers to raw endpoints
✔ proof of work round trip
✔ ttl cache expires entries
9/9 passando
```

Smoke tests ao vivo contra a internet real:

| Entrada | Resultado | Tempo |
| --- | --- | --- |
| `https://tinyurl.com/yqp7ct` | `https://example.com/` (301, 1 hop) | 111 ms |
| `https://is.gd/AG3Hwv` | `https://example.com/` (301, 1 hop) | 81 ms |
| `example.com` | devolve o próprio destino com nota | 80 ms |
| `not a link` | `UNSAFE_URL` "That does not look like a link" | — |

## 5. Cobertura do motor

| Camada | O que resolve |
| --- | --- |
| API do provedor | Rekonise, LootLabs, Work.ink, Lockr, is.gd/v.gd, 15 pastes com endpoint raw |
| HTTP + análise | shorteners, redirectors, `?url=`, meta refresh, `location.href`, JSON, âncoras de ação |
| Headless (Chrome + playwright-core) | gates JS: clica continuar/desbloquear, lê navegações e JSON, valida o destino com GET real |
| Navegador (Pages) | mesmo fluxo via leitor CORS `r.jina.ai`, sem servidor |

Verificação do headless: gate sintético (botão que injeta o link depois de 400 ms) resolvido em 1 passo;
página real de ad-link percorrida até o fim do gate; candidatos de anúncio/CDN rejeitados pela validação
de conteúdo, então o motor devolve erro em vez de um falso positivo.
