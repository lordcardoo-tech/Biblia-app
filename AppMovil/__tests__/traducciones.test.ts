import {
  TRADUCCIONES,
  traduccionPorCodigo,
  traduccionPorVersion,
  traduccionesDisponibles,
} from "@/data/traducciones";

describe("traducciones", () => {
  it("registra BPD y Navarra como disponibles", () => {
    expect(TRADUCCIONES.map((t) => t.codigo)).toEqual(["BPD", "NAVARRA"]);
    expect(traduccionesDisponibles()).toHaveLength(2);
  });

  it("resuelve por código y por la preferencia biblia_version", () => {
    expect(traduccionPorCodigo("BPD")?.tabla).toBe("biblia_pueblo_dios");
    expect(traduccionPorCodigo("NAVARRA")?.tabla).toBe("biblia_navarra");
    expect(traduccionPorVersion("pueblo")?.codigo).toBe("BPD");
    expect(traduccionPorVersion("navarra")?.codigo).toBe("NAVARRA");
  });

  it("no devuelve traducciones desconocidas o no disponibles", () => {
    expect(traduccionPorCodigo("NVI")).toBeUndefined();
    expect(traduccionPorCodigo("RVR1960")).toBeUndefined();
    expect(traduccionPorVersion("otra")).toBeUndefined();
  });
});
