"use client";

import { numero, pesos } from "@/lib/formato";
import type { Producto } from "@/lib/productos";
import { SITUACIONES } from "./usarIngreso";
import type { Consulta, Situacion } from "@/lib/tipos";

export const MONTO_MAX = 10_000_000_000;
/** Paradas del deslizador: cifras redondas de $100.000 a $100 millones. */
const PARADAS = [1e5, 1e6, 1e7].flatMap((d) => [1, 1.5, 2, 3, 4, 5, 6, 8].map((n) => n * d)).concat(1e8);
const paradaCercana = (monto: number) =>
  PARADAS.reduce((mejor, p, i) => (Math.abs(p - monto) < Math.abs(PARADAS[mejor] - monto) ? i : mejor), 0);

/** La consulta como una frase que se edita. */
export default function Frase({ producto, consulta, cambiar }: { producto: Producto; consulta: Consulta; cambiar: (c: Consulta) => void }) {
  return (
    <div className="consulta">
      <p className="frase">
        {producto.frase.antes}{" "}
        <label className="hueco">
          <span className="oculto">Monto en pesos</span>
          <span aria-hidden="true">$</span>
          <input
            inputMode="numeric" autoComplete="off" value={consulta.monto ? numero(consulta.monto) : ""} placeholder="0"
            size={Math.max(numero(consulta.monto).length, 3)}
            onChange={(ev) => cambiar({ ...consulta, monto: Math.min(Number(ev.target.value.replace(/\D/g, "")), MONTO_MAX) })}
          />
        </label>{" "}
        {producto.frase.medio}{" "}
        <label className="hueco">
          <span className="oculto">Plazo</span>
          <select value={consulta.plazo} onChange={(ev) => cambiar({ ...consulta, plazo: Number(ev.target.value) })}>
            {producto.plazos.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
        </label>
      </p>
      <input
        className="palanca" type="range" min={0} max={PARADAS.length - 1} aria-label="Ajustar el monto" aria-valuetext={pesos(consulta.monto)}
        value={paradaCercana(consulta.monto)} onChange={(ev) => cambiar({ ...consulta, monto: PARADAS[Number(ev.target.value)] })}
      />
      {producto.id === "tarjetas" ? (
        <p className="frase ingreso">
          Gano{" "}
          <label className="hueco">
            <span className="oculto">Tu ingreso mensual en pesos, opcional</span>
            <span aria-hidden="true">$</span>
            <input
              inputMode="numeric" autoComplete="off" value={consulta.ingreso ? numero(consulta.ingreso) : ""} placeholder="¿cuánto?"
              size={consulta.ingreso ? numero(consulta.ingreso).length : 8}
              onChange={(ev) => cambiar({ ...consulta, ingreso: Math.min(Number(ev.target.value.replace(/\D/g, "")), MONTO_MAX) })}
            />
          </label>{" "}
          al mes como{" "}
          <label className="hueco">
            <span className="oculto">Tu situación laboral</span>
            <select value={consulta.situacion} onChange={(ev) => cambiar({ ...consulta, situacion: ev.target.value as Situacion })}>
              {SITUACIONES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </select>
          </label>
        </p>
      ) : null}
    </div>
  );
}
