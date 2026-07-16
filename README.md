# Dashboard de Performance Ecommerce

Dashboard operacional para analisar performance de ecommerce a partir do Meta Ads.

## O que ele mostra

- Visao geral de investimento, receita atribuida, ROAS, compras, CPA e custo por LPV.
- Funil atribuido: impressoes, cliques, landing page views, carrinho, checkout e compra.
- Tabelas ranqueaveis de campanhas, publicos/adsets e criativos.
- Cards dos melhores criativos com miniatura quando a API libera o asset.
- Linha do tempo diaria e pacing de investimento do mes.

## Dados

O app busca dados live pela rota server-side `/api/meta`, sem expor token no navegador.
Se `META_ACCESS_TOKEN` nao estiver disponivel no runtime, ele usa a fotografia local em
`app/data/meta-snapshot.json`.

## Variaveis

Crie um `.env.local` ou configure as variaveis no processo:

```env
META_ACCESS_TOKEN=
META_AD_ACCOUNT_IDS=act_INSIRA_O_ID_DA_CONTA
META_API_VERSION=v25.0
```

## Comandos

```bash
npm install
npm run dev
npm run build
```

No Windows, use `npm.cmd` se o PowerShell bloquear `npm.ps1`.
