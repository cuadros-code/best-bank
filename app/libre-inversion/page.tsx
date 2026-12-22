import type { Metadata } from "next";
import PaginaProducto from "@/components/PaginaProducto";

export const metadata: Metadata = {
  title: "Préstamos de libre inversión en Colombia",
  description: "Compara la cuota mensual y los intereses de los préstamos de libre inversión en Colombia.",
};

export default function Pagina() {
  return <PaginaProducto id="libre-inversion" />;
}
