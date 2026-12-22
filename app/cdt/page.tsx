import type { Metadata } from "next";
import PaginaProducto from "@/components/PaginaProducto";

export const metadata: Metadata = {
  title: "Mejores CDT en Colombia",
  description: "Compara cuánto paga cada entidad por tu CDT según el monto y el plazo, con datos de la Superintendencia Financiera.",
};

export default function Pagina() {
  return <PaginaProducto id="cdt" />;
}
