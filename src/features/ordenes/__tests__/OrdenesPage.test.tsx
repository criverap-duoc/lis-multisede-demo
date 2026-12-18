import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '../../../App';
import { dbQueryOrdenes, resolveRequestUser } from '../../../mocks/db';
import { server } from '../../../mocks/server';
import { useSessionStore } from '../../../store/useSessionStore';
import { renderWithProviders } from '../../../test/renderWithProviders';
import type { EstadoOrden, SedeId } from '../../../domain/types';

describe('OrdenesPage', () => {
  it('solicita la página correcta al paginar y muestra las filas correspondientes', async () => {
    const requestedPages: number[] = [];

    server.use(
      http.get('/api/ordenes', ({ request }) => {
        const usuario = resolveRequestUser(request.headers.get('x-demo-user-id'));
        const url = new URL(request.url);
        const page = Number(url.searchParams.get('page') ?? '1');
        requestedPages.push(page);

        const result = dbQueryOrdenes(usuario, {
          sedeId: (url.searchParams.get('sedeId') ?? '') as SedeId,
          page,
          pageSize: Number(url.searchParams.get('pageSize') ?? '15'),
          sortField: 'fecha',
          sortOrder: -1,
          search: url.searchParams.get('search') ?? '',
          estado: (url.searchParams.get('estado') ?? '') as EstadoOrden | '',
        });

        return HttpResponse.json(result);
      }),
    );

    useSessionStore.getState().loginAs('demo-admin');
    renderWithProviders(<AppRoutes />, {
      initialEntries: ['/sedes/santiago-centro/ordenes'],
    });

    // Esperar a que cargue la primera página
    expect(await screen.findByText(/1\.600/i)).toBeInTheDocument();
    expect(requestedPages).toContain(1);

    const rowsPage1 = screen.getAllByRole('row');
    // 1 cabecera + 15 filas de la página 1
    expect(rowsPage1).toHaveLength(16);
    const firstFolioPage1 = rowsPage1[1]?.textContent ?? '';

    const user = userEvent.setup();
    const page2Button = screen.getByRole('button', { name: /page 2|página 2|2/i });
    await user.click(page2Button);

    await waitFor(() => {
      expect(requestedPages).toContain(2);
    });

    await waitFor(() => {
      const rowsPage2 = screen.getAllByRole('row');
      expect(rowsPage2).toHaveLength(16);
      expect(rowsPage2[1]?.textContent).not.toBe(firstFolioPage1);
    });
  });
});
