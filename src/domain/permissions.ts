import { getSedeById, isValidSedeId } from './sedes';
import type { Permiso, RolSede, Sede, SedeId, Usuario } from './types';

/**
 * Ocultar o deshabilitar botones en el cliente es solo UX;
 * la autorización real siempre vive en el backend.
 */
const ROLE_PERMISSIONS: Record<RolSede, readonly Permiso[]> = {
  ADMIN: [
    'ordenes:ver',
    'ordenes:crear',
    'ordenes:validar',
    'consolidado:ver',
    'sync:ver',
    'sync:reintentar',
  ],
  TECNOLOGO: [
    'ordenes:ver',
    'ordenes:crear',
    'ordenes:validar',
    'consolidado:ver',
    'sync:ver',
    'sync:reintentar',
  ],
  VISUALIZADOR: ['ordenes:ver', 'consolidado:ver', 'sync:ver'],
};

export const DEMO_USERS: readonly Usuario[] = [
  {
    id: 'demo-admin',
    nombre: 'Dra. Sofía Morales (Demo)',
    etiquetaDemo: 'Admin: todas las sedes',
    descripcion: 'Acceso completo a las 4 sedes ficticias, creación, validación y sincronización.',
    rolesPorSede: {
      'santiago-centro': 'ADMIN',
      providencia: 'ADMIN',
      'vina-del-mar': 'ADMIN',
      concepcion: 'ADMIN',
    },
  },
  {
    id: 'demo-tecnologo',
    nombre: 'TM. Javier Rojas (Demo)',
    etiquetaDemo: 'Tecnólogo: Providencia y Viña, puede validar',
    descripcion:
      'Operación clínica y validación únicamente en Providencia y Viña del Mar; sin acceso a Santiago Centro ni Concepción.',
    rolesPorSede: {
      providencia: 'TECNOLOGO',
      'vina-del-mar': 'TECNOLOGO',
    },
  },
  {
    id: 'demo-visualizador',
    nombre: 'Recepción Santiago (Demo)',
    etiquetaDemo: 'Visualizador: solo lectura en Santiago Centro',
    descripcion:
      'Solo lectura en Santiago Centro; no puede crear órdenes, validar ni reintentar sincronización.',
    rolesPorSede: {
      'santiago-centro': 'VISUALIZADOR',
    },
  },
] as const;

export function getDemoUserById(userId: string): Usuario | undefined {
  return DEMO_USERS.find((user) => user.id === userId);
}

export function getRoleForSede(usuario: Usuario | null, sedeId?: SedeId | null): RolSede | null {
  if (!usuario || !sedeId) {
    return null;
  }
  return usuario.rolesPorSede[sedeId] ?? null;
}

export function hasSedeAccess(
  usuario: Usuario | null,
  sedeId: string | undefined,
): sedeId is SedeId {
  if (!usuario || !isValidSedeId(sedeId)) {
    return false;
  }
  return Boolean(usuario.rolesPorSede[sedeId]);
}

export function getAllowedSedeIds(usuario: Usuario | null): SedeId[] {
  if (!usuario) {
    return [];
  }
  return Object.keys(usuario.rolesPorSede).filter((id): id is SedeId =>
    Boolean(usuario.rolesPorSede[id as SedeId]),
  );
}

export function getAllowedSedes(usuario: Usuario | null): Sede[] {
  return getAllowedSedeIds(usuario).map(getSedeById);
}

export function can(usuario: Usuario | null, permiso: Permiso, sedeId?: SedeId | null): boolean {
  if (!usuario) {
    return false;
  }

  // Si se evalúa sobre una sede específica, el rol debe existir en esa sede.
  if (sedeId) {
    const rol = getRoleForSede(usuario, sedeId);
    if (!rol) {
      return false;
    }
    return ROLE_PERMISSIONS[rol].includes(permiso);
  }

  // Sin sedeId (p. ej. vista consolidada), basta con tener el permiso en al menos una sede asignada.
  const rolesAsignados = Object.values(usuario.rolesPorSede).filter((rol): rol is RolSede =>
    Boolean(rol),
  );
  return rolesAsignados.some((rol) => ROLE_PERMISSIONS[rol].includes(permiso));
}
