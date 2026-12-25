import { LETRAS, letra, sortear, lerSalvo, maiorPedra, TOTAL } from './regras.js';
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

// ---------- Pedra maior: desempate de quem bateu junto ----------
const MAX_PESSOAS = 12; // é o que cabe no placar sem rolagem
let pessoas = null, vez = 0;

function novaPessoa() {
  const n = $('pessoas').children.length + 1;
  if (n > MAX_PESSOAS) return null;
  const li = el('li');
  const nome = el('input', { name: 'nome', maxLength: 20, autocomplete: 'off', spellcheck: false, placeholder: `Nome ${n}`, ariaLabel: `Nome da pessoa ${n}` });
  const pedra = el('input', { name: 'pedra', type: 'number', min: 1, max: 100, step: 1, placeholder: 'Sortear', ariaLabel: `Pedra da pessoa ${n}, de 1 a 100. Vazio: o app sorteia` });
  li.append(nome, pedra);
  $('pessoas').append(li);
  $('mais').hidden = n === MAX_PESSOAS;
  li.scrollIntoView({ block: 'nearest' });
  return nome;
}
function abrirMaior() {
  $('pessoas').replaceChildren();
  const primeiro = novaPessoa();
  novaPessoa();
  $('dlg-maior').showModal();
  primeiro.focus();
}
// Enter no nome passa para a próxima pessoa, para não começar antes de digitar todo mundo
$('pessoas').onkeydown = (e) => {
  if (e.key !== 'Enter' || e.target.name !== 'nome' || !e.target.value.trim()) return;
  const proximo = e.target.parentElement.nextElementSibling?.firstElementChild ?? novaPessoa();
  if (!proximo) return;
  e.preventDefault();
  proximo.focus();
};
$('pessoas').oninput = () => { for (const c of $('pessoas').querySelectorAll('input')) c.setCustomValidity(''); };
$('form-maior').onsubmit = (e) => {
  e.preventDefault();
  const linhas = [...$('pessoas').children].map((li) => { const [nome, pedra] = li.children; return { nome, pedra }; });
  const recusar = (campo, texto) => { campo.setCustomValidity(texto); campo.reportValidity(); };
  const semNome = linhas.find((l) => l.pedra.value && !l.nome.value.trim());
  if (semNome) return recusar(semNome.nome, 'Escreva o nome de quem tem esta pedra.');
  const cheias = linhas.filter((l) => l.nome.value.trim());
  if (cheias.length < 2) return recusar(linhas.find((l) => !l.nome.value.trim()).nome, 'Escreva pelo menos dois nomes.');
  const repetida = cheias.find((l, i) => l.pedra.value && cheias.slice(0, i).some((o) => +o.pedra.value === +l.pedra.value));
  if (repetida) return recusar(repetida.pedra, 'Esta pedra já é de outra pessoa.');
  pessoas = cheias.map((l) => ({ nome: l.nome.value.trim(), escolhida: +l.pedra.value || null, pedra: null }));
  $('dlg-maior').close();
  comecarDesempate();
};

function pintarDesempate(ganhou) {
  const maior = maiorPedra(pessoas), p = pessoas[vez];
  $('pedras').replaceChildren(...pessoas.map((q, i) => {
    const li = el('li', { className: q === maior ? 'maior' : i === vez && !ganhou ? 'agora' : '' });
    li.append(el('span', { textContent: q.nome }), el('strong', { textContent: q.pedra ?? '?' }),
      el('small', { textContent: q === maior ? (ganhou ? 'Ganhou!' : 'Na frente') : i === vez && !ganhou ? 'Agora' : '' }));
    return li;
  }));
  $('girar').textContent = ganhou ? 'Voltar ao jogo' : ocupado ? 'Girando…' : `Pedra de ${p.nome}`;
  $('girar').ariaDisabled = $('cancelar').ariaDisabled = ocupado;
  $('cancelar').hidden = !!ganhou;
}
function anunciar(nome, texto) {
  $('vez-nome').textContent = nome;
  $('vez-texto').textContent = texto;
  $('anuncio').textContent = `${nome}: ${texto}`;
  $('vez').getAnimations({ subtree: true }).forEach((a) => { a.cancel(); a.play(); });
}
const chamarVez = () => anunciar(pessoas[vez].nome, vez ? 'é a sua vez!' : 'começa!');

async function comecarDesempate() {
  vez = 0;
  document.body.classList.add('em-desempate');
  $('vez').classList.remove('ganhou');
  $('vez').hidden = $('desempate').hidden = false;
  chamarVez();
  pintarDesempate();
  $('girar').focus();
  await cena.abrirDesempate();
}
async function encerrarDesempate() {
  pessoas = null;
  document.body.classList.remove('em-desempate');
  $('vez').hidden = $('desempate').hidden = true;
  await cena.fecharDesempate();
  pintar();
}
async function girarPedra() {
  if (ocupado) return;
  if (vez === pessoas.length) return encerrarDesempate();
  const p = pessoas[vez];
  // as já digitadas ficam fora do sorteio: não existe empate
  const n = p.escolhida ?? sortear(pessoas.map((q) => q.pedra ?? q.escolhida), 100);
  ocupado = true;
  pintarDesempate();
  anunciar(p.nome, 'a sua pedra é…');
  await cena.pedra(n, {
    tambor: () => som.tambor(2.2),
    batida: () => som.impacto(0.6),
    numero() {
      som.impacto(1); som.revelar(); som.falar(`numero-${n}`);
      p.pedra = n;
      anunciar(p.nome, `tirou ${n}`);
      pintarDesempate();
    },
  }, true);
  vez++;
  if (vez < pessoas.length) { ocupado = false; pintarDesempate(); return; } // o número fica na tela; o botão já chama o próximo

  await new Promise((r) => setTimeout(r, reduzido ? 0 : 1200));
  const g = maiorPedra(pessoas);
  await cena.pedra(g.pedra, {
    batida: () => som.impacto(0.6),
    numero() {
      som.impacto(1); som.falar('maior'); som.festa(); cena.festa();
      $('vez').classList.add('ganhou');
      anunciar(g.nome, `ganhou com a pedra ${g.pedra}!`);
      pintarDesempate(true);
    },
  }, false);
  ocupado = false;
  pintarDesempate(true);
}
$('girar').onclick = girarPedra;
$('cancelar').onclick = () => { if (!ocupado) encerrarDesempate(); };
$('mais').onclick = () => novaPessoa()?.focus();
$('desistir').onclick = () => $('dlg-maior').close();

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
  $(id).onclose = () => { const r = $(id).returnValue; if (r === 'novo') novoJogo(); if (r === 'maior') abrirMaior(); $(id).returnValue = ''; };
}

// Espaço sempre sorteia, mesmo com outro botão em foco; Enter aciona o botão em foco.
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.altKey) return;
  const jogo = pessoas ? { ' ': girarPedra } : { ' ': sortearBola, r: repetir, b: gritar };
  const acao = { ...jogo, m: alternarSom, f11: alternarTela }[e.key.toLowerCase()];
  if (!acao) return;
  e.preventDefault();
  if (!e.repeat) acao();
});

cena.restaurar(sorteadas);
pintar();
