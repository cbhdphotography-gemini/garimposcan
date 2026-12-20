# Guia de Publicação ($0) — GarimpoScan

Este guia explica, em **5 passos simples**, como obter uma chave gratuita da **Gemini API** e publicar o **GarimpoScan** gratuitamente (**$0**) na **Vercel**, pronto para instalar no **Android Chrome** como app (PWA) com acesso à câmara por **HTTPS**.

---

## Passo 1 — Obter a `GEMINI_API_KEY` gratuita no Google AI Studio
1. Acede a [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey) e inicia sessão com a tua conta Google.
2. Clica em **"Create API Key"** (Criar chave de API).
3. Copia a chave gerada (começa normalmente por `AIza...`) e guarda-a num local seguro.
   - **Nota de custo $0:** O GarimpoScan usa apenas os modelos gratuitos `gemini-3.5-flash-lite` (Varrimento ao Vivo) e `gemini-3.8-flash` (Inspeção Detalhada). **Nunca** uses o prefixo `NEXT_PUBLIC_` e **nunca** faças commit da chave para o GitHub.

---

## Passo 2 — Colocar o código no GitHub
1. Cria um repositório (público ou privado) no GitHub, por exemplo `garimposcan`.
2. Confirma que o ficheiro `.env.local` **não** vai ser enviado (já está no `.gitignore`).
3. Envia o projeto para o repositório:
   ```bash
   git init
   git add .
   git commit -m "GarimpoScan v1 pronto para Vercel"
   git branch -M main
   git remote add origin https://github.com/O_TEU_UTILIZADOR/garimposcan.git
   git push -u origin main
   ```

---

## Passo 3 — Importar e configurar na Vercel ($0)
1. Acede a [https://vercel.com](https://vercel.com) e cria/entra numa conta gratuita (**Hobby — $0/mês**).
2. Clica em **"Add New… → Project"** e importa o repositório `garimposcan`.
3. A Vercel deteta automaticamente **Next.js** (não precisas de alterar comandos de build).

---

## Passo 4 — Adicionar a variável de ambiente e fazer Deploy
1. Antes de clicar em **Deploy**, abre a secção **Environment Variables**.
2. Adiciona:
   - **Name:** `GEMINI_API_KEY`
   - **Value:** *(cola a tua chave do Passo 1)*
   - **Environments:** seleciona *Production*, *Preview* e *Development*.
3. Clica em **Deploy** e aguarda cerca de 1 minuto.
4. No fim, recebes um endereço seguro **HTTPS**, por exemplo `https://garimposcan.vercel.app`.
   - **Importante:** A câmara do Android Chrome **só funciona em HTTPS** (não funciona em endereços `http://` de rede local).

---

## Passo 5 — Instalar no Android Chrome (PWA) e testar
1. No telemóvel **Android**, abre o endereço `https://...vercel.app` no **Google Chrome**.
2. Toca no menu **⋮** (canto superior direito) → **"Instalar aplicação"** ou **"Adicionar ao ecrã principal"**.
3. Abre o ícone **GarimpoScan** no ecrã inicial (abre em ecrã inteiro escuro, sem barras do navegador).
4. Permite o acesso à câmara quando o Chrome pedir e testa:
   - **Varrimento ao Vivo** (frame comprimido a cada 2,5–3s).
   - **Inspeção Detalhada / Galeria** (1 a 3 fotos automaticamente comprimidas abaixo de 180KB).
   - **Calculadora Rápida**, **Histórico** e **Definições** (tudo guardado no dispositivo em `localStorage`).

---

## Dicas rápidas de resolução de problemas
- **"Acesso à câmara bloqueado":** no Chrome Android, toca no ícone junto ao endereço → **Permissões** → **Câmara** → **Permitir**.
- **"Ligação insegura (HTTP)":** confirma que o URL começa por `https://`.
- **"Limite gratuito atingido por agora":** aguarda alguns segundos e volta a tentar (limite por minuto do Free Tier do Google AI Studio).
- **Testar localmente antes de publicar:** cria `.env.local` na raiz com `GEMINI_API_KEY=a_tua_chave` e executa `npm run dev`.
