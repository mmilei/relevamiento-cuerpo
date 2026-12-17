// Contenido del relevamiento: especialistas y zonas de cabeza a pies.
// Dueño: contenido médico. La geometría de cada zona (qué parte del cuerpo se
// resalta y desde dónde mira la cámara) vive en escena.js, en ZONA_GEO.
// Tipos de ítem:
//   control: "¿hace cuánto?" → atrasado si supera `cada` (meses)
//   sintoma: sí/no + intensidad + desde cuándo + nota
//   pregunta: sí/no; el sí suma el tema al especialista

window.ESPECIALISTAS = {
  clinico:   { nombre: "Clínico (médico de cabecera)", nota: "Puerta de entrada: pide los análisis, controla presión y vacunas, y deriva al resto." },
  odonto:    { nombre: "Odontólogo" },
  oftalmo:   { nombre: "Oftalmólogo (oculista)" },
  dermato:   { nombre: "Dermatólogo" },
  cardio:    { nombre: "Cardiólogo" },
  trauma:    { nombre: "Traumatólogo" },
  orl:       { nombre: "Otorrinolaringólogo" },
  gastro:    { nombre: "Gastroenterólogo" },
  uro:       { nombre: "Urólogo" },
  psiq:      { nombre: "Psiquiatra" },
  psico:     { nombre: "Psicólogo" },
  podologo:  { nombre: "Podólogo" },
  neuro:     { nombre: "Neurólogo" },
};

const RANGOS = [
  { v: 6,   label: "Menos de 1 año" },
  { v: 18,  label: "1 a 2 años" },
  { v: 42,  label: "2 a 5 años" },
  { v: 72,  label: "Más de 5 años" },
  { v: 999, label: "Nunca" },
  { v: 998, label: "No me acuerdo" },
];
window.RANGOS = RANGOS;

window.ZONAS = [
  {
    id: "general", nombre: "Chequeo general", sub: "Lo que no es de una zona: análisis, presión, vacunas, hábitos",
    items: [
      { id: "clinico", tipo: "control", label: "Último control con un clínico", esp: "clinico", cada: 12,
        preguntar: "Control general completo después de más de 2 años sin médico." },
      { id: "sangre", tipo: "control", label: "Último análisis de sangre y orina", esp: "clinico", cada: 12,
        preguntar: "Pedir análisis completos: hemograma, glucemia, colesterol y triglicéridos, función renal y hepática, tiroides (TSH), vitamina D, B12, hierro y orina completa." },
      { id: "presion", tipo: "control", label: "Última vez que te tomaron la presión", esp: "clinico", cada: 12,
        preguntar: "Tomar la presión." },
      { id: "vacunas", tipo: "control", label: "Última antitetánica (doble adultos)", esp: "clinico", cada: 120,
        help: "Se refuerza cada 10 años. Si no te acordás, va 'No me acuerdo'.",
        preguntar: "Revisar el calendario de vacunas: doble adultos, hepatitis B, gripe, COVID." },
      { id: "ecg", tipo: "control", label: "Último electrocardiograma / apto físico", esp: "cardio", cada: 12,
        help: "Si hacés deporte (boxeo, gym), el apto físico es anual.",
        preguntar: "Apto físico para deporte: electrocardiograma y, si corresponde, ergometría." },
      { id: "its", tipo: "pregunta", label: "¿Sumás un chequeo de ITS (VIH, sífilis, hepatitis B y C) a los análisis?", esp: "clinico",
        help: "Es rutina y es gratis en hospitales públicos. Queda solo en tu minuta.",
        preguntar: "Sumar serologías de VIH, sífilis y hepatitis B y C al pedido de análisis." },
      { id: "peso", tipo: "sintoma", label: "Cambios de peso que no buscaste", esp: "clinico",
        preguntar: "Cambio de peso sin causa clara." },
      { id: "cansancio", tipo: "sintoma", label: "Cansancio que no se va durmiendo", esp: "clinico",
        preguntar: "Cansancio persistente: ¿descartar anemia, tiroides o déficit de vitaminas?" },
      { id: "habitos", tipo: "nota", label: "Hábitos para contarle (alcohol, tabaco, cafeína y mate, actividad física)", esp: "clinico" },
    ],
  },
  {
    id: "cabeza", nombre: "Cabeza", sub: "Dolores, mareos, sueño, pelo",
    items: [
      { id: "cefalea", tipo: "sintoma", label: "Dolores de cabeza frecuentes", esp: "clinico",
        preguntar: "Dolores de cabeza: frecuencia y si hace falta ver a un neurólogo." },
      { id: "mareos", tipo: "sintoma", label: "Mareos o sensación de desmayo", esp: "clinico", alerta: true,
        preguntar: "Mareos: ¿qué estudios corresponden?" },
      { id: "sueno", tipo: "sintoma", label: "Dormís mal o te despertás cansado", esp: "clinico",
        preguntar: "Problemas de sueño." },
      { id: "ronquido", tipo: "sintoma", label: "Roncás fuerte o te dijeron que parás de respirar dormido", esp: "orl",
        preguntar: "Ronquidos y posibles pausas al respirar: ¿estudio de apnea del sueño?" },
      { id: "pelo", tipo: "sintoma", label: "Caída de pelo o problemas en el cuero cabelludo", esp: "dermato",
        preguntar: "Caída de pelo / cuero cabelludo." },
    ],
  },
  {
    id: "mente", nombre: "Mente", sub: "TDAH, ánimo, ansiedad",
    items: [
      { id: "tdah", tipo: "control", label: "Última consulta con psiquiatra por el TDAH", esp: "psiq", cada: 12,
        preguntar: "Retomar el seguimiento del TDAH." },
      { id: "medicacion", tipo: "pregunta", label: "¿Querés hablar de medicación para el TDAH (por ejemplo, alternativas al metilfenidato como lisdexanfetamina)?", esp: "psiq",
        preguntar: "Dejé el metilfenidato porque no me gustó cómo me caía. Quiero evaluar alternativas, por ejemplo lisdexanfetamina (Vyvanse)." },
      { id: "animo", tipo: "sintoma", label: "Ánimo bajo o ansiedad que te molesta en el día a día", esp: "psiq",
        preguntar: "Ánimo y ansiedad." },
      { id: "terapia", tipo: "pregunta", label: "¿Te interesa sumar terapia (psicólogo)?", esp: "psico",
        preguntar: "Busco empezar terapia." },
    ],
  },
  {
    id: "ojos", nombre: "Ojos", sub: "Graduación, pantallas, sequedad",
    items: [
      { id: "oculista", tipo: "control", label: "Último control con el oculista", esp: "oftalmo", cada: 24,
        preguntar: "Control completo: graduación, presión ocular y fondo de ojo." },
      { id: "borrosa", tipo: "sintoma", label: "Ves borroso (de lejos o de cerca)", esp: "oftalmo",
        preguntar: "Visión borrosa." },
      { id: "fatiga", tipo: "sintoma", label: "Ojos cansados, ardor o sequedad después de la pantalla", esp: "oftalmo",
        preguntar: "Fatiga visual y sequedad por muchas horas de pantalla (trabajo de programador)." },
      { id: "anteojos", tipo: "pregunta", label: "¿Usás anteojos o lentes de contacto?", esp: "oftalmo",
        preguntar: "Revisar si la graduación de mis anteojos sigue bien." },
    ],
  },
  {
    id: "oidos", nombre: "Oídos", sub: "Audición, zumbidos",
    items: [
      { id: "audicion", tipo: "sintoma", label: "Escuchás menos que antes o pedís que te repitan", esp: "orl",
        preguntar: "Pérdida de audición: ¿audiometría?" },
      { id: "zumbido", tipo: "sintoma", label: "Zumbidos o pitidos en los oídos", esp: "orl",
        preguntar: "Zumbidos (acúfenos)." },
      { id: "auris", tipo: "pregunta", label: "¿Usás auriculares muchas horas al día?", esp: "orl",
        preguntar: "Uso auriculares muchas horas por día." },
    ],
  },
  {
    id: "nariz", nombre: "Nariz y garganta", sub: "Respirar, alergias, garganta",
    items: [
      { id: "congestion", tipo: "sintoma", label: "Nariz tapada seguido o respirás por la boca", esp: "orl",
        preguntar: "Congestión nasal frecuente: ¿tabique, alergia?" },
      { id: "alergias", tipo: "sintoma", label: "Alergias (estornudos, picazón, estacionales)", esp: "clinico",
        preguntar: "Alergias." },
      { id: "garganta", tipo: "sintoma", label: "Dolor de garganta o ronquera que se repite", esp: "orl",
        preguntar: "Garganta / ronquera recurrente." },
    ],
  },
  {
    id: "boca", nombre: "Boca y dientes", sub: "Odontólogo, encías, mandíbula",
    items: [
      { id: "odonto", tipo: "control", label: "Último control y limpieza con el odontólogo", esp: "odonto", cada: 12,
        preguntar: "Control y limpieza." },
      { id: "encias", tipo: "sintoma", label: "Te sangran las encías al cepillarte", esp: "odonto",
        preguntar: "Sangrado de encías." },
      { id: "dolor_diente", tipo: "sintoma", label: "Dolor o sensibilidad en algún diente", esp: "odonto",
        preguntar: "Dolor / sensibilidad dental." },
      { id: "juicio", tipo: "sintoma", label: "Molestias en las muelas de juicio", esp: "odonto",
        preguntar: "Muelas de juicio." },
      { id: "bruxismo", tipo: "sintoma", label: "Apretás los dientes, dolor de mandíbula o te cruje al abrir la boca", esp: "odonto",
        preguntar: "Bruxismo / dolor de mandíbula: ¿placa de descanso?" },
    ],
  },
  {
    id: "cuello", nombre: "Cuello", sub: "Contracturas, tiroides",
    items: [
      { id: "cervical", tipo: "sintoma", label: "Dolor o contractura en el cuello", esp: "trauma",
        preguntar: "Dolor cervical / contracturas (muchas horas en la compu)." },
      { id: "bulto", tipo: "sintoma", label: "Algún bulto o hinchazón en el cuello", esp: "clinico", alerta: true,
        preguntar: "Bulto en el cuello." },
    ],
  },
  {
    id: "brazos", nombre: "Hombros, brazos y manos", sub: "Articulaciones, muñecas, uñas",
    items: [
      { id: "hombro", tipo: "sintoma", label: "Dolor de hombro", esp: "trauma", preguntar: "Dolor de hombro." },
      { id: "codo", tipo: "sintoma", label: "Dolor de codo", esp: "trauma", preguntar: "Dolor de codo." },
      { id: "muneca", tipo: "sintoma", label: "Dolor de muñeca, hormigueo o dedos dormidos", esp: "trauma",
        preguntar: "Muñeca / hormigueo en los dedos: ¿túnel carpiano? (teclado y mouse todo el día)." },
      { id: "nudillos", tipo: "sintoma", label: "Molestias en manos o nudillos por golpear (boxeo)", esp: "trauma",
        preguntar: "Manos y nudillos por el boxeo." },
      { id: "unas_manos", tipo: "sintoma", label: "Uñas o cutículas lastimadas (te las mordés)", esp: "dermato",
        preguntar: "Uñas y cutículas lastimadas por mordérmelas." },
    ],
  },
  {
    id: "pecho", nombre: "Pecho y corazón", sub: "Dolor, palpitaciones, aire",
    items: [
      { id: "dolor_pecho", tipo: "sintoma", label: "Dolor u opresión en el pecho", esp: "cardio", alerta: true,
        preguntar: "Dolor u opresión en el pecho." },
      { id: "palpitaciones", tipo: "sintoma", label: "Palpitaciones o el corazón se acelera sin motivo", esp: "cardio",
        preguntar: "Palpitaciones." },
      { id: "aire", tipo: "sintoma", label: "Te falta el aire más que antes", esp: "cardio", alerta: true,
        preguntar: "Falta de aire." },
      { id: "tos", tipo: "sintoma", label: "Tos que dura semanas", esp: "clinico",
        preguntar: "Tos persistente." },
      { id: "familia_cardio", tipo: "pregunta", label: "¿Hay problemas de corazón en tu familia directa (infartos jóvenes, muerte súbita)?", esp: "cardio",
        preguntar: "Antecedentes cardíacos en la familia directa." },
    ],
  },
  {
    id: "espalda", nombre: "Espalda", sub: "Lumbar, dorsal, postura",
    items: [
      { id: "lumbar", tipo: "sintoma", label: "Dolor en la parte baja de la espalda (lumbar)", esp: "trauma",
        preguntar: "Dolor lumbar." },
      { id: "dorsal", tipo: "sintoma", label: "Dolor en la parte alta / entre los omóplatos", esp: "trauma",
        preguntar: "Dolor dorsal." },
      { id: "irradia", tipo: "sintoma", label: "El dolor baja a una pierna o da hormigueo", esp: "trauma", alerta: true,
        preguntar: "Dolor que baja a la pierna / hormigueo: ¿ciática?" },
      { id: "postura", tipo: "pregunta", label: "¿Querés que te evalúen la postura (silla, escritorio, muchas horas sentado)?", esp: "trauma",
        preguntar: "Postura por muchas horas sentado: ¿kinesiología?" },
    ],
  },
  {
    id: "abdomen", nombre: "Panza y digestión", sub: "Acidez, tránsito, hígado",
    items: [
      { id: "acidez", tipo: "sintoma", label: "Acidez o reflujo", esp: "clinico",
        preguntar: "Acidez / reflujo (mucho mate y café)." },
      { id: "dolor_panza", tipo: "sintoma", label: "Dolor de panza o hinchazón seguido", esp: "clinico",
        preguntar: "Dolor abdominal / hinchazón." },
      { id: "transito", tipo: "sintoma", label: "Cambios en cómo vas al baño (diarrea, estreñimiento)", esp: "clinico",
        preguntar: "Cambios en el tránsito intestinal." },
      { id: "sangre_heces", tipo: "sintoma", label: "Sangre al ir al baño", esp: "gastro", alerta: true,
        preguntar: "Sangre en la materia fecal." },
    ],
  },
  {
    id: "genital", nombre: "Zona genital y urinaria", sub: "Urólogo, autoexamen",
    items: [
      { id: "autoexamen", tipo: "pregunta", label: "¿Sabés hacerte el autoexamen de testículos?", esp: "uro", invertida: true,
        help: "Entre los 15 y 35 años es el control que más importa en esta zona. Si contestás que no, queda para que te lo enseñen.",
        preguntar: "Que me enseñen el autoexamen testicular." },
      { id: "bulto_testic", tipo: "sintoma", label: "Algún bulto, dolor o cambio en los testículos", esp: "uro", alerta: true,
        preguntar: "Bulto / dolor / cambio testicular." },
      { id: "orina", tipo: "sintoma", label: "Ardor, ganas de orinar seguido o chorro débil", esp: "uro",
        preguntar: "Molestias al orinar." },
    ],
  },
  {
    id: "piernas", nombre: "Caderas, piernas y rodillas", sub: "Articulaciones, circulación",
    items: [
      { id: "cadera", tipo: "sintoma", label: "Dolor de cadera", esp: "trauma", preguntar: "Dolor de cadera." },
      { id: "rodilla", tipo: "sintoma", label: "Dolor de rodilla", esp: "trauma", preguntar: "Dolor de rodilla." },
      { id: "varices", tipo: "sintoma", label: "Piernas hinchadas, pesadas o várices", esp: "clinico",
        preguntar: "Piernas pesadas / várices." },
      { id: "calambres", tipo: "sintoma", label: "Calambres frecuentes", esp: "clinico", preguntar: "Calambres." },
    ],
  },
  {
    id: "pies", nombre: "Pies", sub: "Uñas, hongos, pisada",
    items: [
      { id: "dolor_pie", tipo: "sintoma", label: "Dolor de pie, talón o tobillo", esp: "trauma",
        preguntar: "Dolor de pie / talón / tobillo: ¿estudio de pisada?" },
      { id: "encarnada", tipo: "sintoma", label: "Uñas encarnadas", esp: "podologo", preguntar: "Uñas encarnadas." },
      { id: "hongos", tipo: "sintoma", label: "Hongos, picazón o mal olor", esp: "dermato", preguntar: "Hongos en los pies." },
    ],
  },
  {
    id: "piel", nombre: "Piel de todo el cuerpo", sub: "Lunares, manchas, acné",
    items: [
      { id: "dermato", tipo: "control", label: "Último control con el dermatólogo", esp: "dermato", cada: 24,
        preguntar: "Control general de piel." },
      { id: "lunares", tipo: "sintoma", label: "Lunares que cambiaron de tamaño, color o forma, o que pican o sangran", esp: "dermato", alerta: true,
        preguntar: "Lunares que cambiaron: ¿mapeo de lunares?" },
      { id: "muchos_lunares", tipo: "pregunta", label: "¿Tenés muchos lunares (más de 50) o piel muy clara que se quema fácil?", esp: "dermato",
        preguntar: "Tengo muchos lunares / piel clara: ¿mapeo de lunares periódico?" },
      { id: "piel_otros", tipo: "sintoma", label: "Acné, manchas, picazón o sequedad", esp: "dermato",
        preguntar: "Acné / manchas / picazón." },
    ],
  },
];
