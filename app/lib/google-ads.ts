import { googleAccounts } from "@/app/lib/accounts";
import {
  getDefaultRange,
  transform,
  type MetaAction,
  type MetaAd,
  type MetaInsightRow,
  type MetaSnapshot,
  type RequestConfig,
} from "@/app/lib/meta";

type GoogleRow = {
  segments?: { date?: string; conversionActionCategory?: string };
  customer?: {
    id?: string;
    descriptiveName?: string;
    currencyCode?: string;
    timeZone?: string;
  };
  campaign?: { id?: string; name?: string; status?: string; advertisingChannelType?: string };
  adGroup?: { id?: string; name?: string; status?: string };
  adGroupAd?: {
    status?: string;
    ad?: {
      id?: string;
      name?: string;
      type?: string;
      finalUrls?: string[];
      responsiveSearchAd?: { headlines?: { text?: string }[] };
      imageAd?: { imageUrl?: string };
    };
  };
  metrics?: {
    costMicros?: string | number;
    impressions?: string | number;
    clicks?: string | number;
    conversions?: string | number;
    conversionsValue?: string | number;
    allConversions?: string | number;
    allConversionsValue?: string | number;
  };
};

type Level = "campaign" | "ad_group" | "ad_group_ad";

function runtimeEnv(key: string) {
  return process.env[key];
}

function toNumber(value: unknown) {
  if (value === undefined || value === null || value === "") return 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

// Categorias de conversao do Google mapeadas para os action_type que o dashboard ja entende.
const categoryToAction: Record<string, string> = {
  ADD_TO_CART: "add_to_cart",
  BEGIN_CHECKOUT: "initiate_checkout",
  PAGE_VIEW: "landing_page_view",
  LEAD: "lead",
  SUBMIT_LEAD_FORM: "lead",
};

const statusMap: Record<string, string> = {
  ENABLED: "ACTIVE",
  PAUSED: "PAUSED",
  REMOVED: "DELETED",
};

function validDate(value: string | null) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

export function resolveGoogleConfig(params: URLSearchParams): RequestConfig {
  const defaultRange = getDefaultRange();
  const configured = googleAccounts();
  const requested = params.get("account")?.replace(/-/g, "");
  const accountId =
    configured.find((account) => account.id === requested)?.id || configured[0]?.id || "";

  return {
    accountId,
    since: validDate(params.get("since")) || defaultRange.since,
    until: validDate(params.get("until")) || defaultRange.until,
    apiVersion: runtimeEnv("GOOGLE_ADS_API_VERSION") || "v25",
    compareSince: validDate(params.get("compareSince")),
    compareUntil: validDate(params.get("compareUntil")),
  };
}

function missingCredentials() {
  return [
    "GOOGLE_ADS_DEVELOPER_TOKEN",
    "GOOGLE_ADS_CLIENT_ID",
    "GOOGLE_ADS_CLIENT_SECRET",
    "GOOGLE_ADS_REFRESH_TOKEN",
  ].filter((key) => !runtimeEnv(key));
}

async function fetchAccessToken() {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: runtimeEnv("GOOGLE_ADS_CLIENT_ID") || "",
      client_secret: runtimeEnv("GOOGLE_ADS_CLIENT_SECRET") || "",
      refresh_token: runtimeEnv("GOOGLE_ADS_REFRESH_TOKEN") || "",
    }),
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    error_description?: string;
    error?: string;
  };
  if (!response.ok || !payload.access_token) {
    throw new Error(
      `OAuth Google: ${payload.error_description || payload.error || response.status}`
    );
  }
  return payload.access_token;
}

async function searchStream(
  config: RequestConfig,
  accessToken: string,
  query: string
): Promise<GoogleRow[]> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "developer-token": runtimeEnv("GOOGLE_ADS_DEVELOPER_TOKEN") || "",
    "Content-Type": "application/json",
  };
  const loginCustomerId = runtimeEnv("GOOGLE_ADS_LOGIN_CUSTOMER_ID")?.replace(/-/g, "");
  if (loginCustomerId) headers["login-customer-id"] = loginCustomerId;

  const response = await fetch(
    `https://googleads.googleapis.com/${config.apiVersion}/customers/${config.accountId}/googleAds:searchStream`,
    { method: "POST", headers, body: JSON.stringify({ query }), cache: "no-store" }
  );
  type ApiError = { message?: string; details?: { errors?: { message?: string }[] }[] };
  const payload = (await response.json().catch(() => null)) as
    | { results?: GoogleRow[]; error?: ApiError }[]
    | { error?: ApiError }
    | null;

  if (!response.ok) {
    const error: ApiError | undefined = Array.isArray(payload)
      ? payload[0]?.error
      : payload?.error;
    const detail = error?.details?.[0]?.errors?.[0]?.message;
    throw new Error(detail || error?.message || `Google Ads API ${response.status}`);
  }

  return Array.isArray(payload) ? payload.flatMap((batch) => batch.results || []) : [];
}

const metricFields =
  "metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value";

const levelFields: Record<Level, string> = {
  campaign: "campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type",
  ad_group: "campaign.id, campaign.name, ad_group.id, ad_group.name, ad_group.status",
  ad_group_ad:
    "campaign.id, campaign.name, ad_group.id, ad_group.name, ad_group_ad.status, ad_group_ad.ad.id, ad_group_ad.ad.name, ad_group_ad.ad.type, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.image_ad.image_url",
};

const levelIds: Record<Level, string> = {
  campaign: "campaign.id",
  ad_group: "campaign.id, ad_group.id",
  ad_group_ad: "campaign.id, ad_group.id, ad_group_ad.ad.id",
};

function entityKey(row: GoogleRow) {
  return [
    row.segments?.date,
    row.campaign?.id,
    row.adGroup?.id,
    row.adGroupAd?.ad?.id,
  ].join("|");
}

function adName(row: GoogleRow) {
  const ad = row.adGroupAd?.ad;
  const headline = ad?.responsiveSearchAd?.headlines?.find((item) => item.text)?.text;
  return ad?.name || headline || `${ad?.type || "Anuncio"} ${ad?.id || ""}`.trim();
}

async function fetchLevel(
  config: RequestConfig,
  accessToken: string,
  level: Level,
  range: string
): Promise<MetaInsightRow[]> {
  const [rows, categoryRows] = await Promise.all([
    searchStream(
      config,
      accessToken,
      `SELECT segments.date, ${levelFields[level]}, ${metricFields} FROM ${level} WHERE ${range}`
    ),
    searchStream(
      config,
      accessToken,
      `SELECT segments.date, ${levelIds[level]}, segments.conversion_action_category, metrics.all_conversions, metrics.all_conversions_value FROM ${level} WHERE ${range} AND metrics.all_conversions > 0`
    ),
  ]);

  const categoryActions = new Map<string, { actions: MetaAction[]; values: MetaAction[] }>();
  for (const row of categoryRows) {
    const actionType = categoryToAction[row.segments?.conversionActionCategory || ""];
    if (!actionType) continue;
    const key = entityKey(row);
    const current = categoryActions.get(key) || { actions: [], values: [] };
    const add = (list: MetaAction[], value: number) => {
      const existing = list.find((item) => item.action_type === actionType);
      if (existing) existing.value = toNumber(existing.value) + value;
      else list.push({ action_type: actionType, value });
    };
    add(current.actions, toNumber(row.metrics?.allConversions));
    add(current.values, toNumber(row.metrics?.allConversionsValue));
    categoryActions.set(key, current);
  }

  return rows.map((row) => {
    const extra = categoryActions.get(entityKey(row));
    const clicks = toNumber(row.metrics?.clicks);
    return {
      date_start: row.segments?.date,
      date_stop: row.segments?.date,
      account_id: config.accountId,
      campaign_id: row.campaign?.id,
      campaign_name: row.campaign?.name,
      adset_id: row.adGroup?.id,
      adset_name: row.adGroup?.name,
      ad_id: row.adGroupAd?.ad?.id,
      ad_name: level === "ad_group_ad" ? adName(row) : undefined,
      spend: toNumber(row.metrics?.costMicros) / 1_000_000,
      impressions: row.metrics?.impressions,
      clicks,
      inline_link_clicks: clicks,
      actions: [
        { action_type: "purchase", value: toNumber(row.metrics?.conversions) },
        ...(extra?.actions || []),
      ],
      action_values: [
        { action_type: "purchase", value: toNumber(row.metrics?.conversionsValue) },
        ...(extra?.values || []),
      ],
    };
  });
}

async function fetchGoogleSnapshot(
  config: RequestConfig,
  includeEntities = true
): Promise<MetaSnapshot> {
  const accessToken = await fetchAccessToken();
  const range = `segments.date BETWEEN '${config.since}' AND '${config.until}'`;

  const [customerRows, insights, adsetInsights, adInsights, campaignRows, adRows] =
    await Promise.all([
      searchStream(
        config,
        accessToken,
        "SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.time_zone FROM customer LIMIT 1"
      ),
      fetchLevel(config, accessToken, "campaign", range),
      includeEntities ? fetchLevel(config, accessToken, "ad_group", range) : Promise.resolve([]),
      includeEntities ? fetchLevel(config, accessToken, "ad_group_ad", range) : Promise.resolve([]),
      includeEntities
        ? searchStream(
            config,
            accessToken,
            `SELECT ${levelFields.campaign} FROM campaign WHERE campaign.status != 'REMOVED'`
          )
        : Promise.resolve([]),
      includeEntities
        ? searchStream(
            config,
            accessToken,
            `SELECT ${levelFields.ad_group_ad} FROM ad_group_ad WHERE ${range} AND metrics.impressions > 0`
          )
        : Promise.resolve([]),
    ]);

  const customer = customerRows[0]?.customer;
  const campaignsById = new Map(campaignRows.map((row) => [row.campaign?.id, row.campaign]));

  // O transform le status/objetivo das campanhas a partir dos anuncios; para campanhas sem
  // anuncio (ex.: Performance Max) criamos uma entrada sintetica so com a campanha.
  const ads: MetaAd[] = adRows.map((row) => ({
    id: row.adGroupAd?.ad?.id,
    name: adName(row),
    adset_id: row.adGroup?.id,
    campaign_id: row.campaign?.id,
    status: statusMap[row.adGroupAd?.status || ""] || row.adGroupAd?.status,
    effective_status: statusMap[row.adGroupAd?.status || ""] || row.adGroupAd?.status,
    creative: {
      id: row.adGroupAd?.ad?.id,
      name: row.adGroupAd?.ad?.type,
      image_url: row.adGroupAd?.ad?.imageAd?.imageUrl,
    },
    adset: { id: row.adGroup?.id, name: row.adGroup?.name },
    campaign: {
      id: row.campaign?.id,
      name: row.campaign?.name,
      objective: campaignsById.get(row.campaign?.id)?.advertisingChannelType,
      status: statusMap[campaignsById.get(row.campaign?.id)?.status || ""],
    },
  }));
  for (const campaign of campaignsById.values()) {
    if (!campaign?.id || ads.some((ad) => ad.campaign_id === campaign.id)) continue;
    ads.push({
      id: `campaign-${campaign.id}`,
      campaign_id: campaign.id,
      campaign: {
        id: campaign.id,
        name: campaign.name,
        objective: campaign.advertisingChannelType,
        status: statusMap[campaign.status || ""],
      },
    });
  }

  return {
    platform: "google",
    generatedAt: new Date().toISOString(),
    source: "google_ads_api_live",
    apiVersion: `Google Ads ${config.apiVersion}`,
    dateRange: { since: config.since, until: config.until },
    account: {
      id: customer?.id || config.accountId,
      name:
        googleAccounts().find((account) => account.id === config.accountId)?.label ||
        customer?.descriptiveName ||
        config.accountId,
      currency: customer?.currencyCode,
      timezone_name: customer?.timeZone,
    },
    raw: { insights, adsetInsights, adInsights, ads, adsets: [] },
  };
}

function emptySnapshot(config: RequestConfig): MetaSnapshot {
  return {
    platform: "google",
    generatedAt: new Date().toISOString(),
    source: "google_ads_sem_conexao",
    apiVersion: `Google Ads ${config.apiVersion}`,
    dateRange: { since: config.since, until: config.until },
    account: {
      id: config.accountId || "google",
      name:
        googleAccounts().find((account) => account.id === config.accountId)?.label ||
        "Google Ads",
      currency: "BRL",
      timezone_name: "America/Sao_Paulo",
    },
    raw: { insights: [], ads: [], adsets: [] },
  };
}

export async function buildGoogleDashboardData(config: RequestConfig) {
  const missing = missingCredentials();
  if (!config.accountId) missing.push("GOOGLE_ADS_CUSTOMER_IDS");

  if (missing.length) {
    const data = transform(emptySnapshot(config), "live", config);
    return {
      ...data,
      comparison: null,
      status: {
        ...data.status,
        mode: "snapshot" as const,
        warnings: [`Google Ads sem conexao: configure ${missing.join(", ")}.`],
      },
    };
  }

  const comparisonConfig =
    config.compareSince && config.compareUntil
      ? {
          ...config,
          since: config.compareSince,
          until: config.compareUntil,
          compareSince: undefined,
          compareUntil: undefined,
        }
      : null;

  try {
    const [main, compare] = await Promise.all([
      fetchGoogleSnapshot(config),
      comparisonConfig ? fetchGoogleSnapshot(comparisonConfig, false) : Promise.resolve(null),
    ]);
    const data = transform(main, "live", config);
    const comparison =
      compare && comparisonConfig ? transform(compare, "live", comparisonConfig) : null;
    return {
      ...data,
      comparison: comparison
        ? { dateRange: comparison.status.dateRange, overview: comparison.overview }
        : null,
    };
  } catch (error) {
    const data = transform(emptySnapshot(config), "live", config);
    return {
      ...data,
      comparison: null,
      status: {
        ...data.status,
        mode: "snapshot" as const,
        warnings: [
          error instanceof Error ? `Falha no Google Ads: ${error.message}` : "Falha no Google Ads.",
        ],
      },
    };
  }
}
