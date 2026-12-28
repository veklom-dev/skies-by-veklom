import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow } from 'electron';
import {
  installZeroTrackerNetworkFirewall,
  getHardenedWebPreferences,
} from './zeroTrackerFirewall.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ICON_PATH = path.join(ROOT_DIR, 'build', 'icon.ico');

function createMainWindow() {
  const win = new BrowserWindow({
    title: 'VEKLOM Skies — Where Cloud Meets Its Private Side',
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#090d12',
    icon: ICON_PATH,
    autoHideMenuBar: true,
    webPreferences: getHardenedWebPreferences(),
  });

  const devUrl = process.env.SKIES_DEV_URL;
  if (devUrl) {
    win.loadURL(devUrl);
  } else {
    win.loadFile(path.join(ROOT_DIR, 'dist', 'index.html'));
  }

  return win;
}

app.whenReady().then(() => {
  app.setName('VEKLOM Skies');
  installZeroTrackerNetworkFirewall();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
