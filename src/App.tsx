import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PrimeReactProvider } from 'primereact/api';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SedeRouteGuard } from './components/auth/SedeRouteGuard';
import { AppLayout } from './components/layout/AppLayout';
import { getAllowedSedeIds } from './domain/permissions';
import { ConsolidadoPage } from './features/consolidado/ConsolidadoPage';
import { OrdenesPage } from './features/ordenes/OrdenesPage';
import { SincronizacionPage } from './features/sincronizacion/SincronizacionPage';
import { LoginPage } from './pages/LoginPage';
import { useSessionStore } from './store/useSessionStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000,
      refetchOnWindowFocus: false,
    },
  },
});

function RootRedirect() {
  const usuario = useSessionStore((state) => state.usuario);
  const activeSedeId = useSessionStore((state) => state.activeSedeId);

  if (!usuario) {
    return <Navigate to="/login" replace />;
  }

  const targetSede = activeSedeId ?? getAllowedSedeIds(usuario)[0];
  if (targetSede) {
    return <Navigate to={`/sedes/${targetSede}/ordenes`} replace />;
  }

  return <Navigate to="/consolidado" replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<AppLayout />}>
        <Route index element={<RootRedirect />} />
        <Route path="/consolidado" element={<ConsolidadoPage />} />
        <Route path="/sincronizacion" element={<SincronizacionPage />} />

        <Route path="/sedes/:sedeId" element={<SedeRouteGuard />}>
          <Route index element={<Navigate to="ordenes" replace />} />
          <Route path="ordenes" element={<OrdenesPage />} />
          <Route path="sincronizacion" element={<SincronizacionPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <PrimeReactProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </QueryClientProvider>
    </PrimeReactProvider>
  );
}

export default App;
