export const modes=['pending','half','e','z','weights','fixed','exclude'];
export function money(value){
 const s=String(value??'').trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
 if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null;
 const [whole,frac='']=s.split('.');const v=Number(whole)*100+Number(frac.padEnd(2,'0'));
 return Number.isSafeInteger(v)&&v<=1000000000?v:null;
}
export function weight(value){const s=String(value??'').trim().replace(',','.');if(!/^\d+(?:\.\d{1,4})?$/.test(s))return null;const v=Number(s);return Number.isFinite(v)&&v<=1000000?v:null;}
export function allocation(row,edit={}){
 const mode=edit.mode??'pending',total=-row.amount;
 if(mode==='exclude')return {status:'excluded'};
 if(!['e','z'].includes(edit.payer||row.owner))return {status:'invalid',error:'Укажи, кто оплатил покупку.'};
 if(mode==='pending')return {status:'pending'};
 let e;
 if(mode==='half')e=Math.round(total/2);
 else if(mode==='e')e=total;
 else if(mode==='z')e=0;
 else if(mode==='fixed'){
  e=money(edit.fixed);if(e===null||e>total)return {status:'invalid',error:'Введи сумму Эрика от 0 до суммы покупки, максимум 2 знака после запятой.'};
 }else if(mode==='weights'){
  const x=weight(edit.we),y=weight(edit.wz);
  if(x===null||y===null||x+y<=0)return {status:'invalid',error:'Укажи неотрицательные доли. Хотя бы одна должна быть больше нуля.'};
  e=Math.round(total*x/(x+y));
 }else return {status:'invalid',error:'Выбери способ распределения.'};
 return {status:'done',e,z:total-e,total,payer:edit.payer||row.owner};
}
export function candidate(row,edit={}){return row.kind==='expense'||row.kind==='review'||(row.kind==='excluded'&&row.amount<0&&edit.restore===true);}
export function totals(rows,edits={}){
 const result={paidE:0,paidZ:0,shareE:0,shareZ:0,pending:0,invalid:0,done:0,excluded:0,candidates:0,total:0,transferNet:0,transfers:0};
 for(const row of rows){const edit=edits[row.id]||{};
  if(row.kind==='transfer'){
   if(edit.enabled!==false){result.transferNet+=row.owner==='e'?row.amount:-row.amount;result.transfers++;}continue;
  }
  if(!candidate(row,edit))continue;
  const a=allocation(row,edit);if(a.status==='excluded'){result.excluded++;continue;}
  result.candidates++;result.total-=row.amount;
  if(a.status==='pending'){result.pending++;continue;}
  if(a.status==='invalid'){result.invalid++;continue;}
  result.done++;result.shareE+=a.e;result.shareZ+=a.z;
  if(a.payer==='e')result.paidE+=a.total;else result.paidZ+=a.total;
 }
 result.balance=result.paidE-result.shareE-result.transferNet;
 result.complete=result.pending===0&&result.invalid===0;
 return result;
}
