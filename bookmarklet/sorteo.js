(function(){
var APP='https://eikongd.github.io/sorteo-ig/';
var ORIGIN='https://eikongd.github.io';
var m=location.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
if(!m){alert('Abrí primero una publicación de Instagram y volvé a tocar el marcador.');return;}
var win=window.open(APP,'sorteoig');
var box=document.createElement('div');
box.style.cssText='position:fixed;z-index:2147483647;top:12px;right:12px;background:#111;color:#fff;padding:10px 14px;border-radius:10px;font:14px system-ui;box-shadow:0 4px 20px #0008';
document.body.appendChild(box);
function say(t){box.textContent=t;}
var src=null,out=null;
function send(){if(src&&out){src.postMessage({type:'sorteo-data',url:location.href,comments:out},ORIGIN);say('Listo: '+out.length+' comentarios enviados al sorteo.');setTimeout(function(){box.remove();},4000);}}
window.addEventListener('message',function(e){if(e.origin===ORIGIN&&e.data&&e.data.type==='sorteo-ready'){src=e.source;send();}});
var A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
var id=BigInt(0);
for(var i=0;i<m[1].length;i++){id=id*BigInt(64)+BigInt(A.indexOf(m[1][i]));}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}
(async function(){
try{
var res=[],minId='',MAX=2000;
for(var page=0;page<200&&res.length<MAX;page++){
var u='/api/v1/media/'+id+'/comments/?can_support_threading=true&permalink_enabled=false'+(minId?'&min_id='+encodeURIComponent(minId):'');
var r=await fetch(u,{headers:{'x-ig-app-id':'936619743392459','x-requested-with':'XMLHttpRequest'},credentials:'include'});
if(!r.ok)throw new Error('Instagram respondió HTTP '+r.status);
var j=await r.json();
(j.comments||[]).forEach(function(c){if(c.user&&c.user.username)res.push({username:c.user.username,text:c.text||'',pic:c.user.profile_pic_url||''});});
say('Leyendo comentarios… '+res.length);
minId=j.next_min_id;
if(!minId)break;
await sleep(700+Math.random()*600);
}
out=res.slice(0,MAX);
try{await navigator.clipboard.writeText(JSON.stringify(out));}catch(e){}
send();
if(!src)say('Leídos '+out.length+'. Esperando que abra la app… (también quedaron copiados).');
}catch(err){say('Error: '+err.message);if(win)win.focus();}
})();
})();
