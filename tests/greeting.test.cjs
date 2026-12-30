const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const sayings=require('../app/src/main/assets/sayings.js');

test('A complete leap year of different two-part sayings, three opening cards',()=>{
  assert.equal(sayings.length,366);
  assert.equal(new Set(sayings.map(s=>s.toLowerCase().replace(/[\p{P}\s|]/gu,''))).size,366);
  for(const s of sayings) {
    assert.equal(s.split('|').length,2);
    assert.ok(s.split('|').every(x=>x && x.trim()===x));
    assert.ok(s.length<160);
  }
  assert.match(sayings[0],/draußen bleiben/);
  assert.match(sayings[1],/Zutatenliste/);
  assert.match(sayings[2],/Ich hab Angst/);
});
test('Every card renders with an accessible way out and an offline scene',()=>{
  const context={document:{title:'Ernährungstagebuch'},Sayings:sayings,esc:s=>s,fmt:s=>s,circle:(action,glyph,label)=>action+label};
  vm.createContext(context);
  for(const file of ['icons','landscape','greeting'])
    vm.runInContext(fs.readFileSync(__dirname+'/../app/src/main/assets/'+file+'.js','utf8'),context);
  for(let n=0;n<sayings.length;n++) {
    const view=context.greetingContent(n,'2027-01-04');
    assert.match(view,/Ernährungstagebuch/);
    assert.equal(view.match(/Gina/g).length,1);
    assert.match(view,/Hallo Gina,/);
    assert.match(view,/du geiler Mensch,/);
    assert.match(view,/merk dir …/);
    assert.match(view,/closeGreeting/);
    const replay=context.greetingContent(n,'2027-01-04',true);
    assert.equal(replay,view.replace('Schließen und zum Tagebuch','Zurück zu den Einstellungen'));
    assert.ok(sayings[n].split('|').every(t=>view.includes(t)));
    assert.doesNotMatch(view,/NaN|undefined|<script|<image/);
  }
});
