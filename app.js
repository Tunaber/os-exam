'use strict';
const D = window.OS_DATA;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STORAGE = 'os-exam-v1';
const dayMs = 86400000;
function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function dateObj(s) { return new Date(`${s}T12:00:00`); }
function addDays(s,n) { const d = dateObj(s); d.setDate(d.getDate()+n); return dateKey(d); }
function daysBetween(a,b) { return Math.round((dateObj(b)-dateObj(a))/dayMs); }
function fmt(s) { return dateObj(s).toLocaleDateString('ru-RU',{day:'numeric',month:'long'}); }
function validDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(+dateObj(s)) && dateKey(dateObj(s)) === s; }
const TODAY = dateKey();
let state = {settings:{start:TODAY,exam:'2027-01-13',minutes:120,scope:'basic',order:'blocks'},cards:{},practice:{},days:{},drafts:{},lessons:{}};
let storageOK = true;
let toastTimer;
function toast(text) { $('#toast').textContent=text; $('#toast').style.display='block'; clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').style.display='none',4500); }
function cleanState(value) {
  if (!value || !value.settings || !validDate(value.settings.start) || !validDate(value.settings.exam)) throw new Error('В файле нет корректных дат');
  const {start,exam,minutes}=value.settings;
  if (daysBetween(start,exam)<1 || daysBetween(start,exam)>366 || !Number.isFinite(minutes) || minutes<30 || minutes>600) throw new Error('Проверь даты и нагрузку');
  const scope=value.settings.scope==='all'?'all':'basic';
  const order=value.settings.order==='labs'?'labs':'blocks';
  const out={settings:{start,exam,minutes,scope,order},cards:{},practice:{},days:{},drafts:{},lessons:{}};
  for (const c of D.cards) {
    const r=value.cards?.[c.id];
    if (r && [0,1,2].includes(r.status) && Number.isInteger(r.step) && r.step>=0 && r.step<=10 && validDate(r.due) && validDate(r.seen)) out.cards[c.id]={status:r.status,studied:r.studied===true||r.status===2,step:r.step,due:r.due,seen:r.seen};
  }
  for (const p of D.practice) {
    const lesson=value.lessons?.[p.id];
    if(lesson&&Number.isInteger(lesson.step)&&lesson.step>=0&&lesson.step<12) {
      const progress={step:lesson.step,phase:lesson.phase==='write'?'write':'read',passed:!!lesson.passed,finished:!!lesson.finished,drafts:{}};
      for(const [key,code] of Object.entries(lesson.drafts||{}))
        if(/^(?:[0-9]|1[01])$/.test(key)&&typeof code==='string'&&code.length<=65536)progress.drafts[key]=code;
      out.lessons[p.id]=progress;
    }
    for (const mode of ['guided','memory','variant']) {
      const key=`${p.id}:${mode}`,code=value.drafts?.[key];
      if(typeof code==='string' && code.length<=65536)out.drafts[key]=code;
    }
    const r=value.practice?.[p.id];
    if (r) out.practice[p.id]={read:!!r.read,write:!!r.write,explain:!!r.explain,
      writeDate:validDate(r.writeDate)?r.writeDate:'',explainDate:validDate(r.explainDate)?r.explainDate:''};
  }
  for (const [k,v] of Object.entries(value.days || {})) {
    if (!validDate(k) || !v || typeof v!=='object') continue;
    out.days[k]={new:[...new Set((Array.isArray(v.new)?v.new:[]).filter(id=>D.cards.some(c=>c.id===id)))],
      reviewed:[...new Set((Array.isArray(v.reviewed)?v.reviewed:[]).filter(id=>D.cards.some(c=>c.id===id)))],
      code:[...new Set((Array.isArray(v.code)?v.code:[]).filter(id=>D.practice.some(p=>p.id===id)))]};
  }
  return out;
}
try { const stored=localStorage.getItem(STORAGE); if(stored) state=cleanState(JSON.parse(stored)); }
catch(e) { storageOK=false; }
function save() { try { localStorage.setItem(STORAGE,JSON.stringify(state)); } catch(e) { storageOK=false; toast('Браузер не сохраняет прогресс. Экспортируй резервную копию.'); } }
function dayLog() { return state.days[TODAY] ||= {new:[],reviewed:[],code:[]}; }
function learned(c) { return state.cards[c.id]?.status===2; }
function hasStudied(c) { return !!c && (!!state.cards[c.id]?.studied || learned(c)); }
function due(c) { return hasStudied(c) && state.cards[c.id].due<=TODAY; }
function inPlan(c) { return state.settings.scope==='all' || !c.level.startsWith('Уровень 3'); }
function planCards() { return D.cards.filter(inPlan); }
function examCards() { return planCards().filter(c=>c.kind==='exam'); }
function labCards(n) { return planCards().filter(c=>c.labs.includes(n)); }
function scopeNotice() {
  return state.settings.scope==='all'?'':`<div class="notice">Цель — сдать на 3: практика + уровни 1–2. В плане ${examCards().length} вопросов PDF и 29 коротких карточек к лабам. Уровень 3 не попадает в задания, повторения и пробные билеты. Включены 12 вопросов без уровня: блок 0 и FUSE. Все материалы сохранены на случай, если захочешь вернуться к ним.</div>`;
}
function priority(c) { return c.labs.length ? Math.min(...c.labs.map(n=>[4,5,9,10,11].indexOf(n))) : c.block===4 || c.block===1 || c.block===7 || c.block===8 ? 5 : 6; }
function ordered(cards) { return [...cards].sort((a,b)=>priority(a)-priority(b) || a.block-b.block || D.cards.indexOf(a)-D.cards.indexOf(b)); }
function studyOrdered(cards) { return state.settings.order==='labs'?ordered(cards):[...cards].sort((a,b)=>(a.kind==='lab')-(b.kind==='lab') || a.block-b.block || D.cards.indexOf(a)-D.cards.indexOf(b)); }
function stats() {
  const active=planCards();
  const seen=active.filter(c=>state.cards[c.id]);
  const fresh=active.filter(c=>!hasStudied(c));
  const reviews=active.filter(due).sort((a,b)=>state.cards[a.id].due.localeCompare(state.cards[b.id].due) || priority(a)-priority(b));
  const remaining=Math.max(0,daysBetween(TODAY,state.settings.exam));
  const effectiveStart=TODAY<state.settings.start?state.settings.start:TODAY;
  const studyDays=Math.max(1,daysBetween(effectiveStart,state.settings.exam)-3);
  const completed=dayLog().new.filter(id=>active.some(c=>c.id===id)).length;
  const target=Math.min(fresh.length+completed,Math.ceil((fresh.length+completed)/studyDays));
  return {seen:seen.length,fresh:studyOrdered(fresh),reviews,remaining,studyDays,target,total:active.length,
    learned:active.filter(learned).length,newLeft:Math.max(0,target-completed),completed};
}
function practiceDay() { const n=Math.max(0,daysBetween(state.settings.start,TODAY)); return D.practice[n % D.practice.length]; }
function practiceTitle(day) { const n=Math.max(0,daysBetween(state.settings.start,day)); return D.practice[n % D.practice.length].title; }
function rate(id,rating) {
  const c=D.cards.find(c=>c.id===id);
  if(!c || !hasStudied(c))return;
  const old=state.cards[id];
  const step=rating==='easy'?Math.max(2,old?.step||0):rating==='good'?Math.min(10,Math.max(1,(old?.step||0)+(old?.seen===TODAY?0:1))):0;
  const interval=rating==='again'?0:rating==='hard'?1:rating==='easy'?7:[1,3,7,14,21,30][Math.min(step-1,5)];
  state.cards[id]={status:['good','easy'].includes(rating)?2:1,studied:true,step,due:addDays(TODAY,interval),seen:TODAY};
  const log=dayLog();
  const bucket=log.reviewed;
  if(!bucket.includes(id)) bucket.push(id);
  save();
}
const ratingButtons=(id)=>hasStudied(D.cards.find(c=>c.id===id))?`<div class="ratings"><button class="danger" data-rate="again" data-id="${id}">Не вспомнил · повторить</button><button class="outline" data-rate="hard" data-id="${id}">С трудом · завтра</button><button class="secondary" data-rate="good" data-id="${id}">Вспомнил сам</button><button class="outline" data-rate="easy" data-id="${id}">Уверенно знаю</button></div>`:`<div class="actions"><button class="secondary small" data-learn-card="${id}">Сначала изучить этот вопрос →</button></div>`;
function cardHTML(c) {
  const r=state.cards[c.id];
  const label=!r?'Не начинал':learned(c)?'Выучено':hasStudied(c)?'Нужно закрепить':'Изучаю';
  return `<details class="question-card" data-card="${c.id}"><summary><div class="question-meta"><span>${c.kind==='lab'?'Дополнение к лабе':`Блок ${c.block} · вопрос ${c.number}`}</span><span class="badge ${learned(c)?'':'gray'}">${label}</span>${c.labs.map(n=>`<span class="badge amber">Лаба ${n}</span>`).join('')}<span>${esc(c.level)}</span></div><h3>${esc(c.question)}</h3></summary><div class="answer"><div class="answer-label">МАТЕРИАЛ ДЛЯ ИЗУЧЕНИЯ</div><p>${esc(c.answer)}</p><small class="muted">${esc(c.source)}${hasStudied(c)?` · Проверка: ${fmt(r.due)}`:''}</small><div class="actions"><button class="secondary small" data-learn-card="${c.id}">${hasStudied(c)?'Разобрать ещё раз':'Учить этот вопрос'} →</button>${hasStudied(c)?`<button class="outline small" data-test-card="${c.id}">Проверить без подсказки</button>`:''}</div></div></details>`;
}
let currentView='today', selectedPractice='shared', activeLab=4;
let filters={search:'',block:'all',status:'all'};
let ticket=null;
function heading(tag,title,lead='') { return `<div class="eyebrow">${tag}</div><h1>${title}</h1>${lead?`<p class="lead">${lead}</p>`:''}`; }
function renderToday() {
  const s=stats(), p=practiceDay(), log=dayLog();
  const theoretical=s.newLeft*3+s.reviews.length;
  const estimate=theoretical+75;
  const cycle=Math.floor(Math.max(0,daysBetween(state.settings.start,TODAY))/5);
  const codeMode=cycle===0?'Разобрать → закрыть → написать':cycle===1?'Написать с нуля + изменить условие':'Решить за 35–45 минут + объяснить';
  const days=[];
  const total=Math.min(366,daysBetween(state.settings.start,state.settings.exam));
  const futurePool=Math.max(0,s.fresh.length-s.newLeft),futureDays=Math.max(1,s.studyDays-1);
  const effectiveStart=TODAY<state.settings.start?state.settings.start:TODAY;
  for(let i=0;i<total;i++) {
    const day=addDays(state.settings.start,i), left=daysBetween(day,state.settings.exam);
    const past=day<TODAY, today=day===TODAY, done=state.days[day];
    const offset=daysBetween(effectiveStart,day)-1;
    const quota=offset<0?s.target:Math.floor(futurePool/futureDays)+(offset<futurePool%futureDays?1:0);
    const activeCount=ids=>(ids||[]).filter(id=>planCards().some(c=>c.id===id)).length;
    days.push(`<div class="day ${today?'current':past?'past':''}"><span>${today?'СЕГОДНЯ':`ДЕНЬ ${i+1}`}</span><strong>${fmt(day)}</strong><div>${past?`Новых: ${activeCount(done?.new)}, повтор: ${activeCount(done?.reviewed)}`:left<=3?'Закрепление + пробный билет':`${today?'Цель':'≈'} ${quota} новых + повтор`}</div><div class="day-code">C: ${esc(practiceTitle(day))}</div>${done?.code?.length?'<div>✓ Код отмечен</div>':''}</div>`);
  }
  return heading('МАЛЕНЬКИМИ ШАГАМИ, КАЖДЫЙ ДЕНЬ','Не просто выучить. Суметь объяснить.',`Сначала практика — она решает исход экзамена. Потом короткие ответы вслух и возвращение к тому, что уже учил.`)+`
    <section class="hero"><div><div class="eyebrow">ТВОЙ ГЛАВНЫЙ ПРИОРИТЕТ</div><h2>Сегодня: ${esc(p.title)}</h2><p>${esc(p.task)}</p><div class="actions"><button class="primary" data-open-trainer="${p.id}">Писать код самому <span aria-hidden="true">↗</span></button><button class="outline" data-open-practice="${p.id}">Сначала разобрать</button></div></div><div class="hero-count"><div class="hero-number">${s.remaining}</div><small>${s.remaining?'дней до экзамена':'дата экзамена наступила'}<br>${fmt(state.settings.exam)}</small></div></section>
    <div class="stats"><div class="stat"><span>НОВЫЕ НА СЕГОДНЯ</span><strong>${s.completed} <span>/ ${s.target}</span></strong><small>${state.settings.order==='labs'?'в приоритете несданные лабы':'по порядку с блока 0'}</small></div><div class="stat"><span>ПОРА ПОВТОРИТЬ</span><strong>${s.reviews.length}</strong><small>вспомни до открытия ответа</small></div><div class="stat"><span>ВЫУЧЕНО ИЗ ${s.total}</span><strong>${s.learned} <span>/ ${s.total}</span></strong><small>${examCards().length} из PDF + 29 к лабам</small></div><div class="stat"><span>ПРАКТИКА</span><strong>${D.practice.filter(x=>state.practice[x.id]?.write&&state.practice[x.id]?.explain).length} <span>/ 5</span></strong><small>написал сам и объяснил</small></div></div>
    ${scopeNotice()}
    ${!storageOK?'<div class="notice">Не удалось прочитать или сохранить прогресс браузера. Сначала сохрани резервную копию; экспорт доступен в меню.</div>':''}
    ${TODAY<state.settings.start?`<div class="notice">План начинается ${fmt(state.settings.start)}. Можно заниматься заранее или изменить дату начала.</div>`:''}
    ${s.remaining<=3&&s.fresh.length?`<div class="notice">Начался этап закрепления, но осталось ${s.fresh.length} нетронутых карточек. План не скрывает отставание: сейчас особенно важны практика, несданные лабы и пробные ответы.</div>`:''}
    ${estimate>state.settings.minutes?`<div class="notice">Сегодняшний объём — примерно ${estimate} минут, твой бюджет — ${state.settings.minutes}. Это оценка: добавь время или раздели занятия. Оставшиеся вопросы не исчезают при переносе.</div>`:''}
    <div class="today-grid"><section class="panel"><h2>Обучение отдельно. Проверка отдельно.</h2><div class="step"><div class="step-no">1</div><div><h3>Изучить ${s.newLeft} новых</h3><p>Сначала читаешь и разбираешь ответ. Затем скрываешь, рассказываешь своими словами и сверяешься. Только после этого отмечаешь «выучено».</p><button class="secondary small" data-learn="new" ${s.fresh.length?'':'disabled'}>Учить вопросы</button></div></div><div class="step"><div class="step-no">2</div><div><h3>Проверить то, что уже учил</h3><p>${s.reviews.length} вопросов пора повторить. Новых вопросов здесь нет: сначала ответь без подсказки, потом сравни.</p><button class="outline small" data-nav="knowledge">Открыть проверку знаний</button></div></div><div class="step"><div class="step-no">3</div><div><h3>60–90 минут C каждый день</h3><p>${codeMode}. Сегодня отмечено: ${log.code.includes(p.id)?'✓ написал и объяснил':'ещё нет'}.</p><button class="secondary small" data-open-trainer="${p.id}">Писать код самому</button></div></div></section>
    <section class="panel tint"><span class="badge">НЕСДАННЫЕ ЛАБЫ · 4, 5, 9, 10, 11</span><h2 style="margin-top:17px">Здесь не оставляем пробелов</h2><p class="muted" style="font-size:13px">Вопросы из PDF, связанные с лабами, помечены. Ещё 29 карточек разбирают типичные вопросы к защите по названиям тем.</p><p style="font-size:12px">Нет методичек и скрытого вопроса 4 на третьем фото. Нужны сами задания лаб, чтобы подтвердить полноту подготовки к их защите.</p><button class="outline small" data-nav="labs">Открыть лабы →</button><div class="progress"><i style="width:${100*s.learned/s.total}%"></i></div><small class="muted">«Выучено» отмечаешь сам после пересказа и сверки. Первая проверка — на следующий день; повторения продолжаются.</small></section></div>
    <div class="section-heading"><h2>Маршрут до экзамена</h2><span>Цель пересчитывается по остатку</span></div><div class="calendar">${days.join('')||'<div class="empty">Измени даты подготовки в настройках.</div>'}</div>
    <div class="section-heading"><h2>Блоки теории</h2><button class="quiet" data-nav="theory">Все вопросы →</button></div>${blockGrid()}`;
}
function blockGrid() {
  return `<div class="block-grid">${D.blocks.map((title,i)=>{
    const list=examCards().filter(c=>c.block===i), n=list.filter(learned).length;
    return `<article class="block-card"><small>БЛОК ${i}</small><h3>${esc(title)}</h3><div class="progress"><i style="width:${100*n/list.length}%"></i></div><small>${n} / ${list.length} выучено</small><div class="actions"><button class="text-button" data-block="${i}">Открыть →</button><button class="quiet" data-learn-block="${i}">Учить по порядку</button></div></article>`;
  }).join('')}</div>`;
}
function filterCards() {
  const needle=filters.search.trim().toLocaleLowerCase('ru');
  return examCards().filter(c=>(filters.block==='all'||c.block===Number(filters.block)) &&
    (!needle||`${c.question} ${c.answer}`.toLocaleLowerCase('ru').includes(needle)) &&
    (filters.status==='all'||filters.status==='new'&&!state.cards[c.id]||filters.status==='studying'&&state.cards[c.id]&&!hasStudied(c)||filters.status==='learned'&&learned(c)||filters.status==='due'&&due(c)||filters.status==='labs'&&c.labs.length));
}
function renderTheory() {
  return heading('ОБУЧЕНИЕ · СНАЧАЛА РАЗОБРАТЬСЯ','Здесь ты учишь, а не сдаёшь тест.','В каждом ответе сначала короткая суть, затем подробное объяснение и примеры. Не заучивай всё дословно: разберись, скрой ответ и расскажи своими словами. Сверился и понял — отметь «выучено». Кнопок «не вспомнил» на этом этапе нет.')+scopeNotice()+learningIntro()+`
    <div class="filters"><label class="screen-reader-only" for="search">Поиск по вопросам и ответам</label><input id="search" type="search" placeholder="Найти вопрос или термин…" value="${esc(filters.search)}"><label class="screen-reader-only" for="block-filter">Блок</label><select id="block-filter"><option value="all">Все блоки</option>${D.blocks.map((x,i)=>`<option value="${i}" ${filters.block===String(i)?'selected':''}>${i}. ${esc(x)}</option>`).join('')}</select><label class="screen-reader-only" for="status-filter">Статус</label><select id="status-filter">${[['all','Любой статус'],['new','Не начинал'],['studying','Сейчас изучаю'],['learned','Выучено'],['due','Пора повторить'],['labs','Связано с несданными лабами']].map(([v,t])=>`<option value="${v}" ${filters.status===v?'selected':''}>${t}</option>`).join('')}</select></div><div class="section-heading"><span id="result-count"></span><button class="outline small" data-learn="filtered">Учить выбранные · по 5</button></div><div id="question-list"></div>`;
}
function fillTheory() {
  const cards=filterCards();
  $('#result-count').textContent=`Найдено: ${cards.length} · открой вопрос, чтобы прочитать и изучить`;
  $('#question-list').innerHTML=cards.map(cardHTML).join('')||'<div class="empty">По таким фильтрам вопросов нет.</div>';
  decorateTerms($('#question-list'));
}
const labNames={4:'Виртуальная память · Demand paging',5:'Buddy / SLUB · Overcommit и OOM',9:'Модель многоуровневого планировщика',10:'Задержка IPC · Теория изоляции',11:'select / poll / epoll · epoll и io_uring'};
function renderLabs() {
  const list=labCards(activeLab);
  return heading('ПОВЫШЕННЫЙ ПРИОРИТЕТ','Несданные — не значит непонятные.','Для каждой темы: вопросы из выбранного плана и дополнительные короткие ответы для защиты. Базовые объяснения тем лабораторных сохраняются, но подробные вопросы PDF уровня 3 отключены в сокращённом режиме.')+scopeNotice()+`
    <div class="notice">Вложены вопросы к экзамену, но не методички лабораторных. Дополнения ниже — подготовка по темам, не официальный перечень защиты. В твоём списке для практической №11 указана домашняя №12 (epoll / io_uring): включена сюда, но нумерацию стоит уточнить.</div>
    <div class="tabs-row">${Object.keys(labNames).map(n=>`<button class="outline ${activeLab===Number(n)?'active':''}" data-lab="${n}">Лаба ${n}</button>`).join('')}</div><div class="section-heading"><h2>${esc(labNames[activeLab])}</h2><button class="secondary small" data-learn="lab">Учить эту тему</button></div><p class="muted lab-intro">${list.length} карточек · ${list.filter(learned).length} выучено. Сначала изучай ответ, потом пересказывай. Проверка уже изученных — в отдельном разделе «Проверка знаний».</p>${list.map(cardHTML).join('')}`;
}
function codeBlock(label,text,button='') { return `<div class="code-toolbar"><span>${esc(label)}</span>${button}</div><pre><code>${esc(text)}</code></pre>`; }
function renderPractice() {
  const p=D.practice.find(x=>x.id===selectedPractice)||D.practice[0];
  const flags=state.practice[p.id]||{};
  const command=`cd practice/${p.folder}\ngcc main.c -o main -pthread -lrt\n./main${p.id==='histogram'?' input.bin 4':''}${p.id==='condition'?'\ncat report.txt':''}`;
  return heading('ГЛАВНЫЙ ЭКЗАМЕНАЦИОННЫЙ НАВЫК','Пять задач. Несколько общих схем.','Это учебные минимальные решения с проверками ошибок, не промышленный сервер. Читай основной алгоритм отдельно от технических проверок. Не сокращай код ценой неправильной синхронизации.')+`
    <div class="practice-layout"><div class="practice-menu">${D.practice.map((x,i)=>`<button class="practice-tab ${p.id===x.id?'active':''}" data-practice="${x.id}"><small>ШАБЛОН 0${i+1} · ${esc(x.difficulty)}</small>${esc(x.title)}</button>`).join('')}</div><article class="practice-content"><section class="panel"><span class="badge">${esc(p.source)}</span><h2 style="margin-top:16px">${esc(p.title)}</h2><p style="font-size:13px">${esc(p.task)}</p><div class="pattern">${esc(p.pattern)}</div><h3>Когда можно считать, что готов</h3><div class="checklist">${[['read','Разобрал код и понял порядок действий'],['write','Сегодня написал с нуля и запустил без подсказки'],['explain','Сегодня объяснил код и ответил на вопросы ниже']].map(([k,t])=>`<label><input type="checkbox" data-check="${k}" data-pid="${p.id}" ${(k==='read'?flags.read:flags[k]&&flags[k+'Date']===TODAY)?'checked':''}>${t}</label>`).join('')}</div><p class="muted" style="font-size:11px">Отметки «написал» и «объяснил» ставятся заново каждый день. Общий прогресс освоения шаблона сохраняется.</p></section>
    <section class="panel tint"><h3>Теперь напиши сам — прямо здесь</h3><p>Начни с выделенного условия и плана. Разбери строки и функции, дополни TODO своим решением, предскажи вывод и проверь его запуском. Затем попробуй другое условие.</p><button class="primary" data-open-trainer="${p.id}">Открыть редактор и терминал →</button></section>
    ${codeBlock(`practice/${p.folder}/main.c`,p.code,`<div><button data-copy="${p.id}">Копировать</button> <button data-download="${p.id}">Скачать main.c</button></div>`)}
    ${codeWalkHTML(p.code,'Построчный разбор: что означают функции и аргументы')}
    <h3 style="margin-top:24px">Скомпилировать в терминале Linux</h3><pre class="command">${esc(command)}</pre><p class="muted" style="font-size:12px">Начни из корня папки os-exam. Если уже открыл папку practice/${esc(p.folder)}, строка cd не нужна. Файл main.c самостоятельный: нужны только стандартные заголовки C/Linux. Ожидается: ${esc(p.expected)}. Для гистограммы заранее создай входной файл; команды есть в «Как готовиться».</p>
    <h3>Объяснение для защиты</h3><ol class="explain-list">${p.explain.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><h3>Что может спросить преподаватель</h3>${p.questions.map((q,i)=>`<details class="qa"><summary>${esc(q)}</summary><p>${esc(p.answers[i])}</p></details>`).join('')}<h3 style="margin-top:25px">Закрой код и попробуй изменить</h3><ul class="explain-list">${p.variations.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></article></div>`;
}
function shuffle(a) { const b=[...a]; for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b; }
function makeTicket() {
  const cards=examCards();
  const blocks=shuffle([...new Set(cards.map(c=>c.block))]).slice(0,3);
  ticket={practice:shuffle(D.practice)[0],theory:blocks.map(b=>shuffle(cards.filter(c=>c.block===b))[0]),
    labs:[4,5,9,10,11].map(n=>shuffle(labCards(n).filter(c=>c.kind==='lab'))[0])};
}
function renderExam() {
  if(!ticket || ticket.theory.some(c=>!inPlan(c)))makeTicket();
  return heading('РЕПЕТИЦИЯ БЕЗ НЕЙРОСЕТИ','Сначала реши. Потом подглядывай.','Одна практика и три вопроса из разных блоков выбранного плана. Ещё по одному дополнительному вопросу к каждой несданной лабе — это тренировка, не прогноз настоящего билета.')+scopeNotice()+`
    <div class="actions" style="margin:0 0 25px"><button class="primary" id="new-ticket">Другой билет</button><button class="outline" id="print">Распечатать</button></div><div class="notice">Учебный режим: 45 минут на практику, затем 3–5 минут на каждый ответ. Это выбранный режим тренировки, реальное время экзамена неизвестно. Не засчитывай решение, если оно работает только с подсказкой.</div><section class="exam-task"><div class="question-meta">ВОПРОС 1 · ПРАКТИКА · ${esc(ticket.practice.source)}</div><h3>${esc(ticket.practice.task)}</h3><details><summary>Посмотреть схему после попытки</summary><p>${esc(ticket.practice.pattern)}</p><button class="secondary small" data-open-practice="${ticket.practice.id}">Разбор и код</button></details></section>${ticket.theory.map((c,i)=>`<section class="exam-task"><div class="question-meta">ВОПРОС ${i+2} · БЛОК ${c.block}</div><h3>${esc(c.question)}</h3><details><summary>Проверить ответ</summary><p>${esc(c.answer)}</p>${ratingButtons(c.id)}</details></section>`).join('')}<div class="section-heading"><h2>Дополнительно по несданным лабам</h2></div>${ticket.labs.map(cardHTML).join('')}`;
}
function renderGuide() {
  return heading('КАК ПОЛЬЗОВАТЬСЯ ПОДГОТОВКОЙ','Не заучивай то, что не можешь изменить.','Твой критерий: без копирования написать рабочую программу, поменять в ней небольшую часть и объяснить, почему она не зависает.')+`
    <div class="guide-grid"><section class="panel"><h2>Что обнаружено в билетах</h2><ol><li>Общая память + fork + waitpid.</li><li>Рабочий поток + mutex + condvar + файл.</li><li>Очередь сообщений + семафор.</li><li>Два UDP-клиента + поток сервера.</li><li>В PDF: mmap файла + N потоков + локальные счётчики.</li></ol><p>Общий каркас: <b>создать ресурсы → запустить участников → вычислить локально → передать/опубликовать → дождаться → вывести → освободить</b>.</p><p>Это наблюдение по пяти примерам, не гарантия всех возможных задач. В третьем фото вопрос 4 скрыт, не восстановлен.</p></section>
    <section class="panel"><h2>Три разных вида ожидания</h2><ul><li><b>Нужен итог завершённой работы:</b> waitpid для процесса, pthread_join для потока.</li><li><b>Нужно дождаться условия в общей памяти потоков:</b> mutex + флаг + cond_wait в while.</li><li><b>Нужно разрешить действие/считать события:</b> sem_wait / sem_post.</li></ul><p>Не заменяй синхронизацию на sleep. Не добавляй mutex без причины: сначала скажи, кто пишет, кто читает и могут ли они делать это одновременно.</p></section>
    <section class="panel"><h2>Понимать код, а не зубрить</h2><p>В «С нуля, по шагам» начни с жёлтого блока «Твоя задача»: данные → требуемый результат → место для решения. Скажи план своими словами, ответь на вопрос на понимание, затем разбери непонятные строки.</p><p>В примере наведи на строку, выбери её стрелками или нажми на телефоне: появятся объяснения синтаксиса и функций с конкретными аргументами. В редакторе поставь курсор на строку и нажми «Объяснить строку курсора». Это справочник, не автоматическое доказательство корректности.</p><p>После своей попытки открой «Лаборатория понимания»: предскажи результат изменения, проверь «Опытом без оценки». Опыт не сравнивается с исходным ответом и не засчитывает шаг. На телефоне доступны объяснения; для запуска по-прежнему нужен локальный сервер на компьютере.</p></section>
    <section class="panel"><h2>Linux и VS Code: запуск C</h2><p>По фотографиям у вас <b>Visual Studio Code</b>, а не полная Visual Studio. Редактор не компилирует C сам: команды выполняет терминал Linux.</p><ol><li>Открой папку os-exam в VS Code.</li><li>Открой «Терминал → Новый терминал» (обычно Ctrl+&#96;).</li><li>Перейди в папку выбранной задачи: например practice/condition.</li><li>Собери main.c командой gcc.</li><li>Запусти ./main. После изменения кода собери заново.</li></ol><pre class="command">cd practice/condition
gcc main.c -o main -pthread -lrt
./main
cat report.txt</pre><p>Исходник называется main.c, скомпилированная программа — main. -o задаёт её имя, -pthread включает поддержку потоков, -lrt нужно для совместимости POSIX mq со старыми Linux. ./ указывает на программу в текущей папке. Каждая задача — один самостоятельный main.c.</p><p>Если gcc отсутствует, для Ubuntu/Debian на своей машине:</p><pre class="command">sudo apt update
sudo apt install build-essential</pre><p>На экзамене установка может быть запрещена; проверь окружение заранее. man 2 mmap — документация системного вызова, man 3 pthread_cond_wait — библиотечной функции.</p></section>
    <section class="panel"><h2>Минимальный словарь C</h2><ul><li><code>&amp;x</code> — адрес переменной; <code>int *p</code> — указатель; <code>*p</code> — значение по адресу.</li><li><code>p-&gt;sum</code> — поле структуры через указатель; <code>x.sum</code> — поле самой структуры.</li><li><code>sizeof *p</code> — размер объекта, на который указывает p.</li><li><code>void *worker(void *arg)</code> — требуемая сигнатура функции потока.</li><li><code>return NULL</code> завершает worker; <code>return 0</code> из main означает успех.</li><li><code>static</code>/глобальные переменные изначально нулевые. Локальные обычные переменные — не обязательно.</li><li><code>perror</code> выводит причину ошибки системного вызова; <code>strerror(error)</code> — текст по коду ошибки pthread. Проверки написаны обычными <code>if</code>.</li></ul><p>Не передавай потокам адрес одного счётчика цикла: значение меняется до чтения. Храни отдельные аргументы до join.</p></section>
    <section class="panel"><h2>Проверка гистограммы</h2><p>Из корня os-exam перейди в practice/histogram. Создай небольшой файл с известными частотами:</p><pre class="command">cd practice/histogram
python3 -c "open('input.bin','wb').write(bytes([0,255,255,65,65,65]))"
gcc main.c -o main -pthread -lrt
./main input.bin 1
./main input.bin 2
./main input.bin 4
./main input.bin 8</pre><p>Ожидается total=6, 41 → 3, FF → 2, 00 → 1. Каждый запуск сверяет все 256 значений с последовательным эталоном.</p><p>Для замеров маленький файл не подходит: накладные расходы доминируют. Создай больший:</p><pre class="command">python3 -c "open('big.bin','wb').write(bytes(range(256))*262144)"</pre><p>Это 64 МиБ. Повтори каждый N несколько раз, отдельно учитывай прогрев page cache и используй одинаковые флаги компиляции. Числа времени нужно измерить, а не угадывать.</p></section>
    <section class="panel"><h2>Сначала учить, потом проверять</h2><p>В «Учить вопросы»: читаешь ответ столько, сколько нужно → скрываешь → рассказываешь своими словами → сверяешься. Только после этого сам отмечаешь «выучено». Новые идут по порядку с блока 0; приоритет лабораторных можно выбрать в настройках.</p><p>В «Проверка знаний» попадают только уже изученные вопросы. Ответ сначала скрыт. Первая проверка по расписанию — завтра после отметки «выучено». «С трудом» вернёт вопрос завтра, «Не вспомнил» оставит к повторению сегодня; сам факт изучения не стирается.</p><p>Подчёркнутые термины объясняются простыми словами при наведении, фокусе с клавиатуры или нажатии. Это справка, не автоматическая оценка твоего пересказа.</p><p>Для C начни с «С нуля, по шагам»: один маленький блок → объяснение → скрыть пример → написать в подготовленный main.c → собрать и запустить. Только потом переходи к целому шаблону и памяти. Изменённое условие — последний этап, не первый.</p><p>За последние три дня — пробные билеты и слабые места. Не скрывай пробелы отметкой «выучено» после простого чтения.</p></section>
    <section class="panel"><h2>План на тройку: что учим</h2><p>Основное время — практика: 60–90 минут ежедневно, написание с нуля, небольшая модификация и объяснение. В теории — уверенные ответы уровней 1–2; уровень 3 по умолчанию исключён из всех тренировок.</p><p>Остались 118 вопросов PDF: 106 уровней 1–2 и 12 без уровня (блок 0 и FUSE), плюс 29 коротких карточек к лабам. Все 190 исходных вопросов сохранены, но скрытые 72 не увеличивают дневную нагрузку. Полный режим можно вернуть в настройках без потери прогресса.</p><p>Это стратегия распределения ограниченного времени, не обещание оценки: реальные билеты могут включать уровень 3. Но сейчас задача — лучше освоить выбранный объём, а не распыляться.</p><p>Карточки к лабам добавлены по названиям тем; для точной защиты нужны методички. Исходные тексты — в sources/, сокращённый конспект — THEORY_BASIC.md, полный архив — THEORY.md.</p></section>
    <section class="panel"><h2>Сохранность прогресса</h2><p>Сайт не отправляет данные и не требует аккаунта. Прогресс хранится в localStorage конкретного браузера и адреса сайта. Другой браузер, приватное окно, очистка данных или перенос папки могут дать пустой прогресс.</p><p>Регулярно нажимай «Сохранить прогресс». Чтобы перенести его, открой сайт на другом устройстве и загрузи JSON-копию. В мобильной версии кнопки ниже.</p><div class="actions"><button class="secondary small" data-export>Экспорт прогресса</button><button class="outline small" data-import>Импорт прогресса</button></div><p style="margin-top:15px">Дата экзамена и начало меняются в настройках. План пересчитывает новые карточки по остатку; просроченные повторения не списываются автоматически.</p></section></div><details class="qa" style="margin-top:25px"><summary>Справочник API из PDF (извлечённый текст)</summary><pre class="command">${esc(D.api.replace(/--- PAGE \d+ ---/g,''))}</pre></details>`;
}
function render() {
  clearInterval(trainerClock);
  hideTermTooltip();
  const views={today:renderToday,theory:renderTheory,knowledge:renderKnowledge,practice:renderPractice,trainer:renderTrainer,labs:renderLabs,exam:renderExam,guide:renderGuide};
  const names={today:'Твой учебный план',theory:'Обучение / учить вопросы',knowledge:'Проверка знаний / только изученное',practice:'Практика / Linux + C',trainer:'Тренажёр / твой main.c + терминал',labs:'Дополнительные вопросы / лабораторные',exam:'Проверка / пробный билет',guide:'Инструкция / как готовиться'};
  $('#app').innerHTML=views[currentView]();
  $('#breadcrumb').textContent=names[currentView];
  $('#theory-count').textContent=examCards().length;
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.dataset.view===currentView));
  if(currentView==='theory') fillTheory();
  if(currentView==='trainer') setupTrainer();
  decorateTerms($('#app'));
}
function navigate(view) { if(!['today','theory','knowledge','practice','trainer','labs','exam','guide'].includes(view))view='today';currentView=view;render();window.scrollTo(0,0); }
window.addEventListener('hashchange',()=>navigate(location.hash.slice(1)));
function goto(view) { if(location.hash===`#${view}`)navigate(view);else location.hash=view; }
function download(name,text,type='text/plain') {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function exportProgress() { download(`os-progress-${TODAY}.json`,JSON.stringify(state,null,2),'application/json'); }
$('#export').addEventListener('click',exportProgress);
$('#import').addEventListener('change',async(e)=>{
  const file=e.target.files[0]; if(!file)return;
  try {
    if(file.size>8e6)throw new Error('Файл слишком большой');
    const imported=cleanState(JSON.parse(await file.text()));
    if(!confirm('Заменить текущий прогресс данными из файла? Если нужно, сначала сделай экспорт.'))return;
    state=imported;save();render();toast('Прогресс восстановлен');
  } catch(error) { toast(`Не удалось загрузить: ${error.message}`); }
  finally { e.target.value=''; }
});
$('#settings-button').addEventListener('click',()=>{
  for(const [k,v] of Object.entries(state.settings))$('#settings-form').elements[k].value=v;
  $('#settings').showModal();
});
$('#settings-form').addEventListener('submit',e=>{
  e.preventDefault();const f=e.target;
  const next={start:f.elements.start.value,exam:f.elements.exam.value,minutes:Number(f.elements.minutes.value),scope:f.elements.scope.value==='all'?'all':'basic',order:f.elements.order.value==='labs'?'labs':'blocks'};
  if(!validDate(next.start)||!validDate(next.exam)||daysBetween(next.start,next.exam)<1||daysBetween(next.start,next.exam)>366){toast('Выбери период от 1 до 366 дней');return;}
  state.settings=next;ticket=null;save();$('#settings').close();render();toast('План пересчитан');
});
let sessionQueue=[], sessionIndex=0, sessionRevealed=false;
function startSession(kind) {
  sessionQueue=knowledgePool(kind);
  if(!sessionQueue.length){toast('Сначала изучи вопросы и отметь их как выученные');return;}
  sessionIndex=0;sessionRevealed=false;renderSession();$('#session').showModal();
}
function renderSession() {
  if(sessionIndex>=sessionQueue.length){
    $('#session-content').innerHTML=`<div class="eyebrow">ПОДХОД ЗАВЕРШЁН</div><h2>Готово: ${sessionQueue.length} карточек</h2><p class="muted">Отметки сохранены. «Не вспомнил» остаётся к повторению сегодня. Теперь закрепи понимание практикой.</p><button class="primary" data-close="session">Продолжить</button>`;return;
  }
  const c=sessionQueue[sessionIndex];
  $('#session-content').innerHTML=`<div class="section-heading"><span class="session-progress">${sessionIndex+1} / ${sessionQueue.length} · ${c.kind==='lab'?'Дополнение к лабе':`Блок ${c.block}`}</span><button class="quiet" data-close="session" aria-label="Закрыть">✕</button></div><div class="progress"><i style="width:${100*sessionIndex/sessionQueue.length}%"></i></div><div class="session-question">${esc(c.question)}</div>${sessionRevealed?`<div class="session-answer">${esc(c.answer)}</div>${ratingButtons(c.id)}`:'<p class="muted">Сначала ответь своими словами вслух. Даже если не уверен.</p><button class="primary" id="reveal">Проверить ответ</button>'}`;
  $('#session').scrollTop=0;
  decorateTerms($('#session-content'));
}
$('#session').addEventListener('close',()=>render());
document.addEventListener('input',e=>{if(e.target.id==='search'){filters.search=e.target.value;fillTheory();}});
document.addEventListener('change',e=>{
  if(e.target.id==='block-filter'){filters.block=e.target.value;fillTheory();}
  if(e.target.id==='status-filter'){filters.status=e.target.value;fillTheory();}
  if(e.target.dataset.check){
    const {pid,check}=e.target.dataset;
    const flags=state.practice[pid] ||= {read:false,write:false,explain:false};
    flags[check]=e.target.checked;
    if(check!=='read')flags[check+'Date']=e.target.checked?TODAY:'';
    const log=dayLog();
    const finished=flags.write&&flags.explain&&flags.writeDate===TODAY&&flags.explainDate===TODAY;
    if(finished&&!log.code.includes(pid)){log.code.push(pid);toast('Практика на сегодня отмечена. Убедись, что писал без образца.');}
    if(!finished)log.code=log.code.filter(x=>x!==pid);
    save();
  }
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  const ds=b.dataset;
  if(ds.close){$(`#${ds.close}`).close();return;}
  if(ds.nav){goto(ds.nav);return;}
  if(ds.openPractice){selectedPractice=ds.openPractice;goto('practice');return;}
  if(ds.openTrainer){if(trainerBusy){toast('Дождись завершения текущего запуска');return;}selectedTraining=ds.openTrainer;trainingMode='steps';trainingHint=0;trainerStart=Date.now();goto('trainer');return;}
  if(ds.practice){selectedPractice=ds.practice;render();return;}
  if(ds.lab){activeLab=Number(ds.lab);render();return;}
  if(ds.block){filters.block=ds.block;filters.search='';filters.status='all';goto('theory');return;}
  if(ds.learnBlock){
    startLearning('block',ds.learnBlock);return;
  }
  if(ds.session){startSession(ds.session);return;}
  if(ds.rate){
    rate(ds.id,ds.rate);
    if($('#session').open){sessionIndex++;sessionRevealed=false;renderSession();}
    else {
      const card=b.closest('[data-card]');
      if(card){const c=D.cards.find(x=>x.id===ds.id);card.outerHTML=cardHTML(c);}
      else toast('Ответ отмечен');
    }
    return;
  }
  if(b.id==='reveal'){sessionRevealed=true;renderSession();return;}
  if(ds.copy){
    try { await navigator.clipboard.writeText(D.practice.find(p=>p.id===ds.copy).code);toast('Код скопирован. Сохрани его в main.c.'); }
    catch(error){toast('Буфер обмена недоступен. Используй «Скачать .c» или выдели код.');}return;
  }
  if(ds.download){const p=D.practice.find(x=>x.id===ds.download);if(p)download(p.file,p.code);return;}
  if('export'in ds){exportProgress();return;}
  if('import'in ds){$('#import').click();return;}
  if(b.id==='new-ticket'){makeTicket();render();return;}
  if(b.id==='print'){window.print();return;}
});
navigate(location.hash.slice(1));
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden')save();
  if(document.visibilityState==='visible' && dateKey()!==TODAY)location.reload();
});
window.addEventListener('pagehide',save);
