/* Workshop program and saved sessions. */
(() => {
'use strict';
const $=q=>document.querySelector(q),qa=q=>Array.from(document.querySelectorAll(q));
const storageKey='neursim-program-2027',entries=qa('#program-rows tr[data-session]');
const saved=new Set(),all=$('#all-times'),mine=$('#saved-times'),message=$('#save-status'),download=$('#export-times'),tabs=$('.agenda-tabs');
let filter=false,persist=true;
try{
 const old=JSON.parse(localStorage.getItem(storageKey)||'[]');
 if(Array.isArray(old))entries.forEach(row=>{if(old.includes(row.id))saved.add(row.id)})
}catch{persist=false}
const say=text=>message.textContent=text;
function update(){
 entries.forEach(row=>{
  const on=saved.has(row.id),button=row.querySelector('button.save');
  button.setAttribute('aria-pressed',on);button.title=on?'Remove from saved sessions':'Save session';
  button.setAttribute('aria-label',(on?'Remove ':'Save ')+button.dataset.name+(on?' from saved sessions':''));
  row.hidden=filter&&!on
 });
 qa('#program-rows tbody').forEach(group=>{
  group.hidden=!group.querySelector('tr[data-session]:not([hidden])')
 });
 mine.setAttribute('aria-pressed',String(filter));all.setAttribute('aria-pressed',String(!filter));
 tabs.hidden=!filter&&!saved.size;
 $('#n-saved').textContent=String(saved.size);$('#saved-empty').hidden=!filter||saved.size!==0;
 download.hidden=!saved.size;
 $('#save-tip').textContent=filter
  ? (saved.size ? (persist?'Saved on this device.':'Download your selection before leaving this page.') : 'Select a bookmark in the full program to save a session.')
  : (saved.size&&!persist ? 'Download your selection before leaving this page.' : 'Expand a talk for related research. Bookmark sessions to save them.')
}
function switchFilter(v){
 const restoreFocus=tabs.contains(document.activeElement)||document.activeElement===$('#show-times');
 filter=v;update();
 if(restoreFocus&&tabs.hidden)$('#schedule h2').focus({preventScroll:true})
}
all.onclick=()=>switchFilter(false);mine.onclick=()=>switchFilter(true);
$('#show-times').onclick=()=>switchFilter(false);
entries.forEach(row=>{
 const button=row.querySelector('.save');
 button.onclick=()=>{
  const prior=saved.has(row.id);
  if(prior)saved.delete(row.id);else saved.add(row.id);
  try{localStorage.setItem(storageKey,JSON.stringify([...saved]))}catch{persist=false}
  update();
  say(button.dataset.name+(prior?' removed.':' saved.'));if(filter&&prior)mine.focus({preventScroll:true});
 }
});
download.onclick=()=>{
 const d=['NeurSim · CVPR 2027',document.querySelector('[data-date]').textContent+' · Seattle, WA',$('#slotnote').textContent,''];
 entries.filter(row=>saved.has(row.id)).forEach(row=>{
  const session=row.querySelector('.save').dataset.name,item=row.querySelector('summary, .panel-question')||row.querySelector('.subject');
  d.push(row.querySelector('.hour').textContent+'   '+session,item.textContent.trim(),'')
 });
 const url=URL.createObjectURL(new Blob([d.join('\r\n')],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
 a.href=url;a.download='NeurSim-saved-sessions.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)
};
function reveal(id){
 const row=entries.find(e=>e.id===id);if(!row)return false;
 if(row.hidden)switchFilter(false);
 const details=row.querySelector('details');if(details)details.open=true;
 return true
}
qa('a[href^="#"]').forEach(a=>{
 a.addEventListener('click',()=>{
  if(a.hash==='#schedule')switchFilter(false);
  else if(reveal(a.hash.slice(1))&&location.hash===a.hash)document.getElementById(a.hash.slice(1)).scrollIntoView()
 })
});
window.addEventListener('hashchange',()=>reveal(location.hash.slice(1)));update();reveal(location.hash.slice(1));
})();
