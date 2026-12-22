const cop = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const pct = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dia = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const numero = (n: number) => cop.format(Math.round(n));
export const pesos = (n: number) => `$${numero(n)}`;
export const porcentaje = (n: number) => `${pct.format(n)} %`;
export const fecha = (iso: string) => dia.format(new Date(iso));
export const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
/** Texto apto para un id: "Visa Clásica" pasa a "visa-clasica". */
export const clave = (s: string) => sinTildes(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Cierto si cada palabra buscada inicia alguna palabra del texto, en cualquier orden y sin importar tildes: "nu" no es "Platinum". */
export const coincide = (texto: string, busqueda: string) => {
  const t = ` ${clave(texto).replaceAll("-", " ")}`;
  return clave(busqueda).split("-").every((p) => t.includes(` ${p}`));
};
