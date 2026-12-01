import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { BRAND_NAME, CITY, WHATSAPP_PHONE } from '../../data/constants';
import { cop } from '../../lib/format';
import './GiftTicket.css';

export type GiftTicketData = {
  code: string;
  kind: string;
  initial_units: number;
  sale_price: number;
  payment_method: string;
  buyer: string;
  recipient: string | null;
  expires_on: string | null;
  created_at: string;
};

export default function GiftTicket({ gift, address }: { gift: GiftTicketData; address: string }) {
  const logo = useRef<HTMLImageElement>(null);
  useEffect(() => {
    let active = true;
    const print = async () => {
      await logo.current?.decode().catch(() => {});
      if (active) window.print();
    };
    void print();
    return () => { active = false; };
  }, [gift]);

  const expiration = gift.expires_on
    ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${gift.expires_on}T12:00:00Z`))
    : 'Sin fecha de vencimiento';
  return createPortal(<article className="gift-ticket" aria-label="Comprobante de bono de regalo">
    <header><img ref={logo} src="/la-tuba-logo.png" alt="" /><strong>{BRAND_NAME}</strong>{address && <span>{address}</span>}<span>{CITY}</span><span>Celular: {WHATSAPP_PHONE}</span></header>
    <h1>Bono de regalo</h1><p className="gift-ticket-subtitle">Comprobante de pago</p>
    <p className="gift-ticket-benefit">{gift.kind === 'saldo'
      ? <>Bono por {cop(gift.initial_units)} para consumir en La Tuba Gastrobar</>
      : <>Bono por {gift.initial_units} {gift.initial_units === 1 ? 'almuerzo' : 'almuerzos'} del menú del día para consumir en La Tuba Gastrobar</>}</p>
    <p className="gift-ticket-code">Código: <strong>{gift.code}</strong></p>
    <dl><dt>Fecha de compra</dt><dd>{new Date(gift.created_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' })}</dd>
      <dt>Comprado por</dt><dd>{gift.buyer}</dd>
      {gift.recipient && <><dt>Para</dt><dd>{gift.recipient}</dd></>}
      <dt>Valor pagado</dt><dd>{cop(gift.sale_price)}</dd><dt>Medio de pago</dt><dd>{gift.payment_method}</dd>
      <dt>Vencimiento</dt><dd>{expiration}</dd></dl>
    <footer>Presenta el código para redimir tu bono. Consulta el saldo disponible al canjearlo.<br /><strong>¡Gracias por regalar La Tuba!</strong></footer>
  </article>, document.body);
}
