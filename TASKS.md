# GarimpoScan — Plano de Implementação (`TASKS.md`)

> **Instrução obrigatória para todos os Subchats:**
> 1. Lê `SPEC.md`, `.agent/rules/garimposcan-rules.md` e `TASKS.md` antes de editar código.
> 2. Edita **APENAS** os ficheiros da tua Track.
> 3. Mantém 100% da UI e das respostas da IA em **Português (PT)**.
> 4. Usa apenas os contratos existentes em `src/types/scan.ts` e `src/lib/categories.ts`.

---

## Track 1 (UI Câmara, Live HUD, Inspeção Guiada e Galeria) — Concluído

> *Nota: Concluído conforme pedido da Track 1 (UI apenas — sem alterar API routes). As rotas `/api/live-scan` e `/api/deep-inspect` usam fallback mock automático em PT até o backend estar disponível.*

**Ficheiros criados/atualizados:**
- `src/lib/image.ts` — Compressão JPEG no cliente (`640px` para varrimento, `1024px` para inspeção, `160px` miniatura).
- `src/lib/mockScan.ts` — Conversão CVE/EUR/USD, cálculo de lucro/veredicto (`1.5x` / `1.2x`), links Google Shopping/eBay/Google e dados demo em PT.
- `src/components/CameraView.tsx` — Câmara traseira em ecrã cheio (`100dvh`, `facingMode: "environment"`, `playsInline`, `muted`) com fallback PT.
- `src/components/SweepOverlay.tsx` — Caixas delimitadoras normalizadas `[ymin, xmin, ymax, xmax]` + etiqueta amarela `"VER ESTE"` + estimativa CVE.
- `src/components/LiveHud.tsx` — Top HUD dark glassmorphic estilo Astra (`PREÇO` editável em CVE/EUR/USD, `ORIGINAL`, `ESTADO`, `REVENDA`, pill pulsante `COMPRAR / TALVEZ / PASSAR`).
- `src/components/DeepInspectSheet.tsx` — Bottom sheet **Inspeção Detalhada** com seletor de categoria + guia de 2–3 ângulos (`src/lib/categories.ts`), fotos 1–3, análise `/api/deep-inspect` (com fallback demo), breakdown completo em PT, links de 1 toque (**Ver Novo — Google Shopping**, **Ver Usado — eBay Vendidos**, **Pesquisar no Google**) e **"Guardar no Histórico"** (`localStorage`).
- `src/components/GarimpoScanner.tsx` — Shell `100dvh` com barra inferior para 1 mão: toggle **"Varrimento ao Vivo"** (throttling 2.5s, pausa automática com tab oculta ou drawer aberto, chama `/api/live-scan`), botão de captura e botão **"Galeria"** (1–3 fotos).
- `src/app/page.tsx` — Entrada principal ligando `<GarimpoScanner />`.

**Estado:**
- [x] Câmara traseira em ecrã cheio (`100dvh`) com fallback e controlos inferiores para uso com uma mão
- [x] Varrimento ao Vivo a cada 2.5s (frame JPEG 640px, auto-pausa) + caixas normalizadas + badge amarela `"VER ESTE"`
- [x] Top HUD estilo Astra com `PREÇO` (CVE/EUR/USD), `ORIGINAL`, `ESTADO`, `REVENDA` e pill pulsante `COMPRAR / TALVEZ / PASSAR`
- [x] Bottom sheet **Inspeção Detalhada** com guia de ângulos, 1–3 fotos/galeria, breakdown CVE, links de 1 toque e **"Guardar no Histórico"**

---

## Track 1 (Subchat 1 — Backend) — Backend IA (`@google/genai`), Regras CVE e API Routes

**Objetivo:** Construir os utilitários de IA, cálculo de lucro/veredicto em CVE, links de verificação de preço e os dois endpoints Next.js (`/api/sweep` e `/api/inspect`).

**Ficheiros atribuídos:**
- `src/lib/pricing.ts`
- `src/lib/gemini.ts`
- `src/app/api/sweep/route.ts`
- `src/app/api/inspect/route.ts`

**Tarefas:**
- [ ] **`src/lib/pricing.ts`**:
  - Converter `CVE`, `EUR` (`1 EUR = 110.265 CVE`) e `USD` (editável, padrão `103 CVE`) para CVE.
  - Implementar `calculateProfit(usedPriceCve, cost: CostInput): ProfitCalculation` com suporte a `extraCostCve` e `platformFeePercent` (padrão `0%`).
  - Implementar a regra de veredicto: `COMPRAR` (`>= 1.5x`), `TALVEZ` (`1.2x – 1.49x`), `PASSAR` (`< 1.2x`).
  - Implementar `buildMarketLinks(searchQuery: string): MarketLinks` gerando URLs pré-preenchidos para Google Shopping (Novo), eBay Sold (Usado), Vinted e Shein.
  - Utilitário `formatCve(value: number): string` (ex.: `2.500 CVE`).
- [ ] **`src/lib/gemini.ts`**:
  - Inicializar cliente `@google/genai` usando `process.env.GEMINI_API_KEY` (erro claro em PT se ausente).
  - Função `analyzeShelfFrame(imageBase64, mimeType)` usando **`gemini-3.5-flash-lite`** com saída JSON estruturada (`ShelfSweepResponse`), prompts 100% em PT, bounding boxes `[ymin, xmin, ymax, xmax]` (0–1000) e marcação do melhor achado com `"VER ESTE"`.
  - Função `analyzeDeepInspect(images, category, cost)` usando **`gemini-3.8-flash`** com saída JSON estruturada (`DeepInspectResult`), incluindo checklist da categoria (`src/lib/categories.ts`), `originalityScore`, `conditionScore`, `newPriceCve`, `usedPriceCve`, `searchQuery` e resumo prático para o mercado de Cabo Verde.
- [ ] **`src/app/api/sweep/route.ts`**:
  - `POST` que valida o payload (`imageBase64`, `mimeType`), chama `analyzeShelfFrame` e trata erros de quota/rede com mensagens amigáveis em PT.
- [ ] **`src/app/api/inspect/route.ts`**:
  - `POST` que valida 1–3 imagens, `category` e `cost` opcional, chama `analyzeDeepInspect`, aplica `calculateProfit` e `buildMarketLinks`, e devolve `DeepInspectResult` + `ProfitCalculation`.

**Critério de conclusão:** `npm.cmd run typecheck` passa sem erros e ambas as rotas respondem com JSON válido conforme `src/types/scan.ts`.

---

## Track 2 (Subchat 2) — Câmara Móvel, Compressão de Imagem e Modo Varrimento ao Vivo

**Estado Backend IA (`src/lib/gemini.ts` e `src/app/api/*`):**
- [x] **`src/lib/gemini.ts`**: Cliente `@google/genai` configurado com Structured Outputs (`gemini-3.5-flash-lite` para `/api/live-scan` e `gemini-3.8-flash` para `/api/deep-inspect`), respostas 100% em Português (PT), conversão EUR → CVE (`110.265`), cálculo de veredicto (`COMPRAR` / `TALVEZ` / `PASSAR`), links de mercado e deteção de HTTP 429.
- [x] **`src/app/api/live-scan/route.ts`** (e alias `/api/sweep`): `POST` validado para 1 JPEG base64 comprimido, devolvendo 1–3 deteções com caixas `[ymin, xmin, ymax, xmax]`, faixa em CVE, `highlight: true` / `isBestFind: true` (`"VER ESTE"`) e tratamento HTTP 429 em PT.
- [x] **`src/app/api/deep-inspect/route.ts`** (e alias `/api/inspect`): `POST` validado para 1–3 fotos, categoria, preço pedido/moeda/taxas opcionais e checklist em PT, devolvendo `DeepInspectResult` + `profit`, `eraOrStyle`, `marketLinks` (Google Shopping Novo, eBay Sold `LH_Sold=1&LH_Complete=1`, Google Search, Vinted, Shein) e tratamento HTTP 429 em PT.

**Objetivo:** Implementar a captura de vídeo traseira para Android Chrome, compressão JPEG no cliente e a interface de **Varrimento ao Vivo (Shelf Sweep)** com caixas e destaque amarelo `"VER ESTE"`.

**Ficheiros atribuídos:**
- `src/lib/image.ts`
- `src/components/CameraView.tsx`
- `src/components/SweepOverlay.tsx`
- `src/components/LiveSweepMode.tsx`

**Tarefas:**
- [ ] **`src/lib/image.ts`**:
  - `captureVideoFrame(video, maxWidth = 640, quality = 0.65)` -> base64 JPEG para Varrimento ao Vivo.
  - `compressImageFile(file, maxWidth = 1024, quality = 0.8)` -> base64 JPEG para Inspeção Detalhada (galeria ou foto).
  - `createThumbnailDataUrl(source, maxWidth = 160, quality = 0.6)` -> miniatura leve para `localStorage`.
- [ ] **`src/components/CameraView.tsx`**:
  - Stream da câmara traseira (`facingMode: "environment"`), suporte a `playsInline` + `muted` para Android Chrome, altura `100dvh`.
  - Estados claros em PT para pedido de permissão, erro de câmara indisponível e botão de tentar novamente.
- [ ] **`src/components/SweepOverlay.tsx`**:
  - Renderizar bounding boxes normalizadas `[ymin, xmin, ymax, xmax]` (0–1000) alinhadas ao vídeo.
  - Destacar o melhor achado (`isBestFind`) com borda e etiqueta amarela **`"VER ESTE"`** + faixa estimada em CVE.
  - Suportar toque numa caixa para abrir/transferir o item para a Inspeção Detalhada.
- [ ] **`src/components/LiveSweepMode.tsx`**:
  - Toggle grande na zona inferior para o polegar (**"Iniciar Varrimento"** / **"Pausar Varrimento"**).
  - Throttling estrito de **2.5–3s** (respeitando `sweepIntervalMs` das definições e nunca empilhando pedidos em curso).
  - Indicador discreto de estado ("A analisar...", última atualização, resumo PT) e botão rápido para mudar para Inspeção Detalhada.

**Critério de conclusão:** `npm.cmd run typecheck` passa sem erros e o fluxo de câmara + overlay compila e lida graciosamente com ausência de câmara em desktop.

---

## Track 3 (Subchat 3) — Inspeção Detalhada, Galeria, Calculadora CVE e Cartão de Resultado

**Objetivo:** Construir o fluxo de 1–3 fotos guiadas ou carregamento da galeria Android, a calculadora de custo em CVE/EUR/USD e o cartão de resultado com veredicto, checklist e links de 1 toque.

**Ficheiros atribuídos:**
- `src/components/CategoryPicker.tsx`
- `src/components/DeepInspectMode.tsx`
- `src/components/CostCalculator.tsx`
- `src/components/InspectResultCard.tsx`

**Tarefas:**
- [ ] **`src/components/CategoryPicker.tsx`**:
  - Chips horizontais roláveis com uma mão para as 7 categorias de `src/lib/categories.ts`.
  - Mostra as dicas de foto (`photoTips`) e os itens do checklist da categoria selecionada.
- [ ] **`src/components/DeepInspectMode.tsx`**:
  - Permite tirar **1–3 fotos** com a câmara (reutilizando `CameraView` ou `input capture="environment"`) **OU** escolher **1–3 fotos da galeria** Android (`input type="file" accept="image/*" multiple`).
  - Mostra pré-visualização das fotos com opção de remover/substituir e botão grande **"Analisar Artigo"** na zona do polegar.
  - Chama `POST /api/inspect` com imagens comprimidas (`src/lib/image.ts`), categoria e custo atual.
- [x] **`src/components/CostCalculator.tsx`**:
  - Campo de preço pedido/compra + seletor rápido de moeda (`CVE`, `EUR`, `USD`).
  - Campo opcional **"Custo Extra / Envio (CVE)"**.
  - Mostra conversão imediata para CVE (usando `EUR = 110.265 CVE` e `USD` das definições) e Custo Total em CVE.
  - Inclui **Taxa Plataforma (%)** (padrão `0%`) e multiplicadores-alvo editáveis (`1.5x` para `COMPRAR`, `1.2x` para `TALVEZ`).
- [x] **`src/lib/storage.ts`**:
  - CRUD seguro em `localStorage` com proteção SSR, recuperação de `QuotaExceededError` e compressão de miniaturas (~24KB máx.).
  - Suporta `soldPriceCve`, `soldAt`, `buyMultiplier` e `maybeMultiplier`, além de `computeFlipSummary`.
- [x] **`src/components/SettingsSheet.tsx`**:
  - Taxa `EUR -> CVE` fixa (`110.265`), `USD -> CVE` editável (padrão `103`), Taxa Plataforma (%) (padrão `0%`), multiplicadores-alvo e intervalo de varrimento.
- [x] **`src/components/HistoryDrawer.tsx`**:
  - Barra de resumo em CVE (**Total Gasto**, **Valor em Stock**, **Lucro Realizado**).
  - Lista filtrável (`Todos | Comprar | Talvez | Passar | Comprado | Vendido`) com ações de 1 toque para **Marcar Comprado**, **Marcar Vendido** (com preço real em CVE) e apagar.
- [ ] **`src/components/InspectResultCard.tsx`**:
  - Badge de veredicto em destaque: **`COMPRAR`** (Verde), **`TALVEZ`** (Amarelo) ou **`PASSAR`** (Vermelho), com multiplicador (ex.: `1.8x`) e lucro estimado em CVE.
  - Cartões para **Preço Novo (CVE)** e **Preço Usado / Revenda Local (CVE)**.
  - Barras de **Originalidade (%)** e **Estado (%)**.
  - Lista visual do checklist da categoria (`ok`, `atencao`, `problema`, `nao_visivel`) com notas em PT.
  - 4 botões de 1 toque para pesquisa online: **Google Shopping (Novo)**, **eBay Sold (Usado)**, **Vinted** e **Shein**.
  - Botão **"Guardar no Histórico"** (cria `FlipItem` com miniatura comprimida).

**Critério de conclusão:** `npm.cmd run typecheck` passa sem erros; ajustar o preço ou moeda no `CostCalculator` recalcula o veredicto em tempo real sem chamar novamente a API Gemini.

---

## Track 4 (Subchat 4) — Shell Móvel, Histórico (`localStorage`), Definições e PWA Android

**Objetivo:** Unir todas as peças num shell mobile-first (`100dvh`), adicionar persistência local (`localStorage`), ecrã de Definições e configuração completa de PWA instalável no Android Chrome.

**Ficheiros atribuídos:**
- `src/lib/storage.ts`
- `src/components/HistoryDrawer.tsx`
- `src/components/SettingsSheet.tsx`
- `src/components/GarimpoShell.tsx`
- `src/components/PwaRegistrar.tsx`
- `src/app/layout.tsx`
- `src/app/page.tsx`
- `public/manifest.json`
- `public/sw.js`
- `public/icons/icon-192.png` (ou SVG/PNG válidos para manifest)
- `public/icons/icon-512.png`

**Tarefas:**
- [ ] **`src/lib/storage.ts`**:
  - Ler/gravar `FlipItem[]` e `AppSettings` em `localStorage` com proteção SSR (`typeof window !== "undefined"`) e tratamento de `QuotaExceededError`.
  - Funções: `loadFlips`, `saveFlip`, `updateFlipStatus`, `deleteFlip`, `clearFlips`, `loadSettings`, `saveSettings`.
- [ ] **`src/components/HistoryDrawer.tsx`**:
  - Lista de artigos guardados com miniatura, nome, veredicto, custo total, lucro estimado em CVE e filtro por estado (`guardado`, `comprado`, `vendido`, `passado`).
  - Ações rápidas para mudar estado ou apagar registo.
- [ ] **`src/components/SettingsSheet.tsx`**:
  - Editar taxa **`USD -> CVE`** (padrão `103`).
  - Mostrar taxa fixa **`EUR -> CVE = 110.265`** (apenas leitura).
  - Editar **Taxa de Plataforma (%)** (padrão `0%`).
  - Ajustar **Intervalo do Varrimento ao Vivo** (`2.5s` – `3.0s`).
- [ ] **`src/components/GarimpoShell.tsx` & `src/app/page.tsx`**:
  - Layout `100dvh` com barra de navegação inferior para polegar: **Varrimento**, **Inspeção**, **Histórico**, **Definições**.
  - Liga `LiveSweepMode` -> `DeepInspectMode` (quando o utilizador toca num achado) e partilha `AppSettings` e histórico.
- [ ] **PWA Android (`public/manifest.json`, `public/sw.js`, `PwaRegistrar.tsx`, `layout.tsx`, ícones)**:
  - Manifesto completo em Português (`name: "GarimpoScan"`, `display: "standalone"`, `orientation: "portrait"`, `theme_color`, `background_color`, ícones 192 e 512).
  - Service worker mínimo para tornar a PWA instalável no Android Chrome sem cachear respostas `/api/*`.

**Critério de conclusão:** `npm.cmd run typecheck` e `npm.cmd run build` passam sem erros; todos os modos e definições funcionam em viewport móvel Android (`390x844` / `100dvh`).
