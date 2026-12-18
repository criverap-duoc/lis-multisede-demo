import { fakeApi } from '../mocks/fakeApi';
import { useSessionStore } from '../store/useSessionStore';
import type {
  ConsolidadoResponse,
  CreateOrdenInput,
  Orden,
  OrdenesQueryParams,
  OrdenesResponse,
  SyncSede,
} from '../domain/types';

let useFakeApiFallback = false;

export function enableFakeApiFallback(): void {
  useFakeApiFallback = true;
}

export function isFakeApiFallbackEnabled(): boolean {
  return useFakeApiFallback;
}

export class ApiClientError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
  }
}

function getCurrentUserId(): string | null {
  return useSessionStore.getState().usuario?.id ?? null;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const userId = getCurrentUserId();
  const headers = new Headers(init?.headers);
  if (userId) {
    headers.set('x-demo-user-id', userId);
  }
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let message = `Error HTTP ${response.status}`;
    try {
      const payload = (await response.json()) as { message?: string };
      if (payload?.message) {
        message = payload.message;
      }
    } catch {
      // Ignorar si el cuerpo no es JSON
    }
    throw new ApiClientError(response.status, message);
  }

  return (await response.json()) as T;
}

export const apiClient = {
  async getOrdenes(params: OrdenesQueryParams): Promise<OrdenesResponse> {
    if (useFakeApiFallback) {
      return fakeApi.getOrdenes(getCurrentUserId(), params);
    }
    const searchParams = new URLSearchParams({
      sedeId: params.sedeId,
      page: String(params.page),
      pageSize: String(params.pageSize),
      sortField: params.sortField ?? 'fecha',
      sortOrder: String(params.sortOrder ?? -1),
      search: params.search ?? '',
      estado: params.estado ?? '',
    });
    return requestJson<OrdenesResponse>(`/api/ordenes?${searchParams.toString()}`);
  },

  async createOrden(input: CreateOrdenInput): Promise<Orden> {
    if (useFakeApiFallback) {
      return fakeApi.createOrden(getCurrentUserId(), input);
    }
    return requestJson<Orden>('/api/ordenes', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async getConsolidado(): Promise<ConsolidadoResponse> {
    if (useFakeApiFallback) {
      return fakeApi.getConsolidado(getCurrentUserId());
    }
    return requestJson<ConsolidadoResponse>('/api/consolidado');
  },

  async getSyncStates(): Promise<SyncSede[]> {
    if (useFakeApiFallback) {
      return fakeApi.getSyncStates(getCurrentUserId());
    }
    return requestJson<SyncSede[]>('/api/sync');
  },

  async retrySync(sedeId: string): Promise<SyncSede> {
    if (useFakeApiFallback) {
      return fakeApi.retrySync(getCurrentUserId(), sedeId);
    }
    return requestJson<SyncSede>(`/api/sync/${encodeURIComponent(sedeId)}/retry`, {
      method: 'POST',
    });
  },
};
