// Conversa com o Mercado Pago, pela API de Orders: o Pix sai com o QR Code para a própria página do Radar, e o
// cartão é pago na página do Mercado Pago. O dinheiro e os dados do cartão nunca passam por aqui.
//
// O aviso de pagamento ("webhook") só diz o número do pedido. O valor e a situação são sempre lidos de novo
// na API, com a nossa chave: um aviso inventado não libera nada.

import {createHmac, timingSafeEqual} from 'node:crypto';

const API = 'https://api.mercadopago.com';
export const PIX_MIN = 31, CARTAO_MIN = 40;   // o Mercado Pago não aceita Pix com menos de 30 minutos
export const numeroOk = id => typeof id === 'string' && /^[A-Za-z0-9]{1,64}$/.test(id);

/** Confere a assinatura do aviso. Mesma conta do validador oficial (sdk-nodejs, src/utils/webhook), lido em 24/12/2026.
 *  O número do pedido tem letras maiúsculas; a documentação antiga manda assinar em minúsculas, então vale dos dois jeitos. */
export function assinaturaOk({assinatura, pedido, id, segredo}) {
  if (!segredo || typeof assinatura !== 'string') return false;
  const p = Object.fromEntries(assinatura.split(',').map(x => { const i = x.indexOf('='); return [x.slice(0, i).trim().toLowerCase(), x.slice(i + 1).trim()]; }));
  if (!/^\d+$/.test(p.ts || '') || !/^[0-9a-f]{64}$/i.test(p.v1 || '')) return false;
  const veio = Buffer.from(p.v1, 'hex');
  return [id || '', (id || '').toLowerCase()].some(n => timingSafeEqual(veio,
    createHmac('sha256', segredo).update((n ? `id:${n};` : '') + (pedido ? `request-id:${pedido};` : '') + `ts:${p.ts};`).digest()));
}

/** Só o que interessa de um pedido. `situacao`: pago, devolvido, analise, recusado, vencido ou aguardando. */
export function resumo(o) {
  const {status: s, status_detail: d} = o, pg = o.transactions?.payments?.[0], m = pg?.payment_method;
  const situacao = s === 'processed' ? (d === 'accredited' || d === 'partially_refunded' ? 'pago' : 'analise')
    : s === 'refunded' || s === 'charged_back' ? 'devolvido' : s === 'processing' ? 'analise'
    : s === 'canceled' || s === 'cancelled' || s === 'expired' || d === 'expired' ? 'vencido' : s === 'failed' ? 'recusado' : 'aguardando';
  return {id: String(o.id ?? ''), ref: String(o.external_reference ?? ''), situacao, centavos: Math.round(Math.min(Number(o.total_amount), Number(o.total_paid_amount ?? o.total_amount)) * 100),
    moeda: o.currency || (/^BRA?$/.test(o.country_code || 'BRA') ? 'BRL' : o.country_code), teste: /^ORDTST/.test(o.id || ''), quando: Date.parse(o.last_updated_date),
    pix: m?.qr_code ? {codigo: m.qr_code, imagem: /^[A-Za-z0-9+/]+=*$/.test(m.qr_code_base64 || '') ? m.qr_code_base64 : ''} : null};
}

export function criarMercadoPago({token, segredo, buscar = fetch}) {
  async function api(metodo, caminho, corpo, extra = {}) {
    const r = await buscar(API + caminho, {method: metodo, signal: AbortSignal.timeout(15_000), body: corpo && JSON.stringify(corpo),
      headers: {authorization: 'Bearer ' + token, ...(corpo ? {'content-type': 'application/json'} : {}), ...extra}});
    const d = await r.json().catch(() => null);
    if (!r.ok || !d) throw new Error(`Mercado Pago respondeu ${r.status}: ${String(d?.message ?? d?.errors?.[0]?.message ?? '').slice(0, 200)}`);
    return d;
  }
  const pedido = (ref, centavos, email, resto) => api('POST', '/v1/orders',
    {type: 'online', total_amount: (centavos / 100).toFixed(2), external_reference: ref, payer: {email}, ...resto}, {'x-idempotency-key': ref});
  return {
    /** Pix de valor fixo. Devolve o número do pedido, o código para copiar e a imagem do QR Code. */
    async pix({ref, centavos, email}) {
      const r = resumo(await pedido(ref, centavos, email, {processing_mode: 'automatic',
        transactions: {payments: [{amount: (centavos / 100).toFixed(2), payment_method: {id: 'pix', type: 'bank_transfer'}, expiration_time: `PT${PIX_MIN}M`}]}}));
      if (!numeroOk(r.id) || !r.pix) throw new Error('Mercado Pago não devolveu o código do Pix');
      return {id: r.id, pix: r.pix};
    },
    /** Cartão à vista. Devolve o número do pedido e o endereço da página de pagamento. */
    async cartao({ref, titulo, centavos, email, volta}) {
      const d = await pedido(ref, centavos, email, {processing_mode: 'manual', expiration_time: `PT${CARTAO_MIN}M`,
        items: [{title: titulo, quantity: 1, unit_price: (centavos / 100).toFixed(2)}],
        config: {statement_descriptor: 'RADARBRASIL', payment_method: {not_allowed_types: ['ticket', 'bank_transfer'], max_installments: 1},
          online: {success_url: volta + 'volta', pending_url: volta + 'volta', failure_url: volta + 'falhou', auto_return: 'approved'}}});
      if (!numeroOk(d.id) || !/^https:\/\//.test(d.checkout_url || '')) throw new Error('Mercado Pago não devolveu o endereço do pagamento');
      return {id: d.id, link: d.checkout_url};
    },
    ler: async id => resumo(await api('GET', '/v1/orders/' + encodeURIComponent(id))),
    avisoOk: (req, id) => assinaturaOk({assinatura: req.headers['x-signature'], pedido: req.headers['x-request-id'], id, segredo})
  };
}
