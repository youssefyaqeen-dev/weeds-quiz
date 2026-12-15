const TOTAL = DATA.questions.length;
const LS_KEY = "weeds_quiz_v1";

const $ = (id) => document.getElementById(id);
const arNum = (n) => String(n).replace(/[0-9]/g, d => "٠١٢٣٤٥٦٧٨٩"[+d]);
const normDigits = (s) => String(s).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));

let user = { name: "", phone: "" };
let order = [], idx = 0, answers = [], score = 0, locked = false, submitted = false;

/* ---------- storage ---------- */
function loadUser(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(!raw) return null;
    const d = JSON.parse(raw);
    if(d && d.name && d.phone) return d;
  }catch(e){}
  return null;
}
function saveUser(u){ try{ localStorage.setItem(LS_KEY, JSON.stringify(u)); }catch(e){} }

/* ---------- screens ---------- */
function show(id){
  ["s-login","s-pick","s-quiz","s-result"].forEach(s => $(s).hidden = (s !== id));
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
}

/* ---------- start ---------- */
function shuffle(a){
  for(let i=a.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}

let sectionName = "الامتحان كامل";
let lastIdx = null;

function sectionCounts(){
  const c = {};
  (DATA.sections || []).forEach(s => c[s] = 0);
  DATA.questions.forEach(q => { if(q.sec) c[q.sec] = (c[q.sec] || 0) + 1; });
  return c;
}

function showPicker(){
  const counts = sectionCounts();
  const box = $("pickList"); box.innerHTML = "";
  const mk = (label, sub, idx) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pickrow" + (idx === null ? " all" : "");
    b.innerHTML = '<span class="pname">' + label + '</span><span class="pcount">' + sub + '</span>';
    b.addEventListener("click", () => startQuiz(idx));
    box.appendChild(b);
  };
  mk("الامتحان كامل", arNum(DATA.questions.length) + " سؤال", null);
  (DATA.sections || []).forEach(name => {
    const idx = DATA.questions.map((q, i) => q.sec === name ? i : -1).filter(i => i >= 0);
    if(idx.length) mk(name, arNum(idx.length) + " سؤال", idx);
  });
  show("s-pick");
}

function startQuiz(indices, keepName){
  if(indices === null || indices === undefined){
    order = shuffle(DATA.questions.map((_,i)=>i));
    sectionName = "الامتحان كامل";
    lastIdx = null;
  } else {
    order = shuffle(indices.slice());
    if(!keepName) sectionName = DATA.questions[order[0]].sec || sectionName;
    lastIdx = indices.slice();
  }
  idx = 0; answers = new Array(order.length).fill(null); score = 0; submitted = false;
  $("who").hidden = false; $("who").textContent = user.name;
  show("s-quiz");
  render();
}

function render(){
  locked = false;
  const qi = order[idx];
  const q = DATA.questions[qi];
  $("qnum").textContent = "سؤال " + arNum(idx+1) + " من " + arNum(order.length);
  $("qtext").innerHTML = q.q;

  const opts = q.type === "tf" ? ["صح","خطأ"] : q.options;
  const box = $("opts"); box.innerHTML = "";
  opts.forEach((txt, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "opt"; b.dataset.i = i;
    b.innerHTML = '<span class="idx">' + arNum(i+1) + '</span><span class="txt">' +
      (/^[\x00-\x7F]/.test(txt) ? '<span class="ltr">' + txt + '</span>' : txt) + '</span>';
    b.addEventListener("click", () => choose(i, b));
    box.appendChild(b);
  });

  $("fb").className = "fb";
  $("fbHead").textContent = ""; $("fbNote").textContent = "";
  $("nextBtn").hidden = true;
  $("nextBtn").textContent = (idx === order.length - 1) ? "شوف النتيجة" : "السؤال اللي بعده";
  updateStats();
}

function updateStats(){
  const answered = answers.filter(a => a !== null).length;
  const wrong = answers.filter((a,k) => a !== null && a.correct === false).length;
  $("statScore").textContent = arNum(score);
  $("statWrong").textContent = arNum(wrong);
  $("statLeft").textContent = arNum(order.length - answered);
  $("barFill").style.width = (answered / order.length * 100) + "%";
}

function choose(i, btn){
  if(locked) return;
  locked = true;
  const qi = order[idx], q = DATA.questions[qi];
  const correct = (i === q.a);
  answers[idx] = { qi: qi, chosen: i, correct: correct };
  if(correct) score++;

  const opts = q.type === "tf" ? ["صح","خطأ"] : q.options;
  [...$("opts").children].forEach((el, k) => {
    el.disabled = true;
    if(k === q.a) el.classList.add("correct");
    if(k === i && !correct) el.classList.add("wrong");
  });

  const fb = $("fb");
  fb.className = "fb on " + (correct ? "good" : "bad");
  $("fbHead").className = "head " + (correct ? "good" : "bad");
  $("fbHead").textContent = correct ? "صح ✔" : "غلط ✘ — الصح: " + opts[q.a];
  $("fbNote").innerHTML = q.note || "";
  $("nextBtn").hidden = false;
  updateStats();
}

$("nextBtn").addEventListener("click", () => {
  if(idx < order.length - 1){ idx++; render(); }
  else finish();
});

/* ---------- finish ---------- */
function finish(){
  const total = order.length;
  const pct = Math.round(score / total * 100);
  $("pct").textContent = arNum(pct) + "%";
  $("frac").textContent = arNum(score) + " / " + arNum(total);
  $("ring").style.setProperty("--p", pct);

  let verdict, sub;
  if(pct >= 90){ verdict = "ممتاز 🌟"; sub = "جاهز للامتحان، راجع الأخطاء بس بسرعة."; }
  else if(pct >= 75){ verdict = "جيد جداً 👌"; sub = "قريب جداً، راجع الأخطاء اللي تحت."; }
  else if(pct >= 60){ verdict = "جيد"; sub = "راجع الأخطاء وأعد الامتحان مرة كمان."; }
  else if(pct >= 50){ verdict = "مقبول"; sub = "محتاج مراجعة، ابدأ بالأخطاء اللي تحت."; }
  else { verdict = "محتاج مذاكرة 📚"; sub = "ارجع للملزمة، وبعدين امتحن نفسك تاني."; }
  $("verdict").innerHTML = verdict + "<small>" + sub + "</small>";
  $("secName").textContent = "القسم: " + sectionName;

  const missed = answers.map((a, k) => ({ a: a, k: k })).filter(x => !x.a || x.a.correct === false);
  const empty = answers.filter(a => a === null).length;
  const early = $("earlyNote");
  if(empty > 0){
    early.hidden = false;
    early.textContent = "سلّمت قبل ما تخلّص — " + arNum(empty) + " سؤال فاضي (اتحسبوا غلط).";
  } else {
    early.hidden = true; early.textContent = "";
  }
  $("wrongWrap").hidden = missed.length === 0;
  $("retryWrong").hidden = missed.length === 0;
  const box = $("wrongCards"); box.innerHTML = "";
  missed.forEach(x => {
    const a = x.a;
    const q = DATA.questions[a ? a.qi : order[x.k]];
    const opts = q.type === "tf" ? ["صح","خطأ"] : q.options;
    const div = document.createElement("div");
    div.className = "wcard";
    div.innerHTML =
      '<div class="wq">' + q.q + '</div>' +
      '<div class="row mine"><em>إجابتك:</em> ' + (a ? opts[a.chosen] : "ماتجاوبتش") + '</div>' +
      '<div class="row right"><em>الصح:</em> ' + opts[q.a] + '</div>' +
      (q.note ? '<div class="wnote">' + q.note + '</div>' : '');
    box.appendChild(div);
  });

  show("s-result");
  submitResult(missed);
}

/* ---------- submit to the form ---------- */
function postResult(missed){
  if(!FORM.action) return Promise.resolve(false);
  const digits = user.phone;
  const phone = (digits.length === 11 && digits.charAt(0) === "0")
    ? digits.slice(0, 4) + " " + digits.slice(4, 7) + " " + digits.slice(7)
    : digits;
  const payload = {
    name: user.name,
    phone: phone,
    score: arNum(score) + " من " + arNum(order.length) + " — " + sectionName
  };
  return fetch(FORM.action, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  }).then(() => true).catch(() => false);
}

function submitResult(missed){
  const msg = $("savedMsg");
  msg.hidden = true; msg.textContent = "";
  if(!FORM.action) return;
  postResult(missed).then(ok => {
    if(ok) return;
    msg.hidden = false;
    msg.innerHTML = 'النتيجة ماتسجلتش (يمكن النت فصل). <a href="#" id="retrySend">جرّب تبعتها تاني</a>';
    const r = $("retrySend");
    if(r) r.addEventListener("click", (e) => {
      e.preventDefault();
      submitResult(answers.map((a, k) => ({ a: a, k: k })).filter(x => !x.a || x.a.correct === false));
    });
  });
}

/* ---------- login ---------- */
$("loginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("name").value.trim().replace(/\s+/g, " ");
  const phone = normDigits($("phone").value).replace(/[^0-9]/g, "");
  const err = $("loginErr");
  if(name.length < 3){ err.textContent = "اكتب اسمك كامل (٣ حروف على الأقل)."; err.className = "err on"; $("name").focus(); return; }
  if(phone.length < 10 || phone.length > 15){ err.textContent = "رقم الفون مش مظبوط — اكتب ١١ رقم زي 01xxxxxxxxx."; err.className = "err on"; $("phone").focus(); return; }
  err.className = "err";
  user = { name: name, phone: phone };
  saveUser(user);
  $("who").hidden = false; $("who").textContent = user.name;
  showPicker();
});

$("retryAll").addEventListener("click", () => startQuiz(lastIdx, true));
$("retryWrong").addEventListener("click", () => {
  const wrongIdx = answers.map((a, k) => ({ a: a, k: k })).filter(x => !x.a || x.a.correct === false).map(x => x.a ? x.a.qi : order[x.k]);
  if(wrongIdx.length) startQuiz(wrongIdx, true);
});
$("submitNowBtn").addEventListener("click", () => {
  const left = answers.filter(a => a === null).length;
  if(confirm("تسلّم الامتحان دلوقتي؟ " + arNum(left) + " سؤال لسه فاضي وهيحصوا غلط.")) finish();
});
$("changeUser").addEventListener("click", () => {
  $("who").hidden = true;
  $("name").value = user.name; $("phone").value = user.phone;
  show("s-login");
});
$("quitBtn").addEventListener("click", () => {
  if(confirm("تقفل الامتحان؟ إجاباتك الحالية هتضيع.")){
    $("who").hidden = true;
    show("s-login");
  }
});

/* ---------- boot ---------- */
(function boot(){
  const u = loadUser();
  if(u){
    user = u;
    $("name").value = u.name; $("phone").value = u.phone;
  }
  $("qcount").textContent = arNum(TOTAL);
  show("s-login");
})();
