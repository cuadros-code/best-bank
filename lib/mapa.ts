import type { Puesto } from "./productos";

export const LADO = 1000, CENTRO = LADO / 2;
const HUECO = 105, BORDE = 470, RADIO_MAX = 20;
const ANGULO = Math.PI * (3 - Math.sqrt(5)); // ángulo áureo: reparte los puntos como un girasol
const n1 = (n: number) => Math.round(n * 10) / 10;

/** Primera cifra redonda (1, 2, 3 o 5 seguida de ceros) que no es menor que n. */
export function redonda(n: number) {
  const base = 10 ** Math.floor(Math.log10(Math.max(n, 1)));
  return ([1, 2, 3, 5, 10].find((m) => m * base >= n * (1 - 1e-9)) ?? 10) * base;
}

export type Anillo = { tope: number; /** Cuántas opciones quedan dentro. */ dentro: number };

/** Hasta tres umbrales redondos de diferencia con el primero; la lista viene ordenada. */
export function anillos(lista: Pick<Puesto, "diferencia">[]): Anillo[] {
  const r: Anillo[] = [];
  for (const parte of [0.1, 0.25, 0.75]) {
    const tope = redonda(Math.max(lista[Math.floor(lista.length * parte)]?.diferencia ?? 0, 1000));
    const dentro = lista.filter((x) => x.diferencia <= tope).length;
    if (dentro < lista.length && dentro > (r.at(-1)?.dentro ?? 0)) r.push({ tope, dentro });
  }
  return r;
}

/** Posición por puesto, del centro al borde, con un foso donde el costo cruza cada anillo. */
export function trazar(total: number, cortes: Anillo[]) {
  // El foso deja pasar la línea del anillo sin tocar los puntos.
  const FOSO = total > 100 ? 32 : 2 * RADIO_MAX + 6;
  const borde = BORDE - FOSO * cortes.length;
  const radioDe = (i: number) => Math.sqrt(HUECO ** 2 + (i / Math.max(total, 1)) * (borde ** 2 - HUECO ** 2));
  const separacion = Math.sqrt((Math.PI * (borde ** 2 - HUECO ** 2)) / Math.max(total, 1));
  const puntos = Array.from({ length: total }, (_, i) => {
    const r = radioDe(i + 0.5) + FOSO * cortes.filter((c) => i >= c.dentro).length, a = i * ANGULO - Math.PI / 3;
    return { x: n1(CENTRO + r * Math.cos(a)), y: n1(CENTRO + r * Math.sin(a)), radio: n1(Math.min(separacion * (0.42 - 0.24 * (i / total)), RADIO_MAX)) };
  });
  return { puntos, radios: cortes.map((c, k) => n1(radioDe(c.dentro) + FOSO * (k + 0.5))) };
}
