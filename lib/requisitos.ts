import type { Acceso, Catalogo, Regla, Requisitos, Situacion } from "./tipos";

/** Por debajo de esto se entiende que aún se está escribiendo la cifra. */
export const dijoIngreso = (ingreso: number) => ingreso >= 100_000;

/** La regla propia de la tarjeta manda sobre la general del banco. */
export function reglaDe(requisitos: Requisitos, banco: string, tarjeta: string): Regla | undefined {
  const suyas = requisitos.reglas.filter((r) => r.banco === banco);
  return suyas.find((r) => r.tarjetas !== "todas" && r.tarjetas.includes(tarjeta)) ?? suyas.find((r) => r.tarjetas === "todas");
}

/** Ingreso mínimo en pesos, o null si el banco no lo publica. */
export function minimo(r: Regla | undefined, smmlv: number, situacion: Situacion): number | null {
  if (!r) return null;
  if (r.pesos !== undefined) return situacion === "independiente" ? r.independiente ?? r.pesos : r.pesos;
  if (r.salarios !== undefined) return Math.round((situacion === "independiente" ? r.independiente ?? r.salarios : r.salarios) * smmlv);
  return null;
}

export function acceso(r: Regla | undefined, smmlv: number, ingreso: number, situacion: Situacion): Acceso {
  const min = minimo(r, smmlv, situacion);
  if (r?.situacion && r.situacion !== situacion) return "no";
  if (min === null) return "sin-dato";
  return ingreso >= min && ingreso <= (r!.hasta ?? Infinity) ? "si" : "no";
}

/** Reglas que nombran un banco o una tarjeta que no existe en el catálogo. */
export const reglasHuerfanas = (requisitos: Requisitos, catalogo: Catalogo) => requisitos.reglas.flatMap((r) => {
  const banco = catalogo.bancos.find((b) => b.id === r.banco);
  if (!banco) return [r.banco];
  return r.tarjetas === "todas" ? [] : r.tarjetas.filter((n) => !banco.tarjetas.some((t) => t.nombre === n)).map((n) => `${r.banco}: ${n}`);
});
