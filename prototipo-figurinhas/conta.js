// Conta do Radar nas páginas das figurinhas. Usa a mesma sessão do site (radar-conta), sem mexer nela.
// No computador (localhost) usa a API de teste, servidor/previa.mjs, com sessão própria.
window.CONTA = (() => {
  window.FOTOS = {};
  const PREVIA = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), API = PREVIA ? 'http://127.0.0.1:8788' : 'https://api.radardobrasileirao.com.br', CHAVE = PREVIA ? 'radar-figurinhas-previa' : 'radar-conta';
  let fora = false;
  const token = () => { if (fora) return null; try { return JSON.parse(localStorage.getItem(CHAVE) || 'null')?.t || null; } catch { return null; } };
  async function api(metodo, caminho, corpo, extra = {}) {
    const h = {}, t = token(); if (corpo) h['content-type'] = 'application/json'; if (t && !/^\/(catalogo|mascaras)/.test(caminho)) h.authorization = 'Bearer ' + t;
    const r = await fetch(API + caminho, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(20000), ...extra }).catch(() => { throw new Error('Sem conexão com o servidor. Tente de novo.'); });
    const d = await r.json().catch(() => ({})); if (r.ok) return d;
    if (r.status === 401) fora = true;   // a sessão venceu; quem apaga a conta guardada é o site
    throw Object.assign(new Error(d.erro || 'Erro no servidor. Tente de novo em instantes.'), { status: r.status, confirmar: !!d.confirmar });
  }
  return { api, PREVIA, token,
    async entraPrevia(como) { const d = await api('POST', '/previa/entrar', { como }); fora = false; localStorage.setItem(CHAVE, JSON.stringify({ t: d.token })); },
    previa: qual => api('POST', '/previa/' + qual, {}), sai() { localStorage.removeItem(CHAVE); } };
})();
