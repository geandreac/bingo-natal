// Joga pela interface real e fotografa. Rodar: npx electron test/fotos.js <roteiro> <pasta>
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const [roteiro, pasta] = process.argv.slice(-2);
app.setPath('userData', path.join(pasta, 'perfil-' + roteiro)); // não toca no jogo salvo de verdade
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const [w, h] = roteiro === 'pequena' ? [1024, 640] : [1920, 1080];
  const j = new BrowserWindow({ width: w, height: h, useContentSize: true, frame: false, show: true, webPreferences: { backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  j.setContentSize(w, h);
  j.webContents.setAudioMuted(true);
  const erros = [];
  j.webContents.on('console-message', (e) => { if (['error', 'warning'].includes(e.level)) erros.push(e.message); });
  const js = (c) => j.webContents.executeJavaScript(c);
  const foto = async (n) => fs.writeFileSync(path.join(pasta, `${roteiro}-${n}.png`), (await j.webContents.capturePage()).toPNG());
  const tecla = (k) => { for (const type of ['keyDown', 'keyUp']) j.webContents.sendInputEvent({ type, keyCode: k }); };
  const estado = () => js(`({q:+document.getElementById('quantas').textContent, acesas:document.querySelectorAll('.saiu').length, salvo:JSON.parse(localStorage.getItem('jogo')||'[]'), botao:document.getElementById('sortear').textContent, dlg:!!document.querySelector('dialog[open]')})`);
  const abre = async (search = '') => { await j.loadFile(path.join(__dirname, '..', 'app', 'index.html'), { search }); await espera(1200); };
  try {
    if (roteiro === 'completa') { // partida inteira, sem animação, para conferir as regras na interface
      await abre('?rapido'); await js(`localStorage.clear()`); await abre('?rapido');
      for (let i = 1; i <= 75; i++) { tecla('Space'); await espera(110); const e = await estado(); assert.equal(e.q, i); assert.equal(e.acesas, i); }
      let e = await estado();
      assert.equal(new Set(e.salvo).size, 75);
      assert.equal(e.botao, 'Acabaram as bolas');
      tecla('Space'); await espera(150);
      assert.equal((await estado()).q, 75);
      await foto('fim');
    } else {
      await abre(); await js(`localStorage.clear()`); await abre();
      await foto('0-abertura');
      tecla('Space'); await espera(150); tecla('Space'); // o segundo aperto não pode sortear de novo
      const t0 = Date.now() - 150;
      for (const [ms, n] of [[1100, '1-girando'], [2500, '2-saindo'], [3150, '3a-voando'], [4080, '3b-estouro'], [4800, '3c-letra'], [6150, '3d-batendo'], [6420, '3e-primeiro'], [7000, '3f-numero'], [7650, '3g-numero'], [8250, '3h-fundindo'], [9500, '4-revelada']]) {
        await espera(ms - (Date.now() - t0)); await foto(n);
        if (n === '3c-letra') { const e = await estado(); assert.equal(e.q, 0, 'o número vazou antes da hora'); assert.equal(await js(`document.querySelectorAll('.espera').length`), 4); }
        if (n === '3f-numero') assert.equal((await estado()).q, 1);
      }
      let e = await estado(); assert.equal(e.q, 1); assert.equal(e.acesas, 1);
      await js(`localStorage.setItem('jogo', JSON.stringify([7,22,34,51,68,3,19,45,60,75,12,28,40,47,63,1,30,31,55,70,9,16,33,58,66,14,25,38,49,72,5,69]))`);
      await abre(); await foto('5-restaurada');
      assert.equal((await estado()).q, 32);
      tecla('Space'); await espera(600); await foto('6-pendurando'); await espera(3950); await foto('6b-letra'); await espera(2250); await foto('6c-numero'); await espera(2800);
      e = await estado(); assert.equal(e.q, 33); await foto('7-proxima');
      tecla('B'); await espera(900); await foto('8-bingo');
      assert.equal((await estado()).dlg, true);
      tecla('Space'); await espera(500); e = await estado(); // foco em "Continuar jogo"
      assert.equal(e.dlg, false); assert.equal(e.q, 33);
      await js(`document.getElementById('novo').click()`); await espera(500); await foto('9-novo');
      await js(`document.querySelector('#dlg-novo [value=novo]').click()`); await espera(1500);
      e = await estado(); assert.equal(e.q, 0); assert.equal(e.acesas, 0); assert.deepEqual(e.salvo, []);
      await foto('10-novo-jogo');
      const fps = await js(`new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t>2000?r(n/2):requestAnimationFrame(f)})()})`);
      const larga = await js(`document.documentElement.scrollWidth<=innerWidth && document.querySelector('.painel').getBoundingClientRect().bottom<=innerHeight+1 && [...document.querySelectorAll('.barra > *')].every(x=>x.scrollWidth<=x.clientWidth+1)`);
      console.log('fps', fps, 'cabe na tela', larga); assert.ok(larga);
    }
    assert.deepEqual(erros, []);
    console.log(roteiro, 'OK'); app.exit(0);
  } catch (e) { console.log(roteiro, 'FALHOU', e.message, erros); await foto('falha'); app.exit(1); }
});
