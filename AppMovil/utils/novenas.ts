/**
 * Limpieza del texto de los días de novena. Puerto de `NovenasRepository.kt` de la app
 * Android, con las mismas reglas:
 *
 * El texto de origen quedó con saltos de línea donde el HTML tenía etiquetas («la ⏎oraciones⏎
 * preparatorias», «t⏎erminar») y con líneas en blanco en medio de una frase. Las líneas de un
 * bloque se unen tal cual (los espacios originales marcan dónde va cada palabra) y un bloque
 * que no termina en puntuación se une al siguiente. No se agrega ni se cambia ninguna palabra
 * del texto; solo se saca el encabezado inicial cuando repite el título del día y lo que es de
 * la página web de donde se copió la novena (el menú de navegación y un aviso que remite a
 * otra página del sitio).
 */

/** Espacios y tabs corridos dentro de un bloque. */
const ESPACIOS = /[ \t]+/g;

/**
 * El noveno día de 17 novenas termina con el menú de la página de donde se copiaron
 * («[ Volver ] [ Indice ] … devocionario.com Copyright»): todo lo que sigue al primer
 * botón de navegación no es parte de la novena.
 */
const MENU_DE_LA_WEB = /\[\s*(Volver|Indice|Índice|Subir|Página \d+)\s*\]/;

/** Frase de la web que remite a otra página del sitio (novena en honor de la Virgen María). */
const AVISO_DEL_SITIO = /Además de esta novena en este mismo sitio[^.]*\./g;

const LINEA_EN_BLANCO = /\n\s*\n/;

/** Un párrafo limpio termina en puntuación; uno cortado a mitad de frase se une al siguiente. */
const FIN_DE_PARRAFO = /[.!?:;»"“”…]\s*$/;

/** Espacios corridos → un espacio, sin blancos en los bordes. */
function unEspacio(texto: string): string {
  return texto.replace(/\s+/g, " ").trim();
}

/** «DÍA PRIMERO» → «Día primero»; un título que no está todo en mayúsculas queda igual. */
export function tituloDeLectura(titulo: string): string {
  const letras = titulo.match(/\p{L}/gu) ?? [];
  if (letras.length === 0 || letras.some((l) => l === l.toLowerCase())) {
    return titulo;
  }
  const enMinusculas = titulo.toLowerCase();
  return enMinusculas.charAt(0).toUpperCase() + enMinusculas.slice(1);
}

/**
 * Reconstruye el texto de un día de novena y lo parte en párrafos. `titulo` es el título del
 * día (sin espaciar) para quitar el encabezado repetido del texto.
 */
export function limpiarTextoNovena(texto: string, titulo = ""): string[] {
  const sinMenuRaw = texto.replace(/\r/g, "");
  const corte = MENU_DE_LA_WEB.exec(sinMenuRaw);
  const sinMenu = corte ? sinMenuRaw.slice(0, corte.index) : sinMenuRaw;

  const parrafos: string[] = [];
  for (const crudo of sinMenu.split(LINEA_EN_BLANCO)) {
    const bloque = crudo.split("\n").join("").replace(ESPACIOS, " ");
    if (bloque.trim() === "") continue;
    const anterior = parrafos[parrafos.length - 1];
    if (anterior !== undefined && !FIN_DE_PARRAFO.test(anterior)) {
      const union = bloque.startsWith(" ") || anterior.endsWith(" ") ? "" : " ";
      parrafos[parrafos.length - 1] = anterior + union + bloque;
    } else {
      parrafos.push(bloque);
    }
  }

  const limpios = parrafos
    .map((p) => unEspacio(p.replace(AVISO_DEL_SITIO, "")))
    .filter((p) => p !== "");

  if (titulo !== "" && limpios.length > 0 && limpios[0].toLowerCase().startsWith(titulo.toLowerCase())) {
    const resto = limpios[0].slice(titulo.length).trim();
    if (resto === "") limpios.shift();
    else limpios[0] = resto;
  }
  return limpios;
}

/** Un día de novena con el título y los párrafos ya limpios. */
export interface DiaNovenaLimpio {
  dia: number;
  titulo: string;
  parrafos: string[];
}

/** «Sin empezar», «3 de 9 días» o «Completa»; etiqueta del avance de una novena. */
export function etiquetaProgreso(rezados: number, total: number): string {
  if (rezados <= 0) return "Sin empezar";
  if (rezados >= total) return "Completa";
  return `${rezados} de ${total} días`;
}

/**
 * Prepara un día de novena como lo hace `getDias` en la app Android: el título se espacia y
 * pasa de mayúsculas a «Día primero»; si queda vacío cae en «Día N»; el texto se limpia con
 * `limpiarTextoNovena` usando el título sin espaciar para reconocer el encabezado repetido.
 */
export function prepararDiaNovena(dia: number, tituloCrudo: string, texto: string): DiaNovenaLimpio {
  const titulo = unEspacio(tituloCrudo ?? "");
  const tituloFinal = tituloDeLectura(titulo).trim() === "" ? `Día ${dia}` : tituloDeLectura(titulo);
  return { dia, titulo: tituloFinal, parrafos: limpiarTextoNovena(texto ?? "", titulo) };
}
