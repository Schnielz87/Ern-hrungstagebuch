// A meal has one time and reaction. Each tab owns its text and photographs.
let productIndex=0, review=null;
const product=()=>current.products[productIndex];
function productLabel(i) {
  const name=current.products[i].food.trim();
  return name || 'Produkt '+(i+1);
}
function tabs() {
  const el=$('productTabs');
  el.classList.toggle('three',current.products.length===3);
  el.innerHTML=current.products.map((p,i)=>
    `<button type="button" role="tab" data-action="product" data-value="${i}"
    aria-selected="${i===productIndex}" aria-controls="productBody" aria-label="${esc(productLabel(i))}">
    <span>${esc(productLabel(i))}</span>${p.photos.length?icon('camera',15):''}</button>`).join('');
  const chosen=el.children[productIndex];
  const edge=chosen.offsetLeft;
  if(edge<el.scrollLeft) el.scrollLeft=edge;
  if(edge+chosen.offsetWidth>el.scrollLeft+el.clientWidth) el.scrollLeft=edge+chosen.offsetWidth-el.clientWidth;
}
function renderProduct() {
  const p=product();
  $('productBody').innerHTML=`
    <div class="name-field">${field('Name des Lebensmittels',input('food','text',p.food,'z. B. Brötchen oder Haferflocken',300))}
      ${current.products.length>1 ? circle('removeProduct','trash','Lebensmittel entfernen','','drop-product'):''}
    </div>
    <div class="photo-actions">
      ${button('camera',icon('camera',19)+'Foto machen','primary')}
      ${button('gallery',icon('gallery',19)+'Bild wählen','secondary')}
    </div>
    <small>Fotografiere nur die Zutatenliste, möglichst nah und gerade.</small>
    <div id="pictures"></div>
    ${field('Zutaten',`<textarea id="ingredients" data-field="ingredients" rows="3" maxlength="16000" placeholder="Scannen oder von Hand eintragen">${esc(p.ingredients)}</textarea>`)}
    ${button('addProduct',icon('plus',18)+'Weiteres Lebensmittel','more-product')}`;
  $('pictures').innerHTML=p.photos.map((f,i)=>`<div>
    ${button('zoom',`<img src="photo/${esc(f)}" alt="Zutatenfoto ${i+1}">`,'thumb','Foto ansehen und erneut lesen',i)}
    ${circle('remove','x','Foto entfernen',i,'remove')}</div>`).join('');
  $('pictures').hidden=!p.photos.length;
  tabs();
}
function selectProduct(index) {
  if(!current.products[index]) return;
  productIndex=index;
  renderProduct();
  persist();
  $('products').scrollIntoView({block:'nearest'});
}
function newProduct() {
  const empty=current.products.findIndex(p=>!M.filled(p));
  if(empty!==-1) {
    selectProduct(empty);
    return notice('Hier kannst Du das nächste Lebensmittel eintragen oder scannen.');
  }
  if(current.products.length>=M.maxProducts) return notice('Bitte lege für weitere Lebensmittel einen neuen Eintrag an.');
  current.products.push(M.product());
  selectProduct(current.products.length-1);
  $('products').scrollIntoView({block:'start'});
}
function askProduct() {
  if(current.products.length<=1) return;
  if(!M.filled(product())) return removeProduct();
  overlay(`<section class="confirm card pad" role="alertdialog">
     <h2>Lebensmittel entfernen?</h2>
     <p>„${esc(productLabel(productIndex))}“ wird zusammen mit seinen Zutaten und Fotos aus dieser Mahlzeit entfernt.</p>
     ${button('dropProduct','Entfernen','primary warn')}
     ${button('dismiss','Abbrechen','secondary')}</section>`);
}
function removeProduct() {
  if(current.products.length<=1) return;
  dismiss();
  current.products.splice(productIndex,1);
  selectProduct(Math.min(productIndex,current.products.length-1));
}
function zoomPhoto(i) {
  const file=product().photos[i];
  overlay(circle('dismiss','x','Schließen','','white')+`<img alt="Zutatenliste" src="photo/${esc(file)}">`+
    button('rescan','Ausschnitt erneut lesen','primary read-again','',i),'zoom');
}
function productAction(a,val) {
  switch(a) {
    case 'product': selectProduct(+val); break;
    case 'addProduct': newProduct(); break;
    case 'removeProduct': askProduct(); break;
    case 'dropProduct': removeProduct(); break;
    case 'zoom': zoomPhoto(+val); break;
    case 'remove':
      product().photos.splice(+val,1); renderProduct(); persist();
      notice('Foto entfernt. Der Zutatentext bleibt bearbeitbar.'); break;
    case 'rescan': cropImage(product().photos[+val]); break;
    case 'crop': cropImage(review.file); break;
    case 'cropBack': closeCrop(); break;
    case 'readCrop': readCrop(); break;
    case 'undoCrop':
      review=review.previous; showReview(); persist(); break;
    case 'rejectScan': closeReview(); break;
    case 'acceptScan': acceptReview(false); break;
    case 'photoOnly': acceptReview(true); break;
  }
}
