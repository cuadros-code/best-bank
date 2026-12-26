"use client";

import { useEffect, useRef } from "react";
import { pesos } from "@/lib/formato";
import { CENTRO, type Anillo } from "@/lib/mapa";
import type { ProductoId } from "@/lib/tipos";

export type Pieza = { id: string; x: number; y: number; radio: number; /** 0 apagada, 1 normal, 2 destacada. */ brillo: 0 | 1 | 2 };
type Viva = Pieza & { px: number; py: number; pr: number; alfa: number; fase: number; tono: number };
type Vista = { x: number; y: number; k: number; p: Viva };

/** Proporción del objeto que representa cada producto: tarjeta, moneda y billete. */
const FORMA: Record<ProductoId, { ancho: number; alto: number }> = { tarjetas: { ancho: 3.3, alto: 2.08 }, cdt: { ancho: 2.5, alto: 2.5 }, "libre-inversion": { ancho: 3.9, alto: 1.8 } };
const FOCO = 1700, ALCANCE = 34, QUIETO = 0.002;
const semilla = (t: string) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/**
 * El mapa en tres dimensiones: un disco inclinado donde la distancia al centro es dinero.
 * Gira al cambiar algo o al arrastrarlo, y se detiene solo: no hay movimiento permanente que distraiga.
 */
export default function Escena({ id, piezas, cortes, radios, signo, elegida, senalar, elegir }: {
  id: ProductoId; piezas: Pieza[]; cortes: Anillo[]; radios: number[]; signo: string; elegida?: string;
  senalar: (s: { id: string; x: number; y: number } | null) => void; elegir: (id: string) => void;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const datos = useRef({ id, piezas, cortes, radios, signo, elegida });
  const motor = useRef<{ despertar: (impulso?: number) => void; cerca: (x: number, y: number) => Vista | null } | null>(null);
  const encima = useRef<string | null>(null);

  useEffect(() => {
    const c = lienzo.current!, letra = getComputedStyle(c).fontFamily, g = c.getContext("2d")!, quieto = matchMedia("(prefers-reduced-motion: reduce)");
    const vivas = new Map<string, Viva>();
    let giro = 0.5, velocidad = 1.6, marco = 0, antes = 0, ancho = 0, alto = 0, producto: ProductoId | null = null, vistas: Vista[] = [];
    let colores = { tinta: "#fff", fondo: "#000", tonos: ["#fff", "#fff", "#fff"] };
    const mira = { x: 0, y: 0, tx: 0, ty: 0 };

    const pintar = () => {
      const { id, piezas, cortes, radios, signo, elegida } = datos.current;
      if (alto < 80 || !ancho) return; // aún sin medir
      // En pantallas bajas el disco se ve más de lado, para que quepa ancho.
      const alza = (alto < ancho * 0.8 ? 0.4 : 0.56) + mira.y * 0.1, sen = Math.sin(alza), cos = Math.cos(alza), a = giro + mira.x * 0.16, ca = Math.cos(a), sa = Math.sin(a);
      const s = Math.min(ancho / 1010, (alto * 0.34 - 18) / (sen * 630)), cx = ancho / 2, cy = alto * 0.66;
      const situar = (x: number, y: number, h: number) => {
        const rx = x * ca - y * sa, z = x * sa + y * ca, k = FOCO / (FOCO - (z * cos + h * sen));
        return { x: cx + rx * k * s, y: cy + (z * sen - h * cos) * k * s, k: k * s, z };
      };
      g.clearRect(0, 0, ancho, alto);

      g.strokeStyle = colores.tinta;
      for (const r of radios) {
        g.globalAlpha = 0.42; g.lineWidth = 1.25; g.beginPath();
        for (let i = 0; i <= 90; i++) { const t = (i / 90) * Math.PI * 2, q = situar(Math.cos(t) * r, Math.sin(t) * r, 0); g.lineTo(q.x, q.y); }
        g.stroke();
      }

      const { ancho: fa, alto: fh } = FORMA[id];
      const orden = [...vivas.values()].map((p) => ({ p, ...situar(p.px, p.py, p.pr * 1.1) })).sort((m, n) => m.z - n.z);
      const suya = elegida ? orden.find((o) => o.p.id === elegida) : undefined;
      if (suya) {
        const o = situar(0, 0, 0);
        g.globalAlpha = 0.9; g.lineWidth = 2; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(suya.x, suya.y); g.stroke();
      }
      for (const o of orden) {
        const { p, k } = o, foco = p.id === elegida || p.id === encima.current, grande = foco ? 1.75 : p.brillo === 2 ? 1.35 : 1;
        const w = p.pr * fa * k * grande, h = p.pr * fh * k * grande, vuelta = Math.cos(p.fase + a * 1.6);
        // Las del fondo se apagan, como con niebla: el ojo se queda con las cercanas.
        g.globalAlpha = p.alfa * (foco || p.brillo === 2 ? 1 : 0.5 + 0.42 * Math.min(Math.max((o.z + 470) / 940, 0), 1));
        g.save();
        g.translate(o.x, o.y);
        g.transform(foco ? 1 : 0.5 + 0.5 * Math.abs(vuelta), foco ? 0 : vuelta * 0.16, 0, 1, 0, 0);
        g.fillStyle = foco || p.brillo === 2 ? colores.tinta : colores.tonos[p.tono];
        g.beginPath();
        if (id === "cdt") g.arc(0, 0, w / 2, 0, Math.PI * 2); else g.roundRect(-w / 2, -h / 2, w, h, id === "tarjetas" ? h * 0.14 : h * 0.06);
        g.fill();
        if (w > 9) {
          g.fillStyle = g.strokeStyle = colores.fondo; g.globalAlpha *= 0.55;
          if (id === "tarjetas") { g.fillRect(-w / 2, -h * 0.3, w, h * 0.17); g.fillRect(-w * 0.38, h * 0.18, w * 0.3, h * 0.1); }
          else { g.lineWidth = Math.max(w * 0.035, 0.8); g.beginPath(); g.arc(0, 0, id === "cdt" ? w * 0.36 : h * 0.27, 0, Math.PI * 2); g.stroke(); g.strokeStyle = colores.tinta; }
        }
        g.restore();
      }

      g.globalAlpha = 1; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      g.font = `700 ${ancho < 500 ? 15 : 16}px ${letra}`;
      let previo = Infinity;
      for (let i = radios.length - 1; i >= 0; i--) {
        const r = radios[i];
        if (!cortes[i]) continue;
        // Al frente del disco, donde los anillos están más separados.
        const q = { x: cx, y: cy + (r * sen * FOCO * s) / (FOCO - r * cos) };
        if (previo - q.y < 27) continue; // no caben dos rótulos: queda el de afuera
        previo = q.y;
        const t = `${signo}${pesos(cortes[i].tope)}`, m = g.measureText(t).width / 2 + 9;
        g.fillStyle = colores.fondo; g.beginPath(); g.roundRect(q.x - m, q.y - 12, m * 2, 24, 12); g.fill();
        g.fillStyle = colores.tinta; g.fillText(t, q.x, q.y + 1);
      }
      vistas = orden;
    };

    const paso = (t: number) => {
      const dt = Math.min(Math.max((t - antes) / 1000, 0.001), 0.05); antes = t;
      const f = quieto.matches ? 1 : 1 - Math.exp(-dt * 6);
      let energia = Math.abs(velocidad);
      giro += velocidad * dt; velocidad *= Math.exp(-dt * 1.5);
      if (quieto.matches) velocidad = 0;
      mira.x += (mira.tx - mira.x) * f; mira.y += (mira.ty - mira.y) * f;
      energia += Math.abs(mira.tx - mira.x) + Math.abs(mira.ty - mira.y);
      const destino = new Map(datos.current.piezas.map((p) => [p.id, p]));
      for (const [k, v] of vivas) {
        const d = destino.get(k);
        if (!d) { v.alfa -= v.alfa * f * 1.6; energia += v.alfa; if (v.alfa < 0.02) vivas.delete(k); continue; }
        const x = d.x - CENTRO, y = d.y - CENTRO, alfa = d.brillo ? 1 : 0.14;
        energia += (Math.abs(x - v.px) + Math.abs(y - v.py)) / 400 + Math.abs(alfa - v.alfa);
        v.px += (x - v.px) * f; v.py += (y - v.py) * f; v.pr += (d.radio - v.pr) * f; v.alfa += (alfa - v.alfa) * f; v.brillo = d.brillo;
      }
      pintar();
      marco = energia > QUIETO * (vivas.size + 4) ? requestAnimationFrame(paso) : 0;
    };

    const despertar = (impulso = 0) => {
      const { id, piezas } = datos.current;
      if (id !== producto) {
        producto = id; vivas.clear();
        const e = getComputedStyle(c), v = (n: string) => e.getPropertyValue(n).trim();
        colores = { tinta: v("--tinta"), fondo: v("--c"), tonos: [v("--t-a"), v("--t-b"), v("--t-c")] };
      }
      for (const p of piezas) if (!vivas.has(p.id)) { const h = semilla(p.id); vivas.set(p.id, { ...p, px: 0, py: 0, pr: 0, alfa: 0, fase: (h % 628) / 100, tono: h % 3 }); }
      if (!quieto.matches) velocidad = Math.max(-1.6, Math.min(1.6, velocidad + impulso));
      if (!marco) { antes = performance.now(); marco = requestAnimationFrame(paso); }
    };

    const medir = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      ancho = c.clientWidth; alto = c.clientHeight;
      c.width = ancho * d; c.height = alto * d; g.setTransform(d, 0, 0, d, 0, 0);
      despertar();
    };
    const ro = new ResizeObserver(medir); ro.observe(c);
    document.fonts?.ready.then(() => despertar());

    motor.current = {
      despertar,
      cerca: (x, y) => {
        let cual: Vista | null = null, menor = ALCANCE;
        for (const o of vistas) { if (!o.p.brillo) continue; const d = Math.hypot(o.x - x, o.y - y); if (d < menor) { menor = d; cual = o; } }
        return cual;
      },
    };

    // La escena entera sigue al puntero; arrastrar la hace girar.
    let tomado: { x: number; total: number } | null = null;
    const mover = (ev: PointerEvent) => {
      const caja = c.getBoundingClientRect(), x = ev.clientX - caja.left, y = ev.clientY - caja.top;
      if (tomado) {
        const dx = ev.clientX - tomado.x; tomado.x = ev.clientX; tomado.total += Math.abs(dx);
        giro -= dx * 0.004; velocidad = -dx * 0.12; encima.current = null; senalarRef.current(null); despertar();
        return;
      }
      if (ev.pointerType !== "mouse") return;
      mira.tx = (x / ancho - 0.5) * 2; mira.ty = (y / alto - 0.5) * 2;
      c.parentElement!.style.setProperty("--mx", mira.tx.toFixed(3)); c.parentElement!.style.setProperty("--my", mira.ty.toFixed(3));
      const o = motor.current!.cerca(x, y);
      if ((o?.p.id ?? null) !== encima.current) { encima.current = o?.p.id ?? null; senalarRef.current(o ? { id: o.p.id, x: o.x / ancho, y: o.y / alto } : null); }
      c.style.cursor = o ? "pointer" : "grab";
      despertar();
    };
    const tomar = (ev: PointerEvent) => { tomado = { x: ev.clientX, total: 0 }; c.setPointerCapture(ev.pointerId); };
    const soltar = (ev: PointerEvent) => {
      const corto = tomado && tomado.total < 6; tomado = null;
      if (!corto || ev.type !== "pointerup") return;
      const caja = c.getBoundingClientRect(), o = motor.current!.cerca(ev.clientX - caja.left, ev.clientY - caja.top);
      if (o) elegirRef.current(o.p.id);
    };
    const salir = () => { mira.tx = mira.ty = 0; encima.current = null; senalarRef.current(null); c.parentElement!.style.setProperty("--mx", "0"); c.parentElement!.style.setProperty("--my", "0"); despertar(); };
    c.addEventListener("pointermove", mover); c.addEventListener("pointerdown", tomar);
    c.addEventListener("pointerup", soltar); c.addEventListener("pointercancel", soltar); c.addEventListener("pointerleave", salir);
    return () => {
      cancelAnimationFrame(marco); ro.disconnect(); motor.current = null;
      c.removeEventListener("pointermove", mover); c.removeEventListener("pointerdown", tomar);
      c.removeEventListener("pointerup", soltar); c.removeEventListener("pointercancel", soltar); c.removeEventListener("pointerleave", salir);
    };
  }, []);

  const senalarRef = useRef(senalar), elegirRef = useRef(elegir);
  useEffect(() => { senalarRef.current = senalar; elegirRef.current = elegir; });
  useEffect(() => {
    const cambio = datos.current.piezas !== piezas || datos.current.id !== id;
    const primero = datos.current.id !== id || !datos.current.piezas.length;
    datos.current = { id, piezas, cortes, radios, signo, elegida };
    motor.current?.despertar(primero ? 1.6 : cambio ? 0.35 : 0);
  }, [id, piezas, cortes, radios, signo, elegida]);

  return <canvas ref={lienzo} className="lienzo" aria-hidden="true" />;
}
