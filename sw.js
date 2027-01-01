/* عامل الخدمة لإذاعة ميراث الوحيين: يفتح الإذاعة بلا إنترنت. لا يمس الصوت ولا البث. */
var ROOT=new URL('./',self.location).pathname,SHELL='mirath-shell',MUTUN='mirath-mutun',MUSHAF='mirath-mushaf',FONTS='mirath-fonts';
var CORE=['./','radio_data.json','manifest.webmanifest','icon-192.png'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(SHELL).then(function(c){return Promise.all(CORE.map(function(u){return c.add(new Request(u,{cache:'no-cache'}))}))}).then(function(){return self.skipWaiting()}));
});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim())});
function put(n,key,r){if(!r||r.status!==200||r.type==='opaque')return;var c=r.clone();return caches.open(n).then(function(k){return k.put(key,c)}).catch(function(){})}
function old(n,key){return caches.open(n).then(function(c){return c.match(key,{ignoreSearch:true,ignoreVary:true})})}
/* الشبكة أولًا، فإن انقطعت أو أبطأت فالمحفوظ */
function net(e,key,ms){
  var go=fetch(e.request).then(function(r){e.waitUntil(Promise.resolve(put(SHELL,key,r)));return r});
  go.catch(function(){});
  var late=new Promise(function(res){setTimeout(function(){old(SHELL,key).then(res,function(){res()})},ms)});
  return Promise.race([go.catch(function(){return old(SHELL,key)}),late]).then(function(r){return r||go});
}
/* القوائم: المحفوظ فورًا، ثم يُسأل الموقع في الخلفية، فإن وجد أحدث منها حفظها وأخبر الصفحة */
function tag(r){return r&&(r.headers.get('etag')||r.headers.get('last-modified'))||''}
function swr(e,key){
  return old(SHELL,key).then(function(o){
    if(!o)return net(e,key,20000);
    e.waitUntil(fetch(new Request(key,{cache:'no-cache'})).then(function(r){
      if(!r||r.status!==200||(tag(r)&&tag(r)===tag(o)))return;
      var n=!!tag(r);
      return Promise.resolve(put(SHELL,key,r)).then(function(){if(n&&e.clientId)return self.clients.get(e.clientId).then(function(c){if(c)c.postMessage({rd:1})})});
    }).catch(function(){}));
    return o;
  });
}
/* المحفوظ أولًا */
function have(e,n){
  return caches.open(n).then(function(c){return c.match(e.request,{ignoreVary:true})}).then(function(r){
    return r||fetch(e.request).then(function(x){e.waitUntil(Promise.resolve(put(n,e.request.url,x)));return x},function(err){return old(n,e.request).then(function(y){if(y)return y;throw err})});
  });
}
self.addEventListener('fetch',function(e){
  var q=e.request,u;if(q.method!=='GET'||q.headers.has('range'))return;
  try{u=new URL(q.url)}catch(x){return}
  if(u.host==='fonts.gstatic.com'){e.respondWith(have(e,FONTS));return}
  if(u.host==='fonts.googleapis.com'){
    e.respondWith(fetch(q).then(function(r){var c=r.clone();e.waitUntil(caches.open(FONTS).then(function(k){return k.put(q.url,c)}).catch(function(){}));return r},function(err){return old(FONTS,q.url).then(function(y){if(y)return y;throw err})}));return;
  }
  if(u.origin!==self.location.origin||u.pathname.indexOf(ROOT)!==0||q.cache==='no-store')return;
  var p=u.pathname.slice(ROOT.length);
  if(p===''||p==='index.html')e.respondWith(net(e,ROOT,5000));
  else if(/^mutun\/[a-z]+\.json$/.test(p))e.respondWith(have(e,MUTUN));
  else if(/^mushaf\/\d{3}\.webp$/.test(p))e.respondWith(have(e,MUSHAF));
  else if(p==='radio_data.json')e.respondWith(swr(e,ROOT+p));
  else if(/^(manifest\.webmanifest|icon-[a-z0-9-]+\.png|lib\/[a-z.]+\.js)$/.test(p))e.respondWith(net(e,ROOT+p,4000));
});
