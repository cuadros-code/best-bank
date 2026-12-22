// Catálogo canónico: une los nombres distintos que usa cada fuente de la SFC.
// codigo = "<tipo_entidad>-<codigo_entidad>" en datos.gov.co; excel = nombre en el archivo trimestral.
const T = { 1: "banco", 2: "corporacion", 4: "financiamiento", 32: "cooperativa" };
const filas = [
  ["1-1", "Banco de Bogotá", "Banco de Bogotá"],
  ["1-2", "Banco Popular", "Banco Popular"],
  ["1-6", "Itaú", "Itau"],
  ["1-7", "Bancolombia", "Bancolombia"],
  ["1-12", "GNB Sudameris", "GNB Sudameris"],
  ["1-13", "BBVA", "BBVA"],
  ["1-23", "Banco de Occidente", "Banco de Occidente"],
  ["1-30", "Banco Caja Social", "Banco Caja Social"],
  ["1-39", "Davivienda", "Banco Davivienda"],
  ["1-42", "Davibank", "Davibank"],
  ["1-43", "Banco Agrario", "Banco Agrario de Colombia"],
  ["1-49", "AV Villas", "Banco Av Villas"],
  ["1-51", "Ban100", "BAN100"],
  ["1-52", "Bancamía", "Bancamia"],
  ["1-53", "Banco W", "Banco W"],
  ["1-54", "Bancoomeva", "Bancoomeva"],
  ["1-55", "Banco Finandina", "Finandina"],
  ["1-56", "Banco Falabella", "Banco Falabella"],
  ["1-57", "Banco Pichincha", "Banco Pichincha"],
  ["1-58", "Coopcentral", "Banco Coopcentral"],
  ["1-59", "Banco Santander", "Banco Santander"],
  ["1-60", "Banco Mundo Mujer", "Banco Mundo Mujer"],
  ["1-62", "Mibanco", "Mibanco"],
  ["1-63", "Banco Serfinanza", "Serfinanza"],
  ["1-65", "Lulo Bank", "Lulo Bank"],
  ["1-66", "BTG Pactual", "BTG Pactual"],
  ["1-67", "Banco Unión", "Banco Unión"],
  ["1-68", "Banco Contactar", "Banco Contactar"],
  ["2-11", "Corficolombiana", "Corficolombiana"],
  ["4-26", "Tuya", "Tuya"],
  ["4-31", "GM Financial", "GM Financial"],
  ["4-46", "Coltefinanciera", "Coltefinanciera"],
  ["4-108", "Iris", "Iris"],
  ["4-117", "Credifamilia", "Credifamilia"],
  ["4-118", "Crezcamos", "Crezcamos"],
  ["4-120", "La Hipotecaria", "La Hipotecaria"],
  ["4-121", "Financiera Juriscoop", "Financiera Juriscoop"],
  ["4-122", "RCI Colombia", "RCI Colombia"],
  ["4-124", "RappiPay", "Rappipay"],
  ["4-127", "Bold", "Bold"],
  ["4-128", "Nu", "NuBank"],
  ["4-129", "KOA", "KOA"],
  ["4-130", "Nequi", "Nequi"],
  ["4-132", "Plata", "Plata"],
  ["32-1", "Cooperativa Financiera de Antioquia", "CFA"],
  ["32-2", "JFK Cooperativa Financiera", "JFK"],
  ["32-4", "Cotrafa", "Cotrafa"],
  ["32-5", "Confiar", "Confiar"],
];

export const clave = (s) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const ficha = ([codigo, nombre]) => ({ id: clave(nombre), nombre, tipo: T[codigo.split("-")[0]] });
const porCodigo = new Map(filas.map((f) => [f[0], ficha(f)]));
const porExcel = new Map(filas.map((f) => [clave(f[2]), ficha(f)]));

// Citibank solo reporta tarjetas corporativas: su cuota de $0 falsearía el ranking para personas.
const OMITIR_EXCEL = new Set(["citibank", "citibank-colombia"]);

export function entidadPorCodigo(tipo, codigo, nombre, avisos) {
  if (!T[tipo]) return null; // banca de segundo piso (Findeter, etc.)
  const e = porCodigo.get(`${tipo}-${codigo}`);
  if (e) return e;
  avisos.add(`Entidad nueva sin catalogar: ${tipo}-${codigo} ${nombre}`);
  return { id: clave(nombre), nombre: nombre.trim(), tipo: T[tipo] };
}

export function entidadPorExcel(nombre, avisos) {
  const k = clave(nombre);
  if (OMITIR_EXCEL.has(k)) return null;
  const e = porExcel.get(k);
  if (e) return e;
  avisos.add(`Entidad del Excel sin catalogar: ${nombre}`);
  return { id: k, nombre: nombre.trim(), tipo: "banco" };
}
