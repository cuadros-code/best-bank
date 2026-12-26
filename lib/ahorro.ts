import { cuotaFija, interesCompra, rendimientoCdt } from "./finanzas.ts";
import { pesos } from "./formato.ts";
import type { Consulta, ProductoId } from "./tipos";

/** Lo que la persona ya tiene, tal como lo escribe. */
export type Mio = { tasa: string; periodo: "anio" | "mes"; manejo: number };
export const MIO_VACIO: Mio = { tasa: "", periodo: "anio", manejo: 0 };

/** La tasa escrita, como efectiva anual. null si está vacía; NaN si no es una tasa posible. */
export function tasaAnual({ tasa, periodo }: Mio): number | null {
  const limpia = tasa.replace(/[%\s]/g, "").replace(",", ".");
  if (!limpia) return null;
  const n = /^\d+(\.\d*)?$|^\.\d+$/.test(limpia) ? Number(limpia) : NaN;
  const ea = periodo === "mes" ? ((1 + n / 100) ** 12 - 1) * 100 : n;
  return ea > 0 && ea <= 100 ? ea : NaN;
}

/** La cifra principal del producto, calculada con la tasa de la persona. */
export function cifraMia(id: ProductoId, { monto, plazo }: Consulta, ea: number, manejo = 0) {
  if (id === "cdt") return rendimientoCdt(monto, ea, plazo);
  if (id === "libre-inversion") return cuotaFija(monto, ea, plazo);
  return interesCompra(monto, ea, plazo) + manejo * plazo;
}

/** Qué gana o pierde la persona si se cambia a esta opción. */
export function cambioMio(id: ProductoId, mia: number, valor: number, plazo: number) {
  const d = id === "cdt" ? valor - mia : mia - valor, n = pesos(Math.abs(d));
  if (Math.abs(d) < 1) return { mejora: false, texto: "Igual que lo que ya tienes" };
  if (id === "cdt") return { mejora: d > 0, texto: d > 0 ? `Ganarías ${n} más` : `Ganarías ${n} menos` };
  if (id === "tarjetas") return { mejora: d > 0, texto: d > 0 ? `Ahorrarías ${n}` : `Pagarías ${n} más` };
  return { mejora: d > 0, texto: `${d > 0 ? `Ahorrarías ${n} al mes` : `Pagarías ${n} más al mes`}, ${pesos(Math.abs(d) * plazo)} en total` };
}
