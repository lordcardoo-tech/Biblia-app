/**
 * Citas bíblicas tal como las escribe el Calendario litúrgico de la CEA («1 Juan 2, 22-28»,
 * «S.R. 66 (67), 2-3.5-6.8», «2 Corintios 5, 20—6, 2», «Filemón 7-20»), convertidas a tramos
 * de versículos de la Biblia de la app (*El Libro del Pueblo de Dios*, numeración hebrea).
 *
 * Puerto de `util/CitasBiblicas.kt` más `similitud`, `encabezadoDeCita` y `citaLegible`
 * (`LecturasDelDiaRepository.kt`) y `empiezaEn`.
 */

/** Versículos desde..hasta de un capítulo; `hasta` null = hasta el final del capítulo. */
export interface TramoCita {
  capitulo: number;
  desde: number;
  hasta: number | null;
}

export interface CitaBiblica {
  libro: string;
  tramos: TramoCita[];
}

export const LIBRO_SALMOS = "Salmos";

export function esSalmo(cita: CitaBiblica): boolean {
  return cita.libro === LIBRO_SALMOS;
}

/** Nombres del calendario que no son el nombre del libro en la base. */
const ALIAS_LIBROS: Record<string, string> = {
  hechos: "Hechos de los Apóstoles",
  cantar: "Cantar de los Cantares",
};

/** Libros de un solo capítulo: se citan sin número de capítulo («Filemón 7-20»). */
const LIBROS_DE_UN_CAPITULO = new Set(["Abdías", "Filemón", "2 Juan", "3 Juan", "Judas"]);

/**
 * Capítulos que la Biblia de la app no tiene con la numeración del leccionario o que están
 * dañados (texto de otro libro): mejor mostrar solo la cita que un texto equivocado.
 * Conjunto vacío = el libro entero.
 */
export const CAPITULOS_EXCLUIDOS: Record<string, Set<number>> = {
  Ester: new Set(),
  // La base sigue la numeración de la Vulgata (3 capítulos); el leccionario, la hebrea (4).
  Daniel: new Set([3, 13, 14]),
  Joel: new Set([3, 4]),
};

/** Quita acentos y pasa a minúsculas (para comparar nombres de libros y medir similitud). */
export function normalizarNombre(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}+/gu, "");
}

/** Número de salmo de la Vulgata (el del leccionario) → numeración hebrea (la de la base). */
export function salmoHebreo(vulgata: number): number {
  if (vulgata <= 9 || vulgata >= 148) return vulgata;
  if (vulgata <= 112) return vulgata + 1;
  if (vulgata === 113) return 114;
  if (vulgata <= 115) return 116;
  if (vulgata <= 145) return vulgata + 1;
  return 147;
}

const PREFIJO_RESPONSORIAL = /^[SC]\.R\.:?\s*/;
const LIBRO_Y_RESTO = /^((?:\d\s)?[\p{L} ]+?)[\s,]*(?=\d)/u;
const PARTE_SALMO = /^(\d+)\s*[AB]?\s*(?:\((\d+)\s*[AB]?\))?\s*,?\s*(.*)$/;
const ENTRE_CAPITULOS = /^(\d+),\s*(\d+)[a-z]*\s*[—–-]\s*(\d+),\s*(\d+)[a-z]*$/;
const VERSICULOS = /^(\d+)[a-z]*(?:\s*[-–]\s*(\d+)[a-z]*)?$/;

/**
 * Lee una cita del calendario. Ante alternativas («… o bien …») toma la primera. Devuelve
 * null si la cita no se entiende o el libro no está en `libros`.
 */
export function parsearCitaBiblica(cita: string, libros: readonly string[]): CitaBiblica | null {
  let texto = cita
    .split(" o bien ")[0]
    .split(" o de la feria")[0]
    .split(", y ")[0]
    .trim()
    .replace(/\.$/, "");
  let salmo = false;
  const prefijo = PREFIJO_RESPONSORIAL.exec(texto);
  if (prefijo) {
    texto = texto.slice(prefijo[0].length);
    salmo = /^\d/.test(texto);
  }
  let libro: string;
  let cuerpo: string;
  if (salmo) {
    libro = LIBRO_SALMOS;
    cuerpo = texto;
  } else {
    const m = LIBRO_Y_RESTO.exec(texto);
    if (!m) return null;
    const resuelto = libroDe(m[1], libros);
    if (!resuelto) return null;
    libro = resuelto;
    cuerpo = texto.slice(m[0].length);
  }
  if (!libros.includes(libro)) return null;

  const tramos: TramoCita[] = [];
  for (const parteCruda of cuerpo.split(";")) {
    const parte = parteCruda.trim();
    if (salmo) {
      const m = PARTE_SALMO.exec(parte);
      if (!m) return null;
      const capitulo = m[2] ? Number(m[2]) : salmoHebreo(Number(m[1]));
      const vers = versiculos(m[3], capitulo);
      if (!vers) return null;
      tramos.push(...vers);
      continue;
    }
    const entre = ENTRE_CAPITULOS.exec(parte);
    if (entre) {
      tramos.push({ capitulo: Number(entre[1]), desde: Number(entre[2]), hasta: null });
      tramos.push({ capitulo: Number(entre[3]), desde: 1, hasta: Number(entre[4]) });
      continue;
    }
    if (parte.includes(",")) {
      const capitulo = Number(parte.split(",")[0].trim());
      if (!Number.isInteger(capitulo)) return null;
      const vers = versiculos(parte.slice(parte.indexOf(",") + 1), capitulo);
      if (!vers) return null;
      tramos.push(...vers);
    } else {
      if (!LIBROS_DE_UN_CAPITULO.has(libro)) return null;
      const vers = versiculos(parte, 1);
      if (!vers) return null;
      tramos.push(...vers);
    }
  }
  if (tramos.length === 0) return null;
  return { libro, tramos };
}

/** `true` si la cita toca un capítulo de CAPITULOS_EXCLUIDOS. */
export function tocaCapituloExcluido(cita: CitaBiblica): boolean {
  const excluidos = CAPITULOS_EXCLUIDOS[cita.libro];
  if (!excluidos) return false;
  return excluidos.size === 0 || cita.tramos.some((t) => excluidos.has(t.capitulo));
}

function libroDe(nombre: string, libros: readonly string[]): string | null {
  const clave = normalizarNombre(nombre);
  const alias = ALIAS_LIBROS[clave];
  if (alias) return alias;
  return libros.find((l) => normalizarNombre(l) === clave) ?? null;
}

/** «2-3.5-6.8», «1. 7-9», «3 y 5»: las letras de medio versículo toman el versículo entero. */
function versiculos(texto: string, capitulo: number): TramoCita[] | null {
  const partes = texto
    .split(/\.|\s+y\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  const salida: TramoCita[] = [];
  for (const token of partes) {
    const m = VERSICULOS.exec(token);
    if (!m) return null;
    const desde = Number(m[1]);
    const hasta = m[2] ? Number(m[2]) : desde;
    if (hasta < desde) return null;
    salida.push({ capitulo, desde, hasta });
  }
  return salida.length > 0 ? salida : null;
}

const LETRAS_HEBREAS = new Set([
  "Alef", "Bet", "Guímel", "Dálet", "He", "Vau", "Zain", "Jet", "Tet", "Iod", "Caf",
  "Lámed", "Mem", "Nun", "Sámec", "Ain", "Pe", "Sade", "Qof", "Res", "Sin", "Shin", "Tau",
]);

const TITULO_DE_SALMO =
  /^((?:Del maestro de coro|Salmo|Canto|Cántico|Himno|Oración|Poema|Canción|Para|De David|De Asaf|De los hijos de Coré|De Salomón|De Moisés|Sobre|Al estilo|Con instrumentos|Instrucción|Lamentación|Súplica|Aleluia|Aleluya)[^.!?¡¿]*\.\s*)+/;

/**
 * Quita lo que la Biblia trae dentro de los versículos de un salmo pero el salmo
 * responsorial no lee: el título («Salmo de David.») y las letras de los acrósticos.
 */
export function limpiarVersiculoDeSalmo(texto: string, versiculo: number): string {
  let limpio = texto.trim();
  // «Bet Mi alma se gloría…»: la letra va seguida de mayúscula. «He esperado…» o «Sin
  // embargo…» son palabras del texto y siguen en minúscula.
  const primera = limpio.split(" ")[0] ?? "";
  const siguiente = limpio.split(" ").slice(1).join(" ").charAt(0);
  if (LETRAS_HEBREAS.has(primera) && siguiente && (siguiente === siguiente.toUpperCase() || "¡¿«'\"".includes(siguiente))) {
    limpio = limpio.split(" ").slice(1).join(" ").trim();
  }
  if (versiculo <= 2) limpio = limpio.replace(TITULO_DE_SALMO, "").trim();
  return limpio;
}

/** Proporción de las palabras (de más de 3 letras) de `base` que aparecen en `otro`. */
export function similitud(base: string, otro: string): number {
  const palabras = (t: string) =>
    new Set(
      (t.match(/\p{L}+/gu) ?? [])
        .map((p) => normalizarNombre(p))
        .filter((p) => p.length > 3),
    );
  const a = palabras(base);
  if (a.size === 0) return 0;
  let comunes = 0;
  for (const p of palabras(otro)) if (a.has(p)) comunes++;
  return comunes / a.size;
}

/** Primera alternativa de la cita, legible: «Salmo 97 (98), 1-4», «Juan 1, 1-18». */
export function encabezadoDeCita(cita: string): string {
  return citaLegible(
    cita
      .split(" o bien ")[0]
      .split(", y ")[0]
      .trim()
      .replace(/\.$/, ""),
  );
}

/** «S.R. 97 (98), 1-4» → «Salmo 97 (98), 1-4»; «C.R. Lucas 1, 46-55» → «Cántico: Lucas 1, 46-55». */
export function citaLegible(cita: string): string {
  if (cita.startsWith("S.R. ")) return "Salmo " + cita.slice("S.R. ".length);
  if (cita.startsWith("C.R. ")) return "Cántico: " + cita.slice("C.R. ".length);
  return cita;
}

/**
 * Si la lectura del leccionario es el pasaje de la cita: mismo libro y empieza en uno de
 * sus tramos (o a un versículo del comienzo). Así coinciden «Lucas 6, 37-42» y
 * «Lucas 6, 39-42», o «Mateo 4, 25—5, 12» y «Mateo 5, 1-12», formas abreviadas del mismo
 * Evangelio.
 */
export function empiezaEn(
  lectura: { libro: string | null; capitulo: number | null; versiculo: number | null },
  cita: CitaBiblica,
): boolean {
  const v = lectura.versiculo;
  if (v === null || v === undefined) return false;
  return (
    lectura.libro === cita.libro &&
    cita.tramos.some(
      (t) =>
        t.capitulo === lectura.capitulo &&
        (Math.abs(t.desde - v) <= 1 || (v >= t.desde && v <= (t.hasta ?? Number.MAX_SAFE_INTEGER))),
    )
  );
}
