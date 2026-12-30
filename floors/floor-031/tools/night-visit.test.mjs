// The first night at the inn: who comes, what each answer leads to, and that nobody is left without a side to join.
//   node --test floors/floor-031/tools/night-visit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNight, DOORS, MY_ROOM, nightNote, paidNews, PRICES, PRIZE, sideFlags, SIDES, VISITS, visitors, NARRATION } from '../../../docs/demos/floor-031/quests/night-visit.js';
import { NOTICES, turnTo } from '../../../docs/demos/floor-031/quests/notices.js';

const OUTCOMES = ['honorable', 'tactical', 'dirty'];

/** A night whose talks are read at once. `run(events)` plays the part of the page; `log` keeps every event. */
function table(outcome, karma, more = {}) {
  const now = { outcome, karma, col: PRIZE }; const log = []; const night = createNight({ outcome: () => now.outcome, karma: () => now.karma, purse: () => now.col, ...more });
  const run = (events) => {
    log.push(...events);
    for (const e of events) { if (e.type === 'open') run(night.arrived()); else if (e.type === 'leave') run(night.gone()); else if (e.type === 'upstairs') run(night.enterRoom()); else if (e.type === 'pay') now.col -= e.col; else if (e.type === 'board') for (const { clue } of NOTICES) night.read(clue); }
  };
  const talk = () => { for (let i = 0; i < 20 && night.speaking; i++) run(night.next()); };
  const options = () => log.filter((e) => e.type === 'ask').at(-1)?.options.map((o) => o.text);
  const choose = (n) => { run(night.choose(n)); talk(); };
  const untilKnock = () => { for (let i = 0; i < 40 && night.stage === 'evening'; i++) run(night.tick(0.5)); };
  return { night, now, log, run, talk, options, choose, untilKnock,
    use(step) { run(night.use(step)); talk(); }, book() { this.use('bar'); choose(0); }, answerDoor() { untilKnock(); this.use(SIDES[night.here].at === 'door' ? 'door' : 'window'); } };
}

test('Who comes follows the trial and the karma, and somebody always comes', () => {
  assert.deepEqual(visitors(null, 0), []);
  assert.deepEqual(visitors('honorable', 20), ['order', 'merchants']);
  assert.deepEqual(visitors('tactical', 0), ['merchants']);
  assert.deepEqual(visitors('dirty', -25), ['market']);
  assert.deepEqual(visitors('honorable', 9), ['merchants'], 'Lu Hengshan wants karma of 10');
  assert.deepEqual(visitors('honorable', -20), ['market'], 'Bai Xiaoman deals with nobody below -19');
  for (const outcome of OUTCOMES) for (let karma = -120; karma <= 120; karma++) assert.ok(visitors(outcome, karma).length, `${outcome} ${karma}`);
});

// 2026-12-29, by the floor keeper: the winner's room is no longer free, one walks upstairs without a key and only the booked room opens. So the old step 'stairs' is now the door of room 3,
// a second night has to be booked again, and the notices are read one by one.
const MINE = `room-${MY_ROOM}`;
const locked = (t) => t.night.label(MINE).zh === `${MY_ROOM} 號房`;

test('No room before the trial is won; the winner pays for one and goes up', () => {
  const t = table(null, 0); t.use('bar'); assert.equal(t.night.stage, 'idle'); assert.equal(t.night.asking, false); assert.ok(locked(t)); t.use(MINE); assert.equal(t.night.stage, 'idle');
  t.now.outcome = 'tactical'; t.book(); assert.equal(t.night.stage, 'booked'); assert.ok(!locked(t)); assert.equal(t.now.col, PRIZE - PRICES.room);
  t.use(MINE); assert.equal(t.night.stage, 'evening'); assert.equal(t.night.label('bed'), null, 'nobody sleeps before the visit');
});

test('It gets dark in the room; morning comes with sleep, or when one leaves after the visits, and not before', () => {
  const hours = (t) => t.log.filter(({ type }) => type === 'time').map(({ hour }) => hour); const told = (t, text) => t.log.some((e) => e.type === 'say' && e.text === text);
  const early = table('honorable', 20); early.book(); assert.deepEqual(hours(early), []); early.use(MINE); assert.deepEqual(hours(early), ['night']); early.use('door'); assert.equal(early.night.stage, 'booked'); assert.deepEqual(hours(early), ['night'], 'nobody has been yet, so it is still night outside');
  const sleeps = table('tactical', 0); sleeps.book(); sleeps.use(MINE); sleeps.answerDoor(); sleeps.choose(0); assert.equal(sleeps.night.stage, 'quiet'); sleeps.use('bed'); assert.deepEqual(hours(sleeps), ['night', 'morning']); assert.ok(told(sleeps, NARRATION.morning) && !told(sleeps, NARRATION.stayed));
  const leaves = table('tactical', 0); leaves.book(); leaves.use(MINE); leaves.answerDoor(); leaves.choose(0); leaves.use('door'); assert.equal(leaves.night.stage, 'done'); assert.deepEqual(hours(leaves), ['night', 'morning']); assert.ok(told(leaves, NARRATION.stayed));
});

test('A clean win: the Order first, then the merchants, one can hear both', () => {
  const t = table('honorable', 20); t.book(); t.use(MINE); t.answerDoor();
  assert.equal(t.night.here, 'order'); t.choose(2); assert.equal(t.night.side, null);
  t.answerDoor(); assert.equal(t.night.here, 'merchants'); t.choose(0);
  assert.equal(t.night.side, 'merchants'); assert.equal(t.night.stage, 'quiet'); t.use('bed'); assert.equal(t.night.stage, 'done'); assert.ok(locked(t));
  assert.equal(t.log.filter((e) => e.type === 'joined').length, 1);
});

test('Whoever has joined the Order is asked nothing more by the merchants', () => {
  const t = table('honorable', 20); t.book(); t.use(MINE); t.answerDoor(); t.choose(0); const asked = t.log.filter((e) => e.type === 'ask').length;
  t.answerDoor(); assert.equal(t.log.filter((e) => e.type === 'ask').length, asked); assert.equal(t.night.side, 'order'); assert.equal(t.night.stage, 'quiet');
});

test('The market knocks at the window; the door only leads out', () => {
  const t = table('dirty', -25); t.book(); t.use(MINE); t.untilKnock();
  assert.deepEqual(t.log.filter((e) => e.type === 'knock').at(-1), { type: 'knock', at: 'window' }); assert.equal(t.night.label('door').zh, '離開房間'); assert.ok(t.night.label('window'));
  t.use('window'); t.choose(0); assert.equal(t.night.side, 'market');
});

test('The notices in the hall give the better answer, and with it the better terms', () => {
  for (const [outcome, karma, side] of [['honorable', 20, 'order'], ['tactical', 0, 'merchants'], ['dirty', -25, 'market']]) {
    const plain = table(outcome, karma); plain.book(); plain.use(MINE); plain.answerDoor();
    assert.equal(plain.options()[1], VISITS[side].more[0]); plain.choose(1); assert.equal(plain.options().length, 2); plain.choose(0); assert.equal(plain.night.won, false);
    const t = table(outcome, karma); t.use('board'); t.book(); t.use(MINE); t.answerDoor();
    assert.equal(t.options()[1], VISITS[side].clever[0]); t.choose(1); t.choose(0); assert.equal(t.night.side, side); assert.equal(t.night.won, true);
    assert.deepEqual(sideFlags(t.night.side, t.night.won), [SIDES[side].flag, 'flag_f031_side_terms_won']);
  }
  assert.deepEqual(sideFlags(null), []);
});

test('The news: a hint for nothing, everything for 300 Col, and what one has paid for one hears again', () => {
  const free = table('honorable', 20); free.use('bar'); free.choose(1); free.choose(1); assert.equal(free.now.col, PRIZE); assert.match(free.log.at(-1).text, /佈告欄/); for (const side of Object.keys(SIDES)) assert.equal(free.night.knows(side), false);
  for (const [outcome, karma] of [['honorable', 20], ['tactical', 0], ['dirty', -25]]) {
    const t = table(outcome, karma); t.use('bar'); t.choose(1); t.choose(0); assert.equal(t.now.col, PRIZE - PRICES.news); const list = visitors(outcome, karma);
    for (const side of Object.keys(SIDES)) assert.equal(t.night.knows(side), list.includes(side), `${outcome} ${side}`);
    assert.equal(t.options().length, 3); t.choose(1); assert.equal(t.now.col, PRIZE - PRICES.news, 'nobody pays twice'); t.choose(0); assert.equal(t.night.stage, 'booked'); t.use(MINE); t.answerDoor(); assert.equal(t.options()[1], VISITS[list[0]].clever[0]);
    for (const line of paidNews(list)) assert.match(line, /^白小滿：「.+」$/);
  }
});

test('Without the money there is still a room, and nothing goes below zero', () => {
  const t = table('tactical', 0); t.now.col = 250; t.use('bar'); assert.match(t.log.at(-1).options[0].note, /記帳/); t.choose(1); assert.deepEqual(t.options(), ['先聽免費的就好。', '不用了，謝謝。']); t.choose(1); t.choose(0);
  assert.equal(t.night.stage, 'booked'); assert.equal(t.now.col, 250); assert.ok(!locked(t));
});

test('Every door upstairs answers, and only the booked one opens', () => {
  const t = table('tactical', 0); t.book();
  for (const n of [1, 2, 3, 4, 5]) { assert.ok(t.night.has(`room-${n}`)); if (n === MY_ROOM) continue; const before = t.log.length; t.use(`room-${n}`); assert.deepEqual(t.log.slice(before), [{ type: 'say', text: DOORS[n] }]); assert.equal(t.night.stage, 'booked'); }
  t.use(MINE); assert.equal(t.night.stage, 'evening');
});

test('The board: every side has its clue on it, and one turns from paper to paper', () => {
  assert.deepEqual(NOTICES.map(({ clue }) => clue).filter(Boolean).sort(), Object.keys(SIDES).sort()); assert.equal(new Set(NOTICES.map(({ id }) => id)).size, 8);
  for (const { kind, from, title, lines, place } of NOTICES) assert.ok(kind && from && title && lines.length >= 2 && place);
  assert.match(NOTICES.find(({ id }) => id === 'inn').lines.join(''), new RegExp(`${PRICES.room} Col.*${PRICES.news} Col`)); assert.match(NOTICES.find(({ id }) => id === 'trial').reward, /3,000/);
  assert.equal(turnTo(0, -1), 7); assert.equal(turnTo(7, 1), 0); assert.equal(turnTo(1, 4), 5); assert.equal(turnTo(5, 4), 1); assert.equal(turnTo(1, -4), 5);
  const t = table('honorable', 20); t.night.read(NOTICES.find(({ clue }) => clue === 'order').clue); assert.equal(t.night.knows('order'), true); assert.equal(t.night.knows('merchants'), false, 'only what one has read');
});

// 2026-12-29, by the floor keeper: they come on the first night only; who wants to join later goes to them, for the plain terms. So the night is no longer booked again
// after `rested` (the old end of this test): the answer is now given at one of the places in `offers`.
test('Nobody is stuck: after any answers one can sleep, and join later where they work', () => {
  for (const outcome of OUTCOMES) for (const karma of [-49, -25, -20, -19, 0, 9, 10, 20]) for (const first of [0, 1, 2]) for (const second of [0, 1, 2]) {
    const t = table(outcome, karma); t.book(); t.use(MINE);
    for (let guard = 0; t.night.stage !== 'quiet' && guard < 5; guard++) { t.answerDoor(); for (const n of [first, second]) if (t.night.asking) t.choose(Math.min(n, t.options().length - 1)); while (t.night.asking) t.choose(t.options().length - 1); }
    assert.equal(t.night.stage, 'quiet', `${outcome} ${karma} ${first}${second}`); t.use('bed'); if (t.night.asking) { assert.equal(t.night.side, null); t.choose(t.options().length - 1); }
    if (t.night.side) { assert.equal(t.night.stage, 'done'); continue; }
    assert.equal(t.night.stage, 'rested'); assert.ok(t.night.goal); assert.ok(locked(t), 'one night, one payment'); assert.ok(t.night.offers.length); const paid = t.now.col;
    for (let i = 0; i < 200; i++) t.run(t.night.tick(0.5)); assert.equal(t.night.stage, 'rested', 'nobody knocks again');
    const { step, side } = t.night.offers.at(-1); assert.ok(t.night.has(step)); t.use(step); assert.equal(t.night.asking, true); t.choose(0); assert.equal(t.night.side, side); assert.equal(t.night.won, false); assert.equal(t.now.col, paid, 'joining costs nothing'); assert.deepEqual(t.night.offers, []);
  }
});

/** The first night, with the clue of everybody read, and "let me think" to all; `clever`: with the better answer first. */
function undecided(outcome, karma, { clever = false, sleep = true, ...more } = {}) {
  const t = table(outcome, karma, more); t.use('board'); t.book(); t.use(MINE);
  for (let guard = 0; t.night.stage !== 'quiet' && guard < 3; guard++) { t.answerDoor(); if (clever) t.choose(1); t.choose(t.options().length - 1); }
  if (sleep) { t.use('bed'); if (t.night.asking) t.choose(t.options().length - 1); assert.equal(t.night.stage, 'rested'); } return t;
}
const notes = (t) => t.log.filter((e) => e.type === 'ask').at(-1).options.map(({ note }) => note);

test('Whoever hears both keeps the better terms until bedtime, and is told what waiting costs', () => {
  const t = undecided('honorable', 20, { clever: true, sleep: false }); t.use('bed'); assert.equal(t.options().length, 3); assert.match(notes(t)[0], /條件更好/); assert.match(notes(t)[2], /自己去找.*普通/);
  t.choose(0); assert.equal(t.night.side, 'order'); assert.equal(t.night.won, true); assert.equal(t.night.stage, 'done'); assert.equal(t.log.filter((e) => e.type === 'joined').length, 1); assert.ok(t.log.some((e) => e.type === 'downstairs'));
  const u = undecided('honorable', 20, { sleep: false }); u.use('door'); assert.equal(u.night.asking, true, 'the door asks as well'); u.choose(1); assert.equal(u.night.side, 'merchants'); assert.equal(u.night.won, false);
  const w = undecided('honorable', 20, { sleep: false }); w.use('door'); w.choose(2); assert.equal(w.night.stage, 'rested'); assert.equal(w.log.at(-1).type, 'landing');
  const one = undecided('tactical', 0, { sleep: false }); assert.match(notes(one).at(-1), /只來這一次/); one.use('bed'); assert.equal(one.night.asking, false, 'one visitor has just had the answer'); assert.equal(one.night.stage, 'rested');
});

test('Nobody walks out between two visits', () => {
  const t = table('honorable', 20); t.book(); t.use(MINE); t.answerDoor(); t.choose(2); assert.equal(t.night.stage, 'evening'); t.use('door'); assert.equal(t.night.stage, 'evening'); t.answerDoor(); assert.equal(t.night.here, 'merchants');
});

test('Later: the plain terms, the reason once, and no room or news that would be of no use', () => {
  for (const [outcome, karma, side] of [['honorable', 20, 'order'], ['honorable', 20, 'merchants'], ['tactical', 0, 'merchants'], ['dirty', -25, 'market']]) {
    const t = undecided(outcome, karma, { clever: true }); const { place } = VISITS[side]; assert.ok(t.night.offers.some((one) => one.side === side)); const from = t.log.length;
    t.use(place.step); const said = () => t.log.slice(from).filter(({ text }) => text === place.lost).length; assert.equal(said(), 1); t.choose(t.options().length - 1); assert.equal(t.night.side, null);
    t.use(place.step); assert.equal(said(), 1, 'said once'); t.choose(0); assert.equal(t.night.side, side); assert.equal(t.night.won, false); assert.deepEqual(sideFlags(t.night.side, t.night.won), [SIDES[side].flag]);
  }
  const t = undecided('tactical', 0); t.use('bar'); assert.ok(!t.options().some((text) => /房間|消息/.test(text))); assert.ok(!t.log.some(({ text }) => text === VISITS.merchants.place.lost), 'nothing was promised, nothing is lost');
});

test('Karma after the night: a side that no longer trusts the player says so, and another takes them', () => {
  const t = undecided('honorable', 20); assert.deepEqual(t.night.offers.map(({ side }) => side), ['order', 'merchants']);
  t.now.karma = 5; assert.deepEqual(t.night.offers.map(({ side }) => side), ['merchants']); t.use('officer'); assert.equal(t.log.at(-1).text, VISITS.order.place.no); assert.equal(t.night.asking, false);
  t.now.karma = -30; assert.deepEqual(t.night.offers.map(({ side }) => side), ['market']); t.use('bar'); assert.equal(t.log.at(-1).text, VISITS.merchants.place.no); t.use('messenger'); assert.ok(t.log.some(({ text }) => text === VISITS.market.place.fresh));
  t.now.karma = 20; t.night.walkOff(); t.use('officer'); t.choose(0); assert.equal(t.night.side, 'order'); assert.equal(t.night.goal, '', 'one stands before him already');
});

test('The messenger keeps his other business for those who have not decided', () => {
  const t = undecided('dirty', -25); t.use('messenger'); assert.ok(!t.log.at(-1).text.startsWith('密探'), 'the messenger speaks for himself'); const n = t.options().indexOf('有別的工作嗎？'); assert.ok(n > 0); t.choose(n); assert.equal(t.log.at(-1).type, 'work'); assert.equal(t.night.side, null); assert.equal(t.night.asking, false);
});

test('While the ledger waits the Order takes nobody in; the arrow leads elsewhere', () => {
  let open = true; const t = undecided('honorable', 20, { caseOpen: () => open }); assert.equal(t.night.has('officer'), false); assert.deepEqual(t.night.target, { room: 'greystone-inn', step: 'bar' }); open = false; assert.equal(t.night.has('officer'), true); assert.equal(t.night.target.step, 'officer');
});

test('Going down before opening keeps the room; walking off ends a talk', () => {
  const t = table('tactical', 0); t.book(); t.use(MINE); t.run(t.night.use('door')); assert.equal(t.night.stage, 'booked'); assert.ok(!locked(t)); assert.equal(t.log.at(-1).type, 'landing');
  t.use(MINE); t.untilKnock(); t.run(t.night.leaveRoom()); assert.equal(t.night.stage, 'booked');
  const u = table('tactical', 0); u.use('bar'); assert.equal(u.night.asking, true); assert.equal(u.night.spot, 'bar'); u.run(u.night.walkOff()); assert.equal(u.night.asking, false); assert.equal(u.night.stage, 'idle');
});

test('At karma -50 the inn turns one away and the market takes one in', () => {
  const t = table('dirty', -50); assert.equal(t.night.has('messenger'), false); t.use('bar'); assert.equal(t.night.stage, 'idle'); assert.equal(t.night.has('messenger'), true);
  t.use('messenger'); t.choose(1); assert.equal(t.night.side, null); t.use('messenger'); t.choose(0); assert.equal(t.night.side, 'market'); assert.equal(t.night.has('messenger'), false);
});

test('Lu Hengshan greets his own people, but not while the ledger waits', () => {
  let open = true; const t = table('honorable', 20, { caseOpen: () => open }); t.book(); t.use(MINE); t.answerDoor(); t.choose(0);
  assert.equal(t.night.has('officer'), false); open = false; assert.equal(t.night.has('officer'), true);
  t.answerDoor(); t.use('bed'); assert.match(t.night.goal, /陸衡山/); t.use('officer'); assert.equal(t.night.goal, '');
});

test('The journal says what one has, and no line has an empty place', () => {
  assert.match(nightNote({ side: 'merchants', termsWon: true })[1], /一成半/); assert.doesNotMatch(nightNote({ side: 'merchants', termsWon: false })[1], /一成半/);
  for (const { place, think } of Object.values(VISITS)) for (const line of [...think, place.hello, place.fresh, place.lost, place.yes, place.think, place.no ?? place.yes]) assert.match(line, /^.+：「.+」$/);
  assert.match(nightNote({ outcome: 'tactical', night: 'rested' })[1], /不會再來/);
  for (const words of Object.values(VISITS)) for (const outcome of OUTCOMES) for (const karma of [-30, 0, 20]) for (const line of words.hello({ outcome, karma })) assert.match(line, /^.+：「.+」$/);
});
