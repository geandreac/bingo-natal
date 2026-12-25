// Derruba o app à força no meio do jogo e confere o que volta. Rodar: node test/queda.mjs <pasta temporária> [caminho do .exe]
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import path from 'node:path';
const [pasta, exe] = process.argv.slice(2);
const raiz = path.join(import.meta.dirname, '..'), perfil = path.join(pasta, `perfil-queda-${Date.now()}`);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let p, js;

async function abrir() {
  const args = ['--remote-debugging-port=9378', `--user-data-dir=${perfil}`, '--mute-audio'];
  p = exe ? spawn(exe, args, { stdio: 'ignore' }) : spawn(createRequire(import.meta.url)('electron'), [raiz, ...args], { stdio: 'ignore' });
  await conectar();
}
async function conectar() {
  let alvo;
  for (let i = 0; i < 100 && !alvo; i++) {
    await espera(200);
    try { alvo = (await (await fetch('http://127.0.0.1:9378/json')).json()).find((t) => t.type === 'page'); } catch { /* ainda abrindo */ }
  }
  const ws = new WebSocket(alvo.webSocketDebuggerUrl), espera_ = {};
  let id = 0;
  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); espera_[d.id]?.(d.result?.result?.value); };
  js = (expression) => new Promise((r) => { espera_[++id] = r; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
  js.derrubar = () => ws.send(JSON.stringify({ id: ++id, method: 'Page.crash' }));
  await ate(`document.getElementById('sortear')?.textContent !== '' && document.querySelectorAll('.casa').length === 75`);
  await espera(400);
}
async function ate(cond) { for (let i = 0; i < 150; i++) { if (await js(cond)) return; await espera(100); } assert.fail('demorou: ' + cond); }
const matar = async () => { try { execFileSync('taskkill', ['/F', '/T', '/PID', String(p.pid)], { stdio: 'ignore' }); } catch { /* já caiu */ } await espera(900); };
const clicar = (id) => js(`document.getElementById('${id}').click()`);
const salvas = () => js(`JSON.parse(localStorage.getItem('jogo') || '[]')`);
const cartoes = () => js(`[...document.querySelectorAll('#pedras li strong')].map((x) => x.textContent)`);

try {
  // 1. queda logo depois de apertar Sortear, antes de o número aparecer
  await abrir();
  await clicar('sortear'); await espera(1500);
  const antes = await salvas(); assert.equal(antes.length, 1);
  await matar(); await abrir();
  assert.deepEqual(await salvas(), antes, 'perdeu a bola');
  assert.equal(await js(`document.getElementById('quantas').textContent`), '1');
  console.log('bola OK');
  if (process.env.SO_BOLA) { await matar(); process.exit(0); }

  // 2. queda no suspense da segunda pedra
  await js(`document.getElementById('bingo').click(); document.querySelector('[value=maior]').click()`); await espera(300);
  await js(`document.querySelectorAll('[name=nome]').forEach((x, i) => { x.value = ['Ana', 'Vó Lúcia'][i]; }); document.querySelector('#form-maior [type=submit]').click()`); await espera(300);
  const suspense = `document.getElementById('vez-nome').textContent === 'Vó Lúcia' && document.getElementById('vez-texto').textContent.startsWith('a sua pedra')`;
  await ate(suspense); await espera(1500);
  const [ana] = await cartoes();
  const guardado = await js(`localStorage.getItem('desempate')`);
  await matar(); await abrir();
  assert.deepEqual(await cartoes(), [ana, '?']);
  assert.equal(await js(`document.getElementById('girar').textContent`), 'Continuar desempate');
  await clicar('girar'); await ate(`document.querySelectorAll('#pedras li strong')[1].textContent !== '?'`);
  const fim = await cartoes();
  assert.equal(+fim[1], JSON.parse(guardado).pessoas[1].escolhida, 'a pedra mudou depois da queda');
  console.log('desempate OK');

  // 3. queda entre a última pedra e o anúncio: ao continuar, anuncia
  await ate(`JSON.parse(localStorage.getItem('desempate')).vez === 2`); await espera(1100);
  await matar(); await abrir(); await clicar('girar');
  await ate(`document.getElementById('girar').textContent === 'Voltar ao jogo' && !document.getElementById('girar').hidden`);
  assert.deepEqual(await cartoes(), fim);

  // 4. só a tela trava: o app se recarrega sozinho
  js.derrubar(); await espera(2500); await conectar(); await clicar('girar');
  await ate(`document.getElementById('girar').textContent === 'Voltar ao jogo' && !document.getElementById('girar').hidden`);
  await clicar('girar'); await espera(1300);
  assert.equal(await js(`localStorage.getItem('desempate')`), null);
  await matar(); await abrir();
  assert.equal(await js(`document.getElementById('desempate').hidden`), true, 'o desempate encerrado voltou');
  assert.deepEqual(await salvas(), antes);
  console.log('queda OK');
} catch (e) { console.log('queda FALHOU', e.message); process.exitCode = 1; } finally { await matar(); process.exit(); }
