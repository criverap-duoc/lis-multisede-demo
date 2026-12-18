import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useSessionStore } from '../../../store/useSessionStore';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { NuevaOrdenDialog } from '../NuevaOrdenDialog';

describe('NuevaOrdenDialog', () => {
  it('valida campos obligatorios, fecha no futura y motivo obligatorio cuando prioridad es Urgente', async () => {
    useSessionStore.getState().loginAs('demo-admin');

    renderWithProviders(
      <NuevaOrdenDialog
        visible
        sedeId="santiago-centro"
        sedeNombre="Santiago Centro"
        onHide={() => undefined}
      />,
    );

    const user = userEvent.setup();

    // Enviar vacío debe mostrar errores vinculados con aria-invalid y aria-describedby
    await user.click(screen.getByRole('button', { name: /crear orden/i }));

    const pacienteInput = screen.getByLabelText(/código anónimo de paciente/i);
    expect(await screen.findByText(/formato PAC-000123/i)).toBeInTheDocument();
    expect(pacienteInput).toHaveAttribute('aria-invalid', 'true');
    expect(pacienteInput).toHaveAttribute('aria-describedby', 'error-paciente');
    expect(screen.getByText(/seleccione un examen del catálogo/i)).toBeInTheDocument();

    // Completar paciente válido y examen
    await user.type(pacienteInput, 'PAC-000999');

    // Abrir Dropdown de examen y elegir la primera opción
    const examenTrigger = document.getElementById('campo-examen');
    expect(examenTrigger).not.toBeNull();
    await user.click(examenTrigger!);
    const examenOption = await screen.findByRole('option', { name: /hemograma completo/i });
    await user.click(examenOption);

    // Probar fecha futura
    const fechaInput = screen.getByLabelText(/fecha de solicitud/i);
    fireEvent.change(fechaInput, { target: { value: '2099-01-15' } });
    fireEvent.blur(fechaInput);

    // Cambiar prioridad a Urgente
    const prioridadTrigger = document.getElementById('campo-prioridad');
    expect(prioridadTrigger).not.toBeNull();
    await user.click(prioridadTrigger!);
    const urgenteOption = await screen.findByRole('option', { name: /^urgente$/i });
    await user.click(urgenteOption);

    await user.click(screen.getByRole('button', { name: /crear orden/i }));

    expect(
      await screen.findByText(/la fecha de la orden no puede ser futura/i),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/el motivo es obligatorio.*cuando la prioridad es urgente/i),
    ).toBeInTheDocument();

    const motivoInput = screen.getByLabelText(/motivo de urgencia/i);
    expect(motivoInput).toHaveAttribute('aria-invalid', 'true');
    expect(motivoInput).toHaveAttribute('aria-describedby', 'error-motivo');
  });

  it('deshabilita el envío cuando el usuario no tiene permiso ordenes:crear', async () => {
    useSessionStore.getState().loginAs('demo-visualizador');

    renderWithProviders(
      <NuevaOrdenDialog
        visible
        sedeId="santiago-centro"
        sedeNombre="Santiago Centro"
        onHide={() => undefined}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /crear orden/i })).toBeDisabled();
    });
    expect(screen.getByText(/solo lectura/i)).toBeInTheDocument();
  });
});
