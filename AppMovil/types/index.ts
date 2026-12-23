// ─── Biblia ────────────────────────────────────────────────────────────────────

import type { DiaCea } from "@/db/calendario-aea";

export interface Book {
  libro: string;
  testamento: 'Antiguo' | 'Nuevo';
}

export interface Chapter {
  capitulo: number;
}

export interface Verse {
  id: number;
  libro: string;
  capitulo: number;
  versiculo: number;
  texto: string;
  testamento: string;
}

// ─── YOUCAT ─────────────────────────────────────────────────────────────────────

export interface YoucatPregunta {
  id: number;
  parte_id: number;
  parte: string;
  seccion: string;
  capitulo: string;
  pregunta: string;
  respuesta: string;
  comentario: string;
}

// ─── Lecturas ───────────────────────────────────────────────────────────────────

export interface Lectura {
  id: number;
  fecha: string;
  titulo_misa: string | null;
  primera_lectura_ref: string | null;
  primera_lectura: string | null;
  segunda_lectura_ref: string | null;
  segunda_lectura: string | null;
  salmo: string | null;
  aleluia: string | null;
  evangelio_ref: string | null;
  evangelio: string | null;
  comentario_papal: string | null;
  url: string | null;
  creado_en: string | null;
}

// ─── Misal Romano ──────────────────────────────────────────────────────────────

export interface MisalPropioEntry {
  id: number;
  temporada: string;
  temporada_label: string | null;
  dia: string | null;
  colecta: string | null;
  oracion_ofrendas: string | null;
  postcomunion: string | null;
  prefacio: string | null;
  antifona_entrada: string | null;
  antifona_comunion: string | null;
}

export interface MisalOrdinarioBlock {
  id: number;
  seccion: string;
  subseccion: string;
  rol: string;
  texto: string;
  orden: number;
}

export interface MisalPrefacio {
  id: number;
  titulo: string;
  texto: string;
}

export interface MisalPlegaria {
  id: number;
  nombre: string;
  texto: string;
}

// ─── Santos ─────────────────────────────────────────────────────────────────────

export interface Santo {
  id: number;
  mes: number;
  dia: number;
  nombre: string;
  titulo: string | null;
  biografia: string;
}

export interface MisalSantosEntry {
  id: number;
  mes: number;
  dia: number;
  nombre: string;
  titulo: string | null;
  rango: string | null;
  antifona_entrada: string | null;
  colecta: string | null;
  oracion_ofrendas: string | null;
  prefacio: string | null;
  antifona_comunion: string | null;
  postcomunion: string | null;
}

export interface MisalGuiaEntry {
  id: number;
  seccion: string;
  titulo: string;
  texto: string;
  orden: number;
}

export interface MisalSearchResult {
  tipo: 'propio' | 'ordinario' | 'prefacio' | 'plegaria';
  id: number;
  titulo: string;
  preview: string;
}

// ─── Lecturas resueltas (leccionario + calendario CEA) ────────────────────────

export type SeccionLectura = 'L1' | 'SAL' | 'L2' | 'EV';

export interface LecturasDelDia {
  lectura: Lectura | null;
  diaCea: DiaCea | null;
  /** Secciones cuyo texto se armó desde la Biblia con la cita oficial. */
  armadas: SeccionLectura[];
  /** Secciones tomadas del leccionario oficial de la base. */
  delLeccionario: SeccionLectura[];
}

export interface MisalBloque {
  tipo: string;
  etiqueta?: string;
  cita?: string;
  texto?: string;
  rol?: string;
}

// ─── Búsqueda genérica ─────────────────────────────────────────────────────────