// Gmail may return an RFC 2047 encoded subject in the full MIME payload.
function noticeSubject(value) {
  return value.replace(/=\?([\w-]+)\?([bq])\?([^?]*)\?=/gi, (_, charset, encoding, content) => {
    if (!/^(utf-8|iso-8859-1|us-ascii)$/i.test(charset)) return '';
    const bytes = encoding.toLowerCase() === 'b' ? Utilities.base64Decode(content)
      : (content.replace(/_/g, ' ').match(/=[a-f0-9]{2}|./gi) || []).map(c => c.length === 3 ? parseInt(c.slice(1),16) : c.charCodeAt(0)).map(b => b > 127 ? b-256 : b);
    return Utilities.newBlob(bytes).getDataAsString(charset);
  });
}
// Automatic forwarding preserves the bank's From, To and original Message-ID.
function parseBankNotice(headers, body, trustedRecipients, bancolombiaHolders = [], reportar = () => {}) {
  const omitir = motivo => { reportar(motivo); return null; };
  const values = name => headers.filter(h => h.name.toLowerCase() === name).map(h => h.value.replace(/\r?\n[ \t]+/g, ' ').trim());
  const mailbox = value => (value.match(/^[^<>,;]*<([^<>,;\s]+)>$/)?.[1] || value).trim().toLowerCase();
  const senders = values('from');
  if (senders.length !== 1) return omitir('Remitente ambiguo.');
  const sender = mailbox(senders[0]);
  const bancolombia = sender === 'alertasynotificaciones@ayn.notificacionesbancolombia.com';
  if (!bancolombia && sender !== 'notificaciones@nequi.com.co') return omitir('Remitente desconocido.');
  if (!values('to').some(value => value.split(',').some(to => trustedRecipients.includes(mailbox(to))))) return omitir('El destinatario original no está en CORREOS_RECEPTORES.');

  // Only interpret the authentication results from Gmail's outer inbound SMTP hop.
  const hop = headers.findIndex(h => h.name.toLowerCase() === 'received' && /\bby\s+mx\.google\.com\b/i.test(h.value));
  if (hop < 0) return omitir('Falta la cabecera de recepción de Gmail.');
  const hopHeaders = [];
  for (const h of headers.slice(hop + 1)) {
    if (h.name.toLowerCase() === 'received') break;
    if (h.name.toLowerCase() === 'authentication-results') hopHeaders.push(h.value.replace(/\s+/g, ' '));
  }
  if (hopHeaders.length !== 1 || !/^mx\.google\.com\s*;/i.test(hopHeaders[0])) return omitir('Falta el resultado de autenticación de Gmail.');
  const results = hopHeaders[0].split(';').map(part => part.trim());
  const fromDomain = sender.split('@')[1];
  const signingDomain = bancolombia ? 'notificacionesbancolombia.com' : 'nequi.com.co';
  const dmarc = results.some(r => /^dmarc=pass\b/i.test(r) &&
    r.match(/\bheader\.from=([a-z0-9.-]+)(?:\s|$)/i)?.[1].toLowerCase() === fromDomain);
  const dkim = results.some(r => {
    if (!/^dkim=pass\b/i.test(r)) return false;
    const domain = r.match(/\bheader\.(?:d=|i=[^@\s]*@)([a-z0-9.-]+)(?:\s|$)/i)?.[1].toLowerCase();
    return domain === signingDomain || domain?.endsWith('.' + signingDomain);
  });
  if (!dmarc || !dkim) return omitir('Gmail no confirmó DMARC y DKIM del banco.');
  const subject = noticeSubject(values('subject')[0] || '').trim();
  const nequiBusiness = !bancolombia && /^Detalle de tu venta por Bre[-‑]B$/i.test(subject);
  if (!nequiBusiness && !(bancolombia ? /^Alertas y Notificaciones$/i : /^¡?Recibiste plata por Bre[-‑]B!?$/i).test(subject)) return omitir('Asunto no admitido.');
  const ids = values('message-id');
  if (ids.length !== 1 || !/^<[^<>\s]+@[^<>\s]+>$/.test(ids[0])) return omitir('Falta el identificador original del correo.');
  const text = body.replace(/\s+/g, ' ').trim();
  if (bancolombia) {
    const payments = [...text.matchAll(/\bBancolombia:\s*([^,]{2,120}?),\s*recibiste un pago de ([\p{L}\p{M} .’'-]{2,100}?) por \$\s*([\d.,]+) en tu cuenta \*+(\d{4})\b/giu)];
    if (payments.length !== 1) return omitir('El texto no identifica un único pago recibido en Bancolombia.');
    const [, holder, payer, value, account] = payments[0];
    const normalizeHolder = value => value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
    if (!bancolombiaHolders.some(name => normalizeHolder(name) === normalizeHolder(holder))) {
      return omitir('El titular de Bancolombia no está en BANCOLOMBIA_TITULARES.');
    }
    const amount = bankAmount(value);
    if (!(amount > 0 && amount < 1e13)) return omitir('Importe no reconocido.');
    return { messageId: ids[0], reference: null, payer: payer.trim(), amount, account };
  }
  if (nequiBusiness) {
    const sales = [...text.matchAll(/\bMonto\s*:\s*\$\s*([\d.,]+)\s*Estado\s*:\s*Aprobada\s*Fecha\s*:\s*\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}:\d{2}\s*Pagador\s*:\s*([\p{L}][\p{L}\p{M} .’'-]{1,99}?)\s*Banco\s*:\s*[^:]+?\s*Referencia\s*:\s*[A-Z0-9-]+\s*N[uú]mero de transacci[oó]n\s*:\s*([A-Z0-9\s-]+?)\s*M[eé]todo de pago\s*:\s*QR Negocios Bre[-‑]B\b/giu)];
    if (sales.length !== 1) return omitir('El texto no identifica una única venta aprobada de Nequi Negocios por Bre-B.');
    const [, value, payer, transaction] = sales[0];
    const amount = bankAmount(value, true);
    const reference = transaction.replace(/\s/g, '');
    if (!(amount > 0 && amount < 1e13) || !/^[A-Z0-9-]{12,64}$/i.test(reference)) {
      return omitir('Importe o número de transacción no reconocido.');
    }
    return { messageId: ids[0], reference, payer: payer.trim(), amount, account: null };
  }
  const credits = [...text.matchAll(/\bRecibiste\s+(?:COP\s*)?\$?\s*((?:[1-9]\d{0,2}(?:\.\d{3})+|[1-9]\d*)(?:,\d{2})?)\s+de\s+([\p{L}][\p{L}\p{M} .’'-]{1,99}?)\s+el\s+\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4}\b/giu)];
  if (credits.length !== 1) return omitir('El texto no identifica un único abono Nequi.');
  const amount = Number(credits[0][1].replace(/\./g, '').replace(',', '.'));
  if (!(amount > 0 && amount < 1e13)) return omitir('Importe no reconocido.');
  const reference = text.match(/\b(?:referencia de (?:la )?transacción|ID de (?:la )?transacción)\s*:\s*([a-z0-9-]{6,64})\b/i)?.[1];
  const account = text.match(/\bcuenta (?:de destino|receptora)\s*(?:terminada en|:)\s*[*x•\s]*(\d{4})(?!\d)/i)?.[1];
  return { messageId: ids[0], reference: reference || null, payer: credits[0][2].trim(), amount, account: account || null };
}

function bankAmount(value, colombianFirst = false) {
  const colombian = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{2})?$/;
  const international = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{2})?$/;
  if (colombianFirst && colombian.test(value)) return Number(value.replace(/\./g, '').replace(',', '.'));
  if (international.test(value)) return Number(value.replace(/,/g, ''));
  if (colombian.test(value)) return Number(value.replace(/\./g, '').replace(',', '.'));
  return NaN;
}

function noticeBody(part, messageId) {
  if (!part || part.filename) return '';
  const tipo = (part.mimeType || '').toLowerCase();
  if (tipo.startsWith('multipart/')) {
    const partes = part.parts || [];
    if (tipo === 'multipart/alternative') {
      const ordenadas = partes.slice().sort((a, b) =>
        Number(b.mimeType === 'text/plain') - Number(a.mimeType === 'text/plain'));
      for (const alternativa of ordenadas) {
        const texto = noticeBody(alternativa, messageId);
        if (texto.trim()) return texto;
      }
      return '';
    }
    return partes.map(hija => noticeBody(hija, messageId)).filter(Boolean).join(' ');
  }
  if (tipo !== 'text/plain' && tipo !== 'text/html') return '';
  const cuerpo = part.body || {};
  let datos = cuerpo.data;
  if (!datos && cuerpo.attachmentId) {
    datos = correoGmail(encodeURIComponent(messageId) + '/attachments/' +
      encodeURIComponent(cuerpo.attachmentId)).data;
  }
  if (!datos) return '';
  const base64url = datos.replace(/\s/g, '');
  const bytes = Utilities.base64DecodeWebSafe(base64url.padEnd(Math.ceil(base64url.length / 4) * 4, '='));
  const cabecera = (part.headers || []).find(h => h.name.toLowerCase() === 'content-type');
  const charset = cabecera && cabecera.value.match(/\bcharset\s*=\s*["']?([\w.-]+)/i);
  const texto = Utilities.newBlob(bytes).getDataAsString(charset ? charset[1] : 'UTF-8');
  if (tipo === 'text/plain') return texto;
  const entities = {nbsp: ' ', amp: '&', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ'};
  return texto.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name) => {
      if (name[0] === '#') {
        const code = /^#x/i.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
        return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
      }
      const letter = entities[name.toLowerCase()];
      return letter ? (name[0] === name[0].toUpperCase() ? letter.toUpperCase() : letter) : entity;
    });
}
