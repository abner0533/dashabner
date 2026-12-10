---
description: Espião de anúncios da Bluma. Busca anúncios dos concorrentes na Biblioteca de Anúncios (conector Meta), baixa vídeos, transcreve e analisa copy e roteiro dentro do plano
argument-hint: "[links da Biblioteca, page IDs ou nomes do config; vazio = todos os ativos]"
---

Rode o espião de anúncios da Bluma. Tudo deve sair dentro do plano do Claude, sem API paga.

Alvos pedidos: $ARGUMENTS

1. Leia `espiao/config.json`. Os alvos são os concorrentes com `"ativo": true`. Se vieram argumentos, use-os
   no lugar: links da Biblioteca (o page ID está em `view_all_page_id=`; um anúncio avulso em `id=`), page IDs
   soltos ou parte do `nome` de um concorrente do config.
2. Para cada alvo com `pageIds`, chame a ferramenta `ads_library_search` do conector Meta Ads com
   `page_ids` = os IDs, `countries` = [`pais` do config], `ad_active_status` = "ACTIVE" e `limit` = 50.
   Para alvos com `termos`, use `search_terms`. Se o conector não estiver disponível, pare e avise que é preciso
   ativar o conector Meta Ads (ou usar `META_ACCESS_TOKEN` e `npm run espiao` no terminal).
3. De cada alvo, fique com os `anunciosPorConcorrente` anúncios com `ad_delivery_start_time` mais antigo
   (há mais tempo no ar). Entre anúncios com o mesmo `ad_creative_link_title` criados no mesmo minuto, fique
   com um só. Anúncios avulsos (`id=`) entram direto.
4. Grave os anúncios escolhidos, exatamente como a ferramenta devolveu (array de objetos), em
   `referencias/_fila.json`.
   Se os argumentos contêm `--so-fila`, pare aqui e responda só com o número de anúncios gravados na fila.
5. Rode `npm run espiao -- --arquivo referencias/_fila.json` em segundo plano e acompanhe. O script baixa os
   vídeos, extrai frames, transcreve localmente e analisa cada anúncio com `claude -p` (o mesmo plano).
   Anúncios que já têm pasta são pulados.
6. No fim, leia `referencias/README.md` e responda com: quantos anúncios foram analisados, os 5 mais relevantes
   para a Bluma (anunciante, categoria, gancho e caminho da pasta) e os anúncios que falharam, com o motivo.
