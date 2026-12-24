import { LETRAS, letra, sortear, lerSalvo, TOTAL } from './regras.js';
import * as som from './som.js';
import { criarCena } from './cena.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props) => Object.assign(document.createElement(tag), props);
// O giro é o próprio jogo, então não segue o "sem animações" do Windows. ?rapido corta tudo (usado no teste).
const reduzido = location.search === '?rapido';

await document.fonts.load('40px Alfa', 'B7'); // as bolas são pintadas com esta fonte
const glifos = await (await fetch('lib/alfa-glifos.json')).json();
const cena = criarCena($('cena'), reduzido, glifos);

let sorteadas = lerSalvo(localStorage.getItem('jogo'));
let ocupado = false;

const casas = {};
LETRAS.forEach((l, i) => {
  const linha = el('div', { className: 'linha' });
  linha.dataset.l = l;
  linha.append(el('h3', { textContent: l }));
  for (let n = i * 15 + 1; n <= i * 15 + 15; n++) linha.append(casas[n] = el('div', { className: 'casa', textContent: n }));
  $('painel').append(linha);
});

function pintar() {
  const atual = sorteadas.at(-1);
  for (let n = 1; n <= TOTAL; n++) {
    casas[n].classList.toggle('saiu', sorteadas.includes(n));
    casas[n].classList.toggle('atual', n === atual);
    casas[n].ariaLabel = `${letra(n)} ${n}${sorteadas.includes(n) ? ', saiu' : ''}`;
    casas[n].role = 'img';
  }
  $('anteriores').replaceChildren(...sorteadas.slice(0, -1).slice(-5).reverse().map((n) => {
    const li = el('li');
    li.dataset.l = letra(n);
    li.append(el('span', { textContent: letra(n) }), String(n));
    return li;
  }));
  $('quantas').textContent = sorteadas.length;
  $('anuncio').textContent = atual ? `${letra(atual)} ${atual}` : '';
  $('abertura').classList.toggle('sai', sorteadas.length > 0 || ocupado);
  $('repetir').ariaDisabled = !atual || ocupado;
  $('bingo').ariaDisabled = !atual || ocupado;
  $('novo').ariaDisabled = !atual || ocupado;
  const fim = sorteadas.length === TOTAL;
  $('sortear').ariaDisabled = ocupado || fim;
  $('sortear').textContent = ocupado ? 'Girando…' : fim ? 'Acabaram as bolas' : 'Sortear';
}

// Só a linha da letra fica acesa enquanto o número não sai.
function destacar(l) {
  for (const linha of $('painel').children) linha.classList.toggle('espera', l !== null && linha.dataset.l !== l);
  if (l) $('anuncio').textContent = `Letra ${l}`;
}

async function sortearBola() {
  if (ocupado) return;
  const n = sortear(sorteadas);
  if (!n) return;
  ocupado = true;
  pintar();
  localStorage.setItem('jogo', JSON.stringify([...sorteadas, n])); // fechar no meio do giro não perde a bola
  await cena.sortear(n, {
    globo: som.globo,
    letra() { som.impacto(0.7); som.falar(`letra-${letra(n)}`); destacar(letra(n)); },
    tambor: () => som.tambor(1.55),
    batida: () => som.impacto(0.6),
    numero() {
      som.impacto(1);
      som.revelar();
      som.falar(`numero-${n}`);
      sorteadas.push(n);
      destacar(null);
      pintar();
    },
  });
  ocupado = false;
  pintar();
}

function novoJogo() {
  sorteadas = [];
  localStorage.removeItem('jogo');
  cena.reiniciar();
  pintar();
}
const podeAgir = () => !ocupado && sorteadas.length > 0;
const repetir = () => { if (podeAgir()) som.falar(sorteadas.at(-1)); };
const gritar = () => { if (podeAgir()) { $('dlg-bingo').showModal(); cena.festa(); som.festa(); som.falar('bingo'); } };
function alternarSom() {
  const sim = $('som').ariaPressed !== 'true';
  $('som').ariaPressed = sim;
  som.mudo(sim);
}

const alternarTela = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
// o texto segue o estado real: Esc também sai da tela cheia
document.onfullscreenchange = () => { $('tela').textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia'; };

$('tela').onclick = alternarTela;
$('sortear').onclick = sortearBola;
$('repetir').onclick = repetir;
$('som').onclick = alternarSom;
$('bingo').onclick = gritar;
$('novo').onclick = () => { if (podeAgir()) $('dlg-novo').showModal(); };
for (const id of ['dlg-bingo', 'dlg-novo']) {
  $(id).onclose = () => { if ($(id).returnValue === 'novo') novoJogo(); $(id).returnValue = ''; };
}

// Espaço sempre sorteia, mesmo com outro botão em foco; Enter aciona o botão em foco.
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.altKey) return;
  const acao = { ' ': sortearBola, r: repetir, m: alternarSom, b: gritar, f11: alternarTela }[e.key.toLowerCase()];
  if (!acao) return;
  e.preventDefault();
  if (!e.repeat) acao();
});

cena.restaurar(sorteadas);
pintar();
