"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("slime", {
  status: () => ipcRenderer.invoke("app:status"),
  siteOverview: () => ipcRenderer.invoke("site:overview"),
  login: () => ipcRenderer.invoke("account:login"),
  logout: () => ipcRenderer.invoke("account:logout"),
  versions: () => ipcRenderer.invoke("game:versions"),
  launch: settings => ipcRenderer.invoke("game:launch", settings),
  openExternal: url => ipcRenderer.invoke("app:openExternal", url),
  onLog: callback => {
    const listener = (_event, value) => callback(value);
    ipcRenderer.on("launcher:log", listener);
    return () => ipcRenderer.removeListener("launcher:log", listener);
  },
  onState: callback => {
    const listener = (_event, value) => callback(value);
    ipcRenderer.on("launcher:state", listener);
    return () => ipcRenderer.removeListener("launcher:state", listener);
  },
  onProgress: callback => {
    const listener = (_event, value) => callback(value);
    ipcRenderer.on("launcher:progress", listener);
    return () => ipcRenderer.removeListener("launcher:progress", listener);
  }
});