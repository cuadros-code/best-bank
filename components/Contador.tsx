"use client";

import { useEffect, useRef, useState } from "react";

/** La cifra corre hasta su nuevo valor; los lectores de pantalla oyen solo el final. */
export default function Contador({ valor, formato }: { valor: number; formato: (n: number) => string }) {
  const [visto, setVisto] = useState(valor);
  const actual = useRef(valor);
  useEffect(() => {
    const desde = actual.current;
    if (desde === valor) return;
    const salto = matchMedia("(prefers-reduced-motion: reduce)").matches, inicio = performance.now();
    let marco = 0;
    const paso = (t: number) => {
      const f = salto ? 1 : Math.min(Math.max((t - inicio) / 450, 0), 1);
      actual.current = f === 1 ? valor : desde + (valor - desde) * (1 - (1 - f) ** 3);
      setVisto(actual.current);
      if (f < 1) marco = requestAnimationFrame(paso);
    };
    marco = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(marco);
  }, [valor]);
  return <><span aria-hidden="true">{formato(visto)}</span><span className="oculto">{formato(valor)}</span></>;
}
