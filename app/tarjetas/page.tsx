import type { Metadata } from "next";
import PaginaProducto from "@/components/PaginaProducto";

export const metadata: Metadata = {
  title: "Tarjetas de crédito en Colombia: tasas y cuotas de manejo",
  description: "Compara tasa de interés, cuota de manejo y costo total de las tarjetas de crédito en Colombia.",
};

export default function Pagina() {
  return <PaginaProducto id="tarjetas" />;
}
