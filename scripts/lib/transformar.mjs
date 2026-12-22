import { unzipSync, strFromU8 } from "fflate";
import { entidadPorCodigo, entidadPorExcel } from "./entidades.mjs";

const r2 = (n) => Math.round(n * 100) / 100;
const orden = (a, b) => a.id.localeCompare(b.id);

// La subcuenta 40 llega rotulada "A 30 DIAS" igual que la 10; se omite por ambigua.
export const PLAZOS_CDT = {
  10: ["30", "A 30 DIAS"], 30: ["45", "A 45 DIAS"], 50: ["60", "A 60 DIAS"],
  70: ["90", "A 90 DIAS"], 90: ["120", "A 120 DIAS"], 110: ["180", "A 180 DIAS"],
  130: ["360", "A 360 DIAS"], 140: ["540", "SUPERIORES A 360 DIAS"],
};

export function transformarCdt(filas, avisos) {
  const mapa = new Map();
  for (const f of filas) {
    const p = PLAZOS_CDT[f.subcuenta];
    if (!p) continue;
    if (f.descripcion.trim() !== p[1]) {
      avisos.add(`CDT: la subcuenta ${f.subcuenta} ahora dice "${f.descripcion}"`);
      continue;
    }
    const tasa = Number(f.tasa), monto = Number(f.monto);
    if (!(tasa > 0) || !(monto > 0)) continue;
    const e = entidadPorCodigo(f.tipoentidad, f.codigoentidad, f.nombreentidad, avisos);
    if (!e) continue;
    const reg = mapa.get(e.id) ?? { ...e, sumas: {} };
    const s = (reg.sumas[p[0]] ??= { m: 0, tm: 0, dias: new Set() });
    s.m += monto;
    s.tm += tasa * monto;
    s.dias.add(f.fechacorte);
    mapa.set(e.id, reg);
  }
  // Varias entidades pagan menos de 1 % en plazos cortos: son tasas reales y se conservan.
  return [...mapa.values()].map(({ sumas, ...e }) => ({
    ...e, tasas: Object.fromEntries(Object.entries(sumas).map(([k, s]) => [k, r2(s.tm / s.m)])),
    // Días de la semana con CDT abiertos a ese plazo: con uno solo, el promedio no es representativo.
    dias: Object.fromEntries(Object.entries(sumas).map(([k, s]) => [k, s.dias.size])),
  })).sort(orden);
}

export const PLAZOS_LIBRE = {
  "Hasta 30 días": "12", "Entre 31 días y 1 año": "12", "Más de 1 año y hasta 3 años": "36",
  "Más de 3 años y hasta 5 años": "60", "Más de 5 años y hasta 7 años": "84",
  "Más de 7 años y hasta 10 años": "120",
};

export function transformarLibre(filas, avisos) {
  const mapa = new Map();
  for (const f of filas) {
    const p = PLAZOS_LIBRE[f.plazo_de_cr_dito];
    const m = Number(f.monto);
    if (!p || !(m > 0) || !(Number(f.tm) > 0)) continue;
    const e = entidadPorCodigo(f.tipo_entidad, f.codigo_entidad, f.nombre_entidad, avisos);
    if (!e) continue;
    const reg = mapa.get(e.id) ?? { ...e, sumas: {} };
    const s = (reg.sumas[p] ??= { m: 0, tm: 0, n: 0 });
    s.m += m; s.tm += Number(f.tm); s.n += Number(f.n);
    mapa.set(e.id, reg);
  }
  return [...mapa.values()].map(({ sumas, ...e }) => ({
    ...e,
    plazos: Object.fromEntries(Object.entries(sumas).map(([k, s]) => [k, { tasa: r2(s.tm / s.m), creditos: s.n }])),
  })).sort(orden);
}

const des = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const textos = (xml) => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((m) => des(m[1])).join("");

// Lector mínimo de XLSX: { nombreHoja: [{ A: valor, B: valor }] }
export function leerXlsx(bytes) {
  const z = unzipSync(bytes);
  const leer = (n) => (z[n] ? strFromU8(z[n]) : "");
  const compartidos = [...leer("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textos(m[1]));
  const rels = {};
  for (const [tag] of leer("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s[^>]*>/g))
    rels[tag.match(/\bId="([^"]+)"/)[1]] = tag.match(/\bTarget="([^"]+)"/)[1].replace(/^\/?(xl\/)?/, "xl/");
  const hojas = {};
  for (const [tag] of leer("xl/workbook.xml").matchAll(/<sheet\s[^>]*>/g)) {
    const xml = leer(rels[tag.match(/r:id="([^"]+)"/)[1]]);
    hojas[des(tag.match(/\bname="([^"]+)"/)[1])] = [...xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)].map((r) => {
      const fila = {};
      for (const c of (r[1] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const col = c[1].match(/\br="([A-Z]+)\d+"/)?.[1];
        const v = c[2]?.match(/<v>([^<]*)<\/v>/)?.[1];
        const tipo = c[1].match(/\bt="(\w+)"/)?.[1];
        const valor = tipo === "s" && v !== undefined ? compartidos[Number(v)] : tipo === "inlineStr" ? textos(c[2] ?? "") : v;
        if (col && valor !== undefined && valor.trim() !== "") fila[col] = valor.trim();
      }
      return fila;
    });
  }
  return hojas;
}

const ENCABEZADOS = {
  D: "Normal", E: "Compra de cartera", G: "Master Card", I: "Visa", K: "American Express",
  M: "Diners", O: "Sin franquicia", Q: "Cajeros propios", R: "Cajeros de otras redes",
};
const FRANQUICIAS = { mastercard: "GH", visa: "IJ", amex: "KL", diners: "MN", propia: "OP" };

export function transformarTarjetas(bytes, avisos) {
  const hojas = leerXlsx(bytes);
  const portada = Object.values(hojas)[0].flatMap((f) => Object.values(f)).join(" ");
  const v = portada.match(/vigentes al (\d{2})\/(\d{2})\/(\d{4})/i);
  if (!v) throw new Error("Tarjetas: no aparece la fecha de vigencia en la portada");
  const hoja = Object.entries(hojas).find(([n]) => /\bTC\b/.test(n))?.[1];
  if (!hoja) throw new Error("Tarjetas: no existe la hoja TC");
  const enc = hoja.findIndex((f) => f.D === "Normal");
  for (const [c, t] of Object.entries(ENCABEZADOS))
    if (hoja[enc]?.[c] !== t) throw new Error(`Tarjetas: la columna ${c} debía ser "${t}" y es "${hoja[enc]?.[c]}"`);

  const num = (x) => (x === undefined || Number.isNaN(Number(x)) ? null : Number(x));
  const filas = [];
  let usura = null;
  for (const f of hoja.slice(enc + 1)) {
    if (/^Tasa usura/i.test(f.B ?? "")) usura = r2(Number(f.C) < 1 ? Number(f.C) * 100 : Number(f.C));
    const tasa = num(f.D);
    if (!f.C || tasa === null) continue;
    const e = entidadPorExcel(f.C, avisos);
    if (!e) continue;
    const cuotas = {};
    for (const [fr, [mx, mn]] of Object.entries(FRANQUICIAS)) {
      const a = num(f[mx]), b = num(f[mn]);
      if (a === null && b === null) continue;
      cuotas[fr] = { min: Math.round(Math.min(a ?? b, b ?? a)), max: Math.round(Math.max(a ?? b, b ?? a)) };
    }
    if (!Object.keys(cuotas).length) { avisos.add(`Tarjetas: ${e.nombre} no reporta cuota de manejo`); continue; }
    filas.push({
      ...e, tasa: r2(tasa), compraCartera: num(f.E) === null ? null : r2(num(f.E)), cuotas,
      avanceCajeroPropio: num(f.Q), avanceOtrasRedes: num(f.R),
    });
  }
  return { corte: `${v[3]}-${v[2]}-${v[1]}`, usura, entidades: filas.sort(orden) };
}

const mediana = (xs) => { const s = xs.toSorted((a, b) => a - b); return s[s.length >> 1]; };

// Devuelve los motivos por los que NO se debe publicar. Lista vacía = datos sanos.
export function validar({ nuevo, previo, tasasDe, minEntidades, maxDias, rango, hoy }) {
  const errores = [];
  const n = nuevo.entidades.length;
  if (n < minEntidades) errores.push(`solo ${n} entidades (mínimo ${minEntidades})`);
  if (new Set(nuevo.entidades.map((e) => e.id)).size !== n) errores.push("hay entidades repetidas");
  const dias = (new Date(hoy) - new Date(nuevo.corte)) / 864e5;
  if (!(dias >= 0 && dias <= maxDias)) errores.push(`corte ${nuevo.corte} fuera de fecha (${Math.round(dias)} días)`);
  const tasas = nuevo.entidades.flatMap(tasasDe);
  const malas = tasas.filter((t) => !(t >= rango[0] && t <= rango[1]));
  if (malas.length) errores.push(`tasas fuera de ${rango.join("–")} %: ${malas.join(", ")}`);
  if (previo) {
    if (n < previo.entidades.length * 0.6) errores.push(`las entidades cayeron de ${previo.entidades.length} a ${n}`);
    const salto = Math.abs(mediana(tasas) - mediana(previo.entidades.flatMap(tasasDe)));
    if (salto > 3) errores.push(`la mediana de tasas saltó ${r2(salto)} puntos`);
    if (nuevo.corte < previo.corte) errores.push(`corte anterior al publicado (${previo.corte})`);
  }
  return errores;
}
