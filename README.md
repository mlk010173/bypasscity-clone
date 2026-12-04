# bypass.city clone

Clone funcional do front-end público de `bypass.city` com backend **reescrito do zero**
(engine de resolução de ad-links), motor headless para gates JS e um motor que roda
inteiro no navegador, então o site também funciona publicado como estático.

**Site publicado:** https://mlk010173.github.io/bypasscity-clone/
**Repositório:** https://github.com/mlk010173/bypasscity-clone

- **Frontend:** React 18 + Vite + Mantine 7 (a mesma stack do original), rotas, tema claro/escuro, PWA.
- **Backend:** Node 22 + Express, engine modular de resolvers, cache, rate limit, prova de trabalho,
  proteção SSRF, API documentada em OpenAPI.
- **Testes:** `node:test` cobrindo extratores, cadeia de redirects, pastes, cache, PoW (9/9 verdes).

## Início rápido

```bash
npm install          # instala web + server
npm run build        # builda o front em web/dist
npm start            # sobe API + front em http://localhost:8787
npm test             # roda os testes do engine
```

Desenvolvimento com hot reload:

```bash
npm run dev          # vite em :5173 (proxy /api -> :8787) + node --watch em :8787
```

Docker:

```bash
docker compose up --build   # http://localhost:8787
```

## O que foi clonado

| Item | Origem | Status |
| --- | --- | --- |
| Layout, cores, glow do input, gradiente do botão, tipografia | CSS SSR/emotion do site | reproduzido com os mesmos valores |
| Header, navbar (300px), cards, FAQ, cookie banner | DOM renderizado | reproduzido |
| Páginas `/`, `/supported`, `/about`, `/donate`, `/privacy-policy`, `/terms-of-service`, `/how-to-install-userscript` | HTML SSR | conteúdo e estrutura clonados |
| Lista de provedores (80 nomes + domínios) | API pública `/list` | importada como catálogo |
| Contrato da API (`/available`, `/list`, `/bypass` POST com token, `/userscript/info`) | bundle JS do site | reimplementado com os mesmos caminhos + extras |
| Backend real (`api2.bypass.city`) | servidor privado | **não copiado** — reescrito (ver abaixo) |

## O que foi melhorado

1. **Traço ao vivo (SSE):** `POST /api/bypass/stream` emite cada etapa (detecção, fetch, redirect, extração).
2. **Modo lote:** até 10 links por vez em `POST /api/batch`, com resultado por item.
3. **Captcha próprio:** prova de trabalho SHA-256 assinada com HMAC, sem `acecaptcha.com` e sem cookies de terceiros.
4. **Leitor de pastes:** 15 provedores com endpoint raw/API (Pastebin, Rentry, Hastebin, Gist, Pastefy,
   Telegraph, ControlC, PrivateBin...) + extração genérica, busca interna, download `.txt`, contagem de linhas.
5. **Resultado rico:** copiar, abrir, QR code, reexecutar sem cache, contagem de hops e tempo.
6. **Histórico local** com reexecução, modo lote, atalhos e preferências persistidas.
7. **Catálogo honesto de provedores:** cada site mostra o nível real (`server`, `direct`, `browser`).
8. **Hardening:** guarda SSRF (bloqueia IP privado/metadata), limite de corpo, timeout, limite de hops,
   rate limit por IP, cache LRU com TTL, CORS configurável, `helmet`-like headers desligados por padrão.
9. **API documentada:** `/openapi.json` + página `/docs` com "try it".
10. **Userscript próprio** em `/userscript/bypass.user.js` (botão flutuante nos sites suportados).
11. **Zero trackers / zero ads por padrão** (o switch de ads continua na navbar, mas não carrega nada).
12. **Acessibilidade:** labels, foco visível, `prefers-reduced-motion`.

## Arquitetura

```
web/                        React + Vite + Mantine
  src/pages/                Home, Supported, About, Donate, Legal, Userscript, ApiDocs, BypassPage
  src/components/           BypassForm, StepTrace, ResultCard, PasteViewer, CookieBanner
  src/lib/                  api.js (fetch + SSE), pow.js, useBypass.js, history.js, providers.json
server/
  src/engine.js             orquestra: detectar provedor -> API -> cadeia de redirects -> paste
  src/registry.js           80 provedores com domínios e nível de suporte
  src/resolvers/pastes.js   extratores de paste (raw/API)
  src/resolvers/apis.js     endpoints públicos por provedor (Rekonise, LootLabs, is.gd...)
  src/resolvers/browser.js  motor headless opcional (Playwright) para gates JS
  src/lib/net.js            fetch com guarda SSRF, timeout, UA rotativo, limite de bytes
  src/lib/extract.js        meta refresh, location.href, JSON, data-attrs, base64, âncoras
  src/lib/pow.js            desafio/verificação de prova de trabalho
  src/routes/               api.js (REST + SSE) e docs.js (OpenAPI)
```

### Níveis de suporte

- `direct` (7): redirect HTTP puro — bit.ly, tinyurl, is.gd, v.gd, rebrand.ly, google-url.
- `server` (48): resolvido no servidor por API pública ou parsing da página — pastes, Rekonise, LootLabs,
  Work.ink, AdFoc.us, Lockr, Sub2*, BoostyLink, BstShrt, Mavenlinks, RazLinks.
- `browser` (24): o destino só aparece depois de gates JS/anti-bot (Linkvertise, shorte.st, exe.io...).
  Requer `npm i playwright` em `server/` e `BROWSER_ENGINE=auto`. Sem isso a API responde `NEEDS_BROWSER`
  com mensagem clara, em vez de fingir sucesso.
- `unsupported` (1): sem ponto de entrada público.

## API

```
GET  /api/health            status + uptime
GET  /api/available         nomes (compatível com o original)
GET  /api/list              nome, domínios, tipo e nível
GET  /api/providers         catálogo completo + capacidades do engine
GET  /api/challenge         desafio de prova de trabalho
POST /api/bypass            { url, nocache? }
POST /api/bypass/stream     SSE com steps + result
POST /api/batch             { urls: [...] } até 10
GET  /api/paste?url=        extrai só o paste
GET  /api/stats             cache e contadores
GET  /openapi.json          especificação
```

Resposta de sucesso:

```json
{
  "ok": true,
  "input": "https://tinyurl.com/yqp7ct",
  "provider": { "id": "tinyurl-com", "name": "tinyurl.com", "kind": "shortener", "tier": "direct" },
  "result": { "type": "link", "url": "https://example.com/", "destination": "https://example.com/" },
  "hops": [{ "from": "https://tinyurl.com/yqp7ct", "to": "https://example.com/", "status": 301 }],
  "durationMs": 111
}
```

`result.type` pode ser `link`, `paste`, `text` ou `json`.

## Deploy

- **Tudo em um container:** `docker compose up --build` (Express serve `web/dist` + API).
- **Separado:** front estático em qualquer CDN (defina `VITE_API_BASE=https://sua-api`) e o server em
  Render/Fly/Railway com `PORT` e `CORS_ORIGINS`.
- **Produção:** troque `POW_SECRET`, ligue `REQUIRE_POW=true` e restrinja `CORS_ORIGINS`.

## Motor de resolução (3 camadas)

1. **API do provedor** — endpoints públicos por site (Rekonise, LootLabs, is.gd, pastebin raw...).
2. **Cadeia HTTP + análise** — redirects, meta refresh, `location.href`, JSON embutido, `?url=`/`?q=`,
   âncoras de ação e links de download, com detecção de loop.
3. **Headless engine** (`server/src/resolvers/browser.js`) — Chrome via `playwright-core` (usa o Chrome
   do sistema, sem download): percorre até 12 passos de gate, clica nos botões de continuar/desbloquear,
   captura navegações e respostas JSON, e **valida o candidato** com um GET real (rejeita imagem, CSS,
   JS, 404 e domínios de anúncio). Assim ele nunca devolve um banner de anúncio como se fosse o destino.

Publicado como estático (GitHub Pages), o mesmo fluxo roda no navegador via
`web/src/lib/clientEngine.js`: leitor CORS público (`r.jina.ai`) para seguir redirects e receber o HTML,
mais os mesmos extratores e o mesmo unwrap de parâmetros. A API local é detectada automaticamente;
quando existe, o site usa o servidor, quando não existe, usa o motor do navegador.

## Deploy estático (GitHub Pages)

```bash
VITE_BASE=/bypasscity-clone/ VITE_ROUTER=hash VITE_STATIC_ONLY=true npm run build
# conteúdo de web/dist vai para a branch gh-pages
```

Build padrão (`npm run build`) continua server-first: Express serve `web/dist` e a API na mesma porta.
