import {
  AUTOAVANCE_APAGADO,
  AUTOAVANCE_LENTO,
  AUTOAVANCE_NORMAL,
  AUTOAVANCE_RAPIDO,
  autoavanceDesdeValor,
  duracionPasoSegundos,
} from "@/data/rosario-autoavance";
import {
  MISTERIO_AUTOMATICO,
  MISTERIO_DOLOROSOS,
  MISTERIO_GLORIOSOS,
  MISTERIO_GOZOSOS,
  MISTERIO_LUMINOSOS,
  ORACIONES_ROSARIO_POR_DEFECTO,
  PASO_COMPLETADO_ID,
  generarPasosRosario,
  misterioDesdeValor,
  misteriosDelDia,
} from "@/data/rosario-steps";
import { misteriosDe, textosDe, type SerieMisterios, type Step } from "@/data/rosario-textos";

const f = (y: number, m: number, d: number) => ({ y, m, d });

describe("misteriosDelDia", () => {
  it("asigna los misterios por día de la semana", () => {
    // Semana del 9 al 15 de agosto de 2026: sin excepciones litúrgicas.
    expect(misteriosDelDia(f(2026, 8, 9))).toBe("gloriosos"); // domingo
    expect(misteriosDelDia(f(2026, 8, 10))).toBe("gozosos"); // lunes
    expect(misteriosDelDia(f(2026, 8, 11))).toBe("dolorosos"); // martes
    expect(misteriosDelDia(f(2026, 8, 12))).toBe("gloriosos"); // miércoles
    expect(misteriosDelDia(f(2026, 8, 13))).toBe("luminosos"); // jueves
    expect(misteriosDelDia(f(2026, 8, 14))).toBe("dolorosos"); // viernes
    expect(misteriosDelDia(f(2026, 8, 15))).toBe("gozosos"); // sábado
  });

  it("reza Gozosos el 25 de diciembre", () => {
    expect(misteriosDelDia(f(2026, 12, 25))).toBe("gozosos");
    expect(misteriosDelDia(f(2027, 12, 25))).toBe("gozosos");
  });

  it("reza Gozosos los domingos de Adviento (Rosarium)", () => {
    // Domingo ordinario sería Gloriosos; el I Domingo de Adviento 2026 es Gozosos.
    expect(misteriosDelDia(f(2026, 11, 29))).toBe("gozosos");
    expect(misteriosDelDia(f(2026, 12, 6))).toBe("gozosos");
  });

  it("reza Dolorosos los domingos de Cuaresma (Rosarium)", () => {
    // III Domingo de Cuaresma 2027 (domingo ordinario sería Gloriosos).
    expect(misteriosDelDia(f(2027, 2, 21))).toBe("dolorosos");
    expect(misteriosDelDia(f(2027, 3, 14))).toBe("dolorosos"); // V Domingo
  });

  it("la selección manual pisa la regla por fecha", () => {
    expect(misteriosDelDia(f(2026, 11, 29), MISTERIO_LUMINOSOS)).toBe("luminosos");
    expect(misteriosDelDia(f(2026, 8, 10), MISTERIO_DOLOROSOS)).toBe("dolorosos");
  });

  it("misterioDesdeValor cae en automático ante valores desconocidos", () => {
    expect(misterioDesdeValor(null)).toBe(MISTERIO_AUTOMATICO);
    expect(misterioDesdeValor(undefined)).toBe(MISTERIO_AUTOMATICO);
    expect(misterioDesdeValor(99)).toBe(MISTERIO_AUTOMATICO);
    expect(misterioDesdeValor(1)).toBe(MISTERIO_GOZOSOS);
    expect(misterioDesdeValor(4)).toBe(MISTERIO_GLORIOSOS);
  });
});

describe("generarPasosRosario", () => {
  it("genera 90 pasos con todas las oraciones opcionales activas", () => {
    const pasos = generarPasosRosario("2026-11-29");
    expect(pasos).toHaveLength(90);
    expect(pasos[0].id).toBe("senal");
    expect(pasos[pasos.length - 1].id).toBe(PASO_COMPLETADO_ID);
  });

  it("quita un paso por decena sin Fátima y uno por cada cierre apagado", () => {
    const sinFatima = generarPasosRosario("2026-11-29", MISTERIO_AUTOMATICO, {
      ...ORACIONES_ROSARIO_POR_DEFECTO,
      fatima: false,
    });
    expect(sinFatima).toHaveLength(85);
    expect(sinFatima.some((p) => p.id === "ohjesus-0")).toBe(false);

    const sinFinal = generarPasosRosario("2026-11-29", MISTERIO_AUTOMATICO, {
      ...ORACIONES_ROSARIO_POR_DEFECTO,
      oracionFinal: false,
    });
    expect(sinFinal).toHaveLength(89);
    expect(sinFinal.some((p) => p.id === "oracion-final")).toBe(false);

    const sinSalve = generarPasosRosario("2026-11-29", MISTERIO_AUTOMATICO, {
      ...ORACIONES_ROSARIO_POR_DEFECTO,
      salve: false,
    });
    expect(sinSalve).toHaveLength(89);
    expect(sinSalve.some((p) => p.id === "salve")).toBe(false);
  });

  it("usa la serie que toca por fecha en los títulos de misterio", () => {
    const pasos = generarPasosRosario("2026-11-29"); // I Domingo de Adviento → Gozosos
    const misterio = pasos.find((p) => p.id === "misterio-0");
    expect(misterio?.text).toBe(misteriosDe(textosDe("es"), "gozosos")[0]);
  });

  it("numera las decenas y las avemarías con mysteryIndex y hailMaryIndex", () => {
    const pasos = generarPasosRosario("2026-11-29");
    const avemaria = pasos.find((p) => p.id === "avemaria-2-7");
    expect(avemaria?.mysteryIndex).toBe(2);
    expect(avemaria?.hailMaryIndex).toBe(7);
    expect(pasos.some((p) => p.id === "avemaria-4-10")).toBe(true);
  });

  it("genera la misma secuencia de ids en español y en latín", () => {
    const manual = MISTERIO_LUMINOSOS;
    const es = generarPasosRosario("2026-11-29", manual, ORACIONES_ROSARIO_POR_DEFECTO, "es").map((p) => p.id);
    const la = generarPasosRosario("2026-11-29", manual, ORACIONES_ROSARIO_POR_DEFECTO, "la").map((p) => p.id);
    expect(la).toEqual(es);
    // El idioma cambia los textos, no la estructura:
    expect(generarPasosRosario("2026-11-29", manual, ORACIONES_ROSARIO_POR_DEFECTO, "la")[0].title).toBe(
      textosDe("la").tituloSenal,
    );
  });

  it("devuelve vacío ante una fecha que no se puede leer", () => {
    expect(generarPasosRosario("no-es-fecha")).toEqual([]);
    expect(generarPasosRosario("2026-1-1")).toEqual([]);
  });
});

describe("autoavance", () => {
  it("autoavanceDesdeValor cae en apagado ante valores desconocidos", () => {
    expect(autoavanceDesdeValor(null)).toBe(AUTOAVANCE_APAGADO);
    expect(autoavanceDesdeValor(9)).toBe(AUTOAVANCE_APAGADO);
    expect(autoavanceDesdeValor(1)).toBe(AUTOAVANCE_LENTO);
    expect(autoavanceDesdeValor(2)).toBe(AUTOAVANCE_NORMAL);
    expect(autoavanceDesdeValor(3)).toBe(AUTOAVANCE_RAPIDO);
  });

  it("duracionPasoSegundos es 0 apagado y crece con el texto", () => {
    const corto: Step = { id: "x", title: "x", text: "hola mundo" };
    expect(duracionPasoSegundos(corto, AUTOAVANCE_APAGADO)).toBe(0);
    expect(duracionPasoSegundos(corto, AUTOAVANCE_NORMAL)).toBe(5); // clamp mínimo

    const paso: Step = { id: "x", title: "x", text: "uno dos tres cuatro cinco seis siete ocho nueve diez" };
    expect(duracionPasoSegundos(paso, AUTOAVANCE_NORMAL)).toBe(9);
    expect(duracionPasoSegundos(paso, AUTOAVANCE_LENTO)).toBe(13);
    expect(duracionPasoSegundos(paso, AUTOAVANCE_RAPIDO)).toBe(6);
  });

  it("clampa la duración en 5..240", () => {
    const minimo: Step = { id: "x", title: "x", text: "gloria" };
    expect(duracionPasoSegundos(minimo, AUTOAVANCE_NORMAL)).toBe(5);
    const letras = Array.from({ length: 500 }, (_, i) => `p${i}`).join(" ");
    const maximo: Step = { id: "x", title: "x", text: letras };
    expect(duracionPasoSegundos(maximo, AUTOAVANCE_NORMAL)).toBe(240);
  });
});
