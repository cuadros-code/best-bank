"use client";

import Link from "next/link";
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { escribir, MAX_COMPARAR } from "@/lib/enlace";
import { coincide } from "@/lib/formato";
import { clasificar, FRANQUICIAS, nombreCompleto, numerar, PRODUCTOS, subtitulo, titulo, type Criterio, type Puesto } from "@/lib/productos";
import { dijoIngreso } from "@/lib/requisitos";
import type { Datos, Franquicia, ProductoId, Resultado, TipoEntidad } from "@/lib/tipos";
import Aviso from "./Aviso";
import Copiar from "./Copiar";
import Franja from "./Franja";
import Frase from "./Frase";
import Frente from "./Frente";
import { useVista } from "./usarVista";

const TIPOS: [TipoEntidad | "todos", string][] = [
  ["todos", "Todas"], ["banco", "Bancos"], ["financiamiento", "Compañías de financiamiento"], ["cooperativa", "Cooperativas financieras"],
];
const NOMBRE_TIPO: Record<TipoEntidad, string> = {
  banco: "Banco", financiamiento: "Compañía de financiamiento", cooperativa: "Cooperativa financiera", corporacion: "Corporación financiera",
};
const POR_TANDA = 25;

const Fila = memo(function Fila({ r, criterio, escala, elegida, llena, alternar }: { r: Puesto; criterio: Criterio; escala: (n: number) => number; elegida: boolean; llena: boolean; alternar: (id: string) => void }) {
  const [abierta, setAbierta] = useState(false);
  const web = r.fuenteRequisitos ?? r.sitio;
  return (
    <li>
      <span className="puesto">{r.puesto}</span>
      <div className="quien">
        <h3 tabIndex={-1}>{titulo(r)}{subtitulo(r) ? <span>{subtitulo(r)}</span> : null}</h3>
        <p>{r.resumen}</p>
      </div>
      <div className="cifra">
        <strong>{criterio.formato(r.valor)}</strong>
        <span className="escala" aria-hidden="true"><i style={{ left: `${escala(r.valor)}%` }} /></span>
      </div>
      <label className="elegir">
        <input type="checkbox" checked={elegida} disabled={!elegida && llena} onChange={() => alternar(r.id)} />
        Comparar<span className="oculto"> {nombreCompleto(r)}</span>
      </label>
      <details onToggle={(ev) => setAbierta(ev.currentTarget.open)}>
        <summary>Ver detalle<span className="oculto"> de {nombreCompleto(r)}</span></summary>
        {abierta ? (
          <>
            <p>{r.motivo}</p>
            <dl>
              <div><dt>Entidad</dt><dd>{NOMBRE_TIPO[r.tipo]}, vigilada por la Superintendencia Financiera</dd></div>
              {r.detalles().map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <p className="salidas">{web ? <a href={web}>Ir a {titulo(r)}</a> : null}{r.fuente ? <a href={r.fuente}>Ver la tarifa oficial</a> : null}</p>
          </>
        ) : null}
      </details>
      {r.nota ? <p className="nota">{r.nota}</p> : null}
    </li>
  );
});

function Grupo({ nombre, texto, lista, ...fila }: { nombre: string; texto?: string; lista: Puesto[] } & Omit<React.ComponentProps<typeof Fila>, "r" | "elegida"> & { elegidas: string[]; unidad: string }) {
  const { elegidas, unidad, ...resto } = fila;
  const [tandas, setTandas] = useState(1);
  const ol = useRef<HTMLOListElement>(null), enfocar = useRef<number | null>(null);
  // Tras "Ver más", el foco sigue en la primera fila nueva.
  useEffect(() => {
    if (enfocar.current === null) return;
    ol.current?.children[enfocar.current]?.querySelector<HTMLElement>("h3")?.focus();
    enfocar.current = null;
  }, [tandas]);
  if (!lista.length) return null;
  const hasta = tandas * POR_TANDA;
  return (
    <section className="grupo">
      <h2>{nombre}</h2>
      {texto ? <p>{texto}</p> : null}
      <ol className="ranking" ref={ol}>{lista.slice(0, hasta).map((r) => <Fila key={r.id} r={r} elegida={elegidas.includes(r.id)} {...resto} />)}</ol>
      {lista.length > hasta ? <button type="button" className="boton hueca mas" onClick={() => { enfocar.current = hasta; setTandas(tandas + 1); }}>Ver más ({lista.length - hasta} {unidad})</button> : null}
    </section>
  );
}

export default function Comparador({ id, datos }: { id: ProductoId; datos: Datos }) {
  const producto = PRODUCTOS[id];
  const { vista, cambiar, cerrarFrente } = useVista(id);
  const [filtros, setFiltros] = useState(false);
  const buscador = useRef<HTMLInputElement>(null), quitarTodas = useRef<HTMLButtonElement>(null);
  const consulta = useDeferredValue(vista.consulta), texto = useDeferredValue(vista.q.trim());
  const { orden, tipo, entidad, comparar } = vista;

  const criterio = producto.criterios.find((c) => c.id === orden)!;
  const { lista, mejor, mediana, aparte } = useMemo(() => clasificar(producto.calcular(datos, consulta), criterio), [producto, datos, consulta, criterio]);
  const emisores = useMemo(() => [...new Set((datos.catalogo ? datos.entidades : []).map((e) => e.nombre))].sort((a, b) => a.localeCompare(b, "es")), [datos]);
  // Unos pocos casos extremos no deben aplastar la escala de los demás.
  const tope = lista.length ? lista[Math.floor((lista.length - 1) * 0.95)].valor : 0;
  const escala = useMemo(() => (n: number) => (tope === mejor ? 0 : Math.min(Math.round(((n - mejor) / (tope - mejor)) * 1e4) / 100, 100)), [mejor, tope]);

  const conIngreso = id === "tarjetas" && dijoIngreso(consulta.ingreso);
  const { grupos, visibles, aparteVisibles } = useMemo(() => {
    const pasa = (r: Resultado) =>
      (tipo === "todos" || r.tipo === tipo) && (entidad === "todas" || (r.entidad ?? r.nombre) === entidad) && (!texto || coincide(`${r.nombre} ${r.entidad ?? ""}`, texto));
    const visibles = lista.filter(pasa);
    // Al buscar por nombre se conserva el puesto general; al filtrar, se numera lo que queda.
    const puestos = (l: Puesto[]) => (texto ? l : numerar(l));
    const de = (a: Resultado["acceso"]) => puestos(visibles.filter((r) => r.acceso === a));
    return { visibles, aparteVisibles: aparte.filter(pasa), grupos: conIngreso ? { si: de("si"), "sin-dato": de("sin-dato"), no: texto ? de("no") : [] } : { si: puestos(visibles), "sin-dato": [], no: [] } };
  }, [lista, aparte, tipo, entidad, texto, conIngreso]);

  const comparados = comparar.flatMap((e) => lista.find((r) => r.id === e) ?? []);
  // Estable para que las filas no se repinten al elegir otra.
  const cambiarRef = useRef(cambiar);
  useEffect(() => { cambiarRef.current = cambiar; });
  const [alternar] = useState(() => (e: string) => cambiarRef.current((v) => ({
    comparar: v.comparar.includes(e) ? v.comparar.filter((x) => x !== e) : v.comparar.length < MAX_COMPARAR ? [...v.comparar, e] : v.comparar,
  })));
  const quitar = (e: string) => {
    if (comparados.length <= 2) { cerrarFrente(); quitarTodas.current?.focus(); }
    alternar(e);
  };

  const activos = [orden !== producto.criterios[0].id, tipo !== "todos", entidad !== "todas", vista.consulta.franquicia !== "todas"].filter(Boolean).length;
  const cuantas = (n: number) => `${n} ${n === 1 ? producto.singular : producto.unidad}`;
  const limpiar = () => {
    cambiar((v) => ({ q: "", orden: producto.criterios[0].id, tipo: "todos", entidad: "todas", consulta: { ...v.consulta, franquicia: "todas" } }));
    buscador.current?.focus();
  };
  const fila = { criterio, escala, elegidas: comparar, llena: comparar.length >= MAX_COMPARAR, alternar, unidad: producto.unidad };
  const hayFilas = grupos.si.length + grupos["sin-dato"].length + grupos.no.length > 0;

  return (
    <>
      <div className="panel">
        <Frase producto={producto} consulta={vista.consulta} cambiar={(c) => cambiar({ consulta: c })} />
        <label className="buscar"><span>Buscar</span>
          <input ref={buscador} type="search" autoComplete="off" placeholder={id === "tarjetas" ? "Visa Oro Bancolombia" : "Bancolombia"} value={vista.q} onChange={(ev) => cambiar({ q: ev.target.value })} />
        </label>
        <button type="button" className="enlace alterna" aria-expanded={filtros} aria-controls="filtros" onClick={() => setFiltros(!filtros)}>{filtros ? "Ocultar filtros" : "Ordenar y filtrar"}{activos ? ` (${activos})` : ""}</button>
        <div className="filtros" id="filtros" data-abierto={filtros || undefined}>
          {producto.criterios.length > 1 ? (
            <label>Ordenar por
              <select value={orden} onChange={(ev) => cambiar({ orden: ev.target.value })}>
                {producto.criterios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </label>
          ) : null}
          {id === "tarjetas" ? (
            <>
              <label>Banco
                <select value={entidad} onChange={(ev) => cambiar({ entidad: ev.target.value })}>
                  <option value="todas">Todos</option>
                  {emisores.map((n) => <option key={n}>{n}</option>)}
                </select>
              </label>
              <label>Franquicia
                <select value={vista.consulta.franquicia} onChange={(ev) => { const franquicia = ev.target.value as Franquicia | "todas"; cambiar((v) => ({ consulta: { ...v.consulta, franquicia } })); }}>
                  <option value="todas">Todas</option>
                  {Object.entries(FRANQUICIAS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select>
              </label>
            </>
          ) : (
            <label>Tipo de entidad
              <select value={tipo} onChange={(ev) => cambiar({ tipo: ev.target.value as TipoEntidad | "todos" })}>
                {TIPOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
              </select>
            </label>
          )}
        </div>
        {activos ? <button type="button" className="enlace limpiar" onClick={limpiar}>Quitar filtros</button> : null}
        <Link className="al-mapa" href={`/${escribir(id, { ...vista, orden: producto.criterios[0].id, tipo: "todos", entidad: "todas", comparar: [], frente: false }, id === "tarjetas" ? {} : { producto: id })}`}>Ver en el mapa</Link>
      </div>

      <div className="hoja" id="contenido" tabIndex={-1}>
        <Franja lista={lista} visibles={conIngreso ? [...grupos.si, ...grupos.no] : visibles} mediana={mediana} tope={tope} criterio={criterio} escala={escala} />
        <Aviso texto={conIngreso ? `Cumples el mínimo de ${cuantas(grupos.si.length)}. ${grupos["sin-dato"].length} no lo publican.` : `${cuantas(visibles.length)}.`} />

        <Grupo {...fila} nombre={conIngreso ? `Cumples el mínimo publicado (${grupos.si.length})` : `${criterio.nombre} (${visibles.length})`} texto={conIngreso ? "El banco decide tras estudiar tu perfil." : undefined} lista={grupos.si} />
        <Grupo {...fila} nombre={`Pregunta al banco (${grupos["sin-dato"].length})`} texto="Estas tarjetas no publican el ingreso que piden." lista={grupos["sin-dato"]} />
        <Grupo {...fila} nombre={`Tu ingreso no alcanza (${grupos.no.length})`} texto="El banco publica un mínimo más alto que tu ingreso, o la da a otro tipo de cliente." lista={grupos.no} />

        {!hayFilas ? (
          <div className="vacio">
            <p>{texto ? `Nada en el ranking coincide con “${texto}”.` : "Nada en el ranking coincide con estos filtros."}</p>
            <button type="button" className="boton hueca" onClick={limpiar}>Quitar filtros</button>
          </div>
        ) : null}

        {producto.aparte && aparteVisibles.length > 0 ? (
          <section className="aparte">
            <h2>{producto.aparte.titulo}</h2>
            <p>{producto.aparte.texto}</p>
            <ul>{aparteVisibles.map((r) => <li key={r.id}>{r.nombre}: {r.resumen}</li>)}</ul>
          </section>
        ) : null}

        <p className="aclaracion">{producto.aviso(consulta)} {producto.aclaracion}</p>
        <Copiar />
      </div>

      {comparados.length ? (
        <div className="bandeja" role="region" aria-label="Opciones elegidas">
          <p>{comparados.length} de {MAX_COMPARAR}<span>{comparados.length === 1 ? "Elige otra para comparar" : comparados.length === MAX_COMPARAR ? "Para cambiar una, quita otra" : comparados.map(titulo).join(" y ")}</span></p>
          <button ref={quitarTodas} type="button" className="enlace" onClick={() => { cambiar({ comparar: [], frente: false }); buscador.current?.focus(); }}>Quitar</button>
          <button type="button" className="boton" disabled={comparados.length < 2} onClick={() => cambiar({ frente: true })}>Comparar</button>
        </div>
      ) : null}
      {vista.frente && comparados.length > 1 ? <Frente opciones={comparados} producto={producto} criterio={criterio} aviso={producto.aviso(consulta)} cerrar={cerrarFrente} quitar={quitar} /> : null}
    </>
  );
}
