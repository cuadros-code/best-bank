// Uso: node scripts/vigilar-tarifas.mjs [id-de-banco ...] [--informe=archivo.md] [--aceptar]
// Compara los tarifarios oficiales con data/tarjetas-catalogo.json. No cambia el catálogo: dice qué revisar.
// --aceptar guarda lo que hay hoy como referencia, después de revisar y corregir el catálogo.
// Termina con 0 si no hay novedades, 1 si las hay y 2 si el script falla.
import { readFile, writeFile } from "node:fs/promises";
import { extractText } from "unpdf";
import { pedir } from "./lib/red.mjs";
import { comparar, enlacesTarifarios, montos, textoDeHtml } from "./lib/vigilar.mjs";

const DATA = new URL("../data/", import.meta.url);
const REFERENCIA = new URL("tarifarios-referencia.json", DATA);
const leerJson = (u) => readFile(u, "utf8").then(JSON.parse);
const args = process.argv.slice(2);
const aceptar = args.includes("--aceptar");
const informe = args.find((a) => a.startsWith("--informe="))?.slice(10);
const pedidos = args.filter((a) => !a.startsWith("--"));
const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
const pesos = (n) => `$${n.toLocaleString("es-CO")}`;
const listar = (ns) => ns.slice(0, 12).map(pesos).join(", ") + (ns.length > 12 ? ` y ${ns.length - 12} más` : "");

async function leerMontos(url) {
  const bytes = await pedir(url, async (r) => new Uint8Array(await r.arrayBuffer()), 40_000);
  if (String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-") return montos((await extractText(bytes, { mergePages: true })).text, false);
  const html = new TextDecoder().decode(bytes);
  return montos(textoDeHtml(html), true);
}

async function enTandas(lista, n, hacer) {
  const res = [];
  const cola = lista.entries();
  await Promise.all(Array.from({ length: n }, async () => { for (const [i, x] of cola) res[i] = await hacer(x); }));
  return res;
}

async function principal() {
  const [requisitos, catalogo, sfc, referencia] = await Promise.all([
    leerJson(new URL("requisitos-tarjetas.json", DATA)),
    leerJson(new URL("tarjetas-catalogo.json", DATA)), leerJson(new URL("tarjetas.json", DATA)),
    leerJson(REFERENCIA).catch((e) => { if (e.code === "ENOENT") return { montos: {}, enlaces: {} }; throw e; }),
  ]);
  const malos = pedidos.filter((p) => !catalogo.bancos.some((b) => b.id === p));
  if (malos.length) throw new Error(`Banco desconocido: ${malos.join(", ")}`);
  const bancos = catalogo.bancos.filter((b) => !pedidos.length || pedidos.includes(b.id));
  const oficiales = new Map(sfc.entidades.map((e) => [e.id, e]));
  const nombre = (id) => oficiales.get(id)?.nombre ?? id;

  const novedades = [], porRevisar = [], sinLeer = new Map(), iguales = new Set();
  const noLeida = (id, url, motivo) => sinLeer.set(id, [...(sinLeer.get(id) ?? []), { url, motivo }]);

  if (Number(hoy.slice(0, 4)) > requisitos.smmlv.anio)
    novedades.push(`**Salario mínimo**: data/requisitos-tarjetas.json usa el de ${requisitos.smmlv.anio} (${pesos(requisitos.smmlv.valor)}). Actualízalo, junto con los mínimos que los bancos publican en pesos.`);

  const fuentes = new Map();
  for (const b of bancos) for (const t of b.tarjetas) {
    if (t.proxima && t.proxima.desde <= hoy)
      novedades.push(`**${nombre(b.id)}, ${t.nombre}**: desde el ${t.proxima.desde} rige ${pesos(t.proxima.cuota)}; el catálogo tiene ${pesos(t.cuota)}.`);
    const url = t.fuente ?? b.fuente;
    if (url === sfc.fuente) {
      const c = oficiales.get(b.id)?.cuotas[t.franquicia];
      if (!c || c.min !== t.cuota || c.max !== t.cuota) novedades.push(`**${nombre(b.id)}, ${t.nombre}**: la Superfinanciera reporta ${c ? `${pesos(c.min)} a ${pesos(c.max)}` : "otra franquicia"}; el catálogo tiene ${pesos(t.cuota)}.`);
      else iguales.add(b.id);
      continue;
    }
    const f = fuentes.get(url) ?? { id: b.id, url, tarjetas: [] };
    f.tarjetas.push(t);
    fuentes.set(url, f);
  }

  await enTandas([...fuentes.values()], 8, async ({ id, url, tarjetas }) => {
    let actual;
    try { actual = await leerMontos(url); } catch (e) { return noLeida(id, url, e.message.replace(` en ${url}`, "")); }
    const previo = referencia.montos[url];
    // Una página de bloqueo o vacía no es un cambio de tarifas.
    if (!actual.length && (previo?.length || tarjetas.some((t) => t.cuota))) return noLeida(id, url, "la página no trae tarifas");
    const r = comparar({ tarjetas, actual, previo });
    const pistas = [r.nuevos.length && `Montos nuevos: ${listar(r.nuevos)}.`, r.quitados.length && `Ya no están: ${listar(r.quitados)}.`].filter(Boolean).join(" ");
    if (r.estado === "cambio") novedades.push(`**${nombre(id)}**: el [tarifario](${url}) ya no trae la cuota de ${r.cambiadas.map((t) => `${t.nombre} (${pesos(t.trimestral ?? t.cuota)})`).join(", ")}. ${pistas}`);
    else if (r.estado === "revisar") porRevisar.push(`**${nombre(id)}**: las cuotas del catálogo siguen en el [tarifario](${url}), pero cambió otra cifra. ${pistas}`);
    else if (r.estado === "sin-referencia" && !aceptar) porRevisar.push(`**${nombre(id)}**: las cuotas coinciden, pero aún no hay referencia guardada de este [tarifario](${url}).`);
    else iguales.add(id);
    if (aceptar) {
      if (r.estado === "cambio") console.warn(`No se guarda ${nombre(id)}: corrige primero el catálogo.`);
      else referencia.montos[url] = actual;
    }
  });

  await enTandas(bancos.filter((b) => b.indice), 6, async (b) => {
    let enlaces;
    try { enlaces = enlacesTarifarios(await pedir(b.indice, (r) => r.text(), 40_000), b.indice); } catch (e) { return noLeida(b.id, b.indice, e.message.replace(` en ${b.indice}`, "")); }
    if (!enlaces.length) return noLeida(b.id, b.indice, "la página no trae enlaces a tarifarios");
    const previos = referencia.enlaces[b.indice];
    const nuevos = previos ? enlaces.filter((u) => !previos.includes(u)) : [];
    if (nuevos.length && !aceptar) novedades.push(`**${nombre(b.id)}**: publicó ${nuevos.length === 1 ? "un tarifario nuevo" : `${nuevos.length} tarifarios nuevos`}: ${nuevos.map((u) => `[${decodeURIComponent(u.split("/").at(-1))}](${u})`).join(", ")}.`);
    if (aceptar) referencia.enlaces[b.indice] = enlaces;
  });

  if (aceptar) {
    if (!pedidos.length) {
      // Fuera las fuentes que ya no usa el catálogo.
      const indices = new Set(bancos.map((b) => b.indice));
      for (const u of Object.keys(referencia.montos)) if (!fuentes.has(u)) delete referencia.montos[u];
      for (const u of Object.keys(referencia.enlaces)) if (!indices.has(u)) delete referencia.enlaces[u];
    }
    const bloque = (o) => `{\n${Object.keys(o).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(o[k])}`).join(",\n")}\n}`;
    await writeFile(REFERENCIA, `{ "montos": ${bloque(referencia.montos)}, "enlaces": ${bloque(referencia.enlaces)} }\n`);
  }

  const seccion = (titulo, lineas) => (lineas.length ? `\n## ${titulo}\n\n${lineas.sort((a, b) => a.localeCompare(b, "es")).map((l) => `- ${l.trim()}`).join("\n")}\n` : "");
  sinLeer.forEach((fs) => fs.sort((a, b) => a.url.localeCompare(b.url)));
  const manual = [...sinLeer].map(([id, fs]) => `**${nombre(id)}**: ${fs.length === 1 ? `[abrir](${fs[0].url})` : `${fs.length} páginas, empieza por [esta](${fs[0].url})`} (${fs[0].motivo}).`);
  const conAsunto = [...iguales].filter((id) => !sinLeer.has(id) && ![...novedades, ...porRevisar].some((l) => l.startsWith(`**${nombre(id)}**`) || l.startsWith(`**${nombre(id)},`)));
  const texto = `# Cuotas de manejo al ${hoy}\n\n${novedades.length ? `${novedades.length} ${novedades.length === 1 ? "novedad" : "novedades"}.` : "Sin novedades en los tarifarios que se pudieron leer."}\n`
    + seccion("Cambió: corrige el catálogo", novedades)
    + seccion("Revisa por si acaso", porRevisar)
    + seccion("No se pudo leer: ábrelo en el navegador", manual)
    + (conAsunto.length ? `\n## Sin cambios\n\n${conAsunto.map(nombre).sort((a, b) => a.localeCompare(b, "es")).join(", ")}.\n` : "");
  console.log(texto);
  if (informe) await writeFile(informe, texto);
  process.exitCode = novedades.length ? 1 : 0;
}

principal().catch((e) => { console.error(e); process.exitCode = 2; });
