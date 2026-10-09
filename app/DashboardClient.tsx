"use client";

import {
  Activity,
  ArrowDownUp,
  BarChart3,
  CalendarDays,
  CircleDollarSign,
  Clock,
  Coins,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  Funnel,
  Gem,
  Image as ImageIcon,
  LineChart,
  MousePointerClick,
  Palette,
  PlayCircle,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Target,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { type MouseEvent, useEffect, useMemo, useState } from "react";

type MetricTotals = {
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

type FunnelStage = {
  key: string;
  label: string;
  value: number;
  source: string;
  rateFromPrevious: number;
};

type Platform = "meta" | "google";

type AdAccount = {
  platform: Platform;
  id: string;
  label: string;
};

const platformLabels: Record<Platform, string> = {
  meta: "Meta Ads",
  google: "Google Ads",
};

type DashboardData = {
  status: {
    platform?: Platform;
    mode: "live" | "snapshot";
    generatedAt: string;
    source: string;
    apiVersion: string;
    rows: number;
    account: {
      id: string;
      name: string;
      currency?: string;
      timezone_name?: string;
    };
    dateRange: {
      since: string;
      until: string;
    };
    warnings: string[];
  };
  overview: MetricTotals;
  comparison?: {
    dateRange: {
      since: string;
      until: string;
    };
    overview: MetricTotals;
  } | null;
  investment: {
    daysElapsed: number;
    monthDays: number;
    dailyAverage: number;
    projectedSpend: number;
    remainingMonthDays: number;
  };
  funnel: FunnelStage[];
  campaigns: MetricTotals[];
  adsets: MetricTotals[];
  creatives: MetricTotals[];
  timeline: MetricTotals[];
  insights: string[];
};

type SortKey =
  | "spend"
  | "revenue"
  | "roas"
  | "purchases"
  | "addToCart"
  | "checkouts"
  | "postEngagement"
  | "videoViews"
  | "cpa"
  | "ctr"
  | "cpc"
  | "costPerSession";

type TimelineKey =
  | "spend"
  | "revenue"
  | "purchases"
  | "addToCart"
  | "checkouts"
  | "roas"
  | "cpa"
  | "ctr"
  | "cpc"
  | "costPerSession";

const tableColumns: {
  key: SortKey;
  label: string;
  type: "money" | "number" | "percent" | "ratio";
}[] = [
  { key: "spend", label: "Invest.", type: "money" },
  { key: "revenue", label: "Receita", type: "money" },
  { key: "roas", label: "ROAS", type: "ratio" },
  { key: "purchases", label: "Compras", type: "number" },
  { key: "addToCart", label: "ATC", type: "number" },
  { key: "checkouts", label: "Checkout", type: "number" },
  { key: "postEngagement", label: "Engaj.", type: "number" },
  { key: "videoViews", label: "Views", type: "number" },
  { key: "cpa", label: "CPA", type: "money" },
  { key: "ctr", label: "CTR", type: "percent" },
  { key: "cpc", label: "CPC", type: "money" },
  { key: "costPerSession", label: "CPS", type: "money" },
];

const timelineOptions: {
  key: TimelineKey;
  label: string;
  type: "money" | "number" | "percent" | "ratio";
  color: string;
}[] = [
  { key: "spend", label: "Investimento", type: "money", color: "#e2bc5a" },
  { key: "revenue", label: "Receita", type: "money", color: "#f0ede8" },
  { key: "purchases", label: "Compras", type: "number", color: "#c8a84b" },
  { key: "addToCart", label: "Carrinhos", type: "number", color: "#a9842b" },
  { key: "checkouts", label: "Checkouts", type: "number", color: "#d8c28a" },
  { key: "roas", label: "ROAS", type: "ratio", color: "#fff6cc" },
  { key: "cpa", label: "CPA", type: "money", color: "#b8833a" },
  { key: "ctr", label: "CTR", type: "percent", color: "#d7a84a" },
  { key: "cpc", label: "CPC", type: "money", color: "#80652a" },
  { key: "costPerSession", label: "CPS", type: "money", color: "#b9ad92" },
];

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function parseDate(value: string) {
  return new Date(`${value}T00:00:00`);
}

function addDays(value: string, days: number) {
  const date = parseDate(value);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

function daysBetweenInclusive(since: string, until: string) {
  const diff = parseDate(until).getTime() - parseDate(since).getTime();
  return Math.max(1, Math.round(diff / 86400000) + 1);
}

function defaultDates() {
  const now = new Date();
  const until = isoDate(now);
  const since = `${until.slice(0, 8)}01`;
  return { since, until };
}

function previousRangeFor(range: { since: string; until: string }) {
  const days = daysBetweenInclusive(range.since, range.until);
  const until = addDays(range.since, -1);
  const since = addDays(until, -(days - 1));
  return { since, until };
}

function lastDays(days: number) {
  const untilDate = new Date();
  const sinceDate = new Date();
  sinceDate.setDate(untilDate.getDate() - days + 1);
  return { since: isoDate(sinceDate), until: isoDate(untilDate) };
}

function safeRate(numerator: number, denominator: number) {
  return denominator > 0 ? numerator / denominator : 0;
}

function money(value: number, currency = "BRL") {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
    maximumFractionDigits: Math.abs(value || 0) >= 1000 ? 0 : 2,
  }).format(value || 0);
}

function number(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: Math.abs(value || 0) >= 100 ? 0 : 1,
  }).format(value || 0);
}

function percent(value: number) {
  return `${new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
  }).format((value || 0) * 100)}%`;
}

function signedPercent(value: number) {
  const sign = value > 0 ? "+" : "";
  return `${sign}${new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
  }).format(value * 100)}%`;
}

function ratio(value: number) {
  return `${new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0)}x`;
}

function formatByType(
  value: number,
  type: "money" | "number" | "percent" | "ratio",
  currency?: string
) {
  if (type === "money") return money(value, currency);
  if (type === "percent") return percent(value);
  if (type === "ratio") return ratio(value);
  return number(value);
}

function monthLabel(date: string) {
  const parsed = parseDate(date);
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(parsed);
}

function metricDelta(current: number, previous?: number) {
  if (previous === undefined || previous === null) return null;
  if (previous === 0) return current > 0 ? null : 0;
  return (current - previous) / Math.abs(previous);
}

function csvEscape(value: string | number | undefined) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function exportCsv(rows: MetricTotals[], currency: string, label: string) {
  const header = [
    "nome",
    "campanha",
    "conjunto",
    "investimento",
    "receita",
    "roas",
    "compras",
    "add_to_cart",
    "checkout",
    "engajamento",
    "views",
    "cpa",
    "ctr",
    "cpc",
    "cps",
  ];
  const body = rows.map((row) =>
    [
      row.name,
      row.campaignName || "",
      row.adsetName || row.secondary || "",
      row.spend.toFixed(2),
      row.revenue.toFixed(2),
      row.roas.toFixed(2),
      row.purchases.toFixed(0),
      row.addToCart.toFixed(0),
      row.checkouts.toFixed(0),
      row.postEngagement.toFixed(0),
      row.videoViews.toFixed(0),
      row.cpa.toFixed(2),
      (row.ctr * 100).toFixed(2),
      row.cpc.toFixed(2),
      row.costPerSession.toFixed(2),
    ]
      .map(csvEscape)
      .join(",")
  );
  const blob = new Blob([[header.join(","), ...body].join("\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `aurea-performance-${label}-${currency.toLowerCase()}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function buildMetricTrail(data: DashboardData) {
  const overview = data.overview;
  const previous = data.comparison?.overview;
  const currency = data.status.account.currency;
  const connectRate = safeRate(overview.landingPageViews, overview.linkClicks);
  const previousConnectRate = previous
    ? safeRate(previous.landingPageViews, previous.linkClicks)
    : undefined;
  const costAddToCart = safeRate(overview.spend, overview.addToCart);
  const previousCostAddToCart = previous
    ? safeRate(previous.spend, previous.addToCart)
    : undefined;
  const costCheckout = safeRate(overview.spend, overview.checkouts);
  const previousCostCheckout = previous
    ? safeRate(previous.spend, previous.checkouts)
    : undefined;

  return [
    {
      label: "Investimento",
      value: money(overview.spend, currency),
      raw: overview.spend,
      previous: previous?.spend,
      detail: "Meta Ads",
      Icon: CircleDollarSign,
      group: "Mídia",
    },
    { label: "Alcance", value: number(overview.reach), raw: overview.reach, previous: previous?.reach, detail: "pessoas", Icon: Users, group: "Mídia" },
    { label: "Impressões", value: number(overview.impressions), raw: overview.impressions, previous: previous?.impressions, detail: "entregas", Icon: Eye, group: "Mídia" },
    { label: "CPM", value: money(overview.cpm, currency), raw: overview.cpm, previous: previous?.cpm, detail: "mil impressões", Icon: BarChart3, group: "Mídia" },
    { label: "Cliques", value: number(overview.linkClicks), raw: overview.linkClicks, previous: previous?.linkClicks, detail: "cliques no link", Icon: MousePointerClick, group: "Tráfego" },
    { label: "CPC", value: money(overview.cpc, currency), raw: overview.cpc, previous: previous?.cpc, detail: "por clique", Icon: Target, group: "Tráfego" },
    { label: "CTR", value: percent(overview.ctr), raw: overview.ctr, previous: previous?.ctr, detail: "clique / impressão", Icon: TrendingUp, group: "Tráfego" },
    { label: "Sessões", value: number(overview.landingPageViews), raw: overview.landingPageViews, previous: previous?.landingPageViews, detail: "LPV Meta", Icon: LineChart, group: "Tráfego" },
    { label: "CPS", value: money(overview.costPerSession, currency), raw: overview.costPerSession, previous: previous?.costPerSession, detail: "custo por sessão", Icon: Coins, group: "Tráfego" },
    { label: "Connect rate", value: percent(connectRate), raw: connectRate, previous: previousConnectRate, detail: "sessão / clique", Icon: Funnel, group: "Tráfego" },
    { label: "Add to cart", value: number(overview.addToCart), raw: overview.addToCart, previous: previous?.addToCart, detail: "carrinhos", Icon: ShoppingCart, group: "Carrinho" },
    { label: "Custo add to cart", value: money(costAddToCart, currency), raw: costAddToCart, previous: previousCostAddToCart, detail: "invest. / ATC", Icon: CircleDollarSign, group: "Carrinho" },
    { label: "Valor add to cart", value: money(overview.addToCartValue, currency), raw: overview.addToCartValue, previous: previous?.addToCartValue, detail: "valor atribuído", Icon: ShoppingBag, group: "Carrinho" },
    { label: "Tx de carrinho", value: percent(overview.visitToCartRate), raw: overview.visitToCartRate, previous: previous?.visitToCartRate, detail: "sessão → carrinho", Icon: TrendingUp, group: "Carrinho" },
    { label: "Initiate checkout", value: number(overview.checkouts), raw: overview.checkouts, previous: previous?.checkouts, detail: "checkouts", Icon: CreditCard, group: "Checkout" },
    { label: "Custo initiate checkout", value: money(costCheckout, currency), raw: costCheckout, previous: previousCostCheckout, detail: "invest. / checkout", Icon: CircleDollarSign, group: "Checkout" },
    { label: "Valor initiate checkout", value: money(overview.checkoutValue, currency), raw: overview.checkoutValue, previous: previous?.checkoutValue, detail: "valor atribuído", Icon: CreditCard, group: "Checkout" },
    { label: "Tx initiate checkout", value: percent(overview.cartToCheckoutRate), raw: overview.cartToCheckoutRate, previous: previous?.cartToCheckoutRate, detail: "carrinho → checkout", Icon: TrendingUp, group: "Checkout" },
    { label: "Compras", value: number(overview.purchases), raw: overview.purchases, previous: previous?.purchases, detail: "pedidos atribuídos", Icon: Gem, group: "Compra" },
    { label: "Custo por compra", value: money(overview.cpa, currency), raw: overview.cpa, previous: previous?.cpa, detail: "CPA", Icon: CircleDollarSign, group: "Compra" },
    { label: "Valor de compra", value: money(overview.revenue, currency), raw: overview.revenue, previous: previous?.revenue, detail: "receita atribuída", Icon: Coins, group: "Compra" },
    { label: "Tx de compra", value: percent(overview.checkoutToPurchaseRate), raw: overview.checkoutToPurchaseRate, previous: previous?.checkoutToPurchaseRate, detail: "checkout → compra", Icon: TrendingUp, group: "Compra" },
    { label: "Valor médio compra", value: money(overview.ticketMedio, currency), raw: overview.ticketMedio, previous: previous?.ticketMedio, detail: "ticket médio", Icon: ShoppingBag, group: "Compra" },
    { label: "ROAS", value: ratio(overview.roas), raw: overview.roas, previous: previous?.roas, detail: "receita / mídia", Icon: Gem, group: "Compra" },
  ];
}

function MetricLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric-line">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function DeltaPill({ current, previous }: { current: number; previous?: number }) {
  const delta = metricDelta(current, previous);
  if (delta === null) return null;
  const className = delta > 0 ? "up" : delta < 0 ? "down" : "flat";
  return <em className={`delta-pill ${className}`}>{signedPercent(delta)}</em>;
}

function MetricTrail({ data }: { data: DashboardData }) {
  const metrics = buildMetricTrail(data);

  return (
    <section className="metric-runway" id="funil">
      <div className="section-heading">
        <div>
          <span>Funil completo</span>
          <h2>Métricas conectadas, sem quebrar a página</h2>
        </div>
        <p>
          {data.comparison
            ? `Comparando com ${data.comparison.dateRange.since} a ${data.comparison.dateRange.until}`
            : `${number(metrics.length)} métricas em sequência`}
        </p>
      </div>

      <div className="metric-grid">
        {metrics.map(({ label, value, detail, Icon, group, raw, previous }, index) => (
          <article className="metric-card" key={label}>
            <div className="metric-card-top">
              <span>{String(index + 1).padStart(2, "0")}</span>
              <i>{group}</i>
            </div>
            <div className="metric-card-main">
              <div className="metric-card-icon">
                <Icon size={16} strokeWidth={2.1} />
              </div>
              <div>
                <strong>{value}</strong>
                <p>{label}</p>
              </div>
            </div>
            <div className="metric-card-foot">
              <small>{detail}</small>
              <DeltaPill current={raw} previous={previous} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function TimelineChart({
  data,
  currency,
  selected,
  setSelected,
}: {
  data: MetricTotals[];
  currency?: string;
  selected: TimelineKey[];
  setSelected: (keys: TimelineKey[]) => void;
}) {
  const [tooltip, setTooltip] = useState<{
    left: number;
    top: number;
    label: string;
    date: string;
    value: string;
    color: string;
  } | null>(null);
  const width = 940;
  const height = 310;
  const padding = 34;
  const plotWidth = width - padding * 2;
  const plotHeight = height - padding * 2;
  const activeOptions = timelineOptions.filter((option) => selected.includes(option.key));

  function points(key: TimelineKey) {
    if (!data.length) return "";
    const max = Math.max(...data.map((item) => Number(item[key]) || 0), 1);
    return data
      .map((item, index) => {
        const x = padding + (data.length === 1 ? 0 : (index / (data.length - 1)) * plotWidth);
        const y = padding + plotHeight - ((Number(item[key]) || 0) / max) * plotHeight;
        return `${x},${y}`;
      })
      .join(" ");
  }

  function toggleMetric(key: TimelineKey) {
    if (selected.includes(key)) {
      const next = selected.filter((item) => item !== key);
      setSelected(next.length ? next : selected);
      return;
    }
    setSelected([...selected, key]);
  }

  function showTooltip(
    event: MouseEvent<SVGCircleElement>,
    option: (typeof timelineOptions)[number],
    item: MetricTotals
  ) {
    const chart = event.currentTarget.closest(".timeline-chart") as HTMLElement | null;
    const rect = chart?.getBoundingClientRect();
    if (!rect) return;
    setTooltip({
      left: event.clientX - rect.left,
      top: event.clientY - rect.top,
      label: option.label,
      date: item.name,
      value: formatByType(Number(item[option.key]) || 0, option.type, currency),
      color: option.color,
    });
  }

  return (
    <div className="timeline-wrap">
      <div className="timeline-controls">
        <div>
          <SlidersHorizontal size={16} />
          <span>Métricas no gráfico</span>
        </div>
        <div className="timeline-menu">
          {timelineOptions.map((option) => (
            <button
              className={selected.includes(option.key) ? "active" : ""}
              key={option.key}
              onClick={() => toggleMetric(option.key)}
              type="button"
            >
              <i style={{ background: option.color }} />
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="timeline-chart">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Linha do tempo de performance">
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} />
          <line x1={padding} y1={padding} x2={padding} y2={height - padding} />
          {activeOptions.map((option) => (
            <polyline
              fill="none"
              key={option.key}
              points={points(option.key)}
              stroke={option.color}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.8"
            />
          ))}
          {activeOptions.flatMap((option) => {
            const max = Math.max(...data.map((item) => Number(item[option.key]) || 0), 1);
            return data.map((item, index) => {
              const x = padding + (data.length === 1 ? 0 : (index / (data.length - 1)) * plotWidth);
              const y = padding + plotHeight - ((Number(item[option.key]) || 0) / max) * plotHeight;
              return (
                <circle
                  cx={x}
                  cy={y}
                  fill="#060606"
                  key={`${option.key}-${item.id}`}
                  onMouseEnter={(event) => showTooltip(event, option, item)}
                  onMouseLeave={() => setTooltip(null)}
                  onMouseMove={(event) => showTooltip(event, option, item)}
                  r="3.2"
                  stroke={option.color}
                  strokeWidth="2"
                />
              );
            });
          })}
        </svg>
        {tooltip ? (
          <div
            className="timeline-tooltip"
            style={{
              left: tooltip.left,
              top: tooltip.top,
              borderColor: tooltip.color,
            }}
          >
            <span>{tooltip.date}</span>
            <strong>{tooltip.value}</strong>
            <small>{tooltip.label}</small>
          </div>
        ) : null}
        <div className="legend-row">
          {activeOptions.map((option) => (
            <span key={option.key}>
              <i className="legend" style={{ background: option.color }} />
              {option.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function FunnelPanel({ data }: { data: DashboardData }) {
  const max = Math.max(...data.funnel.map((stage) => stage.value), 1);

  return (
    <section className="panel funnel-panel">
      <div className="section-heading">
        <div>
          <span>Esteira do e-commerce</span>
          <h2>Onde o funil ganha ou perde força</h2>
        </div>
        <p>Meta Ads + Pixel/CAPI</p>
      </div>
      <div className="funnel-list">
        {data.funnel.map((stage, index) => (
          <div className="funnel-row" key={stage.key}>
            <div className="funnel-label">
              <strong>{stage.label}</strong>
              <span>{stage.source}</span>
            </div>
            <div className="funnel-bar">
              <div style={{ width: `${Math.max(4, (stage.value / max) * 100)}%` }} />
            </div>
            <div className="funnel-value">
              <strong>{number(stage.value)}</strong>
              <span>{index === 0 ? "Base" : percent(stage.rateFromPrevious)}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function PerformanceTable({
  title,
  eyebrow,
  rows,
  currency,
  variant,
  onCreativeClick,
}: {
  title: string;
  eyebrow: string;
  rows: MetricTotals[];
  currency?: string;
  variant: "campaigns" | "audiences" | "creatives";
  onCreativeClick?: (creative: MetricTotals) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("spend");
  const [query, setQuery] = useState("");

  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return [...rows]
      .filter((row) => {
        if (!normalized) return true;
        return [row.name, row.secondary, row.audienceSummary, row.objective, row.campaignName, row.adsetName]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(normalized));
      })
      .sort((a, b) => (b[sortKey] || 0) - (a[sortKey] || 0));
  }, [query, rows, sortKey]);

  return (
    <section className="panel table-panel" id={variant}>
      <div className="table-toolbar">
        <div>
          <span>{eyebrow}</span>
          <h2>{title}</h2>
        </div>
        <div className="table-actions">
          <label className="search-box">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar"
            />
          </label>
          <button
            className="text-button"
            onClick={() => exportCsv(filteredRows, currency || "BRL", variant)}
            title="Exportar CSV"
            type="button"
          >
            <Download size={16} />
            CSV
          </button>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{variant === "creatives" ? "Criativo" : variant === "audiences" ? "Público" : "Campanha"}</th>
              {tableColumns.map((column) => (
                <th key={column.key}>
                  <button type="button" onClick={() => setSortKey(column.key)}>
                    {column.label}
                    <ArrowDownUp size={13} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((row) => (
              <tr key={row.id}>
                <td>
                  <button
                    className={variant === "creatives" ? "entity-cell clickable" : "entity-cell"}
                    onClick={variant === "creatives" ? () => onCreativeClick?.(row) : undefined}
                    type="button"
                  >
                    {variant === "creatives" && row.thumbnail ? (
                      <img src={row.thumbnail} alt="" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="entity-marker" />
                    )}
                    <div>
                      <strong>{row.name}</strong>
                      <span>
                        {variant === "audiences"
                          ? row.audienceSummary
                          : row.campaignName
                            ? `${row.campaignName} · ${row.adsetName || row.secondary || ""}`
                            : row.secondary || row.objective || row.status || "Meta Ads"}
                      </span>
                    </div>
                  </button>
                </td>
                {tableColumns.map((column) => (
                  <td key={column.key}>
                    {formatByType(row[column.key], column.type, currency)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CreativeCards({
  rows,
  currency,
  onCreativeClick,
}: {
  rows: MetricTotals[];
  currency?: string;
  onCreativeClick: (creative: MetricTotals) => void;
}) {
  return (
    <section className="creative-strip">
      <div className="section-heading">
        <div>
          <span>Criativos</span>
          <h2>Melhores peças por resultado</h2>
        </div>
        <p>Clique para ver engajamento, retenção e propriedade</p>
      </div>
      <div className="creative-grid">
        {rows.slice(0, 6).map((creative, index) => (
          <button
            className="creative-card"
            key={creative.id}
            onClick={() => onCreativeClick(creative)}
            type="button"
          >
            <div className="creative-media">
              {creative.thumbnail ? (
                <img src={creative.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" />
              ) : (
                <Palette size={30} />
              )}
              <span>#{index + 1}</span>
            </div>
            <div className="creative-body">
              <strong>{creative.name}</strong>
              <p>{creative.adsetName || creative.secondary || "Conjunto não identificado"}</p>
              <small>{creative.campaignName || "Campanha não identificada"}</small>
              <div className="creative-metrics">
                <MetricLine label="ROAS" value={ratio(creative.roas)} />
                <MetricLine label="Compras" value={number(creative.purchases)} />
                <MetricLine label="Engaj." value={number(creative.postEngagement)} />
                <MetricLine label="Invest." value={money(creative.spend, currency)} />
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

function CreativeModal({
  creative,
  currency,
  platform,
  onClose,
}: {
  creative: MetricTotals;
  currency?: string;
  platform: Platform;
  onClose: () => void;
}) {
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  async function loadPreview() {
    setIsPreviewLoading(true);
    setPreviewError("");
    try {
      const response = await fetch(`/api/meta/preview?adId=${encodeURIComponent(creative.id)}`, {
        cache: "no-store",
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Prévia indisponível.");
      setPreviewHtml(payload.html);
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : "Prévia indisponível.");
    } finally {
      setIsPreviewLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <section
        aria-label={`Detalhes do criativo ${creative.name}`}
        className="creative-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <button className="modal-close" onClick={onClose} title="Fechar" type="button">
          <X size={18} />
        </button>

        <div className="modal-media">
          {creative.thumbnail ? (
            <img src={creative.thumbnail} alt="" referrerPolicy="no-referrer" />
          ) : (
            <ImageIcon size={42} />
          )}
        </div>

        <div className="modal-body">
          <span className="eyebrow">Criativo · {creative.status || "Meta Ads"}</span>
          <h2>{creative.name}</h2>
          <div className="property-grid">
            <MetricLine label="Campanha" value={creative.campaignName || "-"} />
            <MetricLine label="Conjunto" value={creative.adsetName || creative.secondary || "-"} />
            <MetricLine label="ID do anúncio" value={creative.id} />
            <MetricLine label="ID do criativo" value={creative.creativeId || "-"} />
          </div>

          <div className="modal-metrics">
            <MetricLine label="Investimento" value={money(creative.spend, currency)} />
            <MetricLine label="Receita" value={money(creative.revenue, currency)} />
            <MetricLine label="ROAS" value={ratio(creative.roas)} />
            <MetricLine label="Compras" value={number(creative.purchases)} />
            <MetricLine label="CTR" value={percent(creative.ctr)} />
            <MetricLine label="CPC" value={money(creative.cpc, currency)} />
            <MetricLine label="Engajamento" value={number(creative.postEngagement)} />
            <MetricLine label="Reações" value={number(creative.postReactions)} />
            <MetricLine label="Salvamentos" value={number(creative.postSaves)} />
            <MetricLine label="Comentários" value={number(creative.comments)} />
            <MetricLine label="Compartilhamentos" value={number(creative.shares)} />
            <MetricLine label="Video views" value={number(creative.videoViews)} />
            <MetricLine label="Thruplays" value={number(creative.thruplays)} />
            <MetricLine label="Retenção 25%" value={number(creative.video25)} />
            <MetricLine label="Retenção 50%" value={number(creative.video50)} />
            <MetricLine label="Retenção 75%" value={number(creative.video75)} />
            <MetricLine label="Retenção 95%" value={number(creative.video95)} />
            <MetricLine label="Retenção 100%" value={number(creative.video100)} />
            <MetricLine label="Tempo médio" value={`${number(creative.avgWatchTime)}s`} />
          </div>

          <div className="modal-actions">
            {platform === "meta" ? (
              <button className="text-button" onClick={loadPreview} type="button">
                <PlayCircle size={16} />
                {isPreviewLoading ? "Carregando..." : "Ver prévia do anúncio"}
              </button>
            ) : null}
            {creative.previewUrl ? (
              <a className="text-button" href={creative.previewUrl} rel="noreferrer" target="_blank">
                <ExternalLink size={16} />
                Abrir post
              </a>
            ) : null}
          </div>

          {previewError ? <div className="preview-error">{previewError}</div> : null}
          {previewHtml ? (
            <iframe className="ad-preview-frame" srcDoc={previewHtml} title="Prévia do anúncio" />
          ) : null}
        </div>
      </section>
    </div>
  );
}

function ExecutiveRead({ data }: { data: DashboardData }) {
  const currency = data.status.account.currency;
  const pacing = safeRate(data.overview.spend, data.investment.projectedSpend);

  return (
    <section className="analysis-grid" id="analise">
      <FunnelPanel data={data} />
      <section className="panel read-panel">
        <div className="section-heading compact">
          <div>
            <span>Leitura executiva</span>
            <h2>O que olhar agora</h2>
          </div>
        </div>
        <div className="insight-list">
          {data.insights.map((insight) => (
            <p key={insight}>{insight}</p>
          ))}
        </div>
        <div className="read-metrics">
          <MetricLine label="Pacing do mês" value={percent(pacing)} />
          <MetricLine label="Média diária" value={money(data.investment.dailyAverage, currency)} />
          <MetricLine label="Projeção do mês" value={money(data.investment.projectedSpend, currency)} />
          <MetricLine label="Dias restantes" value={number(data.investment.remainingMonthDays)} />
        </div>
      </section>
    </section>
  );
}

function TimelineSection({
  data,
  selected,
  setSelected,
}: {
  data: DashboardData;
  selected: TimelineKey[];
  setSelected: (keys: TimelineKey[]) => void;
}) {
  return (
    <section className="panel full" id="timeline">
      <div className="section-heading">
        <div>
          <span>Linha do tempo</span>
          <h2>Selecione as métricas para análise diária</h2>
        </div>
        <p>{data.status.dateRange.since} a {data.status.dateRange.until}</p>
      </div>
      <TimelineChart
        data={data.timeline}
        currency={data.status.account.currency}
        selected={selected}
        setSelected={setSelected}
      />
    </section>
  );
}

export function DashboardClient() {
  const initialDates = useMemo(defaultDates, []);
  const [data, setData] = useState<DashboardData | null>(null);
  const [dateRange, setDateRange] = useState(initialDates);
  const [compareRange, setCompareRange] = useState(previousRangeFor(initialDates));
  const [compareEnabled, setCompareEnabled] = useState(false);
  const [selectedTimelineMetrics, setSelectedTimelineMetrics] = useState<TimelineKey[]>([
    "spend",
    "revenue",
    "purchases",
  ]);
  const [selectedCreative, setSelectedCreative] = useState<MetricTotals | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [accounts, setAccounts] = useState<AdAccount[]>([]);
  const [account, setAccount] = useState<AdAccount | null>(null);

  async function loadData(
    range = dateRange,
    comparison = compareRange,
    useComparison = compareEnabled,
    selectedAccount = account
  ) {
    setIsLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        since: range.since,
        until: range.until,
      });
      if (useComparison) {
        params.set("compareSince", comparison.since);
        params.set("compareUntil", comparison.until);
      }
      if (selectedAccount) params.set("account", selectedAccount.id);
      const endpoint = selectedAccount?.platform === "google" ? "/api/google" : "/api/meta";
      const response = await fetch(`${endpoint}?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Falha ao carregar dados.");
      setData(payload as DashboardData);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Falha ao carregar dados.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    async function init() {
      let first: AdAccount | null = null;
      try {
        const response = await fetch("/api/accounts", { cache: "no-store" });
        const payload = (await response.json()) as { accounts?: AdAccount[] };
        const list = payload.accounts || [];
        first = list[0] || null;
        setAccounts(list);
        setAccount(first);
      } catch {
        // Sem lista de contas: segue com a conta padrao do Meta.
      }
      await loadData(initialDates, previousRangeFor(initialDates), false, first);
    }
    void init();
  }, [initialDates]);

  function selectAccount(key: string) {
    const next = accounts.find((item) => `${item.platform}:${item.id}` === key) || null;
    setAccount(next);
    setSelectedCreative(null);
    void loadData(dateRange, compareRange, compareEnabled, next);
  }

  function applyPreset(type: "month" | "7d" | "30d") {
    const nextRange = type === "month" ? defaultDates() : lastDays(type === "7d" ? 7 : 30);
    const nextCompare = previousRangeFor(nextRange);
    setDateRange(nextRange);
    setCompareRange(nextCompare);
    void loadData(nextRange, nextCompare, compareEnabled);
  }

  function updateDateRange(nextRange: { since: string; until: string }) {
    setDateRange(nextRange);
    if (!compareEnabled) setCompareRange(previousRangeFor(nextRange));
  }

  function toggleComparison() {
    const next = !compareEnabled;
    setCompareEnabled(next);
    const nextCompare = compareRange || previousRangeFor(dateRange);
    setCompareRange(nextCompare);
    void loadData(dateRange, nextCompare, next);
  }

  const currency = data?.status.account.currency || "BRL";
  const platform: Platform = data?.status.platform || account?.platform || "meta";

  return (
    <main className="aurea-dashboard">
      <header className="hero-panel">
        <div className="top-nav">
          <div className="aurea-mark" aria-label="Áurea Performance">
            <span>Á</span>
            <strong>Áurea</strong>
          </div>
          <div className="anchor-nav">
            <a href="#funil">Funil</a>
            <a href="#analise">Análise</a>
            <a href="#timeline">Linha do tempo</a>
            <a href="#campaigns">Campanhas</a>
            <a href="#audiences">Públicos</a>
            <a href="#creatives">Criativos</a>
          </div>
        </div>

        <div className="hero-content">
          <div className="hero-copy">
            <span className="eyebrow">
              {data?.status.account.name || account?.label || "CA PRINCIPAL"} · {platformLabels[platform]}
            </span>
            <h1>
              <span>Performance</span>
              <span>Ecommerce</span>
            </h1>
            <p>
              Funil completo em one page, com métricas de mídia, conexão, carrinho,
              checkout, compra, comparação e eficiência financeira.
            </p>
          </div>

          <div className="control-card">
            <div className="control-card-head">
              <div className="mode-pill">
                <span className={data?.status.mode === "live" ? "live-dot" : "snapshot-dot"} />
                {data?.status.mode === "live"
                  ? `Live ${platform === "google" ? "Google" : "Meta"}`
                  : "Snapshot local"}
              </div>
              <button
                className={compareEnabled ? "compare-toggle active" : "compare-toggle"}
                onClick={toggleComparison}
                type="button"
              >
                <Activity size={15} />
                Comparar
              </button>
            </div>

            {accounts.length > 1 ? (
              <div className="date-block">
                <span>Conta</span>
                <select
                  aria-label="Conta de anúncios"
                  className="account-select"
                  onChange={(event) => selectAccount(event.target.value)}
                  value={account ? `${account.platform}:${account.id}` : ""}
                >
                  {accounts.map((item) => (
                    <option key={`${item.platform}:${item.id}`} value={`${item.platform}:${item.id}`}>
                      {item.label} · {platformLabels[item.platform]}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="date-block">
              <span>Período principal</span>
              <div className="date-controls">
                <button type="button" onClick={() => applyPreset("month")}>
                  <CalendarDays size={15} />
                  Mês
                </button>
                <button type="button" onClick={() => applyPreset("7d")}>7d</button>
                <button type="button" onClick={() => applyPreset("30d")}>30d</button>
                <input
                  aria-label="Data inicial"
                  onChange={(event) =>
                    updateDateRange({ ...dateRange, since: event.target.value })
                  }
                  type="date"
                  value={dateRange.since}
                />
                <input
                  aria-label="Data final"
                  onChange={(event) =>
                    updateDateRange({ ...dateRange, until: event.target.value })
                  }
                  type="date"
                  value={dateRange.until}
                />
              </div>
            </div>

            {compareEnabled ? (
              <div className="date-block compare-block">
                <span>Período comparativo</span>
                <div className="date-controls">
                  <input
                    aria-label="Comparação data inicial"
                    onChange={(event) =>
                      setCompareRange((current) => ({ ...current, since: event.target.value }))
                    }
                    type="date"
                    value={compareRange.since}
                  />
                  <input
                    aria-label="Comparação data final"
                    onChange={(event) =>
                      setCompareRange((current) => ({ ...current, until: event.target.value }))
                    }
                    type="date"
                    value={compareRange.until}
                  />
                </div>
              </div>
            ) : null}

            <button
              className="refresh-button"
              disabled={isLoading}
              onClick={() => loadData()}
              type="button"
            >
              <RefreshCw size={16} className={isLoading ? "spin" : ""} />
              Atualizar dashboard
            </button>
          </div>
        </div>

        {data ? (
          <div className="hero-kpis">
            <MetricLine label="Período" value={monthLabel(data.status.dateRange.until)} />
            <MetricLine label="Investimento" value={money(data.overview.spend, currency)} />
            <MetricLine label="Receita" value={money(data.overview.revenue, currency)} />
            <MetricLine label="ROAS" value={ratio(data.overview.roas)} />
          </div>
        ) : null}
      </header>

      {error ? <div className="error-banner">{error}</div> : null}
      {data?.status.warnings?.length ? (
        <div className="warning-strip">
          {data.status.warnings.map((warning) => (
            <span key={warning}>{warning}</span>
          ))}
        </div>
      ) : null}

      {!data ? (
        <div className="loading-panel">
          <RefreshCw className="spin" size={24} />
          <span>Carregando performance...</span>
        </div>
      ) : (
        <>
          <MetricTrail data={data} />
          <ExecutiveRead data={data} />
          <TimelineSection
            data={data}
            selected={selectedTimelineMetrics}
            setSelected={setSelectedTimelineMetrics}
          />
          <PerformanceTable
            title="Campanhas"
            eyebrow="Mídia"
            rows={data.campaigns}
            currency={currency}
            variant="campaigns"
          />
          <PerformanceTable
            title="Públicos e adsets"
            eyebrow="Distribuição"
            rows={data.adsets}
            currency={currency}
            variant="audiences"
          />
          <CreativeCards
            rows={data.creatives}
            currency={currency}
            onCreativeClick={setSelectedCreative}
          />
          <PerformanceTable
            title="Tabela de criativos"
            eyebrow="Peças"
            rows={data.creatives}
            currency={currency}
            variant="creatives"
            onCreativeClick={setSelectedCreative}
          />

          <section className="source-footer">
            <div>
              <Target size={16} />
              <span>{data.status.apiVersion}</span>
            </div>
            <div>
              <MousePointerClick size={16} />
              <span>{data.status.dateRange.since} a {data.status.dateRange.until}</span>
            </div>
            {data.comparison ? (
              <div>
                <Clock size={16} />
                <span>Comparando {data.comparison.dateRange.since} a {data.comparison.dateRange.until}</span>
              </div>
            ) : null}
            <div>
              <BarChart3 size={16} />
              <span>{data.status.source}</span>
            </div>
            <div>
              <LineChart size={16} />
              <span>{data.status.account.timezone_name || "America/Sao_Paulo"}</span>
            </div>
          </section>
        </>
      )}

      {selectedCreative ? (
        <CreativeModal
          creative={selectedCreative}
          currency={currency}
          platform={platform}
          onClose={() => setSelectedCreative(null)}
        />
      ) : null}
    </main>
  );
}
