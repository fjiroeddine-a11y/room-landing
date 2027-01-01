// room — main process. One window: the chat renderer hosts everything, and the
// companion's computer runs in a sandboxed <webview> (its own renderer process,
// no node, context-isolated, sealed partition) pointed at the built os page.
import { app, BrowserWindow, Menu, session, shell } from "electron";
import path from "node:path";
import { APP_NAME, APP_VERSION } from "../shared/brand";
import { registerIpc, smokeReady, startSmokeWatchdog } from "./ipc";

const DEV = process.env.ROOM_DEV === "1";
const SMOKE = process.argv.includes("--smoke");
const PORT = 5174;

if (SMOKE) {
  // Keep smoke runs out of the real data directory.
  app.setPath("userData", path.join(app.getPath("temp"), `room-smoke-${Date.now()}`));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        { label: APP_NAME, submenu: [{ role: "quit" }] },
        { role: "editMenu" },
        { role: "viewMenu" },
        { role: "windowMenu" },
      ]),
    );

    const win = new BrowserWindow({
      width: 1280,
      height: 820,
      minWidth: 960,
      minHeight: 640,
      backgroundColor: "#0d0d0f",
      title: APP_NAME,
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, "chat-preload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webviewTag: true,
      },
    });

    win.once("ready-to-show", () => win.show());

    // The window only ever shows our own pages.
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (event, url) => {
      const allowed = url.startsWith("file://") || (DEV && url.startsWith(`http://localhost:${PORT}`));
      if (!allowed) {
        event.preventDefault();
        void shell.openExternal(url);
      }
    });

    // Every <webview> gets hardened prefs and the OS preload, whatever the tag says.
    win.webContents.on("will-attach-webview", (event, webPreferences, params) => {
      const src = params.src ?? "";
      const srcOk = src.startsWith("file://") || (DEV && src.startsWith(`http://localhost:${PORT}`));
      if (!srcOk) {
        event.preventDefault();
        return;
      }
      webPreferences.preload = path.join(__dirname, "os-preload.cjs");
      webPreferences.nodeIntegration = false;
      webPreferences.contextIsolation = true;
      webPreferences.sandbox = true;
      params.partition = "room-os";
      params.allowpopups = "no";
    });

    // The OS partition never needs network of its own — the reader runs in main.
    session.fromPartition("room-os").setPermissionRequestHandler((_wc, _permission, callback) => {
      callback(false);
    });

    if (DEV) {
      void win.loadURL(`http://localhost:${PORT}/src/chat/index.html`);
    } else {
      void win.loadFile(path.join(__dirname, "../dist/chat/index.html"));
    }

    registerIpc(() => win);
    if (SMOKE) startSmokeWatchdog();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}

process.on("uncaughtException", (err) => {
  console.error("uncaught:", err);
  if (SMOKE) app.exit(1);
});

export { smokeReady };
