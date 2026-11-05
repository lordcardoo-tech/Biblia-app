const mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStore[key] ?? null)),
  setItem: jest.fn((key: string, val: string) => { mockStore[key] = val; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete mockStore[key]; return Promise.resolve(); }),
}));

import {
  addFavorito,
  removeFavorito,
  isFavorito,
  getFavoritos,
  updateFavorito,
  agruparConsecutivos,
  formatearReferencia,
  favoritoQueCubre,
  guardarFavoritoBiblico,
  type Favorito,
} from '@/data/favoritos';

const fav1: Favorito = { id: '1', tipo: 'biblia', referencia: 'Jn 3,16', preview: 'Tanto amó Dios...', timestamp: 1 };
const fav2: Favorito = { id: '2', tipo: 'cic', referencia: 'CIC 1', preview: 'Dios...', timestamp: 2 };

beforeEach(() => {
  Object.keys(mockStore).forEach(k => delete mockStore[k]);
});

describe('addFavorito', () => {
  it('adds and prepends', async () => {
    await addFavorito(fav1);
    await addFavorito(fav2);
    const favs = await getFavoritos();
    expect(favs).toHaveLength(2);
    expect(favs[0].id).toBe('2');
  });

  it('does not duplicate same id', async () => {
    await addFavorito(fav1);
    await addFavorito(fav1);
    const favs = await getFavoritos();
    expect(favs).toHaveLength(1);
  });
});

describe('removeFavorito', () => {
  it('removes by id', async () => {
    await addFavorito(fav1);
    await removeFavorito('1');
    expect(await getFavoritos()).toHaveLength(0);
  });
});

describe('isFavorito', () => {
  it('checks by id', async () => {
    expect(await isFavorito('1')).toBe(false);
    await addFavorito(fav1);
    expect(await isFavorito('1')).toBe(true);
  });
});

describe('agruparConsecutivos', () => {
  it('agrupa, ordena y deduplica', () => {
    expect(agruparConsecutivos([18, 19, 20, 22])).toEqual([[18, 20], [22, 22]]);
    expect(agruparConsecutivos([3, 1, 2, 2])).toEqual([[1, 3]]);
    expect(agruparConsecutivos([])).toEqual([]);
  });
});

describe('formatearReferencia', () => {
  it('formatea un versículo y varios tramos', () => {
    expect(formatearReferencia('Romanos', 8, [[6, 6]])).toBe('Romanos 8:6');
    expect(formatearReferencia('Lucas', 20, [[20, 21], [23, 26]])).toBe('Lucas 20:20-21, 23-26');
  });
});

describe('backfill de favoritos antiguos', () => {
  it('completa libro, capítulo y tramos desde la referencia', async () => {
    await addFavorito({
      id: 'biblia-pueblo-10',
      tipo: 'biblia',
      referencia: 'Juan 3:16',
      preview: 'Tanto amó Dios…',
      timestamp: 1,
    });

    const [f] = await getFavoritos();
    expect(f.libro).toBe('Juan');
    expect(f.capitulo).toBe(3);
    expect(f.tramos).toEqual([[16, 16]]);
    expect(f.referencia).toBe('Juan 3:16');
  });

  it('interpreta referencias con varios tramos', async () => {
    await addFavorito({
      id: 'biblia-pueblo-11',
      tipo: 'biblia',
      referencia: 'Lucas 20:20-21, 23-26',
      preview: '…',
      timestamp: 1,
    });

    const [f] = await getFavoritos();
    expect(f.libro).toBe('Lucas');
    expect(f.capitulo).toBe(20);
    expect(f.tramos).toEqual([[20, 21], [23, 26]]);
  });
});

describe('guardarFavoritoBiblico', () => {
  it('guarda varios versículos en un solo favorito con id estable', async () => {
    const f = await guardarFavoritoBiblico({
      libro: 'Lucas',
      capitulo: 20,
      versiculos: [20, 21, 22, 24],
      preview: 'Texto…',
      color: '#C9A84C',
    });

    expect(f?.id).toBe('biblia-lucas-20-20-22_24');
    expect(f?.tramos).toEqual([[20, 22], [24, 24]]);
    expect(f?.referencia).toBe('Lucas 20:20-22, 24');

    const favs = await getFavoritos();
    expect(favs).toHaveLength(1);
  });

  it('no duplica el mismo conjunto y conserva notas, tags y color nuevo', async () => {
    const primero = await guardarFavoritoBiblico({
      libro: 'Romanos',
      capitulo: 8,
      versiculos: [6],
      preview: 'Texto…',
      color: '#C9A84C',
    });
    await updateFavorito(primero!.id, { notas: 'mi nota', tags: ['tag-1'] });

    const segundo = await guardarFavoritoBiblico({
      libro: 'Romanos',
      capitulo: 8,
      versiculos: [6],
      preview: 'Texto actualizado…',
      color: '#2196F3',
    });

    const favs = await getFavoritos();
    expect(favs).toHaveLength(1);
    expect(segundo?.id).toBe(primero?.id);
    expect(favs[0].notas).toBe('mi nota');
    expect(favs[0].tags).toEqual(['tag-1']);
    expect(favs[0].color).toBe('#2196F3');
    expect(favs[0].preview).toBe('Texto actualizado…');
  });

  it('reutiliza un favorito legacy del mismo versículo', async () => {
    await addFavorito({
      id: 'biblia-pueblo-99',
      tipo: 'biblia',
      referencia: 'Juan 3:16',
      preview: 'Texto viejo…',
      timestamp: 1,
    });

    const f = await guardarFavoritoBiblico({
      libro: 'Juan',
      capitulo: 3,
      versiculos: [16],
      preview: 'Texto nuevo…',
      color: '#123456',
    });

    const favs = await getFavoritos();
    expect(favs).toHaveLength(1);
    expect(f?.id).toBe('biblia-pueblo-99');
    expect(favs[0].color).toBe('#123456');
  });
});

describe('favoritoQueCubre', () => {
  const favs: Favorito[] = [
    {
      id: 'lucas-20',
      tipo: 'biblia',
      referencia: 'Lucas 20:20-21, 23-26',
      preview: '…',
      timestamp: 1,
      libro: 'Lucas',
      capitulo: 20,
      tramos: [[20, 21], [23, 26]],
    },
  ];

  it('encuentra versículos dentro de cualquier tramo', () => {
    expect(favoritoQueCubre(favs, 'Lucas', 20, 20)?.id).toBe('lucas-20');
    expect(favoritoQueCubre(favs, 'Lucas', 20, 21)?.id).toBe('lucas-20');
    expect(favoritoQueCubre(favs, 'Lucas', 20, 24)?.id).toBe('lucas-20');
  });

  it('no confunde huecos, capítulos ni libros', () => {
    expect(favoritoQueCubre(favs, 'Lucas', 20, 22)).toBeUndefined();
    expect(favoritoQueCubre(favs, 'Lucas', 21, 20)).toBeUndefined();
    expect(favoritoQueCubre(favs, 'Juan', 20, 20)).toBeUndefined();
  });
});
