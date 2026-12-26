import { cuotaFija, interesCompra, mensual, rendimientoCdt, RETENCION_CDT, SEGURO_DEPOSITOS } from "./finanzas.ts";
import { clave, fecha, numero, pesos, porcentaje } from "./formato.ts";
import { minimo, reglaDe } from "./requisitos.ts";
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
  /** Qué es la cifra principal. */
  cifra: string;
  /** Lo que dice la tarjeta, moneda o billete del inicio antes de elegir. */
  objeto: string;
  /** Qué tasa mostramos: el promedio o la máxima que reporta la entidad. */
  tasa: string;
  /** Con qué se presentan las primeras, todas con el mismo peso. */
  primeras: string;
  /** Con qué se presenta la primera del ranking. */
  mejor: string;
  /** Cómo se lee la distancia al primero en el mapa: "+$10.000" o "−$10.000". */
  signo: "+" | "−";
  mapa: string;
  titulo: string;
  frase: { antes: string; medio: string };
  /** Qué es, si el nombre no lo dice. */
  definicion?: string;
  inicial: Consulta;
  plazos: [number, string][];
  criterios: Criterio[];
  aclaracion: string;
  /** Lo que hay que saber antes de firmar. */
  aviso: (c: Consulta) => string;
  /** Cómo se llama en plural lo que se compara. */
  unidad: string;
  singular: string;
  aparte?: { titulo: string; texto: string };
  calcular: (datos: Datos, c: Consulta) => Resultado[];
};

const MIN_CREDITOS = 30, POCOS_CREDITOS = 100;
/** Menos días que estos con CDT abiertos en la semana no hacen un promedio confiable. */
const MIN_DIAS_CDT = 3;
const base = ({ id, nombre, tipo }: Entidad, datos: Datos) => ({ id, nombre, tipo, sitio: datos.sitios[id] });
const puntos = (n: number) => `${porcentaje(n).replace(" %", "")} puntos`;
const anualYMensual = (n: number) => `${porcentaje(n)} al año (E.A.), ${porcentaje(mensual(n) * 100)} al mes`;
const filasTasa = (nombre: string, n: number): [string, string][] => [[`${nombre} al año (E.A.)`, porcentaje(n)], [`${nombre} al mes`, porcentaje(mensual(n) * 100)]];
const masPesos = (n: number) => `${pesos(n)} más`;

export const FRANQUICIAS: Record<Franquicia, string> = {
  visa: "Visa", mastercard: "Mastercard", amex: "American Express", diners: "Diners", propia: "Propia del banco",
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
    const [mejorPlazo, mejorTasa] = Object.entries(e.tasas).filter(([p]) => e.dias[p] >= MIN_DIAS_CDT || Number(p) === plazo).reduce((a, b) => (b[1] > a[1] ? b : a));
    return [{
      ...base(e, datos),
      valores: { ganancia }, tasa,
      resumen: anualYMensual(tasa),
      breve: `${pesos(ganancia * (1 - RETENCION_CDT))} tras la retención de impuestos del 4 %`,
      motivo: `La tasa es el promedio que pagó la última semana. Con la retención de impuestos habitual, que es el 4 % de la ganancia, ganarías ${pesos(ganancia * (1 - RETENCION_CDT))}.`,
      margen: rendimientoCdt(monto, tasa + 1, plazo) - ganancia,
      aparte: e.dias[plazo] < MIN_DIAS_CDT,
      detalles: () => [
        ...filasTasa("Tasa promedio", tasa),
        ["Ganancia tras la retención del 4 %", pesos(ganancia * (1 - RETENCION_CDT))],
        ["Recibes al final, antes de impuestos", pesos(monto + ganancia)],
        ["Su mejor tasa", `${porcentaje(mejorTasa)} a ${NOMBRE_PLAZO_CDT[mejorPlazo].toLowerCase()}`],
        ...Object.entries(e.tasas).map(([p, t]): [string, string] => [NOMBRE_PLAZO_CDT[p], porcentaje(t)]),
      ],
    }];
  });
}

/** Cuántos cobros mensuales caen antes de una fecha, contando el primero a un mes de hoy. */
export function mesesAntes(hoy: string, desde: string) {
  const [a, m, d] = hoy.split("-").map(Number), [a2, m2, d2] = desde.split("-").map(Number);
  return Math.max((a2 - a) * 12 + m2 - m - (d2 > d ? 0 : 1), 0);
}

const tramoLibre = (meses: number) => (meses <= 12 ? 12 : meses <= 36 ? 36 : meses <= 60 ? 60 : meses <= 84 ? 84 : 120);

function calcularLibre(datos: Datos, { monto, plazo }: Consulta): Resultado[] {
  return (datos.entidades as EntidadLibre[]).flatMap((e) => {
    const p = e.plazos[tramoLibre(plazo)];
    if (!p) return [];
    const cuota = cuotaFija(monto, p.tasa, plazo);
    const intereses = cuota * plazo - monto;
    return [{
      ...base(e, datos),
      valores: { cuota, intereses, creditos: p.creditos }, tasa: p.tasa,
      resumen: anualYMensual(p.tasa),
      breve: `${pesos(intereses)} de intereses en total`,
      motivo: `En ${plazo} meses pagarías ${pesos(intereses)} de intereses.`,
      margen: cuotaFija(monto, p.tasa + 1, plazo) - cuota,
      nota: p.creditos < POCOS_CREDITOS ? `Pocos datos: el promedio sale de solo ${numero(p.creditos)} créditos.` : undefined,
      detalles: () => [
        ["Cuota mensual", pesos(cuota)],
        ["Intereses en total", pesos(intereses)],
        ["Pagas en total", pesos(monto + intereses)],
        ...filasTasa("Tasa promedio", p.tasa),
        ["Créditos en el último mes", numero(p.creditos)],
      ],
      aparte: p.creditos < MIN_CREDITOS,
    }];
  });
}

function calcularTarjetas(datos: Datos, { monto, plazo }: Consulta): Resultado[] {
  const catalogo = datos.catalogo!, requisitos = datos.requisitos!, smmlv = requisitos.smmlv.valor;
  const bancos = new Map(catalogo.bancos.map((b) => [b.id, b]));
  return (datos.entidades as EntidadTarjeta[]).flatMap((e) => {
    const banco = bancos.get(e.id);
    const tarjetas = (banco?.tarjetas ?? []).map((t): Resultado => {
      const tasa = t.tasa ?? e.tasa;
      const interes = interesCompra(monto, tasa, plazo, !!t.interesUnaCuota);
      // Si el banco ya anunció una cuota nueva, los meses que caen desde esa fecha se cobran con ella.
      const cambio = t.proxima && t.proxima.desde > datos.hoy ? t.proxima : undefined;
      const cuota = t.proxima && !cambio ? t.proxima.cuota : t.cuota, gratis = t.gratis ?? 0;
      const pagos = Math.max(plazo - gratis, 0), antes = cambio ? Math.min(Math.max(mesesAntes(datos.hoy, cambio.desde) - gratis, 0), pagos) : pagos;
      const cuotas = antes * cuota + (pagos - antes) * (cambio?.cuota ?? 0);
      const alMes = `${rango(cuota === t.cuota ? t.desde ?? cuota : cuota, cuota)} al mes`;
      const regla = reglaDe(requisitos, e.id, t.nombre);
      const min = minimo(regla, smmlv, "empleado"), minIndependiente = minimo(regla, smmlv, "independiente");
      const vigente = t.vigente ?? banco!.vigente;
      return {
        id: clave(`${e.id} ${t.nombre}`), nombre: t.nombre, entidad: e.nombre, tipo: e.tipo,
        valores: { costo: interes + cuotas, cuota, tasa }, tasa,
        franquicia: t.franquicia ?? undefined,
        resumen: `${cuota === 0 ? "Sin cuota de manejo" : `Cuota de manejo: ${alMes}`}${gratis ? `, gratis ${gratis} meses` : ""}${cambio ? `. Sube a ${pesos(cambio.cuota)} el ${fecha(cambio.desde)}` : ""}${regla?.solo ? `. Solo para ${regla.solo}` : ""}`,
        motivo: [
          interes
            ? cuota ? `${pesos(interes)} de intereses${cuotas ? ` y ${pesos(cuotas)} de cuota de manejo` : ""}.` : "Son solo intereses: no cobra cuota de manejo."
            : `${cuotas ? `${pesos(cuotas)} de cuota de manejo. ` : cuota ? "" : "Sin cuota de manejo. "}Suponemos que no cobra intereses a una cuota; confírmalo con el banco.`,
          gratis && cuota ? `La cuota de manejo es gratis ${gratis} meses; después, ${pesos(cambio?.cuota ?? cuota)} al mes.` : "",
        ].filter(Boolean).join(" "),
        margen: interesCompra(monto, tasa + 1, plazo, !!t.interesUnaCuota) - interes,
        sitio: datos.sitios[e.id],
        detalles: () => [
          ["Ingreso mínimo", min === null ? "El banco no lo publica" : `${rango(min, regla!.hasta ?? min)}${regla!.general ? ", mínimo general del banco" : ""}`],
          ...(minIndependiente !== min ? [["Ingreso mínimo si eres independiente", pesos(minIndependiente!)] as [string, string]] : []),
          ...(regla?.otros ? [["Otros requisitos", regla.otros] as [string, string]] : []),
          ["Cuota de manejo", cuota === 0 ? "No cobra" : `${gratis ? `Gratis ${gratis} meses; luego ` : ""}${alMes}${cambio ? `; ${pesos(cambio.cuota)} desde el ${fecha(cambio.desde)}` : ""}`],
          ["Marca", t.franquicia ? FRANQUICIAS[t.franquicia] : "El banco no la publica"],
          ...filasTasa("Tasa máxima", tasa),
          ["Intereses de la compra", pesos(interes)],
          ["Total de cuotas de manejo", pesos(cuotas)],
          ["Tarifa", vigente ? `Vigente desde el ${fecha(vigente)}` : `Consultada el ${fecha(catalogo.revisado)}`],
        ],
        fuente: t.fuente ?? banco!.fuente,
        fuenteRequisitos: regla?.fuente,
        solo: regla?.solo,
        nota: [
          plazo === 1 && t.interesUnaCuota === "banco" ? "Cobra intereses desde el primer mes, aunque pagues a una cuota." : "",
          plazo === 1 && t.interesUnaCuota === "prensa" ? "Según la prensa de 2023, cobra intereses aunque pagues a una cuota. Así la calculamos; confírmalo con el banco." : "",
          // La cifra trimestral anotada es la de la tarifa anterior al cambio.
          cuota === t.cuota ? t.condicion : t.condicion?.replace(/: \$[\d.]+$/, "."),
          datos.usura && tasa > datos.usura ? `La tasa reportada supera el tope legal de ese trimestre (${porcentaje(datos.usura)}). Confírmala con la entidad.` : "",
        ].filter(Boolean).join(" ") || undefined,
      };
    });
    if (banco && !banco.faltan) return tarjetas;
    const pares = Object.entries(e.cuotas) as [Franquicia, { min: number; max: number }][];
    return [...tarjetas, {
      ...base(e, datos), aparte: true, valores: {}, motivo: "", detalles: () => [],
      resumen: banco?.faltan ?? `cuota de manejo de ${pares.map(([f, c]) => `${rango(c.min, c.max)} al mes en ${FRANQUICIAS[f]}`).join(", ")}`,
    }];
  });
}

export const PRODUCTOS: Record<ProductoId, Producto> = {
  cdt: {
    id: "cdt",
    nombre: "CDT",
    corto: "CDT",
    cifra: "Ganarías, antes de impuestos",
    objeto: "Tu CDT",
    tasa: "Tasa promedio",
    primeras: "Los CDT que más pagan",
    mejor: "La ganancia estimada más alta",
    signo: "−",
    mapa: "Cada anillo hacia afuera paga menos",
    titulo: "¿Qué CDT paga más?",
    frase: { antes: "Quiero invertir", medio: "en un CDT a" },
    definicion: "Un CDT es un ahorro a plazo fijo: dejas tu dinero un tiempo y recibes intereses.",
    inicial: { monto: 5_000_000, plazo: 180, franquicia: "todas" },
    plazos: [[30, "30 días"], [45, "45 días"], [60, "60 días"], [90, "90 días"], [120, "120 días"], [180, "180 días"], [360, "360 días"], [540, "18 meses"]],
    criterios: [
      { id: "ganancia", nombre: "Mayor ganancia, antes de impuestos", gana: "mayor", formato: pesos, distancia: (n) => `${pesos(n)} menos` },
    ],
    aclaracion: "Tasa promedio que cada entidad pagó en la última semana, antes de impuestos. La que te ofrezcan puede cambiar según el monto y el canal.",
    aviso: ({ monto }) => (monto > SEGURO_DEPOSITOS ? "Tu monto supera los $50 millones que cubre el seguro de depósitos por persona y entidad. Confirma también que la entidad lo tenga." : "Antes de abrirlo, confirma que la entidad tenga seguro de depósitos: cubre hasta $50 millones por persona y entidad."),
    unidad: "entidades", singular: "entidad",
    aparte: { titulo: "Fuera del ranking por pocos datos", texto: "Abrieron CDT a este plazo en menos de tres días de la última semana, así que su promedio no es representativo." },
    calcular: calcularCdt,
  },
  tarjetas: {
    id: "tarjetas",
    nombre: "Tarjetas de crédito",
    corto: "Tarjetas",
    cifra: "Costo aproximado, además de la compra",
    objeto: "Tu tarjeta de crédito",
    tasa: "Tasa máxima",
    primeras: "Las tarjetas de menor costo, una por entidad",
    mejor: "El costo estimado más bajo",
    signo: "+",
    mapa: "Cada anillo hacia afuera cuesta más",
    titulo: "¿Qué tarjeta de crédito cuesta menos?",
    frase: { antes: "Quiero comprar", medio: "con tarjeta de crédito a" },
    inicial: { monto: 1_000_000, plazo: 12, franquicia: "todas" },
    plazos: [[1, "1 cuota"], [3, "3 cuotas"], [6, "6 cuotas"], [12, "12 cuotas"], [24, "24 cuotas"], [36, "36 cuotas"]],
    criterios: [
      { id: "costo", nombre: "Menor costo, además de la compra", gana: "menor", formato: pesos, distancia: masPesos },
      { id: "cuota", nombre: "Cuota de manejo más baja", gana: "menor", formato: pesos, distancia: masPesos },
      { id: "tasa", nombre: "Tasa de interés más baja", gana: "menor", formato: porcentaje, distancia: (n) => `${puntos(n)} más` },
    ],
    aclaracion: "Intereses más cuota de manejo durante esos meses, descontando los meses gratis que publica cada banco. Los bancos no publican una tasa por tarjeta, así que usamos la máxima que cada uno reporta.",
    aviso: () => "Tu tasa y tu cupo los define el banco cuando te aprueba.",
    unidad: "tarjetas", singular: "tarjeta",
    aparte: { titulo: "Tarjetas que no pudimos comparar", texto: "No encontramos la cuota de manejo de cada tarjeta, por eso no están en el ranking." },
    calcular: calcularTarjetas,
  },
  "libre-inversion": {
    id: "libre-inversion",
    nombre: "Libre inversión",
    corto: "Préstamos",
    cifra: "Cuota mensual aproximada, sin seguros",
    objeto: "Tu préstamo",
    tasa: "Tasa promedio",
    primeras: "Los préstamos con la cuota más baja",
    mejor: "La cuota promedio más baja",
    signo: "+",
    mapa: "Cada anillo hacia afuera cobra una cuota más alta",
    titulo: "¿Qué préstamo de libre inversión cobra menos?",
    frase: { antes: "Necesito", medio: "prestados para pagar en" },
    inicial: { monto: 10_000_000, plazo: 36, franquicia: "todas" },
    plazos: [[12, "12 meses"], [24, "24 meses"], [36, "36 meses"], [48, "48 meses"], [60, "60 meses"], [72, "72 meses"], [84, "84 meses"], [120, "120 meses"]],
    criterios: [
      { id: "cuota", nombre: "Cuota mensual más baja", gana: "menor", formato: pesos, distancia: masPesos },
      { id: "intereses", nombre: "Menos intereses en total", gana: "menor", formato: pesos, distancia: masPesos },
      { id: "creditos", nombre: "Más créditos entregados", gana: "mayor", formato: numero, distancia: (n) => `${numero(n)} menos` },
    ],
    aviso: () => "Es el promedio que pagaron otros clientes. Antes de firmar, pide el costo total del préstamo (Valor Total Unificado, VTU): incluye intereses, seguros y comisiones.",
    aclaracion: "Tasa promedio de los créditos entregados a personas en las últimas cuatro semanas, sin seguros. La tuya depende de tu perfil.",
    unidad: "entidades", singular: "entidad",
    aparte: { titulo: "Fuera del ranking por pocos datos", texto: "Entregaron menos de 30 créditos a este plazo en el último mes, así que su promedio no es representativo." },
    calcular: calcularLibre,
  },
};

export const ORDEN: ProductoId[] = ["cdt", "tarjetas", "libre-inversion"];

export type Puesto = Resultado & { puesto: number; valor: number; diferencia: number };

/** Puestos de una lista ya ordenada; los empates comparten puesto. */
export function numerar(lista: Puesto[]): Puesto[] {
  let puesto = 0;
  return lista.map((r, i) => {
    if (i === 0 || r.valor !== lista[i - 1].valor) puesto = i + 1;
    return r.puesto === puesto ? r : { ...r, puesto };
  });
}

export function clasificar(resultados: Resultado[], criterio: Criterio) {
  const signo = criterio.gana === "mayor" ? -1 : 1;
  const compiten = resultados.filter((r) => !r.aparte)
    // En un empate van primero las abiertas a cualquiera y luego las de menor cuota: los meses gratis se acaban.
    .toSorted((a, b) => signo * (a.valores[criterio.id] - b.valores[criterio.id]) || Number(!!a.solo) - Number(!!b.solo) || (a.valores.cuota ?? 0) - (b.valores.cuota ?? 0) || (a.entidad ?? "").localeCompare(b.entidad ?? "", "es") || a.nombre.localeCompare(b.nombre, "es"));
  const mejor = compiten[0]?.valores[criterio.id] ?? 0;
  const lista = numerar(compiten.map((r) => {
    const valor = r.valores[criterio.id];
    return { ...r, puesto: 0, valor, diferencia: Math.abs(valor - mejor) };
  }));
  return { lista, aparte: resultados.filter((r) => r.aparte) };
}

/** Título y subtítulo de una opción: primero la entidad, luego su tarjeta. */
export const titulo = (r: Resultado) => r.entidad ?? r.nombre;
export const subtitulo = (r: Resultado) => (r.entidad && r.entidad !== r.nombre ? r.nombre : undefined);
export const nombreCompleto = (r: Resultado) => (r.entidad && !r.nombre.includes(r.entidad) ? `${r.nombre} de ${r.entidad}` : r.nombre);

/** Las primeras de la lista, una por entidad: así un banco no ocupa todos los lugares. */
export function unaPorEntidad(lista: Puesto[], cuantas = 3): Puesto[] {
  const vistas = new Set<string>();
  return lista.filter((r) => vistas.size < cuantas && !vistas.has(titulo(r)) && vistas.add(titulo(r)));
}

/** De cuándo son los datos, para mostrarlo junto a las cifras. */
export const vigencia = (datos: Datos) =>
  datos.catalogo ? `Tasas al ${fecha(datos.corte)}. Cuotas de manejo revisadas el ${fecha(datos.catalogo.revisado)}.` : `Datos al ${fecha(datos.corte)}.`;
