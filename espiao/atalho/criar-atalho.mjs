#!/usr/bin/env node
// Cria um atalho "Espião Bluma" na área de trabalho que abre a interface do espião no navegador.
//   npm run espiao:atalho
// Funciona no Windows (.lnk), no Mac (.command) e no Linux (.desktop).
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, "..", "..");
const servidor = path.join(raiz, "espiao", "ui", "servidor.mjs");
const node = process.execPath; // caminho absoluto: o atalho funciona mesmo se o node não estiver no PATH
const NOME = "Espião Bluma";

function areaDeTrabalho() {
  if (process.platform === "win32") {
    // Respeita área de trabalho redirecionada (ex.: OneDrive).
    return powershell("[Environment]::GetFolderPath('Desktop')").trim();
  }
  if (process.platform === "linux") {
    try {
      const dir = execFileSync("xdg-user-dir", ["DESKTOP"], { encoding: "utf8" }).trim();
      if (dir && existsSync(dir)) return dir;
    } catch {
      // sem xdg-user-dir
    }
  }
  return path.join(os.homedir(), "Desktop");
}

function powershell(script) {
  const codificado = Buffer.from(script, "utf16le").toString("base64");
  return execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", codificado], { encoding: "utf8" });
}

const ps = (texto) => `'${String(texto).replace(/'/g, "''")}'`;

function criarWindows(destinoDir) {
  const lancador = path.join(aqui, "abrir-espiao.cmd");
  writeFileSync(
    lancador,
    [
      "@echo off",
      "title Espiao de anuncios - Bluma",
      `cd /d "${raiz}"`,
      `"${node}" "${servidor}" --abrir`,
      "if errorlevel 1 pause",
      "",
    ].join("\r\n"),
  );
  const atalho = path.join(destinoDir, `${NOME}.lnk`);
  powershell(`
    $s = (New-Object -ComObject WScript.Shell).CreateShortcut(${ps(atalho)})
    $s.TargetPath = ${ps(lancador)}
    $s.WorkingDirectory = ${ps(raiz)}
    $s.IconLocation = ${ps(path.join(aqui, "icone.ico"))}
    $s.Description = 'Abre o espião de anúncios da Bluma'
    $s.WindowStyle = 7
    $s.Save()
  `);
  return atalho;
}

function criarMac(destinoDir) {
  const atalho = path.join(destinoDir, `${NOME}.command`);
  writeFileSync(
    atalho,
    `#!/bin/zsh\n# Abre o espião de anúncios da Bluma. Feche esta janela para encerrar.\ncd "${raiz}" || exit 1\n"${node}" "${servidor}" --abrir\n`,
  );
  chmodSync(atalho, 0o755);
  try {
    // Aplica o ícone da Bluma no arquivo (opcional; se falhar, fica o ícone padrão).
    const icone = path.join(aqui, "icone.png");
    execFileSync("osascript", [
      "-l", "JavaScript", "-e",
      `ObjC.import("AppKit"); $.NSWorkspace.sharedWorkspace.setIconForFileOptions($.NSImage.alloc.initWithContentsOfFile(${JSON.stringify(icone)}), ${JSON.stringify(atalho)}, 0)`,
    ]);
  } catch {
    // sem ícone personalizado
  }
  return atalho;
}

function criarLinux(destinoDir) {
  const conteudo = [
    "[Desktop Entry]",
    "Type=Application",
    `Name=${NOME}`,
    "Comment=Abre o espião de anúncios da Bluma",
    `Exec=sh -c 'cd "${raiz}" && "${node}" "${servidor}" --abrir'`,
    `Icon=${path.join(aqui, "icone.png")}`,
    "Terminal=true",
    "Categories=Utility;",
    "",
  ].join("\n");
  const atalho = path.join(destinoDir, "espiao-bluma.desktop");
  writeFileSync(atalho, conteudo);
  chmodSync(atalho, 0o755);
  try {
    execFileSync("gio", ["set", atalho, "metadata::trusted", "true"], { stdio: "ignore" });
  } catch {
    // fora do GNOME: o usuário pode precisar clicar em "Permitir execução"
  }
  return atalho;
}

try {
  const destino = process.argv[2] || areaDeTrabalho();
  if (!existsSync(destino)) throw new Error(`Área de trabalho não encontrada em ${destino}`);
  const criar = { win32: criarWindows, darwin: criarMac }[process.platform] || criarLinux;
  const atalho = criar(destino);
  console.log(`\n  Atalho criado: ${atalho}\n  Clique duas vezes nele para abrir o espião no navegador.\n`);
} catch (erro) {
  console.error(`\n  Não foi possível criar o atalho: ${erro.message}\n`);
  process.exit(1);
}
