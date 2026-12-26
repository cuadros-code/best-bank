import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { transformarCdt, transformarLibre, transformarTarjetas, validar } from "../scripts/lib/transformar.mjs";
import { comparar, enlacesTarifarios, montos, textoDeHtml } from "../scripts/lib/vigilar.mjs";
import { clave, coincide } from "../lib/formato.ts";
import { minimo, reglaDe, reglasHuerfanas } from "../lib/requisitos.ts";
import { anillos, redonda, trazar } from "../lib/mapa.ts";
import { escribir, leer, productoDe, vistaInicial } from "../lib/enlace.ts";
import { clasificar, mesesAntes, PRODUCTOS, unaPorEntidad } from "../lib/productos.ts";
import { cambioMio, cifraMia, tasaAnual } from "../lib/ahorro.ts";
import { cuotaFija, interesCompra, mensual, rendimientoCdt } from "../lib/finanzas.ts";

const cdt = (o) => ({ tipoentidad: "1", codigoentidad: "7", nombreentidad: "Bancolombia", subcuenta: "110", fechacorte: "2026-12-18", descripcion: "A 180 DIAS", tasa: "10", monto: "100", ...o });

test("CDT pondera por monto y descarta filas ambiguas y de segundo piso, pero conserva tasas bajas", () => {
  const avisos = new Set();
  const r = transformarCdt([
    cdt({}), cdt({ tasa: "12", monto: "300", fechacorte: "2026-12-17" }),
    cdt({ subcuenta: "40", descripcion: "A 30 DIAS", tasa: "99" }),
    cdt({ subcuenta: "70", descripcion: "A 90 DIAS", tasa: "0.05" }),
    cdt({ tipoentidad: "22", codigoentidad: "2" }),
  ], avisos);
  assert.deepEqual(r, [{ id: "bancolombia", nombre: "Bancolombia", tipo: "banco", tasas: { 90: 0.05, 180: 11.5 }, dias: { 90: 1, 180: 2 } }]);
  assert.equal(avisos.size, 0);
});

test("CDT avisa si la SFC cambia el significado de una subcuenta", () => {
  const avisos = new Set();
  assert.deepEqual(transformarCdt([cdt({ descripcion: "A 200 DIAS" })], avisos), []);
  assert.equal(avisos.size, 1);
});

test("Libre inversión une semanas y tramos cortos", () => {
  const f = { codigo_entidad: "7", tipo_entidad: "1", nombre_entidad: "Bancolombia", monto: "100", n: "2", tm: "2000" };
  const [r] = transformarLibre([{ ...f, plazo_de_cr_dito: "Hasta 30 días" }, { ...f, plazo_de_cr_dito: "Entre 31 días y 1 año", tm: "3000" }], new Set());
  assert.deepEqual(r.plazos, { 12: { tasa: 25, creditos: 4 } });
});

function libro(encabezadoVisa = "Visa") {
  const fila = (n, o) => `<row r="${n}">${Object.entries(o).map(([c, v]) => typeof v === "number" ? `<c r="${c}${n}"><v>${v}</v></c>` : `<c r="${c}${n}" t="inlineStr"><is><t>${v}</t></is></c>`).join("")}</row>`;
  const hoja = (x) => strToU8(`<worksheet><sheetData>${x}</sheetData></worksheet>`);
  return zipSync({
    "xl/workbook.xml": strToU8('<workbook><sheets><sheet name="Portada" r:id="r1"/><sheet name="Tarifas máximas TC" r:id="r2"/></sheets></workbook>'),
    "xl/_rels/workbook.xml.rels": strToU8('<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Target="worksheets/sheet2.xml"/></Relationships>'),
    "xl/worksheets/sheet1.xml": hoja(fila(15, { C: "Tarifas vigentes al 01/10/2026" })),
    "xl/worksheets/sheet2.xml": hoja(
      fila(12, { D: "Normal", E: "Compra de cartera", G: "Master Card", I: encabezadoVisa, K: "American Express", M: "Diners", O: "Sin franquicia", Q: "Cajeros propios", R: "Cajeros de otras redes" }) +
      '<row r="13"/>' + fila(14, { C: "Itau", D: 28.59, G: 50000, H: 20000, I: 0 }) + fila(15, { C: "Citibank Colombia", D: 28, I: 0, J: 0 }) +
      fila(48, { B: "Tasa usura", C: 0.28591 })),
  });
}

test("Tarjetas lee el Excel, une nombres y excluye tarjetas corporativas", () => {
  const r = transformarTarjetas(libro(), new Set());
  assert.equal(r.corte, "2026-10-01");
  assert.equal(r.usura, 28.59);
  assert.equal(r.entidades.length, 1);
  assert.equal(r.entidades[0].nombre, "Itaú");
  assert.deepEqual(r.entidades[0].cuotas, { mastercard: { min: 20000, max: 50000 }, visa: { min: 0, max: 0 } });
});

test("Tarjetas falla si cambian las columnas", () => {
  assert.throws(() => transformarTarjetas(libro("Otra"), new Set()), /columna I/);
});

test("validar bloquea datos viejos, incompletos o con saltos", () => {
  const datos = (n, tasa, corte = "2026-12-18") => ({ corte, entidades: Array.from({ length: n }, (_, i) => ({ id: `e${i}`, tasa })) });
  const v = (nuevo, previo = null) => validar({ nuevo, previo, tasasDe: (e) => [e.tasa], minEntidades: 5, maxDias: 15, rango: [1, 30], hoy: "2026-12-22" });
  assert.deepEqual(v(datos(10, 10), datos(10, 10)), []);
  assert.equal(v(datos(2, 10)).length, 1);
  assert.equal(v(datos(10, 90)).length, 1);
  assert.equal(v(datos(10, 10, "2026-10-01")).length, 1);
  assert.equal(v(datos(5, 10), datos(10, 10)).length, 1);
  assert.equal(v(datos(10, 15), datos(10, 10)).length, 1);
});

test("fórmulas financieras", () => {
  assert.ok(Math.abs(rendimientoCdt(1e6, 10, 365) - 100000) < 0.01);
  const cuota = cuotaFija(1e6, 26.824179, 12); // 2 % mensual
  assert.ok(Math.abs(cuota - 94559.6) < 0.5);
  assert.equal(interesCompra(1e6, 28, 1), 0);
  assert.ok(Math.abs(interesCompra(1e6, 26.824179456, 1, true) - 20000) < 0.01);
  // Contraste con la tabla de amortización de abono constante a capital
  let saldo = 1.2e6, suma = 0;
  for (let k = 0; k < 12; k++) { suma += saldo * 0.02; saldo -= 1e5; }
  assert.ok(Math.abs(interesCompra(1.2e6, 26.824179456, 12) - suma) < 0.01);
});

test("el catálogo de tarjetas es coherente y cada tarjeta es única", () => {
  const leer = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8"));
  const { bancos, revisado } = leer("tarjetas-catalogo");
  const conocidos = new Set(leer("tarjetas").entidades.map((e) => e.id));
  assert.match(revisado, /^\d{4}-\d{2}-\d{2}$/);
  const vistos = new Set();
  for (const b of bancos) {
    assert.ok(conocidos.has(b.id), `${b.id} no está en los datos de la SFC`);
    for (const t of b.tarjetas) {
      const id = clave(`${b.id} ${t.nombre}`);
      assert.ok(!vistos.has(id), `repetida: ${id}`);
      vistos.add(id);
      assert.ok(Number.isInteger(t.cuota) && t.cuota >= 0 && t.cuota < 200_000, id);
      assert.ok(t.desde === undefined || t.desde < t.cuota, id);
      assert.ok([null, "visa", "mastercard", "amex", "diners", "propia"].includes(t.franquicia), id);
      assert.match(t.fuente ?? b.fuente, /^https:\/\//);
    }
  }
});

test("la búsqueda acepta palabras en cualquier orden y sin tildes", () => {
  assert.ok(coincide("Visa Clásica Bancolombia", "bancolombia clasica"));
  assert.ok(!coincide("Visa Clásica Bancolombia", "oro bancolombia"));
  assert.ok(coincide("Morada Nu", "nu"));
  assert.ok(!coincide("Platinum Banco Caja Social", "nu"));
});

test("vigilar lee montos de páginas y PDF sin confundir otros números", () => {
  assert.deepEqual(montos(textoDeHtml("<b>$</b> 33.700 y $39,500 id 1.234.567"), true), [33700, 39500]);
  assert.deepEqual(montos("Oro 39.500 EXENTO $125,000 28,59% 2026", false), [39500, 125000]);
  assert.deepEqual(montos(textoDeHtml("\\u003cb\\u003e$3.000\\u003c/b\\u003e"), true), [3000]);
});

test("vigilar distingue cuota cambiada, otra cifra distinta y nada nuevo", () => {
  const tarjetas = [{ nombre: "Oro", cuota: 39500 }, { nombre: "Cero", cuota: 0 }, { nombre: "Trimestral", cuota: 31323, trimestral: 93970 }];
  const previo = [8300, 39500, 93970];
  assert.equal(comparar({ tarjetas, actual: previo, previo }).estado, "igual");
  assert.equal(comparar({ tarjetas, actual: previo }).estado, "sin-referencia");
  const alza = comparar({ tarjetas, actual: [8300, 42000, 93970], previo });
  assert.equal(alza.estado, "cambio");
  assert.deepEqual(alza.cambiadas.map((t) => t.nombre), ["Oro"]);
  assert.deepEqual([alza.nuevos, alza.quitados], [[42000], [39500]]);
  // La gratuita empieza a cobrar lo mismo que la Oro: el monto ya existía, pero ahora sale dos veces.
  assert.deepEqual(comparar({ tarjetas, actual: [8300, 39500, 39500, 93970], previo }).nuevos, [39500]);
});

test("vigilar encuentra tarifarios enlazados", () => {
  assert.deepEqual(enlacesTarifarios('<a href="/d/Tarifas-2027.pdf?x=1"> <a href="/d/reglamento.pdf">', "https://banco.co/p"), ["https://banco.co/d/Tarifas-2027.pdf"]);
});

test("Requisitos: cada regla apunta a tarjetas que existen y trae su fuente", () => {
  const leer = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8"));
  const requisitos = leer("requisitos-tarjetas"), catalogo = leer("tarjetas-catalogo");
  assert.deepEqual(reglasHuerfanas(requisitos, catalogo), []);
  const nombradas = requisitos.reglas.flatMap((r) => (r.tarjetas === "todas" ? [] : r.tarjetas.map((t) => `${r.banco} ${t}`)));
  assert.equal(new Set(nombradas).size, nombradas.length);
  for (const r of requisitos.reglas) {
    assert.match(r.fuente, /^https:/);
    assert.ok(!(r.salarios && r.pesos) && (r.salarios || r.pesos || r.solo), JSON.stringify(r));
  }
});

test("Requisitos: el mínimo depende de la situación y la regla propia manda sobre la general", () => {
  const caja = { salarios: 1, independiente: 3 };
  assert.equal(minimo(caja, 1000, "independiente"), 3000);
  assert.equal(minimo(undefined, 1000, "empleado"), null);
  assert.equal(minimo({ pesos: 1000, independiente: 2000 }, 9, "independiente"), 2000);
  const reglas = [{ banco: "a", tarjetas: "todas", salarios: 1 }, { banco: "a", tarjetas: ["Oro"], salarios: 2 }];
  assert.equal(reglaDe({ reglas }, "a", "Oro").salarios, 2);
  assert.equal(reglaDe({ reglas }, "a", "Azul").salarios, 1);
});

test("El mapa separa por dinero: anillos redondos, crecientes y sin puntos encima", () => {
  assert.deepEqual([1, 9001, 10000, 10001, 260000].map(redonda), [1, 10000, 10000, 20000, 300000]);
  const lista = Array.from({ length: 100 }, (_, i) => ({ diferencia: i < 30 ? i * 100 : i * 5000 }));
  const cortes = anillos(lista);
  assert.ok(cortes.length > 1);
  cortes.forEach((c, k) => {
    assert.equal(lista.filter((x) => x.diferencia <= c.tope).length, c.dentro);
    if (k) assert.ok(c.tope > cortes[k - 1].tope);
  });
  const { puntos, radios } = trazar(100, cortes), lejos = puntos.map((p) => Math.hypot(p.x - 500, p.y - 500));
  radios.forEach((r, k) => lejos.forEach((d, i) => assert.equal(d < r, i < cortes[k].dentro)));
  // Ningún punto pisa la línea de un anillo, con pocas o con muchas opciones.
  for (const total of [21, 45, 344]) {
    const cortes = [0.1, 0.25, 0.75].map((p, k) => ({ tope: k + 1, dentro: Math.ceil(total * p) })), t = trazar(total, cortes);
    for (const p of t.puntos) for (const r of t.radios) assert.ok(Math.abs(Math.hypot(p.x - 500, p.y - 500) - r) > p.radio, `${total}`);
  }
  assert.deepEqual(anillos([]), []);
  assert.deepEqual(anillos(Array(20).fill({ diferencia: 0 })), []);
});

test("Cada entidad enlaza a un sitio oficial, salvo las que no pudimos confirmar", () => {
  const leer = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8"));
  const sitios = leer("sitios"), ids = ["cdt", "libre-inversion", "tarjetas"].flatMap((f) => leer(f).entidades.map((e) => e.id));
  assert.deepEqual([...new Set(ids)].filter((id) => !sitios[id]), ["plata"]);
  for (const u of Object.values(sitios)) assert.match(u, /^https:\/\/[^/]+\//);
});

test("La dirección conserva la vista e ignora valores inventados", () => {
  const v = leer("tarjetas", "?monto=2000000&plazo=6&q=visa+oro&orden=cuota&entidad=Nu&franquicia=visa&comparar=a,b,c,d&frente=1&ver=x");
  assert.deepEqual([v.consulta.monto, v.consulta.plazo, v.consulta.franquicia, v.orden, v.entidad, v.comparar.length, v.frente], [2000000, 6, "visa", "cuota", "Nu", 3, true]);
  assert.deepEqual(leer("tarjetas", escribir("tarjetas", v)), v);
  assert.deepEqual(leer("cdt", "?monto=-5&plazo=7&orden=zzz&tipo=otro&franquicia=visa"), vistaInicial("cdt"));
  assert.equal(escribir("cdt", vistaInicial("cdt")), "");
  assert.equal(productoDe("?producto=cdt"), "cdt");
  assert.equal(productoDe("?producto=otro"), "tarjetas");
});

test("A una cuota no hay costos falsos de cero ni gana una tarjeta restringida", () => {
  const abrir = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8"));
  const datos = { ...abrir("tarjetas"), hoy: "2026-12-24", catalogo: abrir("tarjetas-catalogo"), requisitos: abrir("requisitos-tarjetas"), sitios: abrir("sitios") };
  const p = PRODUCTOS.tarjetas, { lista } = clasificar(p.calcular(datos, { ...p.inicial, plazo: 1 }), p.criterios[0]);
  const de = (nombre) => lista.find((r) => r.nombre === nombre);
  assert.ok(de("American Express Libre").valor > 15000);
  assert.ok(de("Mastercard Ideal").valor > 15000);
  assert.equal(lista[0].solo, undefined);
  assert.match(lista[0].motivo, /Suponemos/);
});

test("Una cuota de manejo anunciada se cobra desde su fecha, no antes ni después", () => {
  assert.deepEqual([["2026-12-24", "2027-01-01"], ["2026-10-15", "2027-01-20"], ["2026-10-15", "2027-01-15"], ["2027-02-01", "2027-01-01"]].map(([a, b]) => mesesAntes(a, b)), [0, 3, 2, 0]);
  const abrir = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8"));
  const p = PRODUCTOS.tarjetas, base = { ...abrir("tarjetas"), requisitos: { ...abrir("requisitos-tarjetas"), reglas: [] }, sitios: {} };
  base.entidades = base.entidades.slice(0, 1);
  const tarjeta = { nombre: "X", franquicia: "visa", cuota: 100, proxima: { cuota: 200, desde: "2027-01-20" } };
  const con = (hoy, extra = {}) => p.calcular({ ...base, hoy, catalogo: { revisado: hoy, bancos: [{ id: base.entidades[0].id, fuente: "", tarjetas: [{ ...tarjeta, ...extra }] }] } }, { ...p.inicial, plazo: 1 })[0];
  const doce = (hoy, extra) => p.calcular({ ...base, hoy, catalogo: { revisado: hoy, bancos: [{ id: base.entidades[0].id, fuente: "", tarjetas: [{ ...tarjeta, ...extra }] }] } }, p.inicial)[0];
  const intereses = doce("2026-10-15", { cuota: 0, proxima: undefined }).valores.costo;
  assert.equal(Math.round(doce("2026-10-15").valores.costo - intereses), 3 * 100 + 9 * 200);
  assert.equal(Math.round(doce("2026-10-15", { gratis: 2 }).valores.costo - intereses), 100 + 9 * 200);
  assert.equal(Math.round(doce("2027-02-01").valores.costo - intereses), 12 * 200);
  assert.equal(con("2027-02-01").valores.cuota, 200);
});

test("Toda tarjeta dice cuánto cobra de manejo, también las gratis por un tiempo", () => {
  const abrir = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8"));
  const datos = { ...abrir("tarjetas"), hoy: "2026-12-24", catalogo: abrir("tarjetas-catalogo"), requisitos: abrir("requisitos-tarjetas"), sitios: abrir("sitios") };
  const p = PRODUCTOS.tarjetas, { lista } = clasificar(p.calcular(datos, p.inicial), p.criterios[0]);
  const manejo = lista.map((r) => new Map(r.detalles()).get("Cuota de manejo"));
  for (const m of manejo) assert.match(m, /^(No cobra|(Gratis \d+ meses; luego )?\$[\d.]+( a \$[\d.]+)? al mes(; \$[\d.]+ desde el .+)?)$/);
  assert.ok(manejo.some((m) => m.startsWith("Gratis")) && manejo.some((m) => m.includes("desde el")));
});

test("la tasa al mes, acumulada doce veces, da la tasa al año", () => {
  for (const ea of [9.5, 12.83, 26.52]) assert.ok(Math.abs(((1 + mensual(ea)) ** 12 - 1) * 100 - ea) < 1e-9);
});

test("las primeras del inicio son de entidades distintas y conservan el orden", () => {
  const r = (id, entidad, valor) => ({ id, nombre: id, entidad, valor });
  const lista = [r("a", "Uno", 1), r("b", "Uno", 1), r("c", "Dos", 2), r("d", undefined, 3), r("e", "Tres", 4)];
  assert.deepEqual(unaPorEntidad(lista).map((x) => x.id), ["a", "c", "d"]);
  assert.deepEqual(unaPorEntidad(lista.slice(0, 2)).map((x) => x.id), ["a"]);
});

test("el ahorro usa las mismas fórmulas que el ranking y entiende la tasa como se escriba", () => {
  const t = (tasa, periodo = "anio") => tasaAnual({ tasa, periodo, manejo: 0 });
  assert.equal(t("26,5"), 26.5); assert.equal(t(" 26.5 % "), 26.5); assert.equal(t(""), null);
  assert.ok(Math.abs(t("2", "mes") - 26.824179) < 1e-5);
  for (const mala of ["0", "-3", "abc", "2,1,3", "150"]) assert.ok(Number.isNaN(t(mala)), mala);
  const compra = { monto: 1e6, plazo: 12, franquicia: "todas" };
  assert.equal(cifraMia("tarjetas", compra, 28, 20000), interesCompra(1e6, 28, 12) + 240000);
  assert.equal(cifraMia("libre-inversion", compra, 20), cuotaFija(1e6, 20, 12));
  assert.equal(cifraMia("cdt", compra, 10), rendimientoCdt(1e6, 10, 12));
  assert.deepEqual(cambioMio("tarjetas", 300000, 100000, 12), { mejora: true, texto: "Ahorrarías $200.000" });
  assert.deepEqual(cambioMio("tarjetas", 100000, 300000, 12), { mejora: false, texto: "Pagarías $200.000 más" });
  assert.deepEqual(cambioMio("cdt", 100000, 120000, 180), { mejora: true, texto: "Ganarías $20.000 más" });
  assert.equal(cambioMio("libre-inversion", 50000, 40000, 12).texto, "Ahorrarías $10.000 al mes, $120.000 en total");
  assert.equal(cambioMio("cdt", 5, 5.4, 180).mejora, false);
});
