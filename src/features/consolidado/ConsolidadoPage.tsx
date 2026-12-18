import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from 'primereact/button';
import { Card } from 'primereact/card';
import { Column } from 'primereact/column';
import { DataTable } from 'primereact/datatable';
import { Message } from 'primereact/message';
import { Skeleton } from 'primereact/skeleton';
import { apiClient } from '../../api/client';
import { getAllowedSedeIds } from '../../domain/permissions';
import type { ConsolidadoSede } from '../../domain/types';
import { useSessionStore } from '../../store/useSessionStore';

export function ConsolidadoPage() {
  const usuario = useSessionStore((state) => state.usuario);
  const allowedSedeIds = getAllowedSedeIds(usuario);

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['consolidado', usuario?.id, allowedSedeIds],
    queryFn: () => apiClient.getConsolidado(),
    enabled: Boolean(usuario),
  });

  return (
    <section aria-labelledby="consolidado-heading" className="page-section">
      <div className="page-header">
        <div>
          <p className="eyebrow">Cálculo agregado en servidor simulado</p>
          <h1 id="consolidado-heading">Vista consolidada entre sedes</h1>
        </div>
      </div>

      <p className="section-lead">
        Totales por estado calculados únicamente sobre las sedes asignadas a tu usuario actual (
        {allowedSedeIds.length} sede{allowedSedeIds.length === 1 ? '' : 's'}).
      </p>

      {isError && (
        <div className="error-panel" role="alert">
          <Message
            severity="error"
            text={
              error instanceof Error ? error.message : 'No se pudo cargar el consolidado multisede.'
            }
          />
          <Button label="Reintentar" icon="pi pi-refresh" onClick={() => void refetch()} />
        </div>
      )}

      {isPending ? (
        <div className="kpi-grid" aria-busy="true" aria-label="Cargando consolidado">
          {Array.from({ length: 5 }, (_, idx) => (
            <Skeleton key={idx} height="5.5rem" />
          ))}
        </div>
      ) : (
        data && (
          <>
            <div className="kpi-grid">
              <Card className="kpi-card">
                <span className="kpi-label">Total general</span>
                <strong className="kpi-value">
                  {data.totalesGenerales.total.toLocaleString('es-CL')}
                </strong>
              </Card>
              <Card className="kpi-card">
                <span className="kpi-label">Pendientes</span>
                <strong className="kpi-value">
                  {data.totalesGenerales.pendiente.toLocaleString('es-CL')}
                </strong>
              </Card>
              <Card className="kpi-card">
                <span className="kpi-label">En proceso</span>
                <strong className="kpi-value">
                  {data.totalesGenerales.enProceso.toLocaleString('es-CL')}
                </strong>
              </Card>
              <Card className="kpi-card">
                <span className="kpi-label">Validados</span>
                <strong className="kpi-value">
                  {data.totalesGenerales.validado.toLocaleString('es-CL')}
                </strong>
              </Card>
              <Card className="kpi-card">
                <span className="kpi-label">Entregados</span>
                <strong className="kpi-value">
                  {data.totalesGenerales.entregado.toLocaleString('es-CL')}
                </strong>
              </Card>
            </div>

            <div className="table-card">
              <DataTable value={data.sedes} dataKey="sedeId" stripedRows>
                <Column field="sedeNombre" header="Sede permitida" />
                <Column
                  field="pendiente"
                  header="Pendiente"
                  body={(row: ConsolidadoSede) => row.pendiente.toLocaleString('es-CL')}
                />
                <Column
                  field="enProceso"
                  header="En proceso"
                  body={(row: ConsolidadoSede) => row.enProceso.toLocaleString('es-CL')}
                />
                <Column
                  field="validado"
                  header="Validado"
                  body={(row: ConsolidadoSede) => row.validado.toLocaleString('es-CL')}
                />
                <Column
                  field="entregado"
                  header="Entregado"
                  body={(row: ConsolidadoSede) => row.entregado.toLocaleString('es-CL')}
                />
                <Column
                  field="total"
                  header="Total sede"
                  body={(row: ConsolidadoSede) => (
                    <strong>{row.total.toLocaleString('es-CL')}</strong>
                  )}
                />
                <Column
                  header="Acción"
                  body={(row: ConsolidadoSede) => (
                    <Link to={`/sedes/${row.sedeId}/ordenes`} className="table-action-link">
                      Ver órdenes
                    </Link>
                  )}
                />
              </DataTable>
            </div>
          </>
        )
      )}
    </section>
  );
}
