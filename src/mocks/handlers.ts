import { delay, http, HttpResponse } from 'msw';
import {
  ApiHttpError,
  dbCreateOrden,
  dbGetConsolidado,
  dbGetSyncStates,
  dbQueryOrdenes,
  dbRetrySync,
  resolveRequestUser,
} from './db';
import type { CreateOrdenInput, EstadoOrden, OrdenesQueryParams, SedeId } from '../domain/types';

const SIMULATED_DELAY_MS = import.meta.env.MODE === 'test' ? 0 : 120;

function handleError(error: unknown): HttpResponse<{ message: string }> {
  if (error instanceof ApiHttpError) {
    return HttpResponse.json({ message: error.message }, { status: error.status });
  }
  return HttpResponse.json({ message: 'Error interno en la API simulada.' }, { status: 500 });
}

export const handlers = [
  http.get('/api/ordenes', async ({ request }) => {
    if (SIMULATED_DELAY_MS > 0) {
      await delay(SIMULATED_DELAY_MS);
    }
    try {
      const usuario = resolveRequestUser(request.headers.get('x-demo-user-id'));
      const url = new URL(request.url);
      const sortOrderRaw = Number(url.searchParams.get('sortOrder') ?? '-1');
      const params: OrdenesQueryParams = {
        sedeId: (url.searchParams.get('sedeId') ?? '') as SedeId,
        page: Number(url.searchParams.get('page') ?? '1'),
        pageSize: Number(url.searchParams.get('pageSize') ?? '15'),
        sortField: (url.searchParams.get('sortField') ||
          'fecha') as OrdenesQueryParams['sortField'],
        sortOrder: sortOrderRaw === 1 ? 1 : -1,
        search: url.searchParams.get('search') ?? '',
        estado: (url.searchParams.get('estado') ?? '') as EstadoOrden | '',
      };

      const result = dbQueryOrdenes(usuario, params);
      return HttpResponse.json(result);
    } catch (error) {
      return handleError(error);
    }
  }),

  http.post('/api/ordenes', async ({ request }) => {
    if (SIMULATED_DELAY_MS > 0) {
      await delay(SIMULATED_DELAY_MS);
    }
    try {
      const usuario = resolveRequestUser(request.headers.get('x-demo-user-id'));
      const body = (await request.json()) as CreateOrdenInput;
      const created = dbCreateOrden(usuario, body);
      return HttpResponse.json(created, { status: 201 });
    } catch (error) {
      return handleError(error);
    }
  }),

  http.get('/api/consolidado', async ({ request }) => {
    if (SIMULATED_DELAY_MS > 0) {
      await delay(SIMULATED_DELAY_MS);
    }
    try {
      const usuario = resolveRequestUser(request.headers.get('x-demo-user-id'));
      const result = dbGetConsolidado(usuario);
      return HttpResponse.json(result);
    } catch (error) {
      return handleError(error);
    }
  }),

  http.get('/api/sync', async ({ request }) => {
    if (SIMULATED_DELAY_MS > 0) {
      await delay(SIMULATED_DELAY_MS);
    }
    try {
      const usuario = resolveRequestUser(request.headers.get('x-demo-user-id'));
      const result = dbGetSyncStates(usuario);
      return HttpResponse.json(result);
    } catch (error) {
      return handleError(error);
    }
  }),

  http.post('/api/sync/:sedeId/retry', async ({ request, params }) => {
    if (SIMULATED_DELAY_MS > 0) {
      await delay(SIMULATED_DELAY_MS);
    }
    try {
      const usuario = resolveRequestUser(request.headers.get('x-demo-user-id'));
      const sedeId = String(params.sedeId ?? '');
      const updated = dbRetrySync(usuario, sedeId);
      return HttpResponse.json(updated);
    } catch (error) {
      return handleError(error);
    }
  }),
];
