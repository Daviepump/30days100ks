(() => {
  'use strict';
  const config = Object.freeze({name:'30 Days. 100 Ks.', goalKm:100, startDate:'2026-12-01', endDate:'2026-12-31', timezone:'Australia/Sydney'});
  const start = Date.parse('2026-12-01T00:00:00+11:00');
  const end = Date.parse('2027-01-01T00:00:00+11:00');
  const dates = Array.from({length:31}, (_, i) => '2026-12-' + String(i + 1).padStart(2, '0'));
  const restDay = '2026-12-25';
  const scheduled = dates.filter(date => date !== restDay);
  const recentRunLimit = 6;
  const justinRosterId = '4c9ffc9b-c273-41cd-b696-b04b1a1e53b0';
  // Each comparison uses an assumed length or width in centimetres.
  const dailyMeasurements = [
    ['doughnuts in a row', 10, 'Try explaining that order at the drive through.'],
    ['rubber ducks beak to tail', 8, 'The bath is fully booked.'],
    ['pool noodles end to end', 150, 'Finally, a course with no hard edges.'],
    ['googly eyes in a row', 2, 'No pressure, but they’re all watching.'],
    ['banana lengths', 20, 'Official course rating: slippery.'],
    ['flamingo lawn ornaments standing on each other’s heads', 80, 'The balance is frankly impressive.'],
    ['snags end to end', 15, 'Bunnings is going to need a bigger barbecue.'],
    ['shopping trolleys parked nose to tail', 100, 'Naturally, every fourth wheel squeaks.'],
    ['potato gems in a row', 3, 'The air fryer has requested annual leave.'],
    ['garden gnomes stacked on their hats', 30, 'Nobody tell the strata committee.'],
    ['single thongs heel to toe', 25, 'Good luck finding the matching ones.'],
    ['toilet rolls stood on end', 10, 'Someone’s taken buying in bulk too far.'],
    ['hot chips end to end', 8, 'The seagulls have filed a claim.'],
    ['novelty whoopee cushions in a row', 20, 'The world’s loudest finish line.'],
    ['Tim Tams end to end', 7, 'The kettle’s putting in overtime.'],
    ['traffic cones laid tip to base', 50, 'Council says the detour is only temporary.'],
    ['cricket bats handle to toe', 85, 'Somehow you’re still between wickets.'],
    ['tiny toy dinosaurs nose to tail', 10, 'Nobody checked if they could run.'],
    ['fish fingers end to end', 8, 'Bring tartare sauce and a forklift.'],
    ['front doormats laid lengthwise', 60, 'Don’t forget to wipe your feet.'],
    ['clothes pegs end to end', 7, 'Still no matching socks.'],
    ['mini disco balls side by side', 12, 'Every kilometre is the dance floor.'],
    ['party blowers fully unrolled', 25, 'Imagine the noise at the finish line.'],
    ['little bows across the Christmas presents', 5, 'Someone’s going to need more tape.'],
    ['candy canes laid tip to tip', 15, 'Merry Christmas. Today’s intervals are fridge, couch, repeat.'],
    ['leftover prawns nose to tail', 12, 'That’s a big esky.'],
    ['back scratchers end to end', 45, 'Finally, enough reach to get that one spot.'],
    ['plastic vampire fangs side by side', 6, 'This is why we run in daylight.'],
    ['tiny cocktail umbrellas lined up edge to edge', 10, 'Unofficial birthday rule. Your run only counts today if you wish Dave a happy birthday. 🎂'],
    ['foam fingers laid fingertip to cuff', 45, 'You’d think one would point to the finish.'],
    ['party poppers end to end', 5, 'If you’ve made it this far, pull one.']
  ];
  const measurementCount = new Intl.NumberFormat('en-AU');
  function dailyQuote(date) {
    const measurement = dailyMeasurements[dates.indexOf(date)];
    if (!measurement) return null;
    const [objects, centimetres, punchline] = measurement;
    const count = measurementCount.format(Math.round(config.goalKm * 100000 / centimetres));
    return config.goalKm + ' Ks is about ' + count + ' ' + objects + '. ' + punchline;
  }
  const milestones = ['Getting Away With It', 'Halfway to Freedom', 'Almost Off the Hook', 'Responsibilities Successfully Avoided'];
  const surpriseMilestones = [
    {label:'Snuck Out for a Run', firstPercent:12},
    {label:'Found a Second Wind', firstPercent:35},
    {label:'Worked Up a Sweat', firstPercent:62}
  ];
  const distanceAtPercent = (goalKm, percent) => Math.ceil(Math.round(goalKm * 1000) * percent / 100) / 1000;
  const milestoneDate = (cumulative, distanceKm) => dates[cumulative.findIndex(total => total >= distanceKm)];
  function surpriseAchievements(result, runner) {
    // The same runner gets the same secret thresholds on every device.
    let seed = 2166136261;
    for (const character of runner) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
    return surpriseMilestones.flatMap(({label, firstPercent}, index) => {
      const percent = firstPercent + ((seed >>> (index * 8)) & 255) % 11;
      const date = milestoneDate(result.cumulative, distanceAtPercent(result.goalKm, percent));
      return date ? [{label,date}] : [];
    });
  }
  const formatter = new Intl.DateTimeFormat('en', {timeZone:config.timezone, year:'numeric', month:'2-digit', day:'2-digit'});
  function sydneyDay(now) {
    const parts = Object.fromEntries(formatter.formatToParts(now).map(p => [p.type, p.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  }
  const phase = now => now < start ? 'pre' : now < end ? 'active' : 'ended';
  function countdown(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
  }
  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
  }
  function validate(data) {
    if (!data || !Array.isArray(data.runs) || !Object.entries(config).every(([key, value]) => data.challenge?.[key] === value)) {
      throw new Error('Challenge metadata or run list is invalid.');
    }
    const stamp = data.lastUpdated;
    if (stamp !== null && (typeof stamp !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(stamp) || !validDate(stamp.slice(0,10)) || !Number.isFinite(Date.parse(stamp)))) {
      throw new Error('The last updated timestamp is invalid.');
    }
    const ids = new Set();
    const positive = value => Number.isFinite(value) && value > 0;
    for (const run of data.runs) {
      if (!run || typeof run.id !== 'string' || !run.id || run.id !== run.id.trim() || ids.has(run.id) ||
          !validDate(run.date) || !positive(run.distanceKm) ||
          ('durationSeconds' in run && !positive(run.durationSeconds)) ||
          ('elevationGainM' in run && (!Number.isFinite(run.elevationGainM) || run.elevationGainM < 0))) {
        throw new Error('A run has invalid fields or a duplicate ID.');
      }
      ids.add(run.id);
    }
    return data.runs.filter(run => dates.includes(run.date)).sort((a,b) => a.date.localeCompare(b.date));
  }
  function stretchGoalFor(total, goalKm, today, completionDate, participant) {
    if (!completionDate) return null;
    const repeat = participant === justinRosterId;
    const runningDays = repeat ? scheduled : scheduled.filter(date => date > completionDate);
    let bonusKm = 0;
    if (repeat) {
      // Replay a seeded draw for each target so both pages show the same bonus after a reload.
      let seed = start >>> 0;
      const extraKm = Math.round((total - goalKm) * 1e9) / 1e9;
      while (bonusKm <= extraKm) {
        seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
        bonusKm += 5 + (seed >>> 16) % 6;
      }
    } else {
      bonusKm = Math.floor(goalKm * runningDays.length / (scheduled.length * 5)) * 5;
    }
    if (bonusKm === 0) return null;
    const stretchGoal = Math.round((goalKm + bonusKm) * 1e9) / 1e9;
    return {
      goalKm: stretchGoal,
      remaining: Math.max(0, Math.round((stretchGoal - total) * 1e9) / 1e9),
      days: runningDays.filter(date => date >= today).length
    };
  }
  function stats(runs, today, goalKm, participant) {
    goalKm ??= participant === justinRosterId ? 5 : config.goalKm;
    const target = goalKm / scheduled.length;
    const before = today < dates[0];
    const ended = today > dates.at(-1);
    const days = scheduled.filter(date => date >= today).length;
    const visible = runs.filter(run => run.date <= today);
    const grouped = dates.map(date => visible.filter(run => run.date === date));
    const sumDistance = list => list.reduce((sum, run) => sum + run.distanceKm, 0);
    const daily = grouped.map(sumDistance);
    let total = 0;
    let streak = 0;
    let longestStreak = 0;
    let current = 0;
    const cumulative = daily.map((distance, index) => {
      streak = distance > 0 ? streak + 1 : dates[index] === restDay ? streak : 0;
      longestStreak = Math.max(longestStreak, streak);
      if (dates[index] <= today && (dates[index] === today ? distance > 0 : true)) current = streak;
      total = Math.round((total + distance) * 1e9) / 1e9;
      return total;
    });
    const expected = (scheduled.length - days) * target;
    const delta = total - expected;
    const remaining = Math.max(0, goalKm - total);
    const elapsed = scheduled.filter(date => date <= today).length;
    let projection = null;
    if (total > 0 && elapsed > 0 && elapsed < scheduled.length) {
      const dailyAverage = total / elapsed;
      let futureDays = 0;
      const distances = dates.map(date => {
        if (date > today && date !== restDay) futureDays++;
        return total + dailyAverage * futureDays;
      });
      projection = {dailyAverage, distances, finishKm:distances.at(-1)};
    }
    const completionDate = dates[cumulative.findIndex(distance => distance >= goalKm)];
    const stretch = stretchGoalFor(total,goalKm,today,completionDate,participant);
    const timed = visible.filter(run => run.durationSeconds !== undefined);
    const time = timed.length ? timed.reduce((sum, run) => sum + run.durationSeconds, 0) : null;
    const status = before ? 'Challenge not started' : ended ? 'Challenge ended' : remaining === 0 ? 'Challenge completed' :
      Math.abs(delta) < 0.005 ? 'On track' : delta > 0 ? 'Ahead of target' : 'Behind target';
    const milestoneTargets = milestones.map((_, i) => distanceAtPercent(goalKm, (i + 1) * 25));
    return {
      visible, grouped, daily, cumulative, total, remaining, days, expected, delta, status, time, goalKm, target, stretch, projection,
      percent: total / goalKm * 100, pace: timed.length ? time / sumDistance(timed) : null,
      required: remaining === 0 ? 0 : days ? remaining / days : null,
      longest: Math.max(0, ...visible.map(run => run.distanceKm)), active: daily.filter(Boolean).length,
      current, longestStreak, milestoneTargets, milestones: milestoneTargets.map(distance => milestoneDate(cumulative, distance))
    };
  }
  function preview(mode, origin) {
    const scenarios = {
      pre:[start - 4 * 86400000 - 3712000, []], launch:[start - 10000, []], zero:[start + 3600000, []],
      example:[start + 11 * 86400000, [9, 4, 0, 7, 11, 8, 0, 6, 0, 0, 0, 3]],
      ahead:[start + 7 * 86400000, [12, 8, 14, 0, 11, 8]],
      behind:[start + 8 * 86400000, [4, 0, 0, 6, 0, 3]],
      milestones:[start + 14 * 86400000, [18, 10, 12, 0, 16, 20, 7]],
      complete:[start + 24 * 86400000, [23, 0, 22, 20, 25, 0, 24, 20, 24]],
      final:[end + 3600000, [23, 0, 22, 20, 25, 0, 24, 20, 16]]
    };
    if (!Object.hasOwn(scenarios, mode)) return null;
    const [instant, distances] = scenarios[mode];
    const runs = distances.flatMap((distanceKm, index) => distanceKm ? [{
      id:'preview-' + index, date:dates[index], distanceKm,
      ...(index % 4 ? {durationSeconds: distanceKm * (320 + index * 3), elevationGainM: index * 14} : {})
    }] : []);
    if (mode === 'example') runs.push({id:'preview-second', date:dates[0], distanceKm:2.5, durationSeconds:840});
    const makePayload = (entries,name,accent) => ({name,accent,
      challenge:config, goalKm:config.goalKm, lastUpdated:entries.length ? new Date(instant).toISOString() : null, runs:entries
    });
    const kateRuns = runs.map(({id, distanceKm, durationSeconds, ...run}) => ({
      ...run, id:'kate-' + id, distanceKm:distanceKm / 2,
      ...(durationSeconds === undefined ? {} : {durationSeconds:durationSeconds / 2})
    }));
    const payload = {dave:makePayload(runs,'Dave','#B9F94B'), kate:makePayload(kateRuns,'Kate','#D59BFF'),
      ...(mode === 'example' ? {steve:makePayload([],'Steve','#93C5FD')} : {})};
    return {
      now:wall => instant + wall - origin,
      recentRuns:day => Object.entries(payload).flatMap(([participant,profile]) =>
        profile.runs.filter(run => run.date === day).map(({id}) => ({id,participant}))).slice(0,recentRunLimit),
      payload
    };
  }
  const model = {config, start, end, dates, restDay, scheduled, recentRunLimit, milestones, sydneyDay, dailyQuote, phase, countdown, validDate, validate, stats, preview, surpriseAchievements};
  if (typeof module !== 'undefined') module.exports = model;
  else globalThis.RunningChallenge = model;
})();
