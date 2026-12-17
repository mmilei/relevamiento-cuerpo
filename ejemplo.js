// Respuestas de una persona ficticia para el botón "Ver ejemplo": mujer de 42 años, trabajo de escritorio.
// Mismo formato que `estado.r` (ver docs/formato-export.md); ningún dato es real.
window.EJEMPLO = {
  datos: {
    sexo: "f", edad: "42", medicacion: "Anticonceptivo oral; omeprazol de vez en cuando",
    actividad: "Camino o me muevo poco", actividadDetalle: "Caminatas de 30 minutos, 2 o 3 veces por semana",
    alergias: "Ninguna conocida", antecedentes: "Apendicectomía a los 20 años", familia: "Padre con presión alta; madre con diabetes tipo 2",
    otros: "Trabajo ocho horas por día frente a la computadora. Tomo 4 o 5 mates por día.",
  },
  r: {
    clinico: { v: 72 }, sangre_35: { v: 42 }, presion_40: { v: 18 }, vacunas: { v: 999 }, carnet: { si: true },
    its: { si: false }, sustancias: { si: false },
    cansancio: { si: true, int: 2, desde: "hace 4 meses", nota: "Me levanto igual de cansada que como me acosté." },
    cefalea: { si: true, int: 2, desde: "hace 1 año", nota: "A la tarde, casi siempre detrás de los ojos." },
    cefalea_alerta: { si: false }, desmayo: { si: false },
    sueno: { si: true, int: 2, desde: "hace 6 meses" },
    ronquido: { si: true, int: 2, nota: "Mi pareja dice que ronco fuerte y que a veces hago pausas." },
    pelo: { si: true, int: 1, desde: "hace 3 meses" },
    oculista: { v: 42 }, borrosa: { si: false }, fatiga: { si: true, int: 2, desde: "hace 1 año", nota: "Ardor y sequedad al final del día." },
    ojo_alerta: { si: false },
    odonto: { v: 72 }, encias: { si: true, int: 1, desde: "hace 1 mes" }, bruxismo: { si: false },
    cervical: { si: true, int: 2, desde: "hace 8 meses", nota: "Contractura que sube hasta la nuca." },
    hombro: { si: false }, muneca: { si: true, int: 1, desde: "hace 8 meses", nota: "Hormigueo en la mano derecha." },
    dolor_pecho: { si: false }, palpitaciones: { si: false }, aire: { si: false }, tos: { si: false },
    lumbar: { si: false }, dorsal: { si: false },
    acidez: { si: true, int: 1, desde: "hace 1 año", nota: "Después de comer tarde." },
    dolor_panza: { si: false }, transito: { si: false }, sangre_heces: { si: false },
    gineco: { v: 42 }, vph: { v: 42 }, menstrual: { si: false },
    dermato: { v: 998 }, lunares: { si: false },
    // Preguntas extra de las conexiones que se activan con lo de arriba
    cx_apnea_pausas: { si: true }, cx_apnea_manana: { si: true, int: 2 }, cx_apnea_siesta: { si: true, int: 1, desde: "hace 2 meses", nota: "Me pasó una vez en una reunión." },
    cx_pantalla_tarde: { si: true, int: 2 }, cx_pantalla_horas: { si: true },
    cx_muneca_noche: { si: true, int: 2 }, cx_muneca_cuello: { si: false }, cx_muneca_fuerza: { si: false },
    cx_acidez_noche: { si: true, int: 1 }, cx_acidez_tragar: { si: false }, cx_acidez_cafe: { si: false },
    cx_sueno_cuesta: { si: false }, cx_sueno_cafe: { si: true }, cx_sueno_pantalla: { si: true },
    cx_tiroides_frio: { si: true, int: 1 }, cx_tiroides_carne: { si: false }, cx_tiroides_parches: { si: false },
  },
  notas: { cuello: "A veces se me duermen las manos al despertar." },
};

// English text of the same fictional person. Only the free-text fields differ; answers (v, si, int) are shared.
// app.js swaps these strings when the language changes (traducirTextos).
window.EJEMPLO_EN = {
  datos: {
    medicacion: "Oral contraceptive; omeprazole now and then",
    actividad: "I walk or move a little", actividadDetalle: "30-minute walks, 2 or 3 times a week",
    alergias: "None known", antecedentes: "Appendectomy at age 20", familia: "Father with high blood pressure; mother with type 2 diabetes",
    otros: "I work eight hours a day at a computer. I drink 4 or 5 rounds of yerba mate a day.",
  },
  r: {
    cansancio: { desde: "4 months ago", nota: "I get up as tired as when I went to bed." },
    cefalea: { desde: "1 year ago", nota: "In the afternoon, almost always behind the eyes." },
    sueno: { desde: "6 months ago" },
    ronquido: { nota: "My partner says I snore loudly and sometimes pause." },
    pelo: { desde: "3 months ago" },
    fatiga: { desde: "1 year ago", nota: "Burning and dryness at the end of the day." },
    encias: { desde: "1 month ago" },
    cervical: { desde: "8 months ago", nota: "Tightness that goes up to the base of the skull." },
    muneca: { desde: "8 months ago", nota: "Tingling in the right hand." },
    acidez: { desde: "1 year ago", nota: "After eating late." },
    cx_apnea_siesta: { desde: "2 months ago", nota: "It happened once in a meeting." },
  },
  notas: { cuello: "Sometimes my hands go numb when I wake up." },
};
