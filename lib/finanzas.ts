/** Todas las tasas entran como porcentaje efectivo anual (E.A.). */
export const mensual = (ea: number) => (1 + ea / 100) ** (1 / 12) - 1;

/** Rendimiento de un CDT que paga al vencimiento, antes de impuestos. */
export const rendimientoCdt = (monto: number, ea: number, dias: number) => monto * ((1 + ea / 100) ** (dias / 365) - 1);

/** Cuota fija mensual de un crédito, sin seguros. */
export function cuotaFija(monto: number, ea: number, meses: number) {
  const i = mensual(ea);
  return i === 0 ? monto / meses : (monto * i) / (1 - (1 + i) ** -meses);
}

/** Intereses de una compra con tarjeta: abono igual a capital cada mes. A una cuota, solo algunas tarjetas cobran. */
export const interesCompra = (monto: number, ea: number, cuotas: number, cobraAUna = false) =>
  cuotas <= 1 && !cobraAUna ? 0 : (monto * mensual(ea) * (cuotas + 1)) / 2;

/** Retención en la fuente sobre los rendimientos de un CDT. */
export const RETENCION_CDT = 0.04;
/** Lo que cubre el seguro de depósitos por persona y entidad. */
export const SEGURO_DEPOSITOS = 50_000_000;
