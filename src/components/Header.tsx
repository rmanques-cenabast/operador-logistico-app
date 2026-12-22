import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Search, LogOut, Building2, Truck, Menu, Settings, ChevronRight, ChevronDown } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSidebar } from '../contexts/SidebarContext';

interface HeaderProps {
  searchPlaceholder?: string;
  showSearch?: boolean;
}

const Header: React.FC<HeaderProps> = ({ searchPlaceholder = "Buscar Pre Avisos, OC o Productos...", showSearch = true }) => {
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, effectiveVisor, setActiveVisor, logout } = useAuth();
  const { toggleSidebar } = useSidebar();
  const isConfigRoute = location.pathname.startsWith('/configuracion');
  const isInt = effectiveVisor === 'intermediacion';
  const initials = user?.username?.substring(0, 2) || 'OP';

  useEffect(() => {
    if (!showMenu) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowMenu(false);
        triggerRef.current?.focus();
        return;
      }

      if (!menuRef.current) return;
      const items = Array.from(
        menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
      );
      if (items.length === 0) return;

      const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        items[(currentIndex + 1 + items.length) % items.length].focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        items[(currentIndex - 1 + items.length) % items.length].focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        items[0].focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        items[items.length - 1].focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showMenu]);

  return (
    <header className="top-header" style={{ position: 'sticky', top: 0, left: 0, zIndex: 30, width: '100%', display: 'flex', alignItems: 'center', padding: '12px 24px', gap: '16px', minHeight: '64px', borderBottom: '1px solid var(--border-color)', background: 'white' }}>
      <div className="header-brand" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          type="button"
          onClick={toggleSidebar}
          className="mobile-menu-toggle"
          aria-label="Abrir menú de navegación"
        >
          <Menu size={20} />
        </button>
        <div className="header-title" style={{ fontSize: '1.15rem', color: '#0f172a', whiteSpace: 'nowrap', fontWeight: 700, fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif", letterSpacing: '-0.02em' }}>Operador Logístico</div>
        
        {/* Switcher de Visor para Administradores */}
        {user?.role === 'admin' && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: '#f1f5f9',
              padding: '3px',
              borderRadius: '9999px',
              border: '1px solid #e2e8f0',
              boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.04)',
              gap: '2px',
              fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
            }}
          >
            <button
              type="button"
              onClick={() => setActiveVisor('farmacias')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                fontSize: '0.78rem',
                fontWeight: effectiveVisor === 'farmacias' ? 600 : 500,
                borderRadius: '9999px',
                border: 'none',
                cursor: 'pointer',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                background: effectiveVisor === 'farmacias'
                  ? 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)'
                  : 'transparent',
                color: effectiveVisor === 'farmacias' ? '#ffffff' : '#64748b',
                boxShadow: effectiveVisor === 'farmacias'
                  ? '0 2px 6px -1px rgba(37, 99, 235, 0.4), 0 1px 2px rgba(0, 0, 0, 0.05)'
                  : 'none'
              }}
              onMouseEnter={(e) => {
                if (effectiveVisor !== 'farmacias') {
                  e.currentTarget.style.color = '#1e293b';
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.8)';
                  e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.05)';
                }
              }}
              onMouseLeave={(e) => {
                if (effectiveVisor !== 'farmacias') {
                  e.currentTarget.style.color = '#64748b';
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.boxShadow = 'none';
                }
              }}
            >
              <Building2 size={13} strokeWidth={effectiveVisor === 'farmacias' ? 2.5 : 2} />
              <span>F. Privadas</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveVisor('intermediacion')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                fontSize: '0.78rem',
                fontWeight: effectiveVisor === 'intermediacion' ? 600 : 500,
                borderRadius: '9999px',
                border: 'none',
                cursor: 'pointer',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                background: effectiveVisor === 'intermediacion'
                  ? 'linear-gradient(135deg, #059669 0%, #047857 100%)'
                  : 'transparent',
                color: effectiveVisor === 'intermediacion' ? '#ffffff' : '#64748b',
                boxShadow: effectiveVisor === 'intermediacion'
                  ? '0 2px 6px -1px rgba(5, 150, 105, 0.4), 0 1px 2px rgba(0, 0, 0, 0.05)'
                  : 'none'
              }}
              onMouseEnter={(e) => {
                if (effectiveVisor !== 'intermediacion') {
                  e.currentTarget.style.color = '#1e293b';
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.8)';
                  e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.05)';
                }
              }}
              onMouseLeave={(e) => {
                if (effectiveVisor !== 'intermediacion') {
                  e.currentTarget.style.color = '#64748b';
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.boxShadow = 'none';
                }
              }}
            >
              <Truck size={13} strokeWidth={effectiveVisor === 'intermediacion' ? 2.5 : 2} />
              <span>Intermediación</span>
            </button>
          </div>
        )}
      </div>
      
      <div style={{ marginLeft: 'auto', width: '100%', maxWidth: '480px', position: 'relative' }}>
        {showSearch && (
          <div className="search-bar">
            <Search size={18} className="search-icon" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input type="text" placeholder={searchPlaceholder} style={{ width: '100%', padding: '12px 48px 12px 44px', border: '1px solid transparent', background: 'var(--bg-color)', borderRadius: '8px', fontSize: '0.95rem', outline: 'none', transition: 'all 0.3s' }} 
            onFocus={(e) => { e.currentTarget.style.background = 'white'; e.currentTarget.style.borderColor = 'var(--primary-main)'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)'; }}
            onBlur={(e) => { e.currentTarget.style.background = 'var(--bg-color)'; e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.boxShadow = 'none'; }}
            />
            <div className="search-shortcut" style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', fontFamily: "'JetBrains Mono', monospace", fontSize: '0.75rem', background: 'white', border: '1px solid var(--border-color)', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-muted)', pointerEvents: 'none' }}>⌘K</div>
          </div>
        )}
      </div>
      
      <div className="header-actions">
        <div className="relative font-sans [&_*]:font-sans" ref={menuRef}>
          {/* Trigger tipo pill alineado al lenguaje visual del header */}
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setShowMenu((prev) => !prev)}
            aria-expanded={showMenu}
            aria-haspopup="menu"
            aria-label="Menú de usuario"
            className={`group inline-flex items-center gap-2 rounded-full pl-1 pr-2.5 py-1 border bg-white transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
              isInt
                ? 'focus-visible:ring-emerald-600'
                : 'focus-visible:ring-blue-600'
            } ${
              showMenu
                ? isInt
                  ? 'border-emerald-300 bg-emerald-50/40 ring-2 ring-emerald-500/15'
                  : 'border-blue-300 bg-blue-50/40 ring-2 ring-blue-500/15'
                : 'border-slate-200/90 hover:border-slate-300 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <span
              className={`w-7 h-7 rounded-full text-white text-[11px] font-bold uppercase tracking-wide inline-flex items-center justify-center shrink-0 shadow-sm bg-gradient-to-br ${
                isInt
                  ? 'from-emerald-600 to-teal-700'
                  : 'from-blue-600 to-indigo-700'
              }`}
            >
              {initials}
            </span>
            <span className="hidden sm:block text-[12.5px] font-semibold text-slate-700 group-hover:text-slate-900 capitalize max-w-[110px] truncate">
              {user?.username || 'Usuario'}
            </span>
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`text-slate-400 group-hover:text-slate-600 transition-transform duration-150 ${
                showMenu ? 'rotate-180 text-slate-600' : ''
              }`}
            />
          </button>

          {showMenu && (
            <div
              role="menu"
              aria-label="Opciones de cuenta"
              className="absolute right-0 top-[calc(100%+10px)] w-[272px] rounded-2xl bg-white border border-slate-200/90 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5 overflow-hidden z-50"
            >
              {/* Bloque de identidad de cuenta */}
              <div className="px-4 py-3.5 bg-gradient-to-b from-slate-50/90 to-white border-b border-slate-100 flex items-center gap-3">
                <div className="relative shrink-0">
                  <div
                    className={`w-10 h-10 rounded-xl text-white text-[13px] font-bold uppercase tracking-wide flex items-center justify-center shadow-sm bg-gradient-to-br ${
                      isInt
                        ? 'from-emerald-600 to-teal-700'
                        : 'from-blue-600 to-indigo-700'
                    }`}
                  >
                    {initials}
                  </div>
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13.5px] font-semibold text-slate-900 capitalize tracking-[-0.01em] truncate">
                      {user?.username || 'Operador Logístico'}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold capitalize bg-slate-100 text-slate-600 border border-slate-200/70 shrink-0 leading-none">
                      {user?.role || 'Usuario'}
                    </span>
                  </div>

                  <div
                    className={`mt-1 inline-flex items-center gap-1.5 text-[11.5px] font-medium ${
                      isInt ? 'text-emerald-700' : 'text-blue-600'
                    }`}
                  >
                    {isInt ? (
                      <Truck size={12} className="shrink-0" aria-hidden="true" />
                    ) : (
                      <Building2 size={12} className="shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">
                      {isInt ? 'Intermediación' : 'Farmacias Privadas'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Acciones */}
              <div className="p-2">
                {user?.role === 'admin' && (
                  <>
                    <div className="px-2.5 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Administración
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      aria-current={isConfigRoute ? 'page' : undefined}
                      onClick={() => {
                        setShowMenu(false);
                        navigate('/configuracion/sincronizacion');
                      }}
                      className={`group w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 ${
                        isInt
                          ? 'focus-visible:ring-emerald-500'
                          : 'focus-visible:ring-blue-500'
                      } ${
                        isConfigRoute
                          ? isInt
                            ? 'bg-emerald-50/80'
                            : 'bg-blue-50/80'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors duration-150 ${
                            isConfigRoute
                              ? isInt
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-blue-100 text-blue-700'
                              : isInt
                                ? 'bg-slate-100 text-slate-500 group-hover:bg-emerald-100/80 group-hover:text-emerald-700'
                                : 'bg-slate-100 text-slate-500 group-hover:bg-blue-100/80 group-hover:text-blue-700'
                          }`}
                        >
                          <Settings size={15} />
                        </span>
                        <span className="flex flex-col min-w-0">
                          <span
                            className={`text-[13px] font-medium leading-tight ${
                              isConfigRoute
                                ? isInt
                                  ? 'text-emerald-800 font-semibold'
                                  : 'text-blue-800 font-semibold'
                                : 'text-slate-800 group-hover:text-slate-950'
                            }`}
                          >
                            Configuración
                          </span>
                          <span className="text-[11px] text-slate-500 leading-tight mt-0.5 truncate">
                            Sincronización y workers SAP
                          </span>
                        </span>
                      </span>
                      <ChevronRight
                        size={14}
                        aria-hidden="true"
                        className="text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all duration-150 shrink-0"
                      />
                    </button>

                    <div className="my-1.5 mx-1.5 border-t border-slate-100" role="separator" />
                  </>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowMenu(false);
                    logout();
                  }}
                  className="group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors duration-150 cursor-pointer hover:bg-red-50/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 group-hover:bg-red-100 group-hover:text-red-600 inline-flex items-center justify-center shrink-0 transition-colors duration-150"
                  >
                    <LogOut size={15} />
                  </span>
                  <span className="text-[13px] font-medium text-slate-700 group-hover:text-red-600 transition-colors duration-150">
                    Cerrar sesión
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
