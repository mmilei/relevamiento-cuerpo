# Relevamiento del cuerpo

**Try it:** https://mmilei.github.io/relevamiento-cuerpo/ (comes with a fictional example under "Ver ejemplo" / "View example").

A single-page tool to survey your own body from head to toe after years without seeing a doctor. For each body area you say when you last had a checkup and what bothers you; at the end you get a prioritized list of medical appointments and one short brief per specialist, written to be read aloud in the consultation.

![Summary screen with the ordered appointments](docs/captura.png)

It is a planning aid, not a diagnostic tool. The whole app, including the briefs, the exports and the agent prompt, is available in Spanish (rioplatense) and English: use the **ES / EN** switch at the top (top bar on phones). It starts in your browser's language and remembers your choice; switching never loses your answers. The `.json` export keeps the same keys and ids in both languages, and a file exported in one language loads in the other.

## Use

Open `index.html` by double click (it runs from `file://`; no server, no build, no install). An internet connection is needed once per load because the 3D viewer, three.js, is fetched from a CDN (the Inter font comes from Google Fonts; without it the page falls back to the system font).

1. **Before you start** (Antes de arrancar): sex, age, medication, physical activity, allergies, history, family history and anything else you want to add. These adjust which questions you see. The **View example** (Ver ejemplo) button loads a fictional person so you can see the result without filling anything in.
2. One step per body area, head to toe. Click on the model to jump to an area. **Nothing in this area** (Nada en esta zona) answers "no" to whatever is left.
3. **Follow-up questions** (Preguntas extra): when some answers look related (for example snoring plus tiredness), a few follow-up questions appear.
4. **Appointments and briefs** (Turnos y minutas): appointments in order, with the reason for each position, and a brief per specialist that can be printed, copied or downloaded.

Progress is saved in the browser's `localStorage`, so you can stop and continue another day.

## Privacy

Everything is computed and stored in your browser. Nothing is sent anywhere, there are no analytics, and the only network requests are three.js from `cdn.jsdelivr.net` and the Inter font from Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`), which receive your IP like any web request but none of your answers. Your answers leave the page only if you download an export or press **Copy prompt for your agent** and paste it somewhere.

## Export

| Button | Result |
|--------|--------|
| Download .md (Descargar .md) | Plain CommonMark: ordered appointment checklist and one brief per specialist. Renders on GitHub and in any notes app (for example Obsidian). |
| Download .json / Load .json (Descargar / Cargar .json) | Structured export, versioned, that can be loaded back. Format: [docs/formato-export.md](docs/formato-export.md). |
| Copy prompt for your agent (Copiar prompt para tu agente) | Instructions for an AI assistant plus the JSON, in one block ready to paste into any chat assistant. |

## For AI agents

The survey connects findings only through a fixed set of rules. An assistant can go further: link findings that look unrelated, ask a few follow-up questions and adjust the appointment list. [docs/para-agentes.md](docs/para-agentes.md) is the prompt for that role (careful triage, never diagnose, red flags first); the app copies it together with the export. If you edit that file, run `node tools/generar-prompt.js` to regenerate `prompt-agente.js`, because the page cannot read local files from `file://`. The English version of the prompt is [docs/para-agentes.en.md](docs/para-agentes.en.md); the same script embeds both.

## Adapting the content

All content lives in `data.js` (Spanish, the source) and `data.en.js` (English, one entry per id); no code change is needed to add or edit questions. Interface texts live in `i18n.js`. After editing any of them run `node tools/chequear-idiomas.js`: it fails if any text in `data.js`, the interface or the example has no English translation. Sources and the reasoning behind each interval are in [FUENTES.md](FUENTES.md).

Then run `node tools/chequear-contenido.js` (no dependencies; `--lista` prints every visible question per area). It loads the real `aplica`/`itemsVisibles`/`variante` from `app.js` and, for eight profiles (no data, man 25/42/60, woman 28/42/60, "prefer not to say" with no age), fails on duplicate ids, items without `label`/`esp`, a malformed `porEdad`, and questions shown together with the same or almost the same text (across areas and against the follow-up questions). It also lists pairs that may ask the same thing in other words; once reviewed by hand and kept on purpose, add them to `REVISADOS` in the script with the reason. Both checkers should be green before committing content changes.

- `ESPECIALISTAS`: specialists by id.
- `ZONAS`: zones, each with `items`. Item types: `control` (when was the last checkup; overdue if older than `cada` months), `sintoma` (yes/no, intensity, since when, note; `alerta: true` marks a red flag), `pregunta` (yes/no; `invertida: true` makes "no" the finding). Optional: `help`, `porQue`, `fuente`, `preguntar` (the sentence that goes into the brief).
- `solo: { sexo: "m" | "f", edadMin, edadMax }` on items, zones and connections. All keys are optional and age bounds are inclusive. An element is hidden only if the key is set, the profile has that value and it does not match; with sex "prefer not to say" or an empty age, everything is shown. Hidden elements are not displayed, do not count toward progress and never count as findings.
- `porEdad: [{ edadMin, cada, help, preguntar, porQue, fuente }]` on a control: one question whose recommendation changes with age (blood tests, blood pressure, Pap/HPV). The item's own fields are what a person without an age sees (and its `cada` is the longest interval); with an age, the fields of the matching tier replace them, so "overdue" follows the age. Never write two items for the same topic with `solo` ages: with an empty age both would show.
- `CONEXIONES`: follow-up questions. A connection fires when every id in `si` is a finding and, if `alguno` is present, at least one of those ids is too. It has a `titulo`, a `porQue` and `preguntas` (same item schema); the answers become findings like any other.
- `ejemplo.js`: the fictional person for **View example** (`EJEMPLO_EN` has the English free text).
- `escena.js`: the 3D geometry of each zone (`ZONA_GEO`), by zone id.

To check a change visually without opening a browser: `bash tools/captura.sh <datos|extra|resumen|zone-id> out.png [state.json]` takes a screenshot with headless Chrome.

## Credits

3D models: male and female base meshes from the MakeHuman community (hm08), CC0 1.0 ([source](https://github.com/makehumancommunity/makehuman)), embedded as base64 in `assets/model-m.js` and `assets/model-f.js` (the `.glb` files next to them are the originals). The body follows the profile's sex (female for "Mujer"; male otherwise). 3D rendering: [three.js](https://threejs.org/).

## License

Code under the MIT license (see `LICENSE`). The 3D bodies are the MakeHuman community base mesh, CC0 1.0.

## Medical disclaimer

This tool does not diagnose, treat or replace professional medical advice. It helps you organize what to ask and whom to see. The intervals come from public guidelines and common clinical practice (see FUENTES.md) and may not fit your situation or country. If you have chest pain, shortness of breath, fainting, sudden weakness, difficulty speaking, bleeding or any sudden severe symptom, do not wait for an appointment: go to an emergency service or call your local emergency number (in Argentina, 107 or 911).
