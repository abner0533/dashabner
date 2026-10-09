# Dashboard de Performance Ecommerce

Dashboard operacional para analisar performance de ecommerce a partir do Meta Ads e do Google Ads.

## O que ele mostra

- Visao geral de investimento, receita atribuida, ROAS, compras, CPA e custo por LPV.
- Funil atribuido: impressoes, cliques, landing page views, carrinho, checkout e compra.
- Tabelas ranqueaveis de campanhas, publicos/adsets e criativos.
- Cards dos melhores criativos com miniatura quando a API libera o asset.
- Linha do tempo diaria e pacing de investimento do mes.

## Dados

O app busca dados live pelas rotas server-side `/api/meta` e `/api/google`, sem expor token
no navegador. A rota `/api/accounts` lista as contas configuradas e alimenta o seletor de
conta no topo do dashboard (aparece quando ha mais de uma conta).

Se `META_ACCESS_TOKEN` nao estiver disponivel no runtime, o Meta usa a fotografia local em
`app/data/meta-snapshot.json`. Se faltar alguma credencial do Google Ads, o dashboard mostra
um aviso dizendo qual variavel configurar.

No Google Ads, compras e receita vem das conversoes primarias (`conversions` e
`conversions_value`); carrinho e checkout vem das categorias de conversao `ADD_TO_CART` e
`BEGIN_CHECKOUT` (todas as conversoes). Campanhas Performance Max aparecem nas campanhas e
no total, mas nao em grupos de anuncios/criativos.

## Variaveis

Crie um `.env.local` ou configure as variaveis no processo (no Render, em Environment).
Cada conta e `Nome:ID`, separadas por virgula:

```env
META_ACCESS_TOKEN=
META_AD_ACCOUNT_IDS=Bluma:act_123456789,Outra:act_987654321
META_API_VERSION=v25.0

GOOGLE_ADS_DEVELOPER_TOKEN=
GOOGLE_ADS_CLIENT_ID=
GOOGLE_ADS_CLIENT_SECRET=
GOOGLE_ADS_REFRESH_TOKEN=
GOOGLE_ADS_CUSTOMER_IDS=Bluma:123-456-7890
GOOGLE_ADS_LOGIN_CUSTOMER_ID=
GOOGLE_ADS_API_VERSION=v25
```

- `META_ACCESS_TOKEN`: token de usuario do sistema (Business Manager) com `ads_read` e acesso
  a conta de anuncios da Bluma.
- `GOOGLE_ADS_DEVELOPER_TOKEN`: Google Ads > Ferramentas > Central de API (na conta MCC).
- `GOOGLE_ADS_CLIENT_ID` / `GOOGLE_ADS_CLIENT_SECRET`: cliente OAuth do Google Cloud com a
  Google Ads API ativada.
- `GOOGLE_ADS_REFRESH_TOKEN`: gerado com o escopo `https://www.googleapis.com/auth/adwords`
  por um usuario com acesso a conta.
- `GOOGLE_ADS_LOGIN_CUSTOMER_ID`: ID da MCC, se o acesso a conta for via conta gerente.

## Comandos

```bash
npm install
npm run dev
npm run build
```

No Windows, use `npm.cmd` se o PowerShell bloquear `npm.ps1`.
