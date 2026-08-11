"use client";

import {
  ArrowLeft,
  ArrowDownUp,
  CalendarDays,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  PlayCircle,
  RefreshCw,
  Search,
  Video,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { CreativeAsset } from "@/app/lib/meta";

type CreativeLibraryResponse = {
  status: {
    mode: "live" | "snapshot";
    generatedAt: string;
    source: string;
    apiVersion: string;
    account: {
      id: string;
      name: string;
      currency?: string;
      timezone_name?: string;
    };
    dateRange: { since: string; until: string };
    maxRangeDays: number;
    warnings: string[];
  };
  videos: CreativeAsset[];
  images: CreativeAsset[];
  other: CreativeAsset[];
};

type MediaTab = "video" | "image" | "other";

type SortKey =
  | "spend"
  | "revenue"
  | "roas"
  | "purchases"
  | "ctr"
  | "cpa"
  | "postEngagement"
  | "videoViews"
  | "video75"
  | "thruplays";

const sortOptions: { key: SortKey; label: string; videoOnly?: boolean }[] = [
  { key: "purchases", label: "Compras" },
  { key: "roas", label: "ROAS" },
  { key: "spend", label: "Investimento" },
  { key: "revenue", label: "Receita" },
  { key: "ctr", label: "CTR" },
  { key: "cpa", label: "CPA" },
  { key: "postEngagement", label: "Engajamento" },
  { key: "videoViews", label: "Video views", videoOnly: true },
  { key: "thruplays", label: "Thruplays", videoOnly: true },
  { key: "video75", label: "Retenção 75%", videoOnly: true },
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

function ratio(value: number) {
  return `${new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0)}x`;
}

function csvEscape(value: string | number | undefined) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function exportCsv(rows: CreativeAsset[], currency: string, label: string) {
  const header = [
    "nome",
    "tipo",
    "anuncios_unificados",
    "campanhas",
    "conjuntos",
    "investimento",
    "receita",
    "roas",
    "compras",
    "ctr",
    "cpa",
    "engajamento",
    "video_views",
    "thruplays",
    "retencao_75",
  ];
  const body = rows.map((row) =>
    [
      row.name,
      row.mediaType,
      row.adCount,
      row.campaignNames.join(" | "),
      row.adsetNames.join(" | "),
      row.spend.toFixed(2),
      row.revenue.toFixed(2),
      row.roas.toFixed(2),
      row.purchases.toFixed(0),
      (row.ctr * 100).toFixed(2),
      row.cpa.toFixed(2),
      row.postEngagement.toFixed(0),
      row.videoViews.toFixed(0),
      row.thruplays.toFixed(0),
      (row.video75 || 0).toFixed(0),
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
  anchor.download = `criativos-${label}-${currency.toLowerCase()}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function defaultDates() {
  const until = isoDate(new Date());
  return { since: addDays(until, -29), until };
}

function maxRangeSince(until: string, maxRangeDays: number) {
  return addDays(until, -(maxRangeDays - 1));
}

function clampRange(
  range: { since: string; until: string },
  maxRangeDays: number
) {
  const today = isoDate(new Date());
  const until = range.until > today ? today : range.until;
  const earliest = maxRangeSince(until, maxRangeDays);
  let since = range.since < earliest ? earliest : range.since;
  if (since > until) since = until;
  return { since, until };
}

function MetricLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric-line">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function CreativeCard({
  creative,
  currency,
  onClick,
}: {
  creative: CreativeAsset;
  currency?: string;
  onClick: () => void;
}) {
  return (
    <button className="creative-card asset-card" onClick={onClick} type="button">
      <div className="creative-media">
        {creative.thumbnail ? (
          <img src={creative.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" />
        ) : creative.mediaType === "video" ? (
          <Video size={28} />
        ) : (
          <ImageIcon size={28} />
        )}
        {creative.mediaType === "video" ? (
          <em className="media-type-badge video">
            <PlayCircle size={13} />
          </em>
        ) : null}
        {creative.adCount > 1 ? (
          <span>
            <Copy size={11} />
            {creative.adCount}
          </span>
        ) : null}
      </div>
      <div className="creative-body">
        <div>
          <strong>{creative.name}</strong>
          <p>
            {creative.campaignNames.length > 1
              ? `${creative.campaignNames.length} campanhas · ${creative.adsetNames.length} conjuntos`
              : creative.campaignNames[0] || "Campanha não identificada"}
          </p>
        </div>
        <div className="creative-metrics">
          <MetricLine label="Invest." value={money(creative.spend, currency)} />
          <MetricLine label="ROAS" value={ratio(creative.roas)} />
          <MetricLine label="Compras" value={number(creative.purchases)} />
          {creative.mediaType === "video" ? (
            <MetricLine
              label="Retenção 75%"
              value={percent(safeRate(creative.video75, creative.impressions))}
            />
          ) : (
            <MetricLine label="CTR" value={percent(creative.ctr)} />
          )}
        </div>
      </div>
    </button>
  );
}

function CreativeDetailModal({
  creative,
  currency,
  onClose,
}: {
  creative: CreativeAsset;
  currency?: string;
  onClose: () => void;
}) {
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  async function loadPreview() {
    const representativeAdId = creative.adIds[0];
    if (!representativeAdId) return;
    setIsPreviewLoading(true);
    setPreviewError("");
    try {
      const response = await fetch(
        `/api/meta/preview?adId=${encodeURIComponent(representativeAdId)}`,
        { cache: "no-store" }
      );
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
          ) : creative.mediaType === "video" ? (
            <Video size={42} />
          ) : (
            <ImageIcon size={42} />
          )}
        </div>

        <div className="modal-body">
          <span className="eyebrow">
            {creative.mediaType === "video" ? "Vídeo" : "Imagem"} · {creative.status || "Meta Ads"}
          </span>
          <h2>{creative.name}</h2>

          <div className="property-grid">
            <MetricLine
              label="Anúncios unificados"
              value={`${creative.adCount} (mesma nomenclatura)`}
            />
            <MetricLine
              label="Campanhas"
              value={creative.campaignNames.join(", ") || "-"}
            />
            <MetricLine
              label="Conjuntos"
              value={creative.adsetNames.join(", ") || "-"}
            />
            {creative.nameVariants.length > 1 ? (
              <MetricLine
                label="Variações de nome"
                value={creative.nameVariants.join(" · ")}
              />
            ) : null}
          </div>

          <div className="modal-metrics">
            <MetricLine label="Investimento" value={money(creative.spend, currency)} />
            <MetricLine label="Receita" value={money(creative.revenue, currency)} />
            <MetricLine label="ROAS" value={ratio(creative.roas)} />
            <MetricLine label="Compras" value={number(creative.purchases)} />
            <MetricLine label="CPA" value={money(creative.cpa, currency)} />
            <MetricLine label="CTR" value={percent(creative.ctr)} />
            <MetricLine label="CPC" value={money(creative.cpc, currency)} />
            <MetricLine label="Impressões" value={number(creative.impressions)} />
            <MetricLine label="Alcance" value={number(creative.reach)} />
            <MetricLine label="Engajamento" value={number(creative.postEngagement)} />
            <MetricLine label="Reações" value={number(creative.postReactions)} />
            <MetricLine label="Salvamentos" value={number(creative.postSaves)} />
            <MetricLine label="Comentários" value={number(creative.comments)} />
            <MetricLine label="Compartilhamentos" value={number(creative.shares)} />
            {creative.mediaType === "video" ? (
              <>
                <MetricLine label="Video views" value={number(creative.videoViews)} />
                <MetricLine label="Thruplays" value={number(creative.thruplays)} />
                <MetricLine label="Retenção 25%" value={number(creative.video25)} />
                <MetricLine label="Retenção 50%" value={number(creative.video50)} />
                <MetricLine label="Retenção 75%" value={number(creative.video75)} />
                <MetricLine label="Retenção 95%" value={number(creative.video95)} />
                <MetricLine label="Retenção 100%" value={number(creative.video100)} />
                <MetricLine label="Tempo médio" value={`${number(creative.avgWatchTime)}s`} />
              </>
            ) : null}
          </div>

          <div className="modal-actions">
            <button className="text-button" onClick={loadPreview} type="button">
              <PlayCircle size={16} />
              {isPreviewLoading ? "Carregando..." : "Ver prévia do anúncio"}
            </button>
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

export function CreativesClient() {
  const initialRange = useMemo(() => defaultDates(), []);
  const [data, setData] = useState<CreativeLibraryResponse | null>(null);
  const [dateRange, setDateRange] = useState(initialRange);
  const [rangeNotice, setRangeNotice] = useState("");
  const [activeTab, setActiveTab] = useState<MediaTab>("video");
  const [sortKey, setSortKey] = useState<SortKey>("purchases");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CreativeAsset | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const maxRangeDays = data?.status.maxRangeDays || 186;

  async function loadData(range = dateRange) {
    setIsLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ since: range.since, until: range.until });
      const response = await fetch(`/api/meta/creatives?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Falha ao carregar criativos.");
      setData(payload as CreativeLibraryResponse);
      const returnedRange = (payload as CreativeLibraryResponse).status.dateRange;
      setDateRange(returnedRange);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Falha ao carregar criativos.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadData(initialRange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateRange(next: { since: string; until: string }) {
    const clamped = clampRange(next, maxRangeDays);
    setRangeNotice(
      clamped.since !== next.since
        ? `Período ajustado: a janela máxima de análise é de ${maxRangeDays} dias (~6 meses).`
        : ""
    );
    setDateRange(clamped);
  }

  function applyPreset(days: number) {
    const until = isoDate(new Date());
    const next = clampRange({ since: addDays(until, -(days - 1)), until }, maxRangeDays);
    setRangeNotice("");
    setDateRange(next);
    void loadData(next);
  }

  const rows = data ? data[`${activeTab}s` as "videos" | "images" | "other"] : [];
  const currency = data?.status.account.currency || "BRL";

  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return [...rows]
      .filter((row) => {
        if (!normalized) return true;
        return [row.name, ...row.campaignNames, ...row.adsetNames]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(normalized));
      })
      .sort((a, b) => (Number(b[sortKey]) || 0) - (Number(a[sortKey]) || 0));
  }, [query, rows, sortKey]);

  const tabs: { key: MediaTab; label: string; icon: typeof Video; count: number }[] = [
    { key: "video", label: "Vídeos", icon: Video, count: data?.videos.length || 0 },
    { key: "image", label: "Imagens", icon: ImageIcon, count: data?.images.length || 0 },
  ];
  if (data?.other.length) {
    tabs.push({ key: "other", label: "Outros", icon: Layers, count: data.other.length });
  }

  const availableSortOptions = sortOptions.filter(
    (option) => !option.videoOnly || activeTab === "video"
  );

  return (
    <main className="aurea-dashboard">
      <header className="hero-panel creative-hero">
        <div className="top-nav">
          <Link className="text-button" href="/">
            <ArrowLeft size={16} />
            Voltar ao dashboard
          </Link>
        </div>

        <div className="hero-content">
          <div className="hero-copy">
            <span className="eyebrow">
              {data?.status.account.name || "Meta Ads"} · Biblioteca de criativos
            </span>
            <h1>
              <span>O que está</span>
              <span>dando certo</span>
            </h1>
            <p>
              Criativos unificados pela nomenclatura do anúncio — o mesmo criativo reaproveitado
              em vários conjuntos e campanhas conta como uma peça só, para você achar o próximo
              padrão vencedor e brifar novas variações.
            </p>
          </div>

          <div className="control-card">
            <div className="control-card-head">
              <div className="mode-pill">
                <span className={data?.status.mode === "live" ? "live-dot" : "snapshot-dot"} />
                {data?.status.mode === "live" ? "Live Meta" : "Snapshot local"}
              </div>
            </div>

            <div className="date-block">
              <span>Período (máx. 6 meses)</span>
              <div className="date-controls">
                <button type="button" onClick={() => applyPreset(30)}>
                  <CalendarDays size={15} />
                  30d
                </button>
                <button type="button" onClick={() => applyPreset(90)}>90d</button>
                <button type="button" onClick={() => applyPreset(maxRangeDays)}>6 meses</button>
                <input
                  aria-label="Data inicial"
                  min={maxRangeSince(dateRange.until, maxRangeDays)}
                  max={dateRange.until}
                  onChange={(event) =>
                    updateRange({ ...dateRange, since: event.target.value })
                  }
                  type="date"
                  value={dateRange.since}
                />
                <input
                  aria-label="Data final"
                  max={isoDate(new Date())}
                  onChange={(event) =>
                    updateRange({ ...dateRange, until: event.target.value })
                  }
                  type="date"
                  value={dateRange.until}
                />
              </div>
              {rangeNotice ? <small className="range-notice">{rangeNotice}</small> : null}
            </div>

            <button
              className="refresh-button"
              disabled={isLoading}
              onClick={() => loadData()}
              type="button"
            >
              <RefreshCw size={16} className={isLoading ? "spin" : ""} />
              Atualizar criativos
            </button>
          </div>
        </div>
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
          <span>Carregando criativos...</span>
        </div>
      ) : (
        <section className="panel table-panel asset-panel">
          <div className="media-tabs">
            {tabs.map((tab) => (
              <button
                className={activeTab === tab.key ? "active" : ""}
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                type="button"
              >
                <tab.icon size={15} />
                {tab.label}
                <em>{tab.count}</em>
              </button>
            ))}
          </div>

          <div className="table-toolbar">
            <div>
              <span>{dateRange.since} a {dateRange.until}</span>
              <h2>{filteredRows.length} criativos {activeTab === "video" ? "em vídeo" : activeTab === "image" ? "em imagem" : "de outros formatos"}</h2>
            </div>
            <div className="table-actions">
              <label className="search-box">
                <Search size={16} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar por nome, campanha ou conjunto"
                />
              </label>
              <label className="sort-select">
                <ArrowDownUp size={14} />
                <select
                  value={sortKey}
                  onChange={(event) => setSortKey(event.target.value as SortKey)}
                >
                  {availableSortOptions.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="text-button"
                onClick={() => exportCsv(filteredRows, currency, activeTab)}
                title="Exportar CSV"
                type="button"
              >
                <Download size={16} />
                CSV
              </button>
            </div>
          </div>

          {filteredRows.length ? (
            <div className="creative-grid asset-grid">
              {filteredRows.map((creative) => (
                <CreativeCard
                  creative={creative}
                  currency={currency}
                  key={creative.id}
                  onClick={() => setSelected(creative)}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              Nenhum criativo encontrado nesse período com esses filtros.
            </div>
          )}
        </section>
      )}

      {selected ? (
        <CreativeDetailModal creative={selected} currency={currency} onClose={() => setSelected(null)} />
      ) : null}
    </main>
  );
}
