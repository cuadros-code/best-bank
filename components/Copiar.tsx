"use client";

import { useState } from "react";

export default function Copiar() {
  const [estado, setEstado] = useState<"" | "bien" | "mal">("");
  const copiar = async () => {
    try { await navigator.clipboard.writeText(location.href); setEstado("bien"); } catch { setEstado("mal"); }
    setTimeout(() => setEstado(""), 4000);
  };
  return (
    <p className="copiar">
      <button type="button" className="enlace" onClick={copiar}>Copiar enlace a esta vista</button>{" "}
      <span role="status">{estado === "bien" ? "Enlace copiado, sin tu ingreso." : estado === "mal" ? "No se pudo copiar. Cópialo de la barra de direcciones." : ""}</span>
    </p>
  );
}
