const {app, BrowserWindow, session, dialog} = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
let server, origin, window;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.bcmap':'application/octet-stream','.pfb':'application/octet-stream','.ttf':'font/ttf','.otf':'font/otf'};
function startServer(){
  const root=path.join(__dirname,'..','dist');
  server=http.createServer((req,res)=>{
    let pathname;
    try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
    const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
    fs.stat(file,(err,stat)=>{
      if(err||!stat.isFile()){res.writeHead(404).end();return;}
      res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' blob:; object-src 'none'; frame-src 'none'; base-uri 'none'"});
      fs.createReadStream(file).pipe(res);
    });
  });
  return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{origin='http://127.0.0.1:'+server.address().port;resolve();});});
}
function createWindow(){
  window=new BrowserWindow({width:1320,height:850,minWidth:750,minHeight:550,title:'PDF Reader & Writer',
    webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',(e,url)=>{if(!url.startsWith(origin+'/'))e.preventDefault();});
  window.loadURL(origin+'/');
}
app.whenReady().then(async()=>{
  await startServer();
  session.defaultSession.webRequest.onBeforeRequest((details,callback)=>{
    const u=details.url;callback({cancel:!(u.startsWith(origin+'/')||u.startsWith('blob:'+origin+'/')||u.startsWith('data:'))});
  });
  session.defaultSession.on('will-download',(_e,item)=>{
    item.setSaveDialogOptions({title:'Bearbeitete PDF speichern',defaultPath:path.join(app.getPath('downloads'),path.basename(item.getFilename()||'Bearbeitet.pdf')),filters:[{name:'PDF',extensions:['pdf']}]});
  });
  createWindow();
  app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});
}).catch(e=>{dialog.showErrorBox('Start fehlgeschlagen',e.message);app.quit();});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
app.on('before-quit',()=>{if(server)server.close();});
