import snapshotData from "@/app/data/meta-snapshot.json";

type MetaAction = {
  action_type?: string;
  value?: string | number;
};

type MetaInsightRow = {
  date_start?: string;
  date_stop?: string;
  account_id?: string;
  account_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  adset_id?: string;
  adset_name?: string;
  ad_id?: string;
  ad_name?: string;
  spend?: string | number;
  impressions?: string | number;
  reach?: string | number;
  frequency?: string | number;
  clicks?: string | number;
  inline_link_clicks?: string | number;
  outbound_clicks?: MetaAction[];
  ctr?: string | number;
  cpc?: string | number;
  cpm?: string | number;
  actions?: MetaAction[];
  action_values?: MetaAction[];
  purchase_roas?: MetaAction[];
  cost_per_action_type?: MetaAction[];
  video_p25_watched_actions?: MetaAction[];
  video_p50_watched_actions?: MetaAction[];
  video_p75_watched_actions?: MetaAction[];
  video_p95_watched_actions?: MetaAction[];
  video_p100_watched_actions?: MetaAction[];
  video_avg_time_watched_actions?: MetaAction[];
  video_thruplay_watched_actions?: MetaAction[];
};

type MetaAd = {
  id?: string;
  name?: string;
  adset_id?: string;
  campaign_id?: string;
  status?: string;
  effective_status?: string;
  creative?: {
    id?: string;
    name?: string;
    thumbnail_url?: string;
    image_url?: string;
    video_id?: string;
    object_story_id?: string;
    effective_instagram_story_id?: string;
    effective_object_story_id?: string;
  };
  adset?: {
    id?: string;
    name?: string;
    status?: string;
    effective_status?: string;
  };
  campaign?: {
    id?: string;
    name?: string;
    objective?: string;
    status?: string;
    effective_status?: string;
  };
};

type MetaAdset = {
  id?: string;
  name?: string;
  status?: string;
  effective_status?: string;
  targeting?: Record<string, unknown>;
};

type MetaSnapshot = {
  generatedAt: string;
  source: string;
  apiVersion: string;
  dateRange: {
    since: string;
    until: string;
  };
  account: {
    id: string;
    name: string;
    account_status?: number;
    currency?: string;
    timezone_name?: string;
    amount_spent?: string;
  };
  raw: {
    insights: MetaInsightRow[];
    ads?: MetaAd[];
    adsets?: MetaAdset[];
    adsError?: string | null;
    adsetsError?: string | null;
  };
};

type RequestConfig = {
  accountId: string;
  since: string;
  until: string;
  apiVersion: string;
  compareSince?: string;
  compareUntil?: string;
};

export type MetricTotals = {
  id: string;
  name: string;
  secondary?: string;
  status?: string;
  thumbnail?: string;
  previewUrl?: string;
  campaignId?: string;
  campaignName?: string;
  adsetId?: string;
  adsetName?: string;
  creativeId?: string;
  storyId?: string;
  videoId?: string;
  objective?: string;
  audienceSummary?: string;
  spend: number;
  revenue: number;
  addToCartValue: number;
  checkoutValue: number;
  impressions: number;
  reach: number;
  clicks: number;
  linkClicks: number;
  outboundClicks: number;
  landingPageViews: number;
  contentViews: number;
  addToCart: number;
  checkouts: number;
  purchases: number;
  leads: number;
  videoViews: number;
  postEngagement: number;
  pageEngagement: number;
  postReactions: number;
  postSaves: number;
  comments: number;
  shares: number;
  thruplays: number;
  video25: number;
  video50: number;
  video75: number;
  video95: number;
  video100: number;
  avgWatchTime: number;
  ctr: number;
  cpc: number;
  cpm: number;
  roas: number;
  cpa: number;
  ticketMedio: number;
  costPerSession: number;
  visitToCartRate: number;
  cartToCheckoutRate: number;
  checkoutToPurchaseRate: number;
  purchaseRate: number;
};

const snapshot = snapshotData as MetaSnapshot;

function runtimeEnv(key: string) {
  return process.env[key];
}

const actionAliases = {
  landingPageView: ["landing_page_view", "omni_landing_page_view"],
  contentView: [
    "view_content",
    "onsite_web_view_content",
    "onsite_web_app_view_content",
    "offsite_conversion.fb_pixel_view_content",
    "omni_view_content",
  ],
  addToCart: [
    "add_to_cart",
    "onsite_web_add_to_cart",
    "onsite_web_app_add_to_cart",
    "offsite_conversion.fb_pixel_add_to_cart",
    "omni_add_to_cart",
  ],
  checkout: [
    "initiate_checkout",
    "onsite_web_initiate_checkout",
    "offsite_conversion.fb_pixel_initiate_checkout",
    "omni_initiated_checkout",
  ],
  purchase: [
    "purchase",
    "onsite_web_purchase",
    "onsite_web_app_purchase",
    "offsite_conversion.fb_pixel_purchase",
    "omni_purchase",
    "web_in_store_purchase",
  ],
  lead: ["lead", "onsite_web_lead", "offsite_conversion.fb_pixel_lead"],
  videoView: ["video_view"],
  linkClick: ["link_click"],
  outboundClick: ["outbound_click"],
  postEngagement: ["post_engagement"],
  pageEngagement: ["page_engagement"],
  postReaction: ["post_reaction"],
  postSave: ["onsite_conversion.post_save", "onsite_conversion.post_net_save"],
  comment: ["comment", "post_comment"],
  share: ["post", "share"],
};

function toNumber(value: unknown) {
  if (value === undefined || value === null || value === "") return 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function safeRate(numerator: number, denominator: number) {
  return denominator > 0 ? numerator / denominator : 0;
}

function maxAction(actions: MetaAction[] | undefined, aliases: string[]) {
  if (!actions?.length) return 0;
  const values = actions
    .filter((item) => item.action_type && aliases.includes(item.action_type))
    .map((item) => toNumber(item.value));
  return values.length ? Math.max(...values) : 0;
}

function maxAnyAction(actions: MetaAction[] | undefined) {
  if (!actions?.length) return 0;
  return Math.max(...actions.map((item) => toNumber(item.value)));
}

function rowMetrics(row: MetaInsightRow) {
  const spend = toNumber(row.spend);
  const impressions = toNumber(row.impressions);
  const clicks = toNumber(row.clicks);
  const linkClicks =
    toNumber(row.inline_link_clicks) || maxAction(row.actions, actionAliases.linkClick);
  const outboundClicks = maxAction(row.outbound_clicks, actionAliases.outboundClick);
  const landingPageViews = maxAction(row.actions, actionAliases.landingPageView);
  const contentViews = maxAction(row.actions, actionAliases.contentView);
  const addToCart = maxAction(row.actions, actionAliases.addToCart);
  const checkouts = maxAction(row.actions, actionAliases.checkout);
  const purchases = maxAction(row.actions, actionAliases.purchase);
  const leads = maxAction(row.actions, actionAliases.lead);
  const videoViews = maxAction(row.actions, actionAliases.videoView);
  const postEngagement = maxAction(row.actions, actionAliases.postEngagement);
  const pageEngagement = maxAction(row.actions, actionAliases.pageEngagement);
  const postReactions = maxAction(row.actions, actionAliases.postReaction);
  const postSaves = maxAction(row.actions, actionAliases.postSave);
  const comments = maxAction(row.actions, actionAliases.comment);
  const shares = maxAction(row.actions, actionAliases.share);
  const thruplays = maxAnyAction(row.video_thruplay_watched_actions);
  const video25 = maxAnyAction(row.video_p25_watched_actions);
  const video50 = maxAnyAction(row.video_p50_watched_actions);
  const video75 = maxAnyAction(row.video_p75_watched_actions);
  const video95 = maxAnyAction(row.video_p95_watched_actions);
  const video100 = maxAnyAction(row.video_p100_watched_actions);
  const avgWatchTime = maxAnyAction(row.video_avg_time_watched_actions);
  const revenue = maxAction(row.action_values, actionAliases.purchase);
  const addToCartValue = maxAction(row.action_values, actionAliases.addToCart);
  const checkoutValue = maxAction(row.action_values, actionAliases.checkout);

  return {
    spend,
    revenue,
    addToCartValue,
    checkoutValue,
    impressions,
    reach: toNumber(row.reach),
    clicks,
    linkClicks,
    outboundClicks,
    landingPageViews,
    contentViews,
    addToCart,
    checkouts,
    purchases,
    leads,
    videoViews,
    postEngagement,
    pageEngagement,
    postReactions,
    postSaves,
    comments,
    shares,
    thruplays,
    video25,
    video50,
    video75,
    video95,
    video100,
    avgWatchTime,
  };
}

function createTotals(id: string, name: string): MetricTotals {
  return {
    id,
    name,
    spend: 0,
    revenue: 0,
    addToCartValue: 0,
    checkoutValue: 0,
    impressions: 0,
    reach: 0,
    clicks: 0,
    linkClicks: 0,
    outboundClicks: 0,
    landingPageViews: 0,
    contentViews: 0,
    addToCart: 0,
    checkouts: 0,
    purchases: 0,
    leads: 0,
    videoViews: 0,
    postEngagement: 0,
    pageEngagement: 0,
    postReactions: 0,
    postSaves: 0,
    comments: 0,
    shares: 0,
    thruplays: 0,
    video25: 0,
    video50: 0,
    video75: 0,
    video95: 0,
    video100: 0,
    avgWatchTime: 0,
    ctr: 0,
    cpc: 0,
    cpm: 0,
    roas: 0,
    cpa: 0,
    ticketMedio: 0,
    costPerSession: 0,
    visitToCartRate: 0,
    cartToCheckoutRate: 0,
    checkoutToPurchaseRate: 0,
    purchaseRate: 0,
  };
}

function addMetrics(target: MetricTotals, metrics: ReturnType<typeof rowMetrics>) {
  target.spend += metrics.spend;
  target.revenue += metrics.revenue;
  target.addToCartValue += metrics.addToCartValue;
  target.checkoutValue += metrics.checkoutValue;
  target.impressions += metrics.impressions;
  target.reach += metrics.reach;
  target.clicks += metrics.clicks;
  target.linkClicks += metrics.linkClicks;
  target.outboundClicks += metrics.outboundClicks;
  target.landingPageViews += metrics.landingPageViews;
  target.contentViews += metrics.contentViews;
  target.addToCart += metrics.addToCart;
  target.checkouts += metrics.checkouts;
  target.purchases += metrics.purchases;
  target.leads += metrics.leads;
  target.videoViews += metrics.videoViews;
  target.postEngagement += metrics.postEngagement;
  target.pageEngagement += metrics.pageEngagement;
  target.postReactions += metrics.postReactions;
  target.postSaves += metrics.postSaves;
  target.comments += metrics.comments;
  target.shares += metrics.shares;
  target.thruplays += metrics.thruplays;
  target.video25 += metrics.video25;
  target.video50 += metrics.video50;
  target.video75 += metrics.video75;
  target.video95 += metrics.video95;
  target.video100 += metrics.video100;
  target.avgWatchTime = Math.max(target.avgWatchTime, metrics.avgWatchTime);
}

function finalizeTotals(total: MetricTotals): MetricTotals {
  total.ctr = safeRate(total.linkClicks || total.clicks, total.impressions);
  total.cpc = safeRate(total.spend, total.linkClicks || total.clicks);
  total.cpm = safeRate(total.spend * 1000, total.impressions);
  total.roas = safeRate(total.revenue, total.spend);
  total.cpa = safeRate(total.spend, total.purchases);
  total.ticketMedio = safeRate(total.revenue, total.purchases);
  total.costPerSession = safeRate(total.spend, total.landingPageViews);
  total.visitToCartRate = safeRate(total.addToCart, total.landingPageViews);
  total.cartToCheckoutRate = safeRate(total.checkouts, total.addToCart);
  total.checkoutToPurchaseRate = safeRate(total.purchases, total.checkouts);
  total.purchaseRate = safeRate(total.purchases, total.landingPageViews);
  return total;
}

function getDefaultRange() {
  const now = new Date();
  const until = now.toISOString().slice(0, 10);
  const since = `${until.slice(0, 8)}01`;
  return { since, until };
}

function cleanAccountId(value: string | null | undefined) {
  return (value || snapshot.account.id || "act_000000000000000").replace(/^act_/, "");
}

export function resolveRequestConfig(params: URLSearchParams): RequestConfig {
  const defaultRange = getDefaultRange();
  const accountFromEnv = runtimeEnv("META_AD_ACCOUNT_IDS")?.split(",")[0]?.trim();

  return {
    accountId: cleanAccountId(params.get("account") || accountFromEnv),
    since: params.get("since") || defaultRange.since,
    until: params.get("until") || defaultRange.until,
    apiVersion: runtimeEnv("META_API_VERSION") || "v25.0",
    compareSince: params.get("compareSince") || undefined,
    compareUntil: params.get("compareUntil") || undefined,
  };
}

async function graphGet<T>(
  apiVersion: string,
  token: string,
  path: string,
  params: Record<string, string>
): Promise<T> {
  const basePath = path ? `${apiVersion}/${path}` : apiVersion;
  const url = new URL(`https://graph.facebook.com/${basePath}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => ({}))) as {
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new Error(payload.error?.message || `Meta API ${response.status}`);
  }

  return payload as T;
}

async function graphPaged<T>(
  apiVersion: string,
  token: string,
  path: string,
  params: Record<string, string>
) {
  const firstUrl = new URL(`https://graph.facebook.com/${apiVersion}/${path}`);
  for (const [key, value] of Object.entries(params)) firstUrl.searchParams.set(key, value);

  const rows: T[] = [];
  let nextUrl = firstUrl.toString();
  let page = 0;

  while (nextUrl && page < 20) {
    const response = await fetch(nextUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => ({}))) as {
      data?: T[];
      paging?: { next?: string };
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new Error(payload.error?.message || `Meta API ${response.status}`);
    }

    if (Array.isArray(payload.data)) rows.push(...payload.data);
    nextUrl = payload.paging?.next || "";
    page += 1;
  }

  return rows;
}

async function graphIds<T>(
  apiVersion: string,
  token: string,
  ids: string[],
  fields: string
) {
  const rows: T[] = [];
  for (let index = 0; index < ids.length; index += 40) {
    const chunk = ids.slice(index, index + 40);
    const payload = await graphGet<Record<string, T>>(apiVersion, token, "", {
      ids: chunk.join(","),
      fields,
    });
    rows.push(...Object.values(payload));
  }
  return rows;
}

const insightFields = [
  "date_start",
  "date_stop",
  "account_id",
  "account_name",
  "campaign_id",
  "campaign_name",
  "adset_id",
  "adset_name",
  "ad_id",
  "ad_name",
  "spend",
  "impressions",
  "reach",
  "frequency",
  "clicks",
  "inline_link_clicks",
  "outbound_clicks",
  "ctr",
  "cpc",
  "cpm",
  "website_ctr",
  "actions",
  "action_values",
  "purchase_roas",
  "cost_per_action_type",
  "video_p25_watched_actions",
  "video_p50_watched_actions",
  "video_p75_watched_actions",
  "video_p95_watched_actions",
  "video_p100_watched_actions",
  "video_avg_time_watched_actions",
  "video_thruplay_watched_actions",
].join(",");

const adFields =
  "id,name,adset_id,campaign_id,status,effective_status,creative{id,name,thumbnail_url,image_url,video_id,object_story_id,effective_instagram_story_id,effective_object_story_id},campaign{id,name,objective,status,effective_status},adset{id,name,status,effective_status}";

async function fetchLiveSnapshot(
  config: RequestConfig,
  includeEntities = true
): Promise<MetaSnapshot> {
  const token = runtimeEnv("META_ACCESS_TOKEN");
  if (!token) throw new Error("META_ACCESS_TOKEN ausente.");

  const accountId = cleanAccountId(config.accountId);
  const timeRange = JSON.stringify({ since: config.since, until: config.until });

  const account = await graphGet<MetaSnapshot["account"]>(
    config.apiVersion,
    token,
    `act_${accountId}`,
    {
      fields: "id,name,account_status,currency,timezone_name,amount_spent",
    }
  );

  const insights = await graphPaged<MetaInsightRow>(
    config.apiVersion,
    token,
    `act_${accountId}/insights`,
    {
      fields: insightFields,
      level: "ad",
      time_increment: "1",
      time_range: timeRange,
      action_report_time: "conversion",
      limit: "500",
    }
  );

  const adIds = includeEntities
    ? ([...new Set(insights.map((row) => row.ad_id).filter(Boolean))] as string[])
    : [];
  const adsetIds = includeEntities
    ? ([...new Set(insights.map((row) => row.adset_id).filter(Boolean))] as string[])
    : [];

  let ads: MetaAd[] = [];
  let adsets: MetaAdset[] = [];
  let adsError: string | null = null;
  let adsetsError: string | null = null;

  if (includeEntities) try {
    ads = await graphIds<MetaAd>(config.apiVersion, token, adIds, adFields);
  } catch (error) {
    adsError = error instanceof Error ? error.message : "Erro ao buscar anuncios.";
  }

  if (includeEntities) try {
    adsets = await graphIds<MetaAdset>(
      config.apiVersion,
      token,
      adsetIds,
      "id,name,status,effective_status,targeting"
    );
  } catch (error) {
    adsetsError = error instanceof Error ? error.message : "Erro ao buscar publicos.";
  }

  return {
    generatedAt: new Date().toISOString(),
    source: "meta_api_live",
    apiVersion: config.apiVersion,
    dateRange: { since: config.since, until: config.until },
    account,
    raw: { insights, ads, adsets, adsError, adsetsError },
  };
}

function filterRows(rows: MetaInsightRow[], since: string, until: string) {
  return rows.filter((row) => {
    const date = row.date_start || "";
    return date >= since && date <= until;
  });
}

function groupRows(
  rows: MetaInsightRow[],
  getKey: (row: MetaInsightRow) => { id: string; name: string; secondary?: string }
) {
  const map = new Map<string, MetricTotals>();

  for (const row of rows) {
    const key = getKey(row);
    const id = key.id || key.name || "sem-id";
    const current = map.get(id) || createTotals(id, key.name || "Sem nome");
    current.secondary ||= key.secondary;
    addMetrics(current, rowMetrics(row));
    map.set(id, current);
  }

  return [...map.values()].map(finalizeTotals);
}

function summarizeTargeting(targeting: Record<string, unknown> | undefined) {
  if (!targeting) return "Sem detalhamento de publico";
  const parts: string[] = [];
  const ageMin = targeting.age_min;
  const ageMax = targeting.age_max;
  if (ageMin || ageMax) parts.push(`${ageMin || "?"}-${ageMax || "?"} anos`);

  const genders = Array.isArray(targeting.genders) ? targeting.genders : [];
  if (genders.length) {
    parts.push(
      genders
        .map((gender) => (gender === 1 ? "homens" : gender === 2 ? "mulheres" : "genero"))
        .join(", ")
    );
  }

  const geo = targeting.geo_locations as
    | { countries?: string[]; regions?: { name?: string }[]; cities?: { name?: string }[] }
    | undefined;
  const regions = geo?.regions?.map((region) => region.name).filter(Boolean) || [];
  const cities = geo?.cities?.map((city) => city.name).filter(Boolean) || [];
  if (regions.length) parts.push(regions.slice(0, 3).join(", "));
  else if (cities.length) parts.push(cities.slice(0, 3).join(", "));
  else if (geo?.countries?.length) parts.push(geo.countries.join(", "));

  const customAudiences = targeting.custom_audiences as { name?: string }[] | undefined;
  if (customAudiences?.length) {
    parts.push(customAudiences.slice(0, 2).map((item) => item.name).filter(Boolean).join(", "));
  }

  const flexible = targeting.flexible_spec as
    | { interests?: { name?: string }[]; behaviors?: { name?: string }[] }[]
    | undefined;
  const interests = flexible
    ?.flatMap((item) => [...(item.interests || []), ...(item.behaviors || [])])
    .map((item) => item.name)
    .filter(Boolean);
  if (interests?.length) parts.push(interests.slice(0, 3).join(", "));

  return parts.filter(Boolean).join(" | ") || "Advantage ou amplo";
}

function storyPreviewUrl(storyId: string | undefined) {
  if (!storyId) return undefined;
  const [pageId, postId] = storyId.split("_");
  if (!pageId || !postId) return undefined;
  return `https://www.facebook.com/${pageId}/posts/${postId}`;
}

function enhanceThumbnailUrl(url: string | undefined) {
  if (!url) return undefined;
  return url
    .replace(/p\d+x\d+_q\d+/i, "p320x320_q90")
    .replace(/s\d+x\d+/i, "s320x320");
}

function daysBetweenInclusive(since: string, until: string) {
  const start = new Date(`${since}T00:00:00`);
  const end = new Date(`${until}T00:00:00`);
  const diff = end.getTime() - start.getTime();
  return Math.max(1, Math.round(diff / 86400000) + 1);
}

function daysInMonth(date: string) {
  const [year, month] = date.split("-").map(Number);
  return new Date(year, month, 0).getDate();
}

function buildInsights(total: MetricTotals, campaigns: MetricTotals[], adsets: MetricTotals[]) {
  const strongestCampaign = campaigns
    .filter((item) => item.spend > 0)
    .sort((a, b) => b.roas - a.roas || b.revenue - a.revenue)[0];
  const strongestAudience = adsets
    .filter((item) => item.spend > 0)
    .sort((a, b) => b.roas - a.roas || b.purchases - a.purchases)[0];

  const stages = [
    { label: "Visita para carrinho", value: total.visitToCartRate },
    { label: "Carrinho para checkout", value: total.cartToCheckoutRate },
    { label: "Checkout para compra", value: total.checkoutToPurchaseRate },
  ].filter((stage) => stage.value > 0);
  const bottleneck = stages.sort((a, b) => a.value - b.value)[0];

  return [
    strongestCampaign
      ? `Campanha com maior ROAS: ${strongestCampaign.name} (${strongestCampaign.roas.toFixed(
          2
        )}x).`
      : "Sem campanha com receita atribuida no periodo.",
    strongestAudience
      ? `Publico/adset mais eficiente: ${strongestAudience.name} com ${strongestAudience.purchases.toFixed(
          0
        )} compras.`
      : "Sem publico com compra atribuida no periodo.",
    bottleneck
      ? `Gargalo principal do funil atribuido: ${bottleneck.label} (${(
          bottleneck.value * 100
        ).toFixed(1)}%).`
      : "Funil sem volume suficiente para apontar gargalo.",
    "Custo por sessao usa Landing Page View do Meta; plugar GA4/ecommerce deixa a leitura de sessao real.",
  ];
}

function transform(snapshotInput: MetaSnapshot, mode: "live" | "snapshot", requested: RequestConfig) {
  const activeRange = mode === "snapshot" ? snapshotInput.dateRange : requested;
  const rows = filterRows(
    snapshotInput.raw.insights || [],
    activeRange.since,
    activeRange.until
  );
  const all = rows.reduce((total, row) => {
    addMetrics(total, rowMetrics(row));
    return total;
  }, createTotals(snapshotInput.account.id, snapshotInput.account.name));
  finalizeTotals(all);

  const adsById = new Map((snapshotInput.raw.ads || []).map((ad) => [ad.id, ad]));
  const adsetsById = new Map((snapshotInput.raw.adsets || []).map((adset) => [adset.id, adset]));

  const campaigns = groupRows(rows, (row) => ({
    id: row.campaign_id || row.campaign_name || "campanha",
    name: row.campaign_name || "Campanha sem nome",
  }))
    .map((campaign) => {
      const ad = [...adsById.values()].find((item) => item.campaign_id === campaign.id);
      campaign.campaignId = campaign.id;
      campaign.campaignName = campaign.name;
      campaign.objective = ad?.campaign?.objective;
      campaign.status = ad?.campaign?.effective_status || ad?.campaign?.status;
      return campaign;
    })
    .sort((a, b) => b.spend - a.spend);

  const adsets = groupRows(rows, (row) => ({
    id: row.adset_id || row.adset_name || "publico",
    name: row.adset_name || "Publico sem nome",
    secondary: row.campaign_name,
  }))
    .map((adset) => {
      const meta = adsetsById.get(adset.id);
      adset.adsetId = adset.id;
      adset.adsetName = adset.name;
      adset.campaignName = adset.secondary;
      adset.status = meta?.effective_status || meta?.status;
      adset.audienceSummary = summarizeTargeting(meta?.targeting);
      return adset;
    })
    .sort((a, b) => b.spend - a.spend);

  const creatives = groupRows(rows, (row) => ({
    id: row.ad_id || row.ad_name || "criativo",
    name: row.ad_name || "Criativo sem nome",
    secondary: row.adset_name,
  }))
    .map((creative) => {
      const meta = adsById.get(creative.id);
      const storyId =
        meta?.creative?.effective_object_story_id || meta?.creative?.object_story_id;
      creative.status = meta?.effective_status || meta?.status;
      creative.thumbnail =
        meta?.creative?.image_url ||
        enhanceThumbnailUrl(meta?.creative?.thumbnail_url);
      creative.objective = meta?.campaign?.objective;
      creative.campaignId = meta?.campaign_id;
      creative.campaignName = meta?.campaign?.name;
      creative.adsetId = meta?.adset_id;
      creative.adsetName = meta?.adset?.name || creative.secondary;
      creative.creativeId = meta?.creative?.id;
      creative.storyId = storyId;
      creative.videoId = meta?.creative?.video_id;
      creative.previewUrl = storyPreviewUrl(storyId);
      return creative;
    })
    .sort((a, b) => b.purchases - a.purchases || b.roas - a.roas || b.spend - a.spend);

  const timeline = groupRows(rows, (row) => ({
    id: row.date_start || "data",
    name: row.date_start || "Sem data",
  })).sort((a, b) => a.id.localeCompare(b.id));

  const daysElapsed = daysBetweenInclusive(activeRange.since, activeRange.until);
  const monthDays = daysInMonth(activeRange.until);
  const projectedSpend = safeRate(all.spend, daysElapsed) * monthDays;

  return {
    status: {
      mode,
      generatedAt: snapshotInput.generatedAt,
      source: snapshotInput.source,
      apiVersion: snapshotInput.apiVersion,
      account: snapshotInput.account,
      dateRange: activeRange,
      rows: rows.length,
      warnings: [
        snapshotInput.raw.adsError,
        snapshotInput.raw.adsetsError,
        mode === "snapshot"
          ? "Exibindo fotografia local porque o token nao esta salvo no projeto."
          : null,
      ].filter(Boolean),
    },
    overview: all,
    investment: {
      daysElapsed,
      monthDays,
      dailyAverage: safeRate(all.spend, daysElapsed),
      projectedSpend,
      remainingMonthDays: Math.max(0, monthDays - daysElapsed),
    },
    funnel: [
      {
        key: "impressions",
        label: "Impressoes",
        value: all.impressions,
        source: "Meta Ads",
        rateFromPrevious: 1,
      },
      {
        key: "linkClicks",
        label: "Cliques no link",
        value: all.linkClicks,
        source: "Meta Ads",
        rateFromPrevious: safeRate(all.linkClicks, all.impressions),
      },
      {
        key: "landingPageViews",
        label: "Visitas LPV",
        value: all.landingPageViews,
        source: "Meta Pixel",
        rateFromPrevious: safeRate(all.landingPageViews, all.linkClicks),
      },
      {
        key: "addToCart",
        label: "Carrinhos",
        value: all.addToCart,
        source: "Meta Pixel/CAPI",
        rateFromPrevious: safeRate(all.addToCart, all.landingPageViews),
      },
      {
        key: "checkouts",
        label: "Checkouts",
        value: all.checkouts,
        source: "Meta Pixel/CAPI",
        rateFromPrevious: safeRate(all.checkouts, all.addToCart),
      },
      {
        key: "purchases",
        label: "Compras",
        value: all.purchases,
        source: "Meta Pixel/CAPI",
        rateFromPrevious: safeRate(all.purchases, all.checkouts),
      },
    ],
    campaigns,
    adsets,
    creatives,
    timeline,
    insights: buildInsights(all, campaigns, adsets),
  };
}

export async function buildDashboardData(config: RequestConfig) {
  async function buildComparison(mode: "live" | "snapshot") {
    if (!config.compareSince || !config.compareUntil) return null;
    const compareConfig = {
      ...config,
      since: config.compareSince,
      until: config.compareUntil,
      compareSince: undefined,
      compareUntil: undefined,
    };
    if (mode === "live") {
      const comparisonSnapshot = await fetchLiveSnapshot(compareConfig, false);
      const comparison = transform(comparisonSnapshot, "live", compareConfig);
      return {
        dateRange: comparison.status.dateRange,
        overview: comparison.overview,
      };
    }
    const comparison = transform(snapshot, "snapshot", compareConfig);
    return {
      dateRange: comparison.status.dateRange,
      overview: comparison.overview,
    };
  }

  if (runtimeEnv("META_ACCESS_TOKEN")) {
    try {
      const liveSnapshot = await fetchLiveSnapshot(config);
      const data = transform(liveSnapshot, "live", config);
      return {
        ...data,
        comparison: await buildComparison("live"),
      };
    } catch (error) {
      const fallback = transform(snapshot, "snapshot", config);
      return {
        ...fallback,
        comparison: await buildComparison("snapshot"),
        status: {
          ...fallback.status,
          warnings: [
            ...fallback.status.warnings,
            error instanceof Error ? `Falha no live: ${error.message}` : "Falha no live.",
          ],
        },
      };
    }
  }

  const data = transform(snapshot, "snapshot", config);
  return {
    ...data,
    comparison: await buildComparison("snapshot"),
  };
}

export const MAX_CREATIVE_RANGE_DAYS = 186;

export type CreativeAsset = MetricTotals & {
  mediaType: "video" | "image" | "other";
  adCount: number;
  adIds: string[];
  campaignNames: string[];
  adsetNames: string[];
  nameVariants: string[];
};

export type CreativeConfig = {
  accountId: string;
  since: string;
  until: string;
  apiVersion: string;
};

function shiftIsoDate(date: string, days: number) {
  const parsed = new Date(`${date}T00:00:00`);
  parsed.setDate(parsed.getDate() + days);
  return parsed.toISOString().slice(0, 10);
}

// Duplicating an ad in Meta Ads Manager keeps the creative asset but often
// mints a new creative id and appends a "Copia"/"Copy" suffix to the ad name,
// so the raw name (minus that suffix) is the only stable way to recognize reuse.
function normalizeAdName(name: string | undefined) {
  const raw = (name || "").trim();
  if (!raw) return "";
  return raw
    .replace(/(\s*[-–—]\s*c[oó]pia(\s*\d+)?)+$/gi, "")
    .replace(/\s*\(c[oó]pia(\s*\d+)?\)$/gi, "")
    .replace(/\s+c[oó]pia(\s*\d+)?$/gi, "")
    .replace(/\s+copy(\s*\d+)?$/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function detectMediaType(ad: MetaAd | undefined): "video" | "image" | "other" {
  if (!ad?.creative) return "other";
  if (ad.creative.video_id) return "video";
  if (ad.creative.image_url || ad.creative.thumbnail_url) return "image";
  return "other";
}

export function resolveCreativeConfig(params: URLSearchParams): CreativeConfig {
  const accountFromEnv = runtimeEnv("META_AD_ACCOUNT_IDS")?.split(",")[0]?.trim();
  const until = params.get("until") || new Date().toISOString().slice(0, 10);
  const requestedSince = params.get("since") || shiftIsoDate(until, -29);
  const earliestAllowed = shiftIsoDate(until, -(MAX_CREATIVE_RANGE_DAYS - 1));
  const since = requestedSince < earliestAllowed ? earliestAllowed : requestedSince;

  return {
    accountId: cleanAccountId(params.get("account") || accountFromEnv),
    since,
    until,
    apiVersion: runtimeEnv("META_API_VERSION") || "v25.0",
  };
}

async function fetchCreativeSnapshot(config: CreativeConfig): Promise<MetaSnapshot> {
  const token = runtimeEnv("META_ACCESS_TOKEN");
  if (!token) throw new Error("META_ACCESS_TOKEN ausente.");

  const accountId = cleanAccountId(config.accountId);
  const timeRange = JSON.stringify({ since: config.since, until: config.until });

  const account = await graphGet<MetaSnapshot["account"]>(
    config.apiVersion,
    token,
    `act_${accountId}`,
    {
      fields: "id,name,account_status,currency,timezone_name,amount_spent",
    }
  );

  // No time_increment: one aggregated row per ad across the whole window,
  // which keeps a 6-month pull light enough for a single request/response cycle.
  const insights = await graphPaged<MetaInsightRow>(
    config.apiVersion,
    token,
    `act_${accountId}/insights`,
    {
      fields: insightFields,
      level: "ad",
      time_range: timeRange,
      action_report_time: "conversion",
      limit: "500",
    }
  );

  const adIds = [...new Set(insights.map((row) => row.ad_id).filter(Boolean))] as string[];

  let ads: MetaAd[] = [];
  let adsError: string | null = null;
  try {
    ads = await graphIds<MetaAd>(config.apiVersion, token, adIds, adFields);
  } catch (error) {
    adsError = error instanceof Error ? error.message : "Erro ao buscar anuncios.";
  }

  return {
    generatedAt: new Date().toISOString(),
    source: "meta_api_live",
    apiVersion: config.apiVersion,
    dateRange: { since: config.since, until: config.until },
    account,
    raw: { insights, ads, adsets: [], adsError, adsetsError: null },
  };
}

function groupByAdName(snapshotInput: MetaSnapshot) {
  const adsById = new Map((snapshotInput.raw.ads || []).map((ad) => [ad.id, ad]));

  type MutableGroup = CreativeAsset & {
    adIdSet: Set<string>;
    campaignSet: Map<string, string>;
    adsetSet: Map<string, string>;
    nameVariantSet: Set<string>;
  };

  const groups = new Map<string, MutableGroup>();

  for (const row of snapshotInput.raw.insights || []) {
    const ad = row.ad_id ? adsById.get(row.ad_id) : undefined;
    const rawName = (row.ad_name || ad?.name || "Anuncio sem nome").trim();
    const normalized = normalizeAdName(rawName) || rawName;
    const key = normalized.toLowerCase();

    let group = groups.get(key);
    if (!group) {
      group = {
        ...createTotals(key, normalized),
        mediaType: "other",
        adCount: 0,
        adIds: [],
        campaignNames: [],
        adsetNames: [],
        nameVariants: [],
        adIdSet: new Set(),
        campaignSet: new Map(),
        adsetSet: new Map(),
        nameVariantSet: new Set(),
      };
      groups.set(key, group);
    }

    addMetrics(group, rowMetrics(row));
    group.nameVariantSet.add(rawName);
    if (row.ad_id) group.adIdSet.add(row.ad_id);

    const mediaType = detectMediaType(ad);
    if (group.mediaType === "other" || (group.mediaType === "image" && mediaType === "video")) {
      group.mediaType = mediaType;
    }

    if (!group.thumbnail) {
      group.thumbnail = ad?.creative?.image_url || enhanceThumbnailUrl(ad?.creative?.thumbnail_url);
    }
    if (!group.videoId) group.videoId = ad?.creative?.video_id;
    if (!group.creativeId) group.creativeId = ad?.creative?.id;
    if (!group.storyId) {
      group.storyId = ad?.creative?.effective_object_story_id || ad?.creative?.object_story_id;
    }
    if (!group.previewUrl && group.storyId) group.previewUrl = storyPreviewUrl(group.storyId);

    const campaignId = ad?.campaign_id || ad?.campaign?.name;
    if (campaignId && ad?.campaign?.name) group.campaignSet.set(campaignId, ad.campaign.name);
    const adsetId = ad?.adset_id || ad?.adset?.name;
    if (adsetId && ad?.adset?.name) group.adsetSet.set(adsetId, ad.adset.name);

    const status = ad?.effective_status || ad?.status;
    if (status === "ACTIVE") group.status = "ACTIVE";
    else if (!group.status) group.status = status;
  }

  return [...groups.values()].map((group) => {
    finalizeTotals(group);
    group.adIds = [...group.adIdSet];
    group.adCount = group.adIdSet.size;
    group.campaignNames = [...group.campaignSet.values()];
    group.adsetNames = [...group.adsetSet.values()];
    group.nameVariants = [...group.nameVariantSet];
    group.campaignName = group.campaignNames[0];
    group.adsetName = group.adsetNames[0];
    group.secondary =
      group.campaignNames.length > 1
        ? `${group.campaignNames.length} campanhas`
        : group.campaignNames[0];
    const clean: Partial<MutableGroup> = { ...group };
    delete clean.adIdSet;
    delete clean.campaignSet;
    delete clean.adsetSet;
    delete clean.nameVariantSet;
    return clean as CreativeAsset;
  });
}

function sortCreatives(rows: CreativeAsset[]) {
  return rows.sort(
    (a, b) => b.purchases - a.purchases || b.roas - a.roas || b.spend - a.spend
  );
}

export async function buildCreativeLibrary(config: CreativeConfig) {
  let mode: "live" | "snapshot" = "snapshot";
  let snapshotInput = snapshot;
  let activeRange = snapshot.dateRange;
  let liveError: string | null = null;

  if (runtimeEnv("META_ACCESS_TOKEN")) {
    try {
      snapshotInput = await fetchCreativeSnapshot(config);
      mode = "live";
      activeRange = { since: config.since, until: config.until };
    } catch (error) {
      liveError = error instanceof Error ? `Falha no live: ${error.message}` : "Falha no live.";
    }
  }

  const all = groupByAdName(snapshotInput);
  const videos = sortCreatives(all.filter((item) => item.mediaType === "video"));
  const images = sortCreatives(all.filter((item) => item.mediaType === "image"));
  const other = sortCreatives(all.filter((item) => item.mediaType === "other"));

  return {
    status: {
      mode,
      generatedAt: snapshotInput.generatedAt,
      source: snapshotInput.source,
      apiVersion: snapshotInput.apiVersion,
      account: snapshotInput.account,
      dateRange: activeRange,
      maxRangeDays: MAX_CREATIVE_RANGE_DAYS,
      warnings: [
        snapshotInput.raw.adsError,
        mode === "snapshot"
          ? "Exibindo fotografia local porque o token nao esta salvo no projeto."
          : null,
        liveError,
      ].filter(Boolean) as string[],
    },
    videos,
    images,
    other,
  };
}

export async function fetchAdPreview(adId: string) {
  const token = runtimeEnv("META_ACCESS_TOKEN");
  const apiVersion = runtimeEnv("META_API_VERSION") || "v25.0";
  if (!token) throw new Error("META_ACCESS_TOKEN ausente.");
  const payload = await graphGet<{ data?: { body?: string }[] }>(
    apiVersion,
    token,
    `${adId}/previews`,
    {
      ad_format: "DESKTOP_FEED_STANDARD",
    }
  );
  const body = payload.data?.[0]?.body;
  if (!body) throw new Error("Previa indisponivel para este anuncio.");
  return body;
}
