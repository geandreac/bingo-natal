// Botão, F11 e Esc com cliques e teclas de verdade. Rodar: npx electron test/telacheia.js <pasta temporária>
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const pasta = process.argv.at(-1);
app.setPath('userData', path.join(pasta, 'perfil-tela'));
require('../main.js');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  try {
    await espera(3000);
    const j = BrowserWindow.getAllWindows()[0], w = j.webContents, js = (c) => w.executeJavaScript(c);
    w.setAudioMuted(true); j.setAlwaysOnTop(true); j.focus(); // coberta, a captura falha
    await js('localStorage.clear()'); w.reload(); await espera(2500);
    const clicar = async () => {
      const [x, y] = await js(`(()=>{const r=document.getElementById('tela').getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]})()`);
      for (const type of ['mouseDown', 'mouseUp']) w.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 });
      await espera(1500);
    };
    const tecla = async (k) => { for (const type of ['keyDown', 'keyUp']) w.sendInputEvent({ type, keyCode: k }); await espera(1500); };
    const confere = async (cheia, passo) => {
      assert.equal(j.isFullScreen(), cheia, passo);
      assert.equal(await js(`document.getElementById('tela').textContent`), cheia ? 'Sair da tela cheia' : 'Tela cheia', passo);
      assert.ok(await js(`document.querySelector('.painel').getBoundingClientRect().bottom <= innerHeight + 1`), passo + ': painel cortado');
    };
    const foto = async (n) => { // a foto é só para olhar: falhar nela não reprova o botão
      try { fs.writeFileSync(path.join(pasta, `tela-${n}.png`), (await w.capturePage()).toPNG()); } catch (e) { console.log('sem foto', n, e.message); }
    };
    await confere(false, 'início'); await foto('normal');
    await clicar(); await confere(true, 'clique entra'); await foto('cheia');
    await tecla('Space'); await espera(8500); // com o foco no botão, Espaço sorteia e não sai da tela cheia
    await confere(true, 'espaço'); assert.equal(await js(`document.getElementById('quantas').textContent`), '1');
    await clicar(); await confere(false, 'clique sai');
    assert.ok(j.isMaximized(), 'volta maximizada');
    await tecla('F11'); await confere(true, 'F11 entra');
    await tecla('F11'); await confere(false, 'F11 sai');
    await clicar(); await tecla('Escape'); await confere(false, 'Esc sai');
    console.log('tela cheia OK'); app.exit(0);
  } catch (e) { console.log('tela cheia FALHOU', e.message); app.exit(1); }
});
