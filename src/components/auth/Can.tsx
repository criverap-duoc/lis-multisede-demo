import type { ReactNode } from 'react';
import { can } from '../../domain/permissions';
import type { Permiso, SedeId } from '../../domain/types';
import { useSessionStore } from '../../store/useSessionStore';

interface CanProps {
  permiso: Permiso;
  sedeId?: SedeId | null;
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * Componente declarativo de UX para mostrar u ocultar controles según permisos.
 * Ocultar o deshabilitar botones en el cliente es solo UX; la autorización real vive en el backend.
 */
export function Can({ permiso, sedeId, fallback = null, children }: CanProps) {
  const usuario = useSessionStore((state) => state.usuario);
  const activeSedeId = useSessionStore((state) => state.activeSedeId);
  const targetSede = sedeId === undefined ? activeSedeId : sedeId;

  if (!can(usuario, permiso, targetSede)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
