// Monta a pasta de referência de cada anúncio e o índice geral.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { paraSrt, tempo } from "./transcricao.mjs";

export function slug(texto) {
  return (
    String(texto)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "sem-nome"
  );
}

export function pastaDoAnuncio(raiz, anuncio) {
  return path.join(raiz, slug(anuncio.pageName), `${anuncio.inicio ?? "sem-data"}_${anuncio.id}`);
}

const celula = (t) => String(t ?? "").replace(/\|/g, "\\|").replace(/\n+/g, " ").trim() || "-";
const itens = (arr) => (arr?.length ? arr.map((x) => `- ${x}`).join("\n") : "- (nenhum)");

function tabelaRoteiro(cenas) {
  if (!cenas?.length) return "_Sem roteiro._";
  return [
    "| # | Tempo | Função | Visual | Fala | Texto na tela |",
    "|---|---|---|---|---|---|",
    ...cenas.map((c, i) =>
      `| ${i + 1} | ${c.inicio}–${c.fim} | ${celula(c.funcao)} | ${celula(c.visual)} | ${celula(c.fala)} | ${celula(c.textoNaTela)} |`,
    ),
  ].join("\n");
}

function cabecalho(anuncio) {
  return [
    `**Anunciante:** ${anuncio.pageName}  `,
    `**ID do anúncio:** ${anuncio.id}  `,
    `**No ar desde:** ${anuncio.inicio ?? "?"} (${anuncio.diasNoAr ?? "?"} dias)  `,
    `**Plataformas:** ${anuncio.plataformas.join(", ") || "?"}  `,
    `**Link:** ${anuncio.snapshotUrl}`,
  ].join("\n");
}

export function renderCopy(anuncio, analise) {
  const c = analise.copy;
  return `# Copy: ${anuncio.pageName} (${anuncio.id})

${cabecalho(anuncio)}

## Copy original

### Texto principal
${anuncio.textos.length ? anuncio.textos.map((t, i) => `**Variação ${i + 1}:**\n\n> ${t.replace(/\n/g, "\n> ")}`).join("\n\n") : "_Não disponível._"}

### Títulos
${itens(anuncio.titulos)}

### Descrições
${itens(anuncio.descricoes)}

## Análise da copy

| | |
|---|---|
| **Ângulo** | ${celula(c.angulo)} |
| **Dor / desejo** | ${celula(c.dorOuDesejo)} |
| **Promessa** | ${celula(c.promessa)} |
| **Oferta** | ${celula(c.oferta)} |
| **CTA** | ${celula(c.cta)} |
| **Tom de voz** | ${celula(c.tomDeVoz)} |
| **Público provável** | ${celula(analise.publicoProvavel)} |

### Gatilhos mentais
${itens(c.gatilhos)}

### Objeções que quebra
${itens(c.objecoesQuebradas)}

### Palavras-chave
${c.palavrasChave.join(", ") || "-"}
`;
}

export function renderRoteiro(anuncio, analise) {
  return `# Roteiro: ${anuncio.pageName} (${anuncio.id})

${cabecalho(anuncio)}

**Resumo:** ${analise.resumo}

| Formato | Categorias | Duração | Estrutura | Nota | Relevância p/ Bluma |
|---|---|---|---|---|---|
| ${celula(analise.formato)} | ${celula(analise.categorias?.join(", "))} | ${celula(analise.duracao)} | ${celula(analise.estruturaNarrativa)} | **${analise.nota}/10** | **${analise.relevanciaParaBluma ?? "-"}/10** |

## Gancho (primeiros segundos)
> ${analise.gancho.texto}

- **Tipo:** ${analise.gancho.tipo}
- **Por que funciona:** ${analise.gancho.porQueFunciona}

## Cena a cena
${tabelaRoteiro(analise.roteiro)}

## Pontos fortes
${itens(analise.pontosFortes)}

## Pontos fracos
${itens(analise.pontosFracos)}

## Nota ${analise.nota}/10
${analise.justificativaNota}
`;
}

export function renderDirecionamento(anuncio, analise) {
  const d = analise.direcionamento;
  return `# Direcionamento para a Bluma

Referência: **${anuncio.pageName}**, anúncio ${anuncio.id} (${anuncio.diasNoAr ?? "?"} dias no ar, nota ${analise.nota}/10,
relevância para a Bluma ${analise.relevanciaParaBluma ?? "-"}/10, categorias: ${analise.categorias?.join(", ") || "-"})

## Como usar essa referência
${d.adaptacaoBluma}

## O que replicar (estrutura, não o conteúdo)
${itens(d.oQueCopiar)}

## O que evitar
${itens(d.oQueEvitar)}

## Ganchos para testar
${d.ganchosAlternativos.map((g, i) => `${i + 1}. ${g}`).join("\n")}

## Headlines / textos principais
${d.headlinesSugeridas.map((h, i) => `${i + 1}. ${h}`).join("\n")}

## Roteiro sugerido para a Bluma
${tabelaRoteiro(d.roteiroSugerido)}

## Briefing de captação
${d.briefingCaptacao}
`;
}

export function renderTranscricao(anuncio, transcricao) {
  if (!transcricao) return `# Transcrição: ${anuncio.id}\n\n_Sem áudio (criativo estático ou vídeo sem trilha)._\n`;
  const trechos = transcricao.trechos?.length
    ? transcricao.trechos.map((t) => `**[${tempo(t.inicio)}]** ${t.texto}`).join("\n\n")
    : transcricao.texto;
  return `# Transcrição: ${anuncio.pageName} (${anuncio.id})\n\n${trechos || "_Sem fala detectada._"}\n\n---\n\n## Texto corrido\n\n${transcricao.texto || "-"}\n`;
}

/** Grava os arquivos de texto da pasta de referência. */
export async function gravarReferencia(pasta, { anuncio, analise, transcricao, midia }) {
  await mkdir(pasta, { recursive: true });
  const arquivos = {
    "copy.md": renderCopy(anuncio, analise),
    "roteiro.md": renderRoteiro(anuncio, analise),
    "direcionamento.md": renderDirecionamento(anuncio, analise),
    "transcricao.md": renderTranscricao(anuncio, transcricao),
    "anuncio.json": JSON.stringify({ ...anuncio, midia }, null, 2),
    "analise.json": JSON.stringify(analise, null, 2),
  };
  if (transcricao) arquivos["transcricao.json"] = JSON.stringify(transcricao, null, 2);
  if (transcricao?.trechos?.length) arquivos["transcricao.srt"] = paraSrt(transcricao.trechos);
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    await writeFile(path.join(pasta, nome), conteudo);
  }
}

/** Reescreve referencias/README.md com uma tabela de todos os anúncios analisados. */
export async function atualizarIndice(raiz) {
  const linhas = [];
  for (const concorrente of await subpastas(raiz)) {
    for (const ad of await subpastas(path.join(raiz, concorrente))) {
      const pasta = path.join(raiz, concorrente, ad);
      try {
        const anuncio = JSON.parse(await readFile(path.join(pasta, "anuncio.json"), "utf8"));
        const analise = JSON.parse(await readFile(path.join(pasta, "analise.json"), "utf8"));
        linhas.push({ anuncio, analise, rel: `${concorrente}/${ad}` });
      } catch {
        // pasta incompleta (análise falhou no meio): ignora no índice
      }
    }
  }
  linhas.sort(
    (a, b) =>
      (b.analise.relevanciaParaBluma ?? 0) - (a.analise.relevanciaParaBluma ?? 0) ||
      b.analise.nota - a.analise.nota ||
      (b.anuncio.diasNoAr ?? 0) - (a.anuncio.diasNoAr ?? 0),
  );
  const md = `# Referências de anúncios dos concorrentes

Gerado pelo espião de anúncios em ${new Date().toISOString().slice(0, 16).replace("T", " ")}.
Ordenado pela relevância para a Bluma, depois pela nota e pelos dias no ar. Cada pasta tem: \`video.mp4\` (ou \`imagem.jpg\`), \`copy.md\`,
\`transcricao.md\`, \`roteiro.md\`, \`direcionamento.md\` e \`frames/\`.

| Relevância | Nota | Anunciante | Categorias | Dias no ar | Formato | Gancho | Pasta |
|---|---|---|---|---|---|---|---|
${linhas
  .map(
    ({ anuncio, analise, rel }) =>
      `| ${analise.relevanciaParaBluma ?? "-"} | ${analise.nota} | ${celula(anuncio.pageName)} | ${celula(analise.categorias?.join(", "))} | ${anuncio.diasNoAr ?? "?"} | ${celula(analise.formato)} | ${celula(analise.gancho.texto).slice(0, 90)} | [${anuncio.id}](./${rel}/) |`,
  )
  .join("\n")}
`;
  await mkdir(raiz, { recursive: true });
  await writeFile(path.join(raiz, "README.md"), md);
  return linhas.length;
}

async function subpastas(dir) {
  const itens = await readdir(dir, { withFileTypes: true }).catch(() => []);
  return itens.filter((i) => i.isDirectory()).map((i) => i.name).sort();
}
