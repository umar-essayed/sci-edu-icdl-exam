'use strict';

/* اختبار كورس ICDL with AI — SCI EDU */
const EXAM_SLUG = 'icdl-ai-midterm';
const MARKS = [7, 7, 7, 7, 7, 7, 8]; // المجموع 50
const TOTAL = MARKS.reduce((a, b) => a + b, 0);
const LETTERS = ['أ', 'ب', 'ج', 'د'];

const QUESTIONS = [
  {
    q: 'ليه لازم تحفظ شغلك على الهارد ديسك أو الـ SSD مش في الرام؟',
    opts: [
      'عشان الهارد أسرع من الرام',
      'عشان الرام ذاكرة مؤقتة، لو الكهربا فصلت أو الجهاز اتقفل الشغل بيمسح منها',
      'عشان الرام غالية جدًا',
      'عشان الهارد بيحمي من الفيروسات',
    ],
    correct: 1,
  },
  {
    q: 'أول خطوة في منهجية حل المشاكل (Troubleshooting) اللي بيمشي بيها المحترفين؟',
    opts: [
      'تغيير أي قطعة في الجهاز فورًا',
      'تنزيل نسخة ويندوز جديدة على طول',
      'تحديد المشكلة بعقلية المحقق: إيه اللي حصل قبلها؟ هل نزلت برنامج جديد؟ هل النور فصل؟',
      'الاتصال بمركز الصيانة مباشرة',
    ],
    correct: 2,
  },
  {
    q: 'عايز تبحث في جوجل عن حل مشكلة من الموقع الرسمي لـ Dell بس، تكتب إيه في البحث؟',
    opts: [
      'اسم المشكلة + site:dell.com',
      'اسم المشكلة + filetype:pdf',
      'اسم المشكلة بين علامتي تنصيص بس',
      'اسم المشكلة + www.dell',
    ],
    correct: 0,
  },
  {
    q: 'في Excel، أي معادلة أو دالة لازم تبدأ بـ إيه؟',
    opts: ['علامة + (زائد)', 'علامة = (يساوي)', 'علامة # (هاشتاج)', 'كلمة formula'],
    correct: 1,
  },
  {
    q: 'دالة IF في Excel بتعمل إيه؟',
    opts: [
      'بتجمع الأرقام الموجودة في الخلايا',
      'بتجيب متوسط الأرقام',
      'بتختبر شرط: لو اتحقق ترجع نتيجة، ولو ما اتحققش ترجع نتيجة تانية (زي ناجح/راسب)',
      'بتلون الخلايا',
    ],
    correct: 2,
  },
  {
    q: 'لما تعمل داشبورد في Google Sheets عن طريق Apps Script وترفعها كـ Web App، إيه أكبر ميزة؟',
    opts: [
      'الداشبورد ثابتة ومش ممكن تتعدل',
      'أي تعديل في الشيت بينعكس على الداشبورد فورًا، واللينك يشتغل على الموبايل والتابلت والكمبيوتر',
      'الداشبورد بتشتغل بدون إنترنت',
      'مش محتاجة صلاحيات ولا حساب جوجل',
    ],
    correct: 1,
  },
  {
    q: 'إيه الفرق بين الـ Prompt Engineering والـ Context Engineering؟',
    opts: [
      'مفيش فرق، دول اسمين لنفس الحاجة',
      'البرومبت إنجينير إنك تسأل سؤال صح، والكونتكست إنجينير إنك تبني للموديل سياق كامل (أمثلة وملفات ومنهجيات) وتحدد شكل النتيجة اللي عايزها',
      'البرومبت للنصوص بس والكونتكست للصور بس',
      'الكونتكست إنجينير أضعف من البرومبت',
    ],
    correct: 1,
  },
];

const $ = (id) => document.getElementById(id);
const state = {
  name: '',
  q: 0,
  picked: -1,
  answers: [], // {q, chosen, right, seconds}
  qShownAt: 0,
  startedAt: 0,
  timerInt: null,
};

function fmt(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
function toAr(n) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
}

/* ---------- start screen ---------- */
const nameInput = $('name');
nameInput.addEventListener('input', () => {
  $('btn-start').disabled = nameInput.value.trim().length < 3;
});
nameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !$('btn-start').disabled) startExam();
});
$('btn-start').addEventListener('click', startExam);

function startExam() {
  state.name = nameInput.value.trim();
  state.startedAt = Date.now();
  $('scr-start').classList.add('hidden');
  $('scr-q').classList.remove('hidden');
  $('timer').style.display = 'block';
  state.timerInt = setInterval(() => {
    $('timer').textContent = fmt(Math.floor((Date.now() - state.startedAt) / 1000));
  }, 1000);
  buildProgress();
  showQ(0);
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
  $('qmark').textContent = toAr(MARKS[i]) + ' درجات';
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
  if (state.q + 1 < QUESTIONS.length) showQ(state.q + 1);
  else finish();
});

/* ---------- finish + result ---------- */
function finish() {
  clearInterval(state.timerInt);
  const totalSec = Math.round((Date.now() - state.startedAt) / 1000);
  let score = 0, right = 0;
  state.answers.forEach((a, i) => {
    if (a.right) { score += MARKS[i]; right++; }
  });

  $('scr-q').classList.add('hidden');
  $('scr-result').classList.remove('hidden');
  $('timer').style.display = 'none';

  $('ring').style.setProperty('--pct', String(Math.round((score / TOTAL) * 100)));
  $('score-big').textContent = toAr(score);
  $('grade').textContent = gradeText(score);
  $('st-right').textContent = toAr(right);
  $('st-wrong').textContent = toAr(QUESTIONS.length - right);
  $('st-time').textContent = fmt(totalSec);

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

  saveResult(score, totalSec);
}

function gradeText(score) {
  const p = score / TOTAL;
  if (p >= 0.85) return 'ممتاز، أداء يشرف';
  if (p >= 0.7) return 'جيد جدًا، قريب من العلامة الكاملة';
  if (p >= 0.5) return 'ناجح، راجع النقاط اللي فاتتك';
  return 'محتاج تراجع المحاضرات وتعيد المحاولة';
}

async function saveResult(score, totalSec) {
  const note = $('savednote');
  const payload = {
    exam: EXAM_SLUG,
    student_name: state.name,
    score,
    out_of: TOTAL,
    payload: {
      right_count: state.answers.filter((a) => a.right).length,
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
    note.textContent = 'نتيجتك ظاهرة هنا، بس التسجيل في قاعدة البيانات ما تمش (هيتراجع يدوي).';
    try { localStorage.setItem('exam-backup-' + Date.now(), JSON.stringify(payload)); } catch {}
  }
}
