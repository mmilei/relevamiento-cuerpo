// Regenera prompt-agente.js desde docs/para-agentes.md (español) y docs/para-agentes.en.md (inglés).
// La app no puede leer archivos locales desde file://, por eso los docs se embeben en un script.
// Uso: node tools/generar-prompt.js   (correrlo cada vez que se edite alguno de los dos docs)
const fs = require("fs"), path = require("path");
const raiz = path.join(__dirname, "..");
const leer = f => fs.readFileSync(path.join(raiz, "docs", f), "utf8").replace(/\r\n/g, "\n");
fs.writeFileSync(path.join(raiz, "prompt-agente.js"),
  "// Generado por tools/generar-prompt.js desde docs/para-agentes.md y docs/para-agentes.en.md. No editar a mano.\n" +
  "window.PROMPT_AGENTE = " + JSON.stringify({ es: leer("para-agentes.md"), en: leer("para-agentes.en.md") }) + ";\n");
