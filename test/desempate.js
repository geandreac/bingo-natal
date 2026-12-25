// Pedra maior pela interface real, com fotos. Rodar: npx electron test/desempate.js <normal|pequena> <pasta>
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const [tam, pasta] = process.argv.slice(-2);
app.setPath('userData', path.join(pasta, 'perfil-desempate-' + tam));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  const [w, h] = tam === 'pequena' ? [1024, 640] : [1920, 1080];
  const j = new BrowserWindow({ width: w, height: h, frame: false, alwaysOnTop: true, webPreferences: { backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  j.setContentSize(w, h);
  const c = j.webContents, js = (s) => c.executeJavaScript(s), erros = [];
  c.setAudioMuted(true);
  c.on('console-message', (e) => { if (['error', 'warning'].includes(e.level)) erros.push(e.message); });
  const foto = async (n) => { try { fs.writeFileSync(path.join(pasta, `desempate-${tam}-${n}.png`), (await c.capturePage()).toPNG()); } catch (e) { console.log('sem foto', n, e.message); } };
  const tecla = async (k) => { c.sendInputEvent({ type: 'keyDown', keyCode: k }); if (k === 'Enter') c.sendInputEvent({ type: 'char', keyCode: '\r' }); c.sendInputEvent({ type: 'keyUp', keyCode: k }); await espera(150); };
  const abre = async (search = '') => { await j.loadFile(path.join(__dirname, '..', 'app', 'index.html'), { search }); await espera(1000); };
  const abrirForm = async () => { await tecla('B'); await espera(300); await js(`document.querySelector('[value=maior]').click()`); await espera(400); };
  const comecar = () => js(`document.querySelector('#form-maior [type=submit]').click()`);
  const cartoes = () => js(`[...document.querySelectorAll('#pedras li')].map(l=>[...l.children].map(x=>x.textContent))`);
  const aberto = () => js(`document.getElementById('dlg-maior').open`);
  const ate = async (cond, ms = 12000) => { const t = Date.now(); while (!(await js(cond))) { assert.ok(Date.now() - t < ms, 'demorou: ' + cond); await espera(50); } };
  const livre = `!document.getElementById('girar').hidden`;
  const vezE = (nome, texto) => `document.getElementById('vez-nome').textContent==='${nome}'&&document.getElementById('vez-texto').textContent.startsWith('${texto}')`;
  const cabe = async (q) => assert.ok(await js(`(()=>{const d=document.querySelector('#desempate').getBoundingClientRect(),v=[...document.querySelectorAll('#pedras li')];return d.bottom<=innerHeight+1&&v.every(x=>{const r=x.getBoundingClientRect();return r.bottom<=innerHeight&&r.top>=document.querySelector('.comandos').getBoundingClientRect().bottom})&&document.querySelector('#vez-nome').scrollWidth<=innerWidth})()`), 'não coube: ' + q);
  try {
    // rápido: 12 pessoas, tudo sorteado, sem repetir
    await abre('?rapido'); await js(`localStorage.setItem('jogo','[7,22,34]')`); await abre('?rapido');
    await abrirForm();
    await comecar(); assert.ok(await aberto(), 'começou sem nomes');
    for (let i = 1; i <= 12; i++) { await c.insertText(i === 3 ? 'Tia Maria Aparecida1' : 'Pessoa ' + i); if (i === 12) { await js(`document.querySelectorAll('[name=pedra]')[2].value=100`); await foto('0-form-doze'); assert.ok(await js(`document.getElementById('dlg-maior').getBoundingClientRect().bottom <= innerHeight`), 'formulário cortado'); } await tecla('Enter'); }
    assert.equal(await aberto(), false); await ate(livre); // sem mais nenhum aperto
    let k = await cartoes(); const ns = k.map((x) => +x[1]);
    assert.equal(k.length, 12); assert.equal(new Set(ns).size, 12); assert.ok(ns.every((n) => n >= 1 && n <= 100));
    assert.deepEqual(k.filter((x) => x[2] === 'Ganhou!').map((x) => +x[1]), [Math.max(...ns)]);
    assert.equal(k[2][2], 'Ganhou!'); await espera(600); await cabe('doze'); await foto('0-doze-fim');
    await tecla('Space'); await espera(300);
    assert.equal(await js(`getComputedStyle(document.querySelector('.painel')).visibility`), 'visible');
    assert.equal(await js(`document.getElementById('quantas').textContent`), '3', 'o jogo mudou');
    await tecla('Space'); await espera(200); assert.equal(await js(`document.getElementById('quantas').textContent`), '4', 'Espaço não voltou a sortear bolas');

    // animado: pedras digitadas 100 e 7, a outra sorteada
    await abre(); await abrirForm(); await foto('1-form-vazio');
    const palco = () => js(`document.querySelector('.palco').clientHeight`), alto = await palco();
    await c.insertText('Ana'); await tecla('Enter'); await c.insertText('João'); await tecla('Enter'); await c.insertText('Vó Lúcia');
    const pedra = (i, v) => js(`(()=>{const x=document.querySelectorAll('[name=pedra]')[${i}];x.value='${v}';x.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    for (const [a, b] of [[7, 7], [101, 7], [0, 7], ['1.5', 7]]) { await pedra(0, a); await pedra(1, b); await comecar(); await espera(100); assert.ok(await aberto(), `aceitou ${a} e ${b}`); }
    await pedra(0, 7); await pedra(1, 100); await foto('2-form'); await comecar(); await espera(900); await foto('3-comeca'); assert.equal(await palco(), alto, 'o palco mudou de tamanho');
    await ate(vezE('Ana', 'a sua')); tecla('Space'); await espera(1500); await foto('4-suspense'); // Espaço no meio não faz nada
    await ate(vezE('Ana', 'tirou 7')); k = await cartoes(); assert.deepEqual(k.map((x) => x[1]), ['7', '?', '?']); await espera(700); await foto('5-ana');
    await ate(vezE('João', 'é a sua')); await espera(700); await foto('5b-vez-joao');
    await ate(vezE('João', 'a sua')); await espera(2900); assert.equal((await cartoes())[1][1], '?', 'vazou antes da hora');
    await ate(vezE('João', 'tirou 100')); await espera(700); await foto('6-joao');
    await ate(`document.querySelector('#vez').classList.contains('ganhou')`, 15000); await espera(700); await foto('7-ganhou');
    k = await cartoes(); assert.deepEqual(k[1], ['João', '100', 'Ganhou!']); assert.ok(+k[2][1] >= 1 && +k[2][1] < 100 && +k[2][1] !== 7);
    await ate(livre); await tecla('Space'); await espera(900); await foto('8-volta');
    // cancelar logo depois de abrir
    await abrirForm(); await c.insertText('A'); await tecla('Enter'); await c.insertText('B'); await comecar(); await espera(60);
    await js(`document.getElementById('cancelar').click()`); await ate(`document.getElementById('desempate').hidden`); await espera(800); await foto('9-cancelou');
    await tecla('Space'); await espera(10500); assert.equal(await js(`document.getElementById('quantas').textContent`), '5');
    assert.deepEqual(erros, []);
    console.log('desempate', tam, 'OK'); app.exit(0);
  } catch (e) { console.log('desempate', tam, 'FALHOU', e.stack, erros, await cartoes()); await foto('falha'); app.exit(1); }
});
