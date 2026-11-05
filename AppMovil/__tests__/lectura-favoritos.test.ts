import type { SQLiteDatabase } from 'expo-sqlite';
import {
  contarVersiculosEsperados,
  leerFavorito,
  textoPlano,
} from '@/data/lectura-favoritos';
import type { Favorito } from '@/data/favoritos';
import type { Verse } from '@/types';

const favorito: Favorito = {
  id: 'lucas-20',
  tipo: 'biblia',
  referencia: 'Lucas 20:20-21, 23-26',
  preview: '…',
  timestamp: 1,
  libro: 'Lucas',
  capitulo: 20,
  tramos: [[20, 21], [23, 26]],
};

function dbConVersiculos(omitidos: number[] = []): SQLiteDatabase {
  return {
    getAllAsync: jest.fn(async (_sql: string, params: unknown[]) => {
      const [libro, capitulo, ...rangos] = params as [string, number, ...number[]];
      const filas: Verse[] = [];

      for (let i = 0; i < rangos.length; i += 2) {
        for (let v = rangos[i]; v <= rangos[i + 1]; v++) {
          if (omitidos.includes(v)) continue;
          filas.push({
            id: v,
            libro,
            capitulo,
            versiculo: v,
            texto: `Texto ${v}`,
            testamento: 'Nuevo',
          });
        }
      }

      return filas;
    }),
  } as unknown as SQLiteDatabase;
}

describe('lectura de favoritos por tramos', () => {
  it('lee todos los versículos en la traducción pedida', async () => {
    const lectura = await leerFavorito(dbConVersiculos(), favorito, 'BPD');

    expect(lectura?.traduccion.codigo).toBe('BPD');
    expect(lectura?.versiculos.map((v) => v.versiculo)).toEqual([20, 21, 23, 24, 25, 26]);
    expect(lectura?.faltan).toBe(false);
  });

  it('marca faltan cuando la traducción no tiene todos los versículos', async () => {
    const lectura = await leerFavorito(dbConVersiculos([24]), favorito, 'NAVARRA');

    expect(lectura?.traduccion.codigo).toBe('NAVARRA');
    expect(lectura?.versiculos).toHaveLength(5);
    expect(lectura?.faltan).toBe(true);
  });

  it('no intenta leer favoritos que no son de Biblia', async () => {
    const lectura = await leerFavorito(
      dbConVersiculos(),
      { ...favorito, tipo: 'cic' },
      'BPD',
    );
    expect(lectura).toBeNull();
  });

  it('cuenta los versículos esperados y une el texto', () => {
    expect(contarVersiculosEsperados([[20, 21], [23, 26]])).toBe(6);
    expect(contarVersiculosEsperados([])).toBe(0);

    const versiculos: Verse[] = [
      { id: 1, libro: 'Juan', capitulo: 3, versiculo: 16, texto: 'Tanto amó Dios', testamento: 'Nuevo' },
      { id: 2, libro: 'Juan', capitulo: 3, versiculo: 17, texto: 'al mundo.', testamento: 'Nuevo' },
    ];
    expect(textoPlano(versiculos)).toBe('Tanto amó Dios al mundo.');
  });
});
