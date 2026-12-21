/* Doctor schedule - offline cache
   The app shell is served from cache first so the app opens instantly with no
   network, and refreshed in the background so a new deploy lands next launch. */
var CACHE = 'doctor-schedule-lite-v1';
var ASSETS = [
  './',
  './index.html',
  './apple-touch-icon.png'
];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      return Promise.all(ASSETS.map(function(u){
        return c.add(new Request(u, {cache:'reload'})).catch(function(){});
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){ return k === CACHE ? null : caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;
  var url;
  try{ url = new URL(req.url); }catch(err){ return; }
  if(url.origin !== self.location.origin) return;

  if(req.mode === 'navigate'){
    e.respondWith((function(){
      var refresh;
      return caches.open(CACHE).then(function(c){
        return c.match('./index.html').then(function(cached){
          refresh = fetch(req).then(function(res){
            if(res && res.status === 200) c.put('./index.html', res.clone());
            return res;
          }).catch(function(){ return null; });
          if(cached) return cached;
          return refresh.then(function(res){
            return res || new Response('Offline', {status:503, headers:{'Content-Type':'text/plain'}});
          });
        });
      });
    })().then(function(res){
      return res;
    }));
    e.waitUntil(fetch(req).then(function(res){
      if(res && res.status === 200){ caches.open(CACHE).then(function(c){ c.put('./index.html', res.clone()); }); }
    }).catch(function(){}));
    return;
  }

  e.respondWith(
    caches.match(req, {ignoreSearch:true}).then(function(hit){
      if(hit) return hit;
      return fetch(req).then(function(res){
        if(res && res.status === 200 && res.type === 'basic'){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        return res;
      }).catch(function(){
        return new Response('', {status:504});
      });
    })
  );
});
