// Links and RSVP files come from other people: booby-trapped text must never run as code.
const test=require('node:test');const assert=require('node:assert/strict');
const {loadApp,setupMatch}=require('./helpers');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const EVIL='<img src=x onerror="window.__pwned=1">';
const EVIL_ATTR='x" onclick="window.__pwned=1" data-z="';

function noInjection(app,where){
  assert.equal(app.run('window.__pwned'),undefined,where+': code ran');
  assert.equal(app.d.querySelectorAll('img').length,0,where+': injected element');
  assert.equal(app.d.querySelectorAll('[onerror],[onclick],[onload]').length,0,where+': injected handler');
}

test('booby-trapped names, opposition and plan name from a link stay as text',async()=>{
  const a=loadApp();const ids=setupMatch(a,{n:16});
  a.run(`state.panel.players.forEach(p=>p.name=${JSON.stringify(EVIL)}+p.name);state.match.opp=${JSON.stringify(EVIL)};
    state.match.selName=${JSON.stringify(EVIL)};state.match.late[${JSON.stringify(ids[3])}]=${JSON.stringify(EVIL)};wand()`);
  const code=await a.run('encodeState()');
  const b=loadApp();b.run(`offerImport(${JSON.stringify(code)})`);await sleep(150);noInjection(b,'incoming sheet');
  b.click('[data-a=incReplace]');
  for(const tab of ['panel','match','plan']){b.run(`ui.tab='${tab}';render()`);noInjection(b,tab);}
  b.click('[data-a=plans]');noInjection(b,'plans');
  b.click('[data-a=shareMenu]');b.run(`act('whatsapp',document.body)`);noInjection(b,'text sheet');
});

test('booby-trapped player ids in a link are dropped',async()=>{
  const a=loadApp();setupMatch(a,{n:14});
  a.run(`const p=state.panel.players[0];const old=p.id;p.id=${JSON.stringify(EVIL_ATTR)};state.match.present[p.id]=true;wand()`);
  const code=await a.run('encodeState()');
  const b=loadApp();const d=JSON.parse(await b.run(`decodeState(${JSON.stringify(code)}).then(x=>JSON.stringify(x))`));
  assert.ok(!d.panel.players.some(p=>p.id.includes('"')),'unsafe id kept');
  b.run(`offerImport(${JSON.stringify(code)})`);await sleep(150);b.click('[data-a=incReplace]');
  for(const tab of ['panel','match','plan']){b.run(`ui.tab='${tab}';render()`);noInjection(b,tab);}
});

test('booby-trapped RSVP file stays as text',()=>{
  const app=loadApp();
  const CSV=`Event,Home v ${EVIL}\nStart,"November 21, 2026 09:50"\n\nName,Response,Type\n"${EVIL.replace(/"/g,'""')}",Attending,Player\n`;
  app.run(`ui.rsvpMsg=applyRSVP(parseRSVP(${JSON.stringify(CSV)}),true)`);
  for(const tab of ['panel','match','plan']){app.run(`ui.tab='${tab}';render()`);noInjection(app,tab);}
});

test('a link cannot change built-in object behaviour',async()=>{
  const app=loadApp();
  const json=`{"v":1,"panel":{"players":[]},"match":{"__proto__":{"polluted":1},"constructor":{"x":1}}}`;
  const code='j'+Buffer.from(json).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  await app.run(`decodeState(${JSON.stringify(code)}).then(d=>{state.match=d.match;})`);
  assert.equal(app.run('({}).polluted'),undefined);assert.equal(app.run('state.match.polluted'),undefined);
});
