# Relevamiento del cuerpo

Recorrido de cabeza a pies para ordenar qué turnos médicos sacar y llegar a cada uno con una minuta.

**Uso:** doble clic en `index.html` (necesita internet para cargar three.js). Las respuestas quedan en el `localStorage` del navegador; al final, "Descargar .md para el vault" baja la lista de turnos y una minuta por especialista.

- `data.js`: especialistas, zonas y preguntas. Para agregar o cambiar preguntas, se toca solo este archivo.
- `assets/model.js`: el modelo embebido en base64 para que funcione desde `file://` (Chrome bloquea `fetch` de archivos locales).

Modelo: *Male Base Mesh* de orange-juice-games, CC0 1.0 ([repo](https://github.com/BoQsc/Godot-3D-Male-Base-Mesh)).

No reemplaza la consulta médica: ordena y deja todo dicho.
