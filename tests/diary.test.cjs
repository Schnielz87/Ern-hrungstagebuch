const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../app/src/main/assets/model.js');

test('Monday through Sunday across the year and DST boundaries', () => {
  assert.deepEqual(M.week('2027-01-02'), ['2026-12-28','2026-12-29','2026-12-30',
    '2026-12-31','2027-01-01','2027-01-02','2027-01-03']);
  assert.equal(M.shift('2026-03-29',1),'2026-03-30');
  assert.equal(M.shift('2026-10-25',1),'2026-10-26');
});

test('All four meals accept manual entries or pictures alone', () => {
  assert.equal(M.meals.length,4);
  M.meals.forEach((name,meal)=>{
    const row = M.entry('2026-12-28',meal);
    assert.ok(M.error(row));
    assert.equal(row.reaction,'open');
    row.products[0].food='Apfel';
    assert.equal(M.error(row),'');
    row.products[0].food='';
    row.products[0].photos=['label.jpg'];
    assert.equal(M.error(row),'');
  });
});

test('OCR separates trace warnings, German decimals and broken lines from nutrition facts',()=>{
  const text='Müsli\nZUTATEN: Hafer-\nflocken, 1,5 % MILCH, Äpfel.\nKann Spuren von Nüssen enthalten.\nDurchschnittliche Nährwerte je 100 g';
  assert.deepEqual(M.extract(text),{marked:true,text:'Haferflocken, 1,5 % MILCH, Äpfel',trace:true,uncertain:[]});
  assert.equal(M.extract('Salz\nPfeffer').text,'Salz, Pfeffer');
  assert.equal(M.extract('Zutaten: \nNährwerte: 123').text,'');
});

test('Prior reactions rejected, overnight time differences, clearing old symptoms',()=>{
  const row=Object.assign(M.entry('2026-12-28',2),{time:'20:45',products:[{...M.product(),food:'Brot'}],reaction:'yes',
    at:'2026-12-29T02:10',symptom:'Rötung',strength:'Leicht'});
  assert.equal(M.delay(row),'5 Std. 25 Min. später');
  assert.equal(M.error(row),'');
  row.at='2026-12-28T19:00';
  assert.ok(M.error(row));
  row.reaction='no';
  for(const key of ['at','symptom','strength']) assert.equal(M.plain(row)[key],'');
});

test('Search is case and accent insensitive, one hit per entry and no pending votes',()=>{
  const x = Object.assign(M.entry('2026-12-28',0),{products:[{...M.product(),food:'Müsli',ingredients:'Milch, MILCH, Äpfel'}],reaction:'yes',symptom:'Rötung'});
  const list=[x,{...x,reaction:'open'},{...x,reaction:'no'}];
  assert.ok(M.matches(x,'musli MILCH rotung','yes'));
  assert.ok(!M.matches(x,'','no'));
  assert.ok(!M.matches(x,'','all','ei'));
  assert.deepEqual(M.summary(list).find(s=>s.key==='milch'),{key:'milch',word:'Milch',yes:1,no:1});
  assert.equal(M.summary([{...x,reaction:'open'}]).length,0);
});

test('CSV preserves special characters and avoids formula execution',()=>{
  const row=Object.assign(M.entry('2026-12-28',0),{products:[{...M.product(),food:' =A1'}],note:'"Hallo";\nTest'});
  const text=M.csv([row]);
  assert.ok(text.includes("\"' =A1\""));
  assert.ok(text.includes('"""Hallo"";\nTest"'));
  assert.ok(text.startsWith('\uFEFF'));
});
