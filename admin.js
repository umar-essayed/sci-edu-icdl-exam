'use strict';

/* لوحة نتائج SCI EDU — reads exam attempts via Supabase Auth (RLS: authenticated only) */
const QUESTIONS = window.EXAM_QUESTIONS;
const MARKS = window.EXAM_MARKS;
const LETTERS = window.EXAM_LETTERS;

const $ = (id) => document.getElementById(id);
const sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);

const state = {
  rows: [],
  sort: 'date',
  query: '',
  openId: null,
};

function toAr(n) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
}
function fmt(sec) {
  sec = Math.round(sec || 0);
  const m = Math.floor(sec / 60), s = sec % 60;
  return toAr(m) + ':' + String(s).padStart(2, '0').replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
}
function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
function totalSec(r) {
  return (r.payload && r.payload.total_seconds) || 0;
}
function rightCount(r) {
  if (r.payload && typeof r.payload.right_count === 'number') return r.payload.right_count;
  return ((r.payload && r.payload.answers) || []).filter((a) => a.right).length;
}

/* ---------- auth ---------- */
async function boot() {
  const { data } = await sb.auth.getSession();
  if (data && data.session) showDash();
}

async function login() {
  $('loginerr').classList.add('hidden');
  $('btn-login').disabled = true;
  $('btn-login').textContent = 'بيتحقق…';
  const { error } = await sb.auth.signInWithPassword({
    email: $('email').value.trim(),
    password: $('pass').value,
  });
  $('btn-login').disabled = false;
  $('btn-login').textContent = 'دخول';
  if (error) {
    $('loginerr').classList.remove('hidden');
    return;
  }
  showDash();
}

$('btn-login').addEventListener('click', login);
$('pass').addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); });
$('email').addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); });

$('btn-logout').addEventListener('click', async () => {
  await sb.auth.signOut();
  location.reload();
});

/* ---------- dashboard ---------- */
async function showDash() {
  $('scr-login').classList.add('hidden');
  $('scr-dash').classList.remove('hidden');
  $('btn-logout').classList.remove('hidden');
  await loadRows();
}

async function loadRows() {
  $('list').innerHTML = '<div class="empty">بيحمّل النتائج…</div>';
  const { data, error } = await sb
    .from('exam_attempts')
    .select('id, created_at, exam, student_name, phone, score, out_of, payload')
    .order('created_at', { ascending: false });
  if (error) {
    $('list').innerHTML = '<div class="empty">حصل خطأ في تحميل النتائج. جرّب تسجيل الدخول من جديد.</div>';
    return;
  }
  state.rows = data || [];
  render();
}

function filteredSorted() {
  const q = state.query.trim().toLowerCase();
  let rows = state.rows;
  if (q) {
    rows = rows.filter((r) =>
      (r.student_name || '').toLowerCase().includes(q) ||
      (r.phone || '').replace(/\s/g, '').includes(q.replace(/\s/g, ''))
    );
  }
  const s = state.sort;
  rows = [...rows].sort((a, b) => {
    if (s === 'score') return (b.score || 0) - (a.score || 0);
    if (s === 'time') return totalSec(a) - totalSec(b);
    if (s === 'name') return (a.student_name || '').localeCompare(b.student_name || '', 'ar');
    return new Date(b.created_at) - new Date(a.created_at);
  });
  return rows;
}

function render() {
  const rows = filteredSorted();
  $('st-count').textContent = toAr(state.rows.length);
  const scores = state.rows.map((r) => r.score || 0);
  $('st-avg').textContent = scores.length ? toAr(Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)) : '٠';
  $('st-best').textContent = scores.length ? toAr(Math.max(...scores)) : '٠';

  $('empty').classList.toggle('hidden', rows.length > 0);
  const list = $('list');
  list.innerHTML = '';
  rows.forEach((r) => list.appendChild(rowEl(r)));
}

function rowEl(r) {
  const div = document.createElement('div');
  div.className = 'row';

  const head = document.createElement('div');
  head.className = 'rhead';
  const nm = document.createElement('span');
  nm.className = 'rname';
  nm.textContent = r.student_name || 'بدون اسم';
  const ph = document.createElement('span');
  ph.className = 'rphone';
  ph.textContent = r.phone || (r.payload && r.payload.phone) || '';
  const dt = document.createElement('span');
  dt.className = 'rdate';
  dt.textContent = fmtDate(r.created_at);
  head.appendChild(nm); head.appendChild(ph); head.appendChild(dt);
  div.appendChild(head);

  const chips = document.createElement('div');
  chips.className = 'rchips';
  const outOf = r.out_of || 50;
  const scoreChip = document.createElement('span');
  scoreChip.className = 'chip' + ((r.score || 0) < outOf / 2 ? ' bad' : '');
  scoreChip.textContent = 'الدرجة ' + toAr(r.score || 0) + ' / ' + toAr(outOf);
  const rightChip = document.createElement('span');
  rightChip.className = 'chip dim';
  rightChip.textContent = toAr(rightCount(r)) + ' صح من ' + toAr(QUESTIONS.length);
  const timeChip = document.createElement('span');
  timeChip.className = 'chip dim';
  timeChip.textContent = '⏱ ' + fmt(totalSec(r));
  chips.appendChild(scoreChip); chips.appendChild(rightChip); chips.appendChild(timeChip);
  div.appendChild(chips);

  if (state.openId === r.id) div.appendChild(detailEl(r));

  div.addEventListener('click', () => {
    state.openId = state.openId === r.id ? null : r.id;
    render();
  });
  return div;
}

function detailEl(r) {
  const det = document.createElement('div');
  det.className = 'detail';
  const answers = (r.payload && r.payload.answers) || [];
  answers.forEach((a) => {
    const qi = (a.q || 1) - 1;
    const q = QUESTIONS[qi];
    if (!q) return;
    const item = document.createElement('div');
    item.className = 'qitem';
    const qp = document.createElement('div');
    qp.className = 'q';
    qp.textContent = toAr(a.q) + '. ' + q.q + ' (' + toAr(MARKS[qi]) + ' درجات)';
    const ap = document.createElement('div');
    ap.className = 'a ' + (a.right ? 'ok' : 'bad');
    let t = (a.right ? 'صح: ' : 'غلط، اختار: ') + LETTERS[a.chosen] + ') ' + (q.opts[a.chosen] || '');
    if (!a.right) t += ' — الصح: ' + LETTERS[q.correct] + ') ' + q.opts[q.correct];
    ap.textContent = t;
    const tp = document.createElement('span');
    tp.className = 't';
    tp.textContent = '⏱ ' + toAr(a.seconds) + ' ثانية';
    ap.appendChild(tp);
    item.appendChild(qp); item.appendChild(ap);
    det.appendChild(item);
  });
  if (!answers.length) {
    const p = document.createElement('div');
    p.className = 'empty';
    p.textContent = 'لا توجد تفاصيل إجابات محفوظة لهذه المحاولة';
    det.appendChild(p);
  }
  return det;
}

/* ---------- toolbar ---------- */
$('search').addEventListener('input', () => { state.query = $('search').value; render(); });
$('btn-refresh').addEventListener('click', loadRows);
document.querySelectorAll('.sortbtn').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.sortbtn').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    state.sort = b.dataset.sort;
    render();
  });
});

$('btn-csv').addEventListener('click', () => {
  const rows = filteredSorted();
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const lines = [['الاسم', 'الموبايل', 'الدرجة', 'من', 'إجابات صح', 'الوقت (ثواني)', 'التاريخ'].map(esc).join(',')];
  rows.forEach((r) => {
    lines.push([
      r.student_name, r.phone || (r.payload && r.payload.phone) || '',
      r.score, r.out_of || 50, rightCount(r), totalSec(r),
      new Date(r.created_at).toLocaleString('en-GB'),
    ].map(esc).join(','));
  });
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'sci-edu-icdl-exam-results.csv';
  a.click();
  URL.revokeObjectURL(a.href);
});

boot();
