(() => {
'use strict';
const form=document.querySelector('#form'); if(!form)return;
const endpoint='https://unwork-inquiry-production.up.railway.app/inquiry';
const params=new URLSearchParams(location.search);
const normalize=s=>({naver_blog:'naver',mkkim:'mkk',mkkim:'mkk',unwork_kr:'unwork',naver:'naver','blog.naver.com':'naver',mkk:'mkk','mkk.im':'mkk',linkedin:'linkedin','linkedin.com':'linkedin',unwork:'unwork'}[String(s||'').toLowerCase()]||'');
let ref='';try{ref=new URL(document.referrer).hostname.replace('www.','')}catch{}
const referred=ref==='blog.naver.com'?'naver':ref==='mkk.im'?'mkk':ref==='linkedin.com'?'linkedin':'';
const tagged=normalize(params.get('utm_source'));
let state={source:tagged||referred||(!ref||ref==='unwork.kr'?'unwork':''),content:params.get('utm_campaign')||'',last:tagged||referred||''};
try{
 const prior=JSON.parse(sessionStorage.getItem('unwork_attribution')||'null');
 if(prior){state={source:prior.source,content:prior.content,last:tagged||referred||prior.last}}
 sessionStorage.setItem('unwork_attribution',JSON.stringify(state));
}catch{}
const copyMail=document.querySelector('#copyMail');
if(copyMail)copyMail.addEventListener('click',async()=>{try{await navigator.clipboard.writeText('mk@unwork.kr');copyMail.textContent='복사했습니다'}catch{copyMail.textContent='복사할 수 없습니다'}});
const kind=form.querySelector('#fKind'),email=form.querySelector('#fMail'),message=form.querySelector('#fMsg'),hint=form.querySelector('#hint'),button=form.querySelector('#send');
let topic='',requestId=crypto.randomUUID();
const map={'강연·워크숍·세미나':'강연·워크숍','파트타임 경영 자문':'경영 자문','AX 컨설팅':'AX 컨설팅','기타':'기타'};
document.querySelectorAll('[data-kind]').forEach(a=>a.addEventListener('click',()=>{if(kind)kind.value=a.dataset.kind;topic=a.dataset.topic||''}));
const event=name=>{if(Array.isArray(window.dataLayer))window.dataLayer.push({event:name,inquiry_kind:map[kind?.value]||'기타',inquiry_source:state.source||'unknown'})};
form.addEventListener('focusin',()=>{if(!form.dataset.started){form.dataset.started='1';event('inquiry_start')}});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(button.disabled)return;
 if(!email.value.trim()||!email.validity.valid||!message.value.trim()){hint.textContent='이메일과 문의 내용을 확인해 주세요.';return}
 if(!form.querySelector('#consent').checked){hint.textContent='개인정보 수집 안내를 확인하고 동의해 주세요.';return}
 button.disabled=true;hint.textContent='접수 중입니다.';
 try{
  const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.value.trim(),message:message.value.trim(),kind:map[kind?.value]||'기타',source:state.source,content:[state.content,topic].filter(Boolean).join(' · '),last:state.last, id:requestId,website:form.querySelector('#website').value})});
  if(!r.ok)throw Error('failed');
  event('inquiry_received');form.innerHTML='<div role="status"><h3>문의가 접수되었습니다.</h3><p>남겨주신 이메일로 영업일 기준 이틀 안에 회신드리겠습니다.</p></div>';
 }catch{hint.textContent='접수하지 못했습니다. 다시 시도하거나 mk@unwork.kr로 연락해 주세요.';button.disabled=false}
});
})();
