"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { escribir } from "@/lib/enlace";
import { coincide, pesos } from "@/lib/formato";
import { CENTRO, LADO, anillos, trazar } from "@/lib/mapa";
import { clasificar, nombreCompleto, ORDEN, PRODUCTOS, subtitulo, titulo, type Puesto } from "@/lib/productos";
import { dijoIngreso } from "@/lib/requisitos";
import type { Datos, ProductoId } from "@/lib/tipos";
import Aviso from "./Aviso";
import Frase from "./Frase";
import { useVista } from "./usarVista";

const NECESIDAD: Record<ProductoId, string> = { cdt: "Un CDT", tarjetas: "Una tarjeta", "libre-inversion": "Un préstamo" };
const HALLADOS = 5;

export default function Galaxia({ datos }: { datos: Record<ProductoId, Datos> }) {
  const { id, elegir, vista, cambiar } = useVista();
  const [senalado, setSenalado] = useState<string | null>(null);
  const [abierta, setAbierta] = useState(false); // la lista de la búsqueda
  const [tocado, setTocado] = useState(false); // la ficha se abrió desde el mapa
  const ficha = useRef<HTMLElement>(null), buscador = useRef<HTMLInputElement>(null);
  const consulta = useDeferredValue(vista.consulta), texto = useDeferredValue(vista.q.trim());

  const producto = PRODUCTOS[id], criterio = producto.criterios[0];
  const { lista } = useMemo(() => clasificar(producto.calcular(datos[id], consulta), criterio), [producto, datos, id, consulta, criterio]);
  const { puntos, cortes, radios } = useMemo(() => {
    const cortes = anillos(lista), t = trazar(lista.length, cortes);
    return { cortes, radios: t.radios, puntos: lista.map((r, i) => ({ r, ...t.puntos[i] })) };
  }, [lista]);

  const conIngreso = id === "tarjetas" && dijoIngreso(consulta.ingreso);
  const admitidos = conIngreso ? lista.filter((r) => r.acceso === "si") : lista;
  const hallados = texto ? lista.filter((r) => coincide(`${r.nombre} ${r.entidad ?? ""}`, texto)) : [];
  const vivos = new Set((texto ? hallados : admitidos).map((r) => r.id));
  const mejor = admitidos[0];
  const elegida = lista.find((r) => r.id === vista.ver);
  const actual = elegida ?? mejor;
  const podio = new Set(admitidos.slice(0, 3).map((r) => r.id));
  const foco = puntos.find((p) => p.r.id === senalado);
  const marcado = elegida ? puntos.find((p) => p.r === elegida) : undefined;
  const margen = mejor?.margen ?? 0;
  const vecinas = mejor ? admitidos.filter((r) => r !== mejor && Math.abs(r.valor - mejor.valor) <= margen) : [];
  const cerca = vecinas.length, lejos = cerca ? Math.abs(vecinas[cerca - 1].valor - mejor.valor) : 0;
  const lugar = actual ? admitidos.indexOf(actual) : -1;

  const ver = (r: string) => { cambiar({ ver: r === mejor?.id ? "" : r }); setSenalado(null); setAbierta(false); setTocado(false); };
  const llevar = (r: string) => { ver(r); ficha.current?.focus({ preventScroll: true }); ficha.current?.scrollIntoView({ block: "nearest" }); };

  useEffect(() => {
    if (!senalado) return;
    const cerrar = (ev: KeyboardEvent) => { if (ev.key === "Escape") setSenalado(null); };
    addEventListener("keydown", cerrar);
    return () => removeEventListener("keydown", cerrar);
  }, [senalado]);

  const cercano = (ev: React.MouseEvent<SVGSVGElement>) => {
    const caja = ev.currentTarget.getBoundingClientRect();
    const x = ((ev.clientX - caja.left) / caja.width) * LADO, y = ((ev.clientY - caja.top) / caja.height) * LADO;
    let cual: string | null = null, menor = 45;
    for (const p of puntos) {
      const d = Math.hypot(p.x - x, p.y - y) - p.radio;
      if (d < menor && vivos.has(p.r.id)) { menor = d; cual = p.r.id; }
    }
    return cual;
  };

  const veredicto = (r: Puesto) => {
    if (!mejor || r === mejor) {
      if (!cerca) return null;
      return `${cerca === 1 ? "Otra" : `Otras ${cerca}`} ${margen ? `${cerca === 1 ? "casi empata" : "casi empatan"}: la diferencia es de hasta ${pesos(lejos)}, menos de un punto de tasa.` : `${cerca === 1 ? "empata" : "empatan"}.`} ${id === "cdt" ? "Revisa el monto mínimo y el seguro de depósitos." : "Decide por requisitos y beneficios."}`;
    }
    const d = Math.abs(r.valor - mejor.valor), otra = nombreCompleto(mejor);
    if (d < 1) return `Empata con ${otra}.`;
    if (id === "cdt") return `Ganarías ${pesos(d)} menos que con ${otra}.`;
    return `${criterio.gana === "menor" && r.valor < mejor.valor ? "Son" : "Pagarías"} ${pesos(d)} ${r.valor < mejor.valor ? "menos" : "más"}${id === "tarjetas" ? "" : " al mes"} que con ${otra}.`;
  };
  const permiso = (r: Puesto) => (!conIngreso || r.acceso === "si" ? null : r.acceso === "no" ? "Tu ingreso no alcanza el mínimo que publica el banco." : "Este banco no publica el ingreso que pide. Pregúntale antes de solicitarla.");

  const otra = elegida && mejor && elegida !== mejor;
  const destino = `/${id}/${escribir(id, { ...vista, ver: "", q: texto })}`;
  const duelo = otra ? `/${id}/${escribir(id, { ...vista, ver: "", q: "", comparar: [mejor.id, elegida.id], frente: true })}` : "";

  return (
    <main className="galaxia" id="contenido" tabIndex={-1} data-producto={id}>
      <div className="mando">
        <h1>¿Qué necesitas?</h1>
        <div className="pestanas" role="group" aria-label="Qué necesitas">
          {ORDEN.map((p) => <button key={p} type="button" aria-pressed={p === id} onClick={() => { elegir(p); setSenalado(null); }}>{NECESIDAD[p]}</button>)}
        </div>
        <a className="atajo" href="#buscar">{id === "tarjetas" ? "¿Ya tienes una? Búscala" : "Buscar en el mapa"}</a>
        <Frase producto={producto} consulta={vista.consulta} cambiar={(c) => cambiar({ consulta: c })} />

        <section className="ficha" ref={ficha} tabIndex={-1} aria-label="Resultado">
          {actual ? (
            <>
              <p className="lugar">{elegida && elegida !== mejor ? `Puesto ${elegida.puesto} de ${lista.length}` : conIngreso ? `${producto.mejor} para tu ingreso` : producto.mejor}</p>
              <h2>{titulo(actual)}{subtitulo(actual) ? <span>{subtitulo(actual)}</span> : null}</h2>
              <p className="monto"><span>{producto.cifra}</span>{criterio.formato(actual.valor)}</p>
              <p className="motivo">{actual.motivo} {veredicto(actual)}</p>
              {actual.solo ? <p className="motivo"><b>Solo para {actual.solo}.</b></p> : null}
              {permiso(actual) ? <p className="motivo"><b>{permiso(actual)}</b></p> : null}
              {actual.nota ? <p className="motivo">{actual.nota}</p> : null}
              <div className="acciones">
                <Link href={duelo || `/${id}/${escribir(id, { ...vista, ver: "", q: "" })}`} className="boton">{duelo ? "Comparar con la primera" : conIngreso ? (admitidos.length === 1 ? "Ver la que cumplo" : `Ver las ${admitidos.length} que cumplo`) : `Comparar ${producto.unidad}`}</Link>
                {actual.fuenteRequisitos ?? actual.sitio ? <a className="boton hueca" href={actual.fuenteRequisitos ?? actual.sitio}>Ir a {titulo(actual)}</a> : null}
              </div>
              <p className="ayuda">{producto.aviso(consulta)}</p>
              {actual === mejor && admitidos.length > 1 ? (
                <ol className="siguientes" aria-label="Las siguientes">
                  {admitidos.slice(1, 4).map((r) => <li key={r.id}><button type="button" onClick={() => llevar(r.id)}><span>{nombreCompleto(r)}</span><b>{criterio.formato(r.valor)}</b></button></li>)}
                </ol>
              ) : null}
              <div className="pasos">
                <button type="button" aria-disabled={lugar <= 0} onClick={() => { if (lugar > 0) ver(admitidos[lugar - 1].id); }}>Anterior</button>
                <button type="button" aria-disabled={lugar + 1 >= admitidos.length} onClick={() => { if (lugar + 1 < admitidos.length) ver(admitidos[lugar + 1].id); }}>Siguiente</button>
                {otra ? <button type="button" onClick={() => llevar(mejor.id)}>Volver a la primera</button> : null}
              </div>
            </>
          ) : (
            <div className="vacio">
              <p>Ninguna tarjeta publica un ingreso mínimo tan bajo: la mayoría pide al menos un salario mínimo.</p>
              <button type="button" className="boton hueca" onClick={() => { cambiar((v) => ({ consulta: { ...v.consulta, ingreso: 0 } })); ficha.current?.focus(); }}>Quitar mi ingreso</button>
            </div>
          )}
        </section>
        <Aviso texto={actual ? `${nombreCompleto(actual)}: ${producto.cifra.toLowerCase()}, ${criterio.formato(actual.valor)}.` : "Ninguna tarjeta admite ese ingreso."} />
      </div>

      <div className="cielo">
        <search
          tabIndex={-1} // Safari no enfoca los botones al pulsarlos: así el foco no sale del buscador.
          onKeyDown={(ev) => { if (ev.key === "Escape" && abierta) { ev.preventDefault(); setAbierta(false); buscador.current?.focus(); } }}
          onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) setAbierta(false); }}
        >
          <label htmlFor="buscar">{id === "tarjetas" ? "¿Ya tienes una? Búscala y compárala" : "Busca tu entidad y compárala"}</label>
          <input ref={buscador} id="buscar" type="search" onFocus={() => setAbierta(true)} autoComplete="off" placeholder={id === "tarjetas" ? "Visa Oro Bancolombia" : "Bancolombia"} value={vista.q} onChange={(e) => { cambiar({ q: e.target.value }); setSenalado(null); setAbierta(true); }} />
          {texto && abierta ? (
            hallados.length ? (
              <ul className="hallados">
                {hallados.slice(0, HALLADOS).map((r) => (
                  <li key={r.id}><button type="button" aria-pressed={r === actual} onClick={() => llevar(r.id)}><span>{nombreCompleto(r)}</span><b>{criterio.formato(r.valor)}</b></button></li>
                ))}
                {hallados.length > HALLADOS ? <li><Link href={destino}>Ver las {hallados.length}</Link></li> : null}
              </ul>
            ) : (
              <p className="hallados">Nada coincide con “{texto}”. Prueba con el nombre corto del banco. <button type="button" className="enlace" onClick={() => { cambiar({ q: "" }); buscador.current?.focus(); }}>Borrar la búsqueda</button></p>
            )
          ) : null}
        </search>

        <p className="leyenda" id="leyenda">{producto.mapa}</p>
        <div className="mapa">
          <svg
            viewBox={`0 0 ${LADO} ${LADO}`} role="img" aria-labelledby="leyenda" aria-describedby="mapa-texto" data-senala={foco ? "" : undefined}
            onPointerMove={(ev) => { if (ev.pointerType === "mouse") setSenalado(cercano(ev)); }} onPointerLeave={() => setSenalado(null)}
            onClick={(ev) => { const c = cercano(ev); if (c) { ver(c); setTocado(true); } }}
          >
            {radios.map((r, k) => <circle key={k} className="anillo" cx={CENTRO} cy={CENTRO} r={r} />)}
            {marcado ? <line x1={CENTRO} y1={CENTRO} x2={marcado.x} y2={marcado.y} /> : null}
            {puntos.map((p) => (
              <g key={p.r.id} style={{ transform: `translate(${p.x}px, ${p.y}px)` }} className={!vivos.has(p.r.id) ? "fuera" : texto || podio.has(p.r.id) ? "podio" : undefined}>
                <circle r={texto && vivos.has(p.r.id) ? Math.max(p.radio, 13) : p.radio} className={p === foco || p === marcado ? "foco" : undefined} />
              </g>
            ))}
            {radios.map((r, k) => <text key={k} className="tope" x={CENTRO} y={CENTRO - r}>{producto.signo}{pesos(cortes[k].tope)}</text>)}
            <circle className="tu" cx={CENTRO} cy={CENTRO} r="74" />
            <text x={CENTRO} y={CENTRO}>Tú</text>
          </svg>
          {foco ? (
            <p className="rotulo" data-lado={foco.x > 500 ? "izquierda" : undefined} style={{ left: `${foco.x / 10}%`, top: `${foco.y / 10}%` }}>
              <b>{titulo(foco.r)}</b>{subtitulo(foco.r) ? <span>{subtitulo(foco.r)}</span> : null}
              <span>{criterio.formato(foco.r.valor)}</span>
            </p>
          ) : null}
        </div>
        {marcado && tocado ? (
          <p className="tocado"><span><b>{titulo(marcado.r)}</b>{subtitulo(marcado.r) ? `, ${subtitulo(marcado.r)}` : ""}<br />{criterio.formato(marcado.r.valor)}</span><button type="button" className="boton" onClick={() => llevar(marcado.r.id)}>Ver</button></p>
        ) : null}
        <p className="oculto" id="mapa-texto">{lista.length} opciones ordenadas de mejor a peor. {cortes.map((c) => `${c.dentro} están a menos de ${pesos(c.tope)} de la primera.`).join(" ")} Usa Anterior y Siguiente para recorrerlas, o abre la lista completa.</p>
      </div>
    </main>
  );
}
