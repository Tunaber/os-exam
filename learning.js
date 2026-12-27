'use strict';
let learningQueue=[],learningIndex=0,learningPhase='read',learningRetelling='',learningDone=0;

function markStudied(id) {
  const c=D.cards.find(c=>c.id===id);if(!c||!inPlan(c))return;
  const first=!hasStudied(c);
  state.cards[id]={status:2,studied:true,step:1,due:addDays(TODAY,1),seen:TODAY};
  if(first&&!dayLog().new.includes(id))dayLog().new.push(id);
  save();
}
function learningIntro() {
  const studying=planCards().filter(c=>state.cards[c.id]&&!hasStudied(c)).length;
  return `<section class="panel learning-intro"><div class="learning-steps"><span>1. Читаю и разбираюсь</span><span>2. Скрываю и пересказываю</span><span>3. Сверяюсь → выучено</span></div><p>Бери по 5 вопросов за подход. Не заучивай каждое слово: пойми, что это, как работает и в чём главное отличие. Подчёркнутые термины можно навести или нажать — появится простое объяснение.</p><p class="study-order"><b>Порядок:</b> ${state.settings.order==='labs'?'сначала темы несданных лабораторных.':'сначала вопросы PDF по блокам 0 → 1 → 2 → …, затем дополнения к лабораторным.'} Уже выученные пропускаются. Порядок можно изменить в «Даты и нагрузка».</p><div class="actions"><button class="primary" data-learn="new" ${stats().fresh.length?'':'disabled'}>Учить 5 новых</button><button class="outline" data-learn="continue" ${studying?'':'disabled'}>Продолжить начатые · ${studying}</button><button class="quiet" data-nav="knowledge">Проверка — отдельно →</button></div></section>`;
}
function startLearning(kind,id) {
  let pool=kind==='card'?D.cards.filter(c=>c.id===id&&inPlan(c)):
    kind==='block'?examCards().filter(c=>c.block===Number(id)):
    kind==='lab'?ordered(labCards(activeLab)):
    kind==='continue'?studyOrdered(planCards().filter(c=>state.cards[c.id]&&!hasStudied(c))):
    kind==='filtered'?filterCards():stats().fresh;
  if(kind!=='card') {
    const fresh=pool.filter(c=>!hasStudied(c));
    if(fresh.length)pool=fresh;
  }
  learningQueue=pool.slice(0,5);
  if(!learningQueue.length){toast('Для этого подхода вопросов нет. Выбери другой блок.');return;}
  if($('#session').open)$('#session').close();
  learningIndex=0;learningDone=0;learningPhase='read';learningRetelling='';
  renderLearning();$('#learning').showModal();
}
function renderLearning() {
  hideTermTooltip();
  const root=$('#learning-content');
  if(learningIndex>=learningQueue.length) {
    root.innerHTML=`<div class="eyebrow">ПОДХОД ЗАКОНЧЕН</div><h2>Отмечено как выученное: ${learningDone} из ${learningQueue.length}</h2><p>Пропущенные вопросы остались для изучения — они не попали в проверку. Для новых выученных вопросов первая проверка назначена на завтра; при желании проверить себя можно уже сейчас.</p><div class="actions"><button class="primary" data-close="learning">Вернуться к вопросам</button><button class="outline" data-learning-action="knowledge">Открыть проверку знаний →</button></div>`;
    decorateTerms(root);return;
  }
  const c=learningQueue[learningIndex];
  if(!state.cards[c.id]) {
    state.cards[c.id]={status:0,studied:false,step:0,due:TODAY,seen:TODAY};save();
  }
  const phase={read:1,recall:2,compare:3}[learningPhase];
  root.innerHTML=`<div class="section-heading"><span class="session-progress">ОБУЧЕНИЕ · ${learningIndex+1} / ${learningQueue.length}</span><button class="quiet" data-close="learning" aria-label="Закрыть изучение">✕</button></div><div class="learning-steps compact">${['Читаю','Пересказываю','Сверяюсь'].map((label,i)=>`<span class="${phase===i+1?'current':''}">${i+1}. ${label}</span>`).join('')}</div><p class="learning-location">${c.kind==='lab'?`ДОПОЛНЕНИЕ К ЛАБЕ ${c.labs.join(', ')}`:`БЛОК ${c.block} · ${esc(D.blocks[c.block])} · ВОПРОС ${c.number}`}</p><h2 class="session-question">${esc(c.question)}</h2>${learningPhase==='read'?`
      <div class="answer-label">СПОКОЙНО ПРОЧИТАЙ И РАЗБЕРИСЬ</div><div class="session-answer">${esc(c.answer)}</div><p class="muted">Перечитай столько раз, сколько нужно. Мысленно выдели 2–3 главные мысли. Непонятное слово — наведи на него или нажми.</p><button class="primary" data-learning-action="recall">Скрыть ответ и рассказать своими словами →</button>`:
    learningPhase==='recall'?`
      <div class="recall-prompt"><h3>Теперь без подсказки</h3><p>Расскажи вслух: что это, как работает и что важно запомнить. Не обязательно повторять текст дословно.</p></div><label class="retelling-label">Можно записать пересказ (необязательно)<textarea id="learning-retelling" rows="4" maxlength="6000" placeholder="Объясняю своими словами…">${esc(learningRetelling)}</textarea></label><div class="actions"><button class="primary" data-learning-action="compare">Рассказал — показать ответ и свериться</button><button class="outline" data-learning-action="read">Ещё раз прочитать</button></div>`:`
      <div class="answer-label">СРАВНИ СВОЙ ПЕРЕСКАЗ С ГЛАВНЫМИ МЫСЛЯМИ</div><div class="session-answer">${esc(c.answer)}</div>${learningRetelling?`<div class="retelling-copy"><small>ТВОЙ ПЕРЕСКАЗ</small><p>${esc(learningRetelling)}</p></div>`:''}<p class="muted">Смысл совпал? Можешь объяснить без текста? Оценка твоя: сайт не проверяет смысл пересказа автоматически.</p><div class="actions"><button class="primary" data-learning-action="learned">✓ Могу объяснить — отметить «выучено»</button><button class="outline" data-learning-action="read">Нужно ещё поучить</button></div>`}
    <div class="learning-bottom"><small>${esc(c.source)}</small><button class="quiet" data-learning-action="skip">Этот вопрос позже →</button></div>`;
  $('#learning').scrollTop=0;decorateTerms(root);
}
function knowledgePool(kind) {
  const pool=planCards().filter(hasStudied);
  if(kind==='due')return ordered(pool.filter(due));
  if(kind==='random')return shuffle(pool).slice(0,10);
  if(kind?.startsWith('card:'))return pool.filter(c=>c.id===kind.slice(5));
  return shuffle(pool);
}
function renderKnowledge() {
  const pool=planCards().filter(hasStudied),reviews=pool.filter(due),weak=pool.filter(c=>!learned(c));
  return heading('ПРОВЕРКА · ТОЛЬКО ПОСЛЕ ИЗУЧЕНИЯ','Что осталось в памяти?','Здесь ответ сначала скрыт. Отвечаешь без подсказки, затем сравниваешь и оцениваешь себя. Вопрос, который ты ещё не отметил как выученный, сюда не попадёт.')+scopeNotice()+`
    <div class="stats"><div class="stat"><span>УЖЕ ИЗУЧЕНО</span><strong>${pool.length}</strong><small>доступны для проверки</small></div><div class="stat"><span>ПОРА ПОВТОРИТЬ</span><strong>${reviews.length}</strong><small>по расписанию</small></div><div class="stat"><span>НУЖНО ЗАКРЕПИТЬ</span><strong>${weak.length}</strong><small>из уже изученных</small></div><div class="stat"><span>ЕЩЁ НЕ ИЗУЧЕНО</span><strong>${stats().fresh.length}</strong><small>сначала раздел обучения</small></div></div>
    ${pool.length?`<section class="panel"><h2>Выбери проверку</h2><div class="actions"><button class="primary" data-session="due" ${reviews.length?'':'disabled'}>Пора повторить · ${reviews.length}</button><button class="secondary" data-session="random">До 10 случайных изученных</button><button class="outline" data-session="all">Все изученные · ${pool.length}</button></div><p class="muted" style="margin:16px 0 0">Наведение на термин даёт только его значение, а не полный ответ. Если нужна строгая проверка — не открывай подсказки. Не вспомнил — вопрос остаётся изученным, но получает отметку «нужно закрепить» и возвращается в повторение.</p></section>`:`<section class="panel empty"><h2>Сначала нужно что-нибудь выучить</h2><p>Пока нет вопросов для проверки — это нормально. В обучении прочитай ответ, перескажи его и отметь «выучено».</p><button class="primary" data-nav="theory">Перейти к изучению вопросов →</button></section>`}
    <section class="panel tint"><h3>Обучение не смешивается с проверкой</h3><p>Новые вопросы спокойно разбираешь в «Учить вопросы». Проверка закрепляет уже изученное. «Пробный билет» — отдельная репетиция экзамена, там могут встретиться ещё не изученные темы.</p><button class="outline small" data-nav="theory">Вернуться к обучению</button></section>`;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const ds=b.dataset;
  if(ds.learn){startLearning(ds.learn);return;}
  if(ds.learnCard){startLearning('card',ds.learnCard);return;}
  if(ds.testCard){startSession('card:'+ds.testCard);return;}
  const action=ds.learningAction;if(!action)return;
  if(action==='knowledge'){$('#learning').close();goto('knowledge');return;}
  if(action==='read'||action==='recall'||action==='compare') {
    if(action==='compare'&&learningPhase!=='recall')return;
    if($('#learning-retelling'))learningRetelling=$('#learning-retelling').value;
    learningPhase=action;renderLearning();return;
  }
  if(action==='learned'&&learningPhase!=='compare')return;
  if(action==='learned'){markStudied(learningQueue[learningIndex].id);learningDone++;}
  if(action==='learned'||action==='skip'){learningIndex++;learningPhase='read';learningRetelling='';renderLearning();}
});
document.addEventListener('DOMContentLoaded',()=>{
  $('#learning').addEventListener('close',()=>{hideTermTooltip();render();});
});
