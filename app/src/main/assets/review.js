let crop=null;
function receiveScan(scan) {
  const prior=review;
  const suggestion=IngredientScan.suggest(scan);
  review={...suggestion,file:scan.file,existing:product().photos.includes(scan.file)};
  if(scan.cropped && crop && crop.file===scan.file) review.box=crop.box.slice();
  crop=null;
  if(prior && prior.file===scan.file) {
    // At most one undo level. An unsuccessful read must never erase manual edits.
    const {previous,...old}=prior;
    review.previous=old;
    if(!review.text) {
      review.text=prior.text;
      review.uncertain=prior.uncertain;
      review.failedCrop=true;
    }
  }
  showReview();
  persist();
}
function showReview() {
  const r=review, hasText=!!product().ingredients.trim();
  const hints=[];
  if(r.failedCrop) hints.push('Im Ausschnitt war keine Liste lesbar. Dein vorheriger Text bleibt stehen.');
  else if(!r.text) hints.push('Keine sichere Zutatenliste gefunden. Wähle einen Ausschnitt oder tippe die Zutaten ein.');
  else if(!r.marked) hints.push('Die Überschrift fehlt. Vergleiche den Vorschlag mit dem Etikett.');
  if(r.uncertain.length) hints.push('Bitte am Foto prüfen und bei Bedarf ergänzen: '+r.uncertain.join(', ')+'.');
  if(r.disagreement) hints.push('Die beiden Lesungen weichen voneinander ab. Prüfe den Text bitte genau.');
  if(r.trace) hints.push('Auf dem Etikett steht ein Spurenhinweis. Er wird nicht als Zutat eingetragen.');
  if(!hints.length) hints.push('Prüfe die Liste am Etikett und korrigiere Lesefehler direkt im Feld.');
  overlay(`<section class="review-page" role="dialog" aria-modal="true" aria-labelledby="review-title">
    <div class="review-top">${circle('rejectScan','x','Scan verwerfen','','white')}
      <div><small>${esc(productLabel(productIndex))}</small><h2 id="review-title">Zutaten prüfen</h2></div></div>
    <div class="review-content">
      <div class="scan-picture">
        ${button('crop',`<img src="photo/${esc(r.file)}" alt="Etikett ansehen und Ausschnitt wählen">`,'review-img')}
      </div>
      ${button('crop',cropIcon()+'Ausschnitt wählen','secondary')}
      <div class="review-hints ${(!r.text || r.uncertain.length || !r.marked || r.disagreement || r.failedCrop)?'attention':''}">
        ${hints.map(h=>`<small>${esc(h)}</small>`).join('')}</div>
      ${field('Nur die Zutaten',`<textarea id="suggestion" maxlength="16000" rows="4" placeholder="Zutaten von Hand eingeben">${esc(r.text)}</textarea>`)}
      ${r.previous?button('undoCrop','Vorherigen Text wiederherstellen','link'):''}
      ${hasText?field('Vorhandener Zutatentext',`<select id="scanMode">
         <option value="append" ${!r.existing?'selected':''}>Neue Zutaten anhängen</option>
         <option value="replace" ${r.existing?'selected':''}>Bisherigen Text ersetzen</option></select>`):''}
    </div>
    <div class="review-bottom">${!r.existing?button('photoOnly','Nur Foto','secondary'):''}
      ${button('acceptScan',icon('check',19)+'Übernehmen','primary')}</div>
    </section>`,'review');

  const confirm=document.querySelector('[data-action=acceptScan]');
  confirm.disabled=!r.text.trim();
  $('suggestion').addEventListener('input',event=>{
    r.text=event.target.value;
    confirm.disabled=!r.text.trim();
    clearTimeout(saveTimer);
    saveTimer=setTimeout(persist,350);
  });
}
function closeReview() {
  review=null; crop=null; dismiss(); persist();
}
function acceptReview(photoOnly) {
  const p=product();
  if(!photoOnly) {
    const text=$('suggestion').value.trim();
    if(!text) return notice('Trage zuerst die Zutaten ein.');
    const append=$('scanMode') && $('scanMode').value==='append';
    const newText=append ? [p.ingredients.trim(),text].filter(Boolean).join('\n') : text;
    if(newText.length>16000) return notice('Bitte kürze die Liste oder lege ein weiteres Lebensmittel an.');
    p.ingredients=newText;
  }
  if(!review.existing) p.photos.push(review.file);
  closeReview();
  renderProduct();
  $('ingredients').scrollIntoView({block:'center'});
}
const cropIcon=()=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3v13q0 2 2 2h13M3 6h13q2 0 2 2v13"/></svg>';
function closeCrop() {
  crop=null;
  if(review) showReview();
  else dismiss();
}
function cropImage(file) {
  crop={file,box:review && review.box ? review.box.slice() : [.07,.22,.93,.78]};
  overlay(`<section class="review-page cropping" role="dialog" aria-modal="true">
    <div class="review-top">${circle('cropBack','back','Zurück','','white')}<h2>Zutaten eingrenzen</h2></div>
    <div class="review-content">
      <p>Ziehe die Ecken um die Zutatenliste. In der Mitte kannst Du den Rahmen verschieben.</p>
      <div class="crop-holder"><div id="cropTarget">
        <img draggable="false" alt="Zutatenbereich auswählen" src="photo/${esc(file)}">
        <div id="cropBox">${['tl','tr','bl','br'].map(c=>`<i data-edge="${c}" class="${c}"></i>`).join('')}</div>
      </div></div>
    </div>
    <div class="review-bottom">${button('readCrop',cropIcon()+'Ausschnitt lesen','primary')}</div>
  </section>`,'review');
  const target=$('cropTarget'), box=$('cropBox');
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  function paint() {
    const [l,t,r,b]=crop.box;
    Object.assign(box.style,{left:l*100+'%',top:t*100+'%',width:(r-l)*100+'%',height:(b-t)*100+'%'});
  }
  const point=ev=>{
    const rect=target.getBoundingClientRect();
    return [clamp((ev.clientX-rect.left)/rect.width,0,1),clamp((ev.clientY-rect.top)/rect.height,0,1)];
  };
  let drag=null;
  target.onpointerdown=ev=>{
    if(drag) return;
    ev.preventDefault();
    target.setPointerCapture(ev.pointerId);
    drag={id:ev.pointerId,edge:ev.target.dataset.edge || (ev.target===box?'move':'draw'),start:point(ev),old:crop.box.slice()};
  };
  target.onpointermove=ev=>{
    if(!drag || drag.id!==ev.pointerId || !crop) return;
    const [x,y]=point(ev), [sx,sy]=drag.start, [l,t,r,b]=drag.old;
    const edge=drag.edge;
    if(edge==='move') {
      const dx=clamp(x-sx,-l,1-r), dy=clamp(y-sy,-t,1-b);
      crop.box=[l+dx,t+dy,r+dx,b+dy];
    } else if(edge==='draw') {
      if(Math.abs(x-sx)>=.08 && Math.abs(y-sy)>=.04)
        crop.box=[Math.min(sx,x),Math.min(sy,y),Math.max(x,sx),Math.max(y,sy)];
    } else {
      crop.box=[edge.includes('l')?clamp(x,0,r-.08):l,edge.includes('t')?clamp(y,0,b-.04):t,
        edge.includes('r')?clamp(x,l+.08,1):r,edge.includes('b')?clamp(y,t+.04,1):b];
    }
    paint();
  };
  target.onlostpointercapture=target.onpointerup=target.onpointercancel=()=>{drag=null;};
  paint();
}
function readCrop() {
  if(!crop || busy || !persist()) return;
  busy=true;
  overlay('<div class="loading">Ausschnitt wird gelesen …</div>');
  Diary.readCrop(crop.file,...crop.box);
}
