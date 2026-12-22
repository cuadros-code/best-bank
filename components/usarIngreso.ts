import { useEffect } from "react";
import type { Consulta, Situacion } from "@/lib/tipos";

const CLAVE = "ingreso";
export const SITUACIONES: [Situacion, string][] = [["empleado", "empleado"], ["independiente", "independiente"], ["pensionado", "pensionado"]];

/** El ingreso se recuerda solo en esta pestaña: es un dato personal y no debe ir en la dirección. */
export function useIngresoGuardado(consulta: Consulta, aplicar: (d: Pick<Consulta, "ingreso" | "situacion">) => void) {
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(CLAVE) ?? "null");
      if (d && Number.isFinite(d.ingreso) && d.ingreso > 0 && SITUACIONES.some(([s]) => s === d.situacion)) aplicar({ ingreso: d.ingreso, situacion: d.situacion });
    } catch { /* almacenamiento bloqueado: se pregunta de nuevo */ }
    // Solo al abrir la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (c: Consulta) => {
    if (c.ingreso === consulta.ingreso && c.situacion === consulta.situacion) return;
    try { sessionStorage.setItem(CLAVE, JSON.stringify({ ingreso: c.ingreso, situacion: c.situacion })); } catch { /* sin almacenamiento */ }
  };
}
