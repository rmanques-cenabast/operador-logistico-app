import React from 'react';
import { Navigate } from 'react-router-dom';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import Header from '../components/Header';
import { useAuth } from '../contexts/AuthContext';
import { WorkersSyncPanel } from '../components/settings/WorkersSyncPanel';
import '../components/settings/settings.css';

export type SettingsSection = 'sincronizacion';

interface SettingsProps {
  activeSection?: SettingsSection;
}

const Settings: React.FC<SettingsProps> = ({ activeSection = 'sincronizacion' }) => {
  const { user, lineaNegocio } = useAuth();

  if (user && user.role !== 'admin') {
    return (
      <>
        <Header showSearch={false} />
        <div
          className="settings-workspace flex flex-col min-h-[calc(100vh-64px)] bg-slate-50 w-full"
          data-linea={lineaNegocio}
        >
          <main className="px-6 py-12 w-full flex-1 flex items-center justify-center">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 max-w-md text-center space-y-3">
              <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
                <ShieldAlert size={22} aria-hidden="true" />
              </div>
              <h1 className="text-base font-bold text-slate-900">Acceso restringido</h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                La sección de Configuración del sistema está disponible únicamente para usuarios con rol Administrador.
              </p>
            </div>
          </main>
        </div>
      </>
    );
  }

  if (activeSection !== 'sincronizacion') {
    return <Navigate to="/configuracion/sincronizacion" replace />;
  }

  return (
    <>
      <Header showSearch={false} />
      <div
        className="settings-workspace flex flex-col min-h-[calc(100vh-64px)] bg-slate-50 w-full"
        data-linea={lineaNegocio}
      >
        <main className="px-6 py-5 w-full flex-1 space-y-4">
          {/* Cabecera compacta + pestaña de sección integrada */}
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/90 pb-3">
            <div className="min-w-0">
              <h1 className="text-[22px] font-bold tracking-[-0.02em] text-slate-900 leading-tight">
                Configuración
              </h1>
              <p className="text-[13px] text-slate-500 mt-0.5 leading-snug">
                Control de procesos automáticos de integración con SAP y cierre diario de inventario.
              </p>
            </div>

            <nav aria-label="Secciones de configuración" className="flex items-center gap-1.5 bg-slate-200/60 p-1 rounded-lg">
              <button
                type="button"
                aria-current="page"
                className="stg-focus inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-white shadow-sm cursor-pointer"
                style={{ color: 'var(--stg-accent)' }}
              >
                <RefreshCw size={13} aria-hidden="true" />
                Sincronización
              </button>
            </nav>
          </header>

          {/* Contenido de la sección activa */}
          <WorkersSyncPanel />
        </main>
      </div>
    </>
  );
};

export default Settings;
