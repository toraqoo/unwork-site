import http from 'node:http';
import { randomUUID } from 'node:crypto';

const token=process.env.NOTION_TOKEN;
const database=process.env.NOTION_DATABASE_ID;
const origins=new Set(['https://unwork.kr','https://www.unwork.kr']);
const limits=new Map();
const notion=async(path,body,method='POST')=>{
 const r=await fetch('https://api.notion.com/v1/'+path,{method,headers:{Authorization:'Bearer '+token,'Notion-Version':'2022-06-28','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000)});
 if(!r.ok) throw new Error('notion_'+r.status);
 return r.json();
};
const rich=s=>({rich_text:(String(s).match(/[\s\S]{1,1800}/gu)||[]).map(content=>({text:{content}}))});
const clean=(s,n)=>typeof s==='string'?s.trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,n):'';
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
const channels={naver:'네이버',mkk:'mkk.im',linkedin:'LinkedIn',unwork:'언워크 직접'};
const kinds=new Set(['강연·워크숍','AX 컨설팅','경영 자문','기타']);
http.createServer(async(req,res)=>{
 const origin=req.headers.origin;
 if(origin&&origins.has(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type')}
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/health'&&req.method==='GET'){
  try{if(!token||!database)throw Error();await notion('databases/'+database,null,'GET');return send(res,200,{ok:true})}catch(e){console.error('notion_readiness',e.message?.startsWith('notion_')?e.message:'configuration_error');return send(res,503,{ok:false})}
 }
 if(path!=='/inquiry')return send(res,404,{error:'not_found'});
 if(!origin||!origins.has(origin))return send(res,403,{error:'origin'});
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 if(req.method!=='POST')return send(res,405,{error:'method'});
 if(!token||!database)return send(res,503,{error:'unavailable'});
 if(!String(req.headers['content-type']||'').startsWith('application/json'))return send(res,415,{error:'content_type'});
 const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',')[0].trim();
 const now=Date.now();for(const [k,v] of limits)if(v.until<now)limits.delete(k);
 const lim=limits.get(ip)||{count:0,until:now+600000};lim.count++;limits.set(ip,lim);
 if(lim.count>20)return send(res,429,{error:'rate_limit'});
 try{
  let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>16000)return send(res,413,{error:'too_large'})}
  const d=JSON.parse(raw);
  const email=clean(d.email,254),message=clean(d.message,3000),kind=clean(d.kind,50),source=clean(d.source,40),content=clean(d.content,100),last=clean(d.last,40),id=clean(d.id,80);
  if(d.website||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||!message||!kinds.has(kind)||!/^([a-f0-9-]{36})$/i.test(id))return send(res,400,{error:'validation'});
  const prior=await notion('databases/'+database+'/query',{filter:{property:'접수 ID',rich_text:{equals:id}},page_size:1});
  if(prior.results.length)return send(res,200,{ok:true});
  const subject='[언워크] '+kind+' 문의 회신';
  const reply='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(email)+'&su='+encodeURIComponent(subject);
  await notion('pages',{parent:{database_id:database},properties:{
   '문의명':{title:[{text:{content:kind+' · '+email}}]},'접수일':{date:{start:new Date().toISOString()}},
   '이메일':{email},'종류':{select:{name:kind}},'상태':{select:{name:'신규'}},
   '유입 채널':{select:{name:channels[source]||'미확인'}},'콘텐츠':rich(content),
   '문의 직전 채널':rich(last||'미확인'),'문의 내용':rich(message),'접수 ID':rich(id),'회신 링크':{url:reply}
  },children:[{object:'block',type:'paragraph',paragraph:{rich_text:[{type:'text',text:{content:'이메일 회신',link:{url:reply}}}]}}]});
  return send(res,201,{ok:true});
 }catch(e){console.error('inquiry_failed',e.message?.startsWith('notion_')?e.message:'request_error');return send(res,503,{error:'unavailable'})}
}).listen(Number(process.env.PORT)||3000,'0.0.0.0');
