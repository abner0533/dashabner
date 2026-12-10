# Espião de anúncios da Bluma

Busca anúncios de concorrentes e de nichos vizinhos na **Biblioteca de Anúncios da Meta**, baixa o
vídeo, transcreve, analisa a copy e o roteiro cena a cena e escreve o **direcionamento para a Bluma**.
Tudo vai para uma pasta de referência.

## Interface

```bash
npm run espiao:ui
```

Abra http://localhost:4321.

**Atalho na área de trabalho:** rode uma vez, na pasta do projeto:

```bash
npm run espiao:atalho
```

Aparece o ícone **Espião Bluma** na área de trabalho (Windows, Mac ou Linux). Dois cliques abrem a
interface no navegador; a janelinha que abre junto mantém o espião ligado (feche-a para encerrar).
Se mover a pasta do projeto de lugar, rode o comando de novo.

A interface roda só no seu computador e tem três telas:

- **Referências:** galeria com todos os anúncios analisados. Tem filtro por categoria (serviço sendo
  feito, delivery, UGC, depoimento, oferta) e por anunciante, busca por gancho e ordenação por relevância
  para a Bluma, nota ou tempo no ar. Ao passar o mouse, o vídeo toca.
  Ao clicar, abre o anúncio com o vídeo e as abas:
  - **Roteiro:** clique numa cena para pular o vídeo até ela.
  - **Copy.**
  - **Transcrição:** clique num trecho para pular até ele.
  - **Direcionamento Bluma:** botões para copiar ganchos, headlines e o briefing completo.
  - **Frames.**
- **Rodar:** marque os concorrentes ou cole links da Biblioteca e clique em Rodar. O progresso e o
  registro aparecem ao vivo, e um painel mostra o que falta instalar no seu computador.
- **Configurar:** adicione ou remova concorrentes pelo link da Biblioteca, ajuste os parâmetros e edite
  o contexto da marca.

## O que sai em `referencias/`

```
referencias/
  README.md                      <- índice: todos os anúncios, ordenados por relevância para a Bluma
  vibe-terapias/
    2026-11-20_1148153018099689/
      video.mp4                  <- o vídeo do anúncio (ou imagem.jpg, se for estático)
      copy.md                    <- copy original + ângulo, dor, promessa, oferta, CTA e gatilhos
      transcricao.md / .srt      <- fala com timestamps
      roteiro.md                 <- gancho e roteiro cena a cena (tempo, visual, fala, texto na tela)
      direcionamento.md          <- como a Bluma pode usar: ganchos, headlines, roteiro próprio e briefing
      frames/                    <- 1 frame a cada ~2s (usados na análise visual)
      anuncio.json, analise.json <- dados brutos
```

Cada anúncio recebe **categorias** (serviço sendo feito, delivery, UGC, depoimento, oferta,
institucional), uma **nota** do criativo e uma **relevância para a Bluma**. As referências não precisam
ser de empresas iguais à Bluma: a análise sempre traduz a referência para o contexto dela.

## Roda dentro do seu plano do Claude

A análise usa o **Claude Code em modo headless** (`claude -p`), com o login da sua conta (Pro/Max/Team).
Nada de API paga: cada anúncio consome uso do plano, como uma conversa normal (cerca de 1 minuto por
anúncio). A transcrição roda localmente no seu computador com o faster-whisper, também sem custo.

## Configuração (uma vez)

**Sem terminal:** dê dois cliques em `espiao/instalar/INSTALAR-windows.cmd` (Windows) ou clique com o botão
direito em `espiao/instalar/INSTALAR-mac.command` e escolha Abrir (Mac). Ele instala tudo o que está abaixo, cria o
atalho "Espião Bluma" na área de trabalho e abre a interface. Depois, faça login no Claude Code uma vez com dois
cliques em `LOGIN-CLAUDE-windows.cmd` (ou `LOGIN-CLAUDE-mac.command`), na mesma pasta.

Ou, passo a passo:

1. [Claude Code](https://claude.com/claude-code) instalado e logado com a conta do plano (`claude` e depois `/login`)
2. Node 22+, `npm install` e `npx playwright install chromium`
3. ffmpeg (`brew install ffmpeg`, `winget install ffmpeg` ou `apt install ffmpeg`)
4. Python 3 e `pip install faster-whisper`

Se existir `ANTHROPIC_API_KEY` no ambiente ou no `.env.local`, o espião a ignora na hora de chamar o Claude,
para que a cobrança vá sempre para o plano.

## Como usar

### Opção 1: dentro do Claude Code (recomendado, não precisa de token da Meta)

Abra o Claude Code na pasta do projeto e rode:

```
/espiao
```

```
/espiao https://www.facebook.com/ads/library/?...&view_all_page_id=126610033880224
```

O Claude busca os anúncios pelo conector Meta Ads (ative em claude.ai > Configurações > Conectores), monta a
fila e roda o resto sozinho.

### Opção 2: pelo terminal (precisa de `META_ACCESS_TOKEN` no `.env.local`)

O token da Biblioteca de Anúncios é gratuito (facebook.com/ads/library/api).

```bash
npm run espiao
```

```bash
npm run espiao -- --url "https://www.facebook.com/ads/library/?...&view_all_page_id=126610033880224"
```

```bash
npm run espiao -- --concorrente "vibe"
```

```bash
npm run espiao -- descobrir "depilação em casa"
```

```bash
npm run espiao -- --ids 1148153018099689,1513155927372489
```

Sem token da Meta, `--ids` também funciona: o vídeo e o texto são lidos da página pública do anúncio.
Use `--limite 2` para testar com poucos anúncios e `--refazer` para reanalisar o que já tem pasta.
Rodar de novo é seguro: anúncios já analisados são pulados.

## `config.json`

| Campo | O que faz |
|---|---|
| `concorrentes[]` | `nome`, `pageIds` e/ou `termos`, `ativo`. Pode sobrescrever `pais` e `somenteVideo` por item |
| `anunciosPorConcorrente` | Quantos anúncios analisar por concorrente (padrão 8) |
| `somenteVideo` | Busca só anúncios em vídeo |
| `segundosEntreFrames`, `maxFrames` | Quantos frames vão para a análise visual |
| `modelo` | Modelo do Claude Code para a análise (vazio = o padrão da sua conta) |

**Como os anúncios são escolhidos:** a Biblioteca não mostra resultados de anúncios comerciais, então o
espião prioriza os que estão **há mais tempo no ar**. Anunciante não mantém por semanas um criativo que
não dá resultado. Variações com a mesma copy são deduplicadas.

O contexto da marca que vai em toda análise está em `bluma.md`. Edite quando mudar oferta, serviços ou tom.

## Limites

- O uso entra no limite do seu plano. Rodadas grandes (dezenas de anúncios) podem esbarrar no limite da
  janela de uso; o espião pula o que já foi feito, então é só rodar de novo depois.
- A busca da opção 2 depende do acesso do seu token a anúncios comerciais. Se vier vazia, use a opção 1
  ou `--ids`.
- A leitura do vídeo depende do layout da página pública da Biblioteca; se a Meta mudar a página, pode
  precisar de ajuste em `lib/midia.mjs`.
- Vídeos, frames e áudios ficam fora do git (`.gitignore`); os `.md` podem ser versionados ou
  enviados para o Drive.
