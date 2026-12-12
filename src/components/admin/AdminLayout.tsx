import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Download, ExternalLink, LogOut, Menu, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useModalFocus } from '../../hooks/useModalFocus';
import AdminHome from './AdminHome';
import AdminContextPanel from './AdminContextPanel';
import { guideHint } from '../guideSession';
import AdminNotifications from './AdminNotifications';
import BrebNotices from './BrebNotices';
import { adminGroups, adminPages, adminSectionHref, getAdminHeading, orderSections, type AdminSection } from './adminNavigation';
import './AdminLayout.css';

type Props = {
  activeSection?: AdminSection;
  title?: string;
  onExportCSV?: () => void;
  children: ReactNode;
  context?: ReactNode;
};

export default function AdminLayout({ activeSection = 'pedidos', title, onExportCSV, context, children }: Props) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const [collapsed, setCollapsed] = useState(false);
  const [orderPreference, setOrderPreference] = useState<{ section: AdminSection; open: boolean }>();
  const [userEmail, setUserEmail] = useState('');
  const sidebarRef = useRef<HTMLElement>(null);
  const navigationRef = useRef<HTMLElement>(null);
  const heading = getAdminHeading(activeSection);
  const showBrebHistory = !title && activeSection === 'breb';
  const ordersOpen = orderPreference?.section === activeSection ? orderPreference.open : heading.section === 'pedidos';

  useModalFocus(open && !desktop, sidebarRef, () => setOpen(false));

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const resize = () => {
      setDesktop(query.matches);
      if (query.matches) setOpen(false);
      else setCollapsed(false);
    };
    query.addEventListener('change', resize);
    return () => query.removeEventListener('change', resize);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [activeSection]);

  useEffect(() => {
    if (!desktop && !open) return;
    const nav = navigationRef.current;
    const active = nav?.querySelector('[aria-current="page"], [data-active="true"]');
    if (!nav || !active) return;
    const viewport = nav.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.bottom > viewport.bottom) nav.scrollTop += item.bottom - viewport.bottom + 8;
    if (item.top < viewport.top) nav.scrollTop -= viewport.top - item.top + 8;
  }, [activeSection, collapsed, desktop, open]);

  useEffect(() => {
    let active = true;
    void supabase?.auth.getSession().then(({ data }) => {
      if (active) setUserEmail(data.session?.user.email ?? '');
    });
    return () => { active = false; };
  }, []);

  const goToSection = (section: AdminSection) => {
    setOpen(false);
    navigate(adminSectionHref(section));
  };

  const sectionLink = (id: keyof typeof adminPages) => {
    const { label, icon: Icon, description } = adminPages[id];
    const active = heading.section === id;
    return <Link to={adminSectionHref(id)} onClick={() => setOpen(false)}
      {...(!active && guideHint(description, 90, id))}
      className="admin-nav-item" aria-current={active ? 'page' : undefined}
      aria-label={label} title={collapsed ? label : undefined}>
      <Icon size={18} aria-hidden="true" />{!collapsed && <span>{label}</span>}
    </Link>;
  };

  return (
    <div className="admin-theme admin-shell" data-collapsed={collapsed}>
      {open && <button type="button" aria-label="Cerrar navegación" tabIndex={-1} onClick={() => setOpen(false)} className="admin-nav-backdrop" />}
      <aside id="admin-sidebar" ref={sidebarRef} tabIndex={-1}
        inert={!desktop && !open} role={open && !desktop ? 'dialog' : undefined}
        aria-modal={open && !desktop ? true : undefined} aria-hidden={!desktop && !open}
        aria-label="Menú de administración"
        className="admin-sidebar" data-open={open}>
        <div className="admin-sidebar-brand">
          <Link to="/admin" onClick={() => setOpen(false)} aria-label="Inicio de La Tuba">
            <img src="/admin-sidebar-icon.png" alt="" />
            {!collapsed && <span><strong>La Tuba</strong><small>Administración</small></span>}
          </Link>
          <button type="button" onClick={() => setCollapsed(value => !value)} className="admin-icon-button admin-collapse"
            aria-label={collapsed ? 'Expandir menú' : 'Comprimir menú'} title={collapsed ? 'Expandir menú' : 'Comprimir menú'}>
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
          <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar menú" className="admin-icon-button admin-close-menu"><X size={20} /></button>
        </div>
        <nav ref={navigationRef} aria-label="Secciones de administración" className="admin-sidebar-nav">
          {sectionLink('inicio')}
          {adminGroups.map((group, index) => <div className="admin-nav-group" key={group.label} role="group" aria-labelledby={`admin-group-${index}`}>
            <p id={`admin-group-${index}`} className={collapsed ? 'sr-only' : undefined}>{group.label}</p>
            {group.sections.map(id => id === 'pedidos' && !collapsed ? (
              <div key={id} className="admin-order-nav">
                <button type="button" className="admin-nav-item" data-active={heading.section === 'pedidos'}
                  {...(!ordersOpen && guideHint('Abre los pedidos y elige por tipo de venta.', 90, 'pedidos'))}
                  onClick={() => setOrderPreference({ section: activeSection, open: !ordersOpen })}
                  aria-expanded={ordersOpen} aria-controls="admin-order-sections">
                  <adminPages.pedidos.icon size={18} aria-hidden="true" /><span>Pedidos</span>
                  <ChevronDown size={15} className="admin-order-chevron" aria-hidden="true" />
                </button>
                <div id="admin-order-sections" className="admin-order-sections" hidden={!ordersOpen}>
                  {orderSections.map(item => <Link key={item.id} to={adminSectionHref(item.id)} onClick={() => setOpen(false)}
                    {...(activeSection !== item.id && guideHint(`Consulta los pedidos de esta opción: ${item.label.toLocaleLowerCase('es-CO')}.`, 91, item.id))}
                    aria-current={activeSection === item.id ? 'page' : undefined}>{item.label}</Link>)}
                </div>
              </div>
            ) : <div key={id}>{sectionLink(id)}</div>)}
          </div>)}
        </nav>
        <div className="admin-sidebar-footer">
          {!collapsed && userEmail && <p title={userEmail} className="admin-sidebar-account">{userEmail}</p>}
          <Link to="/" className="admin-nav-item" aria-label="Ver sitio" title={collapsed ? 'Ver sitio' : undefined}>
            <ExternalLink size={17} aria-hidden="true" />{!collapsed && <span>Ver sitio</span>}
          </Link>
          <button type="button" className="admin-nav-item" aria-label="Cerrar sesión" title={collapsed ? 'Cerrar sesión' : undefined} onClick={() => { void supabase?.auth.signOut(); }}>
            <LogOut size={17} aria-hidden="true" />{!collapsed && <span>Cerrar sesión</span>}
          </button>
        </div>
      </aside>
      <div className="admin-workspace">
        <header className="admin-header">
          <div className="admin-header-heading">
            <button type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="admin-sidebar"
              {...guideHint('Abre el menú para cambiar de módulo.', 80)}
              className="admin-icon-button admin-mobile-menu" aria-label="Abrir navegación"><Menu size={21} /></button>
            <div className="min-w-0">
              {heading.group && <p>{heading.group}</p>}
              <h1>{title ?? heading.title}</h1>
            </div>
          </div>
          <div className="admin-header-tools">
            {onExportCSV && <button type="button" {...guideHint('Descarga los pedidos de esta vista en un archivo CSV.', 30)} aria-label="Exportar pedidos" onClick={onExportCSV} className="admin-button">
              <Download size={17} aria-hidden="true" /><span className="hidden sm:inline">Exportar</span>
            </button>}
            <AdminNotifications onNavigate={goToSection} />
          </div>
        </header>
        <main className="admin-content" data-section={title ? 'detalle-pedido' : activeSection}>
          <BrebNotices showHistory={showBrebHistory} />
          {activeSection === 'inicio' && !title ? <AdminHome />
            : showBrebHistory || (!title && ['registrar-venta', 'reservas', 'menu-dia'].includes(activeSection)) ? children
              : <div className="admin-section-layout"><div className="admin-section-main">{children}</div><AdminContextPanel section={activeSection} title={title ? 'Este pedido' : undefined}>{context}</AdminContextPanel></div>}
        </main>
      </div>
    </div>
  );
}
