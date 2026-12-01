// Throw-in / meet-up times, blocked empty saves and tapping a sub row.
// Skips on a page that doesn't have these features yet (the live page until it's promoted).
const test=require('node:test');const assert=require('node:assert/strict');
const {loadApp,setupMatch}=require('./helpers');
const has=app=>app.run("typeof addMins==='function'");
const change=(app,sel,val)=>{const el=app.d.querySelector(sel);el.value=val;el.dispatchEvent(new app.w.Event('change',{bubbles:true}));};

test('meet-up defaults to half an hour before throw-in until you set it',t=>{
  const app=loadApp();if(!has(app))return t.skip('not in this version');
  setupMatch(app,{n:14});app.run(`ui.tab='match';render()`);
  change(app,'[data-f=throwIn]','10:15');assert.equal(app.json('state.match.meetUp'),'09:45');
  change(app,'[data-f=throwIn]','00:10');assert.equal(app.json('state.match.meetUp'),'23:40');
  change(app,'[data-f=meetUp]','09:00');change(app,'[data-f=throwIn]','11:00');
  assert.equal(app.json('state.match.meetUp'),'09:00','a meet-up you set is kept');
  change(app,'[data-f=meetUp]','');assert.equal(app.json('state.match.meetUp'),'10:30','clearing it goes back to the default');
});

test('times appear on the Plan tab, the picture and the WhatsApp text',async t=>{
  const app=loadApp();if(!has(app))return t.skip('not in this version');
  setupMatch(app,{n:14});app.run(`state.match.throwIn='10:00';state.match.meetUp='09:30';wand();ui.tab='plan';render()`);
  assert.match(app.d.querySelector('main').textContent,/Throw-in 10:00 · Meet 09:30/);
  app.drawn.length=0;await app.run('buildImage()');assert.equal(app.drawn[2],'Throw-in 10:00 · Meet 09:30');
  assert.match(app.run('whatsappText()'),/Throw-in 10:00 · Meet 09:30/);
});

test('ClubZap start time fills throw-in',t=>{
  const app=loadApp();if(!has(app))return t.skip('not in this version');
  const CSV='Event,Home v Test Rovers\nStart,"November 21, 2026 09:50"\n\nName,Response,Type\nDarragh Walsh,Attending,Player\n';
  app.run(`applyRSVP(parseRSVP(${JSON.stringify(CSV)}),true)`);
  assert.equal(app.json('state.match.throwIn'),'09:50');assert.equal(app.json('state.match.meetUp'),'09:20');
});

test('nothing to save: save buttons disabled and nothing stored',t=>{
  const app=loadApp();if(!has(app))return t.skip('not in this version');
  app.run(`state.panel.players=parseBulk(SAMPLE).slice(0,5);render()`);
  app.click('[data-a=plans]');
  assert.ok(app.d.querySelector('[data-a=saveNew]').disabled);
  app.run(`act('saveNew',document.body)`);assert.equal(app.json('loadSaves().length'),0);
});

test('tapping anywhere on a substitution row ticks it',t=>{
  const app=loadApp();if(!has(app))return t.skip('not in this version');
  setupMatch(app,{n:16});app.run(`wand();ui.tab='plan';render()`);
  const row=app.d.querySelector('.tickrow .txt');row.dispatchEvent(new app.w.MouseEvent('click',{bubbles:true}));
  assert.equal(app.json('Object.keys(state.match.done).length'),1);
});

const hasQW=app=>app.run("typeof compactState==='function'");
test('remove all players, then restore them',t=>{
  const app=loadApp();if(!hasQW(app))return t.skip('not in this version');
  setupMatch(app,{n:16});app.run(`wand();ui.tab='panel';render()`);
  app.click('[data-a=removeAll]');app.click('[data-a=removeAllYes]');
  assert.equal(app.json('state.panel.players.length'),0);assert.equal(app.json('state.match.plan'),null);
  app.click('[data-a=restorePanel]');assert.equal(app.json('state.panel.players.length'),16);
});
test('links only carry players who are here or in the plan',async t=>{
  const app=loadApp();if(!hasQW(app))return t.skip('not in this version');
  setupMatch(app,{n:20});app.run(`[16,17,18,19].forEach(i=>delete state.match.present[state.panel.players[i].id]);wand()`);
  const before=app.run('JSON.stringify({v:1,panel:state.panel,match:state.match}).length'),after=app.run('JSON.stringify(compactState()).length');
  assert.ok(after<before,`compact ${after} vs ${before}`);
  const d=JSON.parse(await app.run(`encodeState().then(decodeState).then(x=>JSON.stringify(x))`));
  assert.equal(d.panel.players.length,16);
  assert.deepEqual(d.match.plan.lineups,app.json('state.match.plan.lineups'));
});
test('plan file opens like a link',async t=>{
  const app=loadApp();if(!hasQW(app))return t.skip('not in this version');
  setupMatch(app,{n:14});app.run(`state.match.opp='File Rovers';wand()`);
  const txt=app.run('JSON.stringify(compactState())');
  const b=loadApp();b.run(`offerImport('j'+b64u(new TextEncoder().encode(${JSON.stringify(txt)})))`);await new Promise(r=>setTimeout(r,150));
  assert.match(b.d.querySelector('.sheet').textContent,/File Rovers/);
});
test('Match setup naming, S for sub, New match at the top, feedback link',t=>{
  const app=loadApp();if(!hasQW(app))return t.skip('not in this version');
  setupMatch(app,{n:14});app.run(`ui.tab='match';render()`);
  assert.match(app.d.querySelector('nav').textContent,/Match setup/);
  assert.equal(app.d.querySelector('[data-a=bench]').textContent.trim(),'S');
  const main=app.d.querySelector('main');assert.ok(main.firstElementChild.querySelector('[data-a=reset]'),'New match should be at the top');
  assert.ok(app.d.querySelector('footer a[href*="forms.gle"]'));
});
