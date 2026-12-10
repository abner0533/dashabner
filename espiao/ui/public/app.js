// Interface do espião de anúncios da Bluma (sem build, sem dependências).

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const app = $("#app");

const CATEGORIAS = {
  "servico-sendo-feito": "Serviço sendo feito",
  delivery: "Delivery",
  ugc: "UGC",
  depoimento: "Depoimento",
  oferta: "Oferta",
  institucional: "Institucional",
  outro: "Outro",
};

const CORES_FUNCAO = [
  [/gancho|hook/i, "#b83a64"],
  [/problema|dor|agita/i, "#c47a1c"],
  [/solu|proposta|benef/i, "#2d8a66"],
  [/demonstr|processo|servi/i, "#3a6fb0"],
  [/prova|depoi|social|resultado/i, "#7b4fb8"],
  [/oferta|pre[cç]o|desconto/i, "#d0632b"],
  [/cta|chamada|a[cç][aã]o/i, "#2a1c29"],
];

function corFuncao(funcao) {
  for (const [re, cor] of CORES_FUNCAO) if (re.test(funcao || "")) return cor;
  return "#84727f";
}

function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function segundos(mmss) {
  const [m, s] = String(mmss || "0:0").split(":").map(Number);
  return (m || 0) * 60 + (s || 0);
}

function mmss(seg) {
  const s = Math.max(0, Math.floor(seg || 0));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

async function api(caminho, opcoes = {}) {
  const res = await fetch(caminho, {
    ...opcoes,
    headers: { "content-type": "application/json", ...(opcoes.headers || {}) },
    body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
  });
  const dados = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(dados.erro || `Erro ${res.status}`);
  return dados;
}

let timerToast;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("visivel");
  clearTimeout(timerToast);
  timerToast = setTimeout(() => el.classList.remove("visivel"), 2200);
}

async function copiar(texto) {
  await navigator.clipboard.writeText(texto);
  toast("Copiado");
}

const chipCategoria = (c) => `<span class="chip cat-${esc(c)}">${esc(CATEGORIAS[c] || c)}</span>`;
const iconeCopiar = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
const botaoCopiar = (texto, rotulo = "") =>
  `<button class="btn btn-sm" data-copiar="${esc(texto)}" title="Copiar">${iconeCopiar}${rotulo ? ` ${esc(rotulo)}` : ""}</button>`;

document.addEventListener("click", (e) => {
  const alvo = e.target.closest("[data-copiar]");
  if (alvo) copiar(alvo.dataset.copiar);
});

// =====================================================================
// Referências
// =====================================================================

const filtros = { busca: "", categoria: "", anunciante: "", ordem: "relevancia" };
let referencias = [];

async function telaReferencias() {
  app.innerHTML = `<div class="vazio"><p>Carregando referências…</p></div>`;
  referencias = await api("/api/referencias");
  if (!referencias.length) {
    app.innerHTML = `
      <div class="vazio">
        <h2>Nenhuma referência ainda</h2>
        <p>Escolha concorrentes ou cole links da Biblioteca de Anúncios e rode o espião. Cada anúncio analisado aparece aqui com vídeo, copy, roteiro e direcionamento para a Bluma.</p>
        <a class="btn btn-primario" href="#/rodar">Rodar o espião</a>
      </div>`;
    return;
  }
  const anunciantes = [...new Set(referencias.map((r) => r.anunciante))].sort();
  const categoriasPresentes = Object.keys(CATEGORIAS).filter((c) => referencias.some((r) => r.categorias.includes(c)));
  const media = (referencias.reduce((s, r) => s + (r.relevancia ?? 0), 0) / referencias.length).toFixed(1);

  app.innerHTML = `
    <div class="cabecalho-pagina">
      <div>
        <h1>Referências</h1>
        <p>Anúncios de concorrentes e nichos vizinhos, prontos para adaptar.</p>
      </div>
      <div class="numeros">
        <div class="numero"><strong>${referencias.length}</strong><span>anúncios</span></div>
        <div class="numero"><strong>${anunciantes.length}</strong><span>anunciantes</span></div>
        <div class="numero"><strong>${media}</strong><span>relevância média</span></div>
      </div>
    </div>
    <div class="barra-filtros">
      <div class="busca">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
        <input class="campo" id="f-busca" placeholder="Buscar gancho, anunciante, formato…" value="${esc(filtros.busca)}" />
      </div>
      <button class="filtro-chip ${filtros.categoria ? "" : "ativo"}" data-categoria="">Todas</button>
      ${categoriasPresentes.map((c) => `<button class="filtro-chip ${filtros.categoria === c ? "ativo" : ""}" data-categoria="${c}">${CATEGORIAS[c]}</button>`).join("")}
      <div style="display:flex;gap:10px;margin-left:auto">
      <select class="campo" id="f-anunciante">
        <option value="">Todos os anunciantes</option>
        ${anunciantes.map((a) => `<option ${filtros.anunciante === a ? "selected" : ""}>${esc(a)}</option>`).join("")}
      </select>
      <select class="campo" id="f-ordem">
        <option value="relevancia">Mais relevantes para a Bluma</option>
        <option value="nota">Maior nota</option>
        <option value="dias">Mais tempo no ar</option>
        <option value="recentes">Mais recentes</option>
      </select>
      </div>
    </div>
    <div class="grade" id="grade"></div>`;
  $("#f-ordem").value = filtros.ordem;

  $("#f-busca").addEventListener("input", (e) => { filtros.busca = e.target.value; desenharGrade(); });
  $("#f-anunciante").addEventListener("change", (e) => { filtros.anunciante = e.target.value; desenharGrade(); });
  $("#f-ordem").addEventListener("change", (e) => { filtros.ordem = e.target.value; desenharGrade(); });
  $$("[data-categoria]").forEach((b) =>
    b.addEventListener("click", () => {
      filtros.categoria = b.dataset.categoria;
      $$("[data-categoria]").forEach((x) => x.classList.toggle("ativo", x === b));
      desenharGrade();
    }),
  );
  desenharGrade();
}

function desenharGrade() {
  const termo = filtros.busca.trim().toLowerCase();
  const lista = referencias
    .filter((r) => !filtros.categoria || r.categorias.includes(filtros.categoria))
    .filter((r) => !filtros.anunciante || r.anunciante === filtros.anunciante)
    .filter((r) => !termo || [r.gancho, r.anunciante, r.formato, r.resumo].join(" ").toLowerCase().includes(termo))
    .sort((a, b) => {
      if (filtros.ordem === "nota") return b.nota - a.nota;
      if (filtros.ordem === "dias") return (b.diasNoAr ?? 0) - (a.diasNoAr ?? 0);
      if (filtros.ordem === "recentes") return String(b.inicio).localeCompare(String(a.inicio));
      return (b.relevancia ?? 0) - (a.relevancia ?? 0) || b.nota - a.nota;
    });

  const grade = $("#grade");
  if (!lista.length) {
    grade.innerHTML = `<div class="vazio" style="grid-column:1/-1"><p>Nenhum anúncio com esses filtros.</p></div>`;
    return;
  }
  grade.innerHTML = lista
    .map(
      (r) => `
    <button class="card-ref" data-rel="${esc(r.rel)}">
      <div class="card-midia">
        ${r.capa || r.imagem ? `<img src="${esc(r.capa || r.imagem)}" alt="" loading="lazy" />` : `<div class="sem-midia">sem mídia</div>`}
        ${r.video ? `<video src="${esc(r.video)}" muted loop playsinline preload="none"></video>` : ""}
        ${r.relevancia != null ? `<span class="selo selo-relevancia">${r.relevancia} · Bluma</span>` : ""}
        <span class="selo selo-nota">★ ${r.nota}</span>
        <span class="selo selo-tipo">${r.video ? "▶ vídeo" : "imagem"}</span>
      </div>
      <div class="card-info">
        <div class="card-anunciante"><span>${esc(r.anunciante)}</span><span>${r.diasNoAr ?? "?"} dias</span></div>
        <div class="card-gancho">“${esc(r.gancho)}”</div>
        <div class="chips">${r.categorias.map(chipCategoria).join("")}</div>
      </div>
    </button>`,
    )
    .join("");

  $$(".card-ref", grade).forEach((card) => {
    const video = $("video", card);
    if (video) {
      card.addEventListener("mouseenter", () => video.play().catch(() => {}));
      card.addEventListener("mouseleave", () => { video.pause(); video.currentTime = 0; });
    }
    card.addEventListener("click", () => { location.hash = `#/ref/${card.dataset.rel}`; });
  });
}

// =====================================================================
// Detalhe de um anúncio
// =====================================================================

async function abrirDetalhe(rel) {
  const raiz = $("#detalhe-raiz");
  let d;
  try {
    d = await api(`/api/referencias/${rel}`);
  } catch (erro) {
    toast(erro.message);
    location.hash = "#/referencias";
    return;
  }
  const { anuncio, analise } = d;
  const duracao = Math.max(1, ...analise.roteiro.map((c) => segundos(c.fim)));

  raiz.innerHTML = `
    <div class="detalhe-fundo" id="detalhe-fundo">
      <div class="detalhe" role="dialog" aria-label="Anúncio ${esc(anuncio.id)}">
        <div class="detalhe-midia">
          ${d.video ? `<video id="player" src="${esc(d.video)}" controls playsinline></video>` : d.imagem ? `<img src="${esc(d.imagem)}" alt="Criativo" />` : `<div class="sem-midia" style="color:#b9a6b4;padding:40px;text-align:center">Mídia não disponível</div>`}
          ${analise.roteiro.length ? `
          <div>
            <div class="linha-tempo" id="linha-tempo">
              ${analise.roteiro.map((c, i) => {
                const largura = Math.max(segundos(c.fim) - segundos(c.inicio), 0.5);
                return `<button data-seek="${segundos(c.inicio)}" data-cena="${i}" style="flex:${largura};background:${corFuncao(c.funcao)}" title="${esc(c.inicio)} · ${esc(c.funcao)}">${esc(c.funcao)}</button>`;
              }).join("")}
            </div>
            <div class="legenda-tempo"><span>00:00</span><span>${mmss(duracao)}</span></div>
          </div>` : ""}
          <div class="acoes-midia">
            ${d.video ? `<a class="btn btn-sm" href="${esc(d.video)}" download="${esc(anuncio.id)}.mp4">Baixar vídeo</a>` : ""}
            <a class="btn btn-sm" href="${esc(anuncio.snapshotUrl)}" target="_blank" rel="noopener">Ver na Biblioteca ↗</a>
          </div>
        </div>
        <div class="detalhe-conteudo">
          <div class="detalhe-cabecalho">
            <div class="detalhe-titulo">
              <div>
                <h2>${esc(anuncio.pageName)}</h2>
                <div class="detalhe-meta">
                  <span>Anúncio ${esc(anuncio.id)}</span>
                  <span>No ar desde ${esc(anuncio.inicio ?? "?")} · ${anuncio.diasNoAr ?? "?"} dias</span>
                  ${anuncio.plataformas?.length ? `<span>${esc(anuncio.plataformas.join(", "))}</span>` : ""}
                </div>
              </div>
              <button class="btn btn-icone fechar" id="fechar" title="Fechar (Esc)">✕</button>
            </div>
            <div class="placar">
              <div class="placar-item destaque"><span>Relevância Bluma</span><strong class="nota">${analise.relevanciaParaBluma ?? "-"}<small>/10</small></strong></div>
              <div class="placar-item"><span>Nota do criativo</span><strong class="nota">${analise.nota}<small>/10</small></strong></div>
              <div class="placar-item"><span>Formato</span><strong style="font-size:14px">${esc(analise.formato).slice(0, 60)}</strong></div>
              <div class="placar-item"><span>Duração</span><strong style="font-size:14px">${esc(analise.duracao)}</strong></div>
            </div>
            <div class="chips" style="margin-top:8px">${(analise.categorias || []).map(chipCategoria).join("")}</div>
            <p class="resumo">${esc(analise.resumo)}</p>
            <div class="abas" id="abas">
              <button data-aba="roteiro" class="ativo">Roteiro</button>
              <button data-aba="copy">Copy</button>
              <button data-aba="transcricao">Transcrição</button>
              <button data-aba="direcionamento">Direcionamento Bluma</button>
              ${d.frames.length ? `<button data-aba="frames">Frames</button>` : ""}
            </div>
          </div>
          <div class="detalhe-corpo" id="detalhe-corpo"></div>
        </div>
      </div>
    </div>`;

  const corpo = $("#detalhe-corpo");
  const player = $("#player");
  const abas = { roteiro: abaRoteiro, copy: abaCopy, transcricao: abaTranscricao, direcionamento: abaDirecionamento, frames: abaFrames };
  const mostrar = (nome) => {
    $$("#abas button").forEach((b) => b.classList.toggle("ativo", b.dataset.aba === nome));
    corpo.innerHTML = abas[nome](d);
    corpo.scrollTop = 0;
    sincronizar();
  };
  $$("#abas button").forEach((b) => b.addEventListener("click", () => mostrar(b.dataset.aba)));

  raiz.addEventListener("click", (e) => {
    const seek = e.target.closest("[data-seek]");
    if (seek && player) {
      player.currentTime = Number(seek.dataset.seek);
      player.play().catch(() => {});
    }
  });

  function sincronizar() {
    if (!player) return;
    const t = player.currentTime;
    const indice = analise.roteiro.findIndex((c) => t >= segundos(c.inicio) && t < segundos(c.fim) + 0.5);
    $$("[data-cena]").forEach((el) => el.classList.toggle("atual", Number(el.dataset.cena) === indice));
    const trechos = d.transcricao?.trechos || [];
    const ti = trechos.findIndex((tr) => t >= tr.inicio && t < tr.fim);
    $$("[data-trecho]").forEach((el) => el.classList.toggle("atual", Number(el.dataset.trecho) === ti));
  }
  player?.addEventListener("timeupdate", sincronizar);

  const fechar = () => { location.hash = "#/referencias"; };
  $("#fechar").addEventListener("click", fechar);
  $("#detalhe-fundo").addEventListener("click", (e) => { if (e.target.id === "detalhe-fundo") fechar(); });
  mostrar("roteiro");
}

function fecharDetalhe() {
  $("#detalhe-raiz").innerHTML = "";
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#detalhe-fundo")) location.hash = "#/referencias";
});

function listaCenas(cenas, comSeek) {
  return `<div class="cenas">${cenas
    .map(
      (c, i) => `
    <div class="cena" ${comSeek ? `data-cena="${i}"` : ""}>
      ${comSeek ? `<button class="cena-tempo" data-seek="${segundos(c.inicio)}" title="Ir para este trecho">${esc(c.inicio)}<br>${esc(c.fim)}</button>` : `<div class="cena-tempo">${esc(c.inicio)}<br>${esc(c.fim)}</div>`}
      <div>
        <div class="cena-funcao" style="color:${corFuncao(c.funcao)}">${esc(c.funcao)}</div>
        <dl>
          <dt>Visual</dt><dd>${esc(c.visual) || "-"}</dd>
          ${c.fala ? `<dt>Fala</dt><dd class="fala">“${esc(c.fala)}”</dd>` : ""}
          ${c.textoNaTela ? `<dt>Texto na tela</dt><dd>${esc(c.textoNaTela)}</dd>` : ""}
        </dl>
      </div>
    </div>`,
    )
    .join("")}</div>`;
}

const listaSimples = (itens, classe = "") =>
  itens?.length ? `<ul class="lista ${classe}">${itens.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : `<p style="color:var(--muted)">Nenhum.</p>`;

function abaRoteiro({ analise }) {
  return `
    <div class="secao">
      <h3>Gancho · primeiros segundos</h3>
      <div class="gancho-destaque">
        <blockquote>“${esc(analise.gancho.texto)}”</blockquote>
        <p><strong>Tipo:</strong> ${esc(analise.gancho.tipo)}</p>
        <p><strong>Por que funciona:</strong> ${esc(analise.gancho.porQueFunciona)}</p>
      </div>
    </div>
    <div class="secao">
      <h3>Cena a cena <span class="chip" style="text-transform:none;letter-spacing:0;font-weight:550">${esc(analise.estruturaNarrativa).slice(0, 70)}</span></h3>
      ${listaCenas(analise.roteiro, true)}
    </div>
    <div class="grade-2">
      <div class="secao"><h3>Pontos fortes</h3>${listaSimples(analise.pontosFortes, "positiva")}</div>
      <div class="secao"><h3>Pontos fracos</h3>${listaSimples(analise.pontosFracos, "negativa")}</div>
    </div>
    <div class="secao"><h3>Por que nota ${analise.nota}</h3><p>${esc(analise.justificativaNota)}</p></div>`;
}

function abaCopy({ anuncio, analise }) {
  const c = analise.copy;
  const textos = anuncio.textos || [];
  return `
    <div class="secao">
      <h3>Texto principal${textos.length > 1 ? ` · ${textos.length} variações` : ""}</h3>
      ${textos.length
        ? textos.map((t) => `<div class="texto-original copiavel" style="margin-bottom:8px"><div>${esc(t)}</div>${botaoCopiar(t)}</div>`).join("")
        : `<p style="color:var(--muted)">A Biblioteca não retornou o texto deste anúncio${anuncio.textoPagina ? "; a análise usou o texto visível da página" : ""}.</p>`}
    </div>
    ${anuncio.titulos?.length ? `<div class="secao"><h3>Títulos</h3>${listaSimples(anuncio.titulos)}</div>` : ""}
    <div class="secao">
      <h3>Análise da copy</h3>
      <div class="grade-info">
        <div class="info"><span>Ângulo</span>${esc(c.angulo)}</div>
        <div class="info"><span>Dor / desejo</span>${esc(c.dorOuDesejo)}</div>
        <div class="info"><span>Promessa</span>${esc(c.promessa)}</div>
        <div class="info"><span>Oferta</span>${esc(c.oferta)}</div>
        <div class="info"><span>CTA</span>${esc(c.cta)}</div>
        <div class="info"><span>Tom de voz</span>${esc(c.tomDeVoz)}</div>
        <div class="info"><span>Público provável</span>${esc(analise.publicoProvavel)}</div>
      </div>
    </div>
    <div class="grade-2">
      <div class="secao"><h3>Gatilhos mentais</h3>${listaSimples(c.gatilhos)}</div>
      <div class="secao"><h3>Objeções que quebra</h3>${listaSimples(c.objecoesQuebradas)}</div>
    </div>
    <div class="secao"><h3>Palavras-chave</h3><div class="chips">${c.palavrasChave.map((p) => `<span class="chip">${esc(p)}</span>`).join("")}</div></div>`;
}

function abaTranscricao({ transcricao }) {
  if (!transcricao?.texto && !transcricao?.trechos?.length) {
    return `<div class="vazio"><p>Sem fala neste anúncio (criativo estático ou vídeo só com música).</p></div>`;
  }
  return `
    <div class="secao">
      <h3>Fala com tempos ${botaoCopiar(transcricao.texto, "Copiar texto")}</h3>
      <div class="transcricao">
        ${(transcricao.trechos || [])
          .map((t, i) => `<button class="trecho" data-trecho="${i}" data-seek="${t.inicio}"><code>${mmss(t.inicio)}</code><span>${esc(t.texto)}</span></button>`)
          .join("")}
      </div>
    </div>`;
}

function abaDirecionamento({ anuncio, analise }) {
  const d = analise.direcionamento;
  const briefing = [
    `# Briefing Bluma (referência: ${anuncio.pageName}, anúncio ${anuncio.id})`,
    "", "## Como usar", d.adaptacaoBluma,
    "", "## Ganchos para testar", ...d.ganchosAlternativos.map((g, i) => `${i + 1}. ${g}`),
    "", "## Headlines", ...d.headlinesSugeridas.map((h, i) => `${i + 1}. ${h}`),
    "", "## Roteiro", ...d.roteiroSugerido.map((c) => `- [${c.inicio}-${c.fim}] ${c.funcao}: ${c.visual}${c.fala ? ` | Fala: "${c.fala}"` : ""}${c.textoNaTela ? ` | Tela: ${c.textoNaTela}` : ""}`),
    "", "## Captação", d.briefingCaptacao,
    "", "## Evitar", ...d.oQueEvitar.map((x) => `- ${x}`),
  ].join("\n");
  return `
    <div class="secao">
      <h3>Como a Bluma pode usar ${botaoCopiar(briefing, "Copiar briefing completo")}</h3>
      <div class="direcao-destaque">${esc(d.adaptacaoBluma)}</div>
    </div>
    <div class="secao">
      <h3>Ganchos para testar</h3>
      <ul class="lista numerada">${d.ganchosAlternativos.map((g) => `<li><span>${esc(g)}</span>${botaoCopiar(g)}</li>`).join("")}</ul>
    </div>
    <div class="secao">
      <h3>Headlines e textos</h3>
      <ul class="lista numerada">${d.headlinesSugeridas.map((h) => `<li><span>${esc(h)}</span>${botaoCopiar(h)}</li>`).join("")}</ul>
    </div>
    <div class="secao"><h3>Roteiro sugerido para a Bluma</h3>${listaCenas(d.roteiroSugerido, false)}</div>
    <div class="secao"><h3>Briefing de captação</h3><div class="info" style="font-size:14px">${esc(d.briefingCaptacao)}</div></div>
    <div class="grade-2">
      <div class="secao"><h3>Replicar (estrutura)</h3>${listaSimples(d.oQueCopiar, "positiva")}</div>
      <div class="secao"><h3>Evitar</h3>${listaSimples(d.oQueEvitar, "negativa")}</div>
    </div>`;
}

function abaFrames({ frames }) {
  return `<div class="frames">${frames
    .map((f) => `<button data-seek="${f.segundo}" title="Ir para ${mmss(f.segundo)}"><img src="${esc(f.url)}" alt="" loading="lazy" /><span>${mmss(f.segundo)}</span></button>`)
    .join("")}</div>`;
}

// =====================================================================
// Rodar
// =====================================================================

let fonteEventos = null;
const progresso = { total: 0, atual: 0 };

async function telaRodar() {
  const [config, estado] = await Promise.all([api("/api/config"), api("/api/rodar")]);
  app.innerHTML = `
    <div class="cabecalho-pagina">
      <div>
        <h1>Rodar o espião</h1>
        <p>Escolha quem espionar. O espião baixa os vídeos, transcreve e analisa cada anúncio no seu plano do Claude.</p>
      </div>
    </div>
    <div class="layout-rodar">
      <div>
        <div class="cartao"><div class="cartao-corpo">
          <div class="cartao-titulo">Concorrentes e referências</div>
          <div class="cartao-sub">Os marcados como ativos em Configurar já vêm selecionados.</div>
          <div class="lista-concorrentes">
            ${config.concorrentes.filter((c) => c.pageIds?.length).map((c) => `
              <label class="opcao-concorrente ${c.ativo !== false ? "marcado" : ""}">
                <input type="checkbox" name="concorrente" value="${esc(c.nome)}" ${c.ativo !== false ? "checked" : ""} />
                <div><strong>${esc(c.nome)}</strong><small>${esc(c.porque || c.pageIds.join(", "))}</small></div>
              </label>`).join("")}
          </div>
          <div style="margin-top:18px">
            <label class="rotulo" for="links">Ou cole links da Biblioteca de Anúncios</label>
            <textarea class="campo" id="links" placeholder="Um por linha: link de página (view_all_page_id=…) ou de anúncio (?id=…)"></textarea>
          </div>
          <div class="linha-form">
            <div>
              <label class="rotulo" for="limite">Anúncios por página</label>
              <input class="campo" id="limite" type="number" min="1" max="50" value="${config.anunciosPorConcorrente || 8}" style="width:110px" />
            </div>
            <label class="check"><input type="checkbox" id="refazer" /> Reanalisar os que já existem</label>
            <div style="margin-left:auto;display:flex;gap:8px">
              <button class="btn btn-perigo" id="parar" ${estado.ativa ? "" : "hidden"}>Parar</button>
              <button class="btn btn-primario" id="rodar" ${estado.ativa ? "disabled" : ""}>▶ Rodar espião</button>
            </div>
          </div>
          <div class="progresso" id="progresso" ${estado.ativa ? "" : "hidden"}><div></div></div>
          <div class="progresso-texto" id="progresso-texto" ${estado.ativa ? "" : "hidden"}><span></span><span></span></div>
          <div class="console" id="console"><div class="vazio-console">O registro da execução aparece aqui.</div></div>
        </div></div>
      </div>
      <div class="cartao ambiente"><div class="cartao-corpo">
        <div class="cartao-titulo">Seu computador</div>
        <div class="cartao-sub">O que o espião precisa para rodar.</div>
        <ul id="ambiente"><li><small>Verificando…</small></li></ul>
      </div></div>
    </div>`;

  $$(".opcao-concorrente input").forEach((i) => i.addEventListener("change", () => i.closest("label").classList.toggle("marcado", i.checked)));
  $("#rodar").addEventListener("click", iniciar);
  $("#parar").addEventListener("click", async () => { await api("/api/rodar/parar", { method: "POST" }); });
  conectarEventos();

  api("/api/ambiente").then(({ itens }) => {
    $("#ambiente").innerHTML = itens
      .map((i) => {
        const classe = i.ok ? "ok" : i.opcional ? "opcional" : "falta";
        return `<li><span class="status-icone ${classe}">${i.ok ? "✓" : i.opcional ? "–" : "!"}</span>
          <div><strong>${esc(i.nome)}</strong><small>${i.ok || i.opcional ? esc(String(i.detalhe || "ok").slice(0, 80)) : `<code>${esc(i.dica)}</code>`}</small></div></li>`;
      })
      .join("");
  });
}

async function iniciar() {
  const concorrentes = $$("input[name=concorrente]:checked").map((i) => i.value);
  Object.assign(progresso, { total: 0, atual: 0 });
  try {
    await api("/api/rodar", {
      method: "POST",
      body: { concorrentes, links: $("#links").value, limite: Number($("#limite").value), refazer: $("#refazer").checked },
    });
    toast("Espião iniciado");
  } catch (erro) {
    toast(erro.message);
  }
}

function conectarEventos() {
  fonteEventos?.close();
  fonteEventos = new EventSource("/api/rodar/eventos");
  let primeiro = true;
  fonteEventos.onmessage = (msg) => {
    const ev = JSON.parse(msg.data);
    const consoleEl = $("#console");
    if (consoleEl) {
      if (primeiro || /^Iniciando/.test(ev.texto)) { consoleEl.innerHTML = ""; primeiro = false; }
      const linha = document.createElement("div");
      linha.className = `l-${ev.tipo}`;
      const hora = new Date(ev.em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      linha.textContent = `${hora}  ${ev.tipo === "ferramenta" ? "→ " : ""}${ev.texto}`;
      consoleEl.appendChild(linha);
      consoleEl.scrollTop = consoleEl.scrollHeight;
    }
    const m = /^\[(\d+)\/(\d+)\]/.exec(ev.texto);
    if (m) Object.assign(progresso, { atual: Number(m[1]), total: Number(m[2]) });
    if (/^(\d+) anúncio\(s\) na fila/.test(ev.texto)) progresso.total = Number(ev.texto.match(/^(\d+)/)[1]);
    atualizarEstado(ev.tipo !== "fim", ev);
  };
}

function atualizarEstado(ativa, ev) {
  $("#pilula-execucao").hidden = !ativa;
  const rodar = $("#rodar");
  if (rodar) {
    rodar.disabled = ativa;
    $("#parar").hidden = !ativa;
    $("#progresso").hidden = !ativa && !progresso.total;
    $("#progresso-texto").hidden = !ativa && !progresso.total;
    const pct = progresso.total ? Math.round((progresso.atual / progresso.total) * 100) : ativa ? 5 : 100;
    $("#progresso div").style.width = `${ev?.tipo === "fim" ? 100 : pct}%`;
    $("#progresso div").style.background = ev?.tipo === "fim" && /erro/i.test(ev.texto) ? "var(--err)" : "";
    const [esq, dir] = $$("#progresso-texto span");
    esq.textContent = ev?.tipo === "fim" ? ev.texto : progresso.total ? `Anúncio ${progresso.atual} de ${progresso.total}` : "Preparando…";
    dir.innerHTML = ev?.tipo === "fim" ? `<a href="#/referencias">Ver referências →</a>` : "";
  }
  if (ev?.tipo === "fim") toast(ev.texto);
}

// =====================================================================
// Configurar
// =====================================================================

async function telaConfig() {
  const [config, marca] = await Promise.all([api("/api/config"), api("/api/marca")]);
  const desenhar = () => {
    app.innerHTML = `
      <div class="cabecalho-pagina">
        <div><h1>Configurar</h1><p>Quem espionar, quantos anúncios analisar e o contexto da marca usado em toda análise.</p></div>
        <button class="btn btn-escuro" id="salvar-config">Salvar alterações</button>
      </div>
      <div class="layout-config">
        <div class="cartao largo"><div class="cartao-corpo">
          <div class="cartao-titulo">Concorrentes e referências</div>
          <div class="cartao-sub">Podem ser de nichos vizinhos: serviço sendo feito, delivery, UGC, depoimento.</div>
          <table class="tabela">
            <thead><tr><th style="width:60px">Ativo</th><th>Nome</th><th>Página / busca</th><th>Por que espionar</th><th style="width:60px"></th></tr></thead>
            <tbody>
              ${config.concorrentes.map((c, i) => `
                <tr>
                  <td><label class="interruptor"><input type="checkbox" data-ativo="${i}" ${c.ativo !== false ? "checked" : ""} /><span></span></label></td>
                  <td><strong>${esc(c.nome)}</strong></td>
                  <td class="mono">${c.pageIds?.length ? c.pageIds.map((p) => `<a href="https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${esc(config.pais)}&view_all_page_id=${esc(p)}" target="_blank" rel="noopener">${esc(p)}</a>`).join(", ") : `“${esc(c.termos || "")}”`}</td>
                  <td>${esc(c.porque || "")}</td>
                  <td><button class="btn btn-sm btn-perigo" data-remover="${i}" title="Remover">✕</button></td>
                </tr>`).join("")}
            </tbody>
          </table>
          <div class="form-adicionar">
            <div><label class="rotulo">Nome</label><input class="campo" id="novo-nome" placeholder="Ex.: Studio X" /></div>
            <div><label class="rotulo">Link da Biblioteca ou page ID</label><input class="campo" id="novo-link" placeholder="…view_all_page_id=123 ou 123" /></div>
            <div><label class="rotulo">Por que</label><input class="campo" id="novo-porque" placeholder="Ex.: UGC de unhas" /></div>
            <button class="btn btn-primario" id="adicionar">Adicionar</button>
          </div>
        </div></div>

        <div class="cartao"><div class="cartao-corpo">
          <div class="cartao-titulo">Parâmetros</div>
          <div class="cartao-sub">Valem para todas as execuções.</div>
          <div class="parametros">
            <div><label class="rotulo">Anúncios por concorrente</label><input class="campo" type="number" min="1" max="50" data-param="anunciosPorConcorrente" value="${config.anunciosPorConcorrente}" /></div>
            <div><label class="rotulo">País</label><input class="campo" data-param="pais" value="${esc(config.pais)}" maxlength="2" /></div>
            <div><label class="rotulo">Segundos entre frames</label><input class="campo" type="number" min="1" data-param="segundosEntreFrames" value="${config.segundosEntreFrames}" /></div>
            <div><label class="rotulo">Máximo de frames</label><input class="campo" type="number" min="4" max="40" data-param="maxFrames" value="${config.maxFrames}" /></div>
            <div><label class="rotulo">Modelo (vazio = padrão)</label><input class="campo" data-param="modelo" value="${esc(config.modelo || "")}" placeholder="padrão da sua conta" /></div>
            <div><label class="rotulo">Tipo de anúncio</label>
              <select class="campo" data-param="somenteVideo"><option value="true" ${config.somenteVideo ? "selected" : ""}>Só vídeos</option><option value="false" ${config.somenteVideo ? "" : "selected"}>Vídeos e imagens</option></select></div>
          </div>
        </div></div>

        <div class="cartao"><div class="cartao-corpo">
          <div class="cartao-titulo" style="display:flex;justify-content:space-between;align-items:center">Contexto da marca <button class="btn btn-sm" id="salvar-marca">Salvar contexto</button></div>
          <div class="cartao-sub">Vai junto em toda análise para o direcionamento falar a língua da Bluma.</div>
          <textarea class="campo marca-texto" id="marca">${esc(marca.texto)}</textarea>
        </div></div>
      </div>`;

    $$("[data-ativo]").forEach((el) => el.addEventListener("change", () => { config.concorrentes[el.dataset.ativo].ativo = el.checked; }));
    $$("[data-remover]").forEach((el) =>
      el.addEventListener("click", () => {
        const c = config.concorrentes[el.dataset.remover];
        if (confirm(`Remover ${c.nome}?`)) { config.concorrentes.splice(Number(el.dataset.remover), 1); desenhar(); }
      }),
    );
    $("#adicionar").addEventListener("click", () => {
      const nome = $("#novo-nome").value.trim();
      const link = $("#novo-link").value.trim();
      let pageId = /^\d{6,}$/.test(link) ? link : null;
      try { pageId ??= new URL(link).searchParams.get("view_all_page_id"); } catch { /* não é URL */ }
      if (!nome || !pageId) return toast("Informe um nome e um link de página (view_all_page_id) ou page ID.");
      config.concorrentes.unshift({ nome, pageIds: [pageId], porque: $("#novo-porque").value.trim(), ativo: true });
      desenhar();
      toast("Adicionado. Lembre de salvar.");
    });
    $("#salvar-config").addEventListener("click", async () => {
      $$("[data-param]").forEach((el) => {
        const k = el.dataset.param;
        config[k] = el.type === "number" ? Number(el.value) : k === "somenteVideo" ? el.value === "true" : k === "pais" ? el.value.toUpperCase() : el.value;
      });
      try { await api("/api/config", { method: "PUT", body: config }); toast("Configuração salva"); } catch (e) { toast(e.message); }
    });
    $("#salvar-marca").addEventListener("click", async () => {
      try { await api("/api/marca", { method: "PUT", body: { texto: $("#marca").value } }); toast("Contexto salvo"); } catch (e) { toast(e.message); }
    });
  };
  desenhar();
}

// =====================================================================
// Rotas
// =====================================================================

let telaAtual = null;
async function rotear() {
  const hash = location.hash || "#/referencias";
  const [, rota, ...resto] = hash.split("/");
  const tela = rota === "ref" ? "referencias" : rota;
  $$(".nav a").forEach((a) => a.classList.toggle("ativo", a.dataset.rota === tela));

  if (tela !== telaAtual || (rota !== "ref" && !resto.length && tela === "referencias" && !referencias.length)) {
    telaAtual = tela;
    try {
      if (tela === "rodar") await telaRodar();
      else if (tela === "config") await telaConfig();
      else await telaReferencias();
    } catch (erro) {
      app.innerHTML = `<div class="vazio"><h2>Algo deu errado</h2><p>${esc(erro.message)}</p></div>`;
    }
  }
  if (rota === "ref" && resto.length) abrirDetalhe(resto.join("/"));
  else fecharDetalhe();
}

window.addEventListener("hashchange", rotear);
rotear();
api("/api/rodar").then((e) => { $("#pilula-execucao").hidden = !e.ativa; if (e.ativa && !fonteEventos) conectarEventos(); }).catch(() => {});
