# Formato del export `.json`

El botón **Descargar .json** del resumen baja un archivo con esta forma. El mismo archivo se puede volver a cargar con **Cargar .json** (la app toma solo `perfil` y `respuestas`; `turnos` y `hallazgos` se recalculan). Es también lo que va dentro del prompt de **Copiar prompt para tu agente** (ver [para-agentes.md](para-agentes.md)).

Versión actual: **1**. Un cambio que rompa la forma sube `version`; agregar campos opcionales no la sube. Quien lea el archivo debe ignorar las claves que no conozca.

La app tiene interfaz en español y en inglés. Las claves, los ids y los valores fijos (`prioridad`, `tipo`, `intensidad`, `sexo`) son **los mismos en los dos idiomas**; lo que cambia es el texto legible (`especialista`, `porQue`, `minuta`, `texto`, `pregunta`, `respuesta`), que sale en el idioma activo al exportar. El campo opcional `idioma` (`"es"` o `"en"`) lo dice. **Cargar .json** acepta un archivo de cualquiera de los dos idiomas.

```json
{
  "formato": "relevamiento-cuerpo",
  "version": 1,
  "fecha": "2026-12-16",
  "idioma": "es",
  "perfil": { "sexo": "f", "edad": "42", "medicacion": "...", "actividad": "...", "actividadDetalle": "...",
              "alergias": "...", "antecedentes": "...", "familia": "...", "otros": "..." },
  "turnos": [ { "orden": 1, "especialista": "Clínico (médico de cabecera)", "id": "clinico", "prioridad": "pronto",
                "alerta": true, "porQue": "...",
                "minuta": { "vengo": "...", "noto": ["..."], "controlesAtrasados": ["..."], "preguntar": ["..."],
                            "contexto": ["..."], "llevar": ["..."] } } ],
  "hallazgos": [ { "id": "ronquido", "zona": "cabeza", "especialista": "orl", "tipo": "sintoma", "alerta": false,
                   "texto": "Roncás fuerte o te dijeron que parás de respirar dormido",
                   "intensidad": "moderado", "desde": "hace 6 meses", "detalle": "..." } ],
  "respuestas": {
    "items": { "ronquido": { "zona": "cabeza", "pregunta": "...", "respuesta": "Sí", "si": true, "int": 2, "desde": "...", "nota": "..." } },
    "notasZona": { "cuello": "texto libre de la zona" }
  }
}
```

## Campos

| Campo | Contenido |
|-------|-----------|
| `formato`, `version` | Identifican el archivo. `formato` es siempre `"relevamiento-cuerpo"`. |
| `fecha` | Día del export, `AAAA-MM-DD`. |
| `idioma` | Opcional. Idioma de los textos legibles del archivo: `"es"` o `"en"`. Si falta, es español. |
| `perfil` | Solo las claves con valor, todas texto. `sexo` es `"m"`, `"f"` o `"x"` (prefiere no decir); `edad` es texto con los años. El resto es texto libre. |
| `turnos[]` | Especialistas en el orden en que conviene sacar el turno. `prioridad`: `pronto` (hay una señal de alerta), `alta`, `media` o `baja`. `id` es la clave del especialista en `data.js`. Las listas de `minuta` son frases listas para leer. |
| `hallazgos[]` | Lo que cuenta como problema: síntomas marcados, controles atrasados, preguntas respondidas en el sentido que importa y notas libres. `tipo`: `sintoma`, `control`, `pregunta`, `nota` (nota libre de una zona) o `contexto`. `zona` es el id de la zona o `"preguntas-extra"`. `especialista` es el id del especialista al que va. `intensidad` (siempre `leve`, `moderado` o `fuerte`, también en inglés), `desde` y `detalle` solo en síntomas. Un ítem oculto por `solo` nunca aparece. |
| `respuestas.items` | Todo lo contestado (incluidos los "No") por id de ítem. `respuesta` es el texto legible; el resto son los valores crudos: `v` (control: meses desde el último control, `999` nunca, `998` no se acuerda), `si` (booleano), `int` (1 leve, 2 moderado, 3 fuerte), `desde`, `nota`, `txt`. |
| `respuestas.notasZona` | Texto libre de "¿Algo más en esta zona?", por id de zona. |

## Ids que cambiaron

Las preguntas que antes eran una variante por edad son una sola, con un solo id: `sangre_35` → `sangre`, `presion_40` → `presion`, `pap` y `vph` → `pap_vph`. En un archivo exportado antes, **Cargar .json** (y lo que ya estaba guardado en el navegador) pasa el id viejo al nuevo; si estaban los dos, queda el que ya tenía el id nuevo.

## Qué no hay en el archivo

No hay nombre, documento ni contacto: la app no los pide. `perfil.otros`, `medicacion` y los textos libres son lo que la persona escribió; revisalos antes de compartir el archivo.
