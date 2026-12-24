const { app, BrowserWindow, powerSaveBlocker } = require('electron');
const path = require('node:path');

let janela;
function abrir() {
  janela = new BrowserWindow({
    width: 1280, height: 720, minWidth: 960, minHeight: 600,
    show: false, autoHideMenuBar: true, backgroundColor: '#0b1a2c',
    // sem isto o Windows congela o giro quando outra janela cobre o jogo
    webPreferences: { autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false },
  });
  janela.removeMenu();
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  janela.once('ready-to-show', () => { janela.maximize(); janela.show(); });
  janela.loadFile(path.join(__dirname, 'app', 'index.html'));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (janela) { if (janela.isMinimized()) janela.restore(); janela.focus(); } });
  app.whenReady().then(() => { powerSaveBlocker.start('prevent-display-sleep'); abrir(); });
  app.on('window-all-closed', () => app.quit());
}
