# Notas de entrevista — `lis-multisede-demo`

Guía práctica para explicar en voz alta la arquitectura, las decisiones técnicas y las respuestas a preguntas frecuentes sobre este repositorio.

---

## 1. Mapa de archivos clave (qué hace y por qué se decidió así)

### Dominio y datos ficticios

- **`src/domain/types.ts`**: Define los tipos estrictos del dominio (`SedeId`, `Orden`, `EstadoOrden`, `PrioridadOrden`, `Usuario`, `RolSede`, `Permiso`, `SyncSede`, contratos de query/respuesta). Se centraliza para que la capa visual y la API simulada compartan exactamente los mismos contratos.
- **`src/domain/sedes.ts`**: Catálogo inmutable de las 4 sedes ficticias (`santiago-centro`, `providencia`, `vina-del-mar`, `concepcion`) y el type guard `isValidSedeId`, evitando strings mágicos dispersos.
- **`src/domain/permissions.ts`**: Contiene los 3 perfiles demo (`DEMO_USERS`), la tabla `ROLE_PERMISSIONS`, `hasSedeAccess` y el helper puro `can(usuario, permiso, sedeId)`. Se modeló el rol **por usuario y por sede** (no un rol global plano) porque en un laboratorio multisede una persona puede operar en Providencia y Viña del Mar pero no tener acceso a Concepción. Incluye el comentario explícito de que ocultar/deshabilitar botones es solo UX y la autorización real vive en el backend.
- **`src/domain/generator.ts`**: Generador determinista con PRNG `mulberry32` y semilla fija (`20261218`) sin dependencias externas. Produce exactamente 5.000 órdenes ficticias con códigos `PAC-XXXXXX` (sin nombres reales) y estados iniciales de sincronización reproducibles tanto en la app como en los tests.

### API simulada y cliente HTTP

- **`src/mocks/db.ts`**: Base de datos en memoria para la demo (`dbQueryOrdenes`, `dbCreateOrden`, `dbGetConsolidado`, `dbGetSyncStates`, `dbRetrySync`). Ejecuta paginación, orden, filtrado, cálculo del consolidado y el fallo determinista de `1 de cada 3` reintentos de sincronización en el lado "servidor", además de validar permisos por `x-demo-user-id` y devolver `403`/`400` cuando corresponde.
- **`src/mocks/handlers.ts`**: Handlers de MSW v2 (`/api/ordenes`, `/api/consolidado`, `/api/sync`, `/api/sync/:sedeId/retry`) compartidos entre el navegador (`browser.ts`) y Vitest (`server.ts`).
- **`src/mocks/fakeApi.ts`**: Respaldo en memoria con latencia simulada (`140 ms`) que envuelve `db.ts`. Si en algún entorno de producción estático el navegador bloquea el registro de `public/mockServiceWorker.js`, `src/main.tsx` activa este respaldo automáticamente para que la demo siga operativa.
- **`src/api/client.ts`**: Cliente HTTP tipado que adjunta `x-demo-user-id` desde el store de sesión, normaliza errores HTTP en `ApiClientError` y conmuta a `fakeApi` si fue habilitado el fallback.

### Estado, rutas y autorización en UI

- **`src/store/useSessionStore.ts`**: Store de Zustand minimalista solo para `usuario` (en memoria, sin `localStorage` ni tokens) y `activeSedeId`. No guarda listas de órdenes ni datos de servidor para evitar duplicar caché con React Query.
- **`src/components/auth/Can.tsx`**: Componente declarativo `<Can permiso="..." sedeId={...}>` que evalúa `can()` y muestra `children` o `fallback`.
- **`src/components/auth/SedeRouteGuard.tsx`**: Protege `/sedes/:sedeId/...`. Si no hay sesión redirige a `/login`; si la sede no existe o no pertenece al usuario renderiza `ForbiddenPage` (`403`); si es válida sincroniza `activeSedeId` en Zustand.
- **`src/components/layout/AppLayout.tsx`**: Cabecera con el selector de sede activa (PrimeReact `Dropdown` filtrado por sedes permitidas), navegación principal, enlace accesible `"Saltar al contenido principal"` y cierre de sesión.

### Módulos funcionales

- **`src/hooks/useDebouncedValue.ts`**: Hook reutilizable con `setTimeout` para retrasar `300 ms` la búsqueda textual antes de cambiar la `queryKey` de React Query.
- **`src/features/ordenes/OrdenesPage.tsx`**: Usa `key={resolvedSedeId}` para reiniciar filtros/paginación limpiamente al cambiar de sede sin efectos secundarios. Implementa `DataTable` en modo `lazy` con `placeholderData: keepPreviousData`, skeletons durante la carga inicial, estado vacío con botón de limpieza y estado de error con reintento.
- **`src/features/ordenes/NuevaOrdenDialog.tsx`**: Diálogo con React Hook Form + Zod (`superRefine` para exigir `motivoUrgencia` cuando `prioridad === 'Urgente'` y rechazar fechas futuras). Usa `Controller` sobre `InputText`, `Dropdown`, `Calendar` e `InputTextarea`, enlazando cada error con `aria-invalid` y `aria-describedby`. Deshabilita el envío según `can()`.
- **`src/features/consolidado/ConsolidadoPage.tsx`**: Consume `GET /api/consolidado` y muestra tarjetas resumen y tabla solo para las sedes permitidas al usuario, con totales calculados en el servidor simulado.
- **`src/features/sincronizacion/SincronizacionPage.tsx`**: Consulta `GET /api/sync` con `refetchInterval: 15_000` (comentando cuándo usar SSE o WebSocket en producción), muestra `Tag` con icono + texto para los 5 estados, tiempo relativo `"hace X"`, región `aria-live="polite"` y mutación `Reintentar` **sin actualizaciones optimistas**.

---

## 2. 10 preguntas técnicas probables y respuestas breves

1. **¿Por qué separaste Zustand y React Query en vez de guardar las órdenes en Zustand?**

   > "Zustand resuelve muy bien estado de cliente ligero y sincrónico como la sesión en memoria y la `activeSedeId`. Para las órdenes, el consolidado y la sincronización necesito caché por parámetros, `keepPreviousData` al paginar, invalidación al crear una orden y `refetchInterval`; React Query ya resuelve ese ciclo de vida sin reescribir flags de carga ni caché manual."

2. **¿Por qué la tabla usa modo `lazy` si los 5.000 registros están en el cliente dentro de MSW?**

   > "Porque en un LIS real un laboratorio no descarga toda su base al navegador: el backend pagina, ordena y filtra. Usar `DataTable` en modo `lazy` con un contrato `{ data, meta: { page, pageSize, total } }` deja el frontend idéntico al que hablaría con una API real, sin acoplar la UI al tamaño del dataset."

3. **¿Cómo evitas disparar una petición por cada letra en el buscador?**

   > "Con `useDebouncedValue(searchInput, 300)`. El input controla el texto al instante para no sentirse lento, pero la `queryKey` `['ordenes', sedeId, filtros]` solo cambia cuando pasa el debounce, y `keepPreviousData` mantiene visibles las filas anteriores mientras llega la respuesta."

4. **¿Qué pasa si alguien escribe a mano en la URL `/sedes/concepcion/ordenes` sin permiso?**

   > "`SedeRouteGuard` valida `hasSedeAccess(usuario, sedeId)` antes de renderizar la ruta hija y muestra una página `403` explícita con el detalle de sus sedes permitidas. Además, si llamara directo a la API simulada, el handler en `db.ts` también valida `x-demo-user-id` y devuelve `403`."

5. **Si ya ocultas o deshabilitas botones con `<Can>`, ¿para qué validar también en el backend?**

   > "Porque cualquier control en React es solo UX: un usuario técnico puede abrir DevTools o hacer un `fetch` directo. La frontera de seguridad real siempre está en el servidor; por eso el cliente solo mejora la experiencia y los handlers simulados rechazan igualmente operaciones no autorizadas."

6. **¿Por qué no hiciste optimistic updates al reintentar la sincronización?**

   > "En un sistema clínico es peligroso mostrar en verde `'Al día'` antes de que el servidor confirme que la réplica se consolidó sin conflictos. Por eso mostramos un estado transitorio de envío (`isPending` -> `'Sincronizando'`) y solo actualizamos el estado tras la respuesta del backend."

7. **¿Por qué elegiste polling con `refetchInterval` en vez de WebSockets o SSE?**

   > "Para una demo estática servida con MSW, el polling periódico con `refetchInterval` es simple, predecible y fácil de testear. En producción multisede con eventos en tiempo real, lo reemplazaría por SSE (unidireccional servidor→cliente) o WebSockets para evitar tráfico innecesario."

8. **¿Cómo manejaste los componentes controlados de PrimeReact con React Hook Form y Zod?**

   > "Usando `Controller` para `Dropdown`, `Calendar` e `InputTextarea`, y validación cruzada con `superRefine` en Zod para la regla dependiente de `prioridad === 'Urgente'`. Además pasamos `aria-invalid` y `aria-describedby` (incluso vía `pt.input` en `Calendar`/`Dropdown`) para que los lectores de pantalla asocien cada mensaje de error con su campo."

9. **¿Por qué usaste React 18 en lugar de React 19 si ya está disponible?**

   > "PrimeReact `10.9.9` usa el tema CSS clásico (`lara-light-cyan/theme.css`) y depende internamente de `react-transition-group`, que en React 19 tiene problemas de compatibilidad por la eliminación de `findDOMNode`. PrimeReact 11 exige React 19 pero cambia el sistema de temas. Fijar React 18 con PrimeReact 10 garantiza estabilidad y cero warnings."

10. **¿Qué pasa si Vercel o un navegador corporativo bloquea el Service Worker de MSW en producción?**
    > "El bootstrap en `src/main.tsx` envuelve `worker.start(...)` en `try/catch` y verifica `'serviceWorker' in navigator`. Si falla o no existe soporte, llama a `enableFakeApiFallback()`, que redirige `apiClient` al módulo `fakeApi.ts` con latencia simulada y exactamente la misma lógica de negocio en memoria."
