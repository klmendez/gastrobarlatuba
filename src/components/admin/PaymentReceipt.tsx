import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cop } from '../../lib/format';
import './PaymentReceipt.css';

export type PaymentReceiptData = { id: string; orderNumber: string; date: string; amount: number; method: string; actor: string };

export default function PaymentReceipt({ receipt }: { receipt: PaymentReceiptData }) {
  useEffect(() => { window.print(); }, [receipt]);
  return createPortal(<article className="payment-receipt">
    <h1>La Tuba Gastrobar</h1>
    <h2>Comprobante de cobro</h2>
    <p>Pedido: {receipt.orderNumber}</p>
    <p>Referencia: {receipt.id}</p>
    <p>Fecha: {new Date(receipt.date).toLocaleString('es-CO', { timeZone: 'America/Bogota' })}</p>
    <p>Recibido por: {receipt.actor}</p>
    <p>Método: {receipt.method}</p>
    <p><strong>Valor recibido: {cop(receipt.amount)}</strong></p>
  </article>, document.body);
}
