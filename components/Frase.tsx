"use client";

import { pesos } from "@/lib/formato";
import type { Producto } from "@/lib/productos";
import type { Consulta } from "@/lib/tipos";
import Cifra from "./Cifra";

/** Paradas del deslizador: cifras redondas de $100.000 a $100 millones. */
const PARADAS = [1e5, 1e6, 1e7].flatMap((d) => [1, 1.5, 2, 3, 4, 5, 6, 8].map((n) => n * d)).concat(1e8);
const paradaCercana = (monto: number) =>
  PARADAS.reduce((mejor, p, i) => (Math.abs(p - monto) < Math.abs(PARADAS[mejor] - monto) ? i : mejor), 0);

/** La consulta como una frase que se edita. */
export default function Frase({ producto, consulta, cambiar, palanca }: { palanca?: boolean; producto: Producto; consulta: Consulta; cambiar: (c: Consulta) => void }) {
  return (
    <div className="consulta">
      <p className="frase">
        {producto.frase.antes}{" "}
        <label className="hueco">
          <span className="oculto">Monto en pesos</span>
          <span aria-hidden="true">$</span>
          <Cifra valor={consulta.monto} vacio="0" cambiar={(monto) => cambiar({ ...consulta, monto })} />
        </label>{" "}
        {producto.frase.medio}{" "}
        <label className="hueco">
          <span className="oculto">Plazo</span>
          <select value={consulta.plazo} onChange={(ev) => cambiar({ ...consulta, plazo: Number(ev.target.value) })}>
            {producto.plazos.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
        </label>
      </p>
      {palanca ? <input
        className="palanca" type="range" min={0} max={PARADAS.length - 1} aria-label="Ajustar el monto" aria-valuetext={pesos(consulta.monto)}
        value={paradaCercana(consulta.monto)} onChange={(ev) => cambiar({ ...consulta, monto: PARADAS[Number(ev.target.value)] })}
      /> : null}
      {producto.definicion ? <p className="ayuda">{producto.definicion}</p> : null}
    </div>
  );
}
