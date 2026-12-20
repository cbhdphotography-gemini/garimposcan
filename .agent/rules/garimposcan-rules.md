# Regras do Projeto GarimpoScan

Estas regras aplicam-se a todos os agentes e subchats que trabalham no repositório **GarimpoScan**. O objetivo é manter qualidade, velocidade e consumo mínimo de quota/contexto.

## 1. Economia Estrita de Quota e Contexto
- **Lê sempre `SPEC.md` e `TASKS.md` primeiro** antes de propor ou escrever código.
- **Edita APENAS os ficheiros atribuídos à tua Track** em `TASKS.md`. Não modifiques ficheiros de outras tracks nem alteres contratos em `src/types/scan.ts` ou `src/lib/categories.ts` sem pedido explícito.
- **Nunca faças scans de diretórios irrelevantes** (`node_modules`, `.next`, ficheiros de outras tracks). Lê apenas os ficheiros estritamente necessários para a tua tarefa.
- **Orçamento $0 obrigatório**:
  - Usa exclusivamente `@google/genai` com os modelos do Gemini API Free Tier:
    - `gemini-3.5-flash-lite` para frames de **Varrimento ao Vivo (Shelf Sweep)**.
    - `gemini-3.8-flash` para **Inspeção Detalhada (Deep Inspect)** e fotos carregadas da galeria.
  - Zero bases de dados pagas (usa `localStorage` com miniaturas comprimidas).
  - Zero APIs pagas de preços (combina estimativas Gemini + links pré-preenchidos de 1 toque para Google Shopping, eBay Sold, Vinted e Shein).

## 2. Idioma 100% Português (PT)
- **Toda a interface visível** (botões, etiquetas, títulos, placeholders, mensagens de erro, estados vazios, badges e alertas) tem de estar em **Português (PT)**.
- **Todas as respostas da IA** (resumos, notas do checklist, motivos do veredicto e chamadas no ecrã como `"VER ESTE"`) têm de ser devolvidas em **Português (PT)**.
- Mantém os identificadores de código (nomes de ficheiros, tipos e variáveis) em inglês/padrão técnico conforme `src/types/scan.ts`.

## 3. Mobile-First para Android Chrome
- Desenha sempre para ecrã vertical de telemóvel Android Chrome (`100dvh`, sem scroll horizontal, `overscroll-behavior: none` onde aplicável).
- **Controlos ergonómicos para uso com uma mão (polegar):** ações principais (disparar foto, ativar/pausar varrimento, trocar modo, guardar item) devem ficar na zona inferior do ecrã com alvos de toque confortáveis (`min-h-11` / `44px+`).
- Usa a câmara traseira por defeito (`facingMode: "environment"`), com fallback gracioso e mensagens claras em Português se a permissão for negada.
- Comprime sempre imagens no cliente antes de enviar para as APIs ou guardar em `localStorage`.

## 4. Moeda e Regra de Lucro (CVE)
- Todos os valores finais de revenda e lucro são apresentados em **CVE** (Escudo Cabo-verdiano).
- O preço de compra aceita `CVE` (padrão), `EUR` (taxa fixa `1 EUR = 110.265 CVE`) e `USD` (taxa editável, padrão `103 CVE`), mais campo opcional **"Custo Extra / Envio"**.
- Taxa de plataforma padrão: `0%` (Instagram, WhatsApp, Facebook Marketplace), editável em Definições.
- Veredicto obrigatório:
  - `COMPRAR` (Verde): Revenda estimada (Usado/Local) >= **1.5x** Custo Total
  - `TALVEZ` (Amarelo): **1.2x – 1.49x** Custo Total
  - `PASSAR` (Vermelho): < **1.2x** Custo Total
