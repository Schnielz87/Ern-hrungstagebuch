const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../app/src/main/assets/model.js');

test('An unheaded soft drink label drops storage instructions and flags a broken word',()=>{
  const r=M.extract('ERFRISCHUNGSGETRÄNK\n330 ml\nWasser, Zucker, Kohlensäure,\nFarbstoff mnes Aroma: Koffein.\nlagern. Nach dem Öffnen innerhalb\nVon 1 Tag konsumièr Bitte Dose\nPfand 0,25 €');
  assert.equal(r.text,'Wasser, Zucker, Kohlensäure, Aroma: Koffein');
  assert.equal(r.marked,false);
  assert.match(r.uncertain.join(' '),/mnes/);
  assert.ok(!r.text.includes('E 150'));
});
test('Reject marketing, contact, nutritional values and non-ingredient lists even without a heading',()=>{
  for(const s of ['Kühl und trocken lagern. Nach dem Öffnen verbrauchen.',
    'Super lecker, fruchtig, gut', 'Brennwert 112 kcal\nFett 10 g\nSalz 1 g', 'Musterstraße 5, Berlin, DE',
    'Frisch genießen! 0,5 l','Ein Produkt von uns','Zutaten: Nährwerte je 100 g',
    'Kalorien: 20, Fett 0, Kohlenhydrate 4, davon Zucker 4, Eiweiß 0, Salz 0,1',
    'Zutaten: Bitte Dose recyceln','Dose, Flasche, Kiste','Nach dem Öffnen im Kühlschrank aufbewahren.']) {
    assert.equal(M.extract(s).text,'',s);
  }
});
test('Preserve German decimals, additive numbers, parentheses and legitimate ingredients',()=>{
  const text='DE • ZUTATEN: Weizenmehl, 15,5 % Butter (Sahne, Salz),\nHefe, Emulgator: E 471, natürliches Aroma. Kühl und trocken lagern.';
  assert.equal(M.extract(text).text,'Weizenmehl, 15,5 % Butter (Sahne, Salz), Hefe, Emulgator: E 471, natürliches Aroma');
  assert.equal(M.extract('Inhaltsstoffe: Wasser, Farbstoff E150d, Aroma: Koffein. Nach dem Öffnen ...').text,'Wasser, Farbstoff E150d, Aroma: Koffein');
  assert.equal(M.extract('Butter\nZutaten: Rahm (MILCH). Bei +8 °C aufbewahren.').text,'Rahm (MILCH)');
  assert.equal(M.extract('Zutaten: Erdbeeren 55 %, Zucker, Geliermittel: Pektin, Zitronensaft. Hergestellt aus 55 g Früchten je 100 g.').text,'Erdbeeren 55 %, Zucker, Geliermittel: Pektin, Zitronensaft');
  assert.equal(M.extract('Müsli Zutaten: Haferflocken, Salz\nIngredients: oats, salt').text,'Haferflocken, Salz');
});
test('Separate traces from ingredients and handle common label boundaries',()=>{
  const r=M.extract('Zutaten: Wasser, Salz. Kann Spuren von Nüssen und Senf enthalten.');
  assert.equal(r.text,'Wasser, Salz');
  assert.equal(r.trace,true);
  for (const x of ['kühl lagern','Nach dem Offnen verbrauchen','Aufbewahrung','MHD: Januar',
    'Durchschnittliche Nährwerte', 'Nahrwerttabelle', 'Bitte Dose entsorgen',
    'Nettofüllmenge: 330 ml', 'www.test.invalid', 'Mindestens haltbar bis Ende',
    'Recycling', 'Verpackung', 'EAN 1234567890123', 'Hergestellt für Test GmbH',
    'Nährwertangaben je 100 g', 'Allergene: siehe Hervorhebung', 'Zubereitung laut Packung']) {
    assert.equal(M.extract('Zutaten: Milch, Zucker\n'+x).text,'Milch, Zucker',x);
  }
});
test('A fallback needs evidence of food, never the full OCR text',()=>{
  assert.equal(M.extract('Tradition seit 1990\nWeizenmehl, Wasser, Hefe, Salz\nUnser Bäcker').text,'Weizenmehl, Wasser, Hefe, Salz');
  assert.equal(M.extract('Sahne').text,'Sahne');
  assert.equal(M.extract('Salz\nPfeffer').text,'Salz, Pfeffer');
  assert.equal(M.extract('Zutaten\nZucker, Wasser, Salz\nEnergie 820 kJ').text,'Zucker, Wasser, Salz');
});
test('Three products, independent photos, single reaction and searchable ingredients per meal',()=>{
  const e=M.entry('2026-12-28',0);
  e.products=[
    {food:'Brötchen',ingredients:'Weizenmehl, Wasser, Salz',photos:['bread.jpg']},
    {food:'Butter',ingredients:'Rahm, Salz',photos:['butter.jpg']},
    {food:'Marmelade',ingredients:'Erdbeeren, Zucker',photos:['jam.jpg']},
    M.product()
  ];
  e.reaction='yes'; e.symptom='Juckreiz'; e.at='2026-12-29T04:30';
  const stored=M.plain(e);
  assert.equal(stored.products.length,3);
  assert.equal(M.error(stored),'');
  assert.ok(M.matches(stored,'Zucker Sahne','all')===false);
  assert.ok(M.matches(stored,'Butter Erdbeeren','yes'));
  assert.ok(M.matches(stored,'','all','rahm'));
  assert.equal(M.summary([stored]).find(s=>s.key==='salz').yes,1);
  assert.equal(M.summary([stored]).find(s=>s.key==='erdbeeren').yes,1);
  assert.equal(M.summary([stored]).length,9);
  const csv=M.csv([stored]);
  assert.match(csv,/Brötchen.*Weizenmehl/);
  assert.match(csv,/Butter.*Rahm/);
  assert.match(csv,/Marmelade.*Erdbeeren/);
  assert.equal(csv.match(/"Ja"/g).length,1);
  assert.deepEqual(M.upgrade(JSON.parse(JSON.stringify(stored))).products,stored.products);
});
test('Version 1.0 entry and draft keep every photo, manual correction and timestamp',()=>{
  const old={id:'legacy1234',day:'2026-12-28',time:'08:03',meal:0,food:'Mein Brot',ingredients:'Hefe, Salz',
    photos:['a.jpg','b.jpg'],reaction:'yes',at:'2026-12-28T08:30',symptom:'Rötung',strength:'Mittel',note:'Notiz'};
  const e=M.upgrade(old);
  assert.deepEqual(e.products,[{food:old.food,ingredients:old.ingredients,photos:old.photos}]);
  assert.equal(M.plain(e).at,old.at);
  assert.equal(M.upgrade(e).products.length,1);
  e.products[0].photos.pop();
  assert.equal(old.photos.length,2);
  assert.ok(M.error(M.entry('2026-12-29',1)));
});

test('Prefer the German label and separate incomplete or adjacent lines',()=>{
  assert.equal(M.extract('Ingredients: wheat flour, salt.\nZutaten: Weizenmehl, Salz\nIngrédients: farine, sel.').text,'Weizenmehl, Salz');
  assert.equal(M.extract('Zutalen: Wasser, Zucker, Kohlensäure\nNährwerte je 100 ml').text,'Wasser, Zucker, Kohlensäure');
  assert.equal(M.extract('Zutaten: Wasser, Zucker\nKohlensäure, Aroma.').text,'Wasser, Zucker, Kohlensäure, Aroma');
  assert.equal(M.extract('Zutaten: Erdbeeren, Zucker, Geliermittel: Pektin Zucker 52 g').text,'Erdbeeren, Zucker, Geliermittel: Pektin');
  assert.equal(M.extract('Zutaten: Wasser, Zucker, Farbstoff mnes, Aroma\nUnter Schutzatmosphäre verpackt').text,'Wasser, Zucker, Aroma');
  assert.equal(M.extract('Zutaten: Weizenmehl, Hefe, Salz Kann auch Sesam enthalten.').text,'Weizenmehl, Hefe, Salz');
  assert.equal(M.extract('Unsere Zutaten aus kontrolliertem Anbau').text,'');
  assert.equal(M.extract('Beste Wahl, Wasser, Zucker, Salz\nFRISCH').text,'Wasser, Zucker, Salz');
});
test('Use a more legible second reading without inventing or mixing ingredients',()=>{
  const {suggest}=require('../app/src/main/assets/ingredients.js');
  const result=suggest({text:'Zutaten: Butter, SaIz.',low:['SaIz.'],alternate:{text:'Zutaten: Butter, Salz.'}});
  assert.equal(result.text,'Butter, Salz');
  assert.equal(result.disagreement,true);
  assert.deepEqual(result.uncertain,[]);
  assert.deepEqual(suggest({text:'Zutaten: Wasser, Koffein',low:['Koffein.']}).uncertain,['Koffein']);
  assert.equal(suggest({text:'Pfand',alternate:{text:'Energie 220 kJ'}}).text,'');
  assert.equal(suggest({text:'Kann Spuren von Nüssen enthalten',alternate:{text:'Zutaten: Salz.'}}).trace,true);
});
