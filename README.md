# Best Bank

Comparador de CDT, tarjetas de crédito y préstamos de libre inversión en Colombia, con datos de la Superintendencia Financiera (SFC) y de los tarifarios de los bancos. Sin base de datos: un script genera archivos JSON y Next.js los convierte en un sitio estático.

```bash
npm ci
npm run datos   # actualiza data/*.json
npm run vigilar # dice qué cuotas de manejo cambiaron en los tarifarios oficiales
npm run dev     # desarrollo
npm test
npm run build   # sitio estático en out/
```

- `scripts/recolectar.mjs`: descarga, valida y escribe. Si un producto falla, conserva su JSON anterior y termina con error. Uno solo: `npm run datos -- cdt`. Tras revisar a mano un salto legítimo: `--forzar`.
- `data/tarjetas-catalogo.json`: una entrada por tarjeta con su cuota de manejo mensual y la fuente oficial. **Se revisa a mano**: la SFC no publica datos por tarjeta. Al actualizar una tarifa, cambia también `vigente` y `revisado`. Sin tarjetas amparadas ni empresariales, y sin inventar valores: si falta el dato, el banco va en `faltan`.
- `scripts/lib/entidades.mjs`: une los nombres que usa cada fuente. Si aparece un aviso de entidad sin catalogar, agrégala aquí.
- `lib/productos.ts`: productos, fórmulas y criterios de orden. Para sumar un criterio, agrégalo a `criterios` y calcula su cifra en `valores`.
- `.github/workflows/datos.yml`: actualización automática de lunes a sábado.

- `data/requisitos-tarjetas.json`: ingreso mínimo y otros requisitos, con la página del banco que los publica. También se revisa a mano. Si un banco no publica su mínimo, no se agrega nada. `smmlv` cambia cada enero.

- `data/sitios.json`: página oficial de cada entidad. Si no se puede confirmar, no se agrega: la interfaz deja la entidad sin enlace.

## Revisar las cuotas de manejo

1. `npm run vigilar` compara cada tarifario con el catálogo, con la última referencia (`data/tarifarios-referencia.json`) y con los enlaces de la página de tarifas del banco. Para un solo banco: `npm run vigilar -- bbva`.
2. Corrige `data/tarjetas-catalogo.json`. El script no lo cambia solo. Un tarifario nuevo suele traer otra dirección: actualiza también `fuente`.
3. `npm run vigilar -- --aceptar` guarda la nueva referencia.

Busca montos, no los ata a cada nombre: si dos tarjetas intercambian su cuota no lo nota, y una tarjeta que pasa de gratis a paga sale en "Revisa por si acaso". Los bancos que rechazan lecturas automáticas quedan listados para abrirlos en el navegador. `.github/workflows/tarifas.yml` lo corre el día 2 de cada mes y abre un issue.

| Producto | Publicación de la SFC |
|---|---|
| CDT | Diaria |
| Libre inversión | Semanal |
| Tarjetas: tasa por banco | Trimestral (Excel) |
| Tarjetas: cuota de manejo | Catálogo manual |

## Publicación

El sitio está en https://cuadros-code.github.io/best-bank/. `.github/workflows/publicar.yml` lo publica con cada cambio en `main` y después de cada actualización de datos.
