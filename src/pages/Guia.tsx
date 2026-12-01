import { Link } from "react-router-dom";

export default function Guia() {
  return <main className="mx-auto max-w-3xl px-5 pb-16 pt-24 sm:pt-28">
    <h1 className="text-3xl font-semibold text-rojo-dark">Gu?a para hacer tu pedido</h1>
    <ol className="mt-6 list-decimal space-y-5 pl-6 text-stone-700">
      <li>Entra a <Link className="underline text-rojo" to="/catalogo">Nuestra carta</Link> o <Link className="underline text-rojo" to="/productos">Productos</Link> y busca lo que deseas.</li>
      <li>Usa las categor?as o el buscador. Pulsa ?Agregar? o ?Elegir? en cada producto y selecciona las opciones disponibles.</li>
      <li>Abre ?Mi pedido? para revisar las cantidades, personalizar los productos y continuar.</li>
      <li>Completa tus datos, elige el tipo de servicio y el m?todo de pago. Revisa el total antes de confirmar.</li>
      <li>Sigue las instrucciones de confirmaci?n que aparecen en pantalla. Si necesitas ayuda, visita <Link className="underline text-rojo" to="/contacto">Ubicaci?n y contacto</Link>.</li>
    </ol>
  </main>;
}
