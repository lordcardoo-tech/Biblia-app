export { getLibros, getCapitulos, getVersiculos, searchBiblia, favoritoId } from "./biblia";
export type { Book, Chapter, Verse } from "@/types";
export type { BibliaVersion } from "./biblia";

export {
  getYoucatPartes, getYoucatPreguntas, getYoucatDetalle, searchYoucat,
} from "./catecismo";
export type { YoucatPregunta } from "@/types";

export {
  getLecturaDelDia, getSeasonFromNearestLectura, getLecturasDelDia,
  nombreDelDiaCea, detalleDelDiaCea, colorDelDiaCea,
} from "./lecturas";
export type { Lectura, LecturasDelDia, SeccionLectura } from "@/types";

export { diaCea, ANIOS_DISPONIBLES } from "./calendario-aea";
export type { DiaCea, LecturasCea } from "./calendario-aea";

export {
  lecturasLeccionario, seccionDe,
} from "./leccionario";
export type {
  LecturaLeccionario, CelebracionLeccionario, LecturasLeccionario,
} from "./leccionario";

export { textoDeCita, citasDeCita } from "./texto-biblico";

export {
  getMisalTemporadas, getMisalPropio, getMisalPropioDetalle,
  getMisalPropioPorSemana, getMisalPropioDelDia, getMisalPropioPorClavePublico,
  getMisalBloques,
  getMisalOrdinarioPorSeccion, getMisalOrdinarioSecciones,
  getMisalPrefacios, getMisalPrefacioDetalle, getMisalPlegarias,
  getMisalPlegariaDetalle, getMisalOrdinarioDetalle,
  getMisalGuiaSecciones, getMisalGuiaPorSeccion,
  searchMisalTodo,
} from "./misal";
export type { MisalGuiaEntry, MisalSearchResult, MisalBloque } from "@/types";

export { getSantosDelDia, getMisalSantosDelDia, getMisalSantos } from "./santos";
export type { Santo, MisalSantosEntry } from "@/types";
