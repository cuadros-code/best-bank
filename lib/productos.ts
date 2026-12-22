import { cuotaFija, interesCompra, mensual, rendimientoCdt } from "./finanzas";
import { clave, fecha, numero, pesos, porcentaje } from "./formato";
import { acceso, dijoIngreso, minimo, reglaDe } from "./requisitos";
import type { Consulta, Datos, Entidad, EntidadCdt, EntidadLibre, EntidadTarjeta, Franquicia, ProductoId, Resultado } from "./tipos";

/**
 * Para agregar un criterio de orden: súmalo a `criterios` y calcula su cifra
 * con el mismo id dentro de `valores` en la función `calcular` del producto.
 */
export type Criterio = {
  id: string;
  nombre: string;
  gana: "mayor" | "menor";
  formato: (n: number) => string;
  /** Cómo se lee la distancia frente al primero, p. ej. "$20.000 menos". */
  distancia: (n: number) => string;
};

export type Producto = {
  id: ProductoId;
  nombre: string;
  corto: string;
  /** Antecede a la cifra principal: "Te cuesta $128.673". */
  verbo: string;
  titulo: string;
  frase: { antes: string; medio: string };
  inicial: Consulta;
  plazos: [number, string][];
  criterios: Criterio[];
  aclaracion: string;
  /** Cómo se llama en plural lo que se compara. */
  unidad: string;
  aparte?: { titulo: string; texto: string };
  calcular: (datos: Datos, c: Consulta) => Resultado[];
};

const SIN_INGRESO = { ingreso: 0, situacion: "empleado" } as const;
const MIN_CREDITOS = 30;
const base = ({ id, nombre, tipo }: Entidad) => ({ id, nombre, tipo });
const puntos = (n: number) => `${porcentaje(n).replace(" %", "")} puntos`;
const masPesos = (n: number) => `${pesos(n)} más`;

export const FRANQUICIAS: Record<Franquicia, string> = {
  visa: "Visa", mastercard: "Mastercard", amex: "American Express", diners: "Diners", propia: "Sin franquicia",
};

const NOMBRE_PLAZO_CDT: Record<string, string> = {
  30: "30 días", 45: "45 días", 60: "60 días", 90: "90 días", 120: "120 días", 180: "180 días", 360: "360 días", 540: "Más de 360 días",
};
const rango = (a: number, b: number) => (a === b ? pesos(a) : `${pesos(a)} a ${pesos(b)}`);

function calcularCdt(datos: Datos, { monto, plazo }: Consulta): Resultado[] {
  return (datos.entidades as EntidadCdt[]).flatMap((e) => {
    const tasa = e.tasas[plazo];
    if (tasa === undefined) return [];
    const ganancia = rendimientoCdt(monto, tasa, plazo);
    return [{
      ...base(e),
      valores: { ganancia, mejorTasa: Math.max(...Object.values(e.tasas)) },
      resumen: `${porcentaje(tasa)} E.A.`,
      detalles: [
        ["Recibes al final", pesos(monto + ganancia)],
        ...Object.entries(e.tasas).map(([p, t]): [string, string] => [NOMBRE_PLAZO_CDT[p], porcentaje(t)]),
      ],
    }];
  });
}

const tramoLibre = (meses: number) => (meses <= 12 ? 12 : meses <= 36 ? 36 : meses <= 60 ? 60 : meses <= 84 ? 84 : 120);

function calcularLibre(datos: Datos, { monto, plazo }: Consulta): Resultado[] {
  return (datos.entidades as EntidadLibre[]).flatMap((e) => {
    const p = e.plazos[tramoLibre(plazo)];
    if (!p) return [];
    const cuota = cuotaFija(monto, p.tasa, plazo);
    const intereses = cuota * plazo - monto;
    return [{
      ...base(e),
      valores: { cuota, intereses, creditos: p.creditos },
      resumen: `${porcentaje(p.tasa)} E.A.`,
      detalles: [
        ["Cuota mensual", pesos(cuota)],
        ["Intereses en total", pesos(intereses)],
        ["Pagas en total", pesos(monto + intereses)],
        ["Tasa mensual", porcentaje(mensual(p.tasa) * 100)],
        ["Créditos en el último mes", numero(p.creditos)],
      ],
      aparte: p.creditos < MIN_CREDITOS,
    }];
  });
}

function calcularTarjetas(datos: Datos, { monto, plazo, franquicia, ingreso, situacion }: Consulta): Resultado[] {
  const catalogo = datos.catalogo!, requisitos = datos.requisitos!, smmlv = requisitos.smmlv.valor;
  const bancos = new Map(catalogo.bancos.map((b) => [b.id, b]));
  return (datos.entidades as EntidadTarjeta[]).flatMap((e) => {
    const banco = bancos.get(e.id);
    const tarjetas = (banco?.tarjetas ?? []).filter((t) => franquicia === "todas" || t.franquicia === franquicia).map((t): Resultado => {
      const tasa = t.tasa ?? e.tasa;
      const interes = interesCompra(monto, tasa, plazo);
      const cuotas = t.cuota * Math.max(plazo - (t.gratis ?? 0), 0);
      const regla = reglaDe(requisitos, e.id, t.nombre);
      const min = minimo(regla, smmlv, "empleado"), minIndependiente = minimo(regla, smmlv, "independiente");
      const vigente = t.vigente ?? banco!.vigente;
      return {
        id: clave(`${e.id} ${t.nombre}`), nombre: t.nombre, entidad: e.nombre, tipo: e.tipo,
        valores: { costo: interes + cuotas, cuota: t.cuota, tasa },
        resumen: `${t.cuota === 0 ? "Sin cuota de manejo" : `Cuota de manejo de ${rango(t.desde ?? t.cuota, t.cuota)}`}${t.gratis ? `, gratis ${t.gratis} meses` : ""}${regla?.solo ? `. Solo para ${regla.solo}` : ""}`,
        detalles: [
          ["Ingreso mínimo", min === null ? "El banco no lo publica" : `${rango(min, regla!.hasta ?? min)}${regla!.general ? ", mínimo general del banco" : ""}`],
          ...(minIndependiente !== min ? [["Ingreso mínimo si eres independiente", pesos(minIndependiente!)] as [string, string]] : []),
          ...(regla?.otros ? [["Otros requisitos", regla.otros] as [string, string]] : []),
          ["Franquicia", t.franquicia ? FRANQUICIAS[t.franquicia] : "El banco no la publica"],
          ["Tasa máxima", `${porcentaje(tasa)} E.A.`],
          ["Intereses de la compra", pesos(interes)],
          ["Cuotas de manejo en ese plazo", pesos(cuotas)],
          ...(t.proxima ? [[`Cuota desde el ${fecha(t.proxima.desde)}`, pesos(t.proxima.cuota)] as [string, string]] : []),
          ["Tarifa", vigente ? `Vigente desde el ${fecha(vigente)}` : `Consultada el ${fecha(catalogo.revisado)}`],
        ],
        fuente: t.fuente ?? banco!.fuente,
        fuenteRequisitos: regla?.fuente,
        acceso: dijoIngreso(ingreso) ? acceso(regla, smmlv, ingreso, situacion) : undefined,
        nota: [
          t.condicion,
          datos.usura && tasa > datos.usura ? `La tasa reportada supera el tope legal de ese trimestre (${porcentaje(datos.usura)}). Confírmala con la entidad.` : "",
        ].filter(Boolean).join(" ") || undefined,
      };
    });
    if (banco && !banco.faltan) return tarjetas;
    const pares = Object.entries(e.cuotas) as [Franquicia, { min: number; max: number }][];
    return [...tarjetas, {
      ...base(e), aparte: true, valores: {}, detalles: [],
      resumen: banco?.faltan ?? `cuota de manejo de ${pares.map(([f, c]) => `${rango(c.min, c.max)} en ${FRANQUICIAS[f]}`).join(", ")}`,
    }];
  });
}

export const PRODUCTOS: Record<ProductoId, Producto> = {
  cdt: {
    id: "cdt",
    nombre: "CDT",
    corto: "CDT",
    verbo: "Ganas",
    titulo: "¿Qué CDT paga más?",
    frase: { antes: "Quiero invertir", medio: "en un CDT a" },
    inicial: { monto: 5_000_000, plazo: 180, franquicia: "todas", ...SIN_INGRESO },
    plazos: [[30, "30 días"], [45, "45 días"], [60, "60 días"], [90, "90 días"], [120, "120 días"], [180, "180 días"], [360, "360 días"], [540, "18 meses"]],
    criterios: [
      { id: "ganancia", nombre: "Mayor ganancia", gana: "mayor", formato: pesos, distancia: (n) => `${pesos(n)} menos` },
      { id: "mejorTasa", nombre: "Mejor tasa en cualquier plazo", gana: "mayor", formato: porcentaje, distancia: (n) => `${puntos(n)} menos` },
    ],
    aclaracion: "Tasa promedio que cada entidad pagó en la última semana, antes de impuestos. La que te ofrezcan puede cambiar según el monto y el canal.",
    unidad: "entidades",
    calcular: calcularCdt,
  },
  tarjetas: {
    id: "tarjetas",
    nombre: "Tarjetas de crédito",
    corto: "Tarjetas",
    verbo: "Te cuesta",
    titulo: "¿Qué tarjeta de crédito cuesta menos?",
    frase: { antes: "Quiero comprar", medio: "con tarjeta de crédito a" },
    inicial: { monto: 1_000_000, plazo: 12, franquicia: "todas", ...SIN_INGRESO },
    plazos: [[1, "1 cuota"], [3, "3 cuotas"], [6, "6 cuotas"], [12, "12 cuotas"], [24, "24 cuotas"], [36, "36 cuotas"]],
    criterios: [
      { id: "costo", nombre: "Menor costo total", gana: "menor", formato: pesos, distancia: masPesos },
      { id: "cuota", nombre: "Cuota de manejo más baja", gana: "menor", formato: pesos, distancia: masPesos },
      { id: "tasa", nombre: "Tasa de interés más baja", gana: "menor", formato: porcentaje, distancia: (n) => `${puntos(n)} más` },
    ],
    aclaracion: "Intereses más cuota de manejo durante esos meses, descontando los meses gratis que publica cada banco. Los bancos no publican una tasa por tarjeta, así que usamos la máxima que cada uno reporta.",
    unidad: "tarjetas",
    aparte: { titulo: "Tarjetas que aún no podemos separar", texto: "Estas entidades tienen tarjetas cuya cuota individual no encontramos publicada. No compiten en el ranking." },
    calcular: calcularTarjetas,
  },
  "libre-inversion": {
    id: "libre-inversion",
    nombre: "Libre inversión",
    corto: "Préstamos",
    verbo: "Pagas al mes",
    titulo: "¿Qué préstamo de libre inversión cobra menos?",
    frase: { antes: "Necesito", medio: "prestados para pagar en" },
    inicial: { monto: 10_000_000, plazo: 36, franquicia: "todas", ...SIN_INGRESO },
    plazos: [[12, "12 meses"], [24, "24 meses"], [36, "36 meses"], [48, "48 meses"], [60, "60 meses"], [72, "72 meses"], [84, "84 meses"], [120, "120 meses"]],
    criterios: [
      { id: "cuota", nombre: "Cuota mensual más baja", gana: "menor", formato: pesos, distancia: masPesos },
      { id: "intereses", nombre: "Menos intereses en total", gana: "menor", formato: pesos, distancia: masPesos },
      { id: "creditos", nombre: "Más créditos entregados", gana: "mayor", formato: numero, distancia: (n) => `${numero(n)} menos` },
    ],
    aclaracion: "Tasa promedio de los créditos entregados a personas en las últimas cuatro semanas, sin seguros. La tuya depende de tu perfil.",
    unidad: "entidades",
    aparte: { titulo: "Fuera del ranking por pocos datos", texto: "Entregaron menos de 30 créditos a este plazo en el último mes, así que su promedio no es representativo." },
    calcular: calcularLibre,
  },
};

export const ORDEN: ProductoId[] = ["cdt", "tarjetas", "libre-inversion"];

export type Puesto = Resultado & { puesto: number; valor: number; diferencia: number };

export function clasificar(resultados: Resultado[], criterio: Criterio) {
  const signo = criterio.gana === "mayor" ? -1 : 1;
  const compiten = resultados.filter((r) => !r.aparte)
    .toSorted((a, b) => signo * (a.valores[criterio.id] - b.valores[criterio.id]) || (a.entidad ?? "").localeCompare(b.entidad ?? "", "es") || a.nombre.localeCompare(b.nombre, "es"));
  const mejor = compiten[0]?.valores[criterio.id] ?? 0;
  const peor = compiten.at(-1)?.valores[criterio.id] ?? 0;
  const medio = compiten.length >> 1;
  const mediana = !compiten.length ? 0 : compiten.length % 2
    ? compiten[medio].valores[criterio.id]
    : (compiten[medio - 1].valores[criterio.id] + compiten[medio].valores[criterio.id]) / 2;
  let puesto = 0;
  const lista: Puesto[] = compiten.map((r, i) => {
    const valor = r.valores[criterio.id];
    if (i === 0 || valor !== compiten[i - 1].valores[criterio.id]) puesto = i + 1;
    return { ...r, puesto, valor, diferencia: Math.abs(valor - mejor) };
  });
  return { lista, mejor, peor, mediana, aparte: resultados.filter((r) => r.aparte) };
}
