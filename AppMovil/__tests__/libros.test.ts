import {
  normalizarLibro,
  parseReferencia,
  parseTramos,
} from "@/constants/libros";

describe("normalizarLibro", () => {
  it("devuelve el nombre canónico sin cambios", () => {
    expect(normalizarLibro("Génesis")).toBe("Génesis");
    expect(normalizarLibro("Salmos")).toBe("Salmos");
    expect(normalizarLibro("1 Corintios")).toBe("1 Corintios");
    expect(normalizarLibro("  Cantar de los Cantares  ")).toBe("Cantar de los Cantares");
  });

  it("acepta alias, abreviaturas y variantes de numeración", () => {
    expect(normalizarLibro("Salmo")).toBe("Salmos");
    expect(normalizarLibro("sal")).toBe("Salmos");
    expect(normalizarLibro("1 corintios")).toBe("1 Corintios");
    expect(normalizarLibro("I Corintios")).toBe("1 Corintios");
    expect(normalizarLibro("Primera de Corintios")).toBe("1 Corintios");
    expect(normalizarLibro("2da Timoteo")).toBe("2 Timoteo");
    expect(normalizarLibro("2 Samuel")).toBe("2 Samuel");
    expect(normalizarLibro("II Corintios")).toBe("2 Corintios");
    expect(normalizarLibro("3 Juan")).toBe("3 Juan");
    expect(normalizarLibro("Hechos")).toBe("Hechos de los Apóstoles");
    expect(normalizarLibro("Apocalipsis de San Juan")).toBe("Apocalipsis");
    expect(normalizarLibro("Jn")).toBe("Juan");
  });

  it("devuelve null para libros desconocidos o vacíos", () => {
    expect(normalizarLibro("Evangelio de Tomás")).toBeNull();
    expect(normalizarLibro("")).toBeNull();
  });
});

describe("parseTramos", () => {
  it("parsea rangos, versículos sueltos y combinaciones", () => {
    expect(parseTramos("17-20")).toEqual([[17, 20]]);
    expect(parseTramos("20-21, 23-26")).toEqual([[20, 21], [23, 26]]);
    expect(parseTramos("20, 21, 22")).toEqual([[20, 22]]);
    expect(parseTramos("20–21, 23–26")).toEqual([[20, 21], [23, 26]]);
    expect(parseTramos("16a")).toEqual([[16, 16]]);
  });

  it("rechaza tramos inválidos", () => {
    expect(parseTramos("")).toEqual([]);
    expect(parseTramos("20-")).toEqual([]);
    expect(parseTramos("21-20")).toEqual([]);
    expect(parseTramos("abc")).toEqual([]);
  });
});

describe("parseReferencia", () => {
  it("parsea referencias completas", () => {
    expect(parseReferencia("Lucas 20:20-21, 23-26")).toEqual({
      libro: "Lucas",
      capitulo: 20,
      tramos: [[20, 21], [23, 26]],
    });
    expect(parseReferencia("1 Corintios 15:17-20")).toEqual({
      libro: "1 Corintios",
      capitulo: 15,
      tramos: [[17, 20]],
    });
    expect(parseReferencia("Salmos 150:6")).toEqual({
      libro: "Salmos",
      capitulo: 150,
      tramos: [[6, 6]],
    });
    expect(parseReferencia("Jn 3,16")).toEqual({
      libro: "Juan",
      capitulo: 3,
      tramos: [[16, 16]],
    });
    expect(parseReferencia("Cantar de los Cantares 1:1")).toEqual({
      libro: "Cantar de los Cantares",
      capitulo: 1,
      tramos: [[1, 1]],
    });
  });

  it("devuelve null si no se puede interpretar", () => {
    expect(parseReferencia("Evangelio de Tomás 1:1")).toBeNull();
    expect(parseReferencia("Juan 3")).toBeNull();
    expect(parseReferencia("Juan")).toBeNull();
    expect(parseReferencia("")).toBeNull();
  });
});
