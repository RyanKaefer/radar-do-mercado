// Chama o Radar automático de hora em hora. O trabalho pesado roda no GitHub Actions; daqui sai só o sinal.
// O agendamento do próprio GitHub (.github/workflows/radar.yml) continua como reserva.

const URL_RODADA = 'https://api.github.com/repos/RyanKaefer/radar-do-mercado/actions/workflows/radar.yml/dispatches';
const HORA = 3600000;
const MINUTO = 5;              // sempre no minuto 5: reiniciar o servidor não dispara rodada extra
const REPETIR = 5 * 60000;     // se falhar, tenta mais uma vez 5 minutos depois

/** Milissegundos até o próximo minuto 5. */
export const espera = agora => { const alvo = Math.floor(agora / HORA) * HORA + MINUTO * 60000; return (alvo > agora ? alvo : alvo + HORA) - agora; };

export function criarRadar({chave, buscar = fetch, agendar = setTimeout, agora = Date.now, diz = console.log}) {
  const estado = {ligado: !!chave, ultima: null, ok: null};
  async function chamar() {
    let status = 0;
    try {
      const r = await buscar(URL_RODADA, {
        method: 'POST',
        headers: {authorization: `Bearer ${chave}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json', 'user-agent': 'radar-servidor'},
        body: JSON.stringify({ref: 'main'}),
        signal: AbortSignal.timeout(20000)
      });
      status = r.status;
      estado.ok = r.ok;
    } catch { estado.ok = false; }
    estado.ultima = new Date(agora()).toISOString();
    if (!estado.ok) diz(`Radar: o GitHub não aceitou a chamada (${status || 'sem resposta'}).${status === 401 || status === 403 || status === 404 ? ' Confira a GITHUB_RADAR_TOKEN: vencida ou sem permissão de Actions.' : ''}`);
    return estado.ok;
  }
  const marcar = (f, ms) => { const t = agendar(f, ms); t?.unref?.(); };
  function proxima() {
    marcar(async () => {
      proxima();
      if (!await chamar()) marcar(chamar, REPETIR);
    }, espera(agora()));
  }
  return {estado: () => ({...estado}), chamar, iniciar() { if (chave) proxima(); return !!chave; }};
}
