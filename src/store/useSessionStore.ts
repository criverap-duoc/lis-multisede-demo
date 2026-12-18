import { create } from 'zustand';
import { getAllowedSedeIds, getDemoUserById, hasSedeAccess } from '../domain/permissions';
import type { SedeId, Usuario } from '../domain/types';

interface SessionState {
  usuario: Usuario | null;
  activeSedeId: SedeId | null;
  loginAs: (userId: string) => void;
  logout: () => void;
  setActiveSedeId: (sedeId: SedeId) => void;
}

/**
 * Store de Zustand exclusivo para sesión demo en memoria y sede activa.
 * El estado de servidor vive exclusivamente en TanStack React Query.
 */
export const useSessionStore = create<SessionState>((set, get) => ({
  usuario: null,
  activeSedeId: null,

  loginAs: (userId) => {
    const usuario = getDemoUserById(userId) ?? null;
    if (!usuario) {
      return;
    }
    const allowed = getAllowedSedeIds(usuario);
    set({
      usuario,
      activeSedeId: allowed[0] ?? null,
    });
  },

  logout: () => {
    set({
      usuario: null,
      activeSedeId: null,
    });
  },

  setActiveSedeId: (sedeId) => {
    const { usuario } = get();
    if (hasSedeAccess(usuario, sedeId)) {
      set({ activeSedeId: sedeId });
    }
  },
}));
