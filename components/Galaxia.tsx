"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { coincide } from "@/lib/formato";
import { clasificar, ORDEN, PRODUCTOS, type Puesto } from "@/lib/productos";
import type { Datos, ProductoId } from "@/lib/tipos";
import Frase from "./Frase";

const LADO = 1000, CENTRO = LADO / 2, HUECO = 105, BORDE = 470;
const ANGULO = Math.PI * (3 - Math.sqrt(5)); // ángulo áureo: reparte los puntos como un girasol
const n1 = (n: number) => Math.round(n * 10) / 10;

/** Posición por puesto: el primero queda junto al centro y el último en el borde. */
function ubicar(i: number, total: number) {
  const r = Math.sqrt(HUECO ** 2 + ((i + 0.5) / total) * (BORDE ** 2 - HUECO ** 2));
  const separacion = Math.sqrt((Math.PI * (BORDE ** 2 - HUECO ** 2)) / total);
  const a = i * ANGULO - Math.PI / 3;
  return { x: n1(CENTRO + r * Math.cos(a)), y: n1(CENTRO + r * Math.sin(a)), radio: n1(Math.min(separacion * (0.46 - 0.3 * (i / total)), 46)) };
}

export default function Galaxia({ datos }: { datos: Record<ProductoId, Datos> }) {
  const [id, setId] = useState<ProductoId>("tarjetas");
  const [consultas, setConsultas] = useState(() => Object.fromEntries(ORDEN.map((p) => [p, PRODUCTOS[p].inicial])) as Record<ProductoId, (typeof PRODUCTOS)[ProductoId]["inicial"]>);
  const [busqueda, setBusqueda] = useState("");
  const [senalado, setSenalado] = useState<number | null>(null);
  const texto = useDeferredValue(busqueda.trim());

  const producto = PRODUCTOS[id], consulta = consultas[id], criterio = producto.criterios[0];
  const { lista } = useMemo(() => clasificar(producto.calcular(datos[id], consulta), criterio), [producto, datos, id, consulta, criterio]);
  const puntos = useMemo(() => lista.map((r, i) => ({ r, ...ubicar(i, lista.length) })), [lista]);

  const encaja = (r: Puesto) => !texto || coincide(`${r.nombre} ${r.entidad ?? ""}`, texto);
  const hallados = lista.filter(encaja);
  const [primero, ...resto] = hallados.slice(0, 4);
  const foco = senalado === null ? undefined : puntos[senalado];
  const destino = `/${id}/?${new URLSearchParams({ monto: String(consulta.monto), plazo: String(consulta.plazo), ...(texto ? { q: texto } : {}) })}`;

  const senalar = (ev: React.PointerEvent<SVGSVGElement>) => {
    const caja = ev.currentTarget.getBoundingClientRect();
    const x = ((ev.clientX - caja.left) / caja.width) * LADO, y = ((ev.clientY - caja.top) / caja.height) * LADO;
    let cual: number | null = null, menor = 45;
    puntos.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.y - y) - p.radio;
      if (d < menor && encaja(p.r)) { menor = d; cual = i; }
    });
    setSenalado(cual);
  };

  return (
    <main className="galaxia" data-producto={id}>
      <div className="pestanas" role="group" aria-label="Qué quieres comparar">
        {ORDEN.map((p) => <button key={p} type="button" aria-pressed={p === id} onClick={() => { setId(p); setSenalado(null); }}>{PRODUCTOS[p].corto}</button>)}
      </div>

      <div className="mando">
        <Frase producto={producto} consulta={consulta} cambiar={(c) => { setConsultas((t) => ({ ...t, [id]: c })); setSenalado(null); }} />

        <div className="respuesta" aria-live="polite">
          {primero ? (
            <>
              <p>{texto ? `Lo mejor con “${texto}”, puesto ${primero.puesto} de ${lista.length}` : "Lo que más te conviene"}</p>
              <h2 style={{ "--largo": Math.max(...primero.nombre.split(/[\s-]/).map((p) => p.length)) } as React.CSSProperties}>{primero.nombre}{primero.entidad && !primero.entidad.includes(primero.nombre) ? <span>{primero.entidad}</span> : null}</h2>
              <p className="monto"><span>{producto.verbo}</span> {criterio.formato(primero.valor)}</p>
              {resto.length ? (
                <ol>
                  {resto.map((r) => <li key={r.id}><span>{r.nombre}{r.entidad ? `, ${r.entidad}` : ""}</span><b>{criterio.formato(r.valor)}</b></li>)}
                </ol>
              ) : null}
              <Link href={destino} className="boton">Ver {hallados.length === 1 ? "el detalle" : `las ${hallados.length} opciones`}</Link>
            </>
          ) : <p>No hay nada con “{texto}”. Prueba con el nombre corto del banco.</p>}
        </div>
      </div>

      <div className="cielo">
        <h1>Mientras más cerca de ti, más te conviene</h1>
        <div className="mapa">
          <svg viewBox={`0 0 ${LADO} ${LADO}`} onPointerMove={senalar} onPointerDown={senalar} onPointerLeave={(ev) => { if (ev.pointerType === "mouse") setSenalado(null); }} aria-hidden="true">
            {foco ? <line x1={CENTRO} y1={CENTRO} x2={foco.x} y2={foco.y} /> : null}
            {puntos.map((p, i) => {
              const dentro = encaja(p.r);
              return (
                <g key={p.r.id} style={{ transform: `translate(${p.x}px, ${p.y}px)` }} className={!dentro ? "fuera" : i < 3 && !texto ? "podio" : texto ? "hallado" : undefined}>
                  <circle r={dentro && texto ? Math.max(p.radio, 13) : p.radio} className={foco === p ? "foco" : undefined} />
                </g>
              );
            })}
            <circle className="tu" cx={CENTRO} cy={CENTRO} r="74" />
            <text x={CENTRO} y={CENTRO}>Tú</text>
          </svg>
          {foco ? (
            <p className="rotulo" data-lado={foco.x > 560 ? "izquierda" : undefined} style={{ left: `${foco.x / 10}%`, top: `${foco.y / 10}%` }}>
              <b>{foco.r.nombre}</b>{foco.r.entidad ? <span>{foco.r.entidad}</span> : null}
              <span>{criterio.formato(foco.r.valor)}, puesto {foco.r.puesto}</span>
            </p>
          ) : null}
        </div>
        <search>
          <label htmlFor="buscar" className="oculto">Busca tu banco o tarjeta</label>
          <input id="buscar" type="search" autoComplete="off" placeholder="¿Dónde está tu banco?" value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setSenalado(null); }} />
        </search>
      </div>
    </main>
  );
}
