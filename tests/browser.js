'use strict';
const M = RunningChallenge;
const report = document.getElementById('report');
const summary = document.getElementById('summary');
let passed = 0;
let failed = 0;
function check(name, fn) {
  return Promise.resolve().then(fn).then(() => result(name), error => result(name,error));
}
function result(name, error) {
  const item = document.createElement('li');
  item.textContent = error ? 'FAIL · ' + name + ' · ' + error.message : 'PASS · ' + name;
  report.append(item);
  if (error) failed++; else passed++;
}
function expect(value, message) {
  if (!value) throw new Error(message || 'Assertion failed');
}
const assertions = {
  equal:(a,b) => expect(Object.is(a,b), JSON.stringify(a) + ' differs from ' + JSON.stringify(b)),
  deepEqual:(a,b) => assertions.equal(JSON.stringify(a),JSON.stringify(b)),
  throws:fn => { let error; try { fn(); } catch (caught) { error = caught; } expect(error,'Expected validation to reject the file'); }
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate, timeout = 14000) {
  const expires = performance.now() + timeout;
  while (!predicate()) {
    if (performance.now() >= expires) throw new Error('Timed out waiting for the page');
    await pause(60);
  }
}
async function frame(path, width, verify, html) {
  const iframe = document.createElement('iframe');
  iframe.width = width;
  iframe.height = 720;
  iframe.style.maxWidth = 'none';
  if (html) iframe.srcdoc = html;
  else iframe.src = path;
  const loaded = new Promise(resolve => iframe.addEventListener('load',resolve,{once:true}));
  document.body.append(iframe);
  try {
    await loaded;
    const doc = iframe.contentDocument;
    await verify(doc, iframe.contentWindow);
  } finally { iframe.remove(); }
}
const text = (doc,selector) => doc.querySelector(selector)?.textContent || '';
const dash = (doc,word) => expect(text(doc,'#results').includes(word),'Missing ' + word);


window.rfrMock = {admin:null,records:[],revoked:false,offline:false,created:false};
const project = new URL('../',location.href);
async function connected(path,width,verify) {
  const url = new URL(path,project);
  const source = await (await fetch(url)).text();
  const setup = '<base href="' + url.href + '"><script src="' +
    new URL('tests/supabase-fixture.js',project).href + '"></script>';
  await frame('',width,verify,source.replace('<head>','<head>' + setup)
    .replace(/<script src="[^"]*supabase-config.js" defer><\/script>/,''));
}
async function main() {
  const tests = [];
  for (const file of ['model.test.cjs','stage3.cjs']) {
    const source = await (await fetch('./'+file)).text();
    new Function('require',source)(name => ({
      'node:test':(label,fn) => tests.push([label,fn]),
      'node:assert/strict':assertions,
      '../model.js':M
    })[name]);
  }
  for (const [label,fn] of tests) await check(label,fn);
  await check('Countdown preserves the Christmas branding and launch transition',() => frame('../?preview=launch',390,async doc => {
    expect(!doc.getElementById('landing').hidden);
    expect(text(doc,'#landing-title') === '30 Days. 100 Ks.');
    expect(text(doc,'#launch-clock').includes('Seconds'));
    expect(doc.querySelectorAll('#landing-roster li').length === 2);
    await until(() => doc.querySelectorAll('.ring-text').length === 2);
    expect(doc.getElementById('landing').hidden);
    expect(text(doc,'#announcement') === M.dailyQuote('2026-12-01'));
  }));
  await check('The quote and Christmas theme change at Sydney midnight in an open dashboard',async () => {
    rfrMock.now=Date.parse('2026-12-24T12:59:59Z');
    try {
      await connected('./',320,async doc => {
        const banner = doc.getElementById('announcement');
        const sleigh = doc.getElementById('christmas-sleigh');
        await until(() => banner.textContent === M.dailyQuote('2026-12-24'));
        expect(!banner.hidden && doc.documentElement.scrollWidth <= 320);
        const defaultAccent = doc.defaultView.getComputedStyle(doc.body).getPropertyValue('--lime');
        expect(sleigh.hidden && !doc.body.classList.contains('christmas'));
        rfrMock.now+=1000;
        await until(() => banner.textContent === M.dailyQuote('2026-12-25'));
        expect(!banner.hidden && !sleigh.hidden && doc.body.classList.contains('christmas'));
        expect(doc.defaultView.getComputedStyle(doc.body).getPropertyValue('--lime') !== defaultAccent);
        expect(doc.documentElement.scrollWidth <= 320);
        rfrMock.now+=86400000;
        await until(() => banner.textContent === M.dailyQuote('2026-12-26'));
        expect(sleigh.hidden && !doc.body.classList.contains('christmas'));
        rfrMock.now=M.end;
        await until(() => banner.hidden);
      });
    } finally { delete rfrMock.now; }
  });
  for (const width of [1280,320]) {
    await check('Three independent runners, Christmas icons and layout at '+width+'px',() => frame('../?preview=example',width,doc => {
      const cards=[...doc.querySelectorAll('#results > section')];
      expect(cards.length===3);
      expect(doc.documentElement.scrollWidth <= width,'Unexpected horizontal overflow');
      expect(cards.every(card => text(card,'.ring-text').includes('of 100 km') && card.querySelector('.rest-day svg')));
      expect(cards[0].querySelector('.runner-name').textContent==='Dave');
      expect(doc.querySelectorAll('#scheduled-days').length===1);
      expect(text(doc,'#scheduled-days').includes('scheduled running days remaining'));
      expect(text(doc,'#todays-runs-list') === 'Dave3 kmKate1.5 km');
      const [first,second]=cards.map(card=>card.querySelector('.runner-toggle'));
      expect(first.getAttribute('aria-expanded')==='false' && second.getAttribute('aria-expanded')==='false');
      const details=doc.getElementById(first.getAttribute('aria-controls'));
      expect(details.inert && details.getBoundingClientRect().height===0);
      first.click();
      expect(!details.inert && first.getAttribute('aria-expanded')==='true');
      expect(second.getAttribute('aria-expanded')==='false');
      expect(details.querySelector('.calendar') && details.querySelector('.chart-grid'));
      const forecast = details.querySelector('.projection-summary').closest('section');
      expect(text(forecast,'.projection-summary') === 'Projected finish 126.25 km · So far 4.21 km/day');
      expect(forecast.querySelector('.projected-line'));
      const picker = forecast.querySelector('.chart-picker input');
      picker.value = 31;
      picker.dispatchEvent(new doc.defaultView.Event('input'));
      expect(text(forecast,'.chart-tooltip') === '31 Dec · Projected 126.25 km · Expected 100 km');
      first.click();
      expect(details.inert && first.getAttribute('aria-expanded')==='false');
      const a=cards[0].getBoundingClientRect(), b=cards[1].getBoundingClientRect();
      expect(width===320 ? a.bottom<b.top : a.right<b.left);
    }));
  }
  await check('The public dashboard shows the stretch goal beside the completed original goal',() => frame('../?preview=complete',320,doc => {
    const dave = doc.querySelector('[data-runner="dave"]');
    expect(text(dave,'.runner-overview').includes('100 km goal completed'));
    expect(text(dave,'.stretch-summary').includes('Stretch goal · 175 km'));
    expect(text(dave,'.stretch-summary').includes('17 km'));
    expect(!doc.querySelector('[data-runner="kate"] .stretch-summary'));
    dave.querySelector('.runner-toggle').click();
    expect(dave.querySelectorAll('.surprise-badge').length === 3);
    expect(text(dave,'.surprise-badge').includes('Surprise achievement'));
    expect(doc.documentElement.scrollWidth <= 320);
  }));
  await check('Kickoff shows zero distance and keeps surprise achievements hidden',() => frame('../?preview=zero',320,doc => {
    const cards = [...doc.querySelectorAll('#results > section')];
    expect(cards.length === 2 && cards.every(card => text(card,'.ring-text strong') === '0 km'));
    expect(!doc.querySelector('.surprise-badge'));
    expect(!doc.querySelector('.projection-summary'));
    expect(text(doc,'#todays-runs-empty') === 'No runs logged for today yet.');
    expect(!doc.getElementById('todays-runs-empty').hidden);
  }));
  await check('A failed backend read shows no false progress; a dynamic roster loads after retry',async () => {
    rfrMock.offline=true;
    await connected('./',390,async doc => {
      await until(() => doc.querySelector('#retry'));
      expect(!doc.querySelector('.ring-text'));
      rfrMock.offline=false;
      doc.getElementById('retry').click();
      await until(() => doc.querySelectorAll('.ring-text').length===3);
      expect(text(doc,'#results').includes('Ada'));
    });
  });
  await check('Today’s runs lists the latest six in two rows and refreshes at Sydney midnight',async () => {
    rfrMock.now=Date.parse('2026-12-03T04:00:00Z');
    rfrMock.publicRuns=[
      {id:'first',participant:'dave',run_date:'2026-12-03',distance_km:4,
        created_at:'2026-12-03T00:00:00.000Z',updated_at:'2026-12-03T02:30:00.000Z'},
      {id:'second',participant:'kate',run_date:'2026-12-01',distance_km:5.5,
        created_at:'2026-12-03T02:30:00.000Z',updated_at:'2026-12-03T02:30:00.000Z'},
      {id:'third',participant:'kate',run_date:'2026-12-03',distance_km:6,
        created_at:'2026-12-03T00:10:00.000Z',updated_at:'2026-12-03T00:10:00.000Z'},
      {id:'fourth',participant:'dave',run_date:'2026-12-03',distance_km:7,
        created_at:'2026-12-03T01:00:00.000Z',updated_at:'2026-12-03T01:00:00.000Z'},
      {id:'fifth',participant:'ada',run_date:'2026-12-03',distance_km:8,
        created_at:'2026-12-03T02:00:00.000Z',updated_at:'2026-12-03T02:00:00.000Z'},
      {id:'sixth',participant:'dave',run_date:'2026-12-03',distance_km:9,
        created_at:'2026-12-03T02:10:00.000Z',updated_at:'2026-12-03T02:10:00.000Z'},
      {id:'seventh',participant:'kate',run_date:'2026-12-03',distance_km:10,
        created_at:'2026-12-03T02:20:00.000Z',updated_at:'2026-12-03T02:20:00.000Z'},
      {id:'eighth',participant:'ada',run_date:'2026-12-03',distance_km:11,
        created_at:'2026-12-03T03:00:00.000Z',updated_at:'2026-12-03T03:00:00.000Z'},
      {id:'future',participant:'ada',run_date:'2026-12-04',distance_km:3,
        created_at:'2026-12-03T02:00:00.000Z',updated_at:'2026-12-03T02:00:00.000Z'}
    ];
    try {
      await connected('./',320,async doc => {
        const items=()=>[...doc.querySelectorAll('#todays-runs-list li')];
        const entries=()=>items().map(item=>[...item.children].map(part=>part.textContent).join(' · '));
        await until(() => entries().length === 6);
        assertions.deepEqual(entries(),['Ada · 11 km','Kate · 10 km','Dave · 9 km','Ada · 8 km','Dave · 7 km','Kate · 6 km']);
        const boxes=items().map(item=>item.getBoundingClientRect());
        expect(boxes.slice(0,3).every(box=>box.top===boxes[0].top));
        expect(boxes.slice(3).every(box=>box.top===boxes[3].top));
        expect(boxes[3].top>boxes[0].top && boxes[3].left===boxes[0].left);
        expect(doc.getElementById('dash-clock').nextElementSibling.id === 'todays-runs');
        expect(doc.documentElement.scrollWidth <= 320);
        rfrMock.now=Date.parse('2026-12-03T13:00:00Z');
        await until(() => entries()[0] === 'Ada · 3 km');
        assertions.deepEqual(entries(),['Ada · 3 km']);
      });
    } finally {
      delete rfrMock.now;
      delete rfrMock.publicRuns;
    }
  });
  await check('Justin’s next bonus agrees on the dashboard and private run log',async () => {
    const participant='4c9ffc9b-c273-41cd-b696-b04b1a1e53b0';
    rfrMock.extraRunner={participant,display_name:'Justin',accent:'#93C5FD',goal_km:5};
    const date='2026-12-01';
    const secondTarget=M.stats([{id:'first',date,distanceKm:5}],date,5,participant).stretch.goalKm;
    const nextTarget=M.stats([{id:'first',date,distanceKm:secondTarget}],date,5,participant).stretch.goalKm;
    const stamp='2026-11-30T14:00:00.000Z';
    rfrMock.publicRuns=rfrMock.records=[{id:'first',participant,run_date:date,distance_km:secondTarget,
      created_at:stamp,updated_at:stamp}];
    sessionStorage.setItem('rfr-participant-session','local-simulated-session');
    try {
      await connected('./',320,async doc => {
        await until(() => text(doc,'[data-runner="' + participant + '"] .stretch-summary').includes(nextTarget+' km'));
      });
      await connected('log/',320,async doc => {
        await until(() => text(doc,'#log-goal').includes('5 km goal completed. Stretch goal · '+nextTarget+' km.'));
      });
    } finally {
      sessionStorage.removeItem('rfr-participant-session');
      delete rfrMock.extraRunner;
      delete rfrMock.publicRuns;
      rfrMock.records=[];
    }
  });
  await check('Private logging adds, edits and deletes; revoked sessions lose access',async () => {
    rfrMock.now=M.start-1;
    rfrMock.records=[{id:'rehearsal',run_date:'2026-12-02',distance_km:5.25,
      created_at:new Date(M.start-1).toISOString()}];
    sessionStorage.setItem('rfr-participant-session','local-simulated-session');
    await connected('log/',320,async doc => {
      await until(() => !doc.getElementById('log-workspace').hidden);
      expect(!doc.querySelector('input[type=password]'));
      const form=doc.getElementById('run-form');
      expect(form.hidden && !doc.getElementById('run-opening').hidden);
      expect(!doc.querySelector('#run-list li'));
      rfrMock.now=M.start;
      await until(() => !form.hidden);
      expect(form.elements.date.value==='2026-12-01');
      form.elements.date.value='2026-12-02';
      expect(form.elements.date.validity.rangeOverflow);
      expect(!doc.querySelector('#run-list li'));
      form.elements.date.value='2026-12-01';
      form.elements.distance.value='5';
      form.elements.minutes.value='25';
      form.requestSubmit();
      await until(() => doc.querySelectorAll('#run-list li').length===1);
      doc.querySelector('#run-list button').click();
      form.elements.distance.value='6';
      form.requestSubmit();
      await until(() => text(doc,'#run-list').includes('6 km'));
      expect(doc.getElementById('log-goal').hidden);
      doc.querySelector('#run-list button').click();
      form.elements.distance.value='104';
      form.requestSubmit();
      await until(() => text(doc,'#log-goal').includes('Stretch goal · 195 km. 91 km to go.'));
      doc.querySelector('#run-list button:last-child').click();
      doc.getElementById('delete-dialog').close('delete');
      await until(() => !doc.querySelector('#run-list li'));
      expect(doc.getElementById('log-goal').hidden);
      rfrMock.revoked=true;
      form.elements.distance.value='7';
      form.requestSubmit();
      await until(() => doc.getElementById('log-workspace').hidden);
    });
    expect(!sessionStorage.getItem('rfr-participant-session'));
    delete rfrMock.now;
  });
  await check('Admin denies a non-admin, then creates a participant and shows a fragment link',async () => {
    rfrMock.admin='non-admin';
    await connected('admin/',390,async doc => {
      await until(() => text(doc,'#status').includes('not an administrator'));
      expect(doc.getElementById('workspace').hidden);
      doc.getElementById('logout').click();
      await until(() => !doc.getElementById('login').hidden);
      const login=doc.getElementById('login');
      login.elements.email.value='admin@example.invalid';
      login.elements.password.value='simulated-only';
      login.requestSubmit();
      await until(() => !doc.getElementById('workspace').hidden);
      const dave=[...doc.querySelectorAll('#profiles form')].find(form => form.querySelector('h2').textContent==='Dave');
      const visibility=[...dave.querySelectorAll('select')].find(select => select.options[0].textContent==='Visible');
      visibility.value='false';
      visibility.dispatchEvent(new doc.defaultView.Event('change'));
      await until(() => text(doc,'#status').includes('hidden from the public'));
      expect(dave.isConnected && dave.elements.state.value==='true' && visibility.value==='false');
      visibility.value='true';
      visibility.dispatchEvent(new doc.defaultView.Event('change'));
      await until(() => text(doc,'#status').includes('visible to the public'));
      const add=doc.getElementById('add');
      add.elements.name.value='Steve';
      add.requestSubmit();
      await until(() => !doc.getElementById('issued').hidden);
      expect(new URL(doc.getElementById('private-url').value).hash.startsWith('#token='));
      expect(rfrMock.created);
    });
  });
}
main().catch(error => result('Browser harness',error)).finally(() => {
  summary.textContent=passed+' passed · '+failed+' failed';
  summary.dataset.done='true';
});
