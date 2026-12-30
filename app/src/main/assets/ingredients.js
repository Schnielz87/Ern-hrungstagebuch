/* Keep packaging copy out of the diary. Never infer an ingredient from the brand
   or silently replace a doubtful name with a dictionary guess. */
const IngredientScan = (() => {
  const german = /(?:zu[\s-]*ta[\s-]*[tl][e3]n(?:l[i1]ste|verzeichn[i1]s)?|inh[aä]ltsstoffe)/i;
  const heading = pattern=>new RegExp('(?:^|[^a-zäöüß])(?:'+pattern+')\\b\\s*[:.\\-–]?\\s*','i');
  const germanMarker=heading(german.source);
  const marker=heading(german.source+'|ingredients|ingrédients|ingredienti|ingrediënten|ingredientes|składniki');
  const trace = /(?:kann\s+(?:auch\s+)?(?:geringe\s+)?spuren|spuren\s+(?:von|anderer)|may contain|peut contenir|eventuelle spuren|kann.{1,55}enthalten\b)/i;
  const boundaries = [
    /(?:durchschnittliche[rn]?\s+)?(?:n[äa]hr[- ]?(?:wert|stoff)(?:e|angaben|information(?:en)?|deklaration|tabelle|übersicht)?\b|nutrition(?:al)?\s+(?:facts|values|information)|valeurs? nutritionnelles?|nährinformation\w*|brennwert\b|energie\s*(?:[0-9:(]|je\b|pro\b)|(?:fett|salz|zucker|eiwei[ßs]|ballaststoffe|kohlenhydrate)\s*[:=]?\s*[\d.,]+\s*(?:k?g|mg)\b|kalorien\b|davon\s+(?:gesättigt|zucker)|(?:je|pro|per|pour)\s*100\s*(?:g|ml)\b|[0-9.,]+\s*k(?:j|cal)\b)/i,
    /(?:lager(?:ung|hinweis\w*|bedingungen|n|fähig)?\b|aufbewahr\w*|(?:vor|nach)\s+(?:dem\s+)?[öo0]ffn\w*|angebrochen\w*\s+|nach anbruch|nach gebrauch|ungeöffnet\b|(?:bitte\s+)?(?:k[üu]hl(?!mittel)|gekühlt|ungekühlt|trocken\s+(?:und|lagern)|vor\s+(?:licht|wärme|hitze|sonne|direkter)|bei\s*[+\-]?\s*\d{1,2}\s*°)|innerhalb\s+(?:von\s+)?\d+|von\s+\d+\s+tagen?\b|an\s+einem\s+(?:kühlen|trockenen)|lichtgeschützt\b|schnell\s+verbrauchen|alsbald\b|haltbarkeit\b|mind(?:estens|\.)\s*haltbar|haltbar\s+bis|mhd\b|zu verbrauchen|best before|store in|keep (?:cool|refrigerated)|once opened)/i,
    /(?:pfand\w*|einweg\w*|mehrweg\w*|recyc\w*|verpackung\w*|entsorg\w*|bitte\b|dose\s+(?:nach|vor|zur|in|am|nicht|öffnen)|(?:dose|flasche|deckel)\s*$|netto(?:inhalt|gewicht|f[üu]llmenge)?\b|f[üu]llmenge|hergestellt\s+aus|mindestens\s+\d+\s*(?:g|ml)\b|(?:unter\s+)?schutzatmosphäre|verpackt\b|einmal\s+geöffnet|vor\s+(?:gebrauch|verzehr)|gut\s+schütteln|zu\s+konsumieren|verzehren\b|konsumier\w*|serviervorschlag|servierempfehlung|zubereit\w*|verzehr(?:empfehlung|hinweis)|hergestellt\b|herstellung\b|hersteller\b|produziert\b|produktion\b|abgef[üu]llt\b|vertrieb\b|importeur\b|inverkehrbringer|kontakt\b|kundenservice\b|telefon\b|hochwertig\w*|mehr (?:unter|erfahren)|www\.|https?:|[a-z0-9_.+\-]+@|ean\b|barcode\b|\d{8,}|(?:chargen|los)(?:nummer|nr\.?)|artikelnummer|herkunft\b|gmbh\b)/i,
    /(?:kann\s+(?:auch\s+)?(?:[a-zäöüß]+\s+){0,3}spuren\b|spuren\s+von\b|may contain|peut contenir|allergen(?:e|hinweis|information|kennzeichnung)?\b|enth[äa]lt\s+(?:koffein|eine?\s+phenylalaninquelle)|erh[öo]hter\s+koffeingehalt|f[üu]r kinder\b|nicht\s+empfohlen|nicht\s+geeignet|hinweis\b|achtung\b|wichtig\b|kann\s+(?:auch\s+)?(?:[a-zäöüß]+\s+){1,6}enthalten\b|kann bei\b|siehe\b|enthält\s+eine?\s+quelle|enthält\s+von\s+natur|enthält\s+keine?\b|ohne (?:zusatz|konservierungsstoffe|farbstoffe)\b|mit s[üu][ßs]ungsmittel|glutenfrei\b|laktosefrei\b|vegan\b|vegetarisch\b|rezeptur\b|(?:unsere?|jetzt|neu)\b)/i
  ];
  // Positive evidence for a cropped label without an ingredient heading.
  const food = /^(?:(?:bio|frische[rns]?|natürliche[sr]?|pasteurisierte[rns]?|pflanzliche[sr]?|geröstete[rns]?|getrocknete[rns]?)\s*[- ]?\s*)?(?:[a-zäöüßé-]*(?:wasser|zucker|mehl|malz|milch|rahm|sahne|molke|butter|fett|salz|stärke|sirup|öl|saft|konzentrat|säure|aroma|püree|flocken|pulver|extrakt|protein|eiweiss|eiweiß|essig|beeren|kerne|nüsse|käse|früchte|gewürze|fleisch|bohnen|mark|hefe|schokolade|kakao|joghurt|honig)|süßungsmittel|farbstoff|emulgator|geliermittel|säuerungsmittel|backtriebmittel|konservierungsstoff|antioxidationsmittel|verdickungsmittel|stabilisator|koffein|kohlensäure|pektin|pfeffer|weizen|roggen|hafer|gerste|dinkel|mais|reis|soja|mandeln|senf|sesam|apfel|äpfel|erdbeere|tomaten|kartoffeln|eier|ei|vanille|sahne|salz|vollkorn|knoblauch|zwiebel[n]?|butterreinfett|dextrose|glukose|glucose|fruktose|fructose|water|sugar|milk|salt|flour|cream|e\s*\d{3,4}[a-z]?)(?:$|[\s:().,;])/i;
  const known = x=>food.test(x.trim().replace(/^\s*\d+(?:[.,]\d+)?\s*%\s*/, ''));
  const elements = x=>x.split(/,(?!\d)|;|•/).map(x=>x.trim()).filter(Boolean);
  function truncate(text) {
    let end=text.length;
    for(const boundary of boundaries) {
      const match = new RegExp('(?:^|[^a-zäöüß])('+boundary.source+')','im').exec(text);
      if(match) end=Math.min(end,match.index+match[0].length-match[1].length);
    }
    const next=marker.exec(text);
    if(next) end=Math.min(end,next.index);
    return text.slice(0,end);
  }
  function extract(raw, low=[]) {
    const uncertain=[];
    const prepared=String(raw||'').slice(0,32000).normalize('NFC').replace(/\r/g,'')
      .replace(/([a-zäöüß])[-\u00ad]\s*\n\s*([a-zäöüß])/gi,'$1$2')
      .replace(/\u00ad/g,'').replace(/[ \t]+/g,' ').replace(/^[ \t]+|[ \t]+$/gm,'').trim();
    const header=germanMarker.exec(prepared) || marker.exec(prepared);
    let source=prepared.slice(header ? header.index+header[0].length : 0);
    const hasTrace=trace.test(source);
    // Without a heading, first find a plausible list. Never return the entire photograph.
    if(!header) {
      const lines=source.split('\n');
      let first=-1;
      for(let i=0;i<lines.length;i++) {
        const line=truncate(lines[i]).trim();
        if(!line) continue;
        const parts=elements(line);
        const j=parts.findIndex(known);
        if(j<0) continue;
        if(j===0 || parts.filter(known).length>=2) {
          first=i;
          if(j>0) lines[i]=parts.slice(j).join(', ');
          break;
        }
      }
      source=first===-1?'':lines.slice(first).join('\n');
    }
    source=truncate(source);
    const lines=[];
    for(const line of source.split('\n')) {
      let x=line.trim();
      if(!x) { if(lines.length && !/[,;(]$/.test(lines[lines.length-1])) break; continue; }
      if(/^(?:[0-9]{2,}\s*(?:g|ml|l|cl)|(?:DE|FR|EN|IT|NL)|[0-9]{4,}\b|[^\wäöüß]*)$/i.test(x)) break;
      if(/(?:straße|strasse|str\.|platz|weg)\s*\d+\b|^\d{5}\s|[€©®]|[a-z0-9.-]+\.(?:de|com|net|at|ch)\b/i.test(x)) break;
      if(/^(?:fett|salz|zucker|eiwei[ßs]|ballaststoffe|kohlenhydrate)\s*[:=]?\s*[\d.,]+\s*(?:k?g|mg|kj|kcal)\b/i.test(x)) break;
      if(/^(?:aus (?:der|dem|unser|kontrolliert)|für (?:die|den|das|dich)|wir |mit liebe |genie[ßs]|das beste |made in |seit \d|hochwertig|unser|jetzt |ein produkt |vegan\b)/i.test(x)) break;
      if(lines.length) {
        const prev=lines[lines.length-1];
        if(/[.!?]$/.test(prev) && !/\b(?:z\.? ?B|mind|ca|bzw|max)\.$/i.test(prev)) break;
        if(!/[,;:(]$/.test(prev) && !/^[,;)]/.test(x)) {
          const last=elements(prev).pop() || '';
          if(known(x) && known(last) && !/(?:farbstoff|mittel|emulgator|stabilisator|aroma|natürliches?|pflanzliches?)$/i.test(last))
            lines[lines.length-1]+=',';
          else if(!known(x) && !/[,;()%]/.test(x) && !/(?:farbstoff|mittel|emulgator|aroma|natürliches?|pflanzliches?|aus|von|und|mit)$/i.test(prev)) break;
        }
      }
      lines.push(x);
    }
    let text=lines.join(' ').replace(/\s+([,;)])/g,'$1').replace(/\s*([,;])\s*(?!\d)/g,'$1 ')
      .replace(/\s+/g,' ').replace(/^[\s,;:•.-]+|[\s,;:•.-]+$/g,'');
    // End after a complete sentence. Protect decimal points and common abbreviations.
    text=text.replace(/\b(z\.\s?B|ca|mind|max|bzw|inkl|getr)\./gi,m=>m.replace(/\./g,'\u0001'))
      .split(/[.!?](?=\s|$)/)[0].replace(/\u0001/g,'.').trim();
    // Discard illegible additive fragments instead of assigning a guessed E-number.
    text=text.replace(/(?:^|[,;]\s*)((?:farbstoff|emulgator|säuerungsmittel|konservierungsstoff)\s*:?\s*[bcdfghjklmnpqrstvwxyz]{2,}[aeiou]?[bcdfghjklmnpqrstvwxyz]?)\s+(?=(?:aroma|koffein|säuerungsmittel|zucker|wasser|salz|emulgator)\b)/gi,
      (all,fragment,at)=>{uncertain.push(fragment);return at?', ':'';});
    text=text.replace(/(?:^|[,;]\s*)((?:farbstoff|emulgator|säuerungsmittel|konservierungsstoff)\s*:?\s*[bcdfghjklmnpqrstvwxyz]{2,}[aeiou]?[bcdfghjklmnpqrstvwxyz]?)\s*(?=[,;]|$)/gi,
      (all,fragment)=>{uncertain.push(fragment);return '';});
    text=text.replace(/^[,;\s]+|[,;\s]+$/g, '').trim();
    if(/^(?:sind|unser|werden|machen|aus kontrolliert|für dich)\b/i.test(text) ||
       (elements(text).length===1 && text.split(/\s+/).length>9 && !/[()%:]/.test(text))) text='';
    if(!/[a-zäöüß]{2}/i.test(text) || (!header && !elements(text).some(known))) text='';
    if(!header && elements(text).length===1 && !/^[\wäöüßé%-]+(?:\s*\([^)]*\))?(?:\s*\d+(?:[.,]\d+)?\s*%)?$/i.test(text))
      text='';
    if(/(?:\d+\s*(?:kcal|kj)|https?:|www\.)/i.test(text)) text='';
    for(const word of low) {
      const w=String(word).trim().replace(/^[,.:(]+|[,.:)]+$/g,'');
      if(w.length>1 && text.includes(w)) uncertain.push(w);
    }
    if(text.length>16000) { text=''; uncertain.push('Sehr viel Text'); }
    return {text,marked:!!header,uncertain:[...new Set(uncertain)].slice(0,6),trace:hasTrace};
  }
  // Compare whole readings. Combining individual words across passes could create
  // an ingredient that never occurred on the label.
  function suggest(scan) {
    const a=extract(scan.text,scan.low);
    if(!scan.alternate) return a;
    const b=extract(scan.alternate.text,scan.alternate.low);
    if(!b.text || !a.text) {
      const result=a.text?a:b.text?b:a;
      result.trace=a.trace || b.trace;
      if(!result.text) result.uncertain=[...new Set([...a.uncertain,...b.uncertain])].slice(0,6);
      return result;
    }
    const rank=x=>(x.marked?8:0)+Math.min(5,elements(x.text).length)-Math.min(5,x.uncertain.length)*2;
    const result=rank(b)>rank(a)?b:a;
    result.trace=a.trace || b.trace;
    const compact=x=>x.toLowerCase().replace(/[\s,;.]/g,'');
    result.disagreement=compact(a.text)!==compact(b.text);
    return result;
  }
  return {extract,suggest};
})();
if(typeof module!=='undefined') module.exports=IngredientScan;
