const mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStore[key] ?? null)),
  setItem: jest.fn((key: string, val: string) => { mockStore[key] = val; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete mockStore[key]; return Promise.resolve(); }),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  FAVORITOS_IMPORTADOS_KEY,
  importarFavoritosSemilla,
} from '@/data/importar-favoritos';
import { addFavorito, getFavoritos } from '@/data/favoritos';

interface FilaVersiculo {
  id: number;
  libro: string;
  capitulo: number;
  versiculo: number;
  texto: string;
  testamento: string;
}

/** Emula `getVersiculosPorTramos` devolviendo una fila por versículo. */
function dbFalsa(faltantes: Set<string> = new Set()): SQLiteDatabase {
  return {
    getAllAsync: jest.fn(async (_sql: string, params: unknown[]) => {
      const [libro, capitulo, ...rangos] = params as [string, number, ...number[]];
      const filas: FilaVersiculo[] = [];

      for (let i = 0; i < rangos.length; i += 2) {
        for (let v = rangos[i]; v <= rangos[i + 1]; v++) {
          if (faltantes.has(`${libro}-${capitulo}-${v}`)) continue;
          filas.push({
            id: v * 1000 + filas.length,
            libro,
            capitulo,
            versiculo: v,
            texto: `Texto ${libro} ${capitulo}:${v}`,
            testamento: 'Nuevo',
          });
        }
      }

      return filas;
    }),
  } as unknown as SQLiteDatabase;
}

beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  jest.clearAllMocks();
});

describe('importarFavoritosSemilla', () => {
  it('importa los 32 favoritos con texto y deja la bandera puesta', async () => {
    const db = dbFalsa();
    const reporte = await importarFavoritosSemilla(db, { force: true });

    expect(reporte).toMatchObject({
      insertados: 32,
      existentes: 0,
      omitidosLibro: 0,
      omitidosVersiculos: 0,
    });

    const favs = await getFavoritos();
    expect(favs).toHaveLength(32);
    expect(favs.every((f) => f.tipo === 'biblia')).toBe(true);
    expect(favs.every((f) => f.libro && f.capitulo != null && f.tramos?.length)).toBe(true);
    expect(favs.every((f) => f.preview.length > 0)).toBe(true);

    const lucas20 = favs.find((f) => f.libro === 'Lucas' && f.capitulo === 20);
    expect(lucas20?.tramos).toEqual([[20, 21], [23, 26]]);
    expect(lucas20?.referencia).toBe('Lucas 20:20-21, 23-26');

    expect(await AsyncStorage.getItem(FAVORITOS_IMPORTADOS_KEY)).toBe('true');
  });

  it('no vuelve a importar si la bandera ya está puesta', async () => {
    const db = dbFalsa();
    await importarFavoritosSemilla(db, { force: true });

    expect(await importarFavoritosSemilla(db)).toBeNull();
    expect(await getFavoritos()).toHaveLength(32);
  });

  it('es idempotente al forzar la importación', async () => {
    const db = dbFalsa();
    await importarFavoritosSemilla(db, { force: true });

    const segundo = await importarFavoritosSemilla(db, { force: true });
    expect(segundo?.insertados).toBe(0);
    expect(segundo?.existentes).toBe(32);
    expect(await getFavoritos()).toHaveLength(32);
  });

  it('omite un favorito si falta algún versículo en BPD', async () => {
    const reporte = await importarFavoritosSemilla(
      dbFalsa(new Set(['Salmos-150-6'])),
      { force: true },
    );

    expect(reporte?.omitidosVersiculos).toBe(1);
    expect(reporte?.insertados).toBe(31);
    expect(reporte?.detalles.join(' ')).toContain('Salmos 150:6');
    expect((await getFavoritos()).some((f) => f.libro === 'Salmos')).toBe(false);
  });

  it('no duplica un favorito existente con la misma referencia', async () => {
    await addFavorito({
      id: 'biblia-pueblo-1',
      tipo: 'biblia',
      referencia: 'Romanos 6:6-7',
      preview: 'Texto previo…',
      timestamp: 1,
    });

    const reporte = await importarFavoritosSemilla(dbFalsa(), { force: true });
    expect(reporte?.existentes).toBe(1);
    expect(reporte?.insertados).toBe(31);
    expect(await getFavoritos()).toHaveLength(32);
  });
});
