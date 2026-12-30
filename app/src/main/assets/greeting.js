'use strict';
const diaryOwner='Gina';
const diaryHello='Hallo '+diaryOwner;
let lastGreetingDay='', previousFocus=null;
function closeGreeting() {
  const panel=$('greeting');
  panel.hidden=true;
  panel.innerHTML='';
  document.body.classList.remove('show-greeting');
  if(previousFocus && previousFocus.isConnected && previousFocus!==document.body)
    previousFocus.focus({preventScroll:true});
  previousFocus=null;
  if(Diary.screenReady) Diary.screenReady();
}
function greetingContent(n,date,replay=false) {
  const [first,second]=Sayings[n].split('|');
  const label=fmt(date,{weekday:'long',day:'numeric',month:'long'});
  const length=Sayings[n].length;
  return `<div class="morning-inner">
    <div class="morning-bar">
      <div class="morning-name">${mark}${esc(document.title)}</div>
      ${circle('closeGreeting','x',replay?'Zurück zu den Einstellungen':'Schließen und zum Tagebuch','','morning-close')}
    </div>
    <div class="morning-copy">
      <time datetime="${date}">${esc(label)}</time>
      <h2 id="salutation"><b>${esc(diaryHello)},</b> <span>du geiler Mensch,</span> <i>merk dir …</i></h2>
      <div class="morning-divider" aria-hidden="true"><span></span></div>
      <blockquote id="saying" class="${length>125?'long':length>86?'medium':'short'}">${esc(first)}${second?'<em>'+esc(second)+'</em>':''}</blockquote>
    </div>
    <div class="morning-scene" aria-hidden="true">${landscape(n%3)}</div>
  </div>`;
}
function showGreeting({returning=false,replay=false}={}) {
  if(readFail || typeof Diary.dailyQuote!=='function') return;
  const date=today();
  const panel=$('greeting');
  if(!replay && lastGreetingDay===date) {
    if(returning && !panel.hidden) closeGreeting();
    else if(panel.hidden && Diary.screenReady) Diary.screenReady();
    return;
  }
  lastGreetingDay=date;
  try {
    const n=Diary.dailyQuote(Sayings.length,replay);
    if(!Number.isInteger(n) || !Sayings[n]) {
      if(!panel.hidden) closeGreeting();
      else if(Diary.screenReady) Diary.screenReady();
      if(replay) notice('Die heutige Nachricht konnte nicht geladen werden.');
      return;
    }
    if(panel.hidden) previousFocus=document.activeElement;
    panel.className=['jade','apricot','dusk'][n%3];
    panel.innerHTML=greetingContent(n,date,replay);
    const close=panel.querySelector('.morning-close');
    close.onclick=e=>{ e.stopPropagation(); closeGreeting(); };
    panel.onkeydown=e=>{
      if(e.key==='Escape'){ e.preventDefault(); closeGreeting(); }
      if(e.key==='Tab'){ e.preventDefault(); close.focus(); }
    };
    document.body.classList.add('show-greeting');
    panel.hidden=false;
    panel.scrollTop=0;
    panel.focus({preventScroll:true});
  } catch(e) {
    // An unavailable greeting must never block access to the diary.
    closeGreeting();
    if(replay) notice('Die heutige Nachricht konnte nicht geladen werden.');
  }
}
