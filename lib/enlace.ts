import { FRANQUICIAS, ORDEN, PRODUCTOS } from "./productos.ts";
import type { Consulta, Franquicia, ProductoId, TipoEntidad } from "./tipos";

export const MONTO_MAX = 10_000_000_000;
export const MAX_COMPARAR = 3;

export type Vista = {
  consulta: Consulta; q: string; orden: string; tipo: TipoEntidad | "todos"; entidad: string;
  comparar: string[]; /** La comparación está abierta. */ frente: boolean; /** Opción señalada en el mapa. */ ver: string;
};

export const vistaInicial = (id: ProductoId): Vista => ({
  consulta: PRODUCTOS[id].inicial, q: "", orden: PRODUCTOS[id].criterios[0].id, tipo: "todos", entidad: "todas", comparar: [], frente: false, ver: "",
});

export const productoDe = (busqueda: string): ProductoId => {
  const p = new URLSearchParams(busqueda).get("producto") as ProductoId;
  return ORDEN.includes(p) ? p : "tarjetas";
};

/** La vista que describe una dirección; lo que no se reconoce queda en su valor inicial. */
export function leer(id: ProductoId, busqueda: string): Vista {
  const p = new URLSearchParams(busqueda), v = vistaInicial(id), producto = PRODUCTOS[id];
  const monto = Math.round(Number(p.get("monto"))), plazo = Number(p.get("plazo"));
  const franquicia = p.get("franquicia") as Franquicia, tipo = p.get("tipo") as TipoEntidad, orden = p.get("orden");
  return {
    consulta: {
      ...v.consulta,
      monto: monto > 0 && monto <= MONTO_MAX ? monto : v.consulta.monto,
      plazo: producto.plazos.some(([n]) => n === plazo) ? plazo : v.consulta.plazo,
      franquicia: id === "tarjetas" && franquicia in FRANQUICIAS ? franquicia : "todas",
    },
    q: p.get("q") ?? "",
    orden: producto.criterios.some((c) => c.id === orden) ? orden! : v.orden,
    tipo: ["banco", "financiamiento", "cooperativa"].includes(tipo) ? tipo : "todos",
    entidad: p.get("entidad") ?? "todas",
    comparar: (p.get("comparar") ?? "").split(",").filter(Boolean).slice(0, MAX_COMPARAR),
    frente: p.has("frente"),
    ver: p.get("ver") ?? "",
  };
}

/** Solo lo que cambió. El ingreso nunca va aquí: es un dato personal. */
export function escribir(id: ProductoId, v: Vista, extra: Record<string, string> = {}) {
  const i = vistaInicial(id), p = new URLSearchParams(extra);
  if (v.consulta.monto !== i.consulta.monto && v.consulta.monto) p.set("monto", String(v.consulta.monto));
  if (v.consulta.plazo !== i.consulta.plazo) p.set("plazo", String(v.consulta.plazo));
  if (v.consulta.franquicia !== "todas") p.set("franquicia", v.consulta.franquicia);
  if (v.q.trim()) p.set("q", v.q.trim());
  if (v.orden !== i.orden) p.set("orden", v.orden);
  if (v.tipo !== "todos") p.set("tipo", v.tipo);
  if (v.entidad !== "todas") p.set("entidad", v.entidad);
  if (v.comparar.length) p.set("comparar", v.comparar.join(","));
  if (v.frente) p.set("frente", "1");
  if (v.ver) p.set("ver", v.ver);
  const s = p.toString().replaceAll("%2C", ",");
  return s ? `?${s}` : "";
}
