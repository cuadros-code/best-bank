const aNumero = (s) => Number(s.replace(/\D/g, ""));

/** Montos en pesos de un texto. En páginas web exige el signo $, porque su código trae otros números. */
export const montos = (texto, conSigno) =>
  [...texto.matchAll(conSigno ? /\$\s*(\d{1,3}(?:[.,]\d{3})+)(?!\d)/g : /(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+)(?![\d.,]*\d)/g)]
    .map((m) => aNumero(m[1])).sort((a, b) => a - b);

export const textoDeHtml = (html) => html
  .replace(/\\u003c/gi, "<").replace(/\\u003e/gi, ">").replace(/\\?u0026nbsp;|&nbsp;|&#160;|\u00a0/gi, " ").replace(/&#36;/g, "$")
  .replace(/<[^>]*>/g, " ");

/** Montos que el tarifario debe traer para dar por vigente la tarjeta. Con cuota cero no hay monto que buscar. */
export const esperados = (t) =>
  [...new Set([t.trimestral ?? t.cuota, t.desde ?? 0, ...montos(t.condicion ?? "", true)])].filter((n) => n > 0);

function resta(a, b) {
  const quedan = new Map();
  for (const n of b) quedan.set(n, (quedan.get(n) ?? 0) + 1);
  return a.filter((n) => { const k = quedan.get(n) ?? 0; if (k) quedan.set(n, k - 1); return !k; });
}

/** Contrasta un tarifario con las tarjetas del catálogo y con los montos que tenía en la última revisión. */
export function comparar({ tarjetas, actual, previo }) {
  const hay = new Set(actual);
  const cambiadas = tarjetas.filter((t) => esperados(t).some((n) => !hay.has(n)));
  const nuevos = previo ? [...new Set(resta(actual, previo))] : [];
  const quitados = previo ? [...new Set(resta(previo, actual))] : [];
  const estado = cambiadas.length ? "cambio" : !previo ? "sin-referencia" : nuevos.length || quitados.length ? "revisar" : "igual";
  return { estado, cambiadas, nuevos, quitados };
}

/** Enlaces a PDF de tarifas que aparecen en la página índice de un banco. */
export const enlacesTarifarios = (html, base) => [...new Set(
  [...html.replace(/\\u002F/gi, "/").replace(/\\\//g, "/").matchAll(/["'(]([^"'()\s<>]+\.pdf)/gi)]
    .map((m) => m[1]).filter((u) => /tarif|topes/i.test(u) && /^(https?:)?\//.test(u)).map((u) => new URL(u, base).href),
)].sort();
