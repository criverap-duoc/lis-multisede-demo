import {
  dbCreateOrden,
  dbGetConsolidado,
  dbGetSyncStates,
  dbQueryOrdenes,
  dbRetrySync,
  resolveRequestUser,
} from './db';
import type {
  ConsolidadoResponse,
  CreateOrdenInput,
  Orden,
  OrdenesQueryParams,
  OrdenesResponse,
  SyncSede,
} from '../domain/types';

const FAKE_LATENCY_MS = 140;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Respaldo en memoria con latencia simulada por si el Service Worker de MSW
 * no logra registrarse en algún entorno de producción estático.
 */
export const fakeApi = {
  async getOrdenes(userId: string | null, params: OrdenesQueryParams): Promise<OrdenesResponse> {
    await sleep(FAKE_LATENCY_MS);
    const usuario = resolveRequestUser(userId);
    return dbQueryOrdenes(usuario, params);
  },

  async createOrden(userId: string | null, input: CreateOrdenInput): Promise<Orden> {
    await sleep(FAKE_LATENCY_MS);
    const usuario = resolveRequestUser(userId);
    return dbCreateOrden(usuario, input);
  },

  async getConsolidado(userId: string | null): Promise<ConsolidadoResponse> {
    await sleep(FAKE_LATENCY_MS);
    const usuario = resolveRequestUser(userId);
    return dbGetConsolidado(usuario);
  },

  async getSyncStates(userId: string | null): Promise<SyncSede[]> {
    await sleep(FAKE_LATENCY_MS);
    const usuario = resolveRequestUser(userId);
    return dbGetSyncStates(usuario);
  },

  async retrySync(userId: string | null, sedeId: string): Promise<SyncSede> {
    await sleep(FAKE_LATENCY_MS + 100);
    const usuario = resolveRequestUser(userId);
    return dbRetrySync(usuario, sedeId);
  },
};
