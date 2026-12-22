import cdt from "@/data/cdt.json";
import libre from "@/data/libre-inversion.json";
import catalogo from "@/data/tarjetas-catalogo.json";
import requisitos from "@/data/requisitos-tarjetas.json";
import tarjetas from "@/data/tarjetas.json";
import type { Datos, ProductoId } from "./tipos";

export const DATOS = { cdt, tarjetas: { ...tarjetas, catalogo, requisitos }, "libre-inversion": libre } as unknown as Record<ProductoId, Datos>;
