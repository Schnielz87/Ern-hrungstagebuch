'use strict';
const M=Model, $=id=>document.getElementById(id);
const esc=value=>String(value==null?'':value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const today=()=>M.date(new Date());
const fmt=(day,options)=>new Date(day+'T12:00').toLocaleDateString('de-DE',options);
const short=day=>fmt(day,{day:'numeric',month:'short',year:'numeric'});
const order=()=>entries.sort((a,b)=>M.stamp(b).localeCompare(M.stamp(a)));
const names=['Mo','Di','Mi','Do','Fr','Sa','So'];
const pages=[['home','Tagebuch'],['history','Verlauf'],['chart','Auswertung']];
let entries=[],day=today(),page='home',returnTo='home',current=null,base='',busy=false,readFail=false;
let query='',status='all',key='',pageSize=40,chartSize=30,toastTimer,saveTimer,oldScroll=0,dayAtStart=today();
function notice(text) {
  clearTimeout(toastTimer);
  $('toast').textContent=text;
  $('toast').hidden=!text;
  toastTimer=setTimeout(()=>$('toast').hidden=true,2200);
}
function button(action,content,cls='',label='',value='') {
  return `<button type="button" class="${cls}" data-action="${action}" data-value="${esc(value)}" ${label?'aria-label="'+esc(label)+'"':''}>${content}</button>`;
}
const circle=(action,glyph,label,value='',cls='')=>button(action,icon(glyph),'circle '+cls,label,value);
const field=(label,content)=>`<label class="field"><span>${label}</span>${content}</label>`;
function input(k,type,value,placeholder='',limit=180) {
  return `<input id="${k}" data-field="${k}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="${limit}" autocomplete="off">`;
}
function head(title,back=false) {
  return `<header>${back?circle('back','back','Zurück','','white'):mark}<h1${page==='home'?' class="diary-title"':''}>${esc(title)}</h1>
    ${back?'':circle('settings','gear','Einstellungen und Updates','','white')}</header>`;
}
function nav() {
  $('bottom').innerHTML=`<nav>${pages.map(([id,text])=>button('page',icon(id,23)+text,page===id?'active':'',text,id)).join('')}</nav>`;
}
function show(where,scroll=0) {
  page=where;
  $('overlay').hidden=true;
  $('overlay').innerHTML='';
  if (page==='edit') edit();
  else if (page==='settings') settings();
  else {
    nav();
    if (page==='home') home();
    if (page==='history') historyPage();
    if (page==='chart') chart();
  }
  $('screen').scrollTop=scroll;
}
const titleOf=e=>e.products.map(M.title).join(' · ');
function item(e,full=false) {
  const title=titleOf(e);
  const reaction=e.reaction==='yes'?'Reaktion':e.reaction==='no'?'Keine Reaktion':'Noch offen';
  const date=full?short(e.day)+' · '+M.meals[e.meal]+' · ':'';
  let meta='';
  if(full) for(const p of e.products) {
    if(!p.ingredients) continue;
    const prefix=e.products.length>1 && p.food ? p.food+' · ' : '';
    meta+=`<small class="preview">${esc(prefix+p.ingredients)}</small>`;
  }
  if(e.reaction==='yes') {
    const info=[e.symptom,e.strength,e.at?short(e.at.slice(0,10))+' um '+e.at.slice(11)+' Uhr':'',M.delay(e)].filter(Boolean);
    if(info.length) meta+=`<small class="reaction-info">${esc(info.join(' · '))}</small>`;
  }
  if(full && e.note) meta+=`<small>${esc(e.note)}</small>`;
  return button('edit',`<div class="entry-text">
    <small>${esc(date+e.time)} Uhr ${e.products.some(p=>p.photos.length)?icon('camera',15):''}</small>
    <strong>${esc(title)}</strong>${meta}
    <span class="state ${e.reaction}">${reaction}</span></div>${icon('right',18)}`,'row '+(full?'card':''),'',e.id);
}
function home() {
  const picked=entries.filter(e=>e.day===day);
  const later=entries.filter(e=>e.reaction==='yes' && e.at.slice(0,10)===day && e.day!==day);
  const dots=new Map();
  entries.forEach(e=>{ if(dots.get(e.day)!=='yes') dots.set(e.day,e.reaction); });
  entries.forEach(e=>{ if(e.reaction==='yes' && e.at) dots.set(e.at.slice(0,10),'yes'); });
  $('screen').innerHTML=head(diaryHello)+`<section class="week">
    <div class="datehead">
      <label class="picker">${icon('calendar',19)} <strong>${fmt(day,{month:'long',year:'numeric'})}</strong>${icon('down',15)}
        <input aria-label="Datum auswählen" type="date" id="changeDay" value="${day}"></label>
      <div class="arrows">${circle('week','left','Vorherige Woche',-7)}${circle('week','right','Nächste Woche',7)}</div>
    </div>
    <div class="days">${M.week(day).map((d,i)=>button('date',`<span>${names[i]}</span><b>${+d.slice(8)}</b><i class="${dots.get(d)||''}"></i>`,
      (d===day?'chosen ':'')+(d===today()?'today':''),fmt(d,{weekday:'long',day:'numeric',month:'long'}),d)).join('')}</div>
    </section>
    <div class="section"><h2>${day===today()?'Heute':fmt(day,{weekday:'long'})}, ${fmt(day,{day:'numeric',month:'long'})}</h2>
      ${day===today()?`<small>${picked.length} ${picked.length===1?'Eintrag':'Einträge'}</small>`:button('date','Heute','link','Heute',today())}</div>
    ${later.length?`<section class="card pad delayed"><strong>Reaktionen zu früheren Mahlzeiten</strong>${later.map(e=>item(e,true)).join('')}</section>`:''}
    <div class="meals">${M.meals.map((name,i)=>{
      const list=picked.filter(e=>e.meal===i).reverse();
      const sub=list.length ? list.length+(list.length===1?' Eintrag':' Einträge'):'Eintrag hinzufügen';
      return `<section class="meal card"><div class="mealhead">
        ${button('add',art(i)+`<div><strong>${name}</strong><small>${sub}</small></div>`,'mealname',name+' eintragen',i)}
        ${circle('photo','camera','Zutaten fotografieren für '+name,i,'snap')}
        ${circle('add','plus',name+' hinzufügen',i,'plus')}
      </div>${list.map(e=>item(e)).join('')}</section>`;
    }).join('')}</div>
    <p class="hint">${icon('camera',17)} Zutaten scannen <span></span> ${icon('plus',17)} Manuell eintragen</p>`;
}
function historyPage() {
  $('screen').innerHTML=head('Verlauf')+`<label class="search">${icon('search')}<input id="search" aria-label="Einträge durchsuchen" type="search" placeholder="Lebensmittel, Zutat oder Beschwerde" value="${esc(query)}"></label>
    ${key?button('clearKey',esc(key)+icon('x',16),'chip on','Filter aufheben'):''}
    <div class="filters">${[['all','Alle'],['yes','Reaktion'],['no','Keine'],['open','Offen']].map(([id,t])=>button('filter',t,'chip '+(status===id?'on':''),'',id)).join('')}</div>
    <div id="results"></div>`;
  results();
}
function empty(glyph,title,desc) {
  return `<div class="empty"><b>${icon(glyph,34)}</b><h2>${title}</h2><p>${desc}</p></div>`;
}
function results() {
  const matches=entries.filter(e=>M.matches(e,query,status,key));
  $('results').innerHTML=matches.length ?
    `<p class="count">${matches.length} ${matches.length===1?'Eintrag':'Einträge'}</p>${matches.slice(0,pageSize).map(e=>item(e,true)).join('')}
       ${matches.length>pageSize?button('more','Mehr anzeigen','secondary'):''}` :
    (entries.length ? empty('search','Keine Treffer','Versuche einen anderen Suchbegriff oder Filter.')+button('clear','Filter zurücksetzen','secondary') :
      empty('history','Dein Verlauf ist noch leer','Trage im Tagebuch Deine erste Mahlzeit ein.')+button('page','Zum Tagebuch','primary','','home'));
}
function chart() {
  const stats=M.summary(entries);
  const count=v=>entries.filter(e=>e.reaction===v).length;
  $('screen').innerHTML=head('Auswertung')+`<section class="summary">
    <span>Alle Einträge</span><div>${[['yes','Reaktion'],['no','Keine'],['open','Offen']].map(([s,name])=>button('count',`<strong>${count(s)}</strong><small>${name}</small>`,'','',s)).join('')}</div>
    </section><div class="section"><h2>Lebensmittel und Zutaten</h2></div>
    <p>Wie oft hast Du nach einer Mahlzeit mit dieser Zutat eine Reaktion eingetragen? Offene Einträge zählen hier nicht mit.</p>
    ${!stats.length?empty('chart','Noch keine Auswertung','Sobald Du eine Mahlzeit mit Ja oder Nein bewertest, siehst Du hier die zugehörigen Zutaten.'):
      `<section class="stats card"><div class="stat"><strong>Bezeichnung</strong><span>Ja</span><span>Nein</span></div>${stats.slice(0,chartSize).map(s=>
        button('ingredient',`<strong>${esc(s.word)}</strong><span class="${s.yes?'red':''}">${s.yes}</span><span>${s.no}</span>${icon('right',16)}`,'stat','',s.key)).join('')}</section>
        ${stats.length>chartSize?button('moreChart','Mehr anzeigen','secondary'):''}
        <p class="muted">Jede Bezeichnung zählt höchstens einmal pro Eintrag. Gleiche Schreibweisen werden zusammengefasst. Ein zeitlicher Zusammenhang belegt keine Ursache.</p>`}`;
}
function updateStatus() {
  const stamp=typeof Diary.lastCheck==='function' ? Diary.lastCheck() : 0;
  if(!stamp) return 'Noch keine erfolgreiche Prüfung.';
  const date=new Date(stamp);
  return 'Zuletzt geprüft am '+date.toLocaleDateString('de-DE')+' um '+M.time(date)+' Uhr.';
}
function settings() {
  const replay=button('replayGreeting',icon('sunrise',24)+
    '<span>Heutige Nachricht<small>Erneut anzeigen</small></span>'+icon('right',20),
    'card daily-message','Heutige Nachricht erneut anzeigen');
  $('screen').innerHTML=head('Einstellungen',true)+replay+`<section class="card pad">
    <h2>App-Updates</h2><p>${esc(document.title)} · Version ${esc(Diary.version())}</p>
    <label class="switch"><span>Alle 24 Stunden automatisch prüfen</span><input id="auto" type="checkbox" ${Diary.auto()?'checked':''}></label>
    <small>Auch bei geschlossener App. Energiesparen oder fehlendes Internet können die Prüfung verzögern.</small>
    ${button('check',icon('refresh',20)+'Nach Updates suchen','primary')}
    <small id="updateStatus">${esc(updateStatus())}</small>
    <small>Bei einer neuen Version erscheint hier in der App ein Hinweis. Du bestätigst den Download von GitHub und die Installation.</small>
    </section>
    <section class="card pad"><h2>Tagebuch exportieren</h2>
    <p>Speichere alle Einträge einschließlich Uhrzeiten und Reaktionen als CSV für Excel. Fotos sind nicht enthalten.</p>
    ${button('csv',icon('download',20)+'CSV speichern','secondary')}
    <small>Die Datei enthält persönliche Daten im Klartext. Wähle einen privaten Speicherort.</small></section>
    <section class="card pad"><h2>Deine Daten</h2>
    <p class="owner-name">Name im Tagebuch <strong>${esc(diaryOwner)}</strong></p>
    <p>Einträge und Fotokopien liegen im privaten App-Speicher. Die Texterkennung läuft auf diesem Gerät. Prüfe erkannte Zutaten am Etikett.</p>
    <p>Bei einer Deinstallation gehen lokale Daten verloren. Deine Originalbilder aus der Galerie bleiben erhalten.</p></section>`;
  $('bottom').innerHTML=button('back','Zurück','secondary');
}
function start(e) {
  oldScroll=$('screen').scrollTop;
  returnTo=page;
  current=JSON.parse(JSON.stringify(e));
  base=JSON.stringify(current);
  productIndex=0; review=null; crop=null;
  show('edit');
}
function edit() {
  const e=current;
  const existing=entries.some(x=>x.id===e.id);
  $('screen').innerHTML=head(existing?'Eintrag bearbeiten':'Neuer Eintrag',true)+`
    <section class="card pad form">
    ${field('Mahlzeit',`<select id="meal" data-field="meal">${M.meals.map((name,i)=>`<option value="${i}" ${e.meal===i?'selected':''}>${name}</option>`).join('')}</select>`)}
    <div class="pair">${field('Datum',input('day','date',e.day))}${field('Uhrzeit',input('time','time',e.time))}</div>
    </section>
    <section class="card pad form" id="products">
    <div class="product-title"><h2>Lebensmittel</h2>${button('addProduct',icon('plus',18)+'Hinzufügen','add-product')}</div>
    <div id="productTabs" role="tablist" aria-label="Lebensmittel dieser Mahlzeit"></div>
    <div id="productBody" class="form" role="tabpanel"></div>
    </section>
    <section class="card pad form">
    <strong>Reaktion auf die Mahlzeit?</strong><div id="reaction"></div>
    <div id="details" class="form"></div>
    ${field('Notiz',`<textarea id="note" data-field="note" rows="2" maxlength="3000" placeholder="Optional, z. B. Menge oder Besonderheiten">${esc(e.note)}</textarea>`)}
    </section>
    ${existing?button('delete',icon('trash',19)+'Eintrag löschen','danger'):''}`;
  $('bottom').innerHTML=button('save',icon('check')+'Eintrag speichern','primary');
  renderProduct();
  reaction();
}
function reaction() {
  const e=current;
  $('reaction').innerHTML=['open','no','yes'].map(id=>button('react',M.labels[id],
    'chip '+(e.reaction===id?'on '+id:''),'',id)).join('');
  $('details').hidden=e.reaction!=='yes';
  $('details').innerHTML=e.reaction!=='yes'?'':`
    ${field('Zeitpunkt der Reaktion (optional)',input('at','datetime-local',e.at))}
    <div class="time-note"><small id="delay">${esc(M.delay(e))}</small>${button('now','Jetzt eintragen','link')}</div>
    ${field('Beschwerden',input('symptom','text',e.symptom,'z. B. Juckreiz oder Bauchschmerzen',600))}
    ${field('Stärke',`<select id="strength" data-field="strength">
      <option value="">Keine Angabe</option>${['Leicht','Mittel','Stark'].map(s=>`<option ${s===e.strength?'selected':''}>${s}</option>`).join('')}</select>`)}
  `;
}
function persist() {
  clearTimeout(saveTimer);
  if (!current) return true;
  if (Diary.write(JSON.stringify({...current,activeIndex:productIndex,review:review||undefined}),true)) return true;
  notice('Entwurf konnte nicht gesichert werden. Prüfe den freien Speicher.');
  return false;
}
function closeEditor() {
  clearTimeout(saveTimer);
  current=null;
  productIndex=0; review=null; crop=null;
  show(returnTo,oldScroll);
}
function save() {
  if(busy) return;
  const error=M.error(current);
  if(error) { notice(error); if(error.indexOf('Lebensmittel')>=0) $('food').focus(); return; }
  const clean=M.plain(current);
  if(!Diary.write(JSON.stringify(clean),false)) { notice('Speichern fehlgeschlagen. Prüfe den freien Speicher.'); return; }
  entries=entries.filter(x=>x.id!==clean.id);
  entries.push(clean);
  order();
  if(day!==clean.day) oldScroll=0;
  day=clean.day;
  closeEditor();
  notice('Eintrag gespeichert.');
}
function overlay(content,cls='') {
  $('overlay').className=cls;
  $('overlay').innerHTML=content;
  $('overlay').hidden=false;
}
function dismiss() {
  $('overlay').hidden=true;
  $('overlay').innerHTML='';
}
function ask(remove) {
  overlay(`<section class="confirm card pad" role="alertdialog">
     <h2>${remove?'Eintrag löschen?':'Änderungen verwerfen?'}</h2>
     <p>${remove?'Dieser Eintrag und seine Fotokopien werden vom Gerät gelöscht.':'Die letzten Änderungen gehen verloren.'}</p>
     ${button(remove?'erase':'discard',remove?'Löschen':'Verwerfen','primary warn')}
     ${button('dismiss','Abbrechen','secondary')}</section>`);
}
function capture(camera) {
  if(product().photos.length>=6) return notice('Pro Lebensmittel sind sechs Fotos möglich.');
  if(!persist()) return;
  busy=true;
  overlay('<div class="loading">Bild wird geöffnet …</div>');
  Diary.capture(camera);
}
window.receive=(name,data)=>{
  if(name==='updateChecked') {
    if($('updateStatus')) $('updateStatus').textContent=updateStatus();
    return;
  }
  if(name==='notice') { notice(data); return; }
  if(name==='resume') {
    if(dayAtStart!==today()) {
      if(day===dayAtStart) day=today();
      dayAtStart=today();
      if(page==='home') home();
    }
    showGreeting({returning:data==='open'});
    return;
  }
  if(name==='scanning') {
    busy=true;
    overlay('<div class="loading">Zutaten werden gelesen …</div>');
    return;
  }
  busy=false;
  dismiss();
  if(name==='scanError') {
    if(crop) closeCrop();
    if(data) notice(data);
    return;
  }
  if(name==='scan' && current) receiveScan(JSON.parse(data));
};
window.goBack=()=>{
  if(!$('greeting').hidden) { closeGreeting(); return true; }
  if(busy) return true;
  if(crop) { closeCrop(); return true; }
  if(review) { closeReview(); return true; }
  if(!$('overlay').hidden) { dismiss(); return true; }
  if(page==='edit') {
    if(JSON.stringify(current)!==base) ask(false);
    else if(Diary.discard('')) closeEditor();
    else notice('Der Entwurf konnte nicht geschlossen werden.');
  } else if(page==='settings') show(returnTo,oldScroll);
  else if(page!=='home') show('home');
  else return false;
  return true;
};
function clearFilters() { query=''; key=''; status='all'; pageSize=40; }
function updateField(target) {
  const k=target.dataset.field;
  if(!k || !current) return;
  if(k==='food'||k==='ingredients') {
    product()[k]=target.value;
    if(k==='food') tabs();
  } else current[k]=k==='meal'?Number(target.value):target.value;
  if($('delay')) $('delay').textContent=M.delay(current);
  clearTimeout(saveTimer);
  saveTimer=setTimeout(persist,350);
}
document.addEventListener('input',event=>{
  if(event.target.id==='search') { query=event.target.value; pageSize=40; results(); }
  else updateField(event.target);
});
document.addEventListener('change',event=>{
  const target=event.target;
  if(target.id==='changeDay' && target.value) { day=target.value; home(); }
  if(target.id==='auto') Diary.setAuto(target.checked);
  updateField(target);
});
document.addEventListener('visibilitychange',()=>{ if(document.hidden && current) persist(); });
document.addEventListener('click',event=>{
  const b=event.target.closest('button');
  if(!b || busy || readFail || !$('greeting').hidden) return;
  const val=b.dataset.value;
  const a=b.dataset.action;
  if(!$('overlay').hidden && !$('overlay').contains(b)) return;
  notice('');
  switch(a) {
    case 'date': day=val; home(); break;
    case 'week': day=M.shift(day,+val); home(); break;
    case 'page': if(val==='history') clearFilters(); show(val); break;
    case 'settings': returnTo=page; oldScroll=$('screen').scrollTop; show('settings'); break;
    case 'replayGreeting': showGreeting({replay:true}); break;
    case 'back': window.goBack(); break;
    case 'add': case 'photo':
      start(M.entry(day,+val));
      if(a==='photo') capture(true);
      break;
    case 'camera': case 'gallery': capture(a==='camera'); break;
    case 'edit': start(entries.find(e=>e.id===val)); break;
    case 'react':
      current.reaction=val;
      reaction(); persist(); break;
    case 'now':
      current.at=today()+'T'+M.time(new Date());
      reaction(); persist(); break;
    case 'dismiss': dismiss(); break;
    case 'save': save(); break;
    case 'delete': ask(true); break;
    case 'erase': case 'discard':
      if(!Diary.discard(a==='erase'?current.id:'')) { notice('Löschen fehlgeschlagen.'); break; }
      if(a==='erase') entries=entries.filter(e=>e.id!==current.id);
      closeEditor(); break;
    case 'filter': status=val; pageSize=40; historyPage(); break;
    case 'clearKey': key=''; historyPage(); break;
    case 'clear': clearFilters(); historyPage(); break;
    case 'count': clearFilters(); status=val; show('history'); break;
    case 'ingredient': clearFilters(); key=val; show('history'); break;
    case 'more': pageSize+=40; results(); break;
    case 'moreChart': chartSize+=30; show('chart',$('screen').scrollTop); break;
    case 'csv': if(entries.length) Diary.exportCsv(M.csv(entries)); else notice('Noch keine Einträge zum Exportieren.'); break;
    case 'check': Diary.check(); break;
    default: if(current) productAction(a,val);
  }
});
try {
  entries=JSON.parse(Diary.read()).map(M.upgrade);
  order();
  const raw=Diary.draft();
  if(raw) {
    const draft=M.upgrade(JSON.parse(raw));
    productIndex=draft.products[draft.activeIndex]?draft.activeIndex:0;
    review=draft.review||null;
    delete draft.activeIndex;
    delete draft.review;
    current=draft;
    day=current.day||today();
    base=JSON.stringify(entries.find(e=>e.id===current.id)||null);
    show('edit');
    if(review) showReview();
  } else show('home');
} catch(err) {
  readFail=true;
  $('screen').innerHTML=empty('lock','Tagebuch nicht verfügbar','Deine Daten konnten nicht gelesen werden. Bitte öffne die App erneut.');
  $('bottom').innerHTML='';
}
showGreeting();
