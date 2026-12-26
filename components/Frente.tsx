"use client";

import { useEffect, useRef } from "react";
import type { Criterio, Producto, Puesto } from "@/lib/productos";
import { nombreCompleto, subtitulo, titulo } from "@/lib/productos";
import Copiar from "./Copiar";

/** Las opciones elegidas, frente a frente: primero lo que las diferencia. */
export default function Frente({ opciones, producto, criterio, aviso, cerrar, quitar }: { opciones: Puesto[]; producto: Producto; criterio: Criterio; aviso: string; cerrar: () => void; quitar: (id: string) => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialogo.current?.open) dialogo.current?.showModal(); }, []);

  const salida = useRef<HTMLButtonElement>(null);
  const sacar = (id: string) => {
    // Cerrado antes de quitar: con el diálogo abierto, nada fuera de él puede recibir el foco.
    if (opciones.length > 2) salida.current?.focus(); else dialogo.current?.close();
    quitar(id);
  };

  const orden = opciones.toSorted((a, b) => a.puesto - b.puesto), [primera] = orden;
  const detalles = orden.map((r) => new Map(r.detalles()));
  // La fecha de cada tarifa no ayuda a decidir: queda en el detalle.
  const filas = [...new Set(detalles.flatMap((d) => [...d.keys()]))].filter((k) => k !== "Tarifa").map((k) => ({ k, valores: detalles.map((d) => d.get(k) ?? "Sin información publicada") }));
  const distintas = filas.filter((f) => new Set(f.valores).size > 1), iguales = filas.filter((f) => new Set(f.valores).size === 1);

  return (
    <dialog className="frente" data-n={orden.length} ref={dialogo} onClose={cerrar} aria-labelledby="frente-titulo" style={{ "--n": orden.length } as React.CSSProperties}>
      <div className="frente-barra">
        <h2 id="frente-titulo">Frente a frente</h2>
        <button ref={salida} type="button" className="boton hueca" onClick={() => dialogo.current?.close()}>Cerrar</button>
      </div>
      <div className="columnas cabezas">
        {orden.map((r) => (
          <div key={r.id}>
            <h3>{titulo(r)}{subtitulo(r) ? <span>{subtitulo(r)}</span> : null}</h3>
            <strong>{criterio.formato(r.valor)}</strong>
            <p>{r === primera ? "La mejor de estas" : r.valor === primera.valor ? "Empata con la mejor" : criterio.distancia(Math.abs(r.valor - primera.valor))}</p>
          </div>
        ))}
      </div>
      <p className="ayuda">{criterio === producto.criterios[0] ? producto.cifra : criterio.nombre}. {aviso}</p>
      {orden.filter((r) => r.solo || r.nota).map((r) => <p key={r.id} className="ayuda ojo"><b>{nombreCompleto(r)}.</b> {r.solo ? `Solo para ${r.solo}. ` : ""}{r.nota}</p>)}
      <dl>
        {distintas.map(({ k, valores }) => (
          <div key={k} className="columnas"><dt>{k}</dt>{valores.map((v, i) => <dd key={orden[i].id}><span className="oculto de-quien">{nombreCompleto(orden[i])}: </span>{v}</dd>)}</div>
        ))}
      </dl>
      {iguales.length ? <p className="iguales">Igual en todas. {iguales.map(({ k, valores }) => `${k}: ${valores[0].replace(/\.$/, "")}.`).join(" ")}</p> : null}
      <div className="columnas salidas">
        {orden.map((r) => (
          <div key={r.id}>
            {r.fuenteRequisitos ?? r.sitio ? <a href={r.fuenteRequisitos ?? r.sitio}>Ir a {titulo(r)}</a> : null}
            <button type="button" className="enlace" onClick={() => sacar(r.id)}>Quitar<span className="oculto"> {nombreCompleto(r)}</span></button>
          </div>
        ))}
      </div>
      <Copiar />
    </dialog>
  );
}
