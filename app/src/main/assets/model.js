/* Shared by the Android UI and the rule tests. No network or DOM access. */
const Model = (() => {
  const meals = ['Frühstück', 'Mittagessen', 'Abendessen', 'Zwischenmahlzeit'];
  const labels = {open:'Noch offen', no:'Nein', yes:'Ja'};
  const two = n => String(n).padStart(2,'0');
  const date = d => `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`;
  const time = d => `${two(d.getHours())}:${two(d.getMinutes())}`;
  function shift(day,n) {
    const d = new Date(day+'T12:00');
    d.setDate(d.getDate()+n);
    return date(d);
  }
  function week(day) {
    const offset = (new Date(day+'T12:00').getDay()+6)%7;
    return Array.from({length:7},(_,i)=>shift(day,i-offset));
  }
  const stamp = e => e.day+'T'+e.time;
  const extract = (typeof IngredientScan==='undefined' ? require('./ingredients.js') : IngredientScan).extract;
  const maxProducts=20;
  const product=()=>({food:'',ingredients:'',photos:[]});
  const filled=p=>!!(p.food.trim() || p.ingredients.trim() || p.photos.length);
  const title=p=>p.food.trim() || p.ingredients.trim().split(/[,;\n]/)[0].slice(0,48) || 'Zutatenfoto';
  // v1.0 stored a single set of fields. Interpret it in memory without modifying
  // the original database row or attempting to split old, manually edited text.
  function upgrade(row) {
    const {food='',ingredients='',photos=[],...rest}=row;
    const products=row.products && row.products.length ? row.products : [{food,ingredients,photos}];
    return {...rest,products:products.map(p=>({...p,photos:p.photos.slice()}))};
  }
  function entry(day,meal,now=new Date()) {
    return {id:now.getTime().toString(36)+'-'+Math.random().toString(36).slice(2),
      day, meal, time:date(now)===day ? time(now) : ['08:00','12:30','18:30','15:30'][meal],
      products:[product()], reaction:'open', at:'', symptom:'', strength:'', note:''};
  }
  function error(e) {
    if (!/^\d{4}-\d\d-\d\d$/.test(e.day) || !/^\d\d:\d\d$/.test(e.time))
      return 'Wähle Datum und Uhrzeit der Mahlzeit.';
    if (!e.products.some(filled))
      return 'Trage ein Lebensmittel ein oder füge ein Foto hinzu.';
    if (e.reaction==='yes' && e.at && e.at < stamp(e))
      return 'Die Reaktion liegt vor der Mahlzeit. Prüfe bitte Datum und Uhrzeit.';
    return '';
  }
  function plain(e) {
    const out = Object.assign({},e);
    delete out.activeIndex;
    delete out.review;
    out.products=e.products.filter(filled).map(p=>({food:p.food.trim(),ingredients:p.ingredients.trim(),photos:p.photos.slice()}));
    for(const k of ['symptom','note']) out[k]=e[k].trim();
    if(out.reaction!=='yes') out.at=out.symptom=out.strength='';
    return out;
  }
  const normal = s => s.toLocaleLowerCase('de-DE').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  function tokens(e) {
    const unique = new Map();
    const combined=e.products.map(p=>p.food+'\n'+p.ingredients).join('\n').replace(/\b\d+(?:[.,]\d+)?\s*%/g,'');
    for(let s of combined.split(/[,;()\[\]\n•·]|(?:\s+(?:und|mit)\s+)|(?:\s*\+\s*)/i)) {
      s=s.replace(/^\s*(zutaten|inhaltsstoffe)\s*:\s*/i,'')
         .replace(/^[\d\s\-.:*]+|[\s.:%*]+$/g,'').trim();
      if(s.length<2 || s.length>55 || /spuren von/i.test(s)) continue;
      const key=normal(s);
      if(!unique.has(key)) unique.set(key,s);
    }
    return unique;
  }
  function summary(list) {
    const all=new Map();
    for(const e of list) {
      if(e.reaction==='open') continue;
      tokens(e).forEach((word,key)=>{
        const item=all.get(key)||{key,word,yes:0,no:0};
        item[e.reaction]++;
        all.set(key,item);
      });
    }
    return Array.from(all.values()).sort((a,b)=>b.yes-a.yes||b.no-a.no||a.word.localeCompare(b.word,'de'));
  }
  function matches(e,q,status,key) {
    if(status!=='all' && e.reaction!==status) return false;
    if(key && !tokens(e).has(key)) return false;
    const hay=normal([e.products.map(p=>p.food+' '+p.ingredients).join(' '),e.symptom,e.strength,e.note,meals[e.meal],e.day,e.at].join(' '));
    return normal(q).split(/\s+/).every(term=>hay.includes(term));
  }
  function delay(e) {
    if(e.reaction!=='yes' || !e.at) return '';
    const minutes=Math.round((new Date(e.at)-new Date(stamp(e)))/60000);
    if(!Number.isFinite(minutes) || minutes<0) return '';
    if(!minutes) return 'direkt';
    return [minutes>=1440 ? Math.floor(minutes/1440)+' T.' : '',
      minutes%1440>=60 ? Math.floor(minutes%1440/60)+' Std.' : '',
      minutes%60 ? minutes%60+' Min.' : ''].filter(Boolean).join(' ')+' später';
  }
  function csv(list) {
    function cell(value) {
      const s=String(value||'');
      return '"'+(/^[\s\u0000-\u001f]*[=\-+@]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"';
    }
    const rows=[['Datum','Uhrzeit','Mahlzeit','Lebensmittel','Zutaten','Reaktion','Reaktionsdatum','Reaktionszeit','Beschwerden','Stärke','Notiz']];
    for (const e of list) {
      const names=e.products.map((p,i)=>p.food || (e.products.length>1?'Produkt '+(i+1):''));
      const ingredients=e.products.map((p,i)=>e.products.length===1 ? p.ingredients :
        (i+1)+'. '+names[i]+': '+(p.ingredients||'–')).join('\n');
      rows.push([e.day,e.time,meals[e.meal],names.join(' | '),ingredients,labels[e.reaction],
        e.at.slice(0,10),e.at.slice(11),e.symptom,e.strength,e.note]);
    }
    return '\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n');
  }
  return {maxProducts,product,filled,title,upgrade,meals,labels,date,time,shift,week,stamp,entry,error,plain,extract,normal,tokens,summary,matches,delay,csv};
})();
if (typeof module!=='undefined') module.exports=Model;
