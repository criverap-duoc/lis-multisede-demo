import type { Sede, SedeId } from './types';

export const SEDES: readonly Sede[] = [
  {
    id: 'santiago-centro',
    nombre: 'Santiago Centro',
    codigo: 'SCL-C',
    ciudad: 'Santiago',
  },
  {
    id: 'providencia',
    nombre: 'Providencia',
    codigo: 'SCL-P',
    ciudad: 'Santiago',
  },
  {
    id: 'vina-del-mar',
    nombre: 'Viña del Mar',
    codigo: 'VINA',
    ciudad: 'Viña del Mar',
  },
  {
    id: 'concepcion',
    nombre: 'Concepción',
    codigo: 'CONC',
    ciudad: 'Concepción',
  },
] as const;

export const SEDE_IDS: readonly SedeId[] = SEDES.map((s) => s.id);

export function isValidSedeId(value: string | undefined | null): value is SedeId {
  if (!value) {
    return false;
  }
  return SEDE_IDS.includes(value as SedeId);
}

export function getSedeById(sedeId: SedeId): Sede {
  const sede = SEDES.find((item) => item.id === sedeId);
  if (!sede) {
    throw new Error(`Sede desconocida: ${sedeId}`);
  }
  return sede;
}
