export type ProductoId = "cdt" | "tarjetas" | "libre-inversion";
export type TipoEntidad = "banco" | "financiamiento" | "cooperativa" | "corporacion";
export type Franquicia = "mastercard" | "visa" | "amex" | "diners" | "propia";

type Base = { id: string; nombre: string; tipo: TipoEntidad };
export type EntidadCdt = Base & { tasas: Record<string, number> };
export type EntidadLibre = Base & { plazos: Record<string, { tasa: number; creditos: number }> };
export type EntidadTarjeta = Base & {
  tasa: number;
  compraCartera: number | null;
  cuotas: Partial<Record<Franquicia, { min: number; max: number }>>;
  avanceCajeroPropio: number | null;
  avanceOtrasRedes: number | null;
};
/** Tarjeta del catálogo que se revisa a mano (data/tarjetas-catalogo.json). */
export type Tarjeta = {
  nombre: string;
  /** null cuando el banco no la publica. */
  franquicia: Franquicia | null;
  /** Cuota de manejo mensual más alta que publica el banco. */
  cuota: number;
  /** Valor publicado, cuando el banco cobra por trimestre. */
  trimestral?: number;
  /** La más baja, si depende del cliente o de la modalidad. */
  desde?: number;
  /** Meses iniciales sin cuota de manejo. */
  gratis?: number;
  condicion?: string;
  proxima?: { cuota: number; desde: string };
  /** Tasa propia; si falta se usa la que el banco reporta a la SFC. */
  tasa?: number;
  fuente?: string;
  vigente?: string;
};
export type Catalogo = {
  revisado: string;
  bancos: { id: string; fuente: string; /** Página donde el banco enlaza sus tarifarios. */ indice?: string; vigente?: string; faltan?: string; tarjetas: Tarjeta[] }[];
};
export type Entidad = EntidadCdt | EntidadLibre | EntidadTarjeta;
export type Datos<E = Entidad> = { corte: string; desde?: string; fuente: string; usura?: number | null; entidades: E[]; catalogo?: Catalogo };

export type Consulta = { monto: number; plazo: number; franquicia: Franquicia | "todas" };

export type Resultado = Base & {
  /** Banco emisor, cuando el producto es una tarjeta. */
  entidad?: string;
  /** Cifras por las que se puede ordenar; las claves son los id de los criterios. */
  valores: Record<string, number>;
  resumen: string;
  detalles: [string, string][];
  fuente?: string;
  nota?: string;
  /** Sin datos suficientes para competir: se muestra fuera del ranking. */
  aparte?: boolean;
};
