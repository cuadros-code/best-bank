import cdt from "@/data/cdt.json";
import libre from "@/data/libre-inversion.json";
import catalogo from "@/data/tarjetas-catalogo.json";
import requisitos from "@/data/requisitos-tarjetas.json";
import sitios from "@/data/sitios.json";
import tarjetas from "@/data/tarjetas.json";
import type { Datos, ProductoId } from "./tipos";

export const DATOS = {
  cdt: { ...cdt, sitios }, tarjetas: { ...tarjetas, catalogo, requisitos, sitios }, "libre-inversion": { ...libre, sitios },
} as unknown as Record<ProductoId, Datos>;
