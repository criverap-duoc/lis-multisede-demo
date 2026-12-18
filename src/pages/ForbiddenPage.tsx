import { Link } from 'react-router-dom';
import { Button } from 'primereact/button';
import { Card } from 'primereact/card';
import { Tag } from 'primereact/tag';
import { getAllowedSedes } from '../domain/permissions';
import { useSessionStore } from '../store/useSessionStore';

interface ForbiddenPageProps {
  requestedSedeId?: string;
}

export function ForbiddenPage({ requestedSedeId }: ForbiddenPageProps) {
  const usuario = useSessionStore((state) => state.usuario);
  const allowedSedes = getAllowedSedes(usuario);
  const fallbackSede = allowedSedes[0];

  return (
    <section aria-labelledby="forbidden-title" className="forbidden-section">
      <Card className="forbidden-card">
        <div className="forbidden-header">
          <Tag value="HTTP 403" severity="danger" icon="pi pi-lock" />
          <h1 id="forbidden-title">Acceso denegado a la sede</h1>
        </div>

        <p className="forbidden-copy">
          La sede solicitada (<code>{requestedSedeId ?? 'desconocida'}</code>) no está asignada a tu
          perfil actual o no existe en el sistema.
        </p>

        {usuario && (
          <div className="forbidden-meta">
            <p>
              <strong>Usuario activo:</strong> {usuario.nombre}
            </p>
            <p>
              <strong>Sedes permitidas:</strong>{' '}
              {allowedSedes.map((s) => `${s.nombre} (${usuario.rolesPorSede[s.id]})`).join(', ')}
            </p>
          </div>
        )}

        <div className="forbidden-actions">
          {fallbackSede && (
            <Link to={`/sedes/${fallbackSede.id}/ordenes`} className="no-underline">
              <Button label={`Ir a ${fallbackSede.nombre}`} icon="pi pi-arrow-left" />
            </Link>
          )}
          <Link to="/consolidado" className="no-underline">
            <Button label="Ver consolidado" icon="pi pi-chart-bar" outlined />
          </Link>
        </div>
      </Card>
    </section>
  );
}
