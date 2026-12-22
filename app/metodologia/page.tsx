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
    <main className="texto" id="contenido" tabIndex={-1}>
      <h1>Cómo calculamos</h1>
      <p>Las cifras salen de publicaciones oficiales de la Superintendencia Financiera de Colombia y, para las cuotas de manejo, del tarifario de cada banco. Ninguna entidad paga por aparecer ni por subir en el ranking.</p>
      <h2>Fuentes y fechas</h2>
      <ul>{ORDEN.map((id) => <li key={id}><a href={DATOS[id].fuente}>{PRODUCTOS[id].nombre}</a>: datos al {fecha(DATOS[id].corte)}</li>)}</ul>
      <h2>CDT</h2>
      <p>Usamos la tasa efectiva anual promedio, ponderada por monto, de los CDT abiertos en los últimos siete días de datos. La ganancia supone que recibes los intereses al vencimiento antes de impuestos; aparte mostramos lo que quedaría tras la retención habitual del 4 %. Si una entidad abrió CDT a ese plazo en menos de tres días de la semana, queda fuera del ranking. No verificamos si cada entidad tiene seguro de depósitos: confírmalo con ella o con Fogafín o Fogacoop. Para 18 meses usamos la tasa de los plazos superiores a 360 días.</p>
      <h2>Tarjetas de crédito</h2>
      <p>Cada tarjeta es un producto aparte. Su cuota de manejo viene del tarifario oficial del banco, que revisamos a mano: la última vez fue el {fecha(DATOS.tarjetas.catalogo!.revisado)}. En el detalle de cada tarjeta está el enlace a su fuente. No incluimos tarjetas amparadas ni empresariales.</p>
      <p>Los bancos no publican una tasa por tarjeta. Usamos la tasa máxima que cada entidad reporta por trimestre a la Superintendencia, salvo que la tarjeta publique la suya. El costo suma los intereses de la compra, con abonos iguales a capital, y la cuota de manejo de esos meses, menos los meses gratis para clientes nuevos. A una cuota no sumamos intereses, salvo en las tarjetas que los cobran desde el primer mes. Bancolombia lo publica para American Express Libre y Mastercard Ideal; para G-Zero, Davivienda Free, ONE Light y Cero Rollo lo informó la prensa en 2023 y falta confirmarlo con el banco. No descuenta exoneraciones por compras mínimas, ni incluye seguros ni avances.</p>
      <p>El filtro por ingresos usa solo el mínimo que cada banco publica en su página. Menos de la mitad de las tarjetas lo tiene: las demás aparecen en un grupo aparte para que le preguntes al banco. Bancolombia y Tuya publican un mínimo general, así que sus tarjetas de gama alta pueden exigir más. Cumplir el ingreso no asegura la aprobación. Lo que escribes no sale de tu navegador y se borra al cerrar la pestaña.</p>
      <h2>Libre inversión</h2>
      <p>Promediamos, ponderando por monto, las tasas de los créditos entregados a personas naturales durante cuatro semanas. La cuota es fija y no incluye seguros ni comisiones. Si una entidad entregó menos de 30 créditos a ese plazo, la mostramos fuera del ranking; entre 30 y 99, avisamos que hay pocos datos.</p>
      <h2>El mapa</h2>
      <p>Cada punto es una opción, de la mejor en el centro a la peor en el borde. Los anillos marcan cuánto se alejan de la primera. Decimos que dos opciones casi empatan cuando las separa menos de lo que cambiaría la cifra con un punto de tasa: es un criterio nuestro, porque la tasa que te ofrezcan puede variar.</p>
      <h2>Qué no cubrimos</h2>
      <p>No aparecen las cooperativas vigiladas por la Supersolidaria ni las empresas de crédito que no vigila la Superintendencia Financiera. Best Bank no es un banco, no vende productos y no da asesoría financiera. Confirma siempre las condiciones con la entidad.</p>
    </main>
  );
}
