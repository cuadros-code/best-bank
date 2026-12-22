// Uso: node scripts/recolectar.mjs [cdt libre-inversion tarjetas] [--forzar]
// Cada producto se valida por separado: si falla, se conserva su JSON anterior y el proceso termina con error.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { pedir } from "./lib/red.mjs";
import { transformarCdt, transformarLibre, transformarTarjetas, validar } from "./lib/transformar.mjs";

const DATA = new URL("../data/", import.meta.url);
const API = "https://www.datos.gov.co/resource/";
const SFC = "https://www.superfinanciera.gov.co";
const PAGINA_TARIFAS = `${SFC}/publicaciones/61279/`;
const args = process.argv.slice(2);
const forzar = args.includes("--forzar");
const pedidos = args.filter((a) => !a.startsWith("--"));
const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
const menosDias = (f, d) => new Date(Date.parse(f) - d * 864e5).toISOString().slice(0, 10);

const soda = (id, q) =>
  pedir(`${API}${id}.json?` + new URLSearchParams(Object.entries(q).map(([k, v]) => [`$${k}`, v])), (r) => r.json());
const ultimoCorte = async (id, campo) => (await soda(id, { select: `max(${campo}) as f` }))[0].f.slice(0, 10);

async function usuraVigente() {
  const [f] = await soda("pare-7x5i", { where: "modalidad='CONSUMO Y ORDINARIO'", order: "vigencia_desde desc", limit: 1 });
  const ibc = parseFloat(f.interes_bancario_corriente);
  if (!(ibc > 5 && ibc < 60)) throw new Error(`IBC inesperado: ${f.interes_bancario_corriente}`);
  return Math.round(ibc * 150) / 100; // la usura es 1,5 veces el interés bancario corriente
}

async function cdt(avisos) {
  const corte = await ultimoCorte("axk9-g2nh", "fechacorte");
  const desde = menosDias(corte, 6);
  const LIM = 10000;
  const filas = await soda("axk9-g2nh", { where: `fechacorte>='${desde}' and uca='1'`, order: ":id", limit: LIM });
  if (filas.length === LIM) throw new Error("CDT: respuesta truncada");
  return { corte, desde, fuente: "https://www.datos.gov.co/d/axk9-g2nh", entidades: transformarCdt(filas, avisos) };
}

async function libreInversion(avisos) {
  const [corte, usura] = await Promise.all([ultimoCorte("qzsc-9esp", "fecha_corte"), usuraVigente()]);
  const cortes = [0, 7, 14, 21].map((d) => menosDias(corte, d));
  const LIM = 5000;
  const semanas = [];
  // De a dos: la API pública agrega millones de filas y se satura con más consultas simultáneas.
  for (let i = 0; i < cortes.length; i += 2)
    semanas.push(...(await Promise.all(cortes.slice(i, i + 2).map((c) => soda("qzsc-9esp", {
      select: "codigo_entidad,tipo_entidad,nombre_entidad,plazo_de_cr_dito,sum(montos_desembolsados) as monto,sum(numero_de_creditos) as n,sum(tasa_efectiva_promedio*montos_desembolsados) as tm",
      where: `fecha_corte='${c}T00:00:00.000' and producto_de_cr_dito='Libre inversión' and tipo_de_persona='Natural' and tasa_efectiva_promedio>0`,
      group: "codigo_entidad,tipo_entidad,nombre_entidad,plazo_de_cr_dito", limit: LIM,
    })))));
  if (semanas.some((s) => s.length === 0 || s.length === LIM)) throw new Error("Libre inversión: falta una semana o vino truncada");
  return { corte, desde: menosDias(corte, 27), fuente: "https://www.datos.gov.co/d/qzsc-9esp", usura, entidades: transformarLibre(semanas.flat(), avisos) };
}

async function tarjetas(avisos) {
  const html = await pedir(PAGINA_TARIFAS, (r) => r.text());
  const ids = [...html.matchAll(/<a[^>]+idFile=(\d+)[^>]*>([\s\S]*?)<\/a>/g)]
    .filter((m) => /^(enero|abril|julio|octubre)$/i.test(m[2].replace(/<[^>]+>/g, "").trim()))
    .map((m) => Number(m[1])).sort((a, b) => b - a).slice(0, 2);
  if (!ids.length) throw new Error("Tarjetas: no hay enlaces trimestrales en la página de la SFC");
  const libros = await Promise.all(ids.map((id) => pedir(
    `${SFC}/loader.php?lServicio=Tools2&lTipo=descargas&lFuncion=descargar&idFile=${id}`,
    async (r) => new Uint8Array(await r.arrayBuffer()))));
  const leidos = libros.flatMap((b, i) => {
    try { return [{ avisos: new Set(), b, i }].map((x) => ({ ...x, d: transformarTarjetas(b, x.avisos) })); }
    catch (e) { avisos.add(`Archivo ${ids[i]}: ${e.message}`); return []; }
  }).sort((a, b) => b.d.corte.localeCompare(a.d.corte));
  if (!leidos.length) throw new Error("Tarjetas: ningún archivo trimestral se pudo leer");
  leidos[0].avisos.forEach((a) => avisos.add(a));
  return { fuente: PAGINA_TARIFAS, ...leidos[0].d };
}

const PRODUCTOS = {
  cdt: { leer: cdt, reglas: { minEntidades: 20, maxDias: 15, rango: [0.01, 30], tasasDe: (e) => Object.values(e.tasas) } },
  "libre-inversion": { leer: libreInversion, reglas: { minEntidades: 15, maxDias: 30, rango: [1, 60], tasasDe: (e) => Object.values(e.plazos).map((p) => p.tasa) } },
  tarjetas: { leer: tarjetas, reglas: { minEntidades: 15, maxDias: 130, rango: [1, 60], tasasDe: (e) => [e.tasa] } },
};

async function procesar(nombre) {
  const { leer, reglas } = PRODUCTOS[nombre];
  const avisos = new Set();
  const nuevo = await leer(avisos);
  const archivo = new URL(`${nombre}.json`, DATA);
  const previo = await readFile(archivo, "utf8").then(JSON.parse, (e) => { if (e.code === "ENOENT") return null; throw e; });
  const errores = validar({ nuevo, previo, hoy, ...reglas });
  avisos.forEach((a) => console.warn(`  aviso  ${a}`));
  if (errores.length && !forzar) throw new Error(`no se publica: ${errores.join("; ")}`);
  const texto = JSON.stringify(nuevo, null, 1) + "\n";
  if (previo && JSON.stringify(previo) === JSON.stringify(nuevo)) return console.log(`= ${nombre}: sin cambios (corte ${nuevo.corte})`);
  const historico = new URL(`historico/${nombre}/`, DATA);
  await mkdir(historico, { recursive: true });
  await writeFile(new URL(`${nuevo.corte}.json`, historico), JSON.stringify(nuevo) + "\n");
  const tmp = new URL(`${nombre}.json.tmp`, DATA);
  await writeFile(tmp, texto);
  await rename(tmp, archivo);
  console.log(`✓ ${nombre}: ${nuevo.entidades.length} entidades (corte ${nuevo.corte})`);
}

const lista = pedidos.length ? pedidos : Object.keys(PRODUCTOS);
const malos = lista.filter((p) => !PRODUCTOS[p]);
if (malos.length) { console.error(`Producto desconocido: ${malos.join(", ")}`); process.exit(2); }
const res = await Promise.allSettled(lista.map(procesar));
res.forEach((r, i) => { if (r.status === "rejected") { console.error(`✗ ${lista[i]}: ${r.reason.message}`); process.exitCode = 1; } });
