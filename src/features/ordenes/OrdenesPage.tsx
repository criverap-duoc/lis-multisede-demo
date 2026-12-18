import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Button } from 'primereact/button';
import { Column } from 'primereact/column';
import { DataTable, type DataTableStateEvent } from 'primereact/datatable';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { Message } from 'primereact/message';
import { Skeleton } from 'primereact/skeleton';
import { Tag } from 'primereact/tag';
import { useParams } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { Can } from '../../components/auth/Can';
import { ESTADOS_ORDEN } from '../../domain/generator';
import { can } from '../../domain/permissions';
import { getSedeById } from '../../domain/sedes';
import type { EstadoOrden, Orden, OrdenesQueryParams, SedeId, SortOrder } from '../../domain/types';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useSessionStore } from '../../store/useSessionStore';
import { NuevaOrdenDialog } from './NuevaOrdenDialog';

const ESTADO_SEVERITY: Record<EstadoOrden, 'warning' | 'info' | 'success' | 'secondary'> = {
  Pendiente: 'warning',
  'En proceso': 'info',
  Validado: 'success',
  Entregado: 'secondary',
};

const ESTADO_OPTIONS: { label: string; value: EstadoOrden | '' }[] = [
  { label: 'Todos los estados', value: '' },
  ...ESTADOS_ORDEN.map((estado) => ({ label: estado, value: estado })),
];

const SKELETON_ROWS = Array.from({ length: 8 }, (_, idx) => ({ id: `skeleton-${idx}` }));

export function OrdenesPage() {
  const { sedeId } = useParams<{ sedeId: SedeId }>();
  const resolvedSedeId = sedeId ?? 'santiago-centro';
  return <OrdenesSedeView key={resolvedSedeId} sedeId={resolvedSedeId} />;
}

function OrdenesSedeView({ sedeId }: { sedeId: SedeId }) {
  const resolvedSedeId = sedeId;
  const sede = getSedeById(resolvedSedeId);
  const usuario = useSessionStore((state) => state.usuario);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sortField, setSortField] = useState<OrdenesQueryParams['sortField']>('fecha');
  const [sortOrder, setSortOrder] = useState<SortOrder>(-1);
  const [searchInput, setSearchInput] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoOrden | ''>('');
  const [dialogVisible, setDialogVisible] = useState(false);
  const [createdBanner, setCreatedBanner] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const filtros = {
    page,
    pageSize,
    sortField,
    sortOrder,
    search: debouncedSearch,
    estado: estadoFiltro,
  };

  const { data, isPending, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['ordenes', resolvedSedeId, filtros],
    queryFn: () =>
      apiClient.getOrdenes({
        sedeId: resolvedSedeId,
        ...filtros,
      }),
    placeholderData: keepPreviousData,
  });

  const puedeCrear = can(usuario, 'ordenes:crear', resolvedSedeId);

  const handlePage = (event: DataTableStateEvent) => {
    const nextRows = event.rows ?? pageSize;
    const nextPage = Math.floor((event.first ?? 0) / nextRows) + 1;
    setPage(nextPage);
    setPageSize(nextRows);
  };

  const handleSort = (event: DataTableStateEvent) => {
    const nextField = (event.sortField as OrdenesQueryParams['sortField']) ?? 'fecha';
    const nextOrder: SortOrder = event.sortOrder === 1 ? 1 : -1;
    setSortField(nextField);
    setSortOrder(nextOrder);
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setEstadoFiltro('');
    setPage(1);
  };

  return (
    <section aria-labelledby="ordenes-heading" className="page-section">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            Sede {sede.codigo} · {sede.ciudad}
          </p>
          <h1 id="ordenes-heading">Órdenes de laboratorio — {sede.nombre}</h1>
        </div>

        <div className="page-header-actions">
          <Can
            permiso="ordenes:validar"
            sedeId={resolvedSedeId}
            fallback={<Tag value="Solo lectura" icon="pi pi-eye" severity="secondary" />}
          >
            <Tag value="Puede validar resultados" icon="pi pi-verified" severity="success" />
          </Can>

          <Button
            label="Nueva orden"
            icon="pi pi-plus"
            disabled={!puedeCrear}
            onClick={() => setDialogVisible(true)}
            aria-label={
              puedeCrear
                ? 'Nueva orden'
                : 'Nueva orden (deshabilitado: tu rol no permite crear órdenes en esta sede)'
            }
          />
        </div>
      </div>

      {createdBanner && (
        <Message
          severity="success"
          className="mb-3 w-full"
          text={`Orden ${createdBanner} creada correctamente en ${sede.nombre}.`}
        />
      )}

      <div className="filters-bar" role="search" aria-label="Filtros de órdenes">
        <div className="filter-group filter-search">
          <label htmlFor="ordenes-search" className="filter-label">
            Buscar por folio, código de paciente o examen
          </label>
          <InputText
            id="ordenes-search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Ej. ORD-SCLC, PAC-000123 o Hemograma"
            className="w-full"
          />
        </div>

        <div className="filter-group filter-estado">
          <label htmlFor="ordenes-estado" className="filter-label">
            Estado
          </label>
          <Dropdown
            inputId="ordenes-estado"
            value={estadoFiltro}
            options={ESTADO_OPTIONS}
            onChange={(e) => {
              setEstadoFiltro((e.value ?? '') as EstadoOrden | '');
              setPage(1);
            }}
            placeholder="Todos los estados"
            className="w-full"
          />
        </div>

        <div className="filter-actions">
          <Button
            type="button"
            label="Limpiar filtros"
            icon="pi pi-filter-slash"
            outlined
            severity="secondary"
            onClick={handleClearFilters}
            disabled={!searchInput && !estadoFiltro}
          />
        </div>
      </div>

      {isError && (
        <div className="error-panel" role="alert">
          <Message
            severity="error"
            text={
              error instanceof Error
                ? error.message
                : 'Error al cargar las órdenes desde el servidor simulado.'
            }
          />
          <Button label="Reintentar carga" icon="pi pi-refresh" onClick={() => void refetch()} />
        </div>
      )}

      {isPending ? (
        <div
          aria-busy="true"
          aria-label="Cargando órdenes de laboratorio"
          className="skeleton-table"
        >
          {SKELETON_ROWS.map((row) => (
            <div key={row.id} className="skeleton-row">
              <Skeleton width="14%" height="1.5rem" />
              <Skeleton width="14%" height="1.5rem" />
              <Skeleton width="28%" height="1.5rem" />
              <Skeleton width="14%" height="1.5rem" />
              <Skeleton width="12%" height="1.5rem" />
              <Skeleton width="12%" height="1.5rem" />
            </div>
          ))}
        </div>
      ) : (
        <div className="table-card">
          <div className="table-meta-bar">
            <span>
              Total en sede con filtros actuales:{' '}
              <strong>{data?.meta.total.toLocaleString('es-CL') ?? 0}</strong> órdenes
            </span>
            {isFetching && (
              <span className="fetching-badge" aria-live="polite">
                <i className="pi pi-spin pi-spinner" aria-hidden="true" /> Actualizando...
              </span>
            )}
          </div>

          <DataTable
            value={data?.data ?? []}
            lazy
            paginator
            first={(page - 1) * pageSize}
            rows={pageSize}
            totalRecords={data?.meta.total ?? 0}
            rowsPerPageOptions={[10, 15, 25, 50]}
            onPage={handlePage}
            onSort={handleSort}
            sortField={sortField}
            sortOrder={sortOrder}
            dataKey="id"
            stripedRows
            emptyMessage={
              <div className="empty-state">
                <i className="pi pi-inbox empty-icon" aria-hidden="true" />
                <p>No se encontraron órdenes que coincidan con los filtros actuales.</p>
                <Button
                  label="Restablecer filtros"
                  icon="pi pi-filter-slash"
                  outlined
                  onClick={handleClearFilters}
                />
              </div>
            }
          >
            <Column field="folio" header="Folio" sortable />
            <Column field="pacienteCodigo" header="Paciente (Anónimo)" sortable />
            <Column field="examen" header="Examen" sortable />
            <Column
              field="estado"
              header="Estado"
              sortable
              body={(orden: Orden) => (
                <Tag value={orden.estado} severity={ESTADO_SEVERITY[orden.estado]} />
              )}
            />
            <Column
              field="prioridad"
              header="Prioridad"
              sortable
              body={(orden: Orden) => (
                <Tag
                  value={orden.prioridad}
                  severity={orden.prioridad === 'Urgente' ? 'danger' : 'secondary'}
                  icon={orden.prioridad === 'Urgente' ? 'pi pi-bolt' : 'pi pi-minus'}
                />
              )}
            />
            <Column field="fecha" header="Fecha" sortable />
          </DataTable>
        </div>
      )}

      <NuevaOrdenDialog
        visible={dialogVisible}
        sedeId={resolvedSedeId}
        sedeNombre={sede.nombre}
        onHide={() => setDialogVisible(false)}
        onCreated={(folio) => setCreatedBanner(folio)}
      />
    </section>
  );
}
