export const LETRAS = ['B', 'I', 'N', 'G', 'O'];
export const TOTAL = 75;
export const letra = (n) => LETRAS[Math.floor((n - 1) / 15)];

// Sorteio justo: rejeita a sobra do inteiro de 32 bits para nenhuma bola ter vantagem.
function indice(limite) {
  const teto = 2 ** 32 - (2 ** 32 % limite);
  const v = new Uint32Array(1);
  do crypto.getRandomValues(v); while (v[0] >= teto);
  return v[0] % limite;
}

export function sortear(sorteadas, total = TOTAL) {
  const restam = [];
  for (let n = 1; n <= total; n++) if (!sorteadas.includes(n)) restam.push(n);
  return restam.length ? restam[indice(restam.length)] : null;
}

// Desempate: a maior pedra entre as que já saíram.
export const maiorPedra = (pessoas) => pessoas.reduce((m, p) => (p.pedra > (m?.pedra ?? 0) ? p : m), null);

// O jogo salvo vem do disco: só vale se for uma lista de bolas possíveis e sem repetição.
export function lerSalvo(texto) {
  try {
    const v = JSON.parse(texto);
    const ok = Array.isArray(v) && new Set(v).size === v.length
      && v.every((n) => Number.isInteger(n) && n >= 1 && n <= TOTAL);
    return ok ? v : [];
  } catch { return []; }
}

// Desempate salvo: { pessoas: [{ nome, escolhida }], vez }, em que as primeiras `vez` pedras já foram reveladas.
export function lerDesempate(texto) {
  try {
    const { pessoas, vez } = JSON.parse(texto);
    const pedras = pessoas.map((p) => p.escolhida).filter((n) => n !== null);
    const ok = pessoas.length >= 2 && Number.isInteger(vez) && vez >= 0 && vez <= pessoas.length
      && pessoas.every((p, i) => typeof p.nome === 'string' && p.nome && (i >= vez || p.escolhida !== null))
      && new Set(pedras).size === pedras.length && pedras.every((n) => Number.isInteger(n) && n >= 1 && n <= 100);
    return ok ? { vez, pessoas: pessoas.map(({ nome, escolhida }, i) => ({ nome, escolhida, pedra: i < vez ? escolhida : null })) } : null;
  } catch { return null; }
}
