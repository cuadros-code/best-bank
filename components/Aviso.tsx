"use client";

import { useEffect, useState } from "react";

/** Anuncia el resultado a los lectores de pantalla cuando la persona deja de escribir. */
export default function Aviso({ texto }: { texto: string }) {
  const [dicho, setDicho] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDicho(texto), 700);
    return () => clearTimeout(t);
  }, [texto]);
  return <p role="status" className="oculto">{dicho}</p>;
}
