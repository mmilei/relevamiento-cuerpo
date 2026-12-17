// Regenera prompt-agente.js desde docs/para-agentes.md (la app no puede leer archivos locales desde file://).
// Uso: node tools/generar-prompt.js   (correrlo cada vez que se edite docs/para-agentes.md)
const fs = require("fs"), path = require("path");
const raiz = path.join(__dirname, "..");
const md = fs.readFileSync(path.join(raiz, "docs", "para-agentes.md"), "utf8").replace(/\r\n/g, "\n");
fs.writeFileSync(path.join(raiz, "prompt-agente.js"),
  "// Generado por tools/generar-prompt.js desde docs/para-agentes.md. No editar a mano.\nwindow.PROMPT_AGENTE = " + JSON.stringify(md) + ";\n");
