# Espião de anúncios da Bluma

Busca anúncios de concorrentes e de nichos vizinhos na **Biblioteca de Anúncios da Meta**, baixa o
vídeo, transcreve, analisa a copy e o roteiro cena a cena e escreve o **direcionamento para a Bluma**.
Tudo vai para uma pasta de referência.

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

## Configuração (uma vez)

1. `npm install` e `npx playwright install chromium`
2. ffmpeg instalado (`brew install ffmpeg`, `winget install ffmpeg` ou `apt install ffmpeg`)
3. No `.env.local` da raiz do projeto:

```env
META_ACCESS_TOKEN=     # token com acesso à Biblioteca de Anúncios (facebook.com/ads/library/api)
ANTHROPIC_API_KEY=     # análise de copy/roteiro (Claude)
OPENAI_API_KEY=        # transcrição (Whisper). Opcional se usar transcrição local
```

Transcrição sem custo de API: `pip install faster-whisper` e mude `"transcricao": "local"` no `config.json`.

## Como usar

```bash
npm run espiao                                   # todos os concorrentes ativos do config.json
```

```bash
npm run espiao -- --url "https://www.facebook.com/ads/library/?...&view_all_page_id=126610033880224"
```

```bash
npm run espiao -- --concorrente "vibe"           # só um concorrente do config
```

```bash
npm run espiao -- descobrir "depilação em casa"  # lista anunciantes de um nicho, com page IDs
```

```bash
npm run espiao -- --ids 1148153018099689,1513155927372489   # anúncios específicos
```

Adicione `--limite 3` para testar com poucos anúncios e `--refazer` para reanalisar o que já tem pasta.
Rodar de novo é seguro: anúncios já analisados são pulados.

## `config.json`

| Campo | O que faz |
|---|---|
| `concorrentes[]` | `nome`, `pageIds` e/ou `termos`, `ativo`. Pode sobrescrever `pais` e `somenteVideo` por item |
| `anunciosPorConcorrente` | Quantos anúncios analisar por concorrente (padrão 8) |
| `somenteVideo` | Busca só anúncios em vídeo |
| `segundosEntreFrames`, `maxFrames` | Quantos frames vão para a análise visual |
| `transcricao` | `openai` ou `local` |

**Como os anúncios são escolhidos:** a Biblioteca não mostra resultados de anúncios comerciais, então o
espião prioriza os que estão **há mais tempo no ar**. Anunciante não mantém por semanas um criativo que
não dá resultado. Variações com a mesma copy são deduplicadas.

O contexto da marca que vai em toda análise está em `bluma.md`. Edite quando mudar oferta, serviços ou tom.

## Custos e limites

- Claude: uma chamada por anúncio, com até 24 frames. Estimativa de US$ 0,10 a 0,30 por anúncio.
- Whisper: US$ 0,006 por minuto de áudio.
- A API da Biblioteca de Anúncios só retorna anúncios comerciais quando o token tem esse acesso. Se a
  busca vier vazia ou der erro de permissão, use `--ids` com IDs copiados da Biblioteca (o vídeo e o texto
  são lidos da página pública do anúncio).
- Vídeos, frames e áudios ficam fora do git (`.gitignore`); os `.md` podem ser versionados ou
  enviados para o Drive.
