"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { coincide } from "@/lib/formato";
import { clasificar, FRANQUICIAS, PRODUCTOS } from "@/lib/productos";
import { useIngresoGuardado } from "./usarIngreso";
import Frase, { MONTO_MAX } from "./Frase";
import { dijoIngreso } from "@/lib/requisitos";
import type { Datos, Franquicia, ProductoId, Resultado, TipoEntidad } from "@/lib/tipos";

const TIPOS: [TipoEntidad | "todos", string][] = [
  ["todos", "Todas las entidades"], ["banco", "Bancos"], ["financiamiento", "Compañías de financiamiento"],
  ["cooperativa", "Cooperativas financieras"],
];
const NOMBRE_TIPO: Record<TipoEntidad, string> = {
  banco: "Banco", financiamiento: "Compañía de financiamiento", cooperativa: "Cooperativa financiera", corporacion: "Corporación financiera",
};
const MAX_COMPARAR = 3;
const POR_TANDA = 25;

export default function Comparador({ id, datos }: { id: ProductoId; datos: Datos }) {
  const producto = PRODUCTOS[id];
  const [consulta, setConsulta] = useState(producto.inicial);
  const [criterioId, setCriterioId] = useState(producto.criterios[0].id);
  const [tipo, setTipo] = useState<TipoEntidad | "todos">("todos");
  const [entidad, setEntidad] = useState("todas");
  const [busqueda, setBusqueda] = useState("");
  const [tandas, setTandas] = useState(1);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [conSinDato, setConSinDato] = useState(false);
  const texto = useDeferredValue(busqueda);
  const guardarIngreso = useIngresoGuardado(consulta, (d) => { if (id === "tarjetas") setConsulta((c) => ({ ...c, ...d })); });

  // El sitio es estático: la búsqueda que llega desde el inicio (?q=) solo se conoce en el navegador.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const q = p.get("q"), monto = Number(p.get("monto")), plazo = Number(p.get("plazo"));
    if (q) setBusqueda(q);
    setConsulta((c) => ({
      ...c,
      monto: monto > 0 && monto <= MONTO_MAX ? Math.round(monto) : c.monto,
      plazo: producto.plazos.some(([v]) => v === plazo) ? plazo : c.plazo,
    }));
  }, [producto]);

  const criterio = producto.criterios.find((c) => c.id === criterioId)!;
  const { lista, mediana, aparte } = useMemo(
    () => clasificar(producto.calcular(datos, consulta), criterio), [producto, datos, consulta, criterio]);

  const conIngreso = id === "tarjetas" && dijoIngreso(consulta.ingreso);
  const admite = (r: Resultado) => !conIngreso || r.aparte || r.acceso === "si" || (conSinDato && r.acceso === "sin-dato");
  const pasa = (r: Resultado) =>
    admite(r) && (tipo === "todos" || r.tipo === tipo) && (entidad === "todas" || (r.entidad ?? r.nombre) === entidad) && coincide(`${r.nombre} ${r.entidad ?? ""}`, texto);
  const emisores = useMemo(() => [...new Set((datos.catalogo ? datos.entidades : []).map((e) => e.nombre))].sort((a, b) => a.localeCompare(b, "es")), [datos]);
  const visibles = lista.filter(pasa);
  const aparteVisibles = aparte.filter(pasa);
  const comparados = elegidos.flatMap((e) => lista.find((r) => r.id === e) ?? []);
  const etiquetas = [...new Set(comparados.flatMap((r) => r.detalles.map(([k]) => k)))];

  const alternar = (e: string) =>
    setElegidos((a) => (a.includes(e) ? a.filter((x) => x !== e) : a.length < MAX_COMPARAR ? [...a, e] : a));

  return (
    <>
      <Frase producto={producto} consulta={consulta} cambiar={(c) => { if (id === "tarjetas") guardarIngreso(c); setConsulta(c); }} />

      <div className="hoja">
        <label className="buscar">Buscar
            <input type="search" placeholder={id === "tarjetas" ? "Por ejemplo, Visa Oro Bancolombia" : "Por ejemplo, Bancolombia"} value={busqueda} onChange={(ev) => setBusqueda(ev.target.value)} />
        </label>
        <details className="ajustes">
          <summary>Ordenar y filtrar</summary>
          <div className="filtros">
          <label>Ordenar por
            <select value={criterioId} onChange={(ev) => setCriterioId(ev.target.value)}>
              {producto.criterios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          {id === "tarjetas" ? (
            <>
            <label>Banco
              <select value={entidad} onChange={(ev) => setEntidad(ev.target.value)}>
                <option value="todas">Todos</option>
                {emisores.map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label>Franquicia
              <select value={consulta.franquicia} onChange={(ev) => { const franquicia = ev.target.value as Franquicia | "todas"; setConsulta((c) => ({ ...c, franquicia })); }}>
                <option value="todas">Todas</option>
                {Object.entries(FRANQUICIAS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
              </select>
            </label>
            </>
          ) : (
            <label>Tipo de entidad
              <select value={tipo} onChange={(ev) => setTipo(ev.target.value as TipoEntidad | "todos")}>
                {TIPOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
              </select>
            </label>
          )}
          </div>
        </details>

        {conIngreso ? (
          <div className="alcance">
            <p>Tarjetas cuyo ingreso mínimo cumples: {lista.filter((r) => r.acceso === "si").length}. El banco decide tras estudiar tu perfil.</p>
            <label><input type="checkbox" checked={conSinDato} onChange={(ev) => setConSinDato(ev.target.checked)} /> Mostrar también las {lista.filter((r) => r.acceso === "sin-dato").length} que no publican su ingreso mínimo</label>
          </div>
        ) : null}

        <p className="aclaracion">La mitad del mercado está por {criterio.gana === "menor" ? "encima" : "debajo"} de {criterio.formato(mediana)}. {producto.aclaracion}{consulta.franquicia !== "todas" ? " Este filtro deja por fuera las tarjetas cuya franquicia no publica el banco." : ""}</p>

        {comparados.length > 0 ? (
          <section className="frente" aria-label="Comparación">
            <div className="frente-titulo">
              <h2>{comparados.length === 1 ? "Elige otra opción para comparar" : "Frente a frente"}</h2>
              <button type="button" onClick={() => setElegidos([])}>Quitar todas</button>
            </div>
            <div className="desliza">
              <table>
                <thead><tr><td />{comparados.map((r) => <th key={r.id} scope="col">{r.nombre}{r.entidad ? <span>{r.entidad}</span> : null}</th>)}</tr></thead>
                <tbody>
                  <tr><th scope="row">{criterio.nombre}</th>{comparados.map((r) => <td key={r.id}><strong>{criterio.formato(r.valor)}</strong> (puesto {r.puesto})</td>)}</tr>
                  {etiquetas.map((k) => (
                    <tr key={k}><th scope="row">{k}</th>{comparados.map((r) => <td key={r.id}>{r.detalles.find(([x]) => x === k)?.[1] ?? "No aplica"}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {visibles.length > 0 ? (
          <>
            <ol className="ranking" aria-label={criterio.nombre}>
              {visibles.slice(0, tandas * POR_TANDA).map((r) => (
                <li key={r.id} className={r.puesto === 1 ? "primero" : undefined}>
                  <span className="puesto">{r.puesto}</span>
                  <div className="quien">
                    <h3>{r.nombre}</h3>
                    <p>{r.entidad ? <><b>{r.entidad}</b><br /></> : null}{r.resumen}{r.acceso === "sin-dato" ? ". No publica su ingreso mínimo" : ""}</p>
                  </div>
                  <div className="cifra">
                    <strong>{criterio.formato(r.valor)}</strong>
                    <span>{r.diferencia === 0 ? "Primer lugar" : criterio.distancia(r.diferencia)}</span>
                  </div>
                  <label className="elegir">
                    <input type="checkbox" checked={elegidos.includes(r.id)} disabled={!elegidos.includes(r.id) && elegidos.length >= MAX_COMPARAR} onChange={() => alternar(r.id)} />
                    Comparar<span className="oculto"> {r.nombre} {r.entidad}</span>
                  </label>
                  <details>
                    <summary>Ver detalle<span className="oculto"> de {r.nombre} {r.entidad}</span></summary>
                    <dl>
                      <div><dt>Tipo</dt><dd>{NOMBRE_TIPO[r.tipo]}</dd></div>
                      {r.detalles.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                    </dl>
                    {r.fuente ? <a href={r.fuente}>Ver la tarifa en la página de la entidad</a> : null}
                    {r.fuenteRequisitos ? <a href={r.fuenteRequisitos}>Ver los requisitos</a> : null}
                  </details>
                  {r.nota ? <p className="nota">{r.nota}</p> : null}
                </li>
              ))}
            </ol>
            {visibles.length > tandas * POR_TANDA ? (
              <button type="button" className="boton mas" onClick={() => setTandas((n) => n + 1)}>Ver más ({visibles.length - tandas * POR_TANDA} {producto.unidad})</button>
            ) : null}
          </>
        ) : (
          <div className="vacio">
            <p>Nada en el ranking coincide con estos filtros.</p>
            <button type="button" onClick={() => { setBusqueda(""); setTipo("todos"); setEntidad("todas"); setConsulta((c) => ({ ...c, franquicia: "todas", ingreso: 0 })); guardarIngreso({ ...consulta, ingreso: 0 }); }}>Quitar filtros</button>
          </div>
        )}

        {producto.aparte && aparteVisibles.length > 0 ? (
          <section className="aparte">
            <h2>{producto.aparte.titulo}</h2>
            <p>{producto.aparte.texto}</p>
            <ul>{aparteVisibles.map((r) => <li key={r.id}>{r.nombre}: {r.resumen}</li>)}</ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
