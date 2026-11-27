'use strict';

/* اختبار كورس ICDL with AI — SCI EDU */
const EXAM_SLUG = 'icdl-ai-exam-v2';
const QUESTIONS = window.EXAM_QUESTIONS;
const TIME_LIMIT = 10 * 60; // 10 دقائق
const STORE_KEY = 'icdl-ai-exam-active';
// الاختبار بيقفل السبت ٢٨ نوفمبر ٢٠٢٦ الساعة ١٠ مساءً بتوقيت القاهرة
const CLOSE_AT = new Date('2026-11-28T22:00:00+02:00').getTime();
const MARKS = window.EXAM_MARKS;
const TOTAL = MARKS.reduce((a, b) => a + b, 0);
const LETTERS = window.EXAM_LETTERS;


const $ = (id) => document.getElementById(id);
const state = {
  name: '',
  phone: '',
  q: 0,
  picked: -1,
  answers: [], // {q, chosen, right, seconds}
  qShownAt: 0,
  startedAt: 0,
  timerInt: null,
  finished: false,
};

function fmt(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
function toAr(n) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
}

/* ---------- progress persistence (refresh can't reset the clock) ---------- */
function saveProgress() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      name: state.name,
      phone: state.phone,
      startedAt: state.startedAt,
      answers: state.answers,
    }));
  } catch {}
}
function loadProgress() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch { return null; }
}
function clearProgress() {
  try { localStorage.removeItem(STORE_KEY); } catch {}
}
const savedAttempt = (() => {
  const s = loadProgress();
  if (s && s.startedAt && (Date.now() - s.startedAt) / 1000 < TIME_LIMIT && (s.answers || []).length < QUESTIONS.length && s.startedAt < CLOSE_AT) return s;
  if (s && !(s.startedAt && s.startedAt < CLOSE_AT)) clearProgress();
  return null;
})();

// بعد المعاد: ممنوع محاولة جديدة، واللي بدأ قبل القفل يكمل بس
const examClosed = Date.now() >= CLOSE_AT;
if (examClosed && !savedAttempt) {
  ['chipsbox', 'namebox', 'phonebox', 'btn-start', 'rulesbox'].forEach((id) => $(id).classList.add('hidden'));
  $('closedbox').classList.remove('hidden');
}

/* ---------- start screen ---------- */
const nameInput = $('name');
const phoneInput = $('phone');
if (savedAttempt) {
  nameInput.value = savedAttempt.name || '';
  phoneInput.value = savedAttempt.phone || '';
  $('btn-start').textContent = 'استكمل الاختبار — الوقت شغال';
  $('btn-start').disabled = false;
}

function normPhone(v) {
  return v.replace(/[\s-]/g, '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
}
function phoneValid() {
  return /^01[0125][0-9]{8}$/.test(normPhone(phoneInput.value));
}
function refreshStart() {
  const ok = phoneValid();
  $('phoneerr').classList.toggle('hidden', ok || phoneInput.value.trim() === '');
  $('btn-start').disabled = !(nameInput.value.trim().length >= 3 && ok);
}
nameInput.addEventListener('input', refreshStart);
phoneInput.addEventListener('input', refreshStart);
phoneInput.addEventListener('blur', refreshStart);
nameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !$('btn-start').disabled) startExam();
});
phoneInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !$('btn-start').disabled) startExam();
});
$('btn-start').addEventListener('click', () => startExam(savedAttempt));

function startExam(resume) {
  if (resume) {
    state.name = resume.name;
    state.phone = resume.phone;
    state.startedAt = resume.startedAt;
    state.answers = resume.answers || [];
  } else {
    state.name = nameInput.value.trim();
    state.phone = normPhone(phoneInput.value);
    state.startedAt = Date.now();
    state.answers = [];
    saveProgress();
  }
  $('scr-start').classList.add('hidden');
  $('scr-q').classList.remove('hidden');
  $('timer').style.display = 'block';
  tick();
  state.timerInt = setInterval(tick, 1000);
  buildProgress();
  showQ(state.answers.length);
}

function tick() {
  if (state.finished) return;
  const left = Math.max(0, TIME_LIMIT - Math.floor((Date.now() - state.startedAt) / 1000));
  const t = $('timer');
  t.textContent = fmt(left);
  t.classList.toggle('warn', left <= 120);
  if (left <= 0) finish(true);
}

function buildProgress() {
  const p = $('progress');
  p.innerHTML = '';
  for (let i = 0; i < QUESTIONS.length; i++) p.appendChild(document.createElement('i'));
}

/* ---------- question step ---------- */
function showQ(i) {
  state.q = i;
  state.picked = -1;
  state.qShownAt = Date.now();
  const q = QUESTIONS[i];
  [...$('progress').children].forEach((el, k) => {
    el.className = k < i ? 'done' : k === i ? 'now' : '';
  });
  $('qnum').textContent = 'سؤال ' + toAr(i + 1) + ' من ' + toAr(QUESTIONS.length);
  $('qmark').textContent = toAr(MARKS[i]) + (MARKS[i] === 2 ? ' درجتين' : ' درجات');
  $('qtext').textContent = q.q;
  const box = $('opts');
  box.innerHTML = '';
  q.opts.forEach((text, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'opt';
    const badge = document.createElement('span');
    badge.className = 'letter';
    badge.textContent = LETTERS[k];
    const span = document.createElement('span');
    span.textContent = text;
    b.appendChild(badge);
    b.appendChild(span);
    b.addEventListener('click', () => pick(k));
    box.appendChild(b);
  });
  const next = $('btn-next');
  next.disabled = true;
  next.textContent = i === QUESTIONS.length - 1 ? 'إنهاء الاختبار' : 'السؤال اللي بعده';
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function pick(k) {
  state.picked = k;
  [...$('opts').children].forEach((el, j) => el.classList.toggle('sel', j === k));
  $('btn-next').disabled = false;
}

$('btn-next').addEventListener('click', () => {
  const q = QUESTIONS[state.q];
  state.answers.push({
    q: state.q + 1,
    chosen: state.picked,
    right: state.picked === q.correct,
    seconds: Math.round((Date.now() - state.qShownAt) / 1000),
  });
  saveProgress();
  if (state.q + 1 < QUESTIONS.length) showQ(state.q + 1);
  else finish();
});

/* ---------- finish + result ---------- */
function finish(timedOut) {
  if (state.finished) return;
  state.finished = true;
  clearInterval(state.timerInt);
  clearProgress();
  const totalSec = Math.min(
    Math.round((Date.now() - state.startedAt) / 1000),
    TIME_LIMIT
  );
  let score = 0, right = 0;
  state.answers.forEach((a, i) => {
    if (a.right) { score += MARKS[i]; right++; }
  });
  const unanswered = QUESTIONS.length - state.answers.length;

  $('scr-q').classList.add('hidden');
  $('scr-result').classList.remove('hidden');
  $('timer').style.display = 'none';

  $('ring').style.setProperty('--pct', String(Math.round((score / TOTAL) * 100)));
  $('score-big').textContent = toAr(score);
  $('grade').textContent = gradeText(score);
  $('st-right').textContent = toAr(right);
  $('st-wrong').textContent = toAr(QUESTIONS.length - right);
  $('st-time').textContent = fmt(totalSec);
  if (timedOut) {
    $('grade').textContent = 'خلص الوقت واتسلّم الاختبار — ' + gradeText(score);
    if (unanswered > 0) $('st-wrong').textContent = toAr(QUESTIONS.length - right) + ' (' + toAr(unanswered) + ' من غير إجابة)';
  }

  const list = $('review-list');
  list.innerHTML = '';
  state.answers.forEach((a, i) => {
    const q = QUESTIONS[i];
    const div = document.createElement('div');
    div.className = 'ritem';
    const qp = document.createElement('div');
    qp.className = 'q';
    qp.textContent = toAr(i + 1) + '. ' + q.q;
    const ap = document.createElement('div');
    ap.className = 'a ' + (a.right ? 'ok' : 'bad');
    let t = 'إجابتك: ' + LETTERS[a.chosen] + ') ' + q.opts[a.chosen];
    if (!a.right) t += ' — الصح: ' + LETTERS[q.correct] + ') ' + q.opts[q.correct];
    ap.textContent = t;
    const tp = document.createElement('span');
    tp.className = 't';
    tp.textContent = '⏱ ' + toAr(a.seconds) + ' ثانية';
    ap.appendChild(tp);
    div.appendChild(qp);
    div.appendChild(ap);
    list.appendChild(div);
  });
  window.scrollTo({ top: 0, behavior: 'instant' });

  saveResult(score, totalSec, timedOut);
}

function gradeText(score) {
  const p = score / TOTAL;
  if (p >= 0.85) return 'ممتاز، أداء يشرف';
  if (p >= 0.7) return 'جيد جدًا، قريب من العلامة الكاملة';
  if (p >= 0.5) return 'ناجح، راجع النقاط اللي فاتتك';
  return 'محتاج تراجع المحاضرات وتعيد المحاولة';
}

async function saveResult(score, totalSec, timedOut) {
  const note = $('savednote');
  const payload = {
    exam: EXAM_SLUG,
    student_name: state.name,
    phone: state.phone,
    score,
    out_of: TOTAL,
    payload: {
      phone: state.phone,
      started_at: new Date(state.startedAt).toISOString(),
      right_count: state.answers.filter((a) => a.right).length,
      answered_count: state.answers.length,
      timed_out: !!timedOut,
      total_seconds: totalSec,
      answers: state.answers,
      user_agent: navigator.userAgent.slice(0, 250),
      finished_at: new Date().toISOString(),
    },
  };
  try {
    if (!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) throw new Error('no db config');
    const res = await fetch(window.SUPABASE_URL + '/rest/v1/exam_attempts', {
      method: 'POST',
      headers: {
        apikey: window.SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + window.SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('db ' + res.status);
    note.textContent = 'اتسجلت نتيجتك بنجاح';
  } catch (e) {
    note.textContent = Date.now() >= CLOSE_AT
      ? 'وقت الاختبار خلص والتسليم اتقفل — النتيجة ظاهرة هنا بس مش هتتسجل.'
      : 'نتيجتك ظاهرة هنا، بس التسجيل في قاعدة البيانات ما تمش (هيتراجع يدوي).';
    try { localStorage.setItem('exam-backup-' + Date.now(), JSON.stringify(payload)); } catch {}
  }
}
