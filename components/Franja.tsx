import type { Criterio, Puesto } from "@/lib/productos";

/** El mapa desenrollado: todas las opciones sobre una línea de valor, con la mitad del mercado marcada. */
export default function Franja({ lista, visibles, mediana, tope, criterio, escala }: { lista: Puesto[]; visibles: Puesto[]; mediana: number; /** Desde aquí todo se dibuja en el borde. */ tope: number; criterio: Criterio; escala: (n: number) => number }) {
  if (lista.length < 2 || lista[0].valor === lista.at(-1)!.valor) return null;
  const trazo = (l: Puesto[]) => [...new Set(l.map((r) => escala(r.valor).toFixed(1)))].map((x) => `M${x} 0V10`).join("");
  const medio = escala(mediana);
  return (
    <figure className="franja">
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
        <path d={trazo(lista)} />
        <path className="viva" d={trazo(visibles)} />
      </svg>
      <figcaption>
        <span>{criterio.formato(lista[0].valor)}</span>
        <span className="medio" style={{ left: `${Math.min(Math.max(medio, 30), 62)}%` }}>La mitad está antes de {criterio.formato(mediana)}</span>
        <span>{criterio.formato(tope)}{tope === lista.at(-1)!.valor ? "" : criterio.gana === "menor" ? " o más" : " o menos"}</span>
      </figcaption>
    </figure>
  );
}
