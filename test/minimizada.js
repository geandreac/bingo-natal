// Coberta por outra janela, a rodada termina; minimizada no meio, termina depois de voltar.
// Rodar: npx electron test/minimizada.js <pasta temporária>
const { app, BrowserWindow, screen } = require('electron');
app.setPath('userData', require('node:path').join(process.argv.at(-1), 'perfil-minimizada'));
require('../main.js');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  await espera(2500);
  const j = BrowserWindow.getAllWindows()[0], js = (c) => j.webContents.executeJavaScript(c);
  j.webContents.setAudioMuted(true);
  await js('localStorage.clear()'); j.reload(); await espera(2500);
  const sortear = () => js(`document.getElementById('sortear').click()`);
  const estado = () => js(`document.getElementById('quantas').textContent + ' ' + document.getElementById('sortear').textContent`);

  const tampa = new BrowserWindow({ ...screen.getPrimaryDisplay().bounds, frame: false, alwaysOnTop: true, backgroundColor: '#222222' });
  await espera(1200); await sortear(); await espera(10500);
  const coberta = await estado();
  tampa.destroy(); await espera(500);

  await sortear(); await espera(1000); j.minimize(); await espera(3000); j.restore(); await espera(10000);
  const voltou = await estado();
  const ok = coberta === '1 Sortear' && voltou === '2 Sortear';
  console.log(ok ? 'minimizada OK' : 'minimizada FALHOU', { coberta, voltou });
  app.exit(ok ? 0 : 1);
});
