import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync("index.html", "utf8");
const script = html.match(/<script>([\s\S]*)<\/script>/)?.[1];
if (!script) throw new Error("App script not found");

const storage = new Map();
const context = {
  console,
  Math,
  Date,
  JSON,
  Intl,
  setTimeout: () => 0,
  clearTimeout: () => {},
  setInterval: () => 0,
  clearInterval: () => {},
  requestAnimationFrame: (fn) => fn(),
  confirm: () => true,
  Audio: function Audio() { return { play: () => Promise.resolve(), volume: 0 }; },
  Notification: function Notification() {},
  localStorage: {
    getItem: (key) => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key)
  },
  sessionStorage: {
    getItem: (key) => storage.get(`session:${key}`) || null,
    setItem: (key, value) => storage.set(`session:${key}`, String(value)),
    removeItem: (key) => storage.delete(`session:${key}`)
  },
  document: {
    getElementById: () => ({ innerHTML: "", textContent: "", hidden: true, addEventListener: () => {}, querySelectorAll: () => [], appendChild: () => {}, style: {} }),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ className: "", textContent: "", hidden: true, addEventListener: () => {}, appendChild: () => {}, style: {} })
  },
  window: {}
};
context.window = context;
vm.createContext(context);

const qaCode = `
${script.replace(/\\n\\s*render\\(\\);\\s*\\n\\s*startTimer\\(\\);\\s*$/, "")}

function qaAssert(checks, condition, id, severity, table, hand, expected, actual, fix) {
  if (!condition) checks.push({ id, severity, table, hand, expected, actual, fix });
}
function qaCardSet(game) {
  return [...Object.values(game.playerCards || {}).flat(), ...(game.boardCards || [])].filter(Boolean);
}
function qaPrepareTable(table) {
  state.sessions = state.sessions.filter((session) => session.tableId !== table.id);
  const seats = table.demo ? 4 : 9;
  for (let index = 0; index < seats; index += 1) {
    const userId = 7000 + table.id * 20 + index;
    if (!state.users.some((user) => user.id === userId)) {
      state.users.push({ id: userId, username: "QA" + table.id + "_" + (index + 1), password: "qa", role: "PLAYER", status: "ACTIVE", balance: table.buyIn || table.entryFee || 10000, activeTableId: table.id, playerLevel: 3, monthlyPlayVolume: 0, monthlyPlayVolumeMonth: monthKey(), levelRewardsGranted: {}, totalLevelRewardsGranted: 0, totalWon: 0, totalLost: 0, totalDeposited: 0, totalWithdrawn: 0, pendingPenaltyDebt: 0, createdAt: now() });
    }
    state.sessions.push({ id: uid("qa"), userId, tableId: table.id, entryTime: now(), entryChips: 1000000, currentTableChips: 1000000, timeoutCount: 0, timeoutPenaltyStage: 0, connectionStatus: "ONLINE", status: "ACTIVE", ready: true, folded: false, acted: false, betThisRound: 0, handContribution: 0 });
  }
  state.games[table.id] = makeGame(table.id, "Waiting", 0, 0, null);
  table.progressiveBlinds = true;
  table.blindLevel = 1;
  table.completedHands = 0;
  table.handsThisLevel = 0;
  table.levelStartedAt = now();
}
function qaRunTable(table, hands) {
  const checks = [];
  const dealerSeq = [];
  let duplicateCards = 0;
  let badHoleCards = 0;
  let badBoard = 0;
  let badFlow = 0;
  let badChip = 0;
  qaPrepareTable(table);
  for (let hand = 1; hand <= hands; hand += 1) {
    sessionsForTable(table.id).forEach((session) => {
      session.status = "ACTIVE";
      session.currentTableChips = Math.max(session.currentTableChips, 1000000);
    });
    if (table.demo) resetDemoHand(table.id);
    else resetRealHand(table.id);
    const game = state.games[table.id];
    dealerSeq.push(game.dealerUserId);
    const cards = qaCardSet(game);
    if (new Set(cards).size !== cards.length) duplicateCards += 1;
    if (!Object.values(game.playerCards).every((hole) => hole.length === 2)) badHoleCards += 1;
    if ((game.boardCards || []).length !== 5) badBoard += 1;
    if (game.currentRound !== "Pre-Flop") badFlow += 1;
    const activeSessions = table.demo ? sessionsForTable(table.id) : realSessionsForTable(table.id);
    const before = activeSessions.reduce((sum, session) => sum + Number(session.currentTableChips || 0), 0) + game.pot;
    finishTableHand(table.id);
    const after = activeSessions.reduce((sum, session) => sum + Number(session.currentTableChips || 0), 0) + state.games[table.id].pot + totalRakeForTable(table.id);
    if (Math.abs(before - after) > 100000) badChip += 1;
  }
  const uniqueDealers = new Set(dealerSeq.slice(0, 9)).size;
  qaAssert(checks, duplicateCards === 0, "POKER-QA-001", "Critical", table.name, "1-" + hands, "No duplicate cards", duplicateCards + " hands had duplicates", "Deck shuffle/deal validation");
  qaAssert(checks, badHoleCards === 0, "POKER-QA-002", "Critical", table.name, "1-" + hands, "Every player gets 2 cards", badHoleCards + " bad hands", "Check resetRealHand deal loop");
  qaAssert(checks, badBoard === 0, "POKER-QA-003", "Critical", table.name, "1-" + hands, "5 board cards generated", badBoard + " bad hands", "Check boardCards generation");
  qaAssert(checks, badFlow === 0, "POKER-QA-004", "High", table.name, "1-" + hands, "Hand starts Pre-Flop", badFlow + " bad hands", "Check resetRealHand round setup");
  qaAssert(checks, uniqueDealers >= Math.min(9, sessionsForTable(table.id).length), "POKER-QA-005", "High", table.name, 9, "Dealer rotates through seats", uniqueDealers + " unique dealers in first orbit", "Check dealerIndex rotation");
  return { table: table.name, hands, finalBlindLevel: table.blindLevel, checks };
}
function qaTableConfigChecks() {
  const checks = [];
  const expected = {
    1: { max: 9, buyIn: 3000, timer: 60 },
    2: { max: 9, buyIn: 5000, timer: 120 },
    3: { max: 9, buyIn: 8000, timer: 180 },
    4: { max: 9, buyIn: 10000 },
    5: { max: 9 },
    6: { max: 9, tournamentKind: "LEVEL_UP" },
    7: { max: 9, entryFee: 0 },
    8: { max: 9, entryFee: 100000 },
    9: { max: 9, tableType: "PRIVATE_TABLE" },
    10: { max: 9, tableType: "PRIVATE_TABLE" }
  };
  Object.entries(expected).forEach(([id, spec]) => {
    const table = tableById(Number(id));
    qaAssert(checks, !!table, "POKER-CONFIG-" + id, "Critical", "Table " + id, 0, "Table exists", "Missing table", "Restore table definition");
    if (!table) return;
    Object.entries(spec).forEach(([key, value]) => qaAssert(checks, table[key] === value, "POKER-CONFIG-" + id + "-" + key, "High", table.name, 0, key + " = " + value, table[key], "Fix tableDefaults"));
  });
  return checks;
}
function qaPrivateInviteChecks() {
  const checks = [];
  [9, 10].forEach((tableId) => {
    const table = tableById(tableId);
    const user = { id: 88000 + tableId, username: "private_qa_" + tableId, role: "PLAYER", status: "ACTIVE", balance: tournamentEntryFee(table), activeTableId: null };
    state.users.push(user);
    qaAssert(checks, !visibleTablesForUser(user).some((item) => item.id === tableId), "POKER-PRIVATE-VIS-" + tableId, "High", table.name, 0, "Non-invited player cannot see private table", "Visible before invite", "Fix visibleTablesForUser");
    qaAssert(checks, !canEnterTable(user, table), "POKER-PRIVATE-JOIN-" + tableId, "High", table.name, 0, "Non-invited player cannot join", "Join allowed before invite", "Fix canEnterTable private gate");
    state.privateInvitations.push({ id: uid("qa_invite"), tableId, userId: user.id, status: "ACCEPTED", createdAt: now(), updatedAt: now() });
    qaAssert(checks, visibleTablesForUser(user).some((item) => item.id === tableId), "POKER-PRIVATE-VIS-ACCEPT-" + tableId, "High", table.name, 0, "Accepted invite makes table visible", "Still hidden after invite", "Fix visibleTablesForUser invite logic");
    qaAssert(checks, canEnterTable(user, table), "POKER-PRIVATE-JOIN-ACCEPT-" + tableId, "High", table.name, 0, "Accepted invite can join", "Join denied after invite", "Fix canEnterTable invite logic");
  });
  return checks;
}
function qaTournamentCycleChecks(table) {
  const checks = [];
  if (!isTournamentTable(table) || table.demo) return checks;
  qaPrepareTable(table);
  const beforeBalances = new Map(realSessionsForTable(table.id).map((session) => [session.userId, state.users.find((user) => user.id === session.userId)?.balance || 0]));
  state.currentUserId = 1;
  endTournament(table.id);
  const game = state.games[table.id];
  const latest = state.tournamentResults[0];
  qaAssert(checks, game.status === "ENDED", "POKER-TOUR-END-" + table.id, "High", table.name, "cycle", "Tournament ends cleanly", game.status, "Fix endTournament status");
  qaAssert(checks, latest?.tableId === table.id, "POKER-TOUR-RESULT-" + table.id, "High", table.name, "cycle", "Tournament result saved", latest?.tableId, "Fix tournamentResults write");
  qaAssert(checks, latest?.winners?.length === 3, "POKER-TOUR-PRIZES-" + table.id, "High", table.name, "cycle", "Top 3 rewards distributed", latest?.winners?.length || 0, "Fix prize distribution");
  const prizePool = Number(table.prizePool || table.rewardChips || 0);
  const paid = (latest?.winners || []).reduce((sum, winner) => sum + Number(winner.payout || 0), 0);
  qaAssert(checks, paid === prizePool, "POKER-TOUR-POOL-" + table.id, "High", table.name, "cycle", "Paid prizes equal prize pool", paid + " vs " + prizePool, "Fix payout percentages");
  (latest?.winners || []).forEach((winner) => {
    const user = state.users.find((item) => item.id === winner.userId);
    qaAssert(checks, Number(user?.balance || 0) >= Number(beforeBalances.get(winner.userId) || 0), "POKER-TOUR-REWARD-" + table.id + "-" + winner.rank, "Medium", table.name, "cycle", "Winner balance receives reward", user?.balance, "Fix balance payout");
  });
  return checks;
}
function qaEarlyLeavePenaltyChecks() {
  const checks = [];
  const table = tableById(9);
  const user = { id: 89100, username: "early_leave_qa", password: "qa", role: "PLAYER", status: "ACTIVE", balance: 200, activeTableId: table.id, playerLevel: 3, monthlyPlayVolume: 0, monthlyPlayVolumeMonth: monthKey(), levelRewardsGranted: {}, totalLevelRewardsGranted: 0, totalWon: 0, totalLost: 0, totalDeposited: 0, totalWithdrawn: 0, pendingPenaltyDebt: 0, createdAt: now() };
  state.users.push(user);
  const session = { id: uid("early"), userId: user.id, tableId: table.id, entryTime: new Date(Date.now() - 10 * 60000).toISOString(), entryChips: 1000, currentTableChips: 2000, status: "ACTIVE", earlyLeavePenaltyApplied: false };
  state.sessions.push(session);
  applyTournamentEarlyLeavePenalty(session);
  qaAssert(checks, user.playerLevel === 2, "POKER-EARLY-LVL", "High", table.name, "early leave", "Level decreases by one", user.playerLevel, "Fix applyTournamentEarlyLeavePenalty");
  qaAssert(checks, user.pendingPenaltyDebt === 340, "POKER-EARLY-DEBT", "High", table.name, "early leave", "Debt stores unpaid 500 + 4% profit minus available balance", user.pendingPenaltyDebt, "Fix pending debt calculation");
  const afterDebtWin = applyPendingPenaltyDebt(user, 1000, table.id);
  qaAssert(checks, afterDebtWin === 660 && user.pendingPenaltyDebt === 0, "POKER-DEBT-DEDUCT", "High", table.name, "future win", "Future winnings deduct debt first", afterDebtWin + " / debt " + user.pendingPenaltyDebt, "Fix applyPendingPenaltyDebt");
  return checks;
}
function qaRankingTests() {
  const checks = [];
  const cases = [
    ["Royal Flush", ["10♠", "J♠", "Q♠", "K♠", "A♠", "2♦", "3♣"], "Royal Flush"],
    ["Straight Flush", ["5♠", "6♠", "7♠", "8♠", "9♠", "2♦", "3♣"], "Straight Flush"],
    ["Four of a Kind", ["A♠", "A♥", "A♦", "A♣", "9♠", "2♦", "3♣"], "Four of a Kind"],
    ["Full House", ["K♠", "K♥", "K♦", "9♣", "9♠", "2♦", "3♣"], "Full House"],
    ["Flush", ["2♥", "5♥", "7♥", "J♥", "K♥", "2♦", "3♣"], "Flush"],
    ["Wheel Straight", ["A♣", "2♦", "3♠", "4♥", "5♣", "K♦", "9♠"], "Straight"],
    ["Ace High Straight", ["10♣", "J♦", "Q♠", "K♥", "A♣", "2♦", "9♠"], "Straight"],
    ["Three of a Kind", ["Q♣", "Q♦", "Q♠", "7♥", "A♣", "2♦", "9♠"], "Three of a Kind"],
    ["Two Pair", ["Q♣", "Q♦", "7♠", "7♥", "A♣", "2♦", "9♠"], "Two Pair"],
    ["One Pair", ["Q♣", "Q♦", "4♠", "7♥", "A♣", "2♦", "9♠"], "One Pair"],
    ["High Card", ["Q♣", "J♦", "4♠", "7♥", "A♣", "2♦", "9♠"], "High Card"]
  ];
  cases.forEach(([name, cards, expected], index) => qaAssert(checks, evaluateSeven(cards).name === expected, "POKER-RANK-" + String(index + 1).padStart(2, "0"), "Critical", "Evaluator", name, expected, evaluateSeven(cards).name, "Fix evaluateSeven"));
  return checks;
}
const qaTables = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(tableById).filter(Boolean);
const results = qaTables.map((table) => qaRunTable(table, 500));
const demoTable = state.tables.find((table) => table.demo);
const demoChecks = [];
qaAssert(demoChecks, !!demoTable, "POKER-DEMO-001", "High", "Demo Table", 0, "Demo table exists", "No demo table found", "Restore Demo Table table definition");
if (demoTable) {
  demoTable.max = 9;
  results.push(qaRunTable(demoTable, 500));
}
const tournamentChecks = [6, 7, 8, 9, 10].flatMap((id) => qaTournamentCycleChecks(tableById(id)));
const allBugs = [...qaRankingTests(), ...qaTableConfigChecks(), ...qaPrivateInviteChecks(), ...qaEarlyLeavePenaltyChecks(), ...tournamentChecks, ...demoChecks, ...results.flatMap((result) => result.checks)];
globalThis.__QA_RESULT__ = {
  totalHands: results.reduce((sum, result) => sum + result.hands, 0),
  results,
  bugs: allBugs,
  criticalOrHigh: allBugs.filter((bug) => ["Critical", "High"].includes(bug.severity)).length
};
`;

vm.runInContext(qaCode, context, { timeout: 120000 });
console.log(JSON.stringify(context.__QA_RESULT__, null, 2));
