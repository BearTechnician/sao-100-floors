/**
 * The first night (floors/floor-031/quests/quest-main-twin-crest.md, act 1 item 4 and act 2 item 1): whoever has won the trial of swords gets a room
 * at the Greystone Inn; after dark the sides that took notice come to the door, and the player decides whether to join one. ai_assisted: true
 * How one won and the player's karma decide who comes. Whoever knows what troubles a visitor has one better answer, and with it the better terms: one finds
 * it out on the notice board (free, quests/notices.js) or buys it from Bai Xiaoman, who also says who will come.
 * They come on that one night only. Whoever has not decided by the morning has to go to them, where they work, and gets the plain terms (VISITS[side].place).
 * The purse belongs to the page: `purse()` says what is in it, a `pay` event takes something out. Not here: the other three places to sleep.
 * No DOM and no three.js. The words are drafts: the floor keeper has the last word.
 */
import { readingTime } from './arrival.js';

/** side -> its name, its flag and who speaks for it (a kind of villagers.js). `at`: where they knock. */
export const SIDES = {
  order: { zh: '守秩軍', faction: 'Order', flag: 'flag_f031_side_order', who: 'guard', at: 'door' },
  merchants: { zh: '中立商會', faction: 'Merchants', flag: 'flag_f031_side_merchants', who: 'townswoman', at: 'door' },
  market: { zh: '地下暗影黑市', faction: 'Black Market', flag: 'flag_f031_side_market', who: 'ranger', at: 'window' },   // Bai Xiaoman lets none of them in by the door
};
/** Story flags of the side one has joined; `won`: on the better terms. */
export const sideFlags = (side, won = false) => (side ? [SIDES[side].flag, ...(won ? ['flag_f031_side_terms_won'] : [])] : []);

/** Who comes, in this order. The limits of karma are those in the files of Lu Hengshan, Bai Xiaoman and Nightcrow; between them somebody always comes. */
export function visitors(outcome, karma) {
  if (!outcome) return [];
  if (outcome === 'dirty' || karma <= -20) return ['market'];
  return outcome === 'honorable' && karma >= 10 ? ['order', 'merchants'] : ['merchants'];
}
const TURNED_AWAY = -50;         // at this karma Bai Xiaoman gives nobody a room
export const PRICES = { room: 600, news: 300 };   // Col, floors/floor-031/npcs/npc-bai-xiaoman.md
export const PRIZE = 3000;       // Col for the winner of the trial, floors/floor-031/environment.yaml
export const MY_ROOM = 3;        // number on the door of the player's room, see rooms/inn-landing.js
export const inCol = (n) => `${String(n).replace(/\B(?=(\d{3})+$)/g, ',')} Col`;
const WAIT = { first: 5, next: 4.5, again: 9 };   // seconds until the knock, until the next one, until it is repeated

const LU = '陸衡山：'; const BAI = '白小滿：'; const SPY = '密探：'; const ENVOY = '傳令暗使：';
export const VISITS = {
  order: {
    hello: () => [`${LU}「打擾了。我是守秩軍的陸衡山。」`, `${LU}「今天的比試我看了，你贏得很乾淨。守秩軍需要你這樣的人。」`],
    ask: `${LU}「要不要加入我們？」`,
    more: ['加入之後要做什麼？', [`${LU}「巡邏、守門、抓走私的人。規矩很多，但是不會虧待你。」`]],
    clever: ['北門的夜哨一直換人，出了什麼事？', [`${LU}「……你看得很仔細。這件事我正在查，現在不能多說。」`, `${LU}「我就是需要你這種眼力。你加入的話，巡邏徽章現在就給你，在武庫買東西也有折扣。」`]],
    yes: `${LU}「好。休息夠了，就到要塞的駐軍大廳找我。」`, best: `${LU}「收好這枚巡邏徽章。休息夠了，就到要塞的駐軍大廳找我。」`,
    think: [`${LU}「可以。商會應該也會來找你，聽完他們的再決定。」`, `${LU}「我只來這一次。之後想加入的話，就到要塞的駐軍大廳找我。」`],
    place: { room: 'garrison-hall', step: 'officer', goal: '想加入守秩軍，就到要塞的駐軍大廳找陸衡山。', hello: `${LU}「你來了。加入的事，想好了嗎？」`, fresh: `${LU}「你的比試我看了，贏得很乾淨。守秩軍需要你這樣的人。」`,
      lost: `${LU}「先跟你說清楚，那天晚上說的巡邏徽章，已經給別人了。現在加入，要從一般的巡邏做起。」`, yes: `${LU}「好，歡迎你。先熟悉這裡的環境，北門的事等我查清楚，再叫你。」`, think: `${LU}「好，我不催你。想好了再來。」`,
      no: `${LU}「你最近做的事，我都聽說了。現在不能讓你加入，等大家信得過你了，再來找我。」` },
  },
  merchants: {
    hello: ({ outcome, karma }) => [`${BAI}「還沒睡吧？我是來跟你談生意的。」`,
      outcome === 'tactical' ? `${BAI}「今天那場我聽說了。你沒有硬打，是用腦袋贏的，我喜歡。」` : karma >= 10 ? `${BAI}「陸長官剛走吧？先別急著答應他，也聽聽我的。」` : `${BAI}「陸長官本來也想來。不過聽說了你最近做的事，他就沒來了。」`],
    ask: `${BAI}「要不要跟商會合作？」`,
    more: ['合作要做什麼？', [`${BAI}「幫我們看貨、跑腿、打聽消息。不用穿制服，也不用聽誰的命令。」`]],
    clever: ['琥珀一直缺貨，是商路出事了吧？', [`${BAI}「哎呀，這樣你也看得出來。有人擋住了採琥珀的路，我正在頭痛。」`, `${BAI}「跟你這種人合作最省事。鎮上的東西算你便宜一成半，哪裡有好東西可以採，我也告訴你。」`]],
    yes: `${BAI}「合作愉快。以後有事，到櫃檯找我。」`, best: `${BAI}「合作愉快。折扣的事，我會跟雙秤雜貨鋪說好。」`,
    think: [`${BAI}「不急，你慢慢想。」`, `${BAI}「我不會再上來問了。想合作的話，就到樓下櫃檯找我。」`],
    place: { room: 'greystone-inn', step: 'bar', goal: '想跟商會合作，就到灰石旅宿的櫃檯找白小滿。', hello: `${BAI}「你好，又見面了。合作的事，想好了嗎？」`, fresh: `${BAI}「你好，又見面了。商會一直想找你合作，現在有空談嗎？」`,
      lost: `${BAI}「先說好，那天晚上說的折扣已經沒有了。現在合作，就照一般的條件。」`, yes: `${BAI}「合作愉快。以後有事，到櫃檯找我。」`, think: `${BAI}「不急，我每天都在櫃檯。」`,
      no: `${BAI}「合作的事先算了吧。你最近做的事，商會裡有人不放心。」` },
    late: [`${BAI}「看來我晚了一步，你已經答應陸長官了吧。」`, `${BAI}「沒關係，進了旅宿的門就是客人。早點休息。」`],
  },
  market: {
    hello: ({ outcome }) => [`${SPY}「別點燈，也別叫老闆娘。我不想再從二樓跳下去。」`, outcome === 'dirty' ? `${SPY}「今天那把沙子踢得不錯。有人很欣賞你。」` : `${SPY}「你最近做的事，我們都看到了。有人很欣賞你。」`],
    ask: `${SPY}「地下黑市缺人手。要不要來？」`,
    more: ['誰派你來的？', [`${SPY}「大家叫他夜鴉。想見他，先做幾件事給他看。」`]],
    clever: ['貧民窟那個排水鐵柵，就是你們的門吧？', [`${SPY}「眼睛很利。知道那扇門的人，不是我們的人，就是我們的敵人。」`, `${SPY}「你來的話，這塊通行印信就是你的。守門的不會攔你。」`]],
    yes: `${SPY}「好。從貧民窟的排水鐵柵下去，走到最裡面，找傳令暗使。」`, best: `${SPY}「收好印信。下去以後走到最裡面，找傳令暗使，他有事情給你做。」`,
    think: [`${SPY}「可以想。但是我不會再來第二次。」`, `${SPY}「想好了，就從貧民窟的排水鐵柵下去，走到最裡面，找傳令暗使。我來過這件事，別說出去。」`],
    place: { room: 'black-market', step: 'messenger', goal: '想加入黑市，就到地下黑市最裡面找傳令暗使。',
      ask: `${ENVOY}「要不要加入我們？」`, more: ['加入之後要做什麼？', [`${ENVOY}「送貨、開門、盯人。做得好，夜鴉會親自見你。」`]],
      hello: `${ENVOY}「密探說你還在想。現在想好了嗎？」`, fresh: `${ENVOY}「夜鴉一直在找你這種人。」`,
      lost: `${ENVOY}「先告訴你，那塊通行印信已經給別人了。現在加入，要從頭做起。」`, yes: `${ENVOY}「好。要做事的時候，再來找我。」`, think: `${ENVOY}「想好了就回來。」` },
  },
};
export const HOST = {
  before: `${BAI}「歡迎來到灰石旅宿。這幾天的房間都留給試劍會的贏家，等你贏了再來找我吧。」`,
  hello: { honorable: `${BAI}「你好，我想你就是今天比賽的冠軍吧？恭喜你。需要什麼嗎？」`, tactical: `${BAI}「你好，我想你就是今天比賽的冠軍吧？恭喜你。需要什麼嗎？」`, dirty: `${BAI}「你好，我想你就是今天踢沙的那位吧？……沒關係，贏了就是贏了。需要什麼嗎？」` },
  again: `${BAI}「你好，又見面了。需要什麼嗎？」`, more: `${BAI}「還需要什麼嗎？」`,
  idle: `${BAI}「你好，又見面了。想休息的話，大廳隨便坐。」`,
  room: `${BAI}「好的，一晚 ${inCol(PRICES.room)}。這是鑰匙，上二樓，${MY_ROOM} 號房就是。」`, onTick: `${BAI}「錢不夠沒關係，先住吧，帳我記著。這是鑰匙，上二樓，${MY_ROOM} 號房就是。」`,
  offer: `${BAI}「免費的，我只能說個大概。付 ${inCol(PRICES.news)} 的話，我可以跟你說清楚。你要哪一種？」`,
  free: `${BAI}「今晚會有人來找你。想知道更多的話，你可以去看看樓梯旁邊的佈告欄。」`,
  away: `${BAI}「對不起，你現在這個樣子，我不能讓你住。」`,
  order: `${BAI}「守秩軍的人也是客人。要喝茶嗎？」`, merchants: `${BAI}「現在沒有急事，有的話我會叫你。」`, market: `${BAI}「跟你的朋友說一聲，下次請走門，別爬我的窗戶。」`,
};
/** What one hears for the money: who comes tonight and what to talk to them about. */
const PAID = {
  order: [`${BAI}「今晚第一個去找你的，是守秩軍的陸衡山。他想請你加入。」`, `${BAI}「他最近在煩北門夜哨的事，換班表已經改了三次。你跟他提這件事，他會更看重你。」`],
  merchants: [`${BAI}「還有我。商會也想找你合作。」`, `${BAI}「古森的琥珀一直缺貨，我正在頭痛。你跟我談這件事，我會給你更好的條件。」`],
  market: [`${BAI}「今晚來找你的人不走門，會敲二樓的窗戶。他是地下黑市的密探。」`, `${BAI}「貧民窟的排水鐵柵，就是他們進出的門。你跟他提這件事，他會更看重你。」`],
};
export const paidNews = (list) => list.flatMap((side) => (side === 'merchants' && list.length === 1 ? [`${BAI}「老實說，今晚要去找你的人就是我。商會想找你合作。」`, PAID.merchants[1]] : PAID[side]));
/** The other doors upstairs, by their number. The player's own: before one has the key, and after one has joined a side. */
export const DOORS = {
  1: '門上掛著「林默」的名牌。他現在不在房裡。', 2: '門鎖著。裡面有人在打呼。', 4: '門鎖著。門縫裡沒有光，應該沒有人住。', 5: '門上寫著「非請勿進」。這是白小滿的房間。',
};
const MINE = { shut: '門鎖著。想住的話，先到樓下櫃檯找白小滿。', left: '門鎖著。你昨晚住過這間。' };
export const NARRATION = {
  evening: '你在房裡休息到天黑。', door: '有人敲門。', nextDoor: '又有人敲門。', window: '叩、叩。聲音不是從房門來的，是窗戶。',
  more: '好像還有人要來，先等一等。', quiet: '今晚應該不會再有人來了。睡吧。', last: '他們只來今晚這一次。睡覺之前，要不要決定？',
  sent: { order: '你寫了一張字條，請人送去要塞，然後睡了一覺。', merchants: '你下樓跟白小滿說好了，然後睡了一覺。' }, stayed: '你在房裡待到天亮才出來。', morning: '你睡了一覺，下樓時白小滿已經在櫃檯忙了。',
};
/** What Lin Mo tells the winner. */
export const TO_THE_INN = '林默：「去灰石旅宿住一晚吧，就在廣場旁邊。一晚 600 Col，找白小滿就好。」';
const HALL = [`${LU}「你來了。先熟悉這裡的環境，北門的事等我查清楚，再叫你。」`, `${LU}「北門的事我還在查。有消息會叫你。」`];

/**
 * `outcome()`, `karma()`: of the trial and the quests; `caseOpen()`: does Lu Hengshan have to do with the ledger of Zhou Yi's quest now?
 * `tunnel()`: has the player taken the quest of the market's messenger?
 * stage: idle (no room yet) > booked > evening > knock > visit > quiet > rested (slept without joining: from now on the player goes to them, see `offers`) or done.
 * Every call returns events: { type: 'say', text } | { type: 'ask', text, options: [{ text, note }] } | { type: 'answered' } | { type: 'knock', at } |
 * { type: 'time', hour: 'night' | 'morning' } (the sky) | { type: 'open', side, at } (then the page calls arrived()) | { type: 'leave' } (then gone()) | { type: 'joined', side, won } | { type: 'pay', col } |
 * { type: 'work' } the messenger's other business, quests/drain-quest.js | { type: 'board' } (then read(clue) for every notice) | { type: 'upstairs' } into the player's room | { type: 'landing' } out of it | { type: 'downstairs' } after the night.
 */
export function createNight({ outcome = () => null, karma = () => 0, caseOpen = () => false, tunnel = () => false, purse = () => 0 } = {}) {
  let stage = 'idle'; let side = null; let won = false; let bought = false; let refused = false; let reported = false;
  let list = []; let here = null; let been = 0;   // who still comes tonight, who is in the room or at the door, how many have been
  const heard = new Set();        // whose offer the player has heard tonight
  const earned = new Set(); const gone = new Set();   // who has offered the better terms; who has said that those are gone
  const told = new Set(); const knows = new Set();   // who has answered the question about the work; about whom one has found something out
  let clock = 0; let events = []; let talk = null; let asking = null; let spot = null;   // spot: the step at which one talks downstairs
  const emit = (type, more = {}) => events.push({ type, ...more });
  const take = (act) => { events = []; act?.(); return events; };

  function line() { const text = talk.lines[talk.at]; emit('say', { text }); talk.left = readingTime(text) + 0.3; }
  function speak(lines, then = null) { talk = { lines: [lines].flat(), at: 0, left: 0, then }; line(); }
  function goOn() { talk.at += 1; if (talk.at < talk.lines.length) { line(); return; } const { then } = talk; talk = null; then?.(); }
  function ask(text, options) { asking = options; emit('ask', { text, options: options.map(({ text: words, note = '' }) => ({ text: words, note })) }); }

  function join(who, best) { side = who; won = best; emit('joined', { side, won }); }
  function offer(who, best = false) {
    const words = VISITS[who]; const { zh } = SIDES[who];
    const leave = () => emit('leave');
    ask(words.ask, [
      { text: '我加入。', note: `加入${zh}，之後不能換${best ? '。條件更好' : ''}`, act: () => { join(who, best); speak(best ? words.best : words.yes, leave); } },
      ...(best ? [] : knows.has(who) ? [{ text: words.clever[0], note: '你打聽過這件事', act: () => { earned.add(who); speak(words.clever[1], () => offer(who, true)); } }]
        : told.has(who) ? [] : [{ text: words.more[0], act: () => { told.add(who); speak(words.more[1], () => offer(who)); } }]),
      { text: '讓我再想想。', note: been || list.length ? '今晚睡覺之前還可以決定' : '只來這一次。之後要自己去找，條件比較普通', act: () => speak(words.think, leave) },
    ]);
  }
  /** Two have been here and none has had an answer: the last chance to take what was offered tonight. `go`: sleep, or leave the room. */
  function lastWord(go, words) {
    ask(NARRATION.last, [
      ...[...heard].map((who) => ({ text: { order: '寫張字條給陸衡山，說我加入。', merchants: '去跟白小滿說，我要合作。' }[who], note: `加入${SIDES[who].zh}，之後不能換${earned.has(who) ? '。條件更好' : ''}`, act: () => { join(who, earned.has(who)); settle(); emit('downstairs'); emit('say', { text: NARRATION.sent[who] }); } })),
      { text: words, note: '之後要自己去找他們，條件比較普通', act: go },
    ]);
  }
  const undecided = () => stage === 'quiet' && !side && heard.size > 1;

  // ---------- after that night: the player goes to them ----------
  /** Would they take the player now? The same limits as on the night itself. */
  const welcome = (who) => visitors(outcome(), karma()).includes(who);
  function meet(who) {
    const { place } = VISITS[who]; const { ask: question, more } = { ...VISITS[who], ...place }; const { zh } = SIDES[who]; const lost = earned.has(who) && !gone.has(who); if (lost) gone.add(who);
    if (!welcome(who)) { speak(place.no); return; }
    const put = () => ask(question, [
      { text: '我加入。', note: `加入${zh}，之後不能換`, act: () => { join(who, false); stage = 'done'; if (who === 'order') reported = true; speak(place.yes); } },
      ...(told.has(who) ? [] : [{ text: more[0], act: () => { told.add(who); speak(more[1], put); } }]),
      ...(who === 'market' ? [{ text: '有別的工作嗎？', act: () => emit('work') }] : []),   // his quest is open to everybody
      { text: '讓我再想想。', note: '之後還可以再來', act: () => speak(place.think) },
    ]);
    speak([...(refused && who === 'market' ? [`${ENVOY}「旅宿不收你？沒關係，我們收。」`] : []), heard.has(who) ? place.hello : place.fresh, ...(lost ? [place.lost] : [])], put);
  }
  function visit() {
    const words = VISITS[here];
    if (side) { speak(words.late, () => emit('leave')); return; }
    heard.add(here); speak(words.hello({ outcome: outcome(), karma: karma() }), () => offer(here));
  }
  const backDown = () => { if (side || heard.size) { settle(); emit('say', { text: NARRATION.stayed }); } else clear('booked'); };   // nobody has been yet: the night begins again
  /** The night is over. */
  const settle = () => { clear(side ? 'done' : 'rested'); emit('time', { hour: 'morning' }); };
  const clear = (to) => { stage = to; list = []; here = null; talk = null; asking = null; };

  const mine = () => !side && stage === 'booked' && karma() > TURNED_AWAY;   // does the player hold a key?
  /** At the bar: a room for the night, the news, or nothing. */
  function counter(words) {
    const { room, news } = PRICES; const rich = (col) => purse() >= col;
    ask(words, [
      ...(stage === 'booked' ? [] : [{ text: '我想要一間房。', note: rich(room) ? `一晚 ${inCol(room)}` : `一晚 ${inCol(room)}，錢不夠可以先記帳`, act: () => { const pays = rich(room); if (pays) emit('pay', { col: room }); stage = 'booked'; speak(pays ? HOST.room : HOST.onTick); } }]),
      bought ? { text: '剛才的消息，可以再說一次嗎？', act: () => speak(paidNews(visitors(outcome(), karma())), () => counter(HOST.more)) } : { text: '今晚有什麼消息？', act: () => ask(HOST.offer, [
        ...(rich(news) ? [{ text: '請跟我說清楚一點。', note: `付 ${inCol(news)}`, act: () => { emit('pay', { col: news }); bought = true; const list = visitors(outcome(), karma()); for (const who of list) knows.add(who); speak(paidNews(list), () => counter(HOST.more)); } }] : []),
        { text: '先聽免費的就好。', note: '0 Col', act: () => speak(HOST.free) },
        { text: '不用了，謝謝。', act: () => counter(HOST.more) },
      ]) },
      { text: '沒事，我只是看看。', act: () => {} },
    ]);
  }

  const steps = {
    bar: {
      label: () => ['與白小滿交談', 'Talk to Bai Xiaoman'],
      use() {
        if (side) return speak(HOST[side]);
        if (!outcome()) return speak(HOST.before);
        if (stage === 'rested') return welcome('merchants') || (heard.has('merchants') && karma() > TURNED_AWAY) ? meet('merchants') : speak(karma() > TURNED_AWAY ? HOST.idle : HOST.away);   // no more rooms and news: they would be of no use
        if (karma() <= TURNED_AWAY) { refused = true; return speak(HOST.away); }
        return counter(stage === 'idle' ? HOST.hello[outcome()] : HOST.again);
      },
    },
    board: { label: () => ['看佈告欄', 'Read the notice board'], use() { emit('board'); } },
    ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`room-${n}`, {
      label: () => (n === MY_ROOM && mine() ? [`用鑰匙打開 ${n} 號房`, `Unlock room ${n}`] : [`${n} 號房`, `Room ${n}`]),
      use() { if (n !== MY_ROOM) speak(DOORS[n]); else if (mine()) emit('upstairs'); else speak(side ? MINE.left : MINE.shut); },
    }])),
    door: {
      label: () => (stage === 'knock' && SIDES[here].at === 'door' ? ['開門', 'Open the door'] : stage === 'visit' ? null : ['離開房間', 'Leave the room']),
      use() { if (stage === 'knock' && SIDES[here].at === 'door') return open(); if (stage === 'evening' && been) return speak(NARRATION.more); const leave = () => { backDown(); emit('landing'); }; return undecided() ? lastWord(leave, '先離開。') : leave(); },
    },
    window: { label: () => (stage === 'knock' && SIDES[here].at === 'window' ? ['開窗', 'Open the window'] : null), use: open },
    bed: { label: () => (stage === 'quiet' ? ['睡覺', 'Sleep'] : null), use() { const sleep = () => { settle(); emit('downstairs'); emit('say', { text: NARRATION.morning }); }; if (undecided()) lastWord(sleep, '先睡覺。'); else sleep(); } },
    // Whom the inn turns away finds the black market waiting; nobody is left without a side to join.
    messenger: { label: () => ['與傳令暗使交談', 'Talk to the messenger'], use: () => meet('market') },
    officer: { label: () => ['與陸衡山交談', 'Talk to Lu Hengshan'], use() { if (!side) return meet('order'); speak(HALL[reported ? 1 : 0]); reported = true; } },
  };
  function open() { stage = 'visit'; talk = null; emit('open', { side: here, at: SIDES[here].at }); }
  const serves = {
    messenger: () => !side && ((refused && karma() <= TURNED_AWAY) || (stage === 'rested' && welcome('market'))),
    officer: () => !caseOpen() && karma() > TURNED_AWAY && (side === 'order' || (stage === 'rested' && !side && (welcome('order') || heard.has('order')))),
  };
  /** Where one can still join, after the night: at least one place at any time. */
  const offers = () => (side || stage !== 'rested' ? [] : visitors(outcome(), karma()).filter((who) => who !== 'order' || !caseOpen()).map((who) => { const { room, step, goal } = VISITS[who].place; return { side: who, room, step, goal }; }));

  return {
    get stage() { return stage; }, get side() { return side; }, get won() { return won; }, /** Does the player know what troubles this side? */ knows: (who) => knows.has(who), get here() { return here; },
    /** Who will come if one goes upstairs now, so that they can be loaded in time. */
    get expected() { return visitors(outcome(), karma()); },
    get offers() { return offers(); },
    has: (step) => Object.hasOwn(steps, step) && (serves[step]?.() ?? true),
    label(step) { if (asking) return null; const words = steps[step].label(); return words && { zh: words[0], en: words[1] }; },
    use: (step) => take(() => { spot = step; steps[step].use(); }),
    /** Is somebody speaking (F goes on), or is an answer wanted? */
    get speaking() { return !!talk && (stage === 'visit' || !!talk.then || talk.lines.length > 1); }, get asking() { return !!asking; },
    /** While this holds nobody swings a sword. */
    get occupied() { return stage === 'visit' || !!asking; },
    next: () => take(() => { if (talk) goOn(); }),
    choose: (n) => take(() => { const one = asking?.[n]; if (!one) return; asking = null; emit('answered'); one.act(); }),
    /** The player walked off in the middle of a talk downstairs. */
    walkOff: () => take(() => { if (stage === 'visit') return; if (asking) emit('answered'); asking = null; talk = null; spot = null; }),
    get spot() { return talk || asking ? spot : null; },
    /** The player is in the guest room and it gets dark. */
    enterRoom: () => take(() => { stage = 'evening'; list = visitors(outcome(), karma()); here = null; been = 0; heard.clear(); clock = WAIT.first; talk = null; asking = null; emit('time', { hour: 'night' }); emit('say', { text: NARRATION.evening }); }),
    /** Out of the guest room without its door: the night begins again. */
    leaveRoom: () => take(() => { if (asking) emit('answered'); backDown(); }),
    /** The visitor stands before the player / is out of the room again. */
    arrived: () => take(visit),
    gone: () => take(() => { here = null; been += 1; if (list.length) { stage = 'evening'; clock = WAIT.next; } else { stage = 'quiet'; emit('say', { text: NARRATION.quiet }); } }),
    tick: (dt) => take(() => {
      if (talk && (talk.left -= dt) <= 0) goOn();
      if (stage !== 'evening' && stage !== 'knock') return;
      clock -= dt; if (clock > 0) return;
      const first = stage === 'evening'; if (first) { stage = 'knock'; here = list.shift(); }
      const { at } = SIDES[here]; clock = WAIT.again; emit('knock', { at });
      if (first) emit('say', { text: at === 'window' ? NARRATION.window : been ? NARRATION.nextDoor : NARRATION.door });
    }),
    /** A notice has been read; `clue` as in quests/notices.js. */
    read(clue) { if (clue) knows.add(clue); },
    /** Where that is, { room, step }, or null: nowhere to go. */
    get target() {
      const at = (room, step) => ({ room, step }); const inn = at('greystone-inn', 'bar'); const market = at('black-market', 'messenger');
      if (stage === 'knock') return at('guest-room', SIDES[here].at); if (stage === 'quiet') return at('guest-room', 'bed'); if (stage === 'evening' || stage === 'visit') return null;
      if (side === 'order') return reported ? null : at('garrison-hall', 'officer');
      if (side === 'market') return tunnel() ? null : market;
      if (side || !outcome()) return null;
      if (stage === 'rested') return at(offers()[0].room, offers()[0].step);
      if (karma() <= TURNED_AWAY) return refused ? market : inn;
      return stage === 'booked' ? at('inn-upstairs', `room-${MY_ROOM}`) : stage === 'idle' ? inn : null;
    },
    /** What to do next, one line for the page; '' = nothing. */
    get goal() {
      const tonight = { evening: '等一等。', knock: here && SIDES[here].at === 'window' ? '有人敲窗戶，去看看。' : '有人敲門，去開門。', visit: '', quiet: '到床邊睡覺。' }[stage]; if (tonight != null) return tonight;
      if (side === 'order') return reported ? '' : '到要塞的駐軍大廳找陸衡山。';
      if (side === 'market') return tunnel() ? '' : '到地下黑市最裡面，找傳令暗使。';
      if (side || !outcome()) return '';
      if (stage === 'rested') return offers()[0].goal;
      if (karma() <= TURNED_AWAY) return refused ? '旅宿不收你。去地下黑市最裡面，找傳令暗使。' : '到廣場旁邊的灰石旅宿，向白小滿要一間房。';
      return { idle: '到廣場旁邊的灰石旅宿，向白小滿要一間房。', booked: `上二樓，打開 ${MY_ROOM} 號房，休息到晚上。` }[stage] ?? '';
    },
  };
}

/** For the journal: [state, text]. */
export function nightNote({ night, side, termsWon, outcome }) {
  if (side) return ['已決定', `你加入了${SIDES[side].zh}。${termsWon ? { order: '你拿到巡邏徽章，武庫有折扣。', merchants: '鎮上的東西便宜一成半，白小滿也會告訴你採集的地點。', market: '你拿到了黑市通行印信。' }[side] : '先從一般的委託做起。'}`];
  if (!outcome) return ['尚未開始', '先贏一場試劍會。看你怎麼贏，晚上會有不同的勢力來找你。'];
  return [night === 'rested' ? '還沒決定' : '進行中', night === 'rested' ? '你還沒決定要加入哪一邊。他們不會再來了，想加入的話，就自己去找他們。' : '到灰石旅宿住一晚，一晚 600 Col。先看看樓梯旁邊的佈告欄，或者向白小滿買消息，晚上談的時候用得上。'];
}
