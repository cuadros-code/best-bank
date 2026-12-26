"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { cambioMio, cifraMia, MIO_VACIO, tasaAnual, type Mio } from "@/lib/ahorro";
import { escribir } from "@/lib/enlace";
import { coincide, pesos } from "@/lib/formato";
import { anillos, trazar } from "@/lib/mapa";
import { clasificar, nombreCompleto, ORDEN, PRODUCTOS, subtitulo, titulo, unaPorEntidad, vigencia, type Puesto } from "@/lib/productos";
import type { Datos, ProductoId } from "@/lib/tipos";
import Ahorro from "./Ahorro";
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
  const [mios, setMios] = useState<Partial<Record<ProductoId, Mio>>>({}); // lo que ya paga, por producto
  const [conMio, setConMio] = useState(false);
  const ficha = useRef<HTMLElement>(null), buscador = useRef<HTMLInputElement>(null);
  const consulta = useDeferredValue(vista.consulta), texto = useDeferredValue(vista.q.trim());

  const producto = PRODUCTOS[id], criterio = producto.criterios[0];
  const { lista } = useMemo(() => clasificar(consulta.monto ? producto.calcular(datos[id], consulta) : [], criterio), [producto, datos, id, consulta, criterio]);
  const { puntos, cortes, radios } = useMemo(() => {
    const cortes = anillos(lista), t = trazar(lista.length, cortes);
    return { cortes, radios: t.radios, puntos: lista.map((r, i) => ({ r, ...t.puntos[i] })) };
  }, [lista]);

  const trio = useMemo(() => unaPorEntidad(lista), [lista]);
  const hallados = useMemo(() => (texto ? lista.filter((r) => coincide(`${r.nombre} ${r.entidad ?? ""}`, texto)) : []), [lista, texto]);
  const piezas = useMemo(() => {
    const vivos = new Set((texto ? hallados : trio).map((r) => r.id));
    return puntos.map(({ r, ...p }): Pieza => ({ id: r.id, ...p, brillo: vivos.has(r.id) ? 2 : texto ? 0 : 1 }));
  }, [puntos, hallados, trio, texto]);
  const mejor = lista[0];
  const elegida = lista.find((r) => r.id === vista.ver);
  const foco = senalado && lista.find((r) => r.id === senalado.id);
  const margen = mejor?.margen ?? 0;
  const vecinas = mejor ? lista.filter((r) => r !== mejor && Math.abs(r.valor - mejor.valor) <= margen) : [];
  const cerca = vecinas.length, lejos = cerca ? Math.abs(vecinas[cerca - 1].valor - mejor.valor) : 0;
  const lugar = elegida ? lista.indexOf(elegida) : -1;
  const brecha = trio.length > 1 ? Math.abs(trio[trio.length - 1].valor - trio[0].valor) : 0;

  const iguales = lista.filter((r) => r.valor === mejor.valor).length - trio.length;

  /** Sin id, vuelve a las primeras. */
  const ver = (r: string) => { cambiar({ ver: r }); setSenalado(null); setAbierta(false); };
  const llevar = (r: string) => { ver(r); ficha.current?.focus({ preventScroll: true }); ficha.current?.scrollIntoView({ block: "nearest" }); };

  useEffect(() => {
    if (!senalado) return;
    const cerrar = (ev: KeyboardEvent) => { if (ev.key === "Escape") setSenalado(null); };
    addEventListener("keydown", cerrar);
    return () => removeEventListener("keydown", cerrar);
  }, [senalado]);

  const mio = mios[id] ?? MIO_VACIO, ea = tasaAnual(mio);
  const mia = conMio && consulta.monto && ea ? cifraMia(id, consulta, ea, mio.manejo) : null;
  const cambio = (r: Puesto) => {
    if (mia === null) return null;
    const { mejora, texto } = cambioMio(id, mia, r.valor, consulta.plazo);
    return <p className="cambio" data-mejora={mejora || undefined}>{texto}</p>;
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

  const otra = elegida && mejor && elegida !== mejor;
  const destino = `/${id}/${escribir(id, { ...vista, ver: "", q: texto })}`;
  const todas = `/${id}/${escribir(id, { ...vista, ver: "", q: "" })}`;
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
          {elegida ? (
            <>
              <button type="button" className="enlace volver" onClick={() => llevar("")}>Volver a las primeras</button>
              <p className="lugar">{otra ? `Puesto ${elegida.puesto} de ${lista.length}` : producto.mejor}</p>
              <h2>{titulo(elegida)}{subtitulo(elegida) ? <> <span>{subtitulo(elegida)}</span></> : null}</h2>
              <p className="monto"><span>{producto.cifra}</span><b><Contador valor={elegida.valor} formato={criterio.formato} /></b></p>
              <p className="vigencia">{vigencia(datos[id])}</p>
              {cambio(elegida)}
              {elegida.tasa !== undefined ? <Tasas nombre={producto.tasa} ea={elegida.tasa} /> : null}
              <p className="motivo">{elegida.motivo}</p>
              {veredicto(elegida) ? <p className="motivo">{veredicto(elegida)}</p> : null}
              {elegida.solo ? <p className="motivo"><b>Solo para {elegida.solo}.</b></p> : null}
              {elegida.nota ? <p className="motivo">{elegida.nota}</p> : null}
              <div className="acciones">
                <Link href={duelo || todas} className="boton">{duelo ? "Comparar con la primera" : `Comparar ${producto.unidad}`}</Link>
                {elegida.fuenteRequisitos ?? elegida.sitio ? <a className="boton hueca" href={elegida.fuenteRequisitos ?? elegida.sitio}>Ir a {titulo(elegida)}</a> : null}
              </div>
              <p className="ayuda">{producto.aviso(consulta)}</p>
              <div className="pasos">
                <button type="button" aria-disabled={lugar <= 0} onClick={() => { if (lugar > 0) ver(lista[lugar - 1].id); }}>Anterior</button>
                <button type="button" aria-disabled={lugar + 1 >= lista.length} onClick={() => { if (lugar + 1 < lista.length) ver(lista[lugar + 1].id); }}>Siguiente</button>
              </div>
            </>
          ) : mejor ? (
            <>
              <h2 className="lugar">{producto.primeras}</h2>
              <p>{producto.cifra}</p>
              <p className="vigencia">{vigencia(datos[id])}</p>
              <Ahorro id={id} consulta={consulta} mio={mio} cambiar={(m) => setMios({ ...mios, [id]: m })} mia={mia} abierto={conMio} abrir={setConMio} />
              <ol className="trio">
                {trio.map((r) => (
                  <li key={r.id}>
                    <h3><button type="button" onClick={() => llevar(r.id)}>{titulo(r)}{subtitulo(r) ? <> <span>{subtitulo(r)}</span></> : null}</button></h3>
                    <strong><Contador valor={r.valor} formato={criterio.formato} /></strong>
                    <div>
                      {cambio(r)}
                      {r.tasa !== undefined ? <Tasas nombre={producto.tasa} ea={r.tasa} /> : null}
                      <p>{r.breve ?? r.resumen}</p>
                      {r.nota ? <p>{r.nota}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
              {trio.length > 1 ? <p className="motivo">{brecha < 1 ? `Estas opciones empatan${iguales ? ` con ${iguales === 1 ? "otra" : `otras ${iguales}`}; aquí van en orden alfabético` : ""}.` : `Entre estas opciones hay ${pesos(brecha)} de diferencia${brecha <= margen ? ": casi empatan" : ""}.`} {id === "cdt" ? "Revisa el monto mínimo y el seguro de depósitos." : "Decide también por requisitos y beneficios."}</p> : null}
              <div className="acciones">
                {trio.length > 1 ? <Link href={`/${id}/${escribir(id, { ...vista, ver: "", q: "", comparar: trio.map((r) => r.id), frente: true })}`} className="boton">Comparar estas {trio.length}</Link> : null}
                <Link href={todas} className="boton hueca">Ver las {lista.length}</Link>
              </div>
              <p className="ayuda">{producto.aviso(consulta)}</p>
            </>
          ) : <p className="lugar">Escribe un monto para ver el resultado.</p>}
        </section>
        <Aviso texto={(elegida ? [elegida] : trio).map((r) => `${nombreCompleto(r)}: ${criterio.formato(r.valor)}.${mia === null ? "" : ` ${cambioMio(id, mia, r.valor, consulta.plazo).texto}.`}`).join(" ")} />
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
                  <li key={r.id}><button type="button" aria-pressed={r === elegida} onClick={() => llevar(r.id)}><span>{nombreCompleto(r)}</span><b>{criterio.formato(r.valor)}</b></button></li>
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
          {mejor ? (
            <div className="objeto" data-forma={id} aria-hidden="true">
              {/* Neutral mientras nadie elija: el objeto más vistoso no debe empujar hacia un banco. */}
              {elegida ? (
                <div key={elegida.id} className="cara">
                  <span>N.º {elegida.puesto}</span>
                  <b>{titulo(elegida)}</b>
                  {subtitulo(elegida) ? <span>{subtitulo(elegida)}</span> : null}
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
        <p className="oculto" id="mapa-texto">{lista.length} opciones ordenadas de mejor a peor. {cortes.map((c) => `${c.dentro} están a menos de ${pesos(c.tope)} de la primera.`).join(" ")} Elige una para ver su detalle, o abre la lista completa.</p>
      </div>
    </main>
  );
}
