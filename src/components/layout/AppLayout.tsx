import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Button } from 'primereact/button';
import { Dropdown, type DropdownChangeEvent } from 'primereact/dropdown';
import { Tag } from 'primereact/tag';
import { getAllowedSedes, getRoleForSede } from '../../domain/permissions';
import type { SedeId } from '../../domain/types';
import { useSessionStore } from '../../store/useSessionStore';

export function AppLayout() {
  const usuario = useSessionStore((state) => state.usuario);
  const activeSedeId = useSessionStore((state) => state.activeSedeId);
  const setActiveSedeId = useSessionStore((state) => state.setActiveSedeId);
  const logout = useSessionStore((state) => state.logout);
  const navigate = useNavigate();
  const location = useLocation();

  if (!usuario) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const allowedSedes = getAllowedSedes(usuario);
  const effectiveSedeId = activeSedeId ?? allowedSedes[0]?.id ?? null;
  const activeRole = getRoleForSede(usuario, effectiveSedeId);

  const handleSedeChange = (event: DropdownChangeEvent) => {
    const nextSede = event.value as SedeId;
    setActiveSedeId(nextSede);
    if (location.pathname.includes('/sincronizacion')) {
      navigate(`/sedes/${nextSede}/sincronizacion`);
    } else {
      navigate(`/sedes/${nextSede}/ordenes`);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>

      <header className="app-header">
        <div className="header-top">
          <div className="header-brand">
            <i className="pi pi-heart-fill brand-icon" aria-hidden="true" />
            <div>
              <span className="brand-title">LIS Multisede</span>
              <Tag value="DEMO · DATOS FICTICIOS" severity="warning" className="demo-badge" />
            </div>
          </div>

          <div className="header-controls">
            <div className="sede-selector-group">
              <label htmlFor="sede-selector" className="sede-selector-label">
                Sede activa
              </label>
              <Dropdown
                inputId="sede-selector"
                value={effectiveSedeId}
                options={allowedSedes}
                optionLabel="nombre"
                optionValue="id"
                onChange={handleSedeChange}
                placeholder="Seleccionar sede"
                aria-label="Seleccionar sede activa"
                className="sede-dropdown"
              />
            </div>

            <div className="user-summary">
              <div className="user-text">
                <span className="user-name">{usuario.nombre}</span>
                {activeRole && <span className="user-role">Rol en sede: {activeRole}</span>}
              </div>
              <Button
                label="Cambiar usuario"
                icon="pi pi-sign-out"
                severity="secondary"
                outlined
                size="small"
                onClick={handleLogout}
              />
            </div>
          </div>
        </div>

        <nav className="app-nav" aria-label="Navegación principal">
          {effectiveSedeId && (
            <NavLink
              to={`/sedes/${effectiveSedeId}/ordenes`}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              <i className="pi pi-list" aria-hidden="true" />
              <span>Órdenes de sede</span>
            </NavLink>
          )}
          <NavLink
            to="/consolidado"
            className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
          >
            <i className="pi pi-chart-bar" aria-hidden="true" />
            <span>Consolidado multisede</span>
          </NavLink>
          <NavLink
            to="/sincronizacion"
            className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
          >
            <i className="pi pi-sync" aria-hidden="true" />
            <span>Sincronización</span>
          </NavLink>
        </nav>
      </header>

      <main id="main-content" className="app-main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
