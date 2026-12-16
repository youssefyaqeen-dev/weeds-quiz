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
let popping = false;

function pushState(st){ try{ history.pushState(st, ""); }catch(e){} }

function show(id){
  ["s-login","s-pick","s-quiz","s-result"].forEach(s => $(s).hidden = (s !== id));
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  if(!popping) pushState({ s: id, i: idx });
}

function goState(st){
  if(!st || st.s === "login"){ show("s-login"); }
  else if(st.s === "pick"){ showPicker(); }
  else if(st.s === "quiz"){ idx = Math.max(0, Math.min(st.i || 0, order.length - 1)); show("s-quiz"); render(); }
  else if(st.s === "result"){ show("s-result"); }
}

window.addEventListener("popstate", (e) => {
  popping = true;
  try{ goState(e.state); } finally { popping = false; }
});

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

const GENERAL_SEC = "مصطلحات ومبيدات";
const HIST_KEY = "weeds_quiz_hist_v1";

function idxOf(pred){ return DATA.questions.map((q, i) => pred(q) ? i : -1).filter(i => i >= 0); }

function showPicker(){
  const box = $("pickList"); box.innerHTML = "";
  const mk = (label, sub, idx, cls) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pickrow" + (cls ? " " + cls : "");
    b.innerHTML = '<span class="pname">' + label + '</span><span class="pcount">' + sub + '</span>';
    b.addEventListener("click", () => {
      if(idx === "__practical__") startPracticalExam();
      else if(idx === "__first10__") startFirst10();
      else if(idx === "__alt10__") startAlt10();
      else if(idx === "__rest10__") startRest10();
      else startQuiz(idx);
    });
    box.appendChild(b);
  };
  const all = TOTAL;
  const weeds = idxOf(q => q.sec !== GENERAL_SEC);
  const gen = idxOf(q => q.sec === GENERAL_SEC);
  mk("ميكس تاني ١٠ حشائش", "١٠ أسئلة عشوائية من الحشائش التانية", "__rest10__", "all");
  mk("ميكس بصيغة تانية", "١٠ أسئلة جديدة — مش اللي حليتها", "__alt10__", "all");
  mk("ميكس أول ١٠ حشائش", "١٠ أسئلة عشوائية لحد الملوخية", "__first10__", "all");
  mk("امتحان عملي محاكي", "10 صح/خطأ + 20 اختر", "__practical__", "all");
  mk("كل الأسئلة", arNum(all) + " سؤال", null);
  if(weeds.length) mk("كل الحشائش", arNum(weeds.length) + " سؤال", weeds);
  if(gen.length) mk("المصطلحات والمبيدات", arNum(gen.length) + " سؤال", gen);
  (DATA.sections || []).forEach(name => {
    if(name === GENERAL_SEC) return;
    const idx = idxOf(q => q.sec === name);
    if(idx.length) mk(name, arNum(idx.length) + " سؤال", idx);
  });
  renderHist();
  show("s-pick");
}

/* ---------- history (per phone, this browser only) ---------- */
function loadHist(){
  try{ return JSON.parse(localStorage.getItem(HIST_KEY) || "{}") || {}; }catch(e){ return {}; }
}
function histFor(phone){
  const h = loadHist();
  return Array.isArray(h[phone]) ? h[phone] : [];
}
function saveAttempt(rec){
  const h = loadHist();
  const k = user.phone;
  const list = Array.isArray(h[k]) ? h[k] : [];
  list.push(rec);
  h[k] = list.slice(-20);
  try{ localStorage.setItem(HIST_KEY, JSON.stringify(h)); }catch(e){}
}
function renderHist(){
  const wrap = $("histWrap"), box = $("histList");
  const list = user.phone ? histFor(user.phone) : [];
  box.innerHTML = "";
  if(!list.length){ wrap.hidden = true; return; }
  wrap.hidden = false;
  list.slice().reverse().forEach(a => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pickrow";
    const when = a.t ? new Date(a.t).toLocaleDateString("en-GB") : "";
    b.innerHTML = '<span class="pname">' + a.section + '</span><span class="pcount">' +
      arNum(a.score) + " من " + arNum(a.total) + (when ? " · " + when : "") + '</span>';
    b.addEventListener("click", () => showReview(a));
    box.appendChild(b);
  });
}

function renderWrongCards(missed, box){
  box.innerHTML = "";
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
      '<div class="wnote">' + (q.note || "راجع ملزمة الدكتور") + '</div>';
    box.appendChild(div);
  });
}

function showReview(rec){
  const total = rec.total;
  const pct = Math.round(rec.score / total * 100);
  $("pct").textContent = arNum(pct) + "%";
  $("frac").textContent = arNum(rec.score) + " / " + arNum(total);
  $("ring").style.setProperty("--p", pct);
  $("verdict").innerHTML = "محاولة سابقة<small>" + (rec.t ? new Date(rec.t).toLocaleString("en-GB") : "") + "</small>";
  $("secName").textContent = "القسم: " + rec.section;
  $("earlyNote").hidden = true; $("earlyNote").textContent = "";
  $("savedMsg").hidden = true; $("savedMsg").textContent = "";
  const missed = (rec.wrong || []).map(w => ({ a: w.c >= 0 ? { qi: w.q, chosen: w.c, correct: false } : null, k: 0 }));
  $("wrongWrap").hidden = missed.length === 0;
  $("retryWrong").hidden = true;
  renderWrongCards(missed, $("wrongCards"));
  show("s-result");
  posted = true;
}

function startPracticalExam(){
  const tf = shuffle(idxOf(q => q.type === "tf").slice());
  const mcq = shuffle(idxOf(q => q.type === "mcq").slice());
  const chosen = tf.slice(0, 10).concat(mcq.slice(0, 20));
  const mixed = shuffle(chosen);
  startQuiz(mixed, true);
  sectionName = "امتحان عملي محاكي";
}

function startFirst10(){
  const names = (DATA.sections || []).slice(0, 10);
  const pool = idxOf(q => names.indexOf(q.sec) !== -1);
  const mixed = shuffle(pool.slice()).slice(0, 10);
  startQuiz(mixed, true);
  sectionName = "ميكس أول ١٠ حشائش";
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
  renderWrongCards(missed, $("wrongCards"));

  pushState({ s: "pick" });
  show("s-result");
  saveAttempt({
    t: Date.now(), section: sectionName, score: score, total: total,
    wrong: missed.map(x => ({ q: x.a ? x.a.qi : order[x.k], c: x.a ? x.a.chosen : -1 }))
  });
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

/* ---------- extra practice bank (different phrasing) ---------- */
const ALT_START = DATA.questions.length;
if (typeof ALT_QUESTIONS !== "undefined") { ALT_QUESTIONS.forEach(q => DATA.questions.push(q)); }
function startRest10(){
  const names = (DATA.sections || []).slice(10, 20);
  const pool = idxOf(q => names.indexOf(q.sec) !== -1);
  const mixed = shuffle(pool.slice()).slice(0, 10);
  startQuiz(mixed, true);
  sectionName = "ميكس تاني ١٠ حشائش";
}

function startAlt10(){
  const first = (DATA.sections || []).slice(0, 10);
  const pool = [];
  for (let i = ALT_START; i < DATA.questions.length; i++) if (first.indexOf(DATA.questions[i].sec) !== -1) pool.push(i);
  const mixed = shuffle(pool).slice(0, 10);
  startQuiz(mixed, true);
  sectionName = "ميكس بصيغة تانية";
}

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
