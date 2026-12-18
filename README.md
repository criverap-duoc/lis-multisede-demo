# LIS Multisede Demo

Demo de interfaz frontend para un Sistema de Información de Laboratorio (LIS) multisede con **5.000 órdenes ficticias** repartidas en 4 sedes (Santiago Centro, Providencia, Viña del Mar y Concepción).

> **Aviso importante:** Todos los datos de esta aplicación son **100% ficticios** (generados de forma determinista con códigos anónimos tipo `PAC-000123`). Este proyecto **no es un producto de ninguna empresa ni utiliza datos clínicos ni pacientes reales**.

## Stack técnico

- **Core:** Vite, React 18, TypeScript (`strict`), React Router DOM
- **UI y tema:** PrimeReact (`10.9.9` + tema `lara-light-cyan` CSS) + PrimeIcons
- **Estado y datos:** TanStack React Query (estado de servidor), Zustand (solo sesión demo en memoria y sede activa)
- **Formularios y validación:** React Hook Form + Zod + `@hookform/resolvers`
- **API simulada:** MSW v2 (`public/mockServiceWorker.js` en navegador y `setupServer` en pruebas) con respaldo automático en `src/mocks/fakeApi.ts` si el Service Worker no puede registrarse
- **Calidad:** Vitest, React Testing Library, `@testing-library/user-event`, `@testing-library/jest-dom`, ESLint (flat config + `react-hooks`, `--max-warnings 0`), Prettier

> **Nota sobre versión de React:** PrimeReact `11.x` exige React 19 y cambió el modelo de temas CSS; para mantener el import clásico del CSS de tema Lara claro (`primereact/resources/themes/lara-light-cyan/theme.css`) sobre una base estable con `react-transition-group`, se fijó PrimeReact `10.9.9` junto con React `18.3.1`.

## Cómo ejecutarlo (con `pnpm`)

```bash
pnpm install
pnpm dev
```

### Scripts disponibles

| Script                  | Descripción                                                               |
| ----------------------- | ------------------------------------------------------------------------- |
| `pnpm dev`              | Levanta el servidor de desarrollo Vite                                    |
| `pnpm run build`        | Ejecuta `tsc --noEmit` y genera el bundle en `dist/`                      |
| `pnpm preview`          | Sirve el build de producción localmente (con MSW o respaldo `fakeApi.ts`) |
| `pnpm run lint`         | Ejecuta ESLint con `--max-warnings 0`                                     |
| `pnpm run format:check` | Verifica formato con Prettier                                             |
| `pnpm run typecheck`    | Verificación de tipos TypeScript (`tsc --noEmit`)                         |
| `pnpm test`             | Ejecuta las pruebas con Vitest + RTL + MSW                                |

## Decisiones de diseño

1. **Separación estricta de estado (Zustand vs. React Query):** Zustand almacena únicamente el usuario demo en memoria y `activeSedeId`. Toda consulta o mutación de órdenes, consolidado y sincronización vive en React Query con claves por sede y filtros (`['ordenes', sedeId, filtros]`) y `placeholderData: keepPreviousData`.
2. **Autorización por usuario y sede:** Los permisos se modelan como matriz `(usuario, sedeId) -> rol` en `src/domain/permissions.ts`, con el helper `can(usuario, permiso, sedeId)` y el componente `<Can>`. Ocultar o deshabilitar controles en el cliente es solo UX; tanto el guard `/sedes/:sedeId/...` (página `403`) como los handlers de MSW validan acceso.
3. **Tabla lazy y búsqueda con debounce:** `OrdenesPage` usa `useDebouncedValue` para no disparar peticiones por cada tecla y delega paginación, ordenamiento y filtrado al servidor simulado.
4. **Integridad clínica sin actualizaciones optimistas:** El panel de sincronización (`SincronizacionPage`) consulta periódicamente con `refetchInterval` y espera la confirmación real del servidor antes de cambiar el estado tras pulsar **Reintentar** (el endpoint simulado falla de forma determinista 1 de cada 3 intentos). Incluye región `aria-live="polite"` e iconos + texto en cada `Tag`.
5. **Despliegue estático y CI:** Se incluye `vercel.json` con rewrite de SPA, `.github/workflows/ci.yml` y un archivo `azure-pipelines.yml` equivalente (**ejemplo sin ejecutar** en este entorno).

## Limitaciones y lo que NO cubre

- **Autenticación real:** No hay OAuth2/OIDC, JWT, cookies HttpOnly ni persistencia de sesión; los 3 botones de login simulan perfiles en memoria.
- **Backend y base de datos reales:** Toda persistencia es en memoria dentro de `src/mocks/db.ts` y se reinicia al recargar la página.
- **Integraciones clínicas reales:** No implementa mensajería HL7 v2, FHIR ni websockets/SSE reales (el monitoreo usa polling con `refetchInterval`).
- **Pipeline de Azure:** `azure-pipelines.yml` se entrega únicamente como **ejemplo sin ejecutar**.
