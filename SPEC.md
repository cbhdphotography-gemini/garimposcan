# GarimpoScan — Especificação Técnica e de Produto (`SPEC.md`)

## 1. Visão Geral
**GarimpoScan** é uma PWA mobile-first de custo **$0**, desenhada para **Android Chrome**, feita para revendedores que garimpam em mercados locais (como o **Sukupira** em Cabo Verde) e ocasionalmente compram na **Shein / UE / EUA**, revendendo localmente no **Instagram, WhatsApp e Facebook Marketplace** em **CVE (Escudo Cabo-verdiano)**.

Toda a interface e todas as respostas da IA são **100% em Português (PT)**.

---

## 2. Stack Tecnológica e Restrições de Orçamento ($0)
- **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS v4.
- **PWA Instalável (Android):** `public/manifest.json`, `public/sw.js` e ícones PWA (`192x192` e `512x512`).
- **IA (`@google/genai` — apenas Gemini API Free Tier):**
  - `gemini-3.5-flash-lite` — frames de **Varrimento ao Vivo (Shelf Sweep)** com throttling.
  - `gemini-3.8-flash` — **Inspeção Detalhada (Deep Inspect)** e análise de fotos carregadas da galeria.
- **Persistência ($0):** `localStorage` do navegador com miniaturas JPEG altamente comprimidas. Sem base de dados paga.
- **Verificação de Preços ($0):** Estimativas de **Preço Novo** e **Preço Usado** geradas pelo Gemini em CVE + **links pré-preenchidos de 1 toque** para:
  - Google Shopping (**Novo**)
  - eBay Sold (**Usado**)
  - Vinted (**Usado / UE**)
  - Shein (**Moda / Referência**)

---

## 3. Regras de Produto (v1)

### 3.1 Dois Modos Principais
1. **Varrimento ao Vivo (Shelf Sweep):**
   - Câmara traseira Android em ecrã cheio (`100dvh`, `facingMode: "environment"`).
   - Botão toggle controlado pelo utilizador (só envia frames quando ativo).
   - Throttling estrito: **1 frame JPEG comprimido a 640px a cada 2.5–3s** enquanto ativo.
   - Desenha caixas delimitadoras normalizadas (`[ymin, xmin, ymax, xmax]` na escala `0–1000`).
   - Destaca o melhor achado com etiqueta amarela **`"VER ESTE"`** + faixa estimada de revenda em **CVE**.
   - Permite tocar no achado para avançar para a Inspeção Detalhada.

2. **Inspeção Detalhada (Deep Inspect + Galeria):**
   - Tirar **1 a 3 fotos guiadas** pela categoria selecionada **OU** carregar **1 a 3 fotos da galeria** do Android.
   - Devolve:
     - Identificação do artigo (nome, marca, categoria, resumo em PT).
     - **Originalidade (%)** e **Estado / Condição (%)**.
     - **Preço Novo** e **Preço Usado** estimados (convertidos em **CVE**).
     - Avaliação ponto-a-ponto do checklist da categoria.
     - Veredicto (`COMPRAR` / `TALVEZ` / `PASSAR`) calculado com base no custo introduzido.
     - Links de 1 toque para pesquisa online (Google Shopping, eBay Sold, Vinted, Shein).

### 3.2 Moeda e Regra de Lucro (CVE)
- Todos os valores finais de revenda e lucro aparecem em **CVE**.
- Entrada de preço pedido/compra suporta alternância entre:
  - `CVE` (padrão — mercado Sukupira)
  - `EUR` (taxa fixa oficial: **`1 EUR = 110.265 CVE`**)
  - `USD` (taxa editável nas Definições; padrão: **`103 CVE`**)
- Campo opcional **"Custo Extra / Envio"** (em CVE) somado ao custo de compra para obter o **Custo Total**.
- Taxa de plataforma padrão: **`0%`** (vendas locais IG/WhatsApp/FB), editável nas Definições.
- Cálculo:
  - `buyPriceCve = convertToCve(buyPrice, currency, usdToCveRate)`
  - `totalCostCve = buyPriceCve + extraCostCve`
  - `expectedResaleCve` = ponto médio (ou conservador) de `usedPriceCve`
  - `netResaleCve = expectedResaleCve * (1 - platformFeePercent / 100)`
  - `estimatedProfitCve = netResaleCve - totalCostCve`
  - `multiplier = totalCostCve > 0 ? netResaleCve / totalCostCve : 0`
- **Regra de Veredicto:**
  - **`COMPRAR` (Verde):** Revenda líquida estimada >= **1.5x** Custo Total
  - **`TALVEZ` (Amarelo):** **1.2x – 1.49x** Custo Total
  - **`PASSAR` (Vermelho):** < **1.2x** Custo Total

### 3.3 Categorias Suportadas e Checklists (`src/lib/categories.ts`)
1. **Roupa / Vintage / Moda Feminina:** Etiqueta/marca, costuras, manchas/rasgos, tecido.
2. **Malas / Bolsas:** Logótipo, fechos/ferragens, forro interior, cantos/alças.
3. **Calçado:** Sola/desgaste, etiqueta de tamanho, estado exterior, interior.
4. **Perfumes:** Batch code/lote, tampa/borrifador, nível do líquido, caixa.
5. **Relógios / Joias:** Mostrador, tampa traseira/marcações, fecho/bracelete, riscos.
6. **Livros:** Capa/lombada, ISBN/edição, estado das páginas.
7. **Brinquedos / Colecionáveis:** Marca/ano gravado, peças completas, caixa.

---

## 4. Estrutura de Pastas

```text
Garimposcan/
├── .agent/
│   └── rules/
│       └── garimposcan-rules.md      # Regras estritas de quota, PT e mobile-first
├── public/
│   ├── manifest.json                 # Manifesto PWA Android (Track 4)
│   ├── sw.js                         # Service worker mínimo offline/shell (Track 4)
│   └── icons/                        # Ícones PWA 192px e 512px (Track 4)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── sweep/route.ts        # POST frame 640px -> gemini-3.5-flash-lite (Track 1)
│   │   │   └── inspect/route.ts      # POST 1–3 fotos -> gemini-3.8-flash (Track 1)
│   │   ├── globals.css               # Estilos base Tailwind v4 + 100dvh
│   │   ├── layout.tsx                # Layout raiz PT + metadata PWA (Track 4)
│   │   └── page.tsx                  # Entrada principal do GarimpoShell (Track 4)
│   ├── components/
│   │   ├── CameraView.tsx            # Câmara traseira Android (Track 2)
│   │   ├── SweepOverlay.tsx          # Bounding boxes + "VER ESTE" (Track 2)
│   │   ├── LiveSweepMode.tsx         # Toggle + throttling 2.5–3s (Track 2)
│   │   ├── CategoryPicker.tsx        # Seletor de categorias + dicas (Track 3)
│   │   ├── DeepInspectMode.tsx       # 1–3 fotos guiadas ou galeria (Track 3)
│   │   ├── CostCalculator.tsx        # Preço CVE/EUR/USD + Custo Extra (Track 3)
│   │   ├── InspectResultCard.tsx     # Veredicto, preços, checklist, links (Track 3)
│   │   ├── HistoryDrawer.tsx         # Histórico localStorage (Track 4)
│   │   ├── SettingsSheet.tsx         # Taxa USD, taxa plataforma, intervalo (Track 4)
│   │   ├── PwaRegistrar.tsx          # Registo do Service Worker (Track 4)
│   │   └── GarimpoShell.tsx          # Navegação inferior para 1 mão (Track 4)
│   ├── lib/
│   │   ├── categories.ts             # 7 categorias e checklists PT (Base)
│   │   ├── gemini.ts                 # Cliente @google/genai + prompts PT (Track 1)
│   │   ├── pricing.ts                # Conversão CVE, veredicto e marketLinks (Track 1)
│   │   ├── image.ts                  # Compressão JPEG cliente e miniaturas (Track 2)
│   │   └── storage.ts                # Persistência localStorage (Track 4)
│   └── types/
│       └── scan.ts                   # Contratos TypeScript partilhados (Base)
├── .env.example                      # Modelo de variável de ambiente
├── SPEC.md                           # Este documento
└── TASKS.md                          # Plano dividido em 4 tracks (Subchats 1–4)
```

---

## 5. Fluxo de Dados

### 5.1 Varrimento ao Vivo (Shelf Sweep)
1. `CameraView` captura stream da câmara traseira (`facingMode: "environment"`).
2. Quando o utilizador ativa o toggle em `LiveSweepMode`, um temporizador (2.5–3s) extrai um frame via `src/lib/image.ts` (JPEG `<= 640px`, qualidade ~0.65).
3. O cliente faz `POST /api/sweep` com `{ imageBase64, mimeType: "image/jpeg" }`.
4. `src/app/api/sweep/route.ts` chama `gemini-3.5-flash-lite` via `src/lib/gemini.ts` pedindo JSON estruturado em Português (`ShelfSweepResponse`).
5. `SweepOverlay` desenha as caixas `[ymin, xmin, ymax, xmax]` sobre o vídeo e destaca o melhor achado com a badge amarela **`"VER ESTE"`** + faixa em CVE.

### 5.2 Inspeção Detalhada (Deep Inspect + Galeria)
1. O utilizador escolhe a categoria (`CategoryPicker`), tira 1–3 fotos guiadas pelo checklist ou escolhe 1–3 imagens da galeria Android (`DeepInspectMode`).
2. `src/lib/image.ts` comprime cada foto para envio (`<= 1024px`) e gera 1 miniatura pequena (`~160px`) para o histórico.
3. O utilizador introduz (opcionalmente antes ou depois) o preço pedido em `CVE`, `EUR` ou `USD` e eventual `"Custo Extra / Envio"` (`CostCalculator`).
4. O cliente faz `POST /api/inspect` com `{ images, category, cost }`.
5. `src/app/api/inspect/route.ts` chama `gemini-3.8-flash`, aplica `src/lib/pricing.ts` para gerar `marketLinks` e calcular o veredicto (`COMPRAR` / `TALVEZ` / `PASSAR`), e devolve `DeepInspectResult`.
6. `InspectResultCard` mostra o resultado completo e permite recalcular em tempo real se o utilizador ajustar o preço ou negociar no mercado, além de guardar o `FlipItem` no `localStorage`.

---

## 6. Variáveis de Ambiente
Criar `.env.local` na raiz do projeto (nunca fazer commit de `.env.local`):

```bash
GEMINI_API_KEY=coloca_aqui_a_tua_chave_gratuita_do_google_ai_studio
```

- `GEMINI_API_KEY` é usada **apenas no servidor** (Next.js Route Handlers em `src/app/api/*`). Nunca usar prefixo `NEXT_PUBLIC_`.
