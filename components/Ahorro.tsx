"use client";

import { tasaAnual, type Mio } from "@/lib/ahorro";
import { pesos } from "@/lib/formato";
import type { Consulta, ProductoId } from "@/lib/tipos";
import Cifra from "./Cifra";

const TEXTOS: Record<ProductoId, { boton: string; antes: string; resultado: string; nota: string }> = {
  cdt: {
    boton: "¿Ya tienes un CDT? Mira cuánto más ganarías", antes: "Mi CDT paga", resultado: "Con el tuyo ganarías",
    nota: "Un CDT normalmente no se puede retirar antes de su fecha: usa esta comparación para cuando se venza.",
  },
  tarjetas: {
    boton: "¿Ya tienes tarjeta? Mira cuánto ahorrarías", antes: "Mi tarjeta cobra", resultado: "Con la tuya pagarías",
    nota: "Es para una compra nueva; no incluye lo que ya debes.",
  },
  "libre-inversion": {
    boton: "¿Ya tienes un préstamo? Mira cuánto ahorrarías", antes: "Mi préstamo cobra", resultado: "Con el tuyo pagarías",
    nota: "Arriba, pon lo que aún debes y los meses que te faltan. Antes de pasarlo a otro banco, pregunta por seguros y otros costos.",
  },
};

/** Compara con lo que la persona ya tiene. Lo que escribe no sale de la página. */
export default function Ahorro({ id, consulta, mio, cambiar, mia, abierto, abrir }: { id: ProductoId; consulta: Consulta; mio: Mio; cambiar: (m: Mio) => void; mia: number | null; abierto: boolean; abrir: (a: boolean) => void }) {
  const t = TEXTOS[id], ea = tasaAnual(mio), mala = ea !== null && Number.isNaN(ea);
  // Las tasas de crédito rondan el 2 % al mes: una anual tan baja suele ser la mensual.
  const confusa = id !== "cdt" && mio.periodo === "anio" && ea !== null && ea < 5;
  return (
    <div className="ahorro">
      <button type="button" className="enlace" aria-expanded={abierto} aria-controls="ahorro" onClick={() => abrir(!abierto)}>{t.boton}</button>
      <div id="ahorro" hidden={!abierto}>
        <p className="frase">
          {t.antes}{" "}
          <label className="hueco">
            <span className="oculto">Tu tasa, en porcentaje</span>
            <input type="text" inputMode="decimal" autoComplete="off" size={5} maxLength={6} placeholder={id === "cdt" ? "10" : mio.periodo === "mes" ? "2,1" : "28"} value={mio.tasa} aria-invalid={mala || undefined} aria-describedby="ahorro-nota" onChange={(ev) => cambiar({ ...mio, tasa: ev.target.value })} />
            <span aria-hidden="true">%</span>
          </label>{" "}
          <label className="hueco">
            <span className="oculto">La tasa es</span>
            <select value={mio.periodo} onChange={(ev) => cambiar({ ...mio, periodo: ev.target.value as Mio["periodo"] })}>
              <option value="anio">al año (E.A.)</option>
              <option value="mes">al mes</option>
            </select>
          </label>
          {id === "tarjetas" ? (
            <>
              {" "}y{" "}
              <label className="hueco">
                <span className="oculto">Cuota de manejo al mes, en pesos</span>
                <span aria-hidden="true">$</span>
                <Cifra valor={mio.manejo} vacio="0" cambiar={(manejo) => cambiar({ ...mio, manejo })} />
              </label>{" "}
              de cuota de manejo al mes
            </>
          ) : null}
        </p>
        <p className="ayuda" id="ahorro-nota">
          {mala ? "Escribe una tasa mayor que 0, por ejemplo 26,5. Al año, el máximo es 100 %." : confusa ? "Esa tasa es muy baja para un año. Si es la del mes, cambia “al año” por “al mes”." : `${mia === null ? "La encuentras en tu extracto o en la app de tu banco. " : ""}${t.nota}${id === "tarjetas" && consulta.plazo === 1 ? " A una cuota suponemos que la tuya no cobra intereses." : ""} No guardamos lo que escribes.`}
        </p>
        {mia !== null ? <p className="ahorro-mia">{t.resultado} <b>{pesos(mia)}</b>{id === "libre-inversion" ? " al mes" : id === "tarjetas" ? " además de la compra" : ", antes de impuestos"}.</p> : null}
      </div>
    </div>
  );
}
