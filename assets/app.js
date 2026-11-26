import {allocation,candidate,totals,money,modes} from './calc.mjs';
const $=s=>document.querySelector(s),KEY='nizhny-split-v1',names={e:'Эрик',z:'Захар'};
const fmt=v=>new Intl.NumberFormat('ru-RU',{minimumFractionDigits:v%100?2:0,maximumFractionDigits:2}).format(v/100)+' ₽';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isoDate=s=>/^2026-11-\d{2}$/.test(s)?new Date(s+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'}):s;
let original=[],state={version:1,edits:{},manual:[]},tab='expenses';
const rows=()=>[...original,...state.manual];
const edit=r=>state.edits[r.id]||{};
const isExcluded=r=>r.kind!=='transfer'&&(!candidate(r,edit(r))||allocation(r,edit(r)).status==='excluded');
const update=(id,data)=>{state.edits[id]={...state.edits[id],...data};save();};
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));$('#save-status').textContent='Сохранено в этом браузере. На другом устройстве загрузи файл расчёта.';}catch{$('#save-status').textContent='Браузер не сохранил изменения. Скачай расчёт, чтобы не потерять его.';}}
function validateState(x){
 if(!x||x.version!==1||!x.edits||typeof x.edits!=='object'||Array.isArray(x.edits)||!Array.isArray(x.manual)||x.manual.length>500)throw Error('Нужен файл расчёта, скачанный здесь.');
 const clean={version:1,edits:{},manual:[]},ids=new Set(original.map(r=>r.id));
 for(const r of x.manual){
  if(!r||typeof r.id!=='string'||!/^manual-[a-z0-9-]{8,80}$/i.test(r.id)||ids.has(r.id)||!['expense','transfer'].includes(r.kind)||!['e','z'].includes(r.owner)||typeof r.title!=='string'||r.title.length>160||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isSafeInteger(r.amount)||r.amount>=0||r.amount < -1000000000)throw Error('В файле есть некорректная операция. Исходный расчёт сохранён.');
  ids.add(r.id);clean.manual.push({id:r.id,kind:r.kind,owner:r.owner,title:r.title,date:r.date,time:'',amount:r.amount,source:'Добавлено вручную',reason:'Проверь сумму и назначение: операции нет в исходных документах'});
 }
 for(const [id,e]of Object.entries(x.edits)){
  if(!ids.has(id)||!e||typeof e!=='object')continue;
  const v={};if(modes.includes(e.mode))v.mode=e.mode;
  if(['e','z'].includes(e.payer))v.payer=e.payer;
  for(const k of ['fixed','we','wz'])if(typeof e[k]==='string'&&e[k].length<=30)v[k]=e[k];
  if(typeof e.note==='string')v.note=e.note.slice(0,600);
  if(typeof e.restore==='boolean')v.restore=e.restore;
  if(typeof e.enabled==='boolean')v.enabled=e.enabled;
  clean.edits[id]=v;
 }return clean;
}
function statusText(a){return a.status==='done'?`Эрик ${fmt(a.e)} · Захар ${fmt(a.z)}`:a.status==='invalid'?'Проверь ввод':a.status==='excluded'?'Не учитывается':'Не распределено';}
function sourceHTML(r,e){return `<div class="detail-body"><p class="source">${esc(r.source)} · ${esc(r.date)}${r.time?' '+esc(r.time):''}</p>${r.reason?`<p>${esc(r.reason)}</p>`:''}<p>В документе указана сумма операции. Состав покупки неизвестен.</p><label class="note">Заметка к покупке<input maxlength="600" data-id="${r.id}" data-field="note" value="${esc(e.note||'')}" placeholder="Например, твоя часть — 350 ₽"></label>${r.id.startsWith('manual-')?`<button class="exclude" data-action="delete" data-id="${r.id}">Удалить добавленную операцию</button>`:''}</div>`;}
function expenseHTML(r){
 const e=edit(r),a=allocation(r,e),mode=e.mode||'pending';
 const options=[['pending','Распределить…'],['half','Пополам'],['e','Всё на Эрика'],['z','Всё на Захара'],['weights','По долям'],['fixed','По сумме, ₽'],['exclude','Исключить']];
 return `<article class="row ${a.status==='invalid'?'invalid':''}" id="row-${r.id}"><div class="row-main"><div><h3 class="merchant">${esc(r.title)}</h3><p class="meta">${esc(r.time||'Время не указано')} · оплатил ${names[e.payer||r.owner]||'не указан'}${r.kind==='review'?'</p><p class="badge">Уточни назначение перевода':''}</p></div><div class="money">${fmt(-r.amount)}</div><div class="row-controls"><p class="status ${a.status==='done'?'':'pending'}" data-status="${r.id}">${a.status==='done'?'Распределено':'Нужно решить'}</p><select class="mode" aria-label="Как распределить ${esc(r.title)}, ${fmt(-r.amount)}" data-id="${r.id}" data-field="mode">${options.map(([v,t])=>`<option value="${v}" ${v===mode?'selected':''}>${t}</option>`).join('')}</select></div></div>
 ${mode==='weights'?`<div class="custom"><label>Доля Эрика<input data-id="${r.id}" data-field="we" inputmode="decimal" value="${esc(e.we??'1')}" aria-describedby="error-${r.id}"></label><label>Доля Захара<input data-id="${r.id}" data-field="wz" inputmode="decimal" value="${esc(e.wz??'1')}" aria-describedby="error-${r.id}"></label><p data-split="${r.id}">${statusText(a)}</p></div>`:''}
 ${mode==='fixed'?`<div class="custom"><label>На Эрика, ₽<input data-id="${r.id}" data-field="fixed" inputmode="decimal" value="${esc(e.fixed??'')}" placeholder="Сумма Эрика" aria-describedby="error-${r.id}"></label><p data-split="${r.id}">${statusText(a)}</p></div>`:''}
 <p class="error" id="error-${r.id}" role="alert">${esc(a.error||'')}</p><details><summary>Источник и заметка</summary>${sourceHTML(r,e)}</details></article>`;
}
function transferHTML(r){const e=edit(r),from=r.owner==='e'?(r.amount<0?'e':'z'):(r.amount<0?'z':'e'),to=from==='e'?'z':'e';return `<article class="row" id="row-${r.id}"><div class="row-main"><div><h3>${names[from]} → ${names[to]}</h3><p class="meta">${esc(r.time||'Вручную')} · ${esc(r.source)}</p></div><div class="money">${fmt(Math.abs(r.amount))}</div><label class="check"><input type="checkbox" data-field="enabled" data-id="${r.id}" ${e.enabled!==false?'checked':''}>Учесть</label></div>${r.reason?`<p class="meta">${esc(r.reason)}</p>`:''}<label class="note">Назначение / заметка<input data-field="note" data-id="${r.id}" maxlength="600" value="${esc(e.note||'')}" placeholder="Оставь только переводы по этой поездке"></label>${r.id.startsWith('manual-')?`<button class="exclude" data-action="delete" data-id="${r.id}">Удалить добавленный перевод</button>`:''}</article>`;}
function excludedHTML(r){const e=edit(r);return `<article class="row"><div class="row-main"><div><h3>${esc(r.title)}</h3><p class="meta">${esc(r.source)} · ${esc(r.time)}</p></div><div class="money">${r.amount>0?'+':'−'}${fmt(Math.abs(r.amount))}</div></div><p class="meta">${esc(e.mode==='exclude'?'Исключено из распределения вручную':r.reason||'Не расход поездки')}</p>${r.amount<0&&r.kind!=='transfer-mirror'?`<button class="exclude" data-id="${r.id}" data-action="restore">Вернуть в покупки</button>`:''}</article>`;}
function renderList(){
 const all=rows(),query=$('#search').value.trim().toLocaleLowerCase(),filter=$('#filter').value;
 let list=all.filter(r=>tab==='transfers'?r.kind==='transfer':tab==='excluded'?isExcluded(r):candidate(r,edit(r))&&edit(r).mode!=='exclude');
 if(query)list=list.filter(r=>(r.title+' '+r.source+' '+String(Math.abs(r.amount)/100).replace('.',',')+' '+String(Math.abs(r.amount)/100)).toLocaleLowerCase().includes(query));
 if(tab==='expenses'&&filter!=='all')list=list.filter(r=>{const a=allocation(r,edit(r));return filter==='pending'?a.status!=='done':filter==='done'?a.status==='done':(edit(r).payer||r.owner)===filter;});
 $('#filter').parentElement.hidden=tab!=='expenses';
 $('#list-hint').textContent=tab==='transfers'?'Это уже переданные деньги. Оставь включёнными только переводы, относящиеся к поездке.':tab==='excluded'?'Сохранил все исключения с причинами. Перевод 369 ₽ здесь показан как запись второй стороны.':'Состав чеков неизвестен. Каждую покупку нужно распределить вручную.';
 list.sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.id.localeCompare(b.id));
 let html='';let date='';
 if(tab==='transfers'){const n=totals(all,state.edits).transferNet;html+=`<p class="transfer-result">${n>=0?'Эрик уже получил от Захара':'Захар уже получил от Эрика'} на <strong>${fmt(Math.abs(n))}</strong> больше, чем отправил обратно.</p>`;}
 for(const r of list){if(r.date!==date){if(date)html+='</section>';date=r.date;html+=`<section class="day"><h3 class="day-title">${esc(isoDate(date))}</h3>`;}html+=tab==='expenses'?expenseHTML(r):tab==='transfers'?transferHTML(r):excludedHTML(r);}
 if(date)html+='</section>';
 if(!list.length)html+=`<div class="empty"><h3>${query?'Ничего не найдено':tab==='expenses'&&filter==='pending'?'Всё распределено':'Здесь пока нет операций'}</h3><p>${query?'Попробуй другое название или сумму.':'Смени фильтр, чтобы увидеть остальные операции.'}</p><button data-action="clear-filter">Показать все</button></div>`;
 $('#ledger').innerHTML=html;
 $('#expense-count').textContent=all.filter(r=>candidate(r,edit(r))&&edit(r).mode!=='exclude').length;
 $('#excluded-count').textContent=all.filter(isExcluded).length;
 $('#tabs [data-tab="transfers"] span').textContent=all.filter(r=>r.kind==='transfer').length;
}
function renderSummary(){
 const t=totals(rows(),state.edits),unresolved=t.pending+t.invalid;
 const direction=t.balance>0?'Захар переводит Эрику':t.balance<0?'Эрик переводит Захару':'Вы в расчёте';
 let body;
 if(!t.done&&!t.complete)body=`<p class="result-title">Сначала распределим покупки</p><p class="result-note">Осталось решить: ${unresolved}. Пока неизвестно, кто кому должен.</p>`;
 else body=`<p class="result-title">${t.complete?direction:'Предварительный расчёт'}</p>${t.complete?'':`<p class="result-note">${direction}</p>`}<p class="result-amount">${fmt(Math.abs(t.balance))}</p><p class="result-note">${t.complete?'Все решения приняты. Учтены выбранные переводы между вами.':`Только по ${t.done} распределённым покупкам и выбранным переводам. Это ещё не итог: осталось ${unresolved}.`}</p>`;
 const percent=t.candidates?Math.round(t.done/t.candidates*100):100;
 body+=`<div class="progress-track" role="progressbar" aria-label="Распределены покупки" aria-valuemin="0" aria-valuemax="${t.candidates||1}" aria-valuenow="${t.done}"><span style="transform:scaleX(${percent/100})"></span></div><p class="progress-text">Распределено ${t.done} из ${t.candidates}${t.invalid?` · ошибок: ${t.invalid}`:''}</p>`;
 $('#result').innerHTML=body;
 $('#breakdown').innerHTML=`<dl class="breakdown"><div><dt>Покупки на рассмотрении</dt><dd>${fmt(t.total)}</dd></div><div><dt>В расчёте · оплатил Эрик</dt><dd>${fmt(t.paidE)}</dd></div><div><dt>В расчёте · оплатил Захар</dt><dd>${fmt(t.paidZ)}</dd></div><div><dt>Доля Эрика</dt><dd>${fmt(t.shareE)}</dd></div><div><dt>Доля Захара</dt><dd>${fmt(t.shareZ)}</dd></div><div class="subtotal"><dt>${t.transferNet>=0?'Уже получено Эриком':'Уже получено Захаром'}</dt><dd>${fmt(Math.abs(t.transferNet))}</dd></div></dl>`;
 $('#next').hidden=t.complete;
}
function render(){renderList();renderSummary();}
function setTab(value){tab=value;$('#tabs').querySelectorAll('button').forEach(b=>{if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});renderList();}
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function noteStatus(id){const r=rows().find(r=>r.id===id),a=allocation(r,edit(r));const row=document.getElementById('row-'+id);if(!row)return;row.classList.toggle('invalid',a.status==='invalid');const error=row.querySelector('.error');if(error)error.textContent=a.error||'';const split=row.querySelector('[data-split]');if(split)split.textContent=statusText(a);const status=row.querySelector('[data-status]');if(status){status.textContent=a.status==='done'?'Распределено':'Нужно решить';status.classList.toggle('pending',a.status!=='done');}row.querySelectorAll('.custom input').forEach(i=>i.setAttribute('aria-invalid',String(a.status==='invalid')));}
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)setTab(b.dataset.tab);});
$('#search').addEventListener('input',renderList);$('#filter').addEventListener('change',renderList);
$('#ledger').addEventListener('change',e=>{const el=e.target,{id,field}=el.dataset;if(!id||!field)return;
 const next={[field]:field==='enabled'?el.checked:el.value};
 if(field==='mode'&&el.value==='weights'){next.we=edit({id}).we??'1';next.wz=edit({id}).wz??'1';}
 update(id,next);if(field==='mode'){render();const selector=$(`#row-${id} .mode`);if(selector)selector.focus({preventScroll:true});}else{noteStatus(id);renderSummary();}
});
$('#ledger').addEventListener('input',e=>{const {id,field}=e.target.dataset;if(!id||!field||field==='mode'||field==='enabled')return;update(id,{[field]:e.target.value});if(field!=='note'){noteStatus(id);renderSummary();}});
$('#ledger').addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const {id,action}=b.dataset;
 if(action==='restore'){update(id,{restore:true,mode:'pending'});setTab('expenses');renderSummary();}
 if(action==='clear-filter'){$('#search').value='';$('#filter').value='all';renderList();}
 if(action==='delete'){state.manual=state.manual.filter(r=>r.id!==id);delete state.edits[id];save();render();}
});
$('#next').addEventListener('click',()=>{const r=rows().filter(r=>candidate(r,edit(r))).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)).find(r=>['pending','invalid'].includes(allocation(r,edit(r)).status));if(!r)return;$('#search').value='';$('#filter').value='pending';setTab('expenses');const el=$('#row-'+r.id);el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});el.classList.add('flash');el.querySelector('select').focus({preventScroll:true});});
$('#add-toggle').addEventListener('click',()=>{const form=$('#add-panel');form.hidden=!form.hidden;$('#add-toggle').setAttribute('aria-expanded',String(!form.hidden));if(!form.hidden)form.querySelector('select').focus();});
$('#add-panel').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target),amount=money(f.get('amount'));if(amount===null||amount<=0){$('#add-error').textContent='Введи сумму больше нуля, максимум 2 знака после запятой.';return;}const title=String(f.get('title')).trim();if(!title){$('#add-error').textContent='Добавь название операции.';return;}const r={id:'manual-'+crypto.randomUUID(),owner:f.get('payer'),date:f.get('date'),time:'',title,amount:-amount,kind:f.get('kind'),source:'Добавлено вручную',reason:'Проверь сумму и назначение: операции нет в исходных документах'};state.manual.push(r);save();$('#add-error').textContent='';e.target.reset();e.target.hidden=true;$('#add-toggle').setAttribute('aria-expanded','false');$('#search').value='';$('#filter').value='all';setTab(r.kind==='transfer'?'transfers':'expenses');renderSummary();document.getElementById('row-'+r.id)?.scrollIntoView({block:'center'});});
$('#export').addEventListener('click',()=>{download('Нижний-расчёт.json',JSON.stringify({...state,exportedAt:new Date().toISOString()},null,2),'application/json');$('#save-status').textContent='Файл скачан. На другом устройстве открой его через «Загрузить расчёт».';});
$('#import').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>2000000)throw Error('Файл слишком большой. Нужен файл расчёта до 2 МБ.');const imported=validateState(JSON.parse(await f.text()));state=imported;save();render();$('#save-status').textContent='Расчёт загружен. Он заменил предыдущие изменения в этом браузере.';}catch(err){$('#save-status').textContent=err instanceof SyntaxError?'Не удалось прочитать JSON. Выбери файл, скачанный кнопкой «Скачать расчёт».':err.message;}e.target.value='';});
$('.upload').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#import').click();}});
$('#csv').addEventListener('click',()=>{
 const csvCell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const safeText=s=>/^[=+\-@]/.test(s)?"'"+s:s;
 const records=[['Дата','Время','Операция','Источник','Владелец / отправитель','Сумма операции, ₽','Статус','Доля Эрика, ₽','Доля Захара, ₽','Причина / заметка']];
 for(const r of rows()){const e=edit(r),a=candidate(r,e)?allocation(r,e):null;records.push([r.date,r.time,safeText(r.title),r.source,names[r.owner]||'Не указан',(r.amount/100).toFixed(2).replace('.',','),r.kind==='transfer'?(e.enabled===false?'Перевод выключен':'Перевод учтён'):a?statusText(a):'Исключено',a?.status==='done'?(a.e/100).toFixed(2).replace('.',','):'',a?.status==='done'?(a.z/100).toFixed(2).replace('.',','):'',safeText([r.reason,e.note].filter(Boolean).join(' · '))]);}
 download('Нижний-операции.csv','\ufeff'+records.map(r=>r.map(csvCell).join(';')).join('\r\n'),'text/csv;charset=utf-8');
});
$('#reset').addEventListener('click',()=>$('#reset-confirm').hidden=false);$('#reset-no').addEventListener('click',()=>$('#reset-confirm').hidden=true);$('#reset-yes').addEventListener('click',()=>{state={version:1,edits:{},manual:[]};save();$('#reset-confirm').hidden=true;$('#search').value='';$('#filter').value='all';setTab('expenses');renderSummary();});
try{const res=await fetch('data.json?v=20261127-late-payments');if(!res.ok)throw Error('Не удалось загрузить операции. Обнови страницу.');original=(await res.json()).rows;
 try{const old=localStorage.getItem(KEY);if(old)state=validateState(JSON.parse(old));}catch{$('#save-status').textContent='Сохранённый расчёт не удалось прочитать. Открыты исходные операции.';}
 $('#settlement-details').open=!matchMedia('(max-width:760px)').matches;matchMedia('(max-width:760px)').addEventListener('change',e=>{$('#settlement-details').open=!e.matches;});$('#app').hidden=false;render();
}catch(err){$('#load-error').hidden=false;$('#load-error').textContent=err.message;}
