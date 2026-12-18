import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from 'primereact/button';
import { Calendar } from 'primereact/calendar';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { Message } from 'primereact/message';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { apiClient } from '../../api/client';
import { EXAMENES_CATALOGO, PRIORIDADES_ORDEN } from '../../domain/generator';
import { can } from '../../domain/permissions';
import type { SedeId } from '../../domain/types';
import { useSessionStore } from '../../store/useSessionStore';

function toLocalDateOnly(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDateYyyyMmDd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const nuevaOrdenSchema = z
  .object({
    pacienteCodigo: z
      .string()
      .trim()
      .regex(/^PAC-\d{6}$/, 'Use el código anónimo con formato PAC-000123 (sin nombres).'),
    examen: z.string().trim().min(1, 'Seleccione un examen del catálogo.'),
    prioridad: z.enum(['Normal', 'Urgente']),
    fecha: z
      .custom<Date | null>(
        (value) => value instanceof Date && !Number.isNaN(value.getTime()),
        'Seleccione una fecha válida.',
      )
      .refine((value) => {
        if (!value) {
          return false;
        }
        return toLocalDateOnly(value).getTime() <= toLocalDateOnly(new Date()).getTime();
      }, 'La fecha de la orden no puede ser futura.'),
    motivoUrgencia: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.prioridad === 'Urgente') {
      const motivo = (data.motivoUrgencia ?? '').trim();
      if (motivo.length < 5) {
        ctx.addIssue({
          code: 'custom',
          path: ['motivoUrgencia'],
          message: 'El motivo es obligatorio (mínimo 5 caracteres) cuando la prioridad es Urgente.',
        });
      }
    }
  });

export type NuevaOrdenFormValues = z.infer<typeof nuevaOrdenSchema>;

interface NuevaOrdenDialogProps {
  visible: boolean;
  sedeId: SedeId;
  sedeNombre: string;
  onHide: () => void;
  onCreated?: (folio: string) => void;
}

export function NuevaOrdenDialog({
  visible,
  sedeId,
  sedeNombre,
  onHide,
  onCreated,
}: NuevaOrdenDialogProps) {
  const usuario = useSessionStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const puedeCrear = can(usuario, 'ordenes:crear', sedeId);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<NuevaOrdenFormValues>({
    resolver: zodResolver(nuevaOrdenSchema),
    defaultValues: {
      pacienteCodigo: '',
      examen: '',
      prioridad: 'Normal',
      fecha: new Date(),
      motivoUrgencia: '',
    },
  });

  const prioridadActual = watch('prioridad');

  useEffect(() => {
    if (visible) {
      reset({
        pacienteCodigo: '',
        examen: '',
        prioridad: 'Normal',
        fecha: new Date(),
        motivoUrgencia: '',
      });
    }
  }, [visible, reset]);

  const mutation = useMutation({
    mutationFn: (values: NuevaOrdenFormValues) =>
      apiClient.createOrden({
        sedeId,
        pacienteCodigo: values.pacienteCodigo.trim(),
        examen: values.examen,
        prioridad: values.prioridad,
        fecha: formatDateYyyyMmDd(values.fecha ?? new Date()),
        motivoUrgencia:
          values.prioridad === 'Urgente' ? (values.motivoUrgencia ?? '').trim() : undefined,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['ordenes', sedeId] });
      void queryClient.invalidateQueries({ queryKey: ['consolidado'] });
      onCreated?.(created.folio);
      onHide();
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (!puedeCrear) {
      return;
    }
    mutation.mutate(values);
  });

  return (
    <Dialog
      header={`Nueva orden de examen — ${sedeNombre}`}
      visible={visible}
      onHide={onHide}
      modal
      className="nueva-orden-dialog"
      style={{ width: 'min(36rem, 94vw)' }}
    >
      <form onSubmit={onSubmit} noValidate className="orden-form">
        {!puedeCrear && (
          <Message
            severity="warn"
            text="Tu rol en esta sede es de solo lectura; el envío está deshabilitado."
          />
        )}

        {mutation.isError && (
          <Message
            severity="error"
            text={
              mutation.error instanceof Error
                ? mutation.error.message
                : 'No se pudo registrar la orden.'
            }
          />
        )}

        <div className="form-field">
          <label htmlFor="campo-paciente" className="form-label">
            Código anónimo de paciente *
          </label>
          <Controller
            name="pacienteCodigo"
            control={control}
            render={({ field }) => (
              <InputText
                id="campo-paciente"
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                placeholder="PAC-000123"
                disabled={!puedeCrear}
                invalid={Boolean(errors.pacienteCodigo)}
                aria-invalid={Boolean(errors.pacienteCodigo)}
                aria-describedby={errors.pacienteCodigo ? 'error-paciente' : 'help-paciente'}
              />
            )}
          />
          <small id="help-paciente" className="field-help">
            Formato requerido: PAC-XXXXXX (nunca ingresar nombres reales).
          </small>
          {errors.pacienteCodigo && (
            <small id="error-paciente" role="alert" className="field-error">
              {errors.pacienteCodigo.message}
            </small>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="campo-examen" className="form-label">
            Examen solicitado *
          </label>
          <Controller
            name="examen"
            control={control}
            render={({ field }) => (
              <Dropdown
                inputId="campo-examen"
                value={field.value}
                options={[...EXAMENES_CATALOGO]}
                onChange={(e) => field.onChange(e.value ?? '')}
                onBlur={field.onBlur}
                placeholder="Seleccione un examen"
                disabled={!puedeCrear}
                invalid={Boolean(errors.examen)}
                aria-invalid={Boolean(errors.examen)}
                aria-describedby={errors.examen ? 'error-examen' : undefined}
                pt={{
                  input: {
                    'aria-invalid': Boolean(errors.examen),
                    'aria-describedby': errors.examen ? 'error-examen' : undefined,
                  },
                }}
              />
            )}
          />
          {errors.examen && (
            <small id="error-examen" role="alert" className="field-error">
              {errors.examen.message}
            </small>
          )}
        </div>

        <div className="form-row-two">
          <div className="form-field">
            <label htmlFor="campo-prioridad" className="form-label">
              Prioridad *
            </label>
            <Controller
              name="prioridad"
              control={control}
              render={({ field }) => (
                <Dropdown
                  inputId="campo-prioridad"
                  value={field.value}
                  options={[...PRIORIDADES_ORDEN]}
                  onChange={(e) => field.onChange(e.value)}
                  onBlur={field.onBlur}
                  disabled={!puedeCrear}
                  invalid={Boolean(errors.prioridad)}
                  aria-invalid={Boolean(errors.prioridad)}
                  aria-describedby={errors.prioridad ? 'error-prioridad' : undefined}
                  pt={{
                    input: {
                      'aria-invalid': Boolean(errors.prioridad),
                      'aria-describedby': errors.prioridad ? 'error-prioridad' : undefined,
                    },
                  }}
                />
              )}
            />
            {errors.prioridad && (
              <small id="error-prioridad" role="alert" className="field-error">
                {errors.prioridad.message}
              </small>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="campo-fecha" className="form-label">
              Fecha de solicitud *
            </label>
            <Controller
              name="fecha"
              control={control}
              render={({ field }) => (
                <Calendar
                  inputId="campo-fecha"
                  value={field.value}
                  onChange={(e) => field.onChange(e.value ?? null)}
                  onBlur={field.onBlur}
                  dateFormat="yy-mm-dd"
                  maxDate={new Date()}
                  showIcon
                  disabled={!puedeCrear}
                  invalid={Boolean(errors.fecha)}
                  pt={{
                    input: {
                      'aria-invalid': Boolean(errors.fecha),
                      'aria-describedby': errors.fecha ? 'error-fecha' : undefined,
                    },
                  }}
                />
              )}
            />
            {errors.fecha && (
              <small id="error-fecha" role="alert" className="field-error">
                {errors.fecha.message}
              </small>
            )}
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="campo-motivo" className="form-label">
            Motivo de urgencia {prioridadActual === 'Urgente' ? '*' : '(opcional)'}
          </label>
          <Controller
            name="motivoUrgencia"
            control={control}
            render={({ field }) => (
              <InputTextarea
                id="campo-motivo"
                rows={3}
                value={field.value ?? ''}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                placeholder={
                  prioridadActual === 'Urgente'
                    ? 'Describa el criterio clínico de urgencia...'
                    : 'Solo obligatorio si la prioridad es Urgente'
                }
                disabled={!puedeCrear}
                invalid={Boolean(errors.motivoUrgencia)}
                aria-invalid={Boolean(errors.motivoUrgencia)}
                aria-describedby={errors.motivoUrgencia ? 'error-motivo' : undefined}
              />
            )}
          />
          {errors.motivoUrgencia && (
            <small id="error-motivo" role="alert" className="field-error">
              {errors.motivoUrgencia.message}
            </small>
          )}
        </div>

        <div className="dialog-footer">
          <Button type="button" label="Cancelar" outlined severity="secondary" onClick={onHide} />
          <Button
            type="submit"
            label={mutation.isPending ? 'Guardando...' : 'Crear orden'}
            icon="pi pi-check"
            disabled={!puedeCrear || mutation.isPending}
            loading={mutation.isPending}
          />
        </div>
      </form>
    </Dialog>
  );
}
