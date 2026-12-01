const test = require('node:test');
const assert = require('node:assert/strict');
const { validate, phase, sydneyDay, stats, countdown, preview, config, dates, dailyQuote, surpriseAchievements } = require('../model.js');
const run = (id, day, distanceKm, durationSeconds) => ({
  id, date: '2026-12-' + String(day).padStart(2, '0'), distanceKm,
  ...(durationSeconds === undefined ? {} : { durationSeconds })
});
const data = runs => ({ challenge: config, lastUpdated: null, runs });
test('each December day has a unique 100 km comparison within the challenge dates', () => {
  const quotes = dates.map(dailyQuote);
  assert.equal(quotes.every(quote => quote?.startsWith('100 Ks is about ')), true);
  assert.equal(new Set(quotes).size, 31);
  assert.equal(quotes[0].includes('1,000,000 doughnuts'), true);
  assert.equal(quotes[24].includes('666,667 candy canes'), true);
  assert.deepEqual(quotes.filter(quote => quote.includes('wish Dave a happy birthday')), [quotes[28]]);
  assert.equal(dailyQuote('2026-11-30'), null);
  assert.equal(dailyQuote('2027-01-01'), null);
});
test('Sydney launch and finish are exact UTC instants', () => {
  assert.equal(phase(Date.parse('2026-11-30T12:59:59.999Z')), 'pre');
  assert.equal(phase(Date.parse('2026-11-30T13:00:00Z')), 'active');
  assert.equal(phase(Date.parse('2026-12-31T13:00:00Z')), 'ended');
  assert.equal(sydneyDay(Date.parse('2026-12-31T12:59:59Z')), '2026-12-31');
  assert.equal(sydneyDay(Date.parse('2026-11-30T20:00:00-08:00')), '2026-12-01');
  assert.deepEqual(countdown(90061000), [1, 1, 1, 1]);
});
test('first day includes today, zero runs and an initial target of 3.33', () => {
  const result = stats([], '2026-12-01');
  assert.equal(result.days, 30);
  assert.equal(result.required.toFixed(2), '3.33');
  assert.equal(result.status, 'On track');
  assert.equal(result.pace, null);
  assert.equal(result.projection, null);
});
test('finish projection uses scheduled days elapsed, counts all logged kilometres, and pauses on Christmas', () => {
  const first = stats([run('a',1,6),run('future',2,8)], '2026-12-01').projection;
  assert.equal(first.dailyAverage, 6);
  assert.equal(first.finishKm, 180);
  assert.equal(first.distances[23], first.distances[24]);
  const second = stats([run('a',1,6),run('b',2,5)], '2026-12-02').projection;
  assert.equal(second.dailyAverage, 5.5);
  assert.equal(second.finishKm, 165);
  assert.equal(stats([run('a',1,6)], '2026-12-02').projection.finishKm, 90);
  assert.equal(stats([run('a',25,12)], '2026-12-25').projection.finishKm, 15);
  assert.equal(stats([run('a',1,6)], '2026-12-31').projection, null);
});
test('validation rejects duplicate IDs, invalid dates, distance and optional measurements', () => {
  for (const runs of [[run('r',1,5), run('r',2,6)], [run('r',32,5)], [run('r',1,0)], [run('r',1,5,0)], [run('r',1,Infinity)]]) {
    assert.throws(() => validate(data(runs)));
  }
  assert.deepEqual(validate(data([{...run('r',1,5), date:'2026-11-30'}])), []);
});
test('multiple runs, weighted pace, streaks and milestone dates', () => {
  const result = stats([run('a',1,7,2100),run('b',1,8,3200),run('c',2,10),run('d',5,5,1500)], '2026-12-06');
  assert.equal(result.total, 30);
  assert.equal(result.daily[0], 15);
  assert.equal(result.pace, 340);
  assert.equal(result.time, 6800);
  assert.equal(result.current, 1);
  assert.equal(result.longestStreak, 2);
  assert.equal(result.milestones[0], '2026-12-02');
  assert.equal(result.status, 'Ahead of target');
  assert.equal(stats([run('a',1,2)], '2026-12-06').status, 'Behind target');
});
test('final day, completion, overachievement and final results', () => {
  assert.equal(stats([], '2026-12-31').required, 100);
  assert.equal(stats([run('x',31,100)], '2026-12-31').status, 'Challenge completed');
  assert.equal(stats([run('x',31,160)], '2027-01-01').percent, 160 / 100 * 100);
  assert.equal(stats([], '2027-01-01').required, null);
  assert.equal(stats([], '2027-01-01').status, 'Challenge ended');
});
test('preview states use isolated data and a running launch clock', () => {
  assert.equal(phase(preview('launch', 0).now(9999)), 'pre');
  assert.equal(phase(preview('launch', 0).now(10000)), 'active');
  assert.equal(preview('zero', 0).payload.dave.runs.length, 0);
  for (const mode of ['example', 'ahead', 'behind', 'milestones', 'complete', 'final']) validate(preview(mode, 0).payload.dave);
});

test('runner progress and milestones are independent and use the individual goal', () => {
  const dave = stats([run('d',1,100)], '2026-12-03', 100);
  const kate = stats([run('k',2,25)], '2026-12-03', 100);
  assert.equal(dave.percent, 100);
  assert.equal(kate.percent, 25);
  assert.equal(kate.remaining, 75);
  assert.equal(dave.milestones.filter(Boolean).length, 4);
  assert.equal(kate.milestones.filter(Boolean).length, 1);
  assert.equal(stats([run('k',2,100)], '2026-12-03', 125).remaining, 25);
});

test('the stretch goal uses the first completion day, skips Christmas and counts extra distance', () => {
  const runs = [run('a', 19, 96), run('b', 20, 8), run('c', 24, 26)];
  const unlocked = stats(runs, '2026-12-20', 100);
  assert.equal(unlocked.status, 'Challenge completed');
  assert.deepEqual(unlocked.stretch, {goalKm:130, remaining:26, days:10});
  assert.deepEqual(stats(runs, '2026-12-25', 100).stretch, {goalKm:130, remaining:0, days:6});
  assert.deepEqual(stats(runs, '2027-01-01', 100).stretch, {goalKm:130, remaining:0, days:0});
});

test('stretch goals respect personal targets and only unlock for a positive rounded bonus', () => {
  assert.deepEqual(stats([run('a', 25, 75)], '2026-12-25', 75).stretch, {goalKm:90, remaining:15, days:6});
  assert.equal(stats([run('a', 20, 99)], '2026-12-20', 100).stretch, null);
  assert.equal(stats([run('a', 30, 100)], '2026-12-30', 100).stretch, null);
  assert.equal(stats([run('a', 31, 100)], '2026-12-31', 100).stretch, null);
});

test('Justin gets stable repeated bonuses from 5 to 10 km after each goal', () => {
  const justin = '4c9ffc9b-c273-41cd-b696-b04b1a1e53b0';
  const today = '2026-12-05';
  const progress = distance => stats([run('a', 5, distance)], today, 5, justin);
  assert.equal(progress(4.999).stretch, null);
  let reached = 5;
  for (let i = 0; i < 10; i++) {
    const result = progress(reached);
    const bonus = result.stretch.goalKm - reached;
    assert.equal(result.remaining, 0);
    assert.equal(Number.isInteger(bonus) && bonus >= 5 && bonus <= 10, true);
    assert.equal(result.stretch.remaining, bonus);
    assert.deepEqual(progress(reached + 0.5).stretch, {...result.stretch, remaining:bonus - 0.5});
    assert.deepEqual(stats([run('b', 5, reached)], today, undefined, justin).stretch, result.stretch);
    reached = result.stretch.goalKm;
  }
});

test('standard achievements scale to a runner’s goal', () => {
  const result = stats([run('a', 1, 2.5)], '2026-12-01', 5);
  assert.deepEqual(result.milestoneTargets, [1.25, 2.5, 3.75, 5]);
  assert.equal(result.milestones.filter(Boolean).length, 2);
});

test('surprise achievements start hidden and unlock at stable runner-specific points', () => {
  const runs = Array.from({length:20}, (_, i) => run('r' + i, i + 1, 0.25));
  assert.deepEqual(surpriseAchievements(stats(runs, '2026-12-01', 5), 'justin'), []);
  const progress = stats(runs, '2026-12-05', 5);
  const first = surpriseAchievements(progress, 'justin');
  assert.equal(first.length, 1);
  const complete = stats(runs, '2026-12-20', 5);
  const earned = surpriseAchievements(complete, 'justin');
  assert.equal(earned.length, 3);
  assert.deepEqual(earned.slice(0,1), first);
  assert.deepEqual(surpriseAchievements(complete, 'justin'), earned);
  const increments = Array.from({length:25}, (_, i) => run('r' + i, i + 1, 4));
  const other = stats(increments, '2026-12-26', 100);
  const dave = surpriseAchievements(other, 'dave');
  const kate = surpriseAchievements(other, 'kate');
  assert.equal(dave.some((badge, i) => badge.date !== kate[i].date), true);
});
