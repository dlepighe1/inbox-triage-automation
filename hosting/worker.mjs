export function createApp(inbox,guide){
 const headers={
   'content-type':'text/html; charset=utf-8',
   'content-security-policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
   'referrer-policy':'no-referrer','x-content-type-options':'nosniff','cache-control':'no-store'
 };
 const home=inbox.replace('<head>','<head><meta name="relay-hosted" content="yes">');
 const reader=guide.replace('href="Relay.html"','href="/"');
 return {async fetch(request,env){
   const url=new URL(request.url);
   if(['GET','HEAD'].includes(request.method)&&['/','/guide','/guide/'].includes(url.pathname))
     return new Response(request.method==='HEAD'?null:url.pathname==='/'?home:reader,{headers});
   if(request.method==='POST'&&url.pathname==='/visit'){
     const flag=request.headers.get('X-Relay-First');
     if(request.headers.get('Origin')!==url.origin||!['0','1'].includes(flag)||url.search||
        Number(request.headers.get('Content-Length')||0)!==0||request.headers.has('Transfer-Encoding'))
       return new Response(null,{status:400});
     const day=new Date().toISOString().slice(0,10);
     try{
       await env.DB.prepare('INSERT INTO daily_visits(day, opens, browsers) VALUES(?,1,?) ON CONFLICT(day) DO UPDATE SET opens=opens+1,browsers=browsers+excluded.browsers')
         .bind(day,Number(flag)).run();
       return new Response(null,{status:204});
     }catch{return new Response(null,{status:503});}
   }
   return new Response('Page unavailable',{status:404});
 }};
}
