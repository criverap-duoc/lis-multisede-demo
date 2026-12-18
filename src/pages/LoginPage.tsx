import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from 'primereact/button';
import { Card } from 'primereact/card';
import { Message } from 'primereact/message';
import { Tag } from 'primereact/tag';
import { DEMO_USERS, getAllowedSedeIds, hasSedeAccess } from '../domain/permissions';
import { getSedeById } from '../domain/sedes';
import { useSessionStore } from '../store/useSessionStore';

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const loginAs = useSessionStore((state) => state.loginAs);
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const handleSelectUser = (userId: string) => {
    loginAs(userId);
    const updatedUser = useSessionStore.getState().usuario;
    const allowedSedes = getAllowedSedeIds(updatedUser);
    const firstSede = allowedSedes[0];

    if (state?.from && state.from.startsWith('/sedes/')) {
      const requestedSede = state.from.split('/')[2];
      if (hasSedeAccess(updatedUser, requestedSede)) {
        navigate(state.from, { replace: true });
        return;
      }
    }

    if (firstSede) {
      navigate(`/sedes/${firstSede}/ordenes`, { replace: true });
    } else {
      navigate('/consolidado', { replace: true });
    }
  };

  return (
    <div className="login-wrapper">
      <Card className="login-card">
        <div className="login-header">
          <div className="brand-mark" aria-hidden="true">
            <i className="pi pi-heart-fill" />
          </div>
          <div>
            <p className="eyebrow">Demo Frontend — Arquitectura Multisede</p>
            <h1>Sistema de Información de Laboratorio (LIS)</h1>
          </div>
        </div>

        <Message
          severity="info"
          className="w-full mb-4"
          text="Datos 100% ficticios generados determinísticamente. Esta aplicación no pertenece a ninguna empresa ni utiliza información clínica real. Sesión simulada solo en memoria."
        />

        <section aria-labelledby="demo-users-title">
          <h2 id="demo-users-title" className="section-subtitle">
            Seleccione un perfil demo para iniciar sesión
          </h2>
          <div className="demo-users-grid">
            {DEMO_USERS.map((user) => {
              const sedesText = Object.entries(user.rolesPorSede)
                .map(
                  ([sedeId, rol]) =>
                    `${getSedeById(sedeId as keyof typeof user.rolesPorSede).nombre} (${rol})`,
                )
                .join(' · ');

              return (
                <div key={user.id} className="demo-user-option">
                  <div className="demo-user-info">
                    <div className="demo-user-top">
                      <strong>{user.nombre}</strong>
                      <Tag
                        value={
                          Object.keys(user.rolesPorSede).length === 4
                            ? '4 sedes'
                            : `${Object.keys(user.rolesPorSede).length} sede(s)`
                        }
                        severity="secondary"
                      />
                    </div>
                    <p className="demo-user-desc">{user.descripcion}</p>
                    <p className="demo-user-sedes">
                      <i className="pi pi-building" aria-hidden="true" /> {sedesText}
                    </p>
                  </div>
                  <Button
                    label={user.etiquetaDemo}
                    icon="pi pi-sign-in"
                    onClick={() => handleSelectUser(user.id)}
                    className="w-full"
                  />
                </div>
              );
            })}
          </div>
        </section>
      </Card>
    </div>
  );
}
