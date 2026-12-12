export function paymentStatus(total: number, paid: number, hasRefund = false) {
  if (paid <= 0) return hasRefund ? 'Reembolsado' : 'Pendiente de pago';
  return paid < total ? 'Pago parcial' : 'Pagado';
}
