import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { alvosDeUrls, normalizar, resumirAnunciantes } from "../espiao/lib/biblioteca.mjs";
import { extrairAudio, extrairFrames } from "../espiao/lib/midia.mjs";
import { paraSrt } from "../espiao/lib/transcricao.mjs";
import { Analise, schemaJson } from "../espiao/lib/analise.mjs";
import { atualizarIndice, gravarReferencia, pastaDoAnuncio, slug } from "../espiao/lib/saida.mjs";

const cena = (inicio, fim, funcao) => ({ inicio, fim, funcao, visual: "Mulher no sofá", fala: "Oi | tudo bem?", textoNaTela: "" });

const analiseFalsa = {
  resumo: "Vende manicure em casa.",
  categorias: ["ugc", "servico-sendo-feito"],
  relevanciaParaBluma: 9,
  formato: "UGC selfie",
  duracao: "15s",
  gancho: { texto: "Cansada de fila no salão?", tipo: "dor", porQueFunciona: "Nomeia a dor." },
  estruturaNarrativa: "PAS",
  roteiro: [cena("00:00", "00:03", "gancho"), cena("00:03", "00:15", "CTA")],
  copy: {
    angulo: "Conveniência", dorOuDesejo: "Falta de tempo", promessa: "Unha feita em casa", oferta: "30% off",
    cta: "Baixe o app", gatilhos: ["urgência"], tomDeVoz: "Leve", objecoesQuebradas: ["preço"], palavrasChave: ["casa"],
  },
  publicoProvavel: "Mulheres 25-45",
  pontosFortes: ["Gancho rápido"],
  pontosFracos: ["CTA fraco"],
  nota: 8,
  justificativaNota: "Bom gancho.",
  direcionamento: {
    oQueCopiar: ["Abrir com a dor"], oQueEvitar: ["Promessa de preço"], adaptacaoBluma: "Usar com spa dos pés.",
    roteiroSugerido: [cena("00:00", "00:05", "gancho")], ganchosAlternativos: ["G1"], headlinesSugeridas: ["H1"],
    briefingCaptacao: "Vertical 9:16.",
  },
};

test("normaliza o formato da busca via MCP (epoch em segundos)", () => {
  const a = normalizar({
    id: 2568984803589490, page_id: 364721450401244, page_name: "Bluma",
    ad_creative_link_title: "30% off no seu primeiro agendamento", ad_delivery_start_time: 1796921897,
  });
  assert.equal(a.id, "2568984803589490");
  assert.equal(a.pageId, "364721450401244");
  assert.deepEqual(a.titulos, ["30% off no seu primeiro agendamento"]);
  assert.match(a.inicio, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(a.snapshotUrl, "https://www.facebook.com/ads/library/?id=2568984803589490");
});

test("normaliza o formato da Graph API e descarta títulos vazios", () => {
  const a = normalizar({
    id: "1", page_name: "X", ad_delivery_start_time: "2026-11-01", ad_delivery_stop_time: "2026-11-11",
    ad_creative_bodies: ["Texto", "Texto"], ad_creative_link_titles: ["  |  |  "],
  });
  assert.equal(a.diasNoAr, 10);
  assert.deepEqual(a.textos, ["Texto"]);
  assert.deepEqual(a.titulos, []);
});

test("resume anunciantes por página", () => {
  const r = resumirAnunciantes([
    normalizar({ id: "1", page_id: "9", page_name: "A" }),
    normalizar({ id: "2", page_id: "9", page_name: "A" }),
    normalizar({ id: "3", page_id: "8", page_name: "B" }),
  ]);
  assert.deepEqual(r.map((x) => [x.pageName, x.anuncios]), [["A", 2], ["B", 1]]);
});

test("slug e pasta do anúncio", () => {
  assert.equal(slug("Decolores Beauty — Spa & Unhas!"), "decolores-beauty-spa-unhas");
  const pasta = pastaDoAnuncio("/r", normalizar({ id: "7", page_name: "Bluma", ad_delivery_start_time: "2026-12-01" }));
  assert.equal(pasta, path.join("/r", "bluma", "2026-12-01_7"));
});

test("srt com timestamps corretos", () => {
  assert.equal(paraSrt([{ inicio: 1.5, fim: 62.25, texto: "Oi" }]), "1\n00:00:01,500 --> 00:01:02,250\nOi\n");
});

test("o schema da análise vira JSON Schema para o claude -p", () => {
  const schema = schemaJson();
  assert.equal(schema.type, "object");
  assert.ok(schema.properties.direcionamento && schema.properties.categorias);
  assert.equal(schema.$schema, undefined);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(schema)));
  assert.doesNotThrow(() => Analise.parse(analiseFalsa));
});

test("extrai frames e áudio de um vídeo com ffmpeg", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "espiao-"));
  const video = path.join(dir, "video.mp4");
  execFileSync("ffmpeg", [
    "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=duration=7:size=320x568:rate=15",
    "-f", "lavfi", "-i", "sine=frequency=440:duration=7", "-shortest", "-c:v", "libx264", "-c:a", "aac", video,
  ]);
  const { duracao, frames } = await extrairFrames(video, path.join(dir, "frames"), { segundosEntreFrames: 2, maxFrames: 24 });
  assert.ok(duracao > 6.5 && duracao < 7.5);
  assert.deepEqual(frames.map((f) => f.segundo), [0, 2, 4, 6]);
  assert.ok(await extrairAudio(video, path.join(dir, "audio.mp3")));
});

test("grava a pasta de referência e o índice", async () => {
  const raiz = await mkdtemp(path.join(tmpdir(), "referencias-"));
  const anuncio = normalizar({
    id: "42", page_id: "1", page_name: "Concorrente X", ad_delivery_start_time: "2026-11-01",
    ad_creative_bodies: ["Unha feita sem sair de casa."], ad_creative_link_titles: ["Baixe o app"],
  });
  const pasta = pastaDoAnuncio(raiz, anuncio);
  const transcricao = { texto: "Cansada de fila?", trechos: [{ inicio: 0, fim: 2, texto: "Cansada de fila?" }] };
  await gravarReferencia(pasta, { anuncio, analise: analiseFalsa, transcricao, midia: { video: "video.mp4" } });

  const arquivos = (await readdir(pasta)).sort();
  assert.deepEqual(arquivos, ["analise.json", "anuncio.json", "copy.md", "direcionamento.md", "roteiro.md", "transcricao.json", "transcricao.md", "transcricao.srt"]);
  const roteiro = await readFile(path.join(pasta, "roteiro.md"), "utf8");
  assert.match(roteiro, /\| 1 \| 00:00–00:03 \| gancho \| Mulher no sofá \| Oi \\\| tudo bem\? \| - \|/);
  assert.match(await readFile(path.join(pasta, "copy.md"), "utf8"), /> Unha feita sem sair de casa\./);

  assert.equal(await atualizarIndice(raiz), 1);
  assert.match(await readFile(path.join(raiz, "README.md"), "utf8"), /\| 9 \| 8 \| Concorrente X \| ugc, servico-sendo-feito \|/);
});

test("lê links da Biblioteca de Anúncios", () => {
  const url =
    "https://web.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&media_type=all" +
    "&search_type=page&sort_data[direction]=desc&view_all_page_id=126610033880224";
  assert.deepEqual(alvosDeUrls([url, "https://www.facebook.com/ads/library/?id=99"]), [
    { nome: "Página 126610033880224", pageIds: ["126610033880224"], pais: "BR", somenteVideo: undefined },
  ]);
});
