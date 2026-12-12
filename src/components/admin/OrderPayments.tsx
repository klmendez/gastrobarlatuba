import { useEffect, useRef, useState } from 'react';
import GiftRedeem from './GiftRedeem';
import { supabase } from '../../lib/supabase';
import { cop } from '../../lib/format';
import { completeSubmission, submissionIdentity } from '../../lib/submission';
import { paymentStatus } from '../../lib/paymentStatus';
import PaymentReceipt, { type PaymentReceiptData } from './PaymentReceipt';
import type { PedidoFirestore } from '../../types/order';

type Payment = { id: string; amount: number; method: string; created_at: string; note: string; actor?: string };

export default function OrderPayments({ orderId, total, paidTotal, cancelled, order, onChanged }: {
  orderId: string;
  total: number;
  paidTotal: number;
  cancelled: boolean;
  order: PedidoFirestore;
  onChanged: () => Promise<void>;
}) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('Efectivo');
  const [refund, setRefund] = useState(false);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [ticket, setTicket] = useState<PaymentReceiptData | null>(null);
  const lock = useRef(false);
  const balance = Math.max(0, total - paidTotal);
  const historyTotal = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);

  const load = async () => {
    if (!supabase) { setMessage('No hay conexión para consultar los cobros.'); setLoading(false); return; }
    const { data, error } = await supabase.rpc('la_tuba_payment_history', { p_order_id: orderId });
    if (error) setMessage('No se pudo cargar el historial de cobros.');
    else setPayments(data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    const fetchPayments = async () => {
      if (!supabase) { if (active) { setMessage('No hay conexión para consultar los cobros.'); setLoading(false); } return; }
      const { data, error } = await supabase.rpc('la_tuba_payment_history', { p_order_id: orderId });
      if (!active) return;
      if (error) setMessage('No se pudo cargar el historial de cobros.');
      else setPayments(data ?? []);
      setLoading(false);
    };
    void fetchPayments();
    return () => { active = false; };
  }, [orderId]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (lock.current || !supabase) return;
    const value = Number(amount);
    const limit = refund ? paidTotal : balance;
    if (!Number.isInteger(value) || value <= 0 || value > limit || (!refund && cancelled)) {
      setMessage(refund ? 'La devolución debe ser mayor que cero y no superar lo cobrado.' : 'El cobro debe ser mayor que cero y no superar el saldo pendiente.');
      return;
    }
    if (refund && !reason.trim()) { setMessage('Escribe el motivo de la devolución.'); return; }
    if (refund && !window.confirm(`¿Registrar una devolución de ${cop(value)} por ${method}?\nMotivo: ${reason.trim()}`)) return;
    lock.current = true;
    setSaving(true);
    setMessage('');
    const data = { p_order_id: orderId, p_amount: refund ? -value : value, p_method: method, p_note: refund ? reason.trim() : 'Cobro registrado en caja' };
    const identity = submissionIdentity('payment', data);
    try {
      const { error } = await supabase.rpc('record_order_payment', {
        ...data, p_request_id: identity.requestId,
      });
      if (error) throw error;
      completeSubmission('payment');
      setAmount('');
      setReason('');
      const [, refreshed] = await Promise.allSettled([load(), onChanged()]);
      if (refreshed.status === 'rejected') {
        setRefreshFailed(true);
        setMessage('El movimiento se guardó. Recarga la página para actualizar el saldo.');
      } else {
        setMessage(refund ? 'Devolución guardada.' : value === balance ? 'Pago completo guardado.' : 'Abono guardado.');
      }
    } catch (error) {
      const [, refreshed] = await Promise.allSettled([load(), onChanged()]);
      if (refreshed.status === 'rejected') setRefreshFailed(true);
      const detail = error instanceof Error ? error.message : String((error as { message?: string }).message || '');
      setMessage(refreshed.status === 'rejected'
        ? 'No se pudo actualizar el pedido. Recarga la página y revisa los movimientos antes de volver a intentarlo.'
        : detail.includes('Importe de cobro o devolución inválido')
        ? 'El saldo pudo cambiar. Se actualizó la información del pedido. Revisa el importe antes de intentar de nuevo.'
        : detail || 'No se pudo registrar el movimiento.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return <>
    {ticket && <PaymentReceipt receipt={ticket} />}
    <section className="border-t border-rojo/20 py-4">
      <h3 className="font-semibold">Cobros y devoluciones</h3>
      <div className="payment-summary">
        <div><span>Estado de pago</span><strong>{paymentStatus(total, paidTotal, !loading && historyTotal === paidTotal && payments.some(payment => Number(payment.amount) > 0) && payments.some(payment => Number(payment.amount) < 0))}</strong></div>
        <div><span>Total del pedido</span><strong>{cop(total)}</strong></div>
        <div><span>Recibido</span><strong>{cop(paidTotal)}</strong></div>
        <div className="payment-balance"><span>Saldo pendiente</span><strong>{cop(balance)}</strong></div>
      </div>
      {!loading && historyTotal !== paidTotal && <p className="my-2 text-sm text-amber-800">Los movimientos visibles suman {cop(historyTotal)}. El saldo se calcula con el total cobrado registrado en el pedido.</p>}
      {balance > 0 && !refund && !cancelled && <button type="button" onClick={() => setAmount(String(balance))} className="admin-button admin-button-primary mb-3">Cobrar saldo completo ({cop(balance)})</button>}
      {cancelled && !refund && <p className="my-2 text-sm">El pedido está cancelado y no admite nuevos cobros.</p>}
      <form className="flex flex-wrap items-end gap-2" onSubmit={event => void submit(event)}>
        <label className="text-xs">Operación<select className="block border p-2" value={refund ? 'refund' : 'payment'} onChange={event => { setRefund(event.target.value === 'refund'); setAmount(''); setMessage(''); }}><option value="payment">Cobro</option><option value="refund">Devolución</option></select></label>
        <label className="text-xs">Importe<input required min="1" max={refund ? paidTotal : balance} step="1" type="number" className="block w-32 border p-2" value={amount} onChange={event => setAmount(event.target.value)} /></label>
        <label className="text-xs">Método de pago<select className="block border p-2" value={method} onChange={event => setMethod(event.target.value)}><option>Efectivo</option><option>Transferencia</option></select></label>
        {refund && <label className="text-xs">Motivo de devolución<input required maxLength={200} value={reason} onChange={event => setReason(event.target.value)} className="block w-56 max-w-full border p-2" /></label>}
        <button disabled={saving || refreshFailed || (refund ? paidTotal <= 0 : balance <= 0 || cancelled)} className="admin-button admin-button-primary disabled:opacity-50">{saving ? 'Guardando…' : refund ? 'Registrar devolución' : 'Registrar pago'}</button>
      </form>
      {message && <p role="status" className="my-2 text-sm">{message}</p>}
      {loading ? <p className="mt-2 text-sm">Cargando movimientos…</p> : <ul className="divide-y">{payments.map(payment => <li key={payment.id} className="flex flex-wrap justify-between gap-3 py-2 text-xs"><span>{Number(payment.amount) < 0 ? 'Devolución' : 'Cobro'} · {new Date(payment.created_at).toLocaleString('es-CO', { timeZone: 'America/Bogota' })} · {payment.method}<span className="block text-stone-500">{payment.actor || 'Responsable no disponible'}</span>{payment.note && <span className="block text-stone-500">{payment.note}</span>}</span><span className="text-right"><b className="block">{cop(Number(payment.amount))}</b>{Number(payment.amount) > 0 && <button type="button" className="mt-1 text-rojo underline" onClick={() => setTicket({ id: payment.id, orderNumber: order.numeroOrden, date: payment.created_at, amount: Number(payment.amount), method: payment.method, actor: payment.actor || 'Responsable no disponible' })}>Imprimir comprobante</button>}</span></li>)}</ul>}
      <p className="mt-2 text-xs text-stone-500">Cambiar el estado del pedido no registra un cobro. Registra aquí el dinero recibido o devuelto.</p>
    </section>
    <details className="payment-gift"><summary>Canjear bono de regalo</summary><GiftRedeem orderId={orderId} onChanged={() => { void Promise.all([load(), onChanged()]); }} /></details>
  </>;
}
