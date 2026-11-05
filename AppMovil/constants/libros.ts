/**
 * Nombres canónicos de los 73 libros tal como están en `iglesia_digital.db`
 * (orden de aparición en `biblia_pueblo_dios`).
 *
 * Los favoritos se guardan SIEMPRE con el nombre canónico, sin importar
 * cómo lo haya escrito el usuario o qué traducción esté leyendo.
 */
export const LIBROS = [
  "Génesis",
  "Éxodo",
  "Levítico",
  "Números",
  "Deuteronomio",
  "Josué",
  "Jueces",
  "Rut",
  "1 Samuel",
  "2 Samuel",
  "1 Reyes",
  "2 Reyes",
  "1 Crónicas",
  "2 Crónicas",
  "Esdras",
  "Nehemías",
  "Tobías",
  "Judit",
  "Ester",
  "1 Macabeos",
  "2 Macabeos",
  "Job",
  "Salmos",
  "Proverbios",
  "Eclesiastés",
  "Cantar de los Cantares",
  "Sabiduría",
  "Eclesiástico",
  "Isaías",
  "Jeremías",
  "Lamentaciones",
  "Baruc",
  "Ezequiel",
  "Daniel",
  "Oseas",
  "Joel",
  "Amós",
  "Abdías",
  "Jonás",
  "Miqueas",
  "Nahúm",
  "Habacuc",
  "Sofonías",
  "Ageo",
  "Zacarías",
  "Malaquías",
  "Mateo",
  "Marcos",
  "Lucas",
  "Juan",
  "Hechos de los Apóstoles",
  "Romanos",
  "1 Corintios",
  "2 Corintios",
  "Gálatas",
  "Efesios",
  "Filipenses",
  "Colosenses",
  "1 Tesalonicenses",
  "2 Tesalonicenses",
  "1 Timoteo",
  "2 Timoteo",
  "Tito",
  "Filemón",
  "Hebreos",
  "Santiago",
  "1 Pedro",
  "2 Pedro",
  "1 Juan",
  "2 Juan",
  "3 Juan",
  "Judas",
  "Apocalipsis",
] as const;

export type LibroCanonico = (typeof LIBROS)[number];

/** Un tramo de versículos, ambos extremos incluidos. */
export type Tramo = [number, number];

export interface ReferenciaBiblica {
  libro: LibroCanonico;
  capitulo: number;
  tramos: Tramo[];
}

/** Minúsculas, sin acentos ni signos, con espacios simples. */
function clave(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[ªº°]/g, "")
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const ALIASES: Record<string, LibroCanonico> = {};

for (const libro of LIBROS) {
  ALIASES[clave(libro)] = libro;
}

/** Alias habituales (abreviaturas, variantes ortográficas y numeración). */
const ALIAS_EXTRA: Record<string, LibroCanonico> = {
  salmo: "Salmos",
  sal: "Salmos",
  cantar: "Cantar de los Cantares",
  cantares: "Cantar de los Cantares",
  "cantar de los cantares": "Cantar de los Cantares",
  hechos: "Hechos de los Apóstoles",
  "hecho de los apostoles": "Hechos de los Apóstoles",
  "hechos de los apostoles": "Hechos de los Apóstoles",
  apocalipsis: "Apocalipsis",
  "apocalipsis de san juan": "Apocalipsis",
  apoc: "Apocalipsis",
  qohelet: "Eclesiastés",
  sirach: "Eclesiástico",
  "ben sira": "Eclesiástico",
  siracide: "Eclesiástico",
  jn: "Juan",
  mt: "Mateo",
  mc: "Marcos",
  mr: "Marcos",
  lc: "Lucas",
  rom: "Romanos",
  ro: "Romanos",
  prov: "Proverbios",
  pr: "Proverbios",
  is: "Isaías",
  jer: "Jeremías",
  lam: "Lamentaciones",
  heb: "Hebreos",
  sant: "Santiago",
  stgo: "Santiago",
  fil: "Filipenses",
  flp: "Filipenses",
  gal: "Gálatas",
  ef: "Efesios",
  col: "Colosenses",
  "1 cor": "1 Corintios",
  "2 cor": "2 Corintios",
  "1 tes": "1 Tesalonicenses",
  "2 tes": "2 Tesalonicenses",
  "1 tim": "1 Timoteo",
  "2 tim": "2 Timoteo",
  "1 ped": "1 Pedro",
  "2 ped": "2 Pedro",
  "1 jn": "1 Juan",
  "2 jn": "2 Juan",
  "3 jn": "3 Juan",
};

for (const [alias, libro] of Object.entries(ALIAS_EXTRA)) {
  ALIASES[clave(alias)] = libro;
}

/** Variantes con numeración romana o "primera/segunda de…". */
const ORDINALES: Record<string, string> = {
  "1": "1",
  i: "1",
  "1a": "1",
  "1ra": "1",
  "1era": "1",
  primera: "1",
  "2": "2",
  ii: "2",
  "2a": "2",
  "2da": "2",
  "2era": "2",
  segunda: "2",
  "3": "3",
  iii: "3",
  "3a": "3",
  "3ra": "3",
  tercera: "3",
};

const LIBROS_CON_ORDINAL = [
  "Samuel",
  "Reyes",
  "Crónicas",
  "Macabeos",
  "Corintios",
  "Tesalonicenses",
  "Timoteo",
  "Pedro",
  "Juan",
];

for (const base of LIBROS_CON_ORDINAL) {
  for (const ordinal of Object.keys(ORDINALES)) {
    const numero = ORDINALES[ordinal];
    const canonico = LIBROS.find((l) => l === `${numero} ${base}`);
    if (!canonico) continue;
    for (const conector of ["", " ", " de "]) {
      ALIASES[clave(`${ordinal}${conector}${base}`)] = canonico;
    }
  }
}

/** Devuelve el nombre canónico del libro o `null` si no se reconoce. */
export function normalizarLibro(nombre: string): LibroCanonico | null {
  if (!nombre) return null;
  return ALIASES[clave(nombre)] ?? null;
}

/** Versículos sueltos, rangos y combinaciones: "20-21, 23-26". */
export function parseTramos(texto: string): Tramo[] {
  const limpio = texto
    .replace(/[–—−]/g, "-")
    .replace(/\s+y\s+/gi, ",")
    .trim();
  if (!limpio) return [];

  const partes = limpio.split(/\s*[,;]\s*/).filter(Boolean);
  const tramos: Tramo[] = [];

  for (const parte of partes) {
    const m = parte.match(/^(\d+)(?:\s*-\s*(\d+))?[a-z]?$/i);
    if (!m) return [];
    const inicio = Number(m[1]);
    const fin = m[2] ? Number(m[2]) : inicio;
    if (!Number.isInteger(inicio) || !Number.isInteger(fin)) return [];
    if (inicio < 1 || fin < inicio) return [];
    tramos.push([inicio, fin]);
  }

  return normalizarTramos(tramos);
}

/** Ordena y fusiona tramos superpuestos o contiguos. */
export function normalizarTramos(tramos: Tramo[]): Tramo[] {
  const orden = [...tramos].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const resultado: Tramo[] = [];

  for (const [inicio, fin] of orden) {
    const ultimo = resultado[resultado.length - 1];
    if (ultimo && inicio <= ultimo[1] + 1) {
      ultimo[1] = Math.max(ultimo[1], fin);
    } else {
      resultado.push([inicio, fin]);
    }
  }

  return resultado;
}

/**
 * Parsea referencias del tipo "Lucas 20:20-21, 23-26",
 * "Romanos 8:6", "Jn 3,16" o "1 Corintios 15:17-20".
 */
export function parseReferencia(referencia: string): ReferenciaBiblica | null {
  const m = referencia.trim().match(/^(.+?)\s+(\d+)\s*[.,:]\s*(.+)$/);
  if (!m) return null;

  const libro = normalizarLibro(m[1]);
  if (!libro) return null;

  const capitulo = Number(m[2]);
  if (!Number.isInteger(capitulo) || capitulo < 1) return null;

  const tramos = parseTramos(m[3]);
  if (tramos.length === 0) return null;

  return { libro, capitulo, tramos };
}
