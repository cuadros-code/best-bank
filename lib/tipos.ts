export type ProductoId = "cdt" | "tarjetas" | "libre-inversion";
export type TipoEntidad = "banco" | "financiamiento" | "cooperativa" | "corporacion";
export type Franquicia = "mastercard" | "visa" | "amex" | "diners" | "propia";

type Base = { id: string; nombre: string; tipo: TipoEntidad };
export type EntidadCdt = Base & { tasas: Record<string, number>; /** Días de la semana con CDT abiertos a cada plazo. */ dias: Record<string, number> };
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
  /** Cobra intereses aunque se pague a una cuota: lo dice el banco, o la prensa en 2023 y falta confirmarlo. */
  interesUnaCuota?: "banco" | "prensa";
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
export type Situacion = "empleado" | "independiente" | "pensionado";
/** Si el ingreso alcanza para la tarjeta, según lo que publica el banco. */
export type Acceso = "si" | "no" | "sin-dato";
/** Requisitos publicados por el banco. El mínimo va en salarios mínimos o en pesos, como lo publique. */
export type Regla = {
  banco: string;
  tarjetas: string[] | "todas";
  /** El banco publica un mínimo común, no el de cada tarjeta. */
  general?: boolean;
  salarios?: number;
  pesos?: number;
  /** Mínimo para independientes, en la misma unidad. */
  independiente?: number;
  /** Ingreso máximo, en pesos. */
  hasta?: number;
  /** Si solo la da a personas en esa situación. */
  situacion?: Situacion;
  /** A quién se limita, p. ej. "asociados a la cooperativa". */
  solo?: string;
  otros?: string;
  fuente: string;
};
export type Requisitos = { revisado: string; smmlv: { valor: number; anio: number }; reglas: Regla[] };
export type Entidad = EntidadCdt | EntidadLibre | EntidadTarjeta;
export type Datos<E = Entidad> = { corte: string; desde?: string; fuente: string; usura?: number | null; entidades: E[]; catalogo?: Catalogo; requisitos?: Requisitos; /** Página oficial de cada entidad, por id. */ sitios: Record<string, string> };

export type Consulta = { monto: number; plazo: number; franquicia: Franquicia | "todas"; /** Ingreso mensual; 0 si no se ha dicho. */ ingreso: number; situacion: Situacion };

export type Resultado = Base & {
  /** Banco emisor, cuando el producto es una tarjeta. */
  entidad?: string;
  /** Cifras por las que se puede ordenar; las claves son los id de los criterios. */
  valores: Record<string, number>;
  resumen: string;
  /** Cuánto cambia la cifra principal con un punto de tasa: por debajo de eso, dos opciones casi empatan. */
  margen?: number;
  /** Una frase que explica la cifra. */
  motivo: string;
  /** Función, para no armar cientos de detalles que nadie ha abierto. */
  detalles: () => [string, string][];
  /** Página oficial de la entidad. */
  sitio?: string;
  /** Documento de donde sale la tarifa. */
  fuente?: string;
  /** Página donde el banco publica los requisitos. */
  fuenteRequisitos?: string;
  /** A quién se limita, si no es para cualquiera. */
  solo?: string;
  /** Solo cuando se dijo el ingreso. */
  acceso?: Acceso;
  nota?: string;
  /** Sin datos suficientes para competir: se muestra fuera del ranking. */
  aparte?: boolean;
};
