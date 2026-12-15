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
  ["s-login","s-quiz","s-result"].forEach(s => $(s).hidden = (s !== id));
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
}

/* ---------- start ---------- */
function shuffle(a){
  for(let i=a.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}

function startQuiz(indices){
  order = indices ? shuffle(indices.slice()) : shuffle(DATA.questions.map((_,i)=>i));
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
function fmtWrong(missed){
  return missed.map(x => {
    const a = x.a;
    const q = DATA.questions[a ? a.qi : order[x.k]];
    const opts = q.type === "tf" ? ["صح","خطأ"] : q.options;
    const clean = q.q.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    return "• " + clean + " | إجابتك: " + (a ? opts[a.chosen] : "ماتجاوبتش") + " | الصح: " + opts[q.a];
  }).join("\n");
}

function postResult(wrongs){
  if(!FORM.action) return Promise.resolve(false);
  const digits = user.phone;
  const phone = (digits.length === 11 && digits.charAt(0) === "0")
    ? digits.slice(0, 4) + " " + digits.slice(4, 7) + " " + digits.slice(7)
    : digits;
  const payload = {
    name: user.name,
    phone: phone,
    score: score,
    total: order.length,
    percent: Math.round(score / order.length * 100),
    wrong: fmtWrong(wrongs).slice(0, 4000),
    time: new Date().toLocaleString("en-GB", { timeZone: "Africa/Cairo" })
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
  startQuiz();
});

$("retryAll").addEventListener("click", () => startQuiz());
$("retryWrong").addEventListener("click", () => {
  const wrongIdx = answers.map((a, k) => ({ a: a, k: k })).filter(x => !x.a || x.a.correct === false).map(x => x.a ? x.a.qi : order[x.k]);
  if(wrongIdx.length) startQuiz(wrongIdx);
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
