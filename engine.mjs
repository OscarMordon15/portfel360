export const N=v=>{if(v===null||v===undefined||String(v).trim()==='')return null;if(typeof v==='number')return Number.isFinite(v)?v:null;let s=String(v).trim().replace(/[\s\u00a0]/g,'').replace(/%$/,'');if(s.includes(',')&&!s.includes('.'))s=s.replace(',','.');else if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');const n=Number(s);return Number.isFinite(n)?n:null};
const z=v=>N(v)??0;
const str=v=>String(v??'').trim();
const norm=v=>str(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const head=(rows,keys)=>rows.findIndex(r=>keys.every(k=>r.some(c=>norm(c)===k)));
const table=(rows,i)=>{if(i<0)return [];const h=rows[i].map(norm);return rows.slice(i+1).map(r=>Object.fromEntries(h.map((k,j)=>[k,r[j]??''])))};
const pick=(r,...k)=>{for(const x of k)if(str(r[x])!=='')return r[x];return ''};
export function parseCSV(text){
 text=text.replace(/^\uFEFF/,'');const first=text.split(/\r?\n/)[0],sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':first.includes('\t')?'\t':',';
 let rows=[],r=[],cell='',quote=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++}else quote=!quote}else if(c===sep&&!quote){r.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!quote){if(c==='\r'&&text[i+1]==='\n')i++;r.push(cell);if(r.some(x=>x!==''))rows.push(r);r=[];cell=''}else cell+=c}
 r.push(cell);if(r.some(x=>x!==''))rows.push(r);if(quote)throw Error('Niekompletny cudzysłów w pliku CSV.');return rows;
}
export function dateString(v){
 if(typeof v==='number'&&v>20000&&v<100000)return new Date(Date.UTC(1899,11,30)+v*864e5).toISOString();
 if(v instanceof Date)return v.toISOString();return str(v);
}
export async function unzip(buf){
 const bytes=buf instanceof Uint8Array?buf:new Uint8Array(buf);const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let e=bytes.length-22;while(e>=Math.max(0,bytes.length-65557)&&dv.getUint32(e,true)!==0x06054b50)e--;if(e<0||dv.getUint32(e,true)!==0x06054b50)throw Error('Nieprawidłowy plik ZIP/XLSX.');
 const count=dv.getUint16(e+10,true);let offset=dv.getUint32(e+16,true);const files=new Map();let total=0;
 if(count>2000)throw Error('Archiwum zawiera zbyt wiele plików.');
 for(let j=0;j<count;j++){
  if(dv.getUint32(offset,true)!==0x02014b50)throw Error('Nieprawidłowy katalog ZIP.');
  const flag=dv.getUint16(offset+8,true),method=dv.getUint16(offset+10,true),size=dv.getUint32(offset+20,true),uncompressed=dv.getUint32(offset+24,true),nl=dv.getUint16(offset+28,true),extra=dv.getUint16(offset+30,true),comment=dv.getUint16(offset+32,true),local=dv.getUint32(offset+42,true);
  const name=new TextDecoder().decode(bytes.subarray(offset+46,offset+46+nl));offset+=46+nl+extra+comment;
  if(name.endsWith('/'))continue;if(flag&1)throw Error('Archiwum szyfrowane nie jest obsługiwane.');total+=uncompressed;if(total>100*1024*1024)throw Error('Rozpakowany raport przekracza limit 100 MB.');
  const start=local+30+dv.getUint16(local+26,true)+dv.getUint16(local+28,true),data=bytes.subarray(start,start+size);
  if(method===0)files.set(name,data);else if(method===8){const ds=new DecompressionStream('deflate-raw');const out=await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer();files.set(name,new Uint8Array(out))}else throw Error('Nieobsługiwany sposób kompresji ZIP.');
 }
 return files;
}
const all=(d,n)=>Array.from(d.getElementsByTagNameNS('*',n));
const xml=(files,p)=>{const b=files.get(p);if(!b)throw Error('Brak części arkusza: '+p);const d=new DOMParser().parseFromString(new TextDecoder().decode(b),'application/xml');if(d.querySelector('parsererror'))throw Error('Uszkodzony XML w raporcie.');return d};
const colIndex=a=>{let n=0;for(const c of a.replace(/\d/g,''))n=n*26+c.charCodeAt(0)-64;return n-1};
export async function xlsxSheets(buf){
 const files=await unzip(buf);const wb=xml(files,'xl/workbook.xml'),rels=xml(files,'xl/_rels/workbook.xml.rels');
 const rel=new Map(all(rels,'Relationship').map(x=>[x.getAttribute('Id'),x.getAttribute('Target')]));
 const shared=files.has('xl/sharedStrings.xml')?all(xml(files,'xl/sharedStrings.xml'),'si').map(x=>all(x,'t').map(t=>t.textContent).join('')):[];
 const sheets={};for(const sh of all(wb,'sheet')){
  const target=rel.get(sh.getAttribute('r:id'));if(!target)continue;const path=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');
  const d=xml(files,path),rows=[];for(const row of all(d,'row')){
   const cells=[];for(const c of all(row,'c')){const i=colIndex(c.getAttribute('r'));if(i<0||i>150)continue;const type=c.getAttribute('t'),v=all(c,'v')[0]?.textContent??'';cells[i]=type==='s'?shared[Number(v)]??'':type==='inlineStr'?all(c,'t').map(x=>x.textContent).join(''):type==='str'?v:v===''?'':N(v)??v}
   rows.push(cells.map(x=>x??''));
  }sheets[sh.getAttribute('name')]=rows;
 }return sheets;
}
export function tradeReport(rows,filename,broker='Trade Republic'){
 const h=head(rows,['type','amount','currency']);if(h<0)return null;const t=table(rows,h);let tx=[],skipped=0;
 for(const r of t){
  const type=str(pick(r,'type')).toUpperCase(),amount=N(pick(r,'amount')),currency=str(pick(r,'currency')).toUpperCase();
  if(!type||amount===null||!currency){skipped++;continue}
  const name=str(pick(r,'name','instrument','symbol'))||type,symbol=str(pick(r,'symbol','isin')),date=dateString(pick(r,'datetime','date','time'));
  tx.push({type,amount,currency,fee:z(r.fee),tax:z(r.tax),qty:N(pick(r,'shares','volume','quantity')),price:N(r.price),symbol,name,category:str(pick(r,'assetclass','category')),date,id:str(r.transactionid)||[type,date,amount,symbol].join('|')});
 }
 if(!tx.length)throw Error('Nie znaleziono transakcji w raporcie.');
 return {kind:'tr',broker,account:'TR',name:filename,tx,skipped,asof:tx.map(t=>t.date).sort().at(-1)};
}
export function xtbReport(sheets,filename,defaultCurrency='PLN'){
 const sn=Object.keys(sheets),find=(re)=>sn.find(s=>re.test(norm(s)));
 const cl=find(/closedpositions|zamknietepozycje/),ca=find(/cashoperations|operacjegotowkowe/),op=find(/openpositions|otwartepozycje/);
 if(!cl&&!ca&&!op){const k=sn[0];return tradeReport(sheets[k],filename,'XTB')}
 const a=cl?sheets[cl]:ca?sheets[ca]:sheets[op],m=filename.match(/(?:^|\/)(PLN|EUR|USD|GBP|CHF|IKE)_([0-9]+)/i);
 const account=m?.[2]||str(a.find(r=>norm(r[0])==='accountnumber')?.[1])||filename;
 const openRows=op?sheets[op]:[], currency=str(openRows.find(r=>norm(r[1])==='openpositionvalue'&&r[3])?.[3]).toUpperCase()||(m?.[1].toUpperCase()==='IKE'?'PLN':m?.[1].toUpperCase())||defaultCurrency;
 const accountLabel=(m?.[1]==='IKE'?'IKE':currency)+' • '+account.slice(-4);
 const closed=[],cash=[],positions=[],warnings=[];
 const closeRows=cl?table(sheets[cl],head(sheets[cl],['ticker','profitloss','volume'])):[];
 for(const r of closeRows){
  if(!str(r.ticker)||N(r.profitloss)===null)continue;
  closed.push({name:str(r.instrument)||str(r.ticker),symbol:str(r.ticker),category:str(r.category),qty:z(r.volume),cost:N(r.purchasevalue),proceeds:N(r.salevalue),pnl:z(r.profitloss),fee:Math.abs(z(r.commission)),date:dateString(r.closetimeutc),openDate:dateString(r.opentimeutc),id:[r.positionid,r.closetimeutc,r.volume,r.profitloss].join('|')});
 }
 const cashRows=ca?table(sheets[ca],head(sheets[ca],['type','amount','ticker'])):[];
 for(const r of cashRows){
  const amount=N(r.amount),type=str(r.type);if(amount===null||!type||norm(type)==='total')continue;
  cash.push({type,amount,name:str(r.instrument)||type,symbol:str(r.ticker),category:str(r.category),date:dateString(r.time),id:str(r.id)||[r.time,type,amount].join('|')});
 }
 const h=head(openRows,['instrumentposition','ticker','value','netprofit']);
 const detail=table(openRows,h);
 // XTB has aggregate instrument rows followed by the underlying individual lots.
 // Use only aggregate rows with Category; using both would double all balances.
 for(const r of detail){
  const category=str(r.category),name=str(r.instrumentposition),symbol=str(r.ticker),value=N(r.value),pnl=N(r.netprofit),qty=N(r.volume);
  if(!category||!symbol||value===null||qty===null)continue;
  positions.push({name:name||symbol,symbol,category,qty,value,pnl,cost:category.toUpperCase()==='CFD'?null:pnl===null?null:value-pnl,fee:Math.abs(z(r.opencommission)),id:[str(r.product),symbol,category].join('|'),product:str(r.product),source:'XTB: wartość z raportu'});
 }
 const summaryValue=sum(openRows.filter(r=>norm(r[1])==='openpositionvalue'),r=>z(r[2])),summaryPnL=sum(openRows.filter(r=>norm(r[1])==='openpositionprofit'),r=>z(r[2]));
 if(op&&Math.abs(sum(positions,p=>p.value)-summaryValue)>.1)warnings.push('Suma otwartych pozycji różni się od podsumowania XTB. Sprawdź format raportu.');
 if(op&&Math.abs(sum(positions,p=>p.pnl??0)-summaryPnL)>.1)warnings.push('Wynik otwartych pozycji nie zgadza się z podsumowaniem XTB.');
 if(!op||h<0)warnings.push('Brak tabeli otwartych pozycji — dołącz pełny eksport lub uzupełnij ręcznie.');
 if(!cl)warnings.push('Brak arkusza zamkniętych pozycji.');
 if(!ca)warnings.push('Brak arkusza operacji gotówkowych.');
 if(positions.some(p=>p.category.toUpperCase()==='CFD'))warnings.push('Otwarte CFD wymagają ręcznego ustalenia wartości rachunku; nie dodajemy wartości nominalnej do aktywów.');
 const asof=dateString(openRows.find(r=>norm(r[0])==='dataasofreportgenerated')?.[1]||a.find(r=>norm(r[0])==='datetoutc')?.[1]);
 return {kind:'xtb',broker:'XTB',account,accountLabel,currency,name:filename,positions,closed,cash,asof,hasOpen:!!op&&h>=0,hasCash:!!ca,hasClosed:!!cl,warnings,summaryValue,summaryPnL};
}
export async function importBuffer(filename,buffer,broker,defaultCurrency='PLN'){
 if(filename.toLowerCase().endsWith('.zip')){
  const files=await unzip(buffer);let out=[];for(const [path,data] of files){if(/\.(xlsx|csv|tsv)$/i.test(path))out.push(...await importBuffer(path,data,broker,defaultCurrency))}if(!out.length)throw Error('ZIP nie zawiera raportu Excel ani CSV.');return out;
 }
 const sheets=filename.toLowerCase().endsWith('.xlsx')?await xlsxSheets(buffer):{'CSV':parseCSV(new TextDecoder('utf-8').decode(buffer))};
 const report=broker==='XTB'?xtbReport(sheets,filename,defaultCurrency):tradeReport(Object.values(sheets)[0],filename);
 if(!report)throw Error('Nie rozpoznano kolumn raportu „'+filename.split('/').pop()+'”. Wybierz eksport transakcji Trade Republic lub pełny raport XTB.');
 return [report];
}
export function mergeReports(old,newReports){
 const all=[...old];for(const d of newReports){const i=all.findIndex(x=>x.broker===d.broker&&x.account===d.account);
  if(i<0)all.push(d);else if(d.kind==='tr'&&all[i].kind==='tr'){
   const tx=new Map([...all[i].tx,...d.tx].map(t=>[t.id,t]));all[i]={...d,tx:[...tx.values()],asof:[all[i].asof,d.asof].sort().at(-1)};
  }else if(!all[i].asof||!d.asof||d.asof>=all[i].asof)all[i]=d;
 }return all;
}
const classify=t=>{const s=norm(t);if(s.includes('dividend')||s.includes('dywidend'))return 'Dywidenda';if(s.includes('interest')||s.includes('odsetk'))return 'Odsetki';if(s.includes('stockperk')||s.includes('bonus'))return 'Bonus';if(s.includes('stampduty')||s.includes('secfee')||s.includes('withholding')||s.includes('commission')||s.includes('fee')||s.includes('prowizj'))return 'Opłata';if(s.includes('deposit')||s.includes('inbound')||s.includes('wplata'))return 'Wpłata';if(s.includes('withdrawal')||s.includes('outbound')||s.includes('wyplata'))return 'Wypłata';if(s.includes('transfer'))return 'Transfer wewnętrzny';if(s.includes('purchase')||s==='buy')return 'Zakup';if(s.includes('sale')||s==='sell')return 'Sprzedaż';if(s.includes('cardtransaction'))return 'Płatność kartą';return 'Inne'};
const trMap={'PLPZU0000011':'PZU.PL','PLPKO0000016':'PKO.PL','PLPKN0000018':'PKN.PL','PLALIOR00045':'ALR.PL','PLXTRDM00011':'XTB.PL','PLBGZ0000010':'BNP.PL','PLATAL000046':'1AT.PL','US5949181045':'MSFT.US','US03703U1079':'ANT.US','IE00B3WJKG14':'QDVE.DE'};
// Price overrides are keyed by broker-account and instrument; only public verified identifier links are used.
export const economicKey=s=>trMap[s]||s;
export function analyze(reports,manual,prices,rates,settings,filter='all'){
 const active=reports.filter(r=>filter==='all'||r.broker===filter);const warnings=[],positions=[],closed=[],income=[],flows=[],accounts=[];
 const conv=(v,c)=>{if(v===null||v===undefined)return null;const rate=c==='PLN'?1:N(rates[c]);return rate!==null&&rate>0?v*rate:null};
 let fees=0,extraCosts=0,knownResult=true,unknownFees=false;
 for(const d of active){
  if(d.kind==='tr'){
   const groups=new Map(),cm=new Map();let cf=0,missingFX=false;
   for(const t of [...d.tx].sort((a,b)=>a.date.localeCompare(b.date))){
    const gross=conv(t.amount,t.currency),fee=conv(t.fee,t.currency),tax=conv(t.tax,t.currency),net=gross===null?null:gross+fee+tax;
    if(net===null){missingFX=true;knownResult=false;warnings.push('Brak kursu '+t.currency+' dla transakcji '+d.broker);continue}
    cf+=net;fees+=Math.abs(fee);flows.push({broker:d.broker,account:'Trade Republic',name:t.symbol?t.name:classify(t.type),type:classify(t.type),amount:net,date:t.date});
    const k=t.symbol||t.name;const g=groups.get(k)||{name:t.name,symbol:t.symbol||k,category:t.category||'STOCK',lots:[],last:null,lastDate:'',div:0};groups.set(k,g);
    if(t.type==='BUY'&&t.qty>0){g.lots.push({qty:t.qty,cost:-net});g.last=conv(t.price??(-t.amount/t.qty),t.currency);g.lastDate=t.date}
    else if(t.type==='SELL'&&Math.abs(t.qty)>0){
     let rem=Math.abs(t.qty),cost=0;while(rem>1e-8&&g.lots.length){const l=g.lots[0],n=Math.min(rem,l.qty),c=l.cost*n/l.qty;cost+=c;l.qty-=n;l.cost-=c;rem-=n;if(l.qty<1e-8)g.lots.shift()}
     if(rem>1e-7){warnings.push('Brak części kosztu nabycia dla zamkniętej pozycji '+g.name+' — potrzebna pełna historia.');knownResult=false}
     closed.push({broker:d.broker,account:'Trade Republic',name:g.name,symbol:g.symbol,category:g.category,qty:Math.abs(t.qty),cost:rem>1e-7?null:cost,proceeds:net,pnl:rem>1e-7?null:net-cost,date:t.date});g.last=conv(t.price??(t.amount/Math.abs(t.qty)),t.currency);g.lastDate=t.date
    }else if(['Dywidenda','Odsetki','Bonus'].includes(classify(t.type)))income.push({broker:d.broker,account:'Trade Republic',name:t.symbol?t.name:classify(t.type),symbol:t.symbol,type:classify(t.type),gross,tax,net,date:t.date});
    else if(classify(t.type)==='Opłata')extraCosts+=net;
   }
   for(const g of groups.values()){
    const qty=sum(g.lots,l=>l.qty);if(qty<1e-8)continue;const cost=sum(g.lots,l=>l.cost),id=d.broker+'|'+g.symbol,p=prices[id];
    positions.push({id,broker:d.broker,account:'Trade Republic',name:g.name,symbol:g.symbol,category:g.category,qty,cost,price:p?.value??null,source:p?.source||'Brak ceny',value:p?qty*p.value:null,pnl:p?qty*p.value-cost:null,lastPrice:g.last,lastDate:g.lastDate});
   }
   const override=N(settings.trCash),start=N(settings.trStart)??0;accounts.push({broker:d.broker,account:'Trade Republic',currency:'PLN',cash:override??(missingFX?null:cf+start),source:override!==null?'Saldo wpisane':'Suma historii + saldo początkowe'});
   if(override===null)warnings.push('Gotówka Trade Republic pochodzi z historii (saldo początkowe '+start.toFixed(2)+' PLN).');
  }else{
   const c=d.currency;
   if(!d.hasClosed||!d.hasOpen)knownResult=false;
   warnings.push(...d.warnings.map(x=>d.accountLabel+': '+x));
   for(const p of d.positions){
    const id=d.broker+'|'+d.account+'|'+p.id,override=prices[id],value=p.category.toUpperCase()==='CFD'?null:conv(p.value,c),cost=conv(p.cost,c),pnl=conv(p.pnl,c);
    const actual=override&&p.qty?override.value*p.qty:value;
    positions.push({...p,id,broker:d.broker,account:d.accountLabel,currency:c,cost,price:override?.value??(value!==null&&p.qty?value/p.qty:null),value:actual,pnl:override&&cost!==null?actual-cost:pnl,source:override?.source||'Raport XTB '+dateString(d.asof).slice(0,10),lastPrice:value!==null&&p.qty?value/p.qty:null,lastDate:d.asof});
    const convertedFee=conv(p.fee,c);if(convertedFee===null)unknownFees=true;else fees+=convertedFee;
   }
   for(const p of d.closed){const fee=conv(p.fee,c);if(fee===null)unknownFees=true;else fees+=fee;closed.push({...p,broker:d.broker,account:d.accountLabel,cost:conv(p.cost,c),proceeds:conv(p.proceeds,c),pnl:conv(p.pnl,c)})}
   for(const t of d.cash){
    const net=conv(t.amount,c),type=classify(t.type);flows.push({...t,type,amount:net,broker:d.broker,account:d.accountLabel,currency:c});
    if(['Dywidenda','Odsetki','Bonus'].includes(type))income.push({broker:d.broker,account:d.accountLabel,name:t.name,symbol:t.symbol,type,net,gross:null,tax:null,date:t.date});
    // Closed-position Profit/Loss already includes commission and swaps. The stand-alone stock exchange duties here are additional.
    else if(/stampduty|secfee/.test(norm(t.type))){if(net!==null){extraCosts+=net;fees+=Math.abs(net)}else unknownFees=true}
   }
   const start=N(settings.starts?.[d.account])??0,rec=d.hasCash?conv(sum(d.cash,t=>t.amount)+start,c):null;
   accounts.push({broker:d.broker,account:d.accountLabel,currency:c,cash:rec,source:'Historia + saldo początkowe ('+start+' '+c+')',id:d.account,localCash:d.hasCash?sum(d.cash,t=>t.amount)+start:null});
  }
 }
 for(const p of manual.filter(p=>filter==='all'||filter==='XTB')){
  const id=p.id,price=prices[id]?.value??p.price??null;positions.push({...p,broker:'XTB',account:'Dopisane ręcznie',category:p.category||'Akcje/ETF',price,cost:p.cost,value:price===null?null:p.qty*price,pnl:price===null?null:p.qty*price-p.cost,source:price===null?'Brak ceny':prices[id]?.source||'Wpis ręczny',lastPrice:p.price??null});
 }
 const xtbAccounts=accounts.filter(a=>a.broker==='XTB');const xtbOverride=N(settings.xtbCash);
 const cashValues=accounts.filter(a=>a.broker!=='XTB').map(a=>a.cash);
 if(xtbAccounts.length||manual.length&&(filter==='all'||filter==='XTB')){if(xtbOverride!==null)cashValues.push(xtbOverride);else {cashValues.push(...xtbAccounts.map(a=>a.cash));if(!xtbAccounts.length)cashValues.push(null);warnings.push('Gotówka XTB jest rekonstruowana z zakresu raportu, przy saldzie początkowym 0 na rachunek (lub wpisanym w Przepływach). Zweryfikuj saldo w aplikacji.');}}
 const has=active.length>0||manual.length&&(filter==='all'||filter==='XTB');
 const cashMissing=cashValues.some(v=>v===null),cash=cashMissing?null:sum(cashValues,x=>x);
 const missing=positions.filter(p=>p.value===null),valueKnown=sum(positions,p=>p.value??0);
 const assetComplete=!missing.length&&active.every(d=>d.kind!=='xtb'||d.hasOpen&&!d.warnings.some(w=>w.includes('Suma otwartych')));
 const assetValue=assetComplete?valueKnown:null;
 const unrl=positions.some(p=>p.pnl===null)?null:sum(positions,p=>p.pnl);
 const real=closed.some(p=>p.pnl===null)||active.some(d=>d.kind==='xtb'&&!d.hasClosed)?null:sum(closed,p=>p.pnl);
 const inc=type=>income.some(p=>p.type===type&&p.net===null)?null:sum(income.filter(p=>p.type===type),p=>p.net??0);
 const dividend=inc('Dywidenda'),interest=inc('Odsetki'),bonus=inc('Bonus');
 const invested=knownResult&&assetComplete&&[unrl,real,dividend,bonus].every(x=>x!==null)?unrl+real+dividend+bonus+extraCosts:null;
 const combined=invested!==null&&interest!==null?invested+interest:null;
 if(missing.length)warnings.push('Brakuje wyceny '+missing.length+' pozycji. Uzupełnij ceny w sekcji Wycena. Suma znanych aktywów: '+valueKnown.toFixed(2)+' PLN.');
 if(active.some(d=>d.kind==='xtb'&&d.currency!=='PLN'))warnings.push('Rachunki walutowe przeliczone według podanych kursów PLN; wynik nie uwzględnia historycznych kursów wpłat ani zmian walut.');
 if(extraCosts)warnings.push('Dodatkowe opłaty giełdowe ujęte w wyniku inwestycji: '+extraCosts.toFixed(2)+' PLN.');
 return {has,positions,closed,income,flows,accounts,warnings:[...new Set(warnings)],assetValue,valueKnown,cash,value:assetValue!==null&&cash!==null?assetValue+cash:null,real,unrl,dividend,interest,bonus,fees:unknownFees?null:fees,extraCosts,invested,combined,missing:missing.length};
}
