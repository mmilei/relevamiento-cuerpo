# Relevamiento del cuerpo

A single-page tool to survey your own body from head to toe after years without seeing a doctor. For each zone you say when you last had a checkup and what bothers you; at the end you get a prioritized list of medical appointments and one short brief per specialist, written to be read aloud in the consultation.

![Summary screen with the ordered appointments](docs/captura.png)

It is a planning aid, not a diagnostic tool. The UI is in Spanish (rioplatense).

## Use

Open `index.html` by double click (it runs from `file://`; no server, no build, no install). An internet connection is needed once per load because the 3D viewer, three.js, is fetched from a CDN.

1. **Antes de arrancar**: sex, age, medication, physical activity, allergies, history, family history and anything else you want to add. These adjust which questions you see. The **Ver ejemplo** button loads a fictional person so you can see the result without filling anything in.
2. One step per zone, head to toe. Click on the model to jump to a zone. **Nada en esta zona** answers "no" to whatever is left.
3. **Preguntas extra**: when some answers look related (for example snoring plus tiredness), a few follow-up questions appear.
4. **Turnos y minutas**: appointments in order, with the reason for each position, and a brief per specialist that can be printed, copied or downloaded.

Progress is saved in the browser's `localStorage`, so you can stop and continue another day.

## Privacy

Everything is computed and stored in your browser. Nothing is sent anywhere, there are no analytics, and the only network request is three.js from `cdn.jsdelivr.net`. Your answers leave the page only if you download an export or press **Copiar prompt para tu agente** and paste it somewhere.

## Export

| Button | Result |
|--------|--------|
| Descargar .md | Plain CommonMark: ordered appointment checklist and one brief per specialist. Renders on GitHub and in any notes app (for example Obsidian). |
| Descargar .json / Cargar .json | Structured export, versioned, that can be loaded back. Format: [docs/formato-export.md](docs/formato-export.md). |
| Copiar prompt para tu agente | Instructions for an AI assistant plus the JSON, in one block ready to paste into any chat assistant. |

## For AI agents

The survey connects findings only through a fixed set of rules. An assistant can go further: link findings that look unrelated, ask a few follow-up questions and adjust the appointment list. [docs/para-agentes.md](docs/para-agentes.md) is the prompt for that role (careful triage, never diagnose, red flags first); the app copies it together with the export. If you edit that file, run `node tools/generar-prompt.js` to regenerate `prompt-agente.js`, because the page cannot read local files from `file://`.

## Adapting the content

All content lives in `data.js`; no code change is needed to add or edit questions. Sources and the reasoning behind each interval are in [FUENTES.md](FUENTES.md).

- `ESPECIALISTAS`: specialists by id.
- `ZONAS`: zones, each with `items`. Item types: `control` (when was the last checkup; overdue if older than `cada` months), `sintoma` (yes/no, intensity, since when, note; `alerta: true` marks a red flag), `pregunta` (yes/no; `invertida: true` makes "no" the finding). Optional: `help`, `porQue`, `fuente`, `preguntar` (the sentence that goes into the brief).
- `solo: { sexo: "m" | "f", edadMin, edadMax }` on items, zones and connections. All keys are optional and age bounds are inclusive. An element is hidden only if the key is set, the profile has that value and it does not match; with sex "prefer not to say" or an empty age, everything is shown. Hidden elements are not displayed, do not count toward progress and never count as findings.
- `CONEXIONES`: follow-up questions. A connection fires when every id in `si` is a finding and, if `alguno` is present, at least one of those ids is too. It has a `titulo`, a `porQue` and `preguntas` (same item schema); the answers become findings like any other.
- `ejemplo.js`: the fictional person for **Ver ejemplo**.
- `escena.js`: the 3D geometry of each zone (`ZONA_GEO`), by zone id.

To check a change visually without opening a browser: `bash tools/captura.sh <datos|extra|resumen|zone-id> out.png [state.json]` takes a screenshot with headless Chrome.

## Credits

3D models: male and female base meshes from the MakeHuman community (hm08), CC0 1.0 ([source](https://github.com/makehumancommunity/makehuman)), embedded as base64 in `assets/model-m.js` and `assets/model-f.js` (the `.glb` files next to them are the originals). The body follows the profile's sex (female for "Mujer"; male otherwise). 3D rendering: [three.js](https://threejs.org/).

## License

MIT is the intended license; the `LICENSE` file has not been added yet.

## Medical disclaimer

This tool does not diagnose, treat or replace professional medical advice. It helps you organize what to ask and whom to see. The intervals come from public guidelines and common clinical practice (see FUENTES.md) and may not fit your situation or country. If you have chest pain, shortness of breath, fainting, sudden weakness, difficulty speaking, bleeding or any sudden severe symptom, do not wait for an appointment: go to an emergency service or call your local emergency number (in Argentina, 107 or 911).
