import {
  cristoRey,
  cicloDominical,
  cicloFerial,
  diaLiturgicoDe,
  domingoDePascua,
  esAdviento,
  esCuaresma,
  miercolesDeCeniza,
  primerDomingoDeAdviento,
} from '@/utils/calendario-liturgico';

describe('domingoDePascua', () => {
  it('computa la Pascua del calendario gregoriano', () => {
    expect(domingoDePascua(2024)).toEqual({ y: 2024, m: 3, d: 31 });
    expect(domingoDePascua(2025)).toEqual({ y: 2025, m: 4, d: 20 });
    expect(domingoDePascua(2026)).toEqual({ y: 2026, m: 4, d: 5 });
    expect(domingoDePascua(2027)).toEqual({ y: 2027, m: 3, d: 28 });
  });
});

describe('miercolesDeCeniza', () => {
  it('cae 46 días antes de la Pascua', () => {
    expect(miercolesDeCeniza(2026)).toEqual({ y: 2026, m: 2, d: 18 });
    expect(miercolesDeCeniza(2027)).toEqual({ y: 2027, m: 2, d: 10 });
  });
});

describe('primerDomingoDeAdviento', () => {
  it('es el cuarto domingo antes de Navidad (regresión: no un día tarde)', () => {
    expect(primerDomingoDeAdviento(2024)).toEqual({ y: 2024, m: 12, d: 1 });
    expect(primerDomingoDeAdviento(2025)).toEqual({ y: 2025, m: 11, d: 30 });
    expect(primerDomingoDeAdviento(2026)).toEqual({ y: 2026, m: 11, d: 29 });
    expect(primerDomingoDeAdviento(2027)).toEqual({ y: 2027, m: 11, d: 28 });
    // Siempre cae en domingo:
    for (const anio of [2024, 2025, 2026, 2027]) {
      const inicio = primerDomingoDeAdviento(anio);
      expect(new Date(Date.UTC(inicio.y, inicio.m - 1, inicio.d, 12)).getUTCDay()).toBe(0);
    }
  });
});

describe('esAdviento y esCuaresma', () => {
  it('delimita el Adviento', () => {
    expect(esAdviento({ y: 2026, m: 11, d: 28 })).toBe(false); // sábado anterior
    expect(esAdviento({ y: 2026, m: 11, d: 29 })).toBe(true); // I Domingo
    expect(esAdviento({ y: 2026, m: 12, d: 20 })).toBe(true);
    expect(esAdviento({ y: 2026, m: 12, d: 25 })).toBe(false); // Navidad
  });

  it('delimita la Cuaresma', () => {
    expect(esCuaresma({ y: 2026, m: 2, d: 17 })).toBe(false);
    expect(esCuaresma({ y: 2026, m: 2, d: 18 })).toBe(true); // Miércoles de Ceniza
    expect(esCuaresma({ y: 2026, m: 4, d: 4 })).toBe(true); // Sábado Santo
    expect(esCuaresma({ y: 2026, m: 4, d: 5 })).toBe(false); // Pascua
  });
});

describe('diaLiturgicoDe', () => {
  it('resuelve la Pascua y su tiempo', () => {
    const pascua = diaLiturgicoDe('2026-04-05');
    expect(pascua?.tiempo).toBe('pascua');
    expect(pascua?.rango).toBe('solemnidad');
    expect(pascua?.nombre).toContain('Pascua');
  });

  it('resuelve el Miércoles de Ceniza', () => {
    const ceniza = diaLiturgicoDe('2026-02-18');
    expect(ceniza?.nombre).toBe('Miércoles de Ceniza');
    expect(ceniza?.tiempo).toBe('cuaresma');
    expect(ceniza?.color).toBe('morado');
  });

  it('resuelve el I Domingo de Adviento', () => {
    const adviento = diaLiturgicoDe('2026-11-29');
    expect(adviento?.nombre).toBe('I Domingo de Adviento');
    expect(adviento?.tiempo).toBe('adviento');
    expect(adviento?.semana).toBe(1);
  });

  it('resuelve Cristo Rey una semana antes del Adviento', () => {
    const rey = cristoRey(2026);
    expect(rey).toEqual({ y: 2026, m: 11, d: 22 });
    expect(diaLiturgicoDe('2026-11-22')?.nombre).toBe('Jesucristo, Rey del Universo');
  });
});

describe('ciclos del leccionario', () => {
  it('el ciclo dominical cambia en el I Domingo de Adviento', () => {
    expect(cicloDominical({ y: 2026, m: 8, d: 9 })).toBe('A'); // año litúrgico 2026
    expect(cicloDominical({ y: 2026, m: 11, d: 29 })).toBe('B'); // ya es año litúrgico 2027
  });

  it('el ciclo ferral alterna I/II por año litúrgico', () => {
    expect(cicloFerial({ y: 2026, m: 8, d: 9 })).toBe('II'); // año litúrgico 2026 (par)
    expect(cicloFerial({ y: 2026, m: 11, d: 29 })).toBe('I'); // año litúrgico 2027 (impar)
  });
});
