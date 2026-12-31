'use strict';
/* The question box. It works out answers from the saved attendance on this computer.
   It is not an AI service: nothing typed here is sent anywhere, and it never changes any data.
   When it does not understand a word, it says so instead of guessing. */
(() => {
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const KNOWN = new Set((`a about absence absences absent absentee absentees all alert alerts am an and any anybody anyone are arrive arrived as at attend attendance attended away
be been best by can children class classes contact could count date dates day days desk desks did do does each email emails ever every everybody everyone excuse excused far flag flagged flags for from
get give had has have he her here him his how i in is it kid kids know last late lately lates least let list many me mean missed missing month months more most much my name names need needs no of often on one or our out over
parent parents past percent percentage perfect period please present rate reached reason reasons record recorded she show sit sits sitting so student students submit submitted taken tardies tardy tell than that the their them there these they this those time times to today top total totals
unexcused until up us was we week were what when where which who whole why with without year yesterday you your seat seats seated address highest common worst okay ok hi hello hey thanks thank date's
not never didn't doesn't don't hasn't haven't isn't wasn't weren't aren't none zero forgot forget attendances late's been since school missed miss misses skip skipped if whether currently now right still yet just also then attending currently much per summary history status info information details overview report ${MONTHS.join(' ')} ${DAYS.join(' ')} ${NUMBERS.join(' ')}`).split(/\s+/));

/* ---------- how-to answers, most specific first ---------- */
const HOW = [
  [/restor/, 'Open Class setup, scroll to the bottom and click Restore backup. It replaces everything now in the tracker.'],
  [/back ?up|lose|lost data/, 'Open Class setup, scroll to the bottom and click Download backup. Once a week is a good habit. Keep the file somewhere private.'],
  [/shuffl|random|new seating/, 'Open Class setup and click Shuffle seats. Undo shuffle puts everyone back.'],
  [/apart|separate/, 'Open Class setup, click Keep students apart and add the two students as a pair. Shuffling will not seat them near each other.'],
  [/reason/, 'In Attendance, mark the students absent, then click Absence reasons.'],
  [/excus/, 'In Attendance, click the student\'s desk until it says Excused absence, or click Absence reasons and tick Excused.'],
  [/alert|flag/, 'Open Class setup and scroll to Absence alerts. You can change the number, what counts and the time period, or turn alerts off.'],
  [/(add|save|change|enter).*e-?mail/, 'Open Class setup, click the student, type the Parent email and click Save.'],
  [/e-?mail|contact|message/, 'In Attendance, click Email a parent. The tracker writes the message, and you send it from your own email.'],
  [/spreadsheet|excel|export|download/, 'Open Reports and click Download spreadsheet.'],
  [/print|pdf/, 'Open Reports and click Print. You can choose Save as PDF in the print window.'],
  [/report|month/, 'Open Reports and choose a class and month.'],
  [/total/, 'In Attendance, click Absence totals.'],
  [/reopen|fix|correct|mistake|past|earlier|previous|yesterday|undo/, 'In Attendance, use the arrows or Past days to go to the date, then click the student\'s desk to change the mark.'],
  [/submit/, 'In Attendance, mark who is absent, then click Submit attendance. Everyone else is marked present.'],
  [/\blate\b|tardy/, 'In Attendance, click the student\'s desk twice.'],
  [/absent|attendance|present/, 'In Attendance, type the absent student\'s name and press Enter, or click their desk once. Then click Submit attendance.'],
  [/(add|new|enter|paste|import).*(student|kid|name|roster|class)/, 'Open Class setup and click Add students. Paste the names, one on each line.'],
  [/remove|delete|rename|spelling|change.*name/, 'Open Class setup. Click a student to rename or remove them. To rename a class, change the Class name box.'],
  [/row|desks per|layout/, 'Open Class setup and change Rows or Desks per row.'],
  [/seat|move|drag|desk/, 'Open Class setup and drag the student to another desk, or click the student and then the desk.'],
  [/privat|safe|saved|stored|data/, 'Everything is saved only in this browser on this computer. That includes what you ask here, which is not saved at all.'],
];
const EXAMPLES = ['Who is absent today?', 'Who has the most absences this month?', 'Which classes are not submitted today?', 'How do I excuse an absence?'];

/* ---------- reading the question ---------- */
const lower = s => s.toLowerCase().replace(/[’‘]/g, "'");
const wordsOf = s => (s.replace(/[’‘]/g, "'").match(/[\p{L}\p{M}\p{N}'-]+/gu) || [])
  .map(raw => ({ raw, w: raw.toLowerCase().replace(/^['-]+|['-]+$/g, '').replace(/'s$/, '') })).filter(x => x.w);
/* Position of a run of words inside the question, or -1. */
const runAt = (words, run) => run.length ? words.findIndex((_, i) => run.every((w, k) => words[i + k]?.w === w)) : -1;
const span = (from, to, label) => ({ from, to, label });
const oneDay = d => span(d, d, niceDay(d));
const isReal = (y, m, d) => { const x = new Date(y, m, d, 12); return x.getMonth() === m && x.getDate() === d; };

function readDate(text, students) {
  const t = todayIso(), now = parseDay(t), y = now.getFullYear();
  const cut = m => text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length);
  // With no year given, use the most recent one that is not in the future.
  const pick = (m, d, yr) => {
    if (!isReal(yr || 2024, m, d)) return { bad: true };
    let year = yr || y;
    if (!yr) while (!isReal(year, m, d) || iso(new Date(year, m, d, 12)) > t) year--;
    return oneDay(iso(new Date(year, m, d, 12)));
  };
  const l = lower(text);
  let m, range = null, rest = text;
  const mon = MONTHS.map(x => x.length > 3 ? `${x}|${x.slice(0, 3)}` : x).join('|') + '|sept';
  const monthNo = s => MONTHS.findIndex(x => x.startsWith(s.slice(0, 3)));
  if ((m = l.match(/\b(\d{4})-(\d\d?)-(\d\d?)\b/))) range = pick(m[2] - 1, +m[3], +m[1]);
  else if ((m = l.match(/\b(\d\d?)\/(\d\d?)(?:\/(\d{4}|\d\d))?\b/))) range = pick(m[1] - 1, +m[2], m[3] ? (m[3].length === 2 ? 2000 : 0) + +m[3] : 0);
  else if ((m = l.match(new RegExp(`\\b(${mon})\\.? (\\d\\d?)(?:st|nd|rd|th)?\\b(?:,? (\\d{4}))?`)))) range = pick(monthNo(m[1]), +m[2], +m[3] || 0);
  else if ((m = l.match(new RegExp(`\\b(\\d\\d?)(?:st|nd|rd|th)? (?:of )?(${mon})\\b(?:,? (\\d{4}))?`)))) range = pick(monthNo(m[2]), +m[1], +m[3] || 0);
  else if ((m = l.match(/\btoday\b/))) range = { ...oneDay(t), label: 'today' };
  else if ((m = l.match(/\byesterday\b/))) range = { ...oneDay(shiftDay(t, -1)), label: `yesterday (${shortDay(shiftDay(t, -1))})` };
  else if ((m = l.match(/\b(this|last|past) week\b/))) {
    const monday = shiftDay(t, -((now.getDay() + 6) % 7));
    range = m[1] === 'this' ? span(monday, t, 'this week') : span(shiftDay(monday, -7), shiftDay(monday, -1), 'last week');
  } else if ((m = l.match(/\b(this|last|past) month\b/))) {
    const a = new Date(y, now.getMonth() - (m[1] === 'this' ? 0 : 1), 1, 12);
    range = wholeMonth(a.getFullYear(), a.getMonth());
  } else if ((m = l.match(new RegExp(`\\b(${DAYS.join('|')})\\b`))) && !named(m[1], l, m.index)) {
    let d = t;
    while (parseDay(d).getDay() !== DAYS.indexOf(m[1])) d = shiftDay(d, -1);
    range = oneDay(d);
  } else {
    for (const x of l.matchAll(new RegExp(`\\b(${mon})\\b(?:,? (\\d{4}))?`, 'g'))) {
      if (named(x[1], l, x.index)) continue;
      m = x;
      const k = monthNo(x[1]);
      range = wholeMonth(+x[2] || (k > now.getMonth() ? y - 1 : y), k);
      break;
    }
  }
  if (range && m) {
    rest = cut(m);
    if (/\bsince\s*$/.test(l.slice(0, m.index)) && !range.bad) range = span(range.from, t, `since ${shortDay(range.from)}`);
  }
  return { range, rest };

  function wholeMonth(yy, k) { const f = iso(new Date(yy, k, 1, 12)); return span(f, iso(new Date(yy, k + 1, 0, 12)), 'in ' + monthName(f.slice(0, 7))); }
  /* "April" and "May" can be a student or a plain word. Treat them as dates only when the words around them say so. */
  function named(w, s, i) {
    const clue = /\b(in|on|last|this|of|during|since|for|about)\s*$/.test(s.slice(0, i));
    return !clue && (['may', 'march', 'mar', 'jan', 'sun', 'sat'].includes(w) || students.some(x => x.words.includes(w)));
  }
}

function people() {
  return data.classes.flatMap((c, i) => c.students.map(s => ({ c, i, s, words: wordsOf(s.name).map(x => x.w) })));
}
function findPeople(words, all) {
  const hits = [];
  for (const p of all) {
    const full = runAt(words, p.words);
    const used = [];
    words.forEach((x, i) => {
      if (!p.words.includes(x.w)) return;
      const inFull = full >= 0 && i >= full && i < full + p.words.length;
      if (!inFull && x.w.length < 2) return;
      // "Will" or "Mark" counts as a name only when it is written like one.
      if ((KNOWN.has(x.w) || ['will', 'mark'].includes(x.w)) && !(p.words.length > 1 && inFull) && !(i > 0 && x.raw[0] !== x.raw[0].toLowerCase())) return;
      used.push(i);
    });
    if (used.length) hits.push({ ...p, used, full: full >= 0 });
  }
  // Drop weaker matches: "Ana Smith" should not also bring up every other Ana.
  const best = hits.filter(h => !hits.some(o => o !== h && h.used.every(i => o.used.includes(i)) &&
    (o.used.length > h.used.length || (o.full && !h.full && o.used.length === h.used.length))));
  const now = best.filter(h => !h.s.removed || !best.some(o => !o.s.removed && o.used.join() === h.used.join()));
  const groups = new Map();
  now.forEach(h => groups.set(h.used.join(), [...(groups.get(h.used.join()) || []), h]));
  return { groups: [...groups.values()], used: new Set(now.flatMap(h => h.used)) };
}
/* Number of single-letter edits between two words, for spelling suggestions. */
function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

/* ---------- facts ---------- */
const PICK = {
  any: { test: isAbsent, noun: 'absence', adj: 'absent' },
  absent: { test: m => m === 'absent', noun: 'absence not excused', plural: 'absences not excused', adj: 'absent and not excused' },
  excused: { test: m => m === 'excused', noun: 'excused absence', adj: 'absent and excused' },
  late: { test: m => m === 'late', noun: 'late arrival', adj: 'late' },
  present: { test: m => m === 'present', noun: 'day present', plural: 'days present', adj: 'present' },
};
const countOf = (n, kind) => `${n} ${n === 1 ? PICK[kind].noun : PICK[kind].plural || PICK[kind].noun + 's'}`;
const sentDays = (c, r) => Object.keys(c.days).filter(d => c.days[d].submitted && (!r || (d >= r.from && d <= r.to))).sort();
const daysOf = (p, r, kind) => sentDays(p.c, r).filter(d => PICK[kind].test(p.s && p.c.days[d].marks[p.s.id]));
const when = r => r ? r.label : 'so far';
const title = p => `${p.s.name} (${p.c.name}${p.s.removed ? ', left class' : ''})`;
const cap = s => s[0].toUpperCase() + s.slice(1);

/* ---------- answering ---------- */
let last = null;
const say = (text, items, more) => ({ text, items, ...more });

function answer(text, chosen) {
  const l = lower(text).trim();
  if (!wordsOf(text).length) return say('Type a question first.');
  if (/^(hi|hello|hey|thanks|thank you|ok|okay)\b[\s!.]*$/.test(l)) return say(/^th/.test(l) ? 'You\'re welcome.' : 'Hello. What would you like to know?', null, { ask: EXAMPLES });
  if (/\bhow (do|can|should|would) (i|we|you)\b|\bhow to\b|\bwhere (do|can) (i|we)\b|^help\b/.test(l)) {
    const t = HOW.find(([re]) => re.test(l));
    return t ? say(t[1]) : say('I can explain attendance, excused absences, reasons, alerts, reports, parent emails, seats and backups. Try one of these:', null,
      { ask: ['How do I add students?', 'How do I fix a past day?', 'How do I print a report?', 'How do I make a backup?'] });
  }
  if (/\b(data|answers?|questions?)\b.*\b(saved|stored|private|safe|sent)\b|\b(private|privacy)\b/.test(l)) return say(HOW[HOW.length - 1][1]);
  if (/^(please )?(can you |could you )?(please )?(mark|add|remove|delete|move|submit|excuse|change|rename|shuffle|send|email|undo|set)\b/.test(l)) {
    const t = HOW.find(([re]) => re.test(l));
    return say(`I can only answer questions, not change anything.${t ? ' ' + t[1] : ''}`);
  }

  const all = people();
  if (!all.length) return say('There are no students yet. Add them in Class setup, then ask me again.');
  const { range, rest } = readDate(text, all);
  if (range?.bad) return say('That date does not exist. Please check it.');
  if (range && range.from > todayIso()) return say('That date is in the future, so there is no attendance for it yet.');

  // Class
  let words = wordsOf(rest), scope = null, named = -1;
  for (const c of [...data.classes].sort((a, b) => b.name.length - a.name.length)) {
    const run = wordsOf(c.name).map(x => x.w), at = runAt(words, run);
    if (at >= 0) { scope = c; named = at; words.splice(at, run.length); break; }
  }
  if (!scope) {
    const at = words.findIndex((x, i) => x.w === 'class' && /^\d+$/.test(words[i + 1]?.w || ''));
    if (at >= 0) {
      scope = data.classes[words[at + 1].w - 1];
      if (!scope) return say(`There is no class ${words[at + 1].w}. You have ${data.classes.map(c => c.name).join(', ')}.`);
      words.splice(at, 2);
    } else if (/\b(this|my) class\b/.test(l)) scope = cls();
  }

  // Students
  const found = findPeople(words, all);
  let chosenPeople = [];
  if (scope) {
    const inside = found.groups.map(g => g.filter(p => p.c === scope));
    const miss = inside.findIndex(g => !g.length);
    if (miss >= 0) { const o = found.groups[miss][0]; return say(`${o.s.name} is in ${o.c.name}, not ${scope.name}.`); }
    found.groups = inside;
  }
  for (const g of found.groups) {
    const one = g.length === 1 ? g[0] : g.find(p => chosen?.includes(p.s.id));
    if (!one) return say('Which student do you mean?', null, { pick: g.map(p => ({ label: title(p), text, ids: [...(chosen || []), p.s.id] })) });
    chosenPeople.push(one);
  }

  // Words nobody here knows. Better to say so than to answer a different question.
  const strange = words.filter((x, i) => !found.used.has(i) && !KNOWN.has(x.w) && !/^\d+$/.test(x.w));
  if (strange.length && (!chosenPeople.length || strange.some(x => x.raw[0] !== x.raw[0].toLowerCase()))) {
    const w = strange[0], near = all.filter(p => !p.s.removed && p.words.some(n => n.length > 2 && distance(n, w.w) <= (n.length > 5 ? 2 : 1)));
    if (near.length) return say(`I don't know "${w.raw}". Did you mean:`, null,
      { pick: near.slice(0, 5).map(p => ({ label: title(p), text: text.replace(w.raw, p.s.name), ids: [p.s.id] })) });
    return say(`I don't know the word "${w.raw}". If it is a student, check the spelling. I can only answer questions about this tracker, such as:`, null, { ask: EXAMPLES });
  }

  // What is being asked
  let k = lower(rest);
  const kind0 = /\bnot (been )?excused|\bunexcused|without (an )?excuse|\bno excuse/.test(k) ? 'absent' : /\bexcused\b/.test(k) ? 'excused'
    : /\b(late|lates|tardy|tardies)\b/.test(k) ? 'late' : /\babsen|\bmiss(ed|es|ing)?\b|\baway\b|\bout\b|\bskip/.test(k) ? 'any'
    : /\b(present|here|attend(ed|ing)?)\b/.test(k) ? 'present' : null;
  const num = '(\\d+|' + NUMBERS.join('|') + ')', toN = s => /^\d/.test(s) ? +s : NUMBERS.indexOf(s);
  let n = null, m;
  if ((m = k.match(new RegExp(`\\b(?:more than|over) ${num}\\b`)))) n = toN(m[1]) + 1;
  else if ((m = k.match(new RegExp(`\\bat least ${num}\\b`)) || k.match(new RegExp(`\\b${num}(?:\\+| or more)`)))) n = toN(m[1]);
  const bare = k.replace(/\bnot (been )?(excused|submitted|taken)|without (an )?excuse/g, '');
  const negative = /\b(not|never|no|none|zero|without|isn't|wasn't|weren't|aren't|hasn't|haven't|didn't|doesn't|don't)\b/.test(bare);
  let mode = /\bsubmit|\bforg[eo]t|\btaken\b|missing attendance|(no|without) attendance/.test(k) ? 'submitted'
    : /\balert|\bflag/.test(k) ? 'alerts'
    : /\be-?mails?\b|\bcontact\b|\baddress\b/.test(k) ? 'email'
    : /\breasons?\b|\bwhy\b/.test(k) ? 'reason'
    : n !== null ? 'atleast'
    : /\bperfect\b|\bbest\b/.test(k) ? 'none'
    : /\bmost\b|\btop\b|\bhighest\b|\bworst\b|\boften\b/.test(k) ? 'most'
    : /\brate\b|\bpercent/.test(k) || rest.includes('%') ? 'rate'
    : /\b(sits?|sitting|seats?|seated|desks?)\b/.test(k) || (/\bwhere\b/.test(k) && !kind0) ? 'seat'
    : kind0 ? 'list'
    : /\bhow many\b|\bcount\b|\btotal\b/.test(k) && /\b(students?|kids?|children)\b/.test(k) ? 'size'
    : /\b(which|what) class\b/.test(k) && chosenPeople.length ? 'where' : null;
  if (/\bmissing\b/.test(k) && mode === 'reason') mode = 'noreason';
  if (mode === 'reason' && negative) mode = 'noreason';
  let kind = kind0;

  // "What about Ben?" or "and last month?" carries on from the question before.
  const follow = /^(and|what about|how about)\b/.test(l), they = /\b(he|she|they|him|her|his|them|their)\b/.test(l);
  let period = range;
  if (last && (follow || they) && !chosenPeople.length && last.people.length && !scope) {
    chosenPeople = last.people.map(o => all.find(p => p.s.id === o)).filter(Boolean);
  }
  if (last && follow) {
    if (!mode) { mode = last.mode; kind = kind || last.kind; if (n === null) n = last.n; }
    if (!period) period = last.range;
    if (!scope && !chosenPeople.length) scope = data.classes.find(c => c.id === last.scope) || null;
  }
  last = { people: chosenPeople.map(p => p.s.id), mode, kind, n, range: period, scope: scope?.id };

  if (chosenPeople.length) {
    const parts = chosenPeople.map(p => aboutStudent(p, mode, kind, period));
    return parts.length === 1 ? parts[0] : say(parts.map(x => [x.text, ...(x.items || [])].join('\n')).join('\n\n'));
  }
  if (!mode) return say('I\'m not sure what you\'re asking. I can answer questions about attendance, students, seats and how to use the tracker, such as:', null, { ask: EXAMPLES });
  return aboutGroup({ mode, kind, n, range: period, scope, negative, k });
}

function aboutStudent(p, mode, kind, r) {
  const { c, s } = p, name = title(p);
  if (mode === 'email') return s.email ? say(`${name}: ${s.email}`, null, s.removed ? {} : { email: p }) : say(`${name} has no parent email saved. Add one in Class setup.`);
  if (mode === 'seat') return say(s.seat ? `${name} sits in row ${s.seat[0] + 1}, desk ${s.seat[1] + 1}, counting from the front left of the chart.` : `${name} does not have a desk on the chart.`);
  if (mode === 'where') return say(`${s.name} is in ${c.name}.`);
  if (r && r.from === r.to) {
    const rec = c.days[r.from], mark = rec?.marks[s.id];
    if (!mark) return say(`${name}: nothing is recorded for ${r.label}.`);
    const why = isAbsent(mark) && rec.reasons?.[s.id];
    return say(`${name}: ${LABEL[mark][1].toLowerCase()} ${/^(today|yest)/.test(r.label) ? '' : 'on '}${r.label}.${why ? ` Reason: ${why}.` : isAbsent(mark) && mode === 'reason' ? ' No reason is saved.' : ''}${rec.submitted ? '' : ' That day is not submitted yet.'}`);
  }
  const total = sentDays(c, r).filter(d => c.days[d].marks[s.id]).length;
  if (!total) return say(`${name} has no submitted attendance ${when(r)}.`);
  const line = d => shortDay(d) + (c.days[d].marks[s.id] === 'excused' ? ' (excused)' : '');
  if (mode === 'reason' || mode === 'noreason') {
    const days = daysOf(p, r, 'any');
    return days.length ? say(`Reasons for ${name}, ${when(r)}:`, days.map(d => `${line(d)}: ${c.days[d].reasons?.[s.id] || 'no reason saved'}`)) : say(`${name} has no absences ${when(r)}.`);
  }
  if (mode === 'rate') return say(`${name} attended ${Math.round((total - daysOf(p, r, 'any').length) / total * 100)}% of ${plural(total, 'recorded day')} ${when(r)}. Late days count as attended.`);
  if (kind && kind !== 'any') {
    const days = daysOf(p, r, kind);
    return say(`${name}: ${countOf(days.length, kind)} ${when(r)}, out of ${plural(total, 'recorded day')}.`, kind === 'present' ? null : days.map(shortDay));
  }
  const away = daysOf(p, r, 'any'), exc = daysOf(p, r, 'excused').length, late = daysOf(p, r, 'late').length;
  return say(`${name}: ${countOf(away.length, 'any')}${exc ? ` (${exc} excused)` : ''} and ${countOf(late, 'late')} ${when(r)}, out of ${plural(total, 'recorded day')}.`, away.map(line));
}

function aboutGroup({ mode, kind, n, range, scope, negative, k }) {
  const classes = (scope ? [scope] : data.classes).filter(c => c.students.length);
  const inn = scope ? ` in ${scope.name}` : '';
  if (!classes.length) return say(`${scope.name} has no students yet.`);
  const everyone = classes.flatMap(c => c.students.filter(s => !s.removed).map(s => ({ c, s })));
  const today = { ...oneDay(todayIso()), label: 'today' };
  const label = p => scope ? p.s.name : title(p);

  if (mode === 'size') return say(`You have ${plural(everyone.length, 'student')}${inn}.`, scope ? null : classes.map(c => `${c.name}: ${c.students.filter(s => !s.removed).length}`));
  if (mode === 'where' || mode === 'seat') return say('Tell me which student, for example "Where does Ana sit?"');
  if (mode === 'alerts') {
    const list = alertList().filter(x => !scope || x.c === scope);
    if (!alertRule().on) return say('Absence alerts are turned off. You can turn them on in Class setup.');
    const span = alertRule().period === 'month' ? 'in ' + monthName(day.slice(0, 7)) : 'in total';
    return list.length ? say(`Alerts${inn} ${span}:`, list.map(x => `${label(x)}: ${plural(x.n, 'absence')}${x.handled ? ', handled' : ''}`)) : say(`There are no absence alerts${inn} ${span}.`);
  }
  if (mode === 'email') {
    const none = everyone.filter(p => !p.s.email);
    return none.length ? say(`${plural(none.length, 'student')}${inn} ${none.length === 1 ? 'has' : 'have'} no parent email saved:`, none.map(label)) : say(`Every student${inn} has a parent email saved.`);
  }
  if (mode === 'submitted') {
    const r = range || today;
    if (r.from !== r.to) return say('Ask me about one day at a time, for example "Which classes are not submitted yesterday?"');
    return say(`Attendance for ${r.label}:`, classes.map(c => `${c.name}: ${c.days[r.from]?.submitted ? 'submitted' : 'not submitted'}`));
  }
  if (mode === 'reason' || mode === 'noreason') {
    const rows = [];
    for (const c of classes) for (const d of Object.keys(c.days).filter(d => !range || (d >= range.from && d <= range.to)).sort())
      for (const s of c.students) if (isAbsent(c.days[d].marks[s.id])) {
        const why = c.days[d].reasons?.[s.id];
        if (mode === 'reason' || !why) rows.push(`${label({ c, s })}, ${shortDay(d)}${mode === 'reason' ? ': ' + (why || 'no reason saved') : ''}`);
      }
    const what = mode === 'reason' ? 'Absence reasons' : 'Absences with no reason saved';
    return rows.length ? say(`${what}${inn} ${when(range)}:`, rows) : say(mode === 'reason' ? `There are no absences${inn} ${when(range)}.` : `Every absence${inn} ${when(range)} has a reason saved.`);
  }

  const r = range, counted = kind || 'any';
  const withDays = everyone.filter(p => sentDays(p.c, r).some(d => p.c.days[d].marks[p.s.id]));
  const nothing = say(`No attendance has been submitted${inn} ${when(r)}.`);
  const rank = everyone.map(p => ({ ...p, n: daysOf(p, r, counted).length })).sort((a, b) => b.n - a.n || a.s.name.localeCompare(b.s.name));

  if (mode === 'rate') {
    let total = 0, away = 0;
    classes.forEach(c => sentDays(c, r).forEach(d => Object.values(c.days[d].marks).forEach(m => { total++; if (isAbsent(m)) away++; })));
    return total ? say(`Attendance${inn} was ${Math.round((total - away) / total * 100)}% ${when(r)}. Late students count as attending.`) : nothing;
  }
  if (mode === 'most') {
    if (!withDays.length) return nothing;
    if (/\bclass(es)?\b/.test(k) && !scope) {
      const list = classes.map(c => ({ c, n: c.students.reduce((a, s) => a + daysOf({ c, s }, r, counted).length, 0) })).sort((a, b) => b.n - a.n);
      return say(`${cap(PICK[counted].plural || PICK[counted].noun + 's')} by class ${when(r)}:`, list.map(x => `${x.c.name}: ${x.n}`));
    }
    const top = rank.filter(x => x.n && x.n >= (rank[4]?.n || 1));
    return top.length ? say(`Most ${PICK[counted].plural || PICK[counted].noun + 's'}${inn} ${when(r)}:`, top.map(x => `${label(x)}: ${x.n}`)) : say(`No one${inn} has any ${PICK[counted].plural || PICK[counted].noun + 's'} ${when(r)}.`);
  }
  if (mode === 'atleast') {
    if (!withDays.length) return nothing;
    if (n < 1 || negative) return say('I can only look for a minimum, for example "Who has at least 3 absences?"');
    const list = rank.filter(x => x.n >= n);
    return list.length ? say(`Students${inn} with at least ${countOf(n, counted)} ${when(r)}:`, list.map(x => `${label(x)}: ${x.n}`)) : say(`No one${inn} has ${countOf(n, counted)} or more ${when(r)}.`);
  }
  const plainCount = /\b(absences|lates|tardies|ever|never|been|hasn't|haven't|total|so far)\b/.test(k);
  if (mode === 'none' || (negative && (r ? r.from !== r.to : plainCount))) {
    if (!withDays.length) return nothing;
    const list = withDays.filter(p => !daysOf(p, r, counted === 'present' ? 'any' : counted).length);
    const what = PICK[counted === 'present' ? 'any' : counted];
    return list.length ? say(`Students${inn} with no ${what.plural || what.noun + 's'} ${when(r)}:`, list.map(label)) : say(`Everyone${inn} has at least one ${what.noun} ${when(r)}.`);
  }

  // One day: who was absent, late or present. Days not submitted yet are included and labeled.
  const one = r ? r.from === r.to && r : !plainCount && today;
  if (one) {
    if (negative && counted !== 'any' && counted !== 'present') return say('Try asking that the other way round, for example "Who was present today?"');
    const want = !negative ? counted : counted === 'any' ? 'present' : 'any';
    const rows = [], blank = [];
    let sum = 0;
    for (const c of classes) {
      const rec = c.days[one.from];
      if (!rec) { blank.push(c.name); continue; }
      const names = c.students.filter(s => PICK[want].test(rec.marks[s.id])).map(s => s.name + (want === 'any' && rec.marks[s.id] === 'excused' ? ' (excused)' : ''));
      sum += names.length;
      rows.push(`${c.name}: ${names.join(', ') || 'no one'}${rec.submitted ? '' : want === 'present' ? ' (not submitted yet, so present students are not known)' : ' (not submitted yet)'}`);
    }
    const on = /^(today|yest)/.test(one.label) ? one.label : 'on ' + one.label;
    if (!rows.length) return say(`No attendance has been taken${inn} ${on}.`);
    if (blank.length) rows.push(`No attendance taken: ${blank.join(', ')}`);
    return say(`${plural(sum, 'student')}${inn} marked ${PICK[want].adj} ${on}:`, rows);
  }
  if (!withDays.length) return nothing;
  const list = rank.filter(x => x.n), sum = list.reduce((a, x) => a + x.n, 0);
  return say(`${countOf(sum, counted)}${inn} ${when(r)}${list.length ? ':' : '.'}`, list.map(x => `${label(x)}: ${x.n}`));
}

/* ---------- the window ---------- */
function bubble(who, a) {
  const b = el('div', 'msg ' + who);
  b.append(el('p', '', a.text));
  if (a.items?.length) { const ul = el('ul'); ul.append(...a.items.map(x => el('li', '', x))); b.append(ul); }
  const button = (label, fn) => { const x = el('button', '', label); x.type = 'button'; x.onclick = fn; return x; };
  const extra = [...(a.pick || []).map(o => button(o.label, () => ask(o.text, o.ids, o.label))), ...(a.ask || []).map(q => button(q, () => ask(q)))];
  if (a.email) extra.push(button('Write an email', () => { ci = a.email.i; setView(false); openEmail(a.email.s.id); }));
  if (extra.length) { const d = el('div', 'choices'); d.append(...extra); b.append(d); }
  $('chatLog').append(b);
  $('chatLog').scrollTop = b.offsetTop - 60;
}
function ask(text, ids, shownText) {
  bubble('me', { text: shownText || text });
  let a;
  try { a = answer(text, ids); }
  catch (e) { console.error(e); a = say('Something went wrong with that question. Please try asking it another way.'); }
  bubble('bot', a);
  $('chatInput').focus();
  return a;
}
function start() {
  last = null;
  $('chatLog').replaceChildren();
  bubble('bot', say('Ask me about attendance or how to use the tracker. I work only from the data on this computer, and nothing you type is sent anywhere.', null, { ask: EXAMPLES }));
}
function toggle(open) {
  $('chat').hidden = !open;
  $('chatOpen').setAttribute('aria-expanded', open);
  if (open) { if (!$('chatLog').children.length) start(); $('chatInput').focus(); } else $('chatOpen').focus();
}
$('chatOpen').onclick = () => toggle($('chat').hidden);
$('chatClose').onclick = () => toggle(false);
$('chatClear').onclick = () => { start(); $('chatInput').focus(); };
$('chat').onkeydown = e => { if (e.key === 'Escape') toggle(false); };
$('chatForm').onsubmit = e => {
  e.preventDefault();
  const q = $('chatInput').value.trim();
  if (!q) return;
  $('chatInput').value = '';
  ask(q);
};
window.askTracker = ask;
})();
