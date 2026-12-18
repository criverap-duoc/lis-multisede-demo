import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useSessionStore } from '../../../store/useSessionStore';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { SincronizacionPage } from '../SincronizacionPage';

describe('SincronizacionPage', () => {
  it('muestra error inicial en Viña del Mar, permite reintentar y actualiza a Al día', async () => {
    useSessionStore.getState().loginAs('demo-tecnologo');
    renderWithProviders(<SincronizacionPage />);

    // Tecnólogo ve Providencia (Pendiente) y Viña del Mar (Error o conflicto)
    expect(await screen.findByText('Viña del Mar')).toBeInTheDocument();
    expect(screen.getByText('Error o conflicto')).toBeInTheDocument();
    expect(screen.getByText('Pendiente')).toBeInTheDocument();

    const user = userEvent.setup();
    const retryVinaBtn = screen.getByRole('button', {
      name: /reintentar sincronización de viña del mar/i,
    });
    await user.click(retryVinaBtn);

    await waitFor(() => {
      expect(screen.queryByText('Error o conflicto')).not.toBeInTheDocument();
    });

    expect(screen.getByText('Al día')).toBeInTheDocument();
    expect(
      screen.getByText(/sincronización completada para viña del mar: estado al día/i),
    ).toBeInTheDocument();
  });

  it('falla de forma determinista 1 de cada 3 reintentos', async () => {
    useSessionStore.getState().loginAs('demo-tecnologo');
    renderWithProviders(<SincronizacionPage />);

    const retryVinaBtn = await screen.findByRole('button', {
      name: /reintentar sincronización de viña del mar/i,
    });

    const user = userEvent.setup();

    // Intento 1: éxito
    await user.click(retryVinaBtn);
    expect(await screen.findByText('Al día')).toBeInTheDocument();

    // Intento 2: éxito
    await user.click(
      screen.getByRole('button', { name: /reintentar sincronización de viña del mar/i }),
    );
    await waitFor(() => {
      expect(screen.getByText('Al día')).toBeInTheDocument();
    });

    // Intento 3: fallo determinista 1 de cada 3 veces
    await user.click(
      screen.getByRole('button', { name: /reintentar sincronización de viña del mar/i }),
    );

    expect(await screen.findByText(/conflicto transitorio/i)).toBeInTheDocument();
    expect(await screen.findByText('Error o conflicto')).toBeInTheDocument();
  });
});
