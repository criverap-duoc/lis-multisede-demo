import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '../../../App';
import { useSessionStore } from '../../../store/useSessionStore';
import { renderWithProviders } from '../../../test/renderWithProviders';

describe('SedeRouteGuard', () => {
  it('bloquea una sede no asignada al usuario y muestra página 403', () => {
    useSessionStore.getState().loginAs('demo-tecnologo');

    renderWithProviders(<AppRoutes />, {
      initialEntries: ['/sedes/concepcion/ordenes'],
    });

    expect(screen.getByRole('heading', { name: /acceso denegado a la sede/i })).toBeInTheDocument();
    expect(screen.getByText(/HTTP 403/i)).toBeInTheDocument();
    expect(screen.getByText(/concepcion/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ir a providencia/i })).toBeInTheDocument();
  });

  it('muestra 403 cuando el identificador de sede en la URL no existe', () => {
    useSessionStore.getState().loginAs('demo-admin');

    renderWithProviders(<AppRoutes />, {
      initialEntries: ['/sedes/sede-inexistente/ordenes'],
    });

    expect(screen.getByRole('heading', { name: /acceso denegado a la sede/i })).toBeInTheDocument();
    expect(screen.getByText(/HTTP 403/i)).toBeInTheDocument();
  });

  it('permite acceder cuando la sede sí pertenece al usuario', async () => {
    useSessionStore.getState().loginAs('demo-visualizador');

    renderWithProviders(<AppRoutes />, {
      initialEntries: ['/sedes/santiago-centro/ordenes'],
    });

    expect(
      await screen.findByRole('heading', { name: /órdenes de laboratorio — santiago centro/i }),
    ).toBeInTheDocument();
  });
});
