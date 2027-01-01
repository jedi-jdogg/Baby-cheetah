#!/usr/bin/env node
/* Builds the installable (home-screen) version of Baby Cheetah.
   Source of truth: source/little-fox-trail.html (the page also published in Claude).
   Output: the top of this repository (index.html, sw.js, manifest, icons), which GitHub Pages serves at
   https://jedi-jdogg.github.io/baby-cheetah/. The voice clips (voice.json, voice-learn.json) and states.json live there too.
   Run:  node source/build-app.js   after every change to the game file. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const src = fs.readFileSync(path.join(__dirname, 'little-fox-trail.html'), 'utf8');
const out = path.join(__dirname, '..');  /* the playable game lives at the top of the repository (GitHub Pages serves it) */
fs.mkdirSync(out, { recursive: true });

const cut = src.indexOf('<section');
if (cut < 0) throw new Error('Could not find the start of the page body');
const head = src.slice(0, cut), body = src.slice(cut);
/* the family save server's address, if one has been deployed (see games/server/README.md) */
let syncUrl = '';
try { syncUrl = String(JSON.parse(fs.readFileSync(path.join(__dirname, 'sync-config.json'), 'utf8')).url || ''); } catch (e) {}
/* the version changes whenever the page, the voice clips or the map change, so devices pick up any of them */
const extra = ['voice.json', 'voice-learn.json', 'voice-hebrew.json', 'states.json'].map(f => { try { return fs.readFileSync(path.join(out, f)); } catch (e) { return ''; } }).join('');
const version = crypto.createHash('sha256').update(src + syncUrl + extra).digest('hex').slice(0, 10);

const updater = `
<script>
/* Home-screen app: stay installed offline, and look for a newer game every time the app is opened. */
(function(){
  if(!('serviceWorker' in navigator)||!/^https?:/.test(location.protocol))return;
  navigator.serviceWorker.register('sw.js').catch(function(){});
  var MINE='${version}',last=0,busy=false;window.CBT_VERSION=MINE;
  /* download the whole new page first (no time limit), save it where the offline copy lives, then reload */
  function install(v,manual){if(busy)return;busy=true;var n=0;try{n=+sessionStorage.getItem('cbt-tries-'+v)||0}catch(e){}
    if(n>=3&&!manual){busy=false;return}try{sessionStorage.setItem('cbt-tries-'+v,n+1)}catch(e){}
    var t=document.createElement('div');t.textContent='✨ New version! Updating…';t.style.cssText='position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top));transform:translateX(-50%);z-index:99999;background:#1F3044;color:#fff;padding:10px 18px;border-radius:999px;font:700 16px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3)';document.body.appendChild(t);
    var home=new URL('./',location.href).href;
    fetch(home+'?v='+v,{cache:'reload'}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(txt){
      if(txt.indexOf("MINE='"+v+"'")<0)throw 0;
      var put=window.caches?caches.open('cbt-cache-v1').then(function(c){var h={headers:{'content-type':'text/html; charset=utf-8'}};return Promise.all([c.put(home,new Response(txt,h)),c.put(home+'index.html',new Response(txt,h))])}).catch(function(){}):Promise.resolve();
      return put.then(function(){location.replace(home+'?v='+v)})
    }).catch(function(){t.remove();busy=false;if(manual)alert('Could not download the update right now. Check the internet and try again.')})}
  function check(manual){
    if(!manual&&Date.now()-last<60000)return;last=Date.now();
    return fetch('version.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){
      var v=j&&j.version;if(!v||v===MINE){if(manual)alert('Baby Cheetah is up to date ('+MINE.slice(0,7)+').');return}
      (function go(){ /* only swap versions on the home screen, never in the middle of a game */
        if(!manual&&document.getElementById('home').hidden){setTimeout(go,3000);return}
        install(v,manual)})();
    }).catch(function(){if(manual)alert('Could not reach the internet to check.')});
  }
  window.cbtCheck=function(){last=0;check(true)};
  check();
  document.addEventListener('visibilitychange',function(){if(!document.hidden)check()});
  window.addEventListener('pageshow',function(e){if(e.persisted){last=0;check()}});
})();
</script>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Baby Cheetah">
<meta name="theme-color" content="#DDF1F5">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" href="icon-192.png">
<style>:root{color-scheme:light;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>
<script>window.BABY_CHEETAH_SYNC=${JSON.stringify(syncUrl)};</script>
${head}</head>
<body>
${body}${updater}
</body>
</html>
`;

const manifest = {
  name: 'Baby Cheetah', short_name: 'Baby Cheetah',
  description: 'Climb the trail and play a game at every stop.',
  start_url: './', scope: './', display: 'standalone', orientation: 'any',
  background_color: '#DDF1F5', theme_color: '#DDF1F5',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

const sw = `/* Baby Cheetah offline support. Game files: newest from the internet first, saved copy when offline. */
const CACHE='cbt-cache-v1';
const SHELL=['./','voice.json','voice-learn.json','voice-hebrew.json','states.json','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const keep=(req,res)=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(CACHE).then(c=>c.put(req,cp)).catch(()=>{})}return res};
const saved=req=>caches.match(req,{ignoreSearch:true}).then(m=>m||(req.mode==='navigate'?caches.match('./'):undefined));
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const u=new URL(req.url);
  if(u.pathname.endsWith('version.json'))return;               /* the update check always goes to the internet */
  if(u.origin===location.origin){
    const fresh=fetch(u.href,{cache:'no-cache'}).then(res=>keep(req,res));
    const slow=new Promise((_,no)=>setTimeout(no,req.mode==='navigate'?15000:4000));  /* the game page itself: wait longer, so a slow connection still gets the newest version */
    e.respondWith(Promise.race([fresh,slow]).catch(()=>saved(req).then(m=>m||fresh)));
  }else if(/fonts\\.(googleapis|gstatic)\\.com$/.test(u.hostname)){
    e.respondWith(caches.match(req).then(m=>m||fetch(req).then(res=>keep(req,res))));
  }
});
`;

/* the map of the 50 states */
/* the voice clips for Science and Social Studies, loaded when one of them opens */
/* the built-in voice clips, one file beside the page */
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');
fs.writeFileSync(path.join(out, 'sw.js'), sw);
fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify({ version }) + '\n');
console.log('Built the game  version ' + version);
