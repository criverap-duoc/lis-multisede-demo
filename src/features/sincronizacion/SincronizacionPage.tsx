import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from 'primereact/button';
import { Card } from 'primereact/card';
import { Message } from 'primereact/message';
import { Skeleton } from 'primereact/skeleton';
import { Tag } from 'primereact/tag';
import { apiClient } from '../../api/client';
import { can, getAllowedSedeIds } from '../../domain/permissions';
import type { EstadoSync, SedeId, SyncSede } from '../../domain/types';
import { useSessionStore } from '../../store/useSessionStore';

interface SyncTagMeta {
  severity: 'success' | 'info' | 'warning' | 'danger';
  icon: string;
}

const SYNC_TAG_META: Record<EstadoSync, SyncTagMeta> = {
  'Al día': { severity: 'success', icon: 'pi pi-check-circle' },
  Pendiente: { severity: 'info', icon: 'pi pi-clock' },
  Sincronizando: { severity: 'info', icon: 'pi pi-spin pi-spinner' },
  'Error o conflicto': { severity: 'danger', icon: 'pi pi-exclamation-triangle' },
  Desactualizada: { severity: 'warning', icon: 'pi pi-history' },
};

export function formatHaceCuanto(isoTimestamp: string, nowMs = Date.now()): string {
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) {
    return 'fecha desconocida';
  }
  const diffSeconds = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSeconds < 60) {
    return 'hace unos segundos';
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `hace ${diffMinutes} min`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `hace ${diffHours} h`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return `hace ${diffDays} d`;
}

export function SincronizacionPage() {
  const usuario = useSessionStore((state) => state.usuario);
  const allowedSedeIds = getAllowedSedeIds(usuario);
  const queryClient = useQueryClient();

  const [retryingSedeId, setRetryingSedeId] = useState<SedeId | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');
  const [lastRetryError, setLastRetryError] = useState<string | null>(null);

  /**
   * Se usa polling periódico con refetchInterval (15s) adecuado para una demo estática con MSW.
   * En producción real con múltiples estaciones clínicas, conviene reemplazar o complementar
   * el polling con Server-Sent Events (SSE) o WebSockets para recibir eventos push de estado
   * de réplica con menor latencia y menor tráfico de red.
   */
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['sync', usuario?.id, allowedSedeIds],
    queryFn: () => apiClient.getSyncStates(),
    enabled: Boolean(usuario),
    refetchInterval: 15_000,
  });

  /**
   * Sin actualizaciones optimistas: tratándose de datos clínicos y estado de réplica
   * de laboratorio, nunca asumimos éxito antes de que el backend confirme la sincronización.
   */
  const retryMutation = useMutation({
    mutationFn: (sedeId: SedeId) => apiClient.retrySync(sedeId),
    onMutate: (sedeId) => {
      setRetryingSedeId(sedeId);
      setLastRetryError(null);
      setLiveAnnouncement(`Sincronizando sede ${sedeId}...`);
    },
    onSuccess: (updated) => {
      setLiveAnnouncement(
        `Sincronización completada para ${updated.sedeNombre}: estado ${updated.estado}.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['sync'] });
    },
    onError: (err, sedeId) => {
      const msg =
        err instanceof Error ? err.message : `Error al reintentar sincronización de ${sedeId}.`;
      setLastRetryError(msg);
      setLiveAnnouncement(msg);
      void queryClient.invalidateQueries({ queryKey: ['sync'] });
    },
    onSettled: () => {
      setRetryingSedeId(null);
    },
  });

  return (
    <section aria-labelledby="sync-heading" className="page-section">
      <div className="page-header">
        <div>
          <p className="eyebrow">Monitoreo periódico cada 15 s (sin actualizaciones optimistas)</p>
          <h1 id="sync-heading">Sincronización por sede</h1>
        </div>

        <Button
          label="Actualizar ahora"
          icon="pi pi-refresh"
          outlined
          onClick={() => void refetch()}
        />
      </div>

      {/* Región aria-live="polite" para anunciar cambios de estado a lectores de pantalla */}
      <div aria-live="polite" className="sync-live-banner">
        {liveAnnouncement ? <span>{liveAnnouncement}</span> : null}
      </div>

      {lastRetryError && <Message severity="error" className="mb-3 w-full" text={lastRetryError} />}

      {isError && (
        <div className="error-panel" role="alert">
          <Message
            severity="error"
            text={
              error instanceof Error
                ? error.message
                : 'No se pudo consultar el estado de sincronización.'
            }
          />
          <Button label="Reintentar consulta" icon="pi pi-refresh" onClick={() => void refetch()} />
        </div>
      )}

      {isPending ? (
        <div className="sync-grid" aria-busy="true" aria-label="Cargando estados de sincronización">
          {Array.from({ length: 4 }, (_, idx) => (
            <Skeleton key={idx} height="10rem" />
          ))}
        </div>
      ) : (
        <div className="sync-grid">
          {(data ?? []).map((item: SyncSede) => {
            const isRetryingThisSede = retryMutation.isPending && retryingSedeId === item.sedeId;
            const visualEstado: EstadoSync = isRetryingThisSede ? 'Sincronizando' : item.estado;
            const tagMeta = SYNC_TAG_META[visualEstado];
            const puedeReintentar = can(usuario, 'sync:reintentar', item.sedeId);

            return (
              <Card key={item.sedeId} className="sync-card">
                <div className="sync-card-header">
                  <h2>{item.sedeNombre}</h2>
                  <Tag value={visualEstado} icon={tagMeta.icon} severity={tagMeta.severity} />
                </div>

                <p className="sync-timestamp">
                  Última sincronización: {formatHaceCuanto(item.ultimaSyncIso)}
                </p>
                <p className="sync-detail">{item.detalle}</p>

                <div className="sync-card-footer">
                  <span className="sync-attempts">
                    Intentos fallidos recientes: {item.intentosFallidos}
                  </span>
                  <Button
                    label={isRetryingThisSede ? 'Sincronizando...' : 'Reintentar'}
                    icon="pi pi-replay"
                    size="small"
                    disabled={!puedeReintentar || retryMutation.isPending}
                    loading={isRetryingThisSede}
                    onClick={() => retryMutation.mutate(item.sedeId)}
                    aria-label={`Reintentar sincronización de ${item.sedeNombre}`}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
