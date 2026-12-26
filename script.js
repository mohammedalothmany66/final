/* نظام حجز مواعيد المناقشة — JavaScript فقط دون مكتبات خارجية */
"use strict";

// بيانات تدريبية قابلة للتعديل حسب المساقات والمحاضرين الفعليين.
const courses = [
  {id:"MIS231", name:"برمجة صفحات الويب", description:"تصميم وتطوير واجهات الويب", lecturers:["د. أحمد علي","أ. سارة محمد"]},
  {id:"MIS232", name:"قواعد البيانات", description:"مفاهيم وتصميم قواعد البيانات", lecturers:["د. محمد خالد","أ. سارة محمد"]},
  {id:"MIS311", name:"تحليل وتصميم النظم", description:"تحليل متطلبات الأنظمة وتصميمها", lecturers:["د. أحمد علي","د. ليلى حسن"]}
];
const lecturerDays = {
  "د. أحمد علي":["2027-01-10","2027-01-11","2027-01-12"],
  "أ. سارة محمد":["2027-01-12","2027-01-13","2027-01-14"],
  "د. محمد خالد":["2027-01-10","2027-01-13","2027-01-14"],
  "د. ليلى حسن":["2027-01-11","2027-01-12","2027-01-14"]
};
const schedule = {start:"08:00", end:"15:00", breakStart:"11:00", breakEnd:"12:00", slotMinutes:20};
const STORAGE_KEY = "aqsa_final_project_bookings_v1";
let state = {course:null, lecturer:null, day:null, slot:null};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const loadBookings = () => {
  try { const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(data) ? data : []; }
  catch { return []; }
};
const saveBookings = (bookings) => localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
const toMinutes = (time) => { const [h,m] = time.split(":").map(Number); return h*60+m; };
const toTime = (mins) => `${String(Math.floor(mins/60)).padStart(2,"0")}:${String(mins%60).padStart(2,"0")}`;
const formatDay = (iso) => new Intl.DateTimeFormat("ar", {weekday:"long", year:"numeric", month:"long", day:"numeric"}).format(new Date(`${iso}T12:00:00`));
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function showStage(number) {
  $$(".stage").forEach(el => el.classList.toggle("active", el.id === `stage-${number}`));
  $$(".step").forEach(el => {
    const n = Number(el.dataset.step);
    el.classList.toggle("active", n === number);
    el.classList.toggle("done", n < number);
  });
  window.scrollTo({top:0, behavior:"smooth"});
}
function showToast(message) {
  const toast=$("#toast"); toast.textContent=message; toast.classList.add("show");
  setTimeout(()=>toast.classList.remove("show"),2600);
}
function renderCourses() {
  $("#courses-list").innerHTML = courses.map(c => `
    <button class="choice-card" data-course="${escapeHTML(c.id)}">
      <span class="code">${escapeHTML(c.id)}</span><h3>${escapeHTML(c.name)}</h3>
      <p>${escapeHTML(c.description)}</p><span class="select-label">اختيار المساق ←</span>
    </button>`).join("");
  $$("#courses-list [data-course]").forEach(btn=>btn.addEventListener("click",()=>{
    state.course=courses.find(c=>c.id===btn.dataset.course); state.lecturer=null; state.day=null; state.slot=null;
    renderLecturers(); showStage(2);
  }));
}
function renderLecturers() {
  $("#selected-course-label").textContent=`المساق المحدد: ${state.course.name}`;
  $("#lecturers-list").innerHTML=state.course.lecturers.map(name=>`
    <button class="choice-card" data-lecturer="${escapeHTML(name)}"><span class="code">محاضر</span>
      <h3>${escapeHTML(name)}</h3><p>محاضر المساق المحدد</p><span class="select-label">اختيار المحاضر ←</span></button>`).join("");
  $$("#lecturers-list [data-lecturer]").forEach(btn=>btn.addEventListener("click",()=>{
    state.lecturer=btn.dataset.lecturer; state.day=null; state.slot=null; renderDays(); showStage(3);
  }));
}
function renderDays() {
  $("#selected-lecturer-label").textContent=`المحاضر المحدد: ${state.lecturer}`;
  const days=lecturerDays[state.lecturer] || [];
  $("#days-list").innerHTML=days.map(day=>`
    <button class="choice-card day-card" data-day="${day}"><span class="code">يوم متاح</span>
      <h3>${day}</h3><p>${formatDay(day)}</p><span class="select-label">اختيار اليوم ←</span></button>`).join("");
  $$("#days-list [data-day]").forEach(btn=>btn.addEventListener("click",()=>{
    state.day=btn.dataset.day; state.slot=null; renderSlots(); showStage(4);
  }));
}
function generateSlots() {
  const slots=[];
  const start=toMinutes(schedule.start), end=toMinutes(schedule.end);
  const breakStart=toMinutes(schedule.breakStart), breakEnd=toMinutes(schedule.breakEnd);
  for(let t=start;t+schedule.slotMinutes<=end;t+=schedule.slotMinutes){
    const finish=t+schedule.slotMinutes;
    if(t>=breakStart && finish<=breakEnd) continue;
    // لا نسمح بفترة تتقاطع مع الاستراحة حتى لو عُدلت الإعدادات.
    if(t<breakEnd && finish>breakStart) continue;
    slots.push({start:toTime(t),end:toTime(finish)});
  }
  return slots;
}
function isBooked(slot) {
  return loadBookings().some(b=>b.lecturer===state.lecturer && b.day===state.day && b.start===slot.start);
}
function renderSlots() {
  $("#selected-day-label").textContent=`${state.lecturer} — ${formatDay(state.day)}`;
  $("#form-placeholder").classList.remove("hidden"); $("#booking-form").classList.add("hidden");
  const slots=generateSlots();
  $("#slots-list").innerHTML=slots.map(slot=>{
    const booked=isBooked(slot);
    return `<button class="slot ${booked?"booked":""}" data-start="${slot.start}" ${booked?"disabled":""}>
      ${slot.start} – ${slot.end}<br><small>${booked?"محجوز":"متاح"}</small></button>`;
  }).join("") + `<div class="break-row">استراحة من ${schedule.breakStart} إلى ${schedule.breakEnd}</div>`;
  $$("#slots-list .slot:not(:disabled)").forEach(btn=>btn.addEventListener("click",()=>{
    state.slot=slots.find(s=>s.start===btn.dataset.start);
    $("#chosen-slot").textContent=`الموعد المختار: ${state.slot.start} – ${state.slot.end}`;
    $("#form-placeholder").classList.add("hidden"); $("#booking-form").classList.remove("hidden");
    $("#form-message").textContent="";
  }));
}
function validateStudent(data) {
  const errors={};
  const name=data.studentName.trim();
  const title=data.projectTitle.trim();
  if(name.length<3 || name.length>100 || !/^[\p{L}]+(?:[ \u0600-\u06FF\p{L}]+)*$/u.test(name)) errors.studentName="أدخل اسماً من 3 إلى 100 حرف، دون أرقام.";
  if(!/^[0-9]{8}$/.test(data.studentId)) errors.studentId="الرقم الجامعي يجب أن يتكون من 8 أرقام.";
  if(data.email.trim().length>100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) errors.email="أدخل بريداً إلكترونياً صحيحاً (100 حرف كحد أقصى).";
  if(title.length<5 || title.length>100) errors.projectTitle="عنوان المشروع يجب أن يكون من 5 إلى 100 حرف.";
  return errors;
}
function clearErrors() {
  ["name","id","email","title"].forEach(k=>{ $(`#${k}-error`).textContent=""; });
  $$("#booking-form input").forEach(i=>i.classList.remove("invalid"));
}
function renderBookings() {
  const bookings=loadBookings();
  $("#record-count").textContent=`${bookings.length} حجز`;
  if(!bookings.length){$("#bookings-list").innerHTML='<p class="muted">لا توجد حجوزات مسجلة حتى الآن.</p>';return;}
  $("#bookings-list").innerHTML=bookings.slice().reverse().map(b=>`
    <div class="booking-item"><div><strong>${escapeHTML(b.studentName)} — ${escapeHTML(b.projectTitle)}</strong>
    <span>${escapeHTML(b.courseName)} | ${escapeHTML(b.lecturer)} | ${escapeHTML(b.day)} | ${escapeHTML(b.start)}–${escapeHTML(b.end)}</span></div>
    <span>${escapeHTML(b.studentId)}</span></div>`).join("");
}
$("#booking-form").addEventListener("submit",event=>{
  event.preventDefault(); clearErrors();
  if(!state.course || !state.lecturer || !state.day || !state.slot){showToast("يرجى اختيار جميع مراحل الموعد.");return;}
  const data=Object.fromEntries(new FormData(event.currentTarget).entries());
  const errors=validateStudent(data);
  const errorMap={studentName:"name",studentId:"id",email:"email",projectTitle:"title"};
  Object.entries(errors).forEach(([field,message])=>{
    $(`#${errorMap[field]}-error`).textContent=message;
    $(`#${field==="studentName"?"student-name":field==="studentId"?"student-id":field==="projectTitle"?"project-title":"student-email"}`).classList.add("invalid");
  });
  if(Object.keys(errors).length){$("#form-message").textContent="يرجى تصحيح الحقول الموضحة أعلاه.";return;}
  const bookings=loadBookings();
  const conflict=bookings.some(b=>b.lecturer===state.lecturer && b.day===state.day && b.start===state.slot.start);
  if(conflict){$("#form-message").textContent="عذراً، هذه الفترة حُجزت للتو. اختر فترة أخرى.";renderSlots();return;}
  const booking={
    id:Date.now(),courseId:state.course.id,courseName:state.course.name,lecturer:state.lecturer,day:state.day,
    start:state.slot.start,end:state.slot.end,studentName:data.studentName.trim(),studentId:data.studentId.trim(),
    email:data.email.trim(),projectTitle:data.projectTitle.trim(),createdAt:new Date().toISOString()
  };
  bookings.push(booking); saveBookings(bookings);
  $("#form-message").textContent="تم تأكيد الحجز وحفظه بنجاح.";
  $("#booking-form").reset(); state.slot=null;
  renderSlots(); renderBookings(); showToast("تم حفظ الحجز بنجاح.");
});
$$("[data-back]").forEach(btn=>btn.addEventListener("click",()=>showStage(Number(btn.dataset.back))));
renderCourses(); renderBookings();
