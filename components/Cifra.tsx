"use client";

import { useLayoutEffect, useRef } from "react";
import { MONTO_MAX } from "@/lib/enlace";
import { numero } from "@/lib/formato";

/** Campo de pesos: pone los puntos al escribir y deja el cursor donde estaba. */
export default function Cifra({ valor, cambiar, vacio, ...resto }: { valor: number; cambiar: (n: number) => void; vacio: string } & Pick<React.ComponentProps<"input">, "onFocus" | "onBlur" | "aria-describedby">) {
  const campo = useRef<HTMLInputElement>(null), derecha = useRef<number | null>(null);
  const texto = valor ? numero(valor) : "";

  useLayoutEffect(() => {
    if (derecha.current === null || !campo.current) return;
    let i = texto.length;
    for (let faltan = derecha.current; faltan > 0 && i > 0; i--) if (/\d/.test(texto[i - 1])) faltan--;
    campo.current.setSelectionRange(i, i);
    derecha.current = null;
  });

  return (
    <input
      {...resto} ref={campo} inputMode="numeric" autoComplete="off" value={texto} placeholder={vacio} size={Math.max(texto.length, vacio.length)}
      onChange={(ev) => {
        const { value, selectionStart } = ev.target;
        derecha.current = value.slice(selectionStart ?? value.length).replace(/\D/g, "").length;
        cambiar(Math.min(Number(value.replace(/\D/g, "")), MONTO_MAX));
      }}
    />
  );
}
