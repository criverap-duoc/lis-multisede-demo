import { SEDES } from './sedes';
import type { EstadoOrden, Orden, PrioridadOrden, SedeId, SyncSede } from './types';

export const TOTAL_INITIAL_ORDERS = 5000;

export const EXAMENES_CATALOGO: readonly string[] = [
  'Hemograma completo',
  'Perfil bioquímico (12 parámetros)',
  'Glucosa en ayunas',
  'Perfil lipídico',
  'Hormona tiroestimulante (TSH)',
  'Hemoglobina glicosilada (HbA1c)',
  'Creatinina sérica y VFG',
  'Orina completa',
  'Proteína C reactiva (PCR)',
  'Electrolitos plasmáticos (Na/K/Cl)',
  'Pruebas hepáticas (GOT/GPT/GGT)',
  'Ferritina sérica',
] as const;

export const ESTADOS_ORDEN: readonly EstadoOrden[] = [
  'Pendiente',
  'En proceso',
  'Validado',
  'Entregado',
] as const;

export const PRIORIDADES_ORDEN: readonly PrioridadOrden[] = ['Normal', 'Urgente'] as const;

const MOTIVOS_URGENCIA: readonly string[] = [
  'Paciente en servicio de urgencia con sospecha de sepsis',
  'Control preoperatorio inmediato',
  'Descompensación metabólica aguda en observación',
  'Solicitud prioritaria de UCI para ajuste terapéutico',
];

/**
 * PRNG determinista Mulberry32 con semilla fija, sin dependencias externas.
 */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function padNumber(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

function formatDateOffset(baseUtcMs: number, daysAgo: number): string {
  const date = new Date(baseUtcMs - daysAgo * 86_400_000);
  const year = date.getUTCFullYear();
  const month = padNumber(date.getUTCMonth() + 1, 2);
  const day = padNumber(date.getUTCDate(), 2);
  return `${year}-${month}-${day}`;
}

// Pesos de distribución por sede para sumar exactamente 5.000 órdenes ficticias
const SEDE_DISTRIBUTION: readonly { sedeId: SedeId; codigo: string; count: number }[] = [
  { sedeId: 'santiago-centro', codigo: 'SCLC', count: 1600 },
  { sedeId: 'providencia', codigo: 'SCLP', count: 1350 },
  { sedeId: 'vina-del-mar', codigo: 'VINA', count: 1100 },
  { sedeId: 'concepcion', codigo: 'CONC', count: 950 },
];

export function generateInitialOrders(seed = 20261218): Orden[] {
  const rand = createSeededRandom(seed);
  // Fecha ancla fija en el pasado reciente para determinismo entre sesiones y pruebas
  const baseDateUtcMs = Date.UTC(2026, 11, 17);
  const orders: Orden[] = [];

  for (const dist of SEDE_DISTRIBUTION) {
    for (let i = 1; i <= dist.count; i += 1) {
      const estadoRoll = rand();
      let estado: EstadoOrden = 'Entregado';
      if (estadoRoll < 0.2) {
        estado = 'Pendiente';
      } else if (estadoRoll < 0.45) {
        estado = 'En proceso';
      } else if (estadoRoll < 0.72) {
        estado = 'Validado';
      }

      const prioridad: PrioridadOrden = rand() < 0.16 ? 'Urgente' : 'Normal';
      const examen =
        EXAMENES_CATALOGO[Math.floor(rand() * EXAMENES_CATALOGO.length)] ?? 'Hemograma completo';
      const daysAgo = Math.floor(rand() * 45);
      const patientNumeric = 1 + Math.floor(rand() * 4800);
      const folio = `ORD-${dist.codigo}-${padNumber(i, 5)}`;

      const orden: Orden = {
        id: folio,
        folio,
        sedeId: dist.sedeId,
        pacienteCodigo: `PAC-${padNumber(patientNumeric, 6)}`,
        examen,
        estado,
        prioridad,
        fecha: formatDateOffset(baseDateUtcMs, daysAgo),
      };

      if (prioridad === 'Urgente') {
        orden.motivoUrgencia =
          MOTIVOS_URGENCIA[Math.floor(rand() * MOTIVOS_URGENCIA.length)] ??
          'Prioridad clínica urgente';
      }

      orders.push(orden);
    }
  }

  // Ordenar por fecha descendente y folio descendente por defecto
  orders.sort((a, b) => {
    if (a.fecha !== b.fecha) {
      return a.fecha > b.fecha ? -1 : 1;
    }
    return a.folio > b.folio ? -1 : 1;
  });

  return orders;
}

export function generateInitialSyncStates(referenceNowMs = Date.now()): SyncSede[] {
  const bySede = new Map(SEDES.map((s) => [s.id, s]));

  return [
    {
      sedeId: 'santiago-centro',
      sedeNombre: bySede.get('santiago-centro')?.nombre ?? 'Santiago Centro',
      estado: 'Al día',
      ultimaSyncIso: new Date(referenceNowMs - 2 * 60_000).toISOString(),
      intentosFallidos: 0,
      detalle: 'Cola de mensajería HL7/LIS sin eventos pendientes.',
    },
    {
      sedeId: 'providencia',
      sedeNombre: bySede.get('providencia')?.nombre ?? 'Providencia',
      estado: 'Pendiente',
      ultimaSyncIso: new Date(referenceNowMs - 7 * 60_000).toISOString(),
      intentosFallidos: 0,
      detalle: '3 resultados validados en cola local esperando envío al nodo central.',
    },
    {
      sedeId: 'vina-del-mar',
      sedeNombre: bySede.get('vina-del-mar')?.nombre ?? 'Viña del Mar',
      estado: 'Error o conflicto',
      ultimaSyncIso: new Date(referenceNowMs - 24 * 60_000).toISOString(),
      intentosFallidos: 2,
      detalle: 'Error de versión en lote #418 (conflicto de réplica en sede regional).',
    },
    {
      sedeId: 'concepcion',
      sedeNombre: bySede.get('concepcion')?.nombre ?? 'Concepción',
      estado: 'Desactualizada',
      ultimaSyncIso: new Date(referenceNowMs - 95 * 60_000).toISOString(),
      intentosFallidos: 1,
      detalle: 'Sin reporte de latido (heartbeat) hace más de 90 minutos.',
    },
  ];
}
