import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { adminPages, adminSectionHref, getAdminHeading, type AdminSection } from './adminNavigation';
import { OrderService } from '../../services/orderService';

type Counter = { table: string; column?: string; label: string; filter?: [string, string | boolean] };
const counters: Partial<Record<AdminSection, Counter[]>> = {
  reservas: [{ table: 'reservations', label: 'Solicitudes pendientes', filter: ['status', 'pendiente'] }],
  inventario: [{ table: 'inventory_items', label: 'Insumos registrados' }],
  'menu-dia': [{ table: 'daily_menus', label: 'Menús programados' }],
  'carta-bebidas': [{ table: 'catalog_items', label: 'Productos disponibles', filter: ['available', true] }],
  productos: [{ table: 'catalog_items', label: 'Productos registrados', filter: ['item_type', 'otro'] }],
  experiencia: [
    { table: 'events', label: 'Eventos publicados', filter: ['published', true] },
    { table: 'reviews', label: 'Reseñas pendientes', filter: ['approved', false] },
  ],
  personal: [{ table: 'la_tuba_staff', column: 'email', label: 'Personas con acceso', filter: ['active', true] }],
  bonos: [{ table: 'gift_vouchers', label: 'Bonos registrados' }],
  promociones: [{ table: 'promotions', label: 'Promociones activas', filter: ['active', true] }],
};

const related: Partial<Record<AdminSection, AdminSection[]>> = {
  pedidos: ['registrar-venta', 'mesas'],
  mesas: ['pedidos', 'registrar-venta'],
  reservas: ['mesas'],
  breb: ['pedidos'],
  'menu-dia': ['pedidos-menu', 'carta-bebidas'],
  'carta-bebidas': ['productos', 'inventario'],
  productos: ['carta-bebidas', 'inventario'],
  inventario: ['productos', 'carta-bebidas'],
  clientes: ['cumpleanos', 'pedidos'],
  cumpleanos: ['clientes'],
  promociones: ['productos', 'pedidos'],
  bonos: ['pedidos'],
  experiencia: ['reservas'],
  personal: ['mesas'],
  estadisticas: ['pedidos', 'inventario'],
};

export default function AdminContextPanel({ section, title, children }: { section: AdminSection; title?: string; children?: ReactNode }) {
  const base = getAdminHeading(section).section;
  const measures = counters[base];
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 768px)').matches);
  const [result, setResult] = useState<{ section: AdminSection; values?: number[]; error?: boolean }>();
  const data = result?.section === section ? result : undefined;

  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)');
    const update = () => setWide(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if ((!measures && base !== 'mesas') || !supabase) return;
    const db = supabase;
    let active = true;
    const load = async () => {
      if (base === 'mesas') {
        try {
          const orders = (await OrderService.getOrders()).filter(order => order.numeroOrden.startsWith('LT-') && order.estado !== 'cancelado' && order.estado !== 'entregado' && (order.paidTotal ?? 0) < order.total);
          if (active) setResult({ section, values: [orders.length, new Set(orders.filter(order => order.servicio === 'local' && order.cliente.mesa).map(order => order.cliente.mesa)).size] });
        } catch { if (active) setResult({ section, error: true }); }
        return;
      }
      try {
        const responses = await Promise.all(measures!.map(counter => {
          let query = db.from(counter.table).select(counter.column ?? 'id', { count: 'exact', head: true });
          if (counter.filter) query = query.eq(counter.filter[0], counter.filter[1]);
          if (counter.table === 'catalog_items') query = query.eq('business', 'la_tuba');
          return query;
        }));
        if (!active) return;
        if (responses.some(response => response.error || response.count === null)) setResult({ section, error: true });
        else setResult({ section, values: responses.map(response => response.count!) });
      } catch { if (active) setResult({ section, error: true }); }
    };
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [base, measures, section]);

  const links = related[base] ?? [];
  return <aside className="admin-context" aria-label={title ?? `Resumen de ${getAdminHeading(section).title}`}>
    <details open={wide || undefined}>
    <summary onClick={event => { if (wide) event.preventDefault(); }}>{title ?? 'Resumen de esta sección'}</summary>
    {children ?? <p>{adminPages[base].description}</p>}
    {(measures || base === 'mesas') && !children && (!supabase || data?.error
      ? <p role="status">No se pudo actualizar el resumen.</p>
      : data?.values
        ? <dl>{(measures ?? [{ label: 'Cuentas abiertas' }, { label: 'Mesas con cuentas' }]).map((counter, index) => <div key={counter.label}><dt>{counter.label}</dt><dd>{data.values![index]}</dd></div>)}</dl>
        : <p role="status">Cargando resumen…</p>)}
    {links.length > 0 && <div className="admin-context-links"><h3>Accesos relacionados</h3>{links.map(id =>
      <Link key={id} to={adminSectionHref(id)}>{getAdminHeading(id).title}<ArrowRight size={15} aria-hidden="true" /></Link>)}</div>}
    </details>
  </aside>;
}
