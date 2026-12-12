import { guideHint } from '../guideSession';
import { Copy, Gift, Printer } from 'lucide-react';
import GiftTicket, { type GiftTicketData } from './GiftTicket';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { cop } from '../../lib/format';
import { submissionIdentity, completeSubmission } from '../../lib/submission';
type Gift = { id:string;code:string;kind:string;initial_units:number;remaining_units:number;sale_price:number;payment_method:string;buyer:string;recipient:string|null;expires_on:string|null;created_at:string };
type Redemption = {id:string;voucher_id:string;order_id:string;units:number;amount:number;created_at:string;reversed_at:string|null};
export default function GiftAdmin({cashier=false}:{cashier?:boolean}) {
 const [ticket,setTicket]=useState<GiftTicketData|null>(null);
 const [address,setAddress]=useState(''); const [savedAddress,setSavedAddress]=useState(''); const [addressError,setAddressError]=useState('');
 const [kind,setKind]=useState('almuerzos');const [units,setUnits]=useState('');const [price,setPrice]=useState('');const [method,setMethod]=useState('Efectivo');const [buyer,setBuyer]=useState('');const [recipient,setRecipient]=useState('');const [expires,setExpires]=useState('');const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);const [gifts,setGifts]=useState<Gift[]>([]);const [redemptions,setRedemptions]=useState<Redemption[]>([]);
 const load=useCallback(async()=>{if(!supabase)return;const [g,r]=await Promise.all([supabase.from('gift_vouchers').select('*').order('created_at',{ascending:false}).limit(100),cashier ? Promise.resolve({data:[],error:null}) : supabase.from('gift_voucher_redemptions').select('*').order('created_at',{ascending:false}).limit(200)]);if(g.error||r.error)setMessage(g.error?.message||r.error?.message||'Error al cargar bonos');else {setGifts(g.data??[]);setRedemptions(r.data??[]);}},[cashier]);
 useEffect(()=>{const timer=window.setTimeout(()=>void load(),0);return()=>window.clearTimeout(timer);},[load]);
 useEffect(()=>{let active=true;void supabase?.rpc('gift_business_address').then(({data,error})=>{if(!active)return;if(error)setAddressError('No se pudo cargar la dirección.');else {setAddress(data||'');setSavedAddress(data||'');}});return()=>{active=false;};},[]);
 const saveAddress=async()=>{if(!supabase)return;const {error}=await supabase.rpc('set_gift_business_address',{p_address:address.trim()});if(error)setAddressError(error.message);else {setSavedAddress(address.trim());setAddressError('Dirección guardada para los comprobantes.');}};
 const create=async(e:React.FormEvent)=>{e.preventDefault();if(!supabase||busy)return;const amount=Number(units),sale=kind==='saldo'?amount:Number(price);const payload={p_kind:kind,p_units:amount,p_price:sale,p_method:method,p_buyer:buyer.trim(),p_recipient:recipient.trim()||null,p_expires:expires||null};const id=submissionIdentity('gift-create',payload);setBusy(true);setMessage('');const {data,error}=await supabase.rpc('create_gift_voucher',{...payload,p_request:id.requestId});if(error)setMessage(error.message);else {completeSubmission('gift-create');const saved=await supabase.from('gift_vouchers').select('*').eq('code',data).single();if(saved.error||!saved.data)setMessage(`Bono creado y cobrado. Código: ${data}. Busca el bono para imprimir el comprobante.`);else {setMessage(`Bono creado y cobrado. Código: ${data}`);setTicket(saved.data);}setUnits('');setPrice('');setBuyer('');setRecipient('');setExpires('');await load();}setBusy(false);};
 const copyCode=async(code:string)=>{try{await navigator.clipboard.writeText(code);setMessage('Código copiado.');}catch{setMessage('No se pudo copiar automáticamente. Selecciona el código para copiarlo.');}};
 const reverse=async(id:string)=>{if(!supabase||busy||!confirm('¿Revertir este canje y devolverlo al bono?'))return;setBusy(true);const {error}=await supabase.rpc('reverse_gift_redemption',{p_id:id});setMessage(error?.message||'Canje revertido.');await load();setBusy(false);};
 const field = "mt-1.5 block min-w-0 w-full rounded-md border border-[#6b2c0e]/25 bg-[#fffdf7] px-3 py-2 text-sm";
 const secondary = "inline-flex items-center justify-center gap-2 rounded-md border border-[#6b2c0e]/25 px-3 py-2 text-sm font-medium text-[#542006] hover:bg-[#f3dfbd] disabled:opacity-50";
 return (
   <div className="mx-auto max-w-5xl space-y-5 text-[#321506]">
     {ticket && <GiftTicket gift={ticket} address={savedAddress} />}
     <section className="rounded-xl border border-[#6b2c0e]/20 bg-[#fffdf7]">
       <header className="flex items-start gap-3 border-b border-[#6b2c0e]/15 bg-[#fff8e8] p-4 rounded-t-xl sm:p-5">
         <Gift aria-hidden="true" size={24} className="mt-0.5 shrink-0 text-[#793713]" />
         <div><h2 className="text-xl font-semibold">Registrar bono de regalo</h2>
           <p className="mt-1 text-sm text-[#725745]">Cuando recibas el pago, registra el bono y entrega el código para canjearlo en un pedido.</p>
         </div>
       </header>
       <form onSubmit={create} className="p-4 sm:p-5">
         <div className="grid gap-4 text-sm font-medium sm:grid-cols-2 lg:grid-cols-3">
           <label>Tipo de bono<select value={kind} {...guideHint("Elige si el bono es por almuerzos o por saldo en pesos.", 0)} onChange={e => setKind(e.target.value)} className={field}>
             <option value="almuerzos">Almuerzos del menú del día</option><option value="saldo">Saldo en pesos</option>
           </select></label>
           <label>{kind === 'saldo' ? 'Saldo en pesos' : 'Número de almuerzos'}
             <input required type="number" min="1" step="1" value={units} onChange={e => setUnits(e.target.value)} className={field} />
           </label>
           {kind === 'almuerzos' && <label>Precio total cobrado<input required type="number" min="1" step="1" value={price} onChange={e => setPrice(e.target.value)} className={field} /></label>}
           <label>Medio de pago<select value={method} onChange={e => setMethod(e.target.value)} className={field}><option>Efectivo</option><option>Transferencia</option></select></label>
           <label>Comprador<input required minLength={2} maxLength={100} value={buyer} {...guideHint("Escribe el nombre de quien compra el bono.", 1)} onChange={e => setBuyer(e.target.value)} className={field} /></label>
           <label>Beneficiario (opcional)<input maxLength={100} value={recipient} onChange={e => setRecipient(e.target.value)} className={field} /></label>
           <label>Vencimiento (opcional)<input type="date" value={expires} onChange={e => setExpires(e.target.value)} className={field} /></label>
         </div>
         <div className="mt-5 flex flex-wrap gap-2 border-t border-[#6b2c0e]/15 pt-4">
           <button disabled={busy} {...guideHint("Registra el bono cuando hayas recibido el pago.", 2)} className="rounded-md bg-[#6b2c0e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#542006]">Registrar bono pagado</button>
           {ticket && <button type="button" className={secondary} onClick={() => window.print()}><Printer size={16} /> Reimprimir {ticket.code}</button>}
         </div>
       </form>
     </section>
     {message && <p role="status" className="rounded-md border-l-4 border-[#98632d] bg-[#fff8e8] px-4 py-3 text-sm">{message}</p>}
     {!cashier && <details className="rounded-lg border border-[#6b2c0e]/20 bg-[#fff8e8] px-4 py-3">
       <summary className="cursor-pointer text-sm font-semibold">Dirección en los comprobantes</summary>
       <div className="mt-3 flex flex-wrap items-end gap-3">
         <label className="min-w-0 flex-auto text-sm">Dirección de La Tuba<input maxLength={200} value={address} onChange={e => setAddress(e.target.value)} className={field} /></label>
         <button type="button" onClick={() => void saveAddress()} disabled={address.trim().length < 3 || address.trim() === savedAddress} className={secondary}>Guardar dirección</button>
       </div>
       {addressError && <p role="status" className="mt-2 text-sm">{addressError}</p>}
     </details>}
     {!savedAddress && <p role="status" className="text-sm text-[#793713]">Falta configurar la dirección de La Tuba para los comprobantes.</p>}
     <section>
       <h2 className="mb-3 text-lg font-semibold">Bonos registrados</h2>
       {gifts.length === 0 && <p className="rounded-lg border border-dashed border-[#6b2c0e]/30 bg-[#fff8e8] p-5 text-sm text-[#725745]">No hay bonos registrados.</p>}
       <div className="grid gap-3 sm:grid-cols-2">
         {gifts.map(g => <article key={g.id} className="min-w-0 rounded-lg border border-[#6b2c0e]/20 bg-[#fffdf7] p-4">
           <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#6b2c0e]/15 pb-3">
             <h3 className="font-mono font-semibold tracking-wide">{g.code}</h3>
             <span className="text-sm font-semibold text-[#793713]">{g.kind === 'saldo' ? cop(g.remaining_units) + ' disponibles' : g.remaining_units + (g.remaining_units === 1 ? ' almuerzo disponible' : ' almuerzos disponibles')}</span>
           </header>
           <dl className="my-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm [&_dt]:text-[#725745] [&_dd]:break-words">
             <dt>Comprador</dt><dd>{g.buyer}</dd>
             {g.recipient && <><dt>Beneficiario</dt><dd>{g.recipient}</dd></>}
             <dt>Pago</dt><dd>{cop(g.sale_price)} · {g.payment_method}</dd>
             <dt>Vencimiento</dt><dd>{g.expires_on || 'Sin vencimiento'}</dd>
           </dl>
           <div className="flex flex-wrap gap-2">
             <button type="button" className={secondary} aria-label={`Copiar código ${g.code}`} onClick={() => void copyCode(g.code)}><Copy size={15} /> Copiar código</button>
             <button type="button" className={secondary} onClick={() => setTicket({ ...g })}><Printer size={15} /> Imprimir</button>
           </div>
           {redemptions.filter(r => r.voucher_id === g.id).map(r => <div key={r.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#6b2c0e]/15 pt-2 text-xs">
             <span>{new Date(r.created_at).toLocaleString('es-CO', { timeZone: 'America/Bogota' })} · {cop(r.amount)} · {r.reversed_at ? 'Revertido' : 'Canjeado'}</span>
             {!r.reversed_at && <button type="button" disabled={busy} onClick={() => void reverse(r.id)} className="font-semibold text-[#793713] underline">Revertir canje</button>}
           </div>)}
         </article>)}
       </div>
     </section>
   </div>
 );
}
