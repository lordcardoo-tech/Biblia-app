import {
  etiquetaProgreso,
  limpiarTextoNovena,
  prepararDiaNovena,
  tituloDeLectura,
} from "@/utils/novenas";

describe("limpiarTextoNovena", () => {
  it("junta las líneas de un bloque respetando los espacios del origen", () => {
    const entrada = [
      "Ven Espíritu ",
      "Santo, ",
      "llena el corazón de tus fieles.",
      "",
      "y enciende ",
      "en ellos ",
      "el fuego de tu amor.",
    ].join("\n");
    expect(limpiarTextoNovena(entrada)).toEqual([
      "Ven Espíritu Santo, llena el corazón de tus fieles.",
      "y enciende en ellos el fuego de tu amor.",
    ]);
  });

  it("recompone la palabra cortada por una etiqueta HTML («t⏎erminar»)", () => {
    expect(limpiarTextoNovena("no quiero t\nerminar la novena.")).toEqual([
      "no quiero terminar la novena.",
    ]);
  });

  it("une un bloque que quedó cortado a mitad de frase", () => {
    const entrada = "Por los signos de\n\nalegría venimos, escúchanos.";
    // El primer bloque no termina en puntuación: se une al siguiente.
    expect(limpiarTextoNovena(entrada)).toEqual(["Por los signos de alegría venimos, escúchanos."]);
  });

  it("corta el menú de la web en el primer botón de navegación", () => {
    const conMenu = [
      "Primera parte.",
      "",
      "Segunda parte. [ Volver ] [ Indice ] devocionario.com Copyright",
    ].join("\n");
    expect(limpiarTextoNovena(conMenu)).toEqual(["Primera parte.", "Segunda parte."]);
  });

  it("quita el aviso que remite a otra página del sitio", () => {
    const conAviso = [
      "Oración inicial.",
      "",
      "Además de esta novena en este mismo sitio puede rezar el rosario.",
      "",
      "Oración final.",
    ].join("\n");
    expect(limpiarTextoNovena(conAviso)).toEqual(["Oración inicial.", "Oración final."]);
  });

  it("quita el encabezado que repite el título del día", () => {
    const texto = "DÍA PRIMERO\n\nEn el nombre del Padre.";
    expect(limpiarTextoNovena(texto, "DÍA PRIMERO")).toEqual(["En el nombre del Padre."]);
  });

  it("quita solo el título cuando comparte párrafo con el texto", () => {
    const texto = "DÍA PRIMERO En el nombre del Padre.";
    expect(limpiarTextoNovena(texto, "DÍA PRIMERO")).toEqual(["En el nombre del Padre."]);
  });

  it("no agrega ni cambia ninguna palabra del texto", () => {
    const entrada = [
      "Ven Espíritu ",
      "Santo, ",
      "llena el corazón de tus fieles.",
      "",
      "y enciende ",
      "en ellos ",
      "el fuego de tu amor.",
    ].join("\n");
    const parrafos = limpiarTextoNovena(entrada);
    expect(parrafos.join(" ")).toBe(
      "Ven Espíritu Santo, llena el corazón de tus fieles. y enciende en ellos el fuego de tu amor.",
    );
  });

  it("devuelve vacío cuando el día no tiene texto", () => {
    expect(limpiarTextoNovena("")).toEqual([]);
    expect(limpiarTextoNovena("\n\n   \n\n")).toEqual([]);
  });
});

describe("tituloDeLectura", () => {
  it("pasa «DÍA PRIMERO» a «Día primero»", () => {
    expect(tituloDeLectura("DÍA PRIMERO")).toBe("Día primero");
    expect(tituloDeLectura("DÍA NOVENO")).toBe("Día noveno");
  });

  it("deja igual un título que no está todo en mayúsculas", () => {
    expect(tituloDeLectura("Día primero")).toBe("Día primero");
    expect(tituloDeLectura("Novena a San Miguel")).toBe("Novena a San Miguel");
  });

  it("deja igual un título sin letras o vacío", () => {
    expect(tituloDeLectura("")).toBe("");
    expect(tituloDeLectura("9")).toBe("9");
  });
});

describe("prepararDiaNovena", () => {
  it("espacia el título y lo pasa a «Día primero»", () => {
    const dia = prepararDiaNovena(1, "  DÍA  PRIMERO  ", "Oración del día.");
    expect(dia.titulo).toBe("Día primero");
    expect(dia.dia).toBe(1);
    expect(dia.parrafos).toEqual(["Oración del día."]);
  });

  it("cae en «Día N» cuando el título queda vacío", () => {
    expect(prepararDiaNovena(2, "", "texto").titulo).toBe("Día 2");
    expect(prepararDiaNovena(3, "   ", "texto").titulo).toBe("Día 3");
  });

  it("pasa el título sin espaciar a la limpieza del texto", () => {
    const dia = prepararDiaNovena(4, "DÍA CUARTO", "DÍA CUARTO\n\nConsagración al Corazón de Jesús.");
    expect(dia.parrafos).toEqual(["Consagración al Corazón de Jesús."]);
  });
});

describe("etiquetaProgreso", () => {
  it("etiqueta el avance de una novena de 9 días", () => {
    expect(etiquetaProgreso(0, 9)).toBe("Sin empezar");
    expect(etiquetaProgreso(-1, 9)).toBe("Sin empezar");
    expect(etiquetaProgreso(3, 9)).toBe("3 de 9 días");
    expect(etiquetaProgreso(9, 9)).toBe("Completa");
    expect(etiquetaProgreso(10, 9)).toBe("Completa");
  });
});
