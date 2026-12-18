export type SedeId = 'santiago-centro' | 'providencia' | 'vina-del-mar' | 'concepcion';

export interface Sede {
  id: SedeId;
  nombre: string;
  codigo: string;
  ciudad: string;
}

export type EstadoOrden = 'Pendiente' | 'En proceso' | 'Validado' | 'Entregado';

export type PrioridadOrden = 'Normal' | 'Urgente';

export interface Orden {
  id: string;
  folio: string;
  sedeId: SedeId;
  pacienteCodigo: string;
  examen: string;
  estado: EstadoOrden;
  prioridad: PrioridadOrden;
  fecha: string;
  motivoUrgencia?: string;
}

export type RolSede = 'ADMIN' | 'TECNOLOGO' | 'VISUALIZADOR';

export type Permiso =
  | 'ordenes:ver'
  | 'ordenes:crear'
  | 'ordenes:validar'
  | 'consolidado:ver'
  | 'sync:ver'
  | 'sync:reintentar';

export interface Usuario {
  id: string;
  nombre: string;
  etiquetaDemo: string;
  descripcion: string;
  rolesPorSede: Partial<Record<SedeId, RolSede>>;
}

export type EstadoSync =
  'Al día' | 'Pendiente' | 'Sincronizando' | 'Error o conflicto' | 'Desactualizada';

export interface SyncSede {
  sedeId: SedeId;
  sedeNombre: string;
  estado: EstadoSync;
  ultimaSyncIso: string;
  intentosFallidos: number;
  detalle: string;
}

export type SortOrder = 1 | -1;

export interface OrdenesQueryParams {
  sedeId: SedeId;
  page: number;
  pageSize: number;
  sortField?: keyof Pick<
    Orden,
    'folio' | 'pacienteCodigo' | 'examen' | 'estado' | 'prioridad' | 'fecha'
  >;
  sortOrder?: SortOrder;
  search?: string;
  estado?: EstadoOrden | '';
}

export interface OrdenesResponse {
  data: Orden[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
  };
}

export interface CreateOrdenInput {
  sedeId: SedeId;
  pacienteCodigo: string;
  examen: string;
  prioridad: PrioridadOrden;
  fecha: string;
  motivoUrgencia?: string;
}

export interface ConsolidadoSede {
  sedeId: SedeId;
  sedeNombre: string;
  pendiente: number;
  enProceso: number;
  validado: number;
  entregado: number;
  total: number;
}

export interface ConsolidadoResponse {
  sedes: ConsolidadoSede[];
  totalesGenerales: {
    pendiente: number;
    enProceso: number;
    validado: number;
    entregado: number;
    total: number;
  };
}
