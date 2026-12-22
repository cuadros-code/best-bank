const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Descarga con tres intentos. Un rechazo del sitio (4xx) no se reintenta, salvo saturación. */
export async function pedir(url, leer, limite = 90_000) {
  for (let i = 1; ; i++) {
    let definitivo = false;
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(limite) });
      if (!r.ok) {
        definitivo = r.status >= 400 && r.status < 500 && ![408, 429].includes(r.status);
        throw new Error(`HTTP ${r.status}`);
      }
      return await leer(r);
    } catch (e) {
      if (definitivo || i === 3) throw new Error(`${e.message} en ${url}`);
      await esperar(2000 * i);
    }
  }
}
