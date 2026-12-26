import cdt from "@/data/cdt.json";
import libre from "@/data/libre-inversion.json";
import catalogo from "@/data/tarjetas-catalogo.json";
import requisitos from "@/data/requisitos-tarjetas.json";
import sitios from "@/data/sitios.json";
import tarjetas from "@/data/tarjetas.json";
import type { Datos, ProductoId } from "./tipos";

// Los CDT se actualizan cada día hábil: su corte es la fecha más reciente que tenemos.
const comun = { sitios, hoy: cdt.corte };
export const DATOS = {
  cdt: { ...cdt, ...comun }, tarjetas: { ...tarjetas, catalogo, requisitos, ...comun }, "libre-inversion": { ...libre, ...comun },
} as unknown as Record<ProductoId, Datos>;
