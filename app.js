import {N,importBuffer,mergeReports,analyze,economicKey,tradeReport,xtbReport} from './engine.mjs';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v===null||v===undefined||!Number.isFinite(v)?'—':new Intl.NumberFormat('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v)+' zł';
const units=v=>v===null||v===undefined?'—':new Intl.NumberFormat('pl-PL',{maximumFractionDigits:6}).format(v);
const signed=v=>v>0?'+'+fmt(v):fmt(v);
const pclass=v=>v>0?'positive':v<0?'negative':'';
const cashText=v=>v===null?'—':fmt(v);
const defaultRates={PLN:1,EUR:4.429,USD:4.142,GBP:5.2912,CHF:4.7695};
const defaultSettings={trStart:0,trCash:null,xtbCash:null,starts:{},xtbCurrency:'PLN'};
let reports=[],manual=[],prices={},rates={...defaultRates},settings={...defaultSettings,starts:{}},filter='all',tab='open',demo=false;
const key='portfel360-local-v1';
try{const old=JSON.parse(localStorage.getItem(key)||'null');if(old){({reports,manual,prices,rates,settings}=old);settings={...defaultSettings,...settings};$('remember').checked=true}}catch{}
function persist(){try{if($('remember').checked&&!demo)localStorage.setItem(key,JSON.stringify({reports,manual,prices,rates,settings}));else localStorage.removeItem(key)}catch(e){notify('Nie udało się zapisać danych lokalnie. Pamięć urządzenia może być pełna.')}}
function notify(message){$('notice').hidden=!message;$('notice').textContent=message||''}
function setInputs(){$('trStart').value=settings.trStart??0;$('trCash').value=settings.trCash??'';$('xtbCash').value=settings.xtbCash??'';$('xtbCurrency').value=settings.xtbCurrency||'PLN'}
setInputs();
const references={
 'CA25537R1091':22.145,'PLPZU0000011':66.32,'PLPKO0000016':103.74,'PLALIOR00045':124.4,'PLATAL000046':65.3,'PLBGZ0000010':168.2,'PLPKN0000018':123.78,'US5949181045':458.76*4.142,'PLXTRDM00011':115.36,'US03703U1079':138.66*4.429,'IE00B3WJKG14':43.19*4.429
};
function referencePrices(){
 const a=analyze(reports,manual,prices,rates,settings,'all');
 for(const p of a.positions){
  if(p.broker!=='Trade Republic'||prices[p.id])continue;
  // Quote snapshot from public markets on 21 December, used only for the matching export date.
  const rep=reports.find(r=>r.broker==='Trade Republic');
  if(rep?.asof?.startsWith('2026-12-21')&&references[p.symbol]!==undefined)prices[p.id]={value:references[p.symbol],source:'Notowanie referencyjne 21.12.2026 (publiczny rynek)'};
  else{const match=a.positions.find(q=>q.broker==='XTB'&&economicKey(p.symbol)===q.symbol&&q.price!==null&&q.lastDate?.slice(0,10)===rep?.asof?.slice(0,10));if(match)prices[p.id]={value:match.price,source:'Raport XTB z tej samej daty'};}
 }
}
async function loadFiles(fileList,broker){
 const files=Array.from(fileList);if(!files.length)return;
 if(demo){reports=[];manual=[];prices={};demo=false;settings={...defaultSettings,starts:{}};setInputs()}
 notify('Wczytywanie '+files.length+' plików lokalnie…');
 const results=[],errors=[];
 for(const file of files)try{results.push(...await importBuffer(file.name,await file.arrayBuffer(),broker,settings.xtbCurrency))}catch(e){errors.push(file.name+': '+e.message)}
 reports=mergeReports(reports,results);referencePrices();persist();render();
 notify([results.length?'Wczytano '+results.length+' raportów. Powtarzające się raporty XTB zastępują starszą wersję tego samego rachunku.':'',...errors].filter(Boolean).join(' '));
}
function bindUpload(file,drop,broker){
 $(file).addEventListener('change',e=>{loadFiles(e.target.files,broker);e.target.value=''});
 const el=$(drop);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$(file).click()}});
 for(const event of ['dragenter','dragover'])el.addEventListener(event,e=>{e.preventDefault();el.classList.add('drag')});for(const event of ['dragleave','drop'])el.addEventListener(event,e=>{e.preventDefault();el.classList.remove('drag')});el.addEventListener('drop',e=>loadFiles(e.dataTransfer.files,broker));
}
bindUpload('trFile','trDrop','Trade Republic');bindUpload('xtbFile','xtbDrop','XTB');
for(const id of ['trStart','trCash','xtbCash'])$(id).addEventListener('change',e=>{settings[id]=N(e.target.value);persist();render()});
$('xtbCurrency').addEventListener('change',e=>{settings.xtbCurrency=e.target.value;persist()});
$('remember').addEventListener('change',persist);
$('clearBtn').addEventListener('click',()=>{if(!confirm('Usunąć wczytane raporty, wpisane ceny i zapisane dane z tej przeglądarki?'))return;reports=[];manual=[];prices={};rates={...defaultRates};settings={...defaultSettings,starts:{}};demo=false;filter='all';tab='open';setInputs();persist();notify('');render()});
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;render()});
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;renderDetails(analyze(reports,manual,prices,rates,settings,filter));updateTabs()});
$('searchBox').addEventListener('input',()=>renderDetails(analyze(reports,manual,prices,rates,settings,filter)));
$('addPosition').onclick=()=>$('positionDialog').showModal();$('closeDialog').onclick=()=>$('positionDialog').close();
$('positionForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);manual.push({id:'manual|'+crypto.randomUUID(),name:f.get('name'),symbol:f.get('symbol'),qty:N(f.get('quantity')),cost:N(f.get('cost')),price:N(f.get('price'))});e.target.reset();$('positionDialog').close();persist();render()};
$('lastPrices').onclick=()=>{
 const a=analyze(reports,manual,prices,rates,settings,'all');const missing=a.positions.filter(p=>p.value===null&&p.lastPrice!==null&&p.lastPrice!==undefined);
 if(!missing.length){notify('Nie ma brakujących cen, które można oszacować z raportu.');return}
 if(!confirm('Ostatnia cena transakcyjna nie jest bieżącą ceną giełdową. Użyć jej jako szacunku dla '+missing.length+' pozycji?'))return;
 for(const p of missing)prices[p.id]={value:p.lastPrice,source:'Ostatnia transakcja '+(p.lastDate||'').slice(0,10)+' — szacunek'};
 persist();render();notify('Uzupełniono '+missing.length+' cen ostatnimi cenami transakcyjnymi. Jest to wycena orientacyjna.');
};
function demoData(){
 const tr=tradeReport([['date','type','currency','amount','fee','tax','shares','price','name','symbol','asset_class','transaction_id'],['2026-01-02','VIBAN_TRANSFER_INBOUND','PLN','10000','','','','','','','','1'],['2026-01-03','BUY','PLN','-3000','-4','','15','200','ETF globalny','DEMOETF','ETF','2'],['2026-02-01','BUY','PLN','-1200','-4','','12','100','Spółka A','DEMOA','STOCK','3'],['2026-03-01','SELL','PLN','660','-4','','-6','110','Spółka A','DEMOA','STOCK','4'],['2026-04-01','DIVIDEND','PLN','30','','-5','','','Spółka A','DEMOA','STOCK','5'],['2026-04-02','INTEREST_PAYMENT','PLN','60','','-11.4','','','','','','6']],'Przykład Trade Republic');
 const xtb={kind:'xtb',broker:'XTB',account:'demo',accountLabel:'PLN • demo',currency:'PLN',name:'Przykład XTB',positions:[{id:'my|DEMOB',name:'ETF technologiczny',symbol:'DEMOB',category:'ETF',qty:10,cost:2200,value:2520,pnl:320,fee:0},{id:'my|DEMOC',name:'Spółka C',symbol:'DEMOC',category:'STOCK',qty:20,cost:2000,value:1930,pnl:-70,fee:0}],closed:[{name:'Spółka D',symbol:'DEMOD',qty:10,cost:1000,proceeds:1080,pnl:80,fee:0,date:'2026-04-01',category:'STOCK'}],cash:[{type:'Deposit',amount:7000,date:'2026-01-01',name:'Wpłata'},{type:'Stock purchase',amount:-5200,date:'2026-01-02',name:'Zakup'},{type:'Stocks/ETF sale',amount:1080,date:'2026-04-01',name:'Sprzedaż'},{type:'Dividend',amount:45,date:'2026-04-01',name:'Spółka C',symbol:'DEMOC'}],hasOpen:true,hasCash:true,hasClosed:true,asof:'2026-04-02',warnings:[]};
 reports=[tr,xtb];manual=[];prices={'Trade Republic|DEMOETF':{value:215,source:'Przykład'},'Trade Republic|DEMOA':{value:108,source:'Przykład'}};settings={...defaultSettings,starts:{}};rates={...defaultRates};demo=true;filter='all';setInputs();render();notify('To są fikcyjne dane demonstracyjne. Wgraj własne raporty, aby je zastąpić.');
}
$('demoBtn').onclick=()=>{if(reports.length&&!demo&&!confirm('Zastąpić widok przykładem? Wczytane dane w bieżącym widoku zostaną wyczyszczone.'))return;demoData()};
function display(id,value,plus=false){const el=$(id);el.textContent=plus?signed(value):fmt(value);el.classList.remove('positive','negative');if(plus&&pclass(value))el.classList.add(pclass(value))}
function cardState(){
 for(const [broker,status,info] of [['Trade Republic','trStatus','trInfo'],['XTB','xtbStatus','xtbInfo']]){
  const rs=reports.filter(r=>r.broker===broker);
  $(status).textContent=rs.length?'Wczytano '+rs.length:'Nie wgrano';$(status).classList.toggle('ok',!!rs.length);
  $(info).innerHTML=rs.map(r=>'<div><strong>'+esc(r.name.split('/').pop())+'</strong> · '+(r.kind==='tr'?r.tx.length+' transakcji':esc(r.accountLabel)+' · '+r.positions.length+' instrumentów, '+r.closed.length+' zamknięć')+'</div>').join('');
 }
 $('importCount').textContent=reports.length+' raportów / rachunków wczytanych'+(demo?' · przykład':'');
}
const colorList=['#246a76','#448f83','#88bbaa','#c6deda','#c9a264','#a7b6c1','#6b7da6','#a18bb5'];
function renderAllocation(a){
 const div=$('allocation');if(!a.has||a.valueKnown<=0){div.className='chart-empty';div.textContent='Po wgraniu danych zobaczysz udział poszczególnych aktywów.';return}
 const map=new Map();for(const p of a.positions)if(p.value>0){const k=economicKey(p.symbol),x=map.get(k)||{name:p.name,value:0};x.value+=p.value;map.set(k,x)}
 let arr=[...map.values()].sort((a,b)=>b.value-a.value);if(arr.length>7){arr=[...arr.slice(0,7),{name:'Pozostałe aktywa',value:arr.slice(7).reduce((s,x)=>s+x.value,0)}]}
 let curr=0;const grad=arr.map((x,i)=>{const a0=curr;curr+=x.value/a.valueKnown*100;return colorList[i%colorList.length]+' '+a0+'% '+curr+'%'}).join(',');
 div.className='donut-wrap';div.innerHTML='<div class="donut" role="img" aria-label="Wykres udziału aktywów" style="background:conic-gradient('+grad+')"><div><strong>'+esc(fmt(a.valueKnown))+'</strong><small>'+(a.assetValue===null?'Wycenione aktywa':'Aktywa inwestycyjne')+'</small></div></div><div class="legend">'+arr.map((x,i)=>'<div class="legend-row"><i class="square" style="background:'+colorList[i%colorList.length]+'"></i><span title="'+esc(x.name)+'">'+esc(x.name)+'</span><b>'+Math.round(x.value/a.valueKnown*1000)/10+'%</b></div>').join('')+'</div>';
}
function renderProfit(a){
 const div=$('profitChart');let groups=new Map();
 function add(name,symbol,v){if(v===null||v===undefined)return;const k=economicKey(symbol||name),o=groups.get(k)||{name,pnl:0};o.pnl+=v;groups.set(k,o);}
 for(const p of a.positions)add(p.name,p.symbol,p.pnl);for(const p of a.closed)add(p.name,p.symbol,p.pnl);for(const p of a.income.filter(x=>['Dywidenda','Bonus'].includes(x.type)))add(p.name,p.symbol,p.net);
 let arr=[...groups.values()].sort((a,b)=>Math.abs(b.pnl)-Math.abs(a.pnl)).slice(0,10);const max=Math.max(...arr.map(x=>Math.abs(x.pnl)),1);
 if(!a.has||!arr.length){div.className='chart-empty';div.textContent='Wykres zysków i strat pojawi się po imporcie.';return}
 div.className='bars';div.innerHTML=arr.map(x=>{const width=Math.abs(x.pnl)/max*50,start=x.pnl>=0?50:50-width;return '<div class="bar-row"><span title="'+esc(x.name)+'">'+esc(x.name)+'</span><div class="bar-axis"><div class="bar-fill '+(x.pnl>=0?'gain':'loss')+'" style="left:'+start+'%;width:'+width+'%"></div></div><b class="'+pclass(x.pnl)+'">'+esc(signed(x.pnl))+'</b></div>'}).join('');
}
function grid(headers,rows){if(!rows.length)return '<p class="empty-table">Brak danych w tym widoku. Wgraj raport lub zmień filtr.</p>';return '<table><thead><tr>'+headers.map((h,i)=>'<th class="'+(i>1?'num':'')+'">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((v,i)=>'<td class="'+(i>1?'num':'')+'">'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>'}
const posName=p=>'<strong>'+esc(p.name)+'</strong><div class="secondary">'+esc(p.symbol)+' · '+esc(p.category||'')+'</div>';
const br=p=>esc(p.broker)+'<div class="secondary">'+esc(p.account)+'</div>';
const val=v=>'<span class="'+pclass(v)+'">'+esc(signed(v))+'</span>';
function updateTabs(){document.querySelectorAll('[data-tab]').forEach(x=>{x.classList.toggle('active',x.dataset.tab===tab);x.setAttribute('aria-selected',x.dataset.tab===tab)})}
function renderDetails(a){
 const q=$('searchBox').value.toLowerCase(),f=p=>[p.name,p.symbol,p.broker,p.account,p.type].join(' ').toLowerCase().includes(q);
 $('openCount').textContent=a.positions.length;$('closedCount').textContent=a.closed.length;
 $('positionMeta').textContent={open:'Otwarte pozycje z obu rachunków',closed:'Zrealizowany wynik pozycji zamkniętych, również częściowych sprzedaży',income:'Faktycznie zaksięgowane przychody i podatki',cash:'Przepływy środków; wpłaty i wypłaty nie są zyskiem ani stratą'}[tab];
 let html='';
 if(tab==='open'){
  const arr=a.positions.filter(f).sort((a,b)=>(b.value??-1)-(a.value??-1));
  html=grid(['Instrument','Broker / rachunek','Jednostki','Koszt nabycia','Wartość PLN','Zysk / strata','Wynik %','Źródło wyceny'],arr.map(p=>[posName(p),br(p),units(p.qty),fmt(p.cost),fmt(p.value),val(p.pnl),p.pnl!==null&&p.cost>0?'<span class="'+pclass(p.pnl)+'">'+(p.pnl/p.cost*100).toFixed(2)+'%</span>':'—',esc(p.source)+(p.id.startsWith('manual|')?' <button class="link-button" data-delete="'+esc(p.id)+'">Usuń</button>':'')]));
 }else if(tab==='closed'){
  html=grid(['Instrument','Broker / rachunek','Data sprzedaży','Jednostki','Koszt','Wpływ','Zysk / strata'],a.closed.filter(f).sort((a,b)=>b.date.localeCompare(a.date)).map(p=>[posName(p),br(p),esc(p.date.slice(0,10)),units(p.qty),fmt(p.cost),fmt(p.proceeds),val(p.pnl)]));
 }else if(tab==='income'){
  html=grid(['Instrument / rodzaj','Broker / rachunek','Data','Brutto','Podatek','Netto'],a.income.filter(f).sort((a,b)=>b.date.localeCompare(a.date)).map(p=>['<strong>'+esc(p.name)+'</strong><div class="secondary">'+esc(p.type)+'</div>',br(p),esc(p.date.slice(0,10)),fmt(p.gross),fmt(p.tax),val(p.net)]));
 }else{
  const accountRows=a.accounts.map(x=>[esc(x.account),esc(x.broker),' '+esc(x.currency),x.id?'<input class="price-input start-input" data-account="'+esc(x.id)+'" type="number" step="0.01" value="'+esc(settings.starts[x.id]??0)+'" aria-label="Saldo początkowe '+esc(x.account)+'">':esc(settings.trStart??0),fmt(x.cash),esc(x.source)]);
  html='<div style="padding:15px 0"><h3>Salda rachunków</h3><p style="font-size:.85rem;color:#60717c;margin:6px 0 12px">Wprowadź saldo początkowe w walucie rachunku, jeśli raport zaczyna się po jego otwarciu.</p>'+grid(['Rachunek','Broker','Waluta','Saldo początkowe','Gotówka PLN','Metoda'],accountRows)+'</div>'+grid(['Typ / instrument','Broker / rachunek','Data','Przepływ PLN'],a.flows.filter(f).sort((a,b)=>b.date.localeCompare(a.date)).map(p=>['<strong>'+esc(p.type)+'</strong><div class="secondary">'+esc(p.name)+'</div>',br(p),esc(p.date.slice(0,10)),val(p.amount)]));
 }
 $('detailTable').innerHTML=html;document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{manual=manual.filter(x=>x.id!==b.dataset.delete);delete prices[b.dataset.delete];persist();render()});
 document.querySelectorAll('.start-input').forEach(b=>b.onchange=()=>{settings.starts[b.dataset.account]=N(b.value)??0;persist();render()});
}
function renderPrices(all){
 const currencies=[...new Set(['EUR','USD','GBP','CHF',...reports.filter(r=>r.kind==='xtb').map(r=>r.currency)])].filter(c=>c!=='PLN');
 $('rates').innerHTML=currencies.map(c=>'<label class="rate">'+esc(c)+' / PLN<input type="number" min="0.000001" step="0.0001" data-rate="'+esc(c)+'" value="'+esc(rates[c]??'')+'"></label>').join('')+'<p style="align-self:end;color:#60717c;font-size:.81rem;padding-bottom:8px">Domyślne kursy: NBP, 21.12.2026. Aktualizuj przy nowszych raportach.</p>';
 $('priceTable').innerHTML=grid(['Instrument','Broker / rachunek','Cena z raportu / ostatnia PLN','Cena aktualna PLN','Źródło'],all.positions.map(p=>[posName(p),br(p),fmt(p.lastPrice),'<input type="number" step="any" min="0" data-price="'+esc(p.id)+'" class="price-input" value="'+esc(prices[p.id]?.value??(p.broker==='XTB'?p.price??'':''))+'" placeholder="Wpisz cenę" aria-label="Cena '+esc(p.name)+'">',esc(p.source)]));
 document.querySelectorAll('[data-rate]').forEach(input=>input.onchange=()=>{const v=N(input.value);if(v!==null&&v<=0){notify('Kurs walutowy musi być większy od zera.');render();return}rates[input.dataset.rate]=v;persist();render()});
 document.querySelectorAll('[data-price]').forEach(input=>input.onchange=()=>{const v=N(input.value);if(v!==null&&v<0){notify('Cena nie może być ujemna.');render();return}if(v===null)delete prices[input.dataset.price];else prices[input.dataset.price]={value:v,source:'Wycena ręczna '+new Date().toISOString().slice(0,10)};persist();render()});
}
function render(){
 cardState();document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x.dataset.filter===filter));updateTabs();
 const a=analyze(reports,manual,prices,rates,settings,filter),all=analyze(reports,manual,prices,rates,settings,'all');
 for(const [id,v,plus] of [['totalValue',a.value,false],['investmentResult',a.invested,true],['realized',a.real,true],['dividends',a.dividend,true],['assets',a.assetValue,false],['cash',a.cash,false],['unrealized',a.unrl,true],['interest',a.interest===null||a.bonus===null?null:a.interest+a.bonus,true],['fees',a.fees,false],['totalResult',a.combined,true]])display(id,a.has?v:null,plus);
 $('valueNote').textContent=!a.has?'Wgraj raporty, aby rozpocząć':a.value===null?'Niepełna wycena · znane aktywa '+fmt(a.valueKnown):'Aktywa + gotówka (sprawdź saldo)';
 $('investNote').textContent=a.has&&a.invested===null?'Uzupełnij brakujące ceny / raporty':'Otwarte + zamknięte + dywidendy + premie';
 $('scopeLabel').textContent=a.has?(demo?'Dane demonstracyjne. ':'')+'Pozycje i wyniki w PLN · '+a.positions.length+' otwartych pozycji · '+a.closed.length+' zamknięć':'Wynik całkowity obejmuje pozycje zamknięte, dywidendy, premie i odsetki.';
 $('warnings').hidden=!a.has||!a.warnings.length;$('warnings').innerHTML='<strong>Ważne przy interpretacji</strong><ul>'+a.warnings.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
 $('exportBtn').disabled=!all.has;renderAllocation(a);renderProfit(a);renderDetails(a);renderPrices(all);
}
function csvCell(v){let s=String(v??'');if(/^[=+@\t\r]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
$('exportBtn').onclick=()=>{
 const a=analyze(reports,manual,prices,rates,settings,'all');
 const rows=[['PODSUMOWANIE W PLN','Kwota'],['Wartość rachunków',a.value],['Aktywa',a.assetValue],['Gotówka',a.cash],['Zrealizowane',a.real],['Niezrealizowane',a.unrl],['Dywidendy',a.dividend],['Odsetki',a.interest],['Bonus',a.bonus],['Prowizje wykazane',a.fees],['Wynik inwestycyjny',a.invested],['Wynik z odsetkami',a.combined],[],['OTWARTE POZYCJE','Rachunek','Instrument','Symbol','Jednostki','Koszt PLN','Wartość PLN','Wynik PLN','Źródło ceny'],...a.positions.map(p=>[p.broker,p.account,p.name,p.symbol,p.qty,p.cost,p.value,p.pnl,p.source]),[],['ZAMKNIĘTE POZYCJE','Rachunek','Instrument','Symbol','Jednostki','Koszt PLN','Wpływ PLN','Zysk/strata PLN','Data'],...a.closed.map(p=>[p.broker,p.account,p.name,p.symbol,p.qty,p.cost,p.proceeds,p.pnl,p.date]),[],['PRZYCHODY','Rachunek','Rodzaj','Instrument','Data','Netto PLN'],...a.income.map(p=>[p.broker,p.account,p.type,p.name,p.date,p.net]),[],['UWAGI'],...a.warnings.map(w=>[w])];
 const csv='\uFEFF'+rows.map(r=>r.map(v=>csvCell(typeof v==='number'?v.toFixed(6).replace('.',','):v)).join(';')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='Portfel360_'+new Date().toISOString().slice(0,10)+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
render();
