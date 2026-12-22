import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  PackagePlus,
  Truck,
  BarChart2,
  Box,
  ChevronRight,
  Menu,
  Database,
  X,
  Building2
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSidebar } from '../contexts/SidebarContext';
import './sidebar.css';

type SectionKey = 'entrada' | 'inventario' | 'salidas' | 'maestros' | 'reportes';

const Sidebar: React.FC = () => {
  const { isDrawerOpen, openDrawer, closeDrawer, toggleSidebar } = useSidebar();
  const { effectiveVisor, lineaNegocio } = useAuth();
  const location = useLocation();

  const isEntradaActive = location.pathname.startsWith('/entrada');
  const isInventarioActive = location.pathname.startsWith('/inventario');
  const isSalidasActive = location.pathname.startsWith('/salida');
  const isMaestrosActive = location.pathname.startsWith('/maestros');
  const isReportesActive = location.pathname.startsWith('/reportes');

  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    entrada: isEntradaActive,
    inventario: isInventarioActive || (!isEntradaActive && !isSalidasActive && !isMaestrosActive && !isReportesActive),
    salidas: isSalidasActive,
    maestros: isMaestrosActive,
    reportes: isReportesActive
  });

  // Abrir automáticamente la sección correspondiente a la ruta activa
  useEffect(() => {
    if (isEntradaActive) setOpenSections((prev) => ({ ...prev, entrada: true }));
    if (isInventarioActive) setOpenSections((prev) => ({ ...prev, inventario: true }));
    if (isSalidasActive) setOpenSections((prev) => ({ ...prev, salidas: true }));
    if (isMaestrosActive) setOpenSections((prev) => ({ ...prev, maestros: true }));
    if (isReportesActive) setOpenSections((prev) => ({ ...prev, reportes: true }));
  }, [isEntradaActive, isInventarioActive, isSalidasActive, isMaestrosActive, isReportesActive]);

  // Cerrar el drawer con tecla Escape
  useEffect(() => {
    if (!isDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerOpen, closeDrawer]);

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openSectionFromRail = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: true }));
    openDrawer();
  };

  const isIntermediacion = effectiveVisor === 'intermediacion';

  return (
    <>
      {/* 1. DESKTOP MINI RAIL (72px, iconos con indicador activo dinámico FP/INT) */}
      <aside
        className="sidebar-rail opl-sidebar-rail"
        data-linea={lineaNegocio}
        aria-label="Navegación rápida"
      >
        <div className="h-16 w-full flex items-center justify-center border-b border-slate-200/90 shrink-0">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Abrir menú de navegación"
            title="Abrir menú"
            className="rail-toggle-btn sb-focus w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex flex-col items-center gap-1.5 py-4 w-full flex-1">
          <button
            type="button"
            className={`rail-item sb-focus ${isEntradaActive ? 'active' : ''}`}
            onClick={() => openSectionFromRail('entrada')}
            aria-label="Entrada"
          >
            <PackagePlus size={18} aria-hidden="true" />
            <span className="rail-tooltip">Entrada</span>
          </button>

          <button
            type="button"
            className={`rail-item sb-focus ${isInventarioActive ? 'active' : ''}`}
            onClick={() => openSectionFromRail('inventario')}
            aria-label="Inventario"
          >
            <Box size={18} aria-hidden="true" />
            <span className="rail-tooltip">Inventario</span>
          </button>

          <button
            type="button"
            className={`rail-item sb-focus ${isSalidasActive ? 'active' : ''}`}
            onClick={() => openSectionFromRail('salidas')}
            aria-label="Salidas"
          >
            <Truck size={18} aria-hidden="true" />
            <span className="rail-tooltip">Salidas</span>
          </button>

          <div className="w-7 h-px bg-slate-200 my-2" aria-hidden="true" />

          <button
            type="button"
            className={`rail-item sb-focus ${isMaestrosActive ? 'active' : ''}`}
            onClick={() => openSectionFromRail('maestros')}
            aria-label="Datos maestros"
          >
            <Database size={18} aria-hidden="true" />
            <span className="rail-tooltip">Datos maestros</span>
          </button>

          <button
            type="button"
            className={`rail-item sb-focus ${isReportesActive ? 'active' : ''}`}
            onClick={() => openSectionFromRail('reportes')}
            aria-label="Reportes"
          >
            <BarChart2 size={18} aria-hidden="true" />
            <span className="rail-tooltip">Reportes</span>
          </button>
        </nav>
      </aside>

      {/* 2. DRAWER OVERLAY (Superpuesto en escritorio y móvil) */}
      <aside
        className={`sidebar sidebar-drawer opl-sidebar-drawer ${isDrawerOpen ? 'open' : ''}`}
        data-linea={lineaNegocio}
        aria-label="Menú principal"
        aria-hidden={!isDrawerOpen}
      >
        {/* Cabecera con identidad visual de línea de negocio */}
        <div className="px-4 h-16 flex items-center justify-between gap-3 border-b border-slate-200/90 shrink-0 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shadow-sm shrink-0 ${
                isIntermediacion
                  ? 'bg-gradient-to-br from-emerald-600 to-emerald-700'
                  : 'bg-gradient-to-br from-blue-600 to-blue-700'
              }`}
              aria-hidden="true"
            >
              {isIntermediacion ? <Truck size={17} /> : <Building2 size={17} />}
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-slate-900 tracking-[-0.015em] leading-tight truncate">
                {isIntermediacion ? 'Intermediación' : 'Farmacias Privadas'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Cerrar menú"
            title="Cerrar menú (Esc)"
            className="sb-focus w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:text-slate-800 text-slate-500 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Navegación principal */}
        <nav className="px-3 py-4 flex-1 overflow-y-auto space-y-5">
          {/* Grupo: OPERACIONES */}
          <div>
            <div className="px-2.5 pb-2 text-[10.5px] font-bold uppercase tracking-[0.07em] text-slate-400">
              Operaciones
            </div>

            <div className="space-y-1">
              {/* ENTRADA */}
              <div>
                <button
                  type="button"
                  aria-expanded={openSections.entrada}
                  onClick={() => toggleSection('entrada')}
                  className={`sb-group-btn sb-focus ${isEntradaActive ? 'is-active' : ''} ${
                    openSections.entrada ? 'is-open' : ''
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="sb-group-icon" aria-hidden="true">
                      <PackagePlus size={16} />
                    </span>
                    <span className="truncate">Entrada</span>
                  </span>
                  <ChevronRight size={15} className="sb-chevron" aria-hidden="true" />
                </button>

                {openSections.entrada && (
                  <div className="sb-sublist">
                    <NavLink
                      to="/entrada/pre-aviso"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Pre-aviso
                    </NavLink>
                    <NavLink
                      to="/entrada"
                      end
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Recepción
                    </NavLink>
                  </div>
                )}
              </div>

              {/* INVENTARIO */}
              <div>
                <button
                  type="button"
                  aria-expanded={openSections.inventario}
                  onClick={() => toggleSection('inventario')}
                  className={`sb-group-btn sb-focus ${isInventarioActive ? 'is-active' : ''} ${
                    openSections.inventario ? 'is-open' : ''
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="sb-group-icon" aria-hidden="true">
                      <Box size={16} />
                    </span>
                    <span className="truncate">Inventario</span>
                  </span>
                  <ChevronRight size={15} className="sb-chevron" aria-hidden="true" />
                </button>

                {openSections.inventario && (
                  <div className="sb-sublist">
                    <NavLink
                      to="/inventario/stock-almacen"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Stock por almacén (MB52)
                    </NavLink>
                    <NavLink
                      to="/inventario"
                      end
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Registro de ajustes
                    </NavLink>
                    <NavLink
                      to="/inventario/traspasos"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Traslado de almacén
                    </NavLink>
                    <NavLink
                      to="/inventario/mermas"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Mermas
                    </NavLink>
                    <NavLink
                      to="/inventario/conteos"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Conteo cíclico
                    </NavLink>
                    <NavLink
                      to="/inventario/muestras"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Muestreo ISP
                    </NavLink>
                    <NavLink
                      to="/inventario/entradas-especiales"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Entradas especiales
                    </NavLink>
                  </div>
                )}
              </div>

              {/* SALIDAS */}
              <div>
                <button
                  type="button"
                  aria-expanded={openSections.salidas}
                  onClick={() => toggleSection('salidas')}
                  className={`sb-group-btn sb-focus ${isSalidasActive ? 'is-active' : ''} ${
                    openSections.salidas ? 'is-open' : ''
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="sb-group-icon" aria-hidden="true">
                      <Truck size={16} />
                    </span>
                    <span className="truncate">Salidas</span>
                  </span>
                  <ChevronRight size={15} className="sb-chevron" aria-hidden="true" />
                </button>

                {openSections.salidas && (
                  <div className="sb-sublist">
                    <NavLink
                      to="/salida"
                      end
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      En curso / Picking
                    </NavLink>
                    <NavLink
                      to="/salida/despachos"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Despachos realizados
                    </NavLink>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="h-px bg-slate-200/80 mx-2" aria-hidden="true" />

          {/* Grupo: GESTIÓN Y REPORTES */}
          <div>
            <div className="px-2.5 pb-2 text-[10.5px] font-bold uppercase tracking-[0.07em] text-slate-400">
              Gestión y Reportes
            </div>

            <div className="space-y-1">
              {/* DATOS MAESTROS */}
              <div>
                <button
                  type="button"
                  aria-expanded={openSections.maestros}
                  onClick={() => toggleSection('maestros')}
                  className={`sb-group-btn sb-focus ${isMaestrosActive ? 'is-active' : ''} ${
                    openSections.maestros ? 'is-open' : ''
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="sb-group-icon" aria-hidden="true">
                      <Database size={16} />
                    </span>
                    <span className="truncate">Datos maestros</span>
                  </span>
                  <ChevronRight size={15} className="sb-chevron" aria-hidden="true" />
                </button>

                {openSections.maestros && (
                  <div className="sb-sublist">
                    <NavLink
                      to="/maestros/clientes"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Clientes
                    </NavLink>
                    <NavLink
                      to="/maestros/materiales"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Materiales
                    </NavLink>
                    <NavLink
                      to="/maestros/proveedores"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Proveedores
                    </NavLink>
                  </div>
                )}
              </div>

              {/* REPORTES */}
              <div>
                <button
                  type="button"
                  aria-expanded={openSections.reportes}
                  onClick={() => toggleSection('reportes')}
                  className={`sb-group-btn sb-focus ${isReportesActive ? 'is-active' : ''} ${
                    openSections.reportes ? 'is-open' : ''
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="sb-group-icon" aria-hidden="true">
                      <BarChart2 size={16} />
                    </span>
                    <span className="truncate">Reportes</span>
                  </span>
                  <ChevronRight size={15} className="sb-chevron" aria-hidden="true" />
                </button>

                {openSections.reportes && (
                  <div className="sb-sublist">
                    <NavLink
                      to="/reportes"
                      end
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Resumen ejecutivo
                    </NavLink>
                    <NavLink
                      to="/reportes/conciliacion"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Conciliación y desfases
                    </NavLink>
                    <NavLink
                      to="/reportes/operacion"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Operación global
                    </NavLink>
                    <NavLink
                      to="/reportes/cierres"
                      onClick={closeDrawer}
                      className={({ isActive }) => `sb-sublink sb-focus ${isActive ? 'active' : ''}`}
                    >
                      Cierres e histórico
                    </NavLink>
                  </div>
                )}
              </div>
            </div>
          </div>
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;