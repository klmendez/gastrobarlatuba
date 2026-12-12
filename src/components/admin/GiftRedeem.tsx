import { guideHint } from '../guideSession';
import { Gift } from 'lucide-react';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { cop } from '../../lib/format';
import { submissionIdentity, completeSubmission } from '../../lib/submission';
type Voucher = {code:string;kind:'almuerzos'|'saldo';remaining_units:number;expires_on:string|null};
export default function GiftRedeem({orderId,onChanged}:{orderId:string;onChanged:()=>void}) {
 const [code,setCode]=useState(''); const [voucher,setVoucher]=useState<Voucher|null>(null); const [units,setUnits]=useState('1'); const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false);
 const lookup=async()=>{if(!supabase||busy)return;setBusy(true);setMessage('');setVoucher(null);const {data,error}=await supabase.rpc('lookup_gift_voucher',{p_code:code.replace(/[\s-]/g,'')}); if(error)setMessage(error.message); else if(!data?.length)setMessage('No se encuentra el bono.'); else {setVoucher(data[0]);setUnits(data[0].kind==='saldo'?'': '1');}setBusy(false);};
 const redeem=async()=>{if(!supabase||busy||!voucher)return; const n=Number(units);if(!Number.isInteger(n)||n<=0){setMessage('Indica una cantidad válida.');return;} setBusy(true);setMessage('');const data={p_code:voucher.code,p_order:orderId,p_units:n};const identity=submissionIdentity('gift-redemption',data);const {data:amount,error}=await supabase.rpc('redeem_gift_voucher',{...data,p_request:identity.requestId});if(error)setMessage(error.message);else {completeSubmission('gift-redemption');setMessage(`Bono aplicado: ${cop(amount)}.`);setVoucher(null);setCode('');onChanged();}setBusy(false);};
 return (
   <section className="my-3 rounded-lg border border-[#6b2c0e]/20 bg-[#fff8e8] p-4 text-[#321506]">
     <h3 className="flex items-center gap-2 font-semibold"><Gift size={18} aria-hidden="true" /> Canjear bono de regalo</h3>
     <div className="mt-3 flex flex-wrap items-end gap-2">
       <label className="min-w-0 flex-1 text-sm">Código del bono
         <input autoCapitalize="characters" {...guideHint("Escribe el código del bono para consultar su saldo.", 0)} spellCheck={false} value={code} onChange={e => { setCode(e.target.value.toUpperCase()); setVoucher(null); setMessage(''); }} className="mt-1 block w-full border border-[#6b2c0e]/25 bg-[#fffdf7] px-3 py-2 font-mono" />
       </label>
       <button type="button" disabled={busy || !code.trim()} onClick={() => void lookup()} className="border border-[#6b2c0e]/25 px-3 py-2 text-sm font-medium hover:bg-[#f3dfbd] disabled:opacity-50">Buscar bono</button>
     </div>
     {voucher && <div className="mt-3 border-t border-[#6b2c0e]/15 pt-3 text-sm">
       <p><strong>Disponible: {voucher.kind === 'saldo' ? cop(voucher.remaining_units) : voucher.remaining_units + ' almuerzos'}</strong> · {voucher.expires_on ? 'Vence ' + voucher.expires_on : 'Sin vencimiento'}</p>
       <label className="mt-3 block">{voucher.kind === 'saldo' ? 'Monto a canjear' : 'Cantidad de almuerzos'}
         <input type="number" min="1" max={voucher.remaining_units} value={units} onChange={e => setUnits(e.target.value)} className="mt-1 block w-40 max-w-full border border-[#6b2c0e]/25 bg-[#fffdf7] px-3 py-2" />
       </label>
       <button type="button" disabled={busy} onClick={() => void redeem()} className="mt-3 bg-[#6b2c0e] px-4 py-2 font-semibold text-white hover:bg-[#542006]">Aplicar al pedido</button>
     </div>}
     {message && <p role="status" className="mt-3 text-sm text-[#793713]">{message}</p>}
   </section>
 );
}
