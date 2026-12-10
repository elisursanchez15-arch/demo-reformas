// Datos de ejemplo de la demo. Nada de esto es de una empresa real.
// Para enseñar la demo a una empresa concreta se cambian aquí (o desde el
// panel «Lo que recibe la empresa»): nombre, precios, zonas y horarios.

const MUNICIPIOS_GC = [
  "Agaete", "Agüimes", "Artenara", "Arucas", "Firgas", "Gáldar", "Ingenio",
  "La Aldea de San Nicolás", "Las Palmas de Gran Canaria", "Mogán", "Moya",
  "San Bartolomé de Tirajana", "Santa Brígida", "Santa Lucía de Tirajana",
  "Santa María de Guía", "Tejeda", "Telde", "Teror", "Valleseco",
  "Valsequillo", "Vega de San Mateo",
];

// Precios por m² inventados para la demo, según la calidad de acabados.
// «minimo» es lo mínimo que cuesta ese tipo de obra aunque sea pequeña.
const TIPOS_OBRA_EJEMPLO = {
  bano: {
    nombre: "Baño", icono: "🛁", unidad: "m² de baño", m2: 5,
    pista: "Un baño normal tiene entre 4 y 6 m².",
    precios: { basica: 850, media: 1150, alta: 1600 }, minimo: 3500,
  },
  cocina: {
    nombre: "Cocina", icono: "🍳", unidad: "m² de cocina", m2: 9,
    pista: "Una cocina normal tiene entre 7 y 12 m². Incluye muebles.",
    precios: { basica: 750, media: 1050, alta: 1500 }, minimo: 4500,
  },
  integral: {
    nombre: "Reforma integral", icono: "🏠", unidad: "m² de vivienda", m2: 80,
    pista: "Los m² útiles de la vivienda, sin terrazas.",
    precios: { basica: 420, media: 620, alta: 900 }, minimo: 18000,
  },
  pintura: {
    nombre: "Pintura interior", icono: "🎨", unidad: "m² de vivienda", m2: 80,
    pista: "Los m² de la vivienda, no de pared.",
    precios: { basica: 7, media: 10, alta: 14 }, minimo: 600,
  },
  suelo: {
    nombre: "Cambio de suelo", icono: "🧱", unidad: "m² de suelo", m2: 60,
    pista: "Solo la superficie donde se cambia el suelo.",
    precios: { basica: 35, media: 55, alta: 85 }, minimo: 1200,
  },
  terraza: {
    nombre: "Terraza o azotea", icono: "☀️", unidad: "m² de terraza", m2: 30,
    pista: "Impermeabilización y acabado de la superficie.",
    precios: { basica: 45, media: 65, alta: 95 }, minimo: 1500,
  },
};

const CALIDADES = {
  basica: { nombre: "Básica", texto: "Materiales sencillos y resistentes. Lo justo y bien hecho." },
  media: { nombre: "Media", texto: "Lo que pide la mayoría: buenos materiales y diseño actual." },
  alta: { nombre: "Alta", texto: "Materiales de gama alta, piezas a medida y más detalle." },
};

const ANTIGUEDADES = {
  menos20: { nombre: "Menos de 20 años", ajuste: 0 },
  "20a40": { nombre: "Entre 20 y 40 años", ajuste: 0.05, motivo: "vivienda de 20 a 40 años" },
  mas40: { nombre: "Más de 40 años", ajuste: 0.12, motivo: "vivienda de más de 40 años (instalaciones antiguas)" },
};

const ACCESOS = {
  casa: { nombre: "Casa o planta baja", ajuste: 0 },
  ascensor: { nombre: "Piso con ascensor", ajuste: 0 },
  sinAscensor: { nombre: "Piso sin ascensor", ajuste: 0.05, motivo: "subir material sin ascensor" },
};

const PLAZOS = {
  ya: { nombre: "Lo antes posible", prioridad: "alta" },
  "1a3": { nombre: "En 1 a 3 meses", prioridad: "alta" },
  "3a6": { nombre: "En 3 a 6 meses", prioridad: "media" },
  mirando: { nombre: "Solo estoy mirando precios", prioridad: "baja" },
};

const PRESUPUESTOS = {
  menos5: { nombre: "Menos de 5.000 €", max: 5000 },
  "5a15": { nombre: "Entre 5.000 y 15.000 €", max: 15000 },
  "15a30": { nombre: "Entre 15.000 y 30.000 €", max: 30000 },
  mas30: { nombre: "Más de 30.000 €", max: Infinity },
  nose: { nombre: "Todavía no lo sé", max: null },
};

const CONFIG_EJEMPLO = {
  empresa: "Reformas Ejemplo",
  municipios: [
    "Telde", "Las Palmas de Gran Canaria", "Ingenio", "Agüimes",
    "Valsequillo", "Santa Brígida", "Santa Lucía de Tirajana",
  ],
  tiposAtendidos: Object.keys(TIPOS_OBRA_EJEMPLO),
  obraMinima: 2500,
  // Cuánto por debajo de la horquilla puede quedarse el presupuesto del
  // cliente antes de marcarlo como «revisar».
  tolerancia: 0.15,
  horas: ["09:00", "11:30", "16:30"],
  diasVista: 10,
  precios: TIPOS_OBRA_EJEMPLO,
};

// Festivos en los que no se ofrecen visitas (nacionales y de Canarias).
const FESTIVOS = [
  "2026-12-25", "2027-01-01", "2027-01-06", "2027-03-25", "2027-03-26",
  "2027-05-01", "2027-05-30", "2027-08-15", "2027-10-12", "2027-11-01",
  "2027-12-06", "2027-12-08", "2027-12-25",
];
