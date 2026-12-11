// Unit 5 — English learning site. Vanilla JS, no build step.
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAY = 86400000;
const BOX = [0, 1, 2, 4, 7, 15, 30];
const LETTERS = ['أ', 'ب', 'ج', 'د'];
const isAr = (s) => /[\u0600-\u06FF]/.test(s);
const pagesHtml = (p) => esc(p).replace(/(\d+)\s*[–-]\s*(\d+)/, '<bdi dir="ltr">$1 – $2</bdi>');

let D = null;
let words = [], wordById = {}, lessons = [], lessonById = {}, grammar = [], grammarById = {}, questions = [], quizzes = [], quizById = {};

const QUIZ_DEFS = [
  ['q-vocab-51', 'مفردات أزمة المناخ', 'Vocabulary 5.1', 'vocab', '51', '10 أسئلة على مفردات البند الأول. لو غلطت في كلمة، هترجعلك في المراجعة تلقائيًا.'],
  ['q-vocab-52', 'مفردات الطاقة المتجددة', 'Vocabulary 5.2', 'vocab', '52', '10 أسئلة على مصادر الطاقة والمشكلة والحل.'],
  ['q-vocab-53', 'مفردات مصر الخضراء', 'Vocabulary 5.3', 'vocab', '53', '6 أسئلة على مفردات المشروعات الخضراء.'],
  ['q-vocab-54', 'مفردات العمل الفردي والجماعي', 'Vocabulary 5.4', 'vocab', '54', '6 أسئلة على مفردات بند 5.4 والبدائل اللي بيطلبها النص.'],
  ['q-reading', 'القراءة والفهم', 'Reading', 'reading', '51', '6 أسئلة فهم على نصوص الوحدة — التفاصيل والاستنتاج.'],
  ['q-grammar-ce', 'السبب والنتيجة', 'Cause and Effect', 'grammar', '51', '5 أسئلة على أشهر قاعدة في الوحدة.'],
  ['q-grammar-modal', 'الأفعال الناقصة', 'Modal Verbs', 'grammar', '52', '4 أسئلة على القدرة والتوصية والاحتمال والضرورة.'],
  ['q-grammar-adv', 'ظروف الدرجة والتكرار', 'Adverbials', 'grammar', '53', '4 أسئلة على مكان الظرف ومعناه.'],
  ['q-grammar-rep', 'الكلام المنقول', 'Reported Speech', 'grammar', '54', '5 أسئلة على التراجع الزمني وsaid/told.'],
  ['q-translation', 'الترجمة', 'Translation', 'translation', '51', '5 أسئلة ترجمة من العربي للإنجليزي — بتكشف الأخطاء اللي بتتكرر في الكتابة.'],
  ['q-exam', 'امتحان الوحدة الشامل', 'Full unit exam', 'vocab', null, '12 سؤال بمستوى الامتحان على الوحدة كلها: مفردات وقواعد وقراءة. خد وقتك، وبعد كل سؤال اقرا ليه.'],
];

const GROUPS = { '5.1': 'أزمة المناخ', '5.2': 'الطاقة المتجددة', '5.3': 'المشروعات الخضراء في مصر', '5.4': 'العمل الفردي والجماعي' };

// ---------- progress ----------
const KEY = 'u5.progress.v1';
const EMPTY = { v: 1, words: {}, lessons: {}, grammar: {}, attempts: [], streak: { last: '', count: 0 }, xp: 0, daily: {}, goal: 20 };
let P = load();

function load() {
  try { const raw = localStorage.getItem(KEY); return raw ? Object.assign({}, EMPTY, JSON.parse(raw)) : Object.assign({}, EMPTY); }
  catch (e) { return Object.assign({}, EMPTY); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(P)); return true; } catch (e) { return false; }
}
function dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

function recordAnswer(q, ok) {
  const now = Date.now(), today = dayKey();
  if (q.wordId) {
    const cur = P.words[q.wordId] || { s: 0, due: 0, reps: 0, lapses: 0 };
    const s = ok ? Math.min(cur.s + 1, BOX.length - 1) : Math.max(cur.s - 1, 0);
    P.words[q.wordId] = { s, due: now + BOX[s] * DAY, reps: cur.reps + 1, lapses: cur.lapses + (ok ? 0 : 1) };
  }
  if (q.skill === 'grammar') {
    const cur = P.grammar[q.tag] || { seen: false, ok: 0, total: 0 };
    P.grammar[q.tag] = { seen: true, ok: cur.ok + (ok ? 1 : 0), total: cur.total + 1 };
  }
  if (P.streak.last !== today) {
    P.streak.count = P.streak.last === dayKey(new Date(now - DAY)) ? P.streak.count + 1 : 1;
    P.streak.last = today;
  }
  P.daily[today] = (P.daily[today] || 0) + 1;
  const keys = Object.keys(P.daily).sort().slice(-21);
  const nd = {}; keys.forEach(k => { nd[k] = P.daily[k]; }); P.daily = nd;
  P.xp += ok ? 10 : 3;
  P.attempts = [{ q: q.id, ok, t: now, quiz: q.quiz }].concat(P.attempts).slice(0, 80);
  save();
}

function stats() {
  const now = Date.now();
  const mastered = words.filter(w => (P.words[w.id] || {}).s >= 4);
  const learning = words.filter(w => { const s = P.words[w.id]; return s && s.s > 0 && s.s < 4; });
  const due = words.filter(w => { const s = P.words[w.id]; return s && s.due <= now && s.s < 6; });
  const weak = words.filter(w => { const s = P.words[w.id]; return s && (s.lapses > 0 || s.s <= 1); })
    .sort((a, b) => (P.words[b.id] || {}).lapses - (P.words[a.id] || {}).lapses).slice(0, 8);
  const lessonsDone = lessons.filter(l => P.lessons[l.id]).length;
  const gOk = Object.values(P.grammar).reduce((n, g) => n + g.ok, 0);
  const correct = P.attempts.filter(a => a.ok).length;
  const byQuiz = {};
  P.attempts.forEach(a => { const c = byQuiz[a.quiz] || { ok: 0, total: 0 }; byQuiz[a.quiz] = { ok: c.ok + (a.ok ? 1 : 0), total: c.total + 1 }; });
  const overall = Math.min(100, Math.round((lessonsDone / 4) * 35 + (mastered.length / words.length) * 30 + Math.min(gOk / 15, 1) * 15 + (P.attempts.length ? (correct / P.attempts.length) * 20 : 0)));
  return { mastered, learning, due, weak, lessonsDone, gOk, correct, answered: P.attempts.length, byQuiz, overall, todayCount: P.daily[dayKey()] || 0 };
}

function badges() {
  const s = stats();
  return [
    ['أول خطوة', P.attempts.length > 0 || Object.keys(P.lessons).length > 0],
    ['خلصت أول درس', !!P.lessons['51']],
    ['الأربع دروس', lessons.every(l => P.lessons[l.id])],
    ['٢٥ كلمة متمكنة', s.mastered.length >= 25],
    ['٤٠ كلمة متمكنة', s.mastered.length >= 40],
    ['٣ أيام ورا بعض', P.streak.count >= 3],
    ['٧ أيام ورا بعض', P.streak.count >= 7],
    ['٥٠ سؤال محلول', P.attempts.length >= 50],
    ['خلصت امتحان الوحدة', ((s.byQuiz['q-exam'] || {}).total || 0) >= 10],
    ['قواعد الوحدة', grammar.every(g => ((P.grammar[g.id] || {}).total || 0) >= 3)],
  ];
}

function ring(v, label) {
  return `<div class="ring"><div class="disc" style="--v:${v}"><span>${v}%</span></div><label>${label}</label></div>`;
}

// ---------- pages ----------
function pgDashboard() {
  const s = stats();
  const b = badges();
  const next = s.due.length;
  return `
  <div class="hero"><span class="en">Unit 5 · The Greenhouse Effect</span>
    <h1>الوحدة الخامسة: تأثير الدفيئة</h1>
    <p>إنجليزي تانية بكالوريا · منهج ٢٠٢٧ — منهج الوزارة الرسمي، مشروح من الصفر بالمصري: أربع بنود، مفردات بحيل ذاكرة، قواعد الوحدة، واختبارات بتشرح كل إجابة.</p>
  </div>
  <section class="sec"><h2>حالتك دلوقتي</h2><p class="sub">كل رقم هنا بيتحدّث لوحده وأنت بتذاكر</p>
    <div class="card">
      <div class="rings">${ring(s.overall, 'الوحدة')}${ring(Math.round(s.mastered.length / words.length * 100), 'المفردات')}${ring(Math.round(s.lessonsDone / 4 * 100), 'الدروس')}${ring(s.answered ? Math.round(s.correct / s.answered * 100) : 0, 'إجابات صح')}</div>
      <div class="kv"><span>كلمات متمكنة</span><b>${s.mastered.length} من ${words.length}</b></div>
      <div class="kv"><span>كلمات في الطريق</span><b>${s.learning.length}</b></div>
      <div class="kv"><span>دروس خلصتها</span><b>${s.lessonsDone} من 4</b></div>
      <div class="kv"><span>استمرارية</span><b>${P.streak.count} يوم</b></div>
      <div class="kv"><span>هدف النهارده</span><b>${s.todayCount} من ${P.goal} سؤال</b></div>
      <div class="note">${next ? `<b>${next} كلمة مستنية المراجعة.</b> المراجعة المتباعدة بتخلّي الكلمة تثبت — خمس دقايق كل يوم أحسن من ساعة قبل الامتحان.` : '<b>مفيش مراجعة مستحقة دلوقتي.</b> أول ما تحلّ أسئلة، الكلمات هتظهرلك في المراجعة في اليوم المناسب.'}</div>
      <div class="row"><a class="btn primary" href="#/review">راجع دلوقتي</a><a class="btn" href="#/quiz">اختبر نفسك</a></div>
    </div>
  </section>
  ${s.weak.length ? `<section class="sec"><h2>نقاط ضعفك</h2><p class="sub">الكلمات دي غلطت فيها أو لسه في أول الطريق</p><div class="card">
    ${s.weak.map(w => `<div class="kv"><span dir="ltr">${esc(w.en)}</span><b>${esc(w.ar)} · ${(P.words[w.id] || {}).lapses || 0} غلط</b></div>`).join('')}
    <div class="row"><a class="btn" href="#/review">راجعهم</a></div></div></section>` : ''}
  <section class="sec"><h2>الشارات</h2><p class="sub">${b.filter(x => x[1]).length} من ${b.length}</p>
    <div class="card"><div class="badges">${b.map(x => `<span class="badge ${x[1] ? 'on' : ''}">${x[0]}</span>`).join('')}</div></div></section>
  <section class="sec"><h2>تقدمك اليومي</h2><p class="sub">هدفك اليومي: ${P.goal} سؤال</p>
    <div class="card"><div class="bar"><i style="width:${Math.min(100, Math.round(s.todayCount / P.goal * 100))}%"></i></div>
      <p style="color:var(--ink3);font-size:13px;margin:6px 0 0">${s.todayCount} من ${P.goal} النهارده</p>
      <div class="chips">${[10, 20, 30, 50].map(g => `<button class="chip ${P.goal === g ? 'on' : ''}" data-act="goal" data-v="${g}">${g} سؤال</button>`).join('')}</div>
    </div></section>`;
}

function pgVocab() {
  const g = window.__g || 'all', q = (window.__q || '').toLowerCase();
  const list = words.filter(w => (g === 'all' || w.group === g) && (!q || w.en.toLowerCase().includes(q) || w.ar.includes(q)));
  return `<div class="hero"><span class="en">Vocabulary</span><h1>المفردات</h1>
    <p>${words.length} كلمة. كل واحدة بمعنى عربي، تعريف إنجليزي بسيط، شرح بالمصري، جملة مترجمة، مرادفات وأضداد، تعبيرات شائعة، وعائلة الكلمة. اللي عليه <b>كتاب</b> من صندوق مفردات الكتاب الرسمي.</p></div>
  <section class="sec">
    <div class="chips">${['all', '5.1', '5.2', '5.3', '5.4'].map(k => `<button class="chip ${g === k ? 'on' : ''}" data-act="grp" data-v="${k}">${k === 'all' ? 'الكل' : k}</button>`).join('')}</div>
    <input class="search" id="q" placeholder="دوّر على كلمة عربي أو إنجليزي" value="${esc(window.__q || '')}">
    <p class="sub" style="margin-top:8px">${list.length} كلمة</p>
    <div class="wordgrid">${list.map(w => `<a class="wordcard" href="#/word/${w.id}"><span class="en">${esc(w.en)}</span><span class="ar">${esc(w.ar)}</span><span class="meta">${w.src === 'book' ? 'كتاب' : 'نص'} · ${w.group}</span></a>`).join('')}</div>
  </section>
  <section class="sec"><h2>خرائط الكلمات</h2><p class="sub">بدل ما تحفظ كلمة كلمة، شوف الكلمات اللي ليها علاقة ببعض</p>
    ${D.maps.map(m => `<div class="map"><h3>${esc(m.title)}</h3><p style="color:var(--ink2);font-size:13.5px;margin:4px 0 8px">${esc(m.idea)}</p>
      ${m.rings.map(r => `<div class="ringrow"><span class="t">${esc(r.label)}</span><div class="chips">${r.words.map(id => `<a class="chip" href="#/word/${id}">${esc((wordById[id] || {}).en || id)}</a>`).join('')}</div></div>`).join('')}
      <div class="note"><b>قصة للحفظ:</b> ${esc(m.story)}</div></div>`).join('')}
  </section>`;
}

function pgWord(id) {
  const w = wordById[id];
  if (!w) return `<div class="card">الكلمة مش موجودة. <a href="#/vocab">رجوع</a></div>`;
  const st = P.words[w.id];
  return `<div class="hero"><span class="en">${w.group} · ${GROUPS[w.group]}</span>
    <h1 class="big">${esc(w.en)}</h1>
    <p><span class="pos" dir="ltr">${esc(w.pos)}</span></p>
    <p class="arabic-big">${esc(w.ar)}</p>
    <div class="row"><button class="btn" data-act="say" data-v="${esc(w.en)}">🔊 اسمع النطق</button><a class="btn ghost" href="#/vocab">كل المفردات</a></div>
    <div class="note">${w.src === 'book' ? '<b>من صندوق مفردات الكتاب:</b> الكلمة وده تعريفها موجودين في صندوق المفردات الرسمي للبند.' : '<b>من نصوص الوحدة:</b> الكلمة واردة في نصوص الوحدة، والتعريف هنا شرح إضافي مش نص الكتاب.'}</div>
  </div>
  <section class="sec"><h2>المعنى خطوة خطوة</h2>
    <div class="card"><p class="def">${esc(w.def)}</p><p style="color:var(--ink2);margin:0">${esc(w.arExpl)}</p></div></section>
  <section class="sec"><h2>جملة من الحياة</h2>
    <div class="card"><p class="def" style="font-size:16px;font-weight:600">${esc(w.ex)}</p><p style="color:var(--ink2);margin:0">${esc(w.exAr)}</p></div></section>
  <section class="sec"><h2>عيلة الكلمة</h2><div class="card">
    <div class="kv"><span>مرادفات</span><b dir="ltr">${esc(w.syn.join(' · ') || '—')}</b></div>
    <div class="kv"><span>أضداد</span><b dir="ltr">${esc(w.ant.join(' · ') || '—')}</b></div>
    <div class="kv"><span>تعبيرات شائعة</span><b dir="ltr">${esc(w.coll.join(' · '))}</b></div>
    <div class="kv"><span>Word family</span><b dir="ltr">${esc(w.fam)}</b></div>
  </div></section>
  ${w.mn ? `<section class="sec"><h2>حيلة ذاكرة</h2><div class="card"><div class="note"><b>افتكرها كده:</b> ${esc(w.mn)}</div></div></section>` : ''}
  <section class="sec"><h2>اختبر نفسك</h2><div class="card">
    <p style="color:var(--ink2);margin:0 0 4px">حالتها دلوقتي: ${st ? `صندوق ${st.s} من 6${st.lapses ? ` · غلطت فيها ${st.lapses} مرة` : ''}` : 'لسه ما اتذاكرتش'}.</p>
    <div class="row"><button class="btn primary" data-act="self" data-id="${w.id}" data-v="1">عرفتها</button><button class="btn" data-act="self" data-id="${w.id}" data-v="0">نسيتها</button></div>
  </div></section>`;
}

// ---------- review ----------
let RV = { queue: [], i: 0, flipped: false, done: 0 };
function reviewQueue() {
  const now = Date.now();
  const due = words.filter(w => { const s = P.words[w.id]; return s && s.due <= now; });
  const fresh = words.filter(w => !P.words[w.id]);
  return due.concat(fresh).slice(0, 20);
}
function pgReview() {
  if (!RV.queue.length) RV.queue = reviewQueue();
  const w = RV.queue[RV.i];
  if (!w) return `<div class="hero"><span class="en">Spaced repetition</span><h1>المراجعة</h1>
    <p>${RV.done ? `خلصت ${RV.done} كلمة النهارده. تمام.` : 'مفيش كلمات مستحقة للمراجعة دلوقتي.'}</p></div>
    <div class="row"><a class="btn primary" href="#/vocab">روح للمفردات</a><a class="btn" href="#/">الرئيسية</a></div>`;
  return `<div class="hero"><span class="en">Spaced repetition</span><h1>المراجعة</h1>
    <p>كلمة ${RV.i + 1} من ${RV.queue.length} · خلصت ${RV.done} في الجلسة دي</p></div>
  <div class="flash ${RV.flipped ? 'flipped' : ''}">
    <div class="flash-inner">
      <div class="face front"><div class="en">${esc(w.en)}</div><div class="hint">حاول تفتكر معناها الأول</div></div>
      <div class="face back"><div class="ar">${esc(w.ar)}</div><div class="sub">${esc(w.def)}</div><div class="sub" dir="ltr" style="font-style:italic">${esc(w.ex)}</div></div>
    </div>
  </div>
  <div class="row">${RV.flipped
      ? `<button class="btn primary" data-act="rate" data-v="1">عرفتها</button><button class="btn" data-act="rate" data-v="0">نسيتها</button>`
      : `<button class="btn primary" data-act="flip">اقلب البطاقة</button>`}</div>`;
}

// ---------- lessons ----------
function pgLessons() {
  return `<div class="hero"><span class="en">Lessons</span><h1>الدروس</h1>
    <p>الوحدة أربع بنود. كل بند فيه الفكرة الكبيرة، شرح خطوة خطوة، والأخطاء اللي بتتسأل في الامتحان. ذاكر الدرس الأول، وبعدها الاختبار بتاعه يفتح.</p></div>
  <section class="sec"><div class="rows">${lessons.map((l, i) => {
    const done = P.lessons[l.id];
    const hot = !done && lessons.slice(0, i).every(x => P.lessons[x.id]);
    return `<a class="lrow ${hot ? 'hot' : ''}" href="#/lesson/${l.id}">
      <span class="badge-num">${l.num.split('.')[1]}</span>
      <span class="body"><span class="t">${esc(l.title)}${hot ? '<span class="new-tag">جديد</span>' : ''}</span>
      <span class="s">${esc(l.titleAr)} · ${pagesHtml(l.pages)}</span></span>
      <span class="side">${done ? 'خلصته ✓' : ''}</span></a>`;
  }).join('')}</div></section>`;
}

function pgLesson(id) {
  const l = lessonById[id];
  if (!l) return `<div class="card">الدرس مش موجود.</div>`;
  return `<div class="hero"><span class="en">${esc(l.section)} · ${esc(l.pages)}</span>
    <h1 style="direction:ltr;text-align:left">${l.num} ${esc(l.title)}</h1>
    <p class="arabic-big">${esc(l.titleAr)}</p>
    <div class="note"><b>الفكرة الكبيرة:</b> ${esc(l.bigIdea)}</div></div>
  ${l.blocks.map((b, i) => `<section class="sec"><div class="step">خطوة ${i + 1}</div><h2>${esc(b.h)}</h2>
    <div class="card">${b.p.map(t => `<p style="margin:0 0 12px;color:var(--ink2)">${esc(t)}</p>`).join('')}</div></section>`).join('')}
  <section class="sec"><h2>الامتحان</h2><div class="card"><ol style="margin:0;padding-inline-start:20px;color:var(--ink2)">${l.exam.map(t => `<li style="margin-bottom:8px">${esc(t)}</li>`).join('')}</ol></div></section>
  <section class="sec"><h2>فخاخ بتتكرر</h2><div class="card">${l.traps.map(t => `<div class="trap"><p class="bad">${esc(t.bad)}</p><p class="good">${esc(t.good)}</p><p class="why">${esc(t.why)}</p></div>`).join('')}</div></section>
  <section class="sec"><h2>كلمات الدرس</h2><div class="card"><div class="chips">${l.words.map(w => `<a class="chip" href="#/word/${w}">${esc((wordById[w] || {}).en || w)}</a>`).join('')}</div></div></section>
  <section class="sec"><h2>خلصت؟</h2><div class="card">
    <p style="color:var(--ink2);margin:0">${P.lessons[l.id] ? 'الدرس متسجل إنك ذاكرته. الاختبار مفتوح.' : 'لما تحس إنك فهمت، علّم الدرس عشان الاختبار يفتح.'}</p>
    <div class="row">${P.lessons[l.id] ? '' : `<button class="btn primary" data-act="done" data-id="${l.id}">ذاكرت الدرس</button>`}<a class="btn" href="#/quiz">الاختبارات</a></div>
  </div></section>`;
}

// ---------- grammar ----------
function pgGrammar() {
  return `<div class="hero"><span class="en">Grammar</span><h1>القواعد</h1>
    <p>أربع قواعد في الوحدة. كل واحدة مشروحة من الصفر، بجدول ومثال، وبعدها أسئلة.</p></div>
  <section class="sec"><div class="rows">${grammar.map((g, i) => {
      const st = P.grammar[g.id];
      return `<a class="lrow" href="#/grammar/${g.id}">
        <span class="badge-num">${i + 1}</span>
        <span class="body"><span class="t">${esc(g.title)}</span><span class="s">${esc(g.titleAr)}</span></span>
        <span class="side">${st ? `${st.ok}/${st.total}` : ''}</span></a>`;
    }).join('')}</div></section>`;
}

function pgGrammarTopic(id) {
  const g = grammarById[id];
  if (!g) return `<div class="card">القاعدة مش موجودة.</div>`;
  const quizId = { 'cause-effect': 'q-grammar-ce', adverbials: 'q-grammar-adv', modals: 'q-grammar-modal', reported: 'q-grammar-rep' }[id];
  return `<div class="hero"><span class="en">Grammar</span><h1 style="direction:ltr;text-align:left">${esc(g.title)}</h1>
    <p class="arabic-big">${esc(g.titleAr)}</p><div class="note">${esc(g.hook)}</div></div>
  ${g.blocks.map((b, i) => `<section class="sec"><div class="step">جزء ${i + 1}</div><h2>${esc(b.h)}</h2>
    <div class="card">${b.p.map(t => `<p style="margin:0 0 12px;color:var(--ink2)">${esc(t)}</p>`).join('')}</div></section>`).join('')}
  ${g.table ? `<section class="sec"><h2>الجدول</h2><div class="card">${g.table.rows.map(r => `<div class="kv"><span>${esc(r[0])}</span><b dir="ltr">${esc(r.slice(1).join(' · '))}</b></div>`).join('')}</div></section>` : ''}
  <section class="sec"><h2>الامتحان</h2><div class="card"><ol style="margin:0;padding-inline-start:20px;color:var(--ink2)">${g.exam.map(t => `<li style="margin-bottom:8px">${esc(t)}</li>`).join('')}</ol></div></section>
  <section class="sec"><h2>فخاخ</h2><div class="card">${g.traps.map(t => `<div class="trap"><p class="bad">${esc(t.bad)}</p><p class="good">${esc(t.good)}</p><p class="why">${esc(t.why)}</p></div>`).join('')}</div></section>
  <section class="sec"><div class="row"><a class="btn primary" href="#/quiz/${quizId}">أسئلة ${esc(g.titleAr)}</a></div></section>`;
}

// ---------- quizzes ----------
function pgQuizHub() {
  const s = stats();
  return `<div class="hero"><span class="en">Practice</span><h1>الاختبارات</h1>
    <p>القاعدة هنا: الشرح قبل الاختبار. الاختبار بيتفتح بعد ما تعلّم الدرس. وكل سؤال بيشرح ليه الصح صح، وليه كل اختيار تاني غلط.</p></div>
  <section class="sec">${quizzes.map(q => {
      const locked = q.requires && !P.lessons[q.requires];
      const sc = s.byQuiz[q.id];
      const n = questions.filter(x => x.quiz === q.id).length;
      return `<div class="quizcard"><h3>${esc(q.titleAr)}</h3><div class="meta">${esc(q.title)} · ${n} سؤال</div>
        <p>${esc(q.intro)}</p>${sc ? `<p style="color:var(--ink3)">آخر نتيجة: ${sc.ok} من ${sc.total}</p>` : ''}
        ${locked ? `<span class="locked">افتح الدرس ${q.requires} الأول</span>` : `<a class="btn ${sc ? '' : 'primary'}" href="#/quiz/${q.id}">${sc ? 'أعد الاختبار' : 'ابدأ'}</a>`}</div>`;
    }).join('')}</section>`;
}

let QZ = null;
function pgQuiz(id) {
  const quiz = quizById[id];
  if (!quiz) return `<div class="card">الاختبار مش موجود.</div>`;
  if (!QZ || QZ.id !== id) QZ = { id, i: 0, picked: null, score: 0, extra: [], follow: null, alt: null };
  const base = questions.filter(x => x.quiz === id);
  const q = QZ.follow || base[QZ.i];
  if (!q) {
    const total = base.length + QZ.extra.length;
    return `<div class="hero"><span class="en">${esc(quiz.title)}</span><h1>النتيجة</h1>
      <p>خلصت ${esc(quiz.titleAr)}: <b>${QZ.score} صح</b> من ${total}</p>
      <p>${QZ.score / Math.max(total, 1) >= 0.8 ? 'مستواك كويس. جرب امتحان الوحدة الشامل.' : 'راجع الكلمات اللي غلطت فيها، وهتلاقيها في صفحة المراجعة.'}</p>
      <div class="row"><button class="btn primary" data-act="restart">أعد الاختبار</button><a class="btn" href="#/review">المراجعة</a><a class="btn" href="#/">الرئيسية</a></div></div>`;
  }
  const alt = QZ.picked !== null && QZ.picked !== q.correct && QZ.alt ? base.find(x => x.id === QZ.alt) : null;
  return `<div class="hero"><span class="en">${esc(quiz.title)}</span>
    <h1 style="font-size:20px">${esc(quiz.titleAr)} · سؤال ${Math.min(QZ.i + 1, base.length)} من ${base.length}</h1>
    <p class="q">${esc(q.prompt)}</p>${q.promptAr ? `<p class="qar">${esc(q.promptAr)}</p>` : ''}</div>
  <div class="opts">${q.options.map((o, idx) => {
      let cls = 'opt' + (isAr(o) ? '' : ' ltr');
      if (QZ.picked !== null) cls += idx === q.correct ? ' good' : (idx === QZ.picked ? ' bad' : ' dim');
      return `<button class="${cls}" data-act="pick" data-v="${idx}"><span class="k">${LETTERS[idx]}</span><span>${esc(o)}</span></button>`;
    }).join('')}</div>
  ${QZ.picked !== null ? `<section class="sec" style="margin-top:18px"><h2>${QZ.picked === q.correct ? 'صح ✓' : 'غلط ✗'}</h2>
    <div class="card"><div class="note"><b>${QZ.picked === q.correct ? 'إجابة صحيحة.' : 'إجابة غير صحيحة.'}</b> ${esc(q.why)}</div>
      ${QZ.picked !== q.correct && q.whyWrong ? `<ul style="margin:10px 0 0;padding-inline-start:20px;color:var(--ink2);font-size:14px">${q.whyWrong.map(t => `<li style="margin-bottom:6px">${esc(t)}</li>`).join('')}</ul>` : ''}
      <div class="row"><button class="btn primary" data-act="next">السؤال اللي بعده</button>${alt ? `<button class="btn" data-act="again" data-id="${alt.id}">سؤال تاني على نفس النقطة</button>` : ''}</div></div></section>` : ''}`;
}

function pgSources() {
  return `<div class="hero"><span class="en">Sources</span><h1>المصادر</h1>
    <p>الوحدة متأكد منها من منهج الوزارة الرسمي: Unit 5 — The Greenhouse Effect، تحت مفهوم Sharing the Planet، من صفحة 140 لـ 169 في كتاب اللغة الإنجليزية الجزء الأول، الصف الثاني الثانوي بكالوريا 2026-2027.</p></div>
  <section class="sec"><h2>إيه اللي متأكد منه وإيه اللي شرح</h2><div class="card">
    <div class="kv"><span>متأكد</span><b>أسماء البنود والأقسام والصفحات، وتوزيع المنهج على أسابيع الترم الأول</b></div>
    <div class="kv"><span>متأكد</span><b>صندوق مفردات 5.1 (9 كلمات) وصندوق 5.3 (6 كلمات) بتعاريفهم</b></div>
    <div class="kv"><span>متأكد</span><b>أرقام النصوص: متر واحد بحلول 2100، حد 1.5°م، 40%، أقل من 3000 جنيه، من 5 لـ 200 متطوع</b></div>
    <div class="kv"><span>شرح إضافي</span><b>الشرح بالمصري، حيل الذاكرة، الخرائط، وأسئلة التدريب — من إعدادي</b></div>
    <div class="kv"><span>غير متاح</span><b>أسئلة الاستماع بتحتاج التسجيلات الصوتية الأصلية</b></div>
  </div></section>
  <section class="sec"><h2>روابط</h2><div class="card" style="font-size:14px;color:var(--ink2)">
    <p style="margin:0 0 8px">الكتاب الرسمي وتوزيع المنهج من وزارة التربية والتعليم، وصفحات مرجعية استخدمتها في التأكد:</p>
    <p style="margin:0 0 6px"><a href="https://elbakalorya.com/dars-english-5/" target="_blank" rel="noopener">شرح الوحدة على elbakalorya</a></p>
    <p style="margin:0 0 6px"><a href="https://elbakalorya.com/asila-ikhtiyar-english-unit-5/" target="_blank" rel="noopener">بنك أسئلة الوحدة</a></p>
    <p style="margin:0 0 6px"><a href="https://zakermasr.com" target="_blank" rel="noopener">ملخص الوحدة — ذاكر مصر</a></p>
    <p style="margin:0 0 6px"><a href="https://www.gomhuriaonline.com/1793752" target="_blank" rel="noopener">توزيع المنهج — الجمهورية</a></p>
    <p style="margin:0"><a href="https://www.nezakr.net/edu/p/2434/" target="_blank" rel="noopener">الكتب الرسمية</a></p>
  </div></section>
  <p style="color:var(--ink3);font-size:12.5px">الوحدة مراجعة على منهج 2026-2027. لو الوزارة عدّلت الكتاب، راجع الفهرس في نسختك.</p>`;
}

// ---------- router ----------
function route() {
  const h = (location.hash || '#/').replace(/^#/, '');
  const p = h.split('?')[0].replace(/\/+$/, '') || '/';
  const seg = p.split('/').filter(Boolean);
  let html = '', navKey = '/';
  if (!seg.length) { html = pgDashboard(); navKey = '/'; }
  else if (seg[0] === 'vocab') { html = pgVocab(); navKey = '/vocab'; }
  else if (seg[0] === 'word' && seg[1]) { html = pgWord(seg[1]); navKey = '/vocab'; }
  else if (seg[0] === 'review') { html = pgReview(); navKey = '/review'; }
  else if (seg[0] === 'lessons') { html = pgLessons(); navKey = '/lessons'; }
  else if (seg[0] === 'lesson' && seg[1]) { html = pgLesson(seg[1]); navKey = '/lessons'; }
  else if (seg[0] === 'grammar' && seg[1]) { html = pgGrammarTopic(seg[1]); navKey = '/grammar'; }
  else if (seg[0] === 'grammar') { html = pgGrammar(); navKey = '/grammar'; }
  else if (seg[0] === 'quiz' && seg[1]) { html = pgQuiz(seg[1]); navKey = '/quiz'; }
  else if (seg[0] === 'quiz') { html = pgQuizHub(); navKey = '/quiz'; }
  else if (seg[0] === 'sources') { html = pgSources(); navKey = '/sources'; }
  else { html = pgDashboard(); }
  $('#app').innerHTML = html;
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === navKey));
  window.scrollTo(0, 0);
  const qi = $('#q');
  if (qi) {
    qi.addEventListener('input', e => { window.__q = e.target.value; const v = e.target.value; const pos = e.target.selectionStart; renderListOnly(v); e.target.focus(); try { e.target.setSelectionRange(pos, pos); } catch (_) {} });
  }
}
function renderListOnly(q) {
  const g = window.__g || 'all';
  const list = words.filter(w => (g === 'all' || w.group === g) && (!q || w.en.toLowerCase().includes(q.toLowerCase()) || w.ar.includes(q)));
  const grid = document.querySelector('.wordgrid');
  if (grid) grid.innerHTML = list.map(w => `<a class="wordcard" href="#/word/${w.id}"><span class="en">${esc(w.en)}</span><span class="ar">${esc(w.ar)}</span><span class="meta">${w.src === 'book' ? 'كتاب' : 'نص'} · ${w.group}</span></a>`).join('');
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, v = el.dataset.v;
  if (act === 'goal') { P.goal = Number(v); save(); route(); }
  else if (act === 'grp') { window.__g = v; window.__q = ''; route(); }
  else if (act === 'say') { speak(v); }
  else if (act === 'self') {
    recordAnswer({ id: 'self-' + el.dataset.id, quiz: 'self', skill: 'vocab', tag: el.dataset.id, prompt: '', options: [], correct: 0, why: '', wordId: el.dataset.id }, v === '1');
    toast(v === '1' ? 'سجلناها: عرفتها' : 'سجلناها: محتاجة مراجعة');
    route();
  }
  else if (act === 'flip') { RV.flipped = true; route(); }
  else if (act === 'rate') {
    const w = RV.queue[RV.i];
    if (w) recordAnswer({ id: 'rev-' + w.id, quiz: 'review', skill: 'vocab', tag: w.id, prompt: '', options: [], correct: 0, why: '', wordId: w.id }, v === '1');
    RV.done++; RV.i++; RV.flipped = false; route();
  }
  else if (act === 'done') { P.lessons[el.dataset.id] = true; save(); toast('الدرس اتسجل. الاختبار مفتوح.'); route(); }
  else if (act === 'pick') {
    if (QZ.picked !== null) return;
    const base = questions.filter(x => x.quiz === QZ.id);
    const q = QZ.follow || base[QZ.i];
    const idx = Number(v);
    QZ.picked = idx;
    const ok = idx === q.correct;
    if (ok) QZ.score++;
    recordAnswer(q, ok);
    if (!ok) {
      let alt = base.find(x => x.id !== q.id && x.tag === q.tag)
        || base.find(x => x.id !== q.id && x.skill === q.skill && x.id !== (QZ.used || []).slice(-1)[0])
        || base.find(x => x.id !== q.id);
      QZ.alt = alt ? alt.id : null;
      if (alt && !QZ.extra.includes(alt)) QZ.extra.push(alt);
    }
    route();
  }
  else if (act === 'next') {
    QZ.picked = null; QZ.alt = null;
    if (QZ.follow) QZ.follow = null;
    QZ.i++;
    route();
  }
  else if (act === 'again') {
    const base = questions.filter(x => x.quiz === QZ.id);
    QZ.follow = base.find(x => x.id === el.dataset.id);
    QZ.picked = null; QZ.alt = null;
    route();
  }
  else if (act === 'restart') { QZ = null; route(); }
});
window.addEventListener('hashchange', () => { RV = { queue: [], i: 0, flipped: false, done: 0 }; route(); });

function speak(text) {
  try {
    const s = window.speechSynthesis;
    if (!s) { toast('النطق مش متاح في المتصفح ده'); return; }
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB'; u.rate = 0.9;
    s.speak(u);
  } catch (e) { toast('النطق مش متاح في المتصفح ده'); }
}
let toastTimer;
function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 1800);
}

// ---------- boot ----------
async function boot() {
  if (window.__U5_DATA__) {
    D = window.__U5_DATA__;
  } else {
    const res = await fetch('data.json');
    D = await res.json();
  }
  words = [].concat(D.vocab51, D.vocab52, D.vocab53, D.vocab54);
  words.forEach(w => { wordById[w.id] = w; });
  lessons = [D.lesson51, D.lesson52, D.lesson53, D.lesson54];
  lessons.forEach(l => { lessonById[l.id] = l; });
  grammar = D.grammar; grammar.forEach(g => { grammarById[g.id] = g; });
  questions = [].concat(D.qVocab51, D.qVocab52, D.qVocab53, D.qVocab54, D.qReading, D.qGrammarCE, D.qGrammarModal, D.qGrammarAdv, D.qGrammarRep, D.qTranslation, D.qExam);
  quizzes = QUIZ_DEFS.map(([id, titleAr, title, skill, requires, intro]) => ({ id, titleAr, title, skill, requires, intro }));
  quizzes.forEach(q => { quizById[q.id] = q; });
  D.maps = D.maps || MAPS;
  route();
}
const MAPS = [
  { id: 'cause-chain', title: 'سلسلة السبب والنتيجة', idea: 'الوحدة كلها سلسلة واحدة: نحرق وقود ⟸ غازات ⟸ حرارة ⟸ نتائج. لو حفظت السلسلة، حفظت نص مفردات 5.1.',
    rings: [{ label: 'البداية', words: ['fossil-fuels', 'greenhouse-effect', 'emissions'] }, { label: 'النتيجة المباشرة', words: ['threshold', 'alarming-rate', 'intensity'] }, { label: 'النتائج على الأرض', words: ['drought', 'habitat', 'fertile'] }, { label: 'النتائج على البحر', words: ['acidification', 'bleaching', 'biodiversity'] }, { label: 'الخطورة', words: ['irreversible', 'consensus', 'fraction'] }],
    story: 'تخيّل صوبة زجاج في أسوان. جوّاها فحم بيولّع (fossil fuels)، والدخان بيتحبس (greenhouse effect). الحرارة بقت شديدة (intensity) وبتزيد بمعدل مقلق (alarming rate). الأرض اللي كانت خصبة (fertile) بقت جافة (drought)، والحيوانات سابت بيوتها (habitat). البحر بقى حمضي (acidification) والمرجان ابيضّ (bleaching). وده مش هيترجع (irreversible) — والعلماء كلهم متفقين (consensus).' },
  { id: 'power-switch', title: 'خريطة الطاقة', idea: 'أربع مصادر + مشكلة واحدة + حل واحد. دي كل حاجة في 5.2.',
    rings: [{ label: 'المصادر', words: ['renewable-energy', 'solar-panels', 'wind-turbines', 'hydro', 'geothermal'] }, { label: 'المشكلة', words: ['intermittency', 'reliability'] }, { label: 'الحل', words: ['energy-storage', 'grid', 'investment'] }, { label: 'النتيجة', words: ['achievable', 'sustainable'] }],
    story: 'الشمس والرياح شغالين، بس مش على طول (intermittency). عشان كده محتاجين بطاريات (storage) وشبكة ذكية (grid) وفلوس (investment). لو الثلاثة اتحققوا، الهدف مش حلم — achievable.' },
  { id: 'egypt-green', title: 'مصر الخضراء', idea: 'مشروع + مبادرة + برنامج. التلاتة بيتسألوا في الاستماع والاختيار من متعدد.',
    rings: [{ label: 'مشروع', words: ['benban', 'solar-water-heater'] }, { label: 'مبادرة وطنية', words: ['initiative', 'awareness', 'recycling'] }, { label: 'برنامج مدينة', words: ['green-cities', 'clean-transport', 'e-waste'] }, { label: 'الهدف النهائي', words: ['sustainability', 'efficiency', 'reliance'] }],
    story: 'بنبان في أسوان بيولّد كهرباء نظيفة. ومبادرة Go Green بترفع الوعي (awareness) وتشجّع التدوير (recycling). وبرنامج المدن الخضراء بيموّل نقل نظيف (clean transport) وإدارة مخلفات إلكترونية (e-waste). النتيجة: sustainability وكفاءة (efficiency) واعتماد أقل على الوقود الأحفوري (reliance).' },
  { id: 'people-power', title: 'قوة الناس', idea: 'الوحدة بتجاوب على سؤال: أنا لوحدي أعمل إيه؟ الإجابة: خطوة صغيرة + نتايج واضحة + ناس معاك.',
    rings: [{ label: 'البداية الصح', words: ['grassroots', 'volunteers'] }, { label: 'اللي بيخلّي الناس تكمّل', words: ['determination', 'persistence', 'feedback'] }, { label: 'اللي بيوقف الناس', words: ['paralysis'] }, { label: 'النتيجة', words: ['collective', 'memorable'] }, { label: 'شرط النجاح', words: ['affordable', 'inexpensive', 'specially-positioned'] }],
    story: 'خمس أصحاب بدأوا حملة (grassroots). أول ما شافوا نتيجة واضحة (feedback) كمّلوا (persistence). واحد فيهم عمل سخّان رخيص (inexpensive) محطوط صح على السطح (specially positioned). النتيجة: collective action وتجربة memorable.' },
];
boot().catch(err => { $('#app').innerHTML = `<div class="card">مشكلة في التحميل: ${esc(err.message)}</div>`; });

// 3D tilt on cards and rows
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest('.card, .lrow, .wordcard');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${px * 4}deg) rotateX(${-py * 4}deg) translateY(-2px)`;
  });
  document.addEventListener('pointerout', (e) => {
    const el = e.target.closest('.card, .lrow, .wordcard');
    if (el) el.style.transform = '';
  });
}
