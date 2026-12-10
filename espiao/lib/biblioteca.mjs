// Busca anúncios na Biblioteca de Anúncios da Meta (Graph API /ads_archive).
// Documentação: https://www.facebook.com/ads/library/api

const CAMPOS = [
  "id",
  "page_id",
  "page_name",
  "ad_creation_time",
  "ad_delivery_start_time",
  "ad_delivery_stop_time",
  "ad_creative_bodies",
  "ad_creative_link_titles",
  "ad_creative_link_descriptions",
  "ad_creative_link_captions",
  "ad_snapshot_url",
  "publisher_platforms",
  "languages",
].join(",");

function versaoApi() {
  return process.env.META_API_VERSION || "v25.0";
}

function token() {
  const t = process.env.META_ACCESS_TOKEN;
  if (!t) {
    throw new Error(
      "META_ACCESS_TOKEN não definido. Gere um token com acesso à Biblioteca de Anúncios " +
        "(facebook.com/ads/library/api) e coloque no .env.local.",
    );
  }
  return t;
}

async function chamar(url) {
  const res = await fetch(url);
  const corpo = await res.json().catch(() => ({}));
  if (!res.ok || corpo.error) {
    const msg = corpo.error?.message || `HTTP ${res.status}`;
    throw new Error(`Biblioteca de Anúncios: ${msg}`);
  }
  return corpo;
}

/**
 * Busca anúncios por page IDs e/ou termos.
 * @param {{pageIds?: string[], termos?: string, pais?: string, status?: string,
 *          somenteVideo?: boolean, limite?: number}} filtro
 */
export async function buscarAnuncios(filtro) {
  const params = new URLSearchParams({
    access_token: token(),
    fields: CAMPOS,
    ad_reached_countries: JSON.stringify([filtro.pais || "BR"]),
    ad_active_status: filtro.status || "ACTIVE",
    ad_type: "ALL",
    limit: String(Math.min(filtro.limite || 25, 100)),
  });
  if (filtro.pageIds?.length) params.set("search_page_ids", JSON.stringify(filtro.pageIds));
  if (filtro.termos) params.set("search_terms", filtro.termos);
  if (filtro.somenteVideo) params.set("media_type", "VIDEO");

  const limite = filtro.limite || 25;
  let url = `https://graph.facebook.com/${versaoApi()}/ads_archive?${params}`;
  const anuncios = [];
  while (url && anuncios.length < limite) {
    const pagina = await chamar(url);
    anuncios.push(...(pagina.data || []));
    url = pagina.paging?.next;
  }
  return anuncios.slice(0, limite).map(normalizar);
}

/** Converte o retorno da API (ou da busca via MCP) num formato único. */
export function normalizar(bruto) {
  const inicio = paraData(bruto.ad_delivery_start_time);
  const fim = paraData(bruto.ad_delivery_stop_time);
  const referencia = fim || new Date();
  const diasNoAr = inicio ? Math.max(0, Math.round((referencia - inicio) / 86_400_000)) : null;
  return {
    id: String(bruto.id),
    pageId: bruto.page_id != null ? String(bruto.page_id) : null,
    pageName: bruto.page_name || "Desconhecido",
    inicio: inicio ? inicio.toISOString().slice(0, 10) : null,
    fim: fim ? fim.toISOString().slice(0, 10) : null,
    diasNoAr,
    textos: lista(bruto.ad_creative_bodies),
    titulos: lista(bruto.ad_creative_link_titles ?? bruto.ad_creative_link_title),
    descricoes: lista(bruto.ad_creative_link_descriptions),
    legendas: lista(bruto.ad_creative_link_captions),
    plataformas: lista(bruto.publisher_platforms),
    snapshotUrl: bruto.ad_snapshot_url || `https://www.facebook.com/ads/library/?id=${bruto.id}`,
  };
}

function lista(valor) {
  if (valor == null) return [];
  const arr = Array.isArray(valor) ? valor : [valor];
  return [...new Set(arr.map((v) => String(v).trim()).filter((v) => v && !/^[\s|]+$/.test(v)))];
}

function paraData(valor) {
  if (valor == null || valor === "") return null;
  // A API devolve ISO 8601; a busca via MCP devolve epoch em segundos.
  const d = typeof valor === "number" ? new Date(valor * 1000) : new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Agrupa resultados por página para descobrir quem são os anunciantes de um nicho. */
export function resumirAnunciantes(anuncios) {
  const mapa = new Map();
  for (const a of anuncios) {
    const chave = a.pageId || a.pageName;
    const atual = mapa.get(chave) || { pageId: a.pageId, pageName: a.pageName, anuncios: 0, maiorDiasNoAr: 0 };
    atual.anuncios += 1;
    atual.maiorDiasNoAr = Math.max(atual.maiorDiasNoAr, a.diasNoAr || 0);
    mapa.set(chave, atual);
  }
  return [...mapa.values()].sort((a, b) => b.anuncios - a.anuncios);
}

/** Converte links da Biblioteca (view_all_page_id=...) em alvos de busca. */
export function alvosDeUrls(urls) {
  const alvos = [];
  for (const u of urls) {
    const params = new URL(u).searchParams;
    const pageId = params.get("view_all_page_id");
    if (!pageId) continue;
    alvos.push({
      nome: `Página ${pageId}`,
      pageIds: [pageId],
      pais: params.get("country") && params.get("country") !== "ALL" ? params.get("country") : undefined,
      somenteVideo: params.get("media_type") === "video" ? true : undefined,
    });
  }
  return alvos;
}
