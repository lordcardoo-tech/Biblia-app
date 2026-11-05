import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import {
  TRADUCCION_DEFAULT,
  traduccionPorCodigo,
  traduccionPorVersion,
  traduccionesDisponibles,
  type CodigoTraduccion,
  type Traduccion,
} from "@/data/traducciones";

/** Misma clave que usa la pantalla de lectura de la Biblia. */
export const BIBLIA_VERSION_KEY = "biblia_version";

export interface UseTraduccion {
  traduccion: Traduccion;
  setTraduccion: (codigo: CodigoTraduccion) => void;
  traducciones: Traduccion[];
}

/**
 * Traducción activa compartida con la pantalla de Biblia a través de
 * `biblia_version`. El texto de los favoritos NO se guarda: se resuelve
 * contra la tabla de la traducción elegida en cada lectura.
 */
export function useTraduccion(): UseTraduccion {
  const [codigo, setCodigo] = useState<CodigoTraduccion>(TRADUCCION_DEFAULT);

  useEffect(() => {
    let activo = true;
    AsyncStorage.getItem(BIBLIA_VERSION_KEY)
      .then((version) => {
        if (!activo) return;
        const t = traduccionPorVersion(version);
        if (t) setCodigo(t.codigo);
      })
      .catch(() => {
        /* sin preferencia guardada: queda BPD */
      });
    return () => {
      activo = false;
    };
  }, []);

  const setTraduccion = useCallback((nuevo: CodigoTraduccion) => {
    const t = traduccionPorCodigo(nuevo);
    if (!t) return;
    setCodigo(t.codigo);
    AsyncStorage.setItem(BIBLIA_VERSION_KEY, t.version).catch(() => {});
  }, []);

  return {
    traduccion: traduccionPorCodigo(codigo) ?? traduccionPorVersion("pueblo")!,
    setTraduccion,
    traducciones: traduccionesDisponibles(),
  };
}
