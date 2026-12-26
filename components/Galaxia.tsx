"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { escribir } from "@/lib/enlace";
import { coincide, pesos } from "@/lib/formato";
import { anillos, trazar } from "@/lib/mapa";
import { clasificar, nombreCompleto, ORDEN, PRODUCTOS, subtitulo, titulo, type Puesto } from "@/lib/productos";
import type { Datos, ProductoId } from "@/lib/tipos";
import Aviso from "./Aviso";
import Contador from "./Contador";
import Escena, { type Pieza } from "./Escena";
import Frase from "./Frase";
import Tasas from "./Tasas";
import { useVista } from "./usarVista";

const NECESIDAD: Record<ProductoId, string> = { cdt: "CDT", tarjetas: "Tarjeta", "libre-inversion": "Préstamo" };
const HALLADOS = 5;

export default function Galaxia({ datos }: { datos: Record<ProductoId, Datos> }) {
  const { id, elegir, vista, cambiar } = useVista();
  const [senalado, setSenalado] = useState<{ id: string; x: number; y: number } | null>(null);
  const [abierta, setAbierta] = useState(false); // la lista de la búsqueda
  const ficha = useRef<HTMLElement>(null), buscador = useRef<HTMLInputElement>(null);
  const consulta = useDeferredValue(vista.consulta), texto = useDeferredValue(vista.q.trim());

  const producto = PRODUCTOS[id], criterio = producto.criterios[0];
  const { lista } = useMemo(() => clasificar(consulta.monto ? producto.calcular(datos[id], consulta) : [], criterio), [producto, datos, id, consulta, criterio]);
  const { puntos, cortes, radios } = useMemo(() => {
    const cortes = anillos(lista), t = trazar(lista.length, cortes);
    return { cortes, radios: t.radios, puntos: lista.map((r, i) => ({ r, ...t.puntos[i] })) };
  }, [lista]);

  const hallados = useMemo(() => (texto ? lista.filter((r) => coincide(`${r.nombre} ${r.entidad ?? ""}`, texto)) : []), [lista, texto]);
  const piezas = useMemo(() => {
    const vivos = new Set(hallados.map((r) => r.id));
    return puntos.map(({ r, ...p }, i): Pieza => ({ id: r.id, ...p, brillo: texto ? (vivos.has(r.id) ? 2 : 0) : i < 3 ? 2 : 1 }));
  }, [puntos, hallados, texto]);
  const mejor = lista[0];
  const elegida = lista.find((r) => r.id === vista.ver);
  const actual = elegida ?? mejor;
  const foco = senalado && lista.find((r) => r.id === senalado.id);
  const margen = mejor?.margen ?? 0;
  const vecinas = mejor ? lista.filter((r) => r !== mejor && Math.abs(r.valor - mejor.valor) <= margen) : [];
  const cerca = vecinas.length, lejos = cerca ? Math.abs(vecinas[cerca - 1].valor - mejor.valor) : 0;
  const lugar = actual ? lista.indexOf(actual) : -1;

  const ver = (r: string) => { cambiar({ ver: r === mejor?.id ? "" : r }); setSenalado(null); setAbierta(false); };
  const llevar = (r: string) => { ver(r); ficha.current?.focus({ preventScroll: true }); ficha.current?.scrollIntoView({ block: "nearest" }); };

  useEffect(() => {
    if (!senalado) return;
    const cerrar = (ev: KeyboardEvent) => { if (ev.key === "Escape") setSenalado(null); };
    addEventListener("keydown", cerrar);
    return () => removeEventListener("keydown", cerrar);
  }, [senalado]);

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
        <Frase producto={producto} consulta={vista.consulta} cambiar={(c) => cambiar({ consulta: c })} palanca />

        <section className="ficha" ref={ficha} tabIndex={-1} aria-label="Resultado">
          {actual ? (
            <>
              <p className="lugar">{elegida && elegida !== mejor ? `Puesto ${elegida.puesto} de ${lista.length}` : producto.mejor}</p>
              <h2>{titulo(actual)}{subtitulo(actual) ? <> <span>{subtitulo(actual)}</span></> : null}</h2>
              <p className="monto"><span>{producto.cifra}</span><b><Contador valor={actual.valor} formato={criterio.formato} /></b></p>
              {actual.tasa !== undefined ? <Tasas nombre={producto.tasa} ea={actual.tasa} /> : null}
              <p className="motivo">{actual.motivo}</p>
              {veredicto(actual) ? <p className="motivo">{veredicto(actual)}</p> : null}
              {actual.solo ? <p className="motivo"><b>Solo para {actual.solo}.</b></p> : null}
              {actual.nota ? <p className="motivo">{actual.nota}</p> : null}
              <div className="acciones">
                <Link href={duelo || `/${id}/${escribir(id, { ...vista, ver: "", q: "" })}`} className="boton">{duelo ? "Comparar con la primera" : `Comparar ${producto.unidad}`}</Link>
                {actual.fuenteRequisitos ?? actual.sitio ? <a className="boton hueca" href={actual.fuenteRequisitos ?? actual.sitio}>Ir a {titulo(actual)}</a> : null}
              </div>
              <p className="ayuda">{producto.aviso(consulta)}</p>
              {actual === mejor && lista.length > 1 ? (
                <ol className="siguientes" aria-label="Las siguientes">
                  {lista.slice(1, 4).map((r) => <li key={r.id}><button type="button" onClick={() => llevar(r.id)}><span>{nombreCompleto(r)}</span><b>{criterio.formato(r.valor)}</b></button></li>)}
                </ol>
              ) : null}
              <div className="pasos">
                <button type="button" aria-disabled={lugar <= 0} onClick={() => { if (lugar > 0) ver(lista[lugar - 1].id); }}>Anterior</button>
                <button type="button" aria-disabled={lugar + 1 >= lista.length} onClick={() => { if (lugar + 1 < lista.length) ver(lista[lugar + 1].id); }}>Siguiente</button>
                {otra ? <button type="button" onClick={() => llevar(mejor.id)}>Volver a la primera</button> : null}
              </div>
            </>
          ) : <p className="lugar">Escribe un monto para ver el resultado.</p>}
        </section>
        <Aviso texto={actual ? `${nombreCompleto(actual)}: ${producto.cifra.toLowerCase()}, ${criterio.formato(actual.valor)}.` : ""} />
      </div>

      <div className="cielo">
        <search
          tabIndex={-1} // Safari no enfoca los botones al pulsarlos: así el foco no sale del buscador.
          onKeyDown={(ev) => { if (ev.key === "Escape" && abierta) { ev.preventDefault(); setAbierta(false); buscador.current?.focus(); } }}
          onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) setAbierta(false); }}
        >
          <label htmlFor="buscar">{id === "tarjetas" ? "¿Ya tienes una? Búscala y compárala" : "Busca tu entidad y compárala"}</label>
          <input ref={buscador} id="buscar" type="search" onFocus={() => setAbierta(true)} autoComplete="off" placeholder={id === "tarjetas" ? "Visa Oro Bancolombia" : "Bancolombia"} value={vista.q} onChange={(e) => { cambiar({ q: e.target.value }); setSenalado(null); setAbierta(true); }} />
          {texto && abierta && lista.length ? (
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
        <Aviso texto={!texto || !abierta ? "" : hallados.length ? `${hallados.length} ${hallados.length === 1 ? "resultado" : "resultados"}.` : "Nada coincide con la búsqueda."} />

        <div className="escenario">
          <Escena id={id} piezas={piezas} cortes={cortes} radios={radios} signo={producto.signo} elegida={otra ? elegida.id : undefined} senalar={setSenalado} elegir={ver} />
          {actual ? (
            <div className="objeto" data-forma={id} aria-hidden="true">
              {/* Neutral mientras nadie elija: el objeto más vistoso no debe empujar hacia un banco. */}
              {otra ? (
                <div key={actual.id} className="cara">
                  <span>N.º {actual.puesto}</span>
                  <b>{titulo(actual)}</b>
                  {subtitulo(actual) ? <span>{subtitulo(actual)}</span> : null}
                </div>
              ) : (
                <div key={id} className="cara">
                  <b>{producto.objeto}</b>
                  <span>{lista.length} opciones para comparar</span>
                </div>
              )}
            </div>
          ) : null}
          {foco ? (
            <p className="rotulo" aria-hidden="true" data-lado={senalado.x > 0.5 ? "izquierda" : undefined} style={{ left: `${senalado.x * 100}%`, top: `${senalado.y * 100}%` }}>
              <b>{titulo(foco)}</b>{subtitulo(foco) ? <span>{subtitulo(foco)}</span> : null}
              <span>{criterio.formato(foco.valor)}</span>
            </p>
          ) : null}
          <p className="leyenda">{producto.mapa}</p>
        </div>
        <p className="oculto" id="mapa-texto">{lista.length} opciones ordenadas de mejor a peor. {cortes.map((c) => `${c.dentro} están a menos de ${pesos(c.tope)} de la primera.`).join(" ")} Usa Anterior y Siguiente para recorrerlas, o abre la lista completa.</p>
      </div>
    </main>
  );
}
