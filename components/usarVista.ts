import { useEffect, useRef, useState } from "react";
import { escribir, leer, productoDe, vistaInicial, type Vista } from "@/lib/enlace";
import type { ProductoId, Situacion } from "@/lib/tipos";

const CLAVE = "ingreso";
export const SITUACIONES: Situacion[] = ["empleado", "independiente", "pensionado"];

/** El ingreso se recuerda solo en esta pestaña: es un dato personal y no debe ir en la dirección. */
function ingresoGuardado() {
  try {
    const d = JSON.parse(sessionStorage.getItem(CLAVE) ?? "null");
    if (d && Number.isFinite(d.ingreso) && d.ingreso > 0 && SITUACIONES.includes(d.situacion)) return { ingreso: d.ingreso as number, situacion: d.situacion as Situacion };
  } catch { /* almacenamiento bloqueado: se pregunta de nuevo */ }
  return {};
}

/**
 * La vista completa, reflejada en la dirección para poder volver, recargar y compartir.
 * Sin `fijo`, el producto también se elige (inicio) y cada uno conserva su vista.
 */
export function useVista(fijo?: ProductoId) {
  const [id, setId] = useState<ProductoId>(fijo ?? "tarjetas");
  const [vistas, setVistas] = useState<Partial<Record<ProductoId, Vista>>>({});
  const [listo, setListo] = useState(false);
  const vista = vistas[id] ?? vistaInicial(id);
  const { ingreso, situacion } = vista.consulta;
  /** Si la dirección actual ya tiene la comparación abierta, y si esa entrada del historial la creamos aquí. */
  const abierta = useRef(false), propia = useRef(false);
  const pendiente = useRef<(() => void) | null>(null);

  // El sitio es estático: la dirección solo se conoce en el navegador.
  useEffect(() => {
    const p = fijo ?? productoDe(location.search), v = leer(p, location.search);
    const tarjetas = p === "tarjetas" ? v : vistaInicial("tarjetas");
    setVistas({ [p]: v, tarjetas: { ...tarjetas, consulta: { ...tarjetas.consulta, ...ingresoGuardado() } } });
    abierta.current = v.frente;
    setId(p);
    setListo(true);
  }, [fijo]);

  const direccion = escribir(id, vista, fijo || id === "tarjetas" ? {} : { producto: id });
  useEffect(() => {
    if (!listo) return;
    // Con pausa: los navegadores limitan los cambios de dirección seguidos, como los del deslizador.
    const anotar = () => { pendiente.current = null; history.replaceState(null, "", location.pathname + direccion); };
    if (vista.frente && !abierta.current) {
      // Abrir la comparación crea una entrada, para que "Atrás" la cierre en vez de salir de la página.
      history.replaceState(null, "", location.pathname + escribir(id, { ...vista, frente: false }));
      history.pushState(null, "", location.pathname + direccion);
      abierta.current = propia.current = true;
      return;
    }
    abierta.current = vista.frente;
    pendiente.current = anotar;
    const t = setTimeout(anotar, 250);
    return () => clearTimeout(t);
    // La dirección ya resume la vista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, direccion]);

  const comparables = vista.comparar.length > 1;
  useEffect(() => {
    const volver = () => {
      const pedida = new URLSearchParams(location.search).has("frente"), frente = pedida && comparables;
      if (pedida && !frente) history.replaceState(null, "", location.pathname + direccion);
      abierta.current = propia.current = frente;
      setVistas((t) => (t[id] ? { ...t, [id]: { ...t[id], frente } } : t));
    };
    // Si se pulsa un enlace antes de la pausa, el último cambio también se guarda.
    const guardar = () => pendiente.current?.();
    addEventListener("popstate", volver);
    document.addEventListener("click", guardar, true);
    return () => { removeEventListener("popstate", volver); document.removeEventListener("click", guardar, true); };
  }, [id, comparables, direccion]);

  useEffect(() => {
    if (!listo || id !== "tarjetas") return;
    try { sessionStorage.setItem(CLAVE, JSON.stringify({ ingreso, situacion })); } catch { /* sin almacenamiento */ }
  }, [listo, id, ingreso, situacion]);

  const cambiar = (d: Partial<Vista> | ((v: Vista) => Partial<Vista>)) => setVistas((t) => {
    const v = t[id] ?? vistaInicial(id);
    return { ...t, [id]: { ...v, ...(typeof d === "function" ? d(v) : d) } };
  });
  const cerrarFrente = () => {
    if (propia.current) { propia.current = false; history.back(); } else cambiar({ frente: false });
  };
  return { id, elegir: setId, vista, cambiar, cerrarFrente };
}
