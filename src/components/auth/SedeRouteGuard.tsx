import { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { hasSedeAccess } from '../../domain/permissions';
import { ForbiddenPage } from '../../pages/ForbiddenPage';
import { useSessionStore } from '../../store/useSessionStore';

/**
 * Guard de rutas por sede (/sedes/:sedeId/...).
 * Valida sesión activa y pertenencia explícita de la sede al usuario;
 * si la sede no está autorizada, renderiza una página 403 clara.
 */
export function SedeRouteGuard() {
  const { sedeId } = useParams<{ sedeId: string }>();
  const location = useLocation();
  const usuario = useSessionStore((state) => state.usuario);
  const activeSedeId = useSessionStore((state) => state.activeSedeId);
  const setActiveSedeId = useSessionStore((state) => state.setActiveSedeId);

  const allowed = hasSedeAccess(usuario, sedeId);

  useEffect(() => {
    if (allowed && activeSedeId !== sedeId) {
      setActiveSedeId(sedeId);
    }
  }, [allowed, activeSedeId, sedeId, setActiveSedeId]);

  if (!usuario) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!allowed) {
    return <ForbiddenPage requestedSedeId={sedeId} />;
  }

  return <Outlet />;
}
