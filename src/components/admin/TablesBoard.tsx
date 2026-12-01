import type { PedidoFirestore } from '../../types/order';
import { cop } from '../../lib/format';
type Order=PedidoFirestore & {id:string};
export default function TablesBoard({orders,onOpen,onNew}:{orders:Order[];onOpen:(id:string)=>void;onNew:()=>void}) {
 const open=orders.filter(o=>o.estado!=='cancelado' && (o.estado!=='entregado' || (o.paidTotal??0)<o.total));
 const groups=new Map<string,Order[]>(); for(const o of open){const key=o.servicio==='local'?(o.cliente.mesa?`Mesa ${o.cliente.mesa}`:'Local sin mesa'):o.servicio==='domicilio'?'Domicilios':'Para llevar';groups.set(key,[...(groups.get(key)??[]),o]);}
 return <section><div className="mb-5 flex items-center justify-between gap-3"><p>Pedidos abiertos, pagos y saldo por mesa o servicio.</p><button onClick={onNew} className="bg-[#6b2c0e] px-4 py-2 text-white">Registrar venta</button></div>{groups.size===0&&<p>No hay pedidos abiertos.</p>}<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[...groups].map(([name,list])=><div key={name} className="border border-[#6b2c0e]/20 bg-[#fff8e8] p-4"><h2 className="font-semibold">{name}</h2>{list.map(order=><button key={order.id} onClick={()=>onOpen(order.id)} className="block w-full border-t py-3 text-left text-sm"><b>{order.numeroOrden}</b> · {order.estado.replaceAll('_',' ')}<br/>Total {cop(order.total)} · Saldo {cop(Math.max(0,order.total-(order.paidTotal??0)))}</button>)}</div>)}</div></section>;
}
