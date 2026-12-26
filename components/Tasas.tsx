import { mensual } from "@/lib/finanzas";
import { porcentaje } from "@/lib/formato";

/** La misma tasa, al año y al mes. */
export default function Tasas({ nombre, ea }: { nombre: string; ea: number }) {
  return (
    <p className="tasas">
      <span className="tasas-nombre">{nombre}: </span>
      <span><b>{porcentaje(ea)}</b> al año (E.A.)</span><span className="oculto">, </span>
      <span><b>{porcentaje(mensual(ea) * 100)}</b> al mes</span>
    </p>
  );
}
