import type { Metadata } from "next";
import { DATOS } from "@/lib/datos";
import { fecha } from "@/lib/formato";
import { ORDEN, PRODUCTOS } from "@/lib/productos";

export const metadata: Metadata = {
  title: "Cómo calculamos",
  description: "Fuentes, fórmulas y límites de los datos que usa Best Bank.",
};

export default function Metodologia() {
  return (
    <main className="texto">
      <h1>Cómo calculamos</h1>
      <p>Las cifras salen de publicaciones oficiales de la Superintendencia Financiera de Colombia y, para las cuotas de manejo, del tarifario de cada banco. Ninguna entidad paga por aparecer ni por subir en el ranking.</p>
      <h2>Fuentes y fechas</h2>
      <ul>{ORDEN.map((id) => <li key={id}><a href={DATOS[id].fuente}>{PRODUCTOS[id].nombre}</a>: datos al {fecha(DATOS[id].corte)}</li>)}</ul>
      <h2>CDT</h2>
      <p>Usamos la tasa efectiva anual promedio, ponderada por monto, de los CDT abiertos en los últimos siete días de datos. La ganancia supone que recibes los intereses al vencimiento y no descuenta impuestos. Para 18 meses usamos la tasa de los plazos superiores a 360 días.</p>
      <h2>Tarjetas de crédito</h2>
      <p>Cada tarjeta es un producto aparte. Su cuota de manejo viene del tarifario oficial del banco, que revisamos a mano: la última vez fue el {fecha(DATOS.tarjetas.catalogo!.revisado)}. En el detalle de cada tarjeta está el enlace a su fuente. No incluimos tarjetas amparadas ni empresariales.</p>
      <p>Los bancos no publican una tasa por tarjeta. Usamos la tasa máxima que cada entidad reporta por trimestre a la Superintendencia, salvo que la tarjeta publique la suya. El costo suma los intereses de la compra, con abonos iguales a capital, y la cuota de manejo de esos meses, menos los meses gratis para clientes nuevos. A una cuota suponemos que no hay intereses. No descuenta exoneraciones por compras mínimas, ni incluye seguros ni avances.</p>
      <p>El filtro por ingresos usa solo el mínimo que cada banco publica en su página. Menos de la mitad de las tarjetas lo tiene: las demás quedan fuera del filtro, salvo que pidas verlas. Bancolombia y Tuya publican un mínimo general, así que sus tarjetas de gama alta pueden exigir más. Cumplir el ingreso no asegura la aprobación. Lo que escribes no sale de tu navegador y se borra al cerrar la pestaña.</p>
      <h2>Libre inversión</h2>
      <p>Promediamos, ponderando por monto, las tasas de los créditos entregados a personas naturales durante cuatro semanas. La cuota es fija y no incluye seguros ni comisiones. Si una entidad entregó menos de 30 créditos a ese plazo, la mostramos fuera del ranking.</p>
      <h2>Qué no cubrimos</h2>
      <p>No aparecen las cooperativas vigiladas por la Supersolidaria ni las empresas de crédito que no vigila la Superintendencia Financiera. Best Bank no es un banco, no vende productos y no da asesoría financiera. Confirma siempre las condiciones con la entidad.</p>
    </main>
  );
}
