import { describe, expect, it } from 'vitest';
import { can, getAllowedSedeIds, getDemoUserById, hasSedeAccess } from '../permissions';

describe('can() y permisos por sede', () => {
  it('retorna false cuando no hay usuario autenticado', () => {
    expect(can(null, 'ordenes:ver', 'santiago-centro')).toBe(false);
    expect(can(null, 'consolidado:ver')).toBe(false);
  });

  it('permite todas las acciones al Admin en las 4 sedes', () => {
    const admin = getDemoUserById('demo-admin') ?? null;
    expect(getAllowedSedeIds(admin)).toHaveLength(4);
    expect(can(admin, 'ordenes:crear', 'santiago-centro')).toBe(true);
    expect(can(admin, 'ordenes:validar', 'concepcion')).toBe(true);
    expect(can(admin, 'sync:reintentar', 'vina-del-mar')).toBe(true);
  });

  it('restringe al Tecnólogo únicamente a Providencia y Viña del Mar', () => {
    const tecnologo = getDemoUserById('demo-tecnologo') ?? null;
    expect(hasSedeAccess(tecnologo, 'providencia')).toBe(true);
    expect(hasSedeAccess(tecnologo, 'vina-del-mar')).toBe(true);
    expect(hasSedeAccess(tecnologo, 'santiago-centro')).toBe(false);
    expect(hasSedeAccess(tecnologo, 'concepcion')).toBe(false);

    expect(can(tecnologo, 'ordenes:validar', 'providencia')).toBe(true);
    expect(can(tecnologo, 'ordenes:crear', 'vina-del-mar')).toBe(true);
    expect(can(tecnologo, 'ordenes:ver', 'santiago-centro')).toBe(false);
    expect(can(tecnologo, 'ordenes:validar', 'concepcion')).toBe(false);
  });

  it('limita al Visualizador a solo lectura en Santiago Centro', () => {
    const visualizador = getDemoUserById('demo-visualizador') ?? null;
    expect(getAllowedSedeIds(visualizador)).toEqual(['santiago-centro']);
    expect(can(visualizador, 'ordenes:ver', 'santiago-centro')).toBe(true);
    expect(can(visualizador, 'consolidado:ver', 'santiago-centro')).toBe(true);
    expect(can(visualizador, 'ordenes:crear', 'santiago-centro')).toBe(false);
    expect(can(visualizador, 'ordenes:validar', 'santiago-centro')).toBe(false);
    expect(can(visualizador, 'sync:reintentar', 'santiago-centro')).toBe(false);
    expect(can(visualizador, 'ordenes:ver', 'providencia')).toBe(false);
  });
});
