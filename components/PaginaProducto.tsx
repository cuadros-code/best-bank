import Link from "next/link";
import { DATOS } from "@/lib/datos";
import { fecha } from "@/lib/formato";
import { ORDEN, PRODUCTOS } from "@/lib/productos";
import type { ProductoId } from "@/lib/tipos";
import Comparador from "./Comparador";

export default function PaginaProducto({ id }: { id: ProductoId }) {
  const datos = DATOS[id];
  return (
    <main className="listado" data-producto={id}>
      <nav className="pestanas" aria-label="Productos">
        {ORDEN.map((p) => <Link key={p} href={`/${p}/`} aria-current={p === id ? "page" : undefined}>{PRODUCTOS[p].corto}</Link>)}
      </nav>
      <div className="encabezado">
        <h1>{PRODUCTOS[id].titulo}</h1>
        <p>
          {datos.catalogo ? `Cuotas de manejo revisadas el ${fecha(datos.catalogo.revisado)}. Tasas al ${fecha(datos.corte)}. ` : datos.desde ? `Datos del ${fecha(datos.desde)} al ${fecha(datos.corte)}. ` : `Tarifas vigentes al ${fecha(datos.corte)}. `}
          <a href={datos.fuente}>{datos.catalogo ? "Fuente de las tasas: Superintendencia Financiera" : "Fuente: Superintendencia Financiera"}</a>
        </p>
      </div>
      <Comparador id={id} datos={datos} />
    </main>
  );
}
