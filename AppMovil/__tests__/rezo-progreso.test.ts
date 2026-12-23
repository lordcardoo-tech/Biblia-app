const mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStore[key] ?? null)),
  setItem: jest.fn((key: string, val: string) => { mockStore[key] = val; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete mockStore[key]; return Promise.resolve(); }),
}));

import {
  guardarProgresoRezo,
  leerProgresoRezo,
  limpiarProgresoRezo,
  registrarRezoCompletado,
} from '@/data/rezo-progreso';

beforeEach(() => {
  Object.keys(mockStore).forEach(k => delete mockStore[k]);
});

describe('progreso a medias', () => {
  it('guarda y lee el paso actual del rezo', async () => {
    await guardarProgresoRezo('racha_rosario_ultima', '2026-11-12', 5);
    expect(mockStore['racha_rosario_ultima_saved_date']).toBe('2026-11-12');
    expect(mockStore['racha_rosario_ultima_saved_step']).toBe('5');
    expect(await leerProgresoRezo('racha_rosario_ultima')).toEqual({ fechaIso: '2026-11-12', paso: 5 });
  });

  it('devuelve null sin progreso guardado', async () => {
    expect(await leerProgresoRezo('racha_rosario_ultima')).toBeNull();
  });

  it('devuelve null si falta la fecha o el paso', async () => {
    mockStore['racha_rosario_ultima_saved_date'] = '2026-11-12';
    expect(await leerProgresoRezo('racha_rosario_ultima')).toBeNull();
  });

  it('limpia el progreso completo', async () => {
    await guardarProgresoRezo('racha_coronilla_ultima', '2026-11-12', 8);
    await limpiarProgresoRezo('racha_coronilla_ultima');
    expect(mockStore['racha_coronilla_ultima_saved_date']).toBeUndefined();
    expect(mockStore['racha_coronilla_ultima_saved_step']).toBeUndefined();
    expect(await leerProgresoRezo('racha_coronilla_ultima')).toBeNull();
  });
});

describe('registrarRezoCompletado', () => {
  it('primera vez: racha 1, total 1 y descarta el progreso', async () => {
    mockStore['racha_rosario_ultima_saved_date'] = '2026-11-11';
    mockStore['racha_rosario_ultima_saved_step'] = '40';
    await registrarRezoCompletado('racha_rosario_ultima', '2026-11-12');
    expect(mockStore['racha_rosario_ultima']).toBe('2026-11-12');
    expect(mockStore['racha_rosario_count']).toBe('1');
    expect(mockStore['stats_rosario_total']).toBe('1');
    expect(mockStore['racha_rosario_ultima_saved_date']).toBeUndefined();
    expect(mockStore['racha_rosario_ultima_saved_step']).toBeUndefined();
  });

  it('mismo día: conserva el conteo y suma al total', async () => {
    mockStore['racha_rosario_ultima'] = '2026-11-12';
    mockStore['racha_rosario_count'] = '3';
    mockStore['stats_rosario_total'] = '10';
    await registrarRezoCompletado('racha_rosario_ultima', '2026-11-12');
    expect(mockStore['racha_rosario_count']).toBe('3');
    expect(mockStore['stats_rosario_total']).toBe('11');
  });

  it('ayer: suma 1 a la racha', async () => {
    mockStore['racha_rosario_ultima'] = '2026-11-11';
    mockStore['racha_rosario_count'] = '3';
    await registrarRezoCompletado('racha_rosario_ultima', '2026-11-12');
    expect(mockStore['racha_rosario_count']).toBe('4');
  });

  it('hace 3 días: la racha vuelve a 1', async () => {
    mockStore['racha_rosario_ultima'] = '2026-11-09';
    mockStore['racha_rosario_count'] = '7';
    await registrarRezoCompletado('racha_rosario_ultima', '2026-11-12');
    expect(mockStore['racha_rosario_count']).toBe('1');
  });

  it('lleva el total de la coronilla en su propia clave', async () => {
    await registrarRezoCompletado('racha_coronilla_ultima', '2026-11-12');
    expect(mockStore['racha_coronilla_ultima']).toBe('2026-11-12');
    expect(mockStore['racha_coronilla_count']).toBe('1');
    expect(mockStore['stats_coronilla_total']).toBe('1');
    expect(mockStore['stats_rosario_total']).toBeUndefined();
  });
});
