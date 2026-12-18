import { generateInitialOrders, generateInitialSyncStates } from '../domain/generator';
import { can, getAllowedSedeIds, getDemoUserById, hasSedeAccess } from '../domain/permissions';
import { getSedeById, isValidSedeId } from '../domain/sedes';
import type {
  ConsolidadoResponse,
  ConsolidadoSede,
  CreateOrdenInput,
  EstadoOrden,
  Orden,
  OrdenesQueryParams,
  OrdenesResponse,
  SedeId,
  SyncSede,
  Usuario,
} from '../domain/types';

let ordersDb: Orden[] = generateInitialOrders();
let syncDb: SyncSede[] = generateInitialSyncStates();
let nextManualFolioSeq = 90001;
let syncRetryAttemptCount = 0;

export class ApiHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
  }
}

export function resetMockDb(): void {
  ordersDb = generateInitialOrders();
  syncDb = generateInitialSyncStates();
  nextManualFolioSeq = 90001;
  syncRetryAttemptCount = 0;
}

export function resolveRequestUser(userIdHeader: string | null): Usuario {
  if (!userIdHeader) {
    throw new ApiHttpError(401, 'Sesión demo requerida para consultar la API.');
  }
  const usuario = getDemoUserById(userIdHeader);
  if (!usuario) {
    throw new ApiHttpError(401, 'Usuario demo no reconocido.');
  }
  return usuario;
}

export function dbQueryOrdenes(usuario: Usuario, params: OrdenesQueryParams): OrdenesResponse {
  if (!isValidSedeId(params.sedeId)) {
    throw new ApiHttpError(400, 'La sede solicitada no es válida.');
  }
  if (!hasSedeAccess(usuario, params.sedeId) || !can(usuario, 'ordenes:ver', params.sedeId)) {
    throw new ApiHttpError(403, `No tiene permisos para consultar órdenes de ${params.sedeId}.`);
  }

  const normalizedSearch = (params.search ?? '').trim().toLowerCase();
  const filterEstado = params.estado ?? '';

  const filtered = ordersDb.filter((orden) => {
    if (orden.sedeId !== params.sedeId) {
      return false;
    }
    if (filterEstado && orden.estado !== filterEstado) {
      return false;
    }
    if (normalizedSearch) {
      const hayCoincidencia =
        orden.folio.toLowerCase().includes(normalizedSearch) ||
        orden.pacienteCodigo.toLowerCase().includes(normalizedSearch) ||
        orden.examen.toLowerCase().includes(normalizedSearch);
      if (!hayCoincidencia) {
        return false;
      }
    }
    return true;
  });

  const sortField = params.sortField ?? 'fecha';
  const sortOrder = params.sortOrder ?? -1;

  const sorted = [...filtered].sort((a, b) => {
    const valA = a[sortField];
    const valB = b[sortField];
    if (valA === valB) {
      return a.folio > b.folio ? -1 : 1;
    }
    return valA > valB ? sortOrder : -sortOrder;
  });

  const safePageSize = Math.max(1, Math.min(100, params.pageSize || 15));
  const safePage = Math.max(1, params.page || 1);
  const start = (safePage - 1) * safePageSize;
  const paged = sorted.slice(start, start + safePageSize);

  return {
    data: paged,
    meta: {
      page: safePage,
      pageSize: safePageSize,
      total: sorted.length,
    },
  };
}

function getTodayIsoLocal(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dbCreateOrden(usuario: Usuario, input: CreateOrdenInput): Orden {
  if (!isValidSedeId(input.sedeId)) {
    throw new ApiHttpError(400, 'Sede inválida.');
  }
  if (!can(usuario, 'ordenes:crear', input.sedeId)) {
    throw new ApiHttpError(403, 'No tiene permisos para crear órdenes en esta sede.');
  }
  if (!/^PAC-\d{6}$/.test(input.pacienteCodigo)) {
    throw new ApiHttpError(400, 'El código de paciente debe tener el formato PAC-000123.');
  }
  if (!input.examen.trim()) {
    throw new ApiHttpError(400, 'El examen es obligatorio.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fecha) || input.fecha > getTodayIsoLocal()) {
    throw new ApiHttpError(400, 'La fecha de la orden no puede ser futura.');
  }
  if (
    input.prioridad === 'Urgente' &&
    (!input.motivoUrgencia || input.motivoUrgencia.trim().length < 5)
  ) {
    throw new ApiHttpError(
      400,
      'El motivo de urgencia es obligatorio cuando la prioridad es Urgente.',
    );
  }

  const sede = getSedeById(input.sedeId);
  const prefix = sede.codigo.replace('-', '');
  const folio = `ORD-${prefix}-${String(nextManualFolioSeq).padStart(5, '0')}`;
  nextManualFolioSeq += 1;

  const newOrder: Orden = {
    id: folio,
    folio,
    sedeId: input.sedeId,
    pacienteCodigo: input.pacienteCodigo,
    examen: input.examen.trim(),
    estado: 'Pendiente',
    prioridad: input.prioridad,
    fecha: input.fecha,
    ...(input.prioridad === 'Urgente' && input.motivoUrgencia
      ? { motivoUrgencia: input.motivoUrgencia.trim() }
      : {}),
  };

  ordersDb = [newOrder, ...ordersDb];
  return newOrder;
}

export function dbGetConsolidado(usuario: Usuario): ConsolidadoResponse {
  if (!can(usuario, 'consolidado:ver')) {
    throw new ApiHttpError(403, 'No tiene permisos para ver el consolidado.');
  }
  const allowedIds = getAllowedSedeIds(usuario);

  const countsBySede = new Map<SedeId, Record<EstadoOrden, number>>();
  for (const sedeId of allowedIds) {
    countsBySede.set(sedeId, {
      Pendiente: 0,
      'En proceso': 0,
      Validado: 0,
      Entregado: 0,
    });
  }

  for (const orden of ordersDb) {
    const bucket = countsBySede.get(orden.sedeId);
    if (bucket) {
      bucket[orden.estado] += 1;
    }
  }

  const sedes: ConsolidadoSede[] = allowedIds.map((sedeId) => {
    const sede = getSedeById(sedeId);
    const counts = countsBySede.get(sedeId) ?? {
      Pendiente: 0,
      'En proceso': 0,
      Validado: 0,
      Entregado: 0,
    };
    const total = counts.Pendiente + counts['En proceso'] + counts.Validado + counts.Entregado;

    return {
      sedeId,
      sedeNombre: sede.nombre,
      pendiente: counts.Pendiente,
      enProceso: counts['En proceso'],
      validado: counts.Validado,
      entregado: counts.Entregado,
      total,
    };
  });

  const totalesGenerales = sedes.reduce(
    (acc, row) => ({
      pendiente: acc.pendiente + row.pendiente,
      enProceso: acc.enProceso + row.enProceso,
      validado: acc.validado + row.validado,
      entregado: acc.entregado + row.entregado,
      total: acc.total + row.total,
    }),
    { pendiente: 0, enProceso: 0, validado: 0, entregado: 0, total: 0 },
  );

  return { sedes, totalesGenerales };
}

export function dbGetSyncStates(usuario: Usuario): SyncSede[] {
  if (!can(usuario, 'sync:ver')) {
    throw new ApiHttpError(403, 'No tiene permisos para ver el estado de sincronización.');
  }
  const allowedIds = new Set(getAllowedSedeIds(usuario));
  return syncDb.filter((item) => allowedIds.has(item.sedeId));
}

export function dbRetrySync(usuario: Usuario, sedeIdRaw: string): SyncSede {
  if (!isValidSedeId(sedeIdRaw)) {
    throw new ApiHttpError(400, 'Sede inválida para sincronización.');
  }
  if (!can(usuario, 'sync:reintentar', sedeIdRaw)) {
    throw new ApiHttpError(
      403,
      'No tiene permisos para reintentar la sincronización en esta sede.',
    );
  }

  const index = syncDb.findIndex((item) => item.sedeId === sedeIdRaw);
  if (index === -1) {
    throw new ApiHttpError(404, 'Registro de sincronización no encontrado.');
  }

  const current = syncDb[index]!;
  // Falla de forma determinista exactamente 1 de cada 3 intentos (intentos 3, 6, 9, ...)
  syncRetryAttemptCount += 1;
  if (syncRetryAttemptCount % 3 === 0) {
    const failedState: SyncSede = {
      ...current,
      estado: 'Error o conflicto',
      intentosFallidos: current.intentosFallidos + 1,
      detalle: `Error determinista simulado (intento #${syncRetryAttemptCount}): conflicto transitorio con el nodo central.`,
    };
    syncDb[index] = failedState;
    throw new ApiHttpError(
      409,
      `No se pudo sincronizar ${current.sedeNombre}: conflicto transitorio (intento #${syncRetryAttemptCount}).`,
    );
  }

  const updatedState: SyncSede = {
    ...current,
    estado: 'Al día',
    ultimaSyncIso: new Date().toISOString(),
    intentosFallidos: 0,
    detalle: 'Sincronización completada y verificada sin conflictos.',
  };
  syncDb[index] = updatedState;
  return updatedState;
}
