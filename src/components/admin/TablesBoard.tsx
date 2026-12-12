import { useEffect, useState } from 'react';
import { ArrowRight, Plus, UtensilsCrossed } from 'lucide-react';
import { guideHint } from '../guideSession';
import { cop } from '../../lib/format';
import { OrderService } from '../../services/orderService';
import type { OrderStatus, PedidoFirestore } from '../../types/order';
import './TablesBoard.css';

type Order = PedidoFirestore & { id: string };
const statusLabels: Record<OrderStatus, string> = {
  no_pagado: 'Pendiente de preparación',
  pagado: 'Pendiente de preparación',
  preparando: 'En preparación',
  en_camino: 'En camino',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

export default function TablesBoard({ onOpen, onNew }: { onOpen: (id: string) => void; onNew: () => void }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => OrderService.subscribeToOrders(
    data => { setOrders(data); setLoading(false); setError(''); },
    {},
    () => { setLoading(false); setError('No se pudieron cargar las cuentas. Revisa tu conexión e inténtalo de nuevo.'); },
  ), []);

  const open = orders.filter(order => order.numeroOrden.startsWith('LT-') &&
    order.estado !== 'cancelado' && order.estado !== 'entregado' &&
    (order.paidTotal ?? 0) < order.total);
  const groups = new Map<string, Order[]>();
  for (const order of open) {
    const key = order.servicio === 'local'
      ? order.cliente.mesa ? `Mesa ${order.cliente.mesa}` : 'Local sin mesa'
      : order.servicio === 'domicilio' ? 'Domicilios' : 'Para llevar';
    groups.set(key, [...(groups.get(key) ?? []), order]);
  }
  const tables = Array.from({ length: 7 }, (_, index) => `Mesa ${index + 1}`);
  const remaining = [...groups.keys()].filter(name => !tables.includes(name));

  const account = (order: Order) => {
    const balance = Math.max(0, order.total - (order.paidTotal ?? 0));
    return <button key={order.id} type="button" className="table-account" onClick={() => onOpen(order.id)}
      {...guideHint('Abre la cuenta para revisar el saldo o registrar un pago.', 0, 'cuenta')}>
      <span className="table-account-main"><strong>{order.numeroOrden}</strong><span>{order.cliente.nombres}</span></span>
      <span className="table-account-values"><span>{statusLabels[order.estado]}</span><strong>{balance > 0 ? `Pendiente ${cop(balance)}` : 'Pagado'}</strong><small>Total {cop(order.total)}</small></span>
      <ArrowRight size={16} aria-hidden="true" />
    </button>;
  };

  return <section className="tables-board">
    <div className="tables-toolbar">
      <p>Consulta las cuentas abiertas y sus saldos.</p>
      <button type="button" onClick={onNew} className="admin-button admin-button-primary"
        {...guideHint('Empieza una cuenta nueva de mesa o para llevar.', 1)}><Plus size={17} aria-hidden="true" /> Registrar venta</button>
    </div>
    {loading ? <p role="status" className="tables-message">Cargando cuentas…</p> : error
      ? <p role="alert" className="tables-message">{error}</p>
      : <>
        <div className="tables-section-heading"><h2>Mesas</h2><span>{tables.filter(name => groups.has(name)).length} con cuentas abiertas</span></div>
        <div className="tables-grid">
          {tables.map(name => {
            const list = groups.get(name) ?? [];
            return <section className={`table-group ${list.length ? 'has-orders' : ''}`} key={name}>
              <div className="table-group-heading"><h3><UtensilsCrossed size={17} aria-hidden="true" /> {name}</h3><span>{list.length ? `${list.length} ${list.length === 1 ? 'cuenta' : 'cuentas'}` : 'Sin cuentas abiertas'}</span></div>
              {list.map(account)}
            </section>;
          })}
        </div>
        {remaining.length > 0 && <div className="tables-other">
          <div className="tables-section-heading"><h2>Otros servicios</h2></div>
          <div className="tables-grid">{remaining.map(name => <section className="table-group has-orders" key={name}>
            <div className="table-group-heading"><h3>{name}</h3><span>{groups.get(name)!.length} {groups.get(name)!.length === 1 ? 'cuenta' : 'cuentas'}</span></div>
            {groups.get(name)!.map(account)}
          </section>)}</div>
        </div>}
      </>}
  </section>;
}
