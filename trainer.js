'use strict';
let selectedTraining='shared', trainingMode='steps', trainingHint=0;
let trainerOutput='', trainerBusy=false, trainerClock=null, trainerStart=Date.now();
let trainerReport='', draftTimer=null;
const TRAINING_MODES={steps:'1. С нуля, по шагам',guided:'2. Дописать шаблон',memory:'3. По памяти',variant:'4. Другое условие'};
const TRAINING_TASKS={
  shared:{focus:'Вычисление в ребёнке, общая память и ожидание родителя.',
    variant:'Массив теперь содержит числа от -10 до -1. Найди сумму и максимум; начальный максимум не должен быть нулём.',
    expected:'sum=55 max=10',variantExpected:'sum=-55 max=-1',
    hints:['Сумму начни с 0, максимум — с первого элемента массива. Для каждого элемента обнови оба результата.',
      'В ребёнке: p->sum = 0; p->max = p->a[0]; затем цикл по 10 элементам. Пиши в p, а не в отдельную обычную структуру.']},
  condition:{focus:'Локальный подсчёт → публикация под mutex → флаг ready → ожидание в while.',
    variant:'Массив теперь {-8, 3, 0, 5}. Вычисли min/max/sum и запиши результат в report.txt после уведомления.',
    expected:'report.txt: min=2 max=9 sum=22',variantExpected:'report.txt: min=-8 max=5 sum=0',
    hints:['min и max начни с a[0], sum — с 0. Сначала считай в локальных переменных, потом публикуй готовый результат.',
      'Главный держит mutex и делает while (!result.ready) pthread_cond_wait(...). Worker под тем же mutex записывает результат, ready=1 и сигналит cond.']},
  queue:{focus:'Родитель отправляет три сообщения, затем sem_post разрешает ребёнку читать.',
    variant:'Отправь сообщения A, B, C с приоритетами 2, 2, 5. Получить нужно C, A, B: при равном приоритете сохраняется порядок отправки.',
    expected:'priority=3, затем priority=2, затем priority=1',variantExpected:'C priority=5 → A priority=2 → B priority=2',
    hints:['Уже есть очередь и общий sem. Сначала положи все три сообщения через mq_send, и только после этого вызови sem_post.',
      'mq_send(q, текст, длина, priorities[i]); длина не включает обязательный ноль — передаём байты. Ребёнок получает сообщение с самым большим уже ожидающим приоритетом.']},
  udp:{focus:'Два sender отправляют строки; только receiver складывает числа, main ждёт join.',
    variant:'Клиенты отправляют -5 и 12. Сервер должен получить 7 независимо от порядка датаграмм.',
    expected:'sum=30',variantExpected:'sum=7',
    hints:['recvfrom возвращает длину, а не само число. После text[n] = 0 преобразуй текст в int и добавь к локальной сумме.',
      'В учебном условии корректные целые строки: sum += atoi(text). После двух приёмов сохрани сумму в result.sum; main читает её после join(receiver).']},
  histogram:{focus:'Своя local[256] у каждого потока, затем общее слияние под mutex.',
    variant:'В input.bin всего 6 байтов, а потоков 8. Не должно быть пропусков, дублей или ошибки на пустом участке.',
    expected:'total=6; byte=41 count=3; byte=FF count=2; byte=00 count=1',
    variantExpected:'При N=8: total=6; частоты 41→3, FF→2, 00→1',args:'input.bin 4',variantArgs:'input.bin 8',
    hints:['Для i от part->begin до part->end увеличивай local[data[i]]. data — unsigned char, индекс 0..255.',
      'После локального подсчёта захвати mutex, прибавь все 256 local[b] к histogram[b] и отпусти mutex. Не блокируйся на каждом байте.']}
};

function trainingKey() { return `${selectedTraining}:${trainingMode}`; }
function trainingSource(p) {
  if(trainingMode==='memory') {
    const includes=p.code.split('\n').filter(line=>line.startsWith('#')).join('\n');
    return `${includes}\n\n/* Напиши решение самостоятельно. Сначала опиши порядок действий. */\n\nint main(${p.id==='histogram'?'int argc, char **argv':'void'}) {\n    \n    return 0;\n}\n`;
  }
  let code=p.code;
  const variant=trainingMode==='variant';
  if(variant) {
    if(p.id==='shared')code=code.replace('p->a[i] = i + 1','p->a[i] = i - 10');
    if(p.id==='condition')code=code.replace('{7, 2, 9, 4}','{-8, 3, 0, 5}');
    if(p.id==='queue')code=code.replace('unsigned priorities[] = {1, 3, 2};','unsigned priorities[] = {2, 2, 5};\n    const char *messages[] = {"A", "B", "C"};');
    if(p.id==='udp')code=code.replace('send_number, "10"','send_number, "-5"').replace('send_number, "20"','send_number, "12"').replace('result.sum != 30','result.sum != 7');
  }
  if(p.id==='shared') {
    const begin=code.indexOf('        p->sum = 0;'),end=code.indexOf('        _exit(0);',begin);
    code=code.slice(0,begin)+'        /* TODO: сумма и максимум массива p->a[0..9].\n           Результат запиши в p->sum и p->max. */\n'+code.slice(end);
  }
  if(p.id==='condition') {
    const begin=code.indexOf('    int min = a[0]'),end=code.indexOf('    int error = pthread_mutex_lock',begin);
    code=code.slice(0,begin)+'    int min = 0, max = 0, sum = 0;\n    /* TODO: правильно инициализируй min/max и посчитай всё циклом. */\n'+code.slice(end);
  }
  if(p.id==='queue') {
    const begin=code.indexOf('    for (int i = 0; i < 3; i++) {',code.indexOf('unsigned priorities[]'));
    const end=code.indexOf('    int status;',begin);
    code=code.slice(0,begin)+`    /* TODO: отправь три сообщения с priorities[i].\n       ${variant?'Текст бери из messages[i], длина каждого сообщения — 1.':'Текст "message", длина — 7.'}\n       После ВСЕХ отправок разреши ребёнку чтение. */\n`+code.slice(end);
  }
  if(p.id==='udp')code=code.replace('        sum += atoi(text); /* По условию приходят корректные целые числа. */','        /* TODO: преобразуй text в целое число и добавь к sum. */');
  if(p.id==='histogram') {
    const begin=code.indexOf('    size_t local[256]'),end=code.indexOf('    return NULL;',begin);
    code=code.slice(0,begin)+'    size_t local[256] = {0};\n    /* TODO: посчитай байты своего участка в local.\n       Затем под mutex прибавь все 256 значений к histogram. */\n'+code.slice(end);
  }
  return code;
}
function currentTrainingCode() {
  if(trainingMode==='steps')return lessonSource();
  const p=D.practice.find(p=>p.id===selectedTraining);
  return state.drafts?.[trainingKey()] ?? trainingSource(p);
}
function trainingArguments() {
  if(trainingMode==='steps')return currentLesson().step.args;
  const task=TRAINING_TASKS[selectedTraining];
  return (trainingMode==='variant'?task.variantArgs:task.args)||'';
}
function renderTrainer() {
  const p=D.practice.find(p=>p.id===selectedTraining),task=TRAINING_TASKS[p.id];
  const expected=trainingMode==='steps'?(currentLesson().step.report?'report.txt: '+currentLesson().step.report:currentLesson().step.expected):trainingMode==='variant'?task.variantExpected:task.expected;
  return heading('ПОНЯТЬ → ПРЕДСКАЗАТЬ → НАПИСАТЬ → ПРОВЕРИТЬ','Учимся придумывать код.','Сначала прочитай выделенное условие и составь план. Разбери непонятные строки и функции, напиши свой вариант и проверь его. Восстанавливать точный текст образца не требуется.')+`
    <div class="trainer-intro panel"><div><span class="badge">ПРАКТИКА — ГЛАВНЫЙ ПРИОРИТЕТ</span><p style="margin:9px 0 0">Не зубри все строки сразу. Запомни порядок: <b>ресурсы → участники → вычисление → синхронизация → ожидание → вывод</b>. Проверки ошибок — обвязка, основную схему тренируем отдельно.</p></div><div class="trainer-time"><span id="trainer-clock">00:00</span><small>время подхода</small></div></div>
    <div class="tabs-row" style="margin-top:20px">${D.practice.map((x,i)=>`<button class="outline ${x.id===p.id?'active':''}" data-training-task="${x.id}">${i+1}. ${esc(x.title)}</button>`).join('')}</div>
    <section class="panel"><div class="section-heading" style="margin-top:0"><h2>${esc(p.title)}</h2><button class="quiet" data-open-practice="${p.id}">Обычный разбор →</button></div><div class="tabs-row">${Object.entries(TRAINING_MODES).map(([v,t])=>`<button class="outline ${v===trainingMode?'active':''}" data-training-mode="${v}">${t}</button>`).join('')}</div><p>${esc(trainingMode==='steps'?'Начни с первого маленького шага ниже. Полное экзаменационное условие будем собирать постепенно.':trainingMode==='variant'?task.variant:p.task)}</p><p class="muted" style="font-size:12px">${trainingMode==='steps'?'Если пока путаешься в C, начни с первой задачи: там разбираются main, переменные, массив, цикл и указатель.':esc(task.focus)+' '+(trainingMode==='memory'?'Библиотеки оставлены, остальное напиши сам.':'Обвязка уже дана, ищи TODO: допиши алгоритм и запускай.')}</p><div class="pattern">${trainingMode==='steps'?'Результат текущего маленького шага':'Ожидается'}: ${esc(expected)}</div></section>
    ${trainingMode==='steps'?renderLessonPanel():''}
    ${trainingMode!=='steps'?`<section class="coding-assignment"><div class="coach-label">✎ ТВОЯ ЗАДАЧА</div><h3>${esc(trainingMode==='variant'?task.variant:p.task)}</h3><p><b>Где писать:</b> ${trainingMode==='memory'?'собери решение в main.c, начиная с плана действий.':'дополни TODO в main.c; остальная обвязка уже дана.'}</p><p><b>Что получить:</b> <code>${esc(expected)}</code></p><button class="secondary small" data-coach-editor>↓ Перейти к решению</button></section>`:''}
    <p class="muted" style="font-size:12px">Засчитываем правильные значения, а не точное оформление вывода. Пробелы, переносы строк, знаки <code>=</code> или <code>:</code> и порядок именованных результатов могут отличаться. Без подписей выводи числа в порядке примера. Для очереди сообщений порядок по-прежнему важен.</p>
    <div id="runner-status" class="runner-status" role="status">Проверяю локальный компилятор…</div>
    <div class="trainer-workspace"><section class="editor-panel"><div class="code-toolbar"><span>main.c <span class="editor-saved">· черновик сохраняется</span></span><div><button data-training-action="reset">Начать заново</button> <button data-training-action="download">Скачать main.c</button></div></div><div class="editor-body"><pre id="code-lines" aria-hidden="true"></pre><textarea id="code-editor" aria-label="Редактор кода main.c" maxlength="65536" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off">${esc(currentTrainingCode())}</textarea></div><div class="editor-footer"><button class="small" data-code-explain>Объяснить строку курсора ↓</button><br>Tab — 4 пробела · Ctrl+Enter — собрать и запустить · Esc, затем Tab — выйти из редактора</div></section>
    <section class="terminal-panel"><div class="terminal-heading"><span>Терминал · Linux / gcc</span><button class="quiet" data-training-action="clear">Очистить</button></div><pre id="trainer-terminal" role="log" aria-label="Вывод компилятора и программы">${esc(trainerOutput||'Здесь появятся реальные ошибки gcc и вывод программы.\nНапиши код, затем нажми «Собрать и запустить».')}</pre><form id="terminal-form"><span aria-hidden="true">$</span><input id="terminal-command" aria-label="Команда учебного терминала" placeholder="gcc main.c -o main -pthread -lrt" autocomplete="off"><button type="submit" class="secondary small">↵</button></form><p class="terminal-note">Учебные команды: gcc main.c -o main -pthread -lrt, ./main, cat report.txt, clear, help. Это не полный bash.</p></section></div>
    <div class="panel runner-controls"><label>Аргументы после ./main<input id="program-args" value="${esc(trainingArguments())}" placeholder="Например: input.bin 4"></label><label>Ввод для программы (stdin)<textarea id="program-stdin" rows="2" placeholder="Если программа использует scanf / fgets"></textarea></label><div class="actions"><button class="primary" data-training-action="run" ${trainerBusy?'disabled':''}>▶ Собрать и запустить</button><button class="outline" data-training-action="compile" ${trainerBusy?'disabled':''}>Только собрать</button><span class="muted" style="font-size:11px">На запуск — до 5 секунд. Временная папка создаётся заново.</span></div><p class="muted" style="font-size:11px;margin:12px 0 0">В папке запуска уже есть input.bin: байты 0, 255, 255, 65, 65, 65; и input.txt со строкой Hello. Файл report.txt показывается после выполнения. Каждый запуск пересобирает текущий main.c.</p></div>
    ${editorCoachHTML()}
    <div class="trainer-help"><section class="panel"><h3>Застрял? Подсказка, а не готовый ответ</h3><button class="secondary small" data-training-action="hint">${trainingHint?'Следующая подсказка':'Открыть первую подсказку'}</button><div id="training-hints">${trainingHintsHTML(p,task)}</div></section><section class="panel"><h3>Как засчитать этот подход</h3>${trainingMode==='steps'?'<ol class="explain-list"><li>Понял условие и смог описать план словами.</li><li>Написал свой вариант, пользуясь справкой по функциям.</li><li>Предсказал результат и проверил запуском.</li><li>Объяснил, что изменится на других данных.</li></ol>':`<ol class="explain-list"><li>Результат совпал с маленьким тестом.</li><li>Можешь объяснить, кто читает и кто пишет данные.</li><li>Знаешь, почему программа не зависает и чем ждёт результат.</li><li>Когда уверенно дописываешь шаблон, попробуй режим «По памяти», затем другое условие.</li></ol>${codeWalkHTML(p.code,'Разобрать эталон исходного условия после своей попытки')}`}</section></div>
    <p class="muted" style="font-size:11px;margin-top:20px">Код выполняется локально с твоими правами в Linux/WSL, это не изолированная среда. Запускай только свой учебный код. Для компиляции нужен запущенный python server.py (Windows) или python3 server.py (Linux). Черновики входят в экспорт прогресса.</p>`;
}
function trainingHintsHTML(p,task) {
  const hints=trainingMode==='steps'?[currentLesson().step.why,...currentLesson().step.explain]:[`Порядок действий: ${p.pattern}`,...task.hints];
  return hints.slice(0,trainingHint).map((text,i)=>`<p class="training-hint"><b>${i+1}.</b> ${esc(text)}</p>`).join('');
}
function updateCodeLines() {
  const editor=$('#code-editor'),gutter=$('#code-lines');if(!editor)return;
  gutter.textContent=Array.from({length:editor.value.split('\n').length},(_,i)=>i+1).join('\n');
  gutter.scrollTop=editor.scrollTop;
}
function storeDraft() {
  const editor=$('#code-editor');if(!editor)return;
  if(trainingMode==='steps') {
    const progress=lessonProgress();
    if(progress.drafts[progress.step]!==editor.value){progress.passed=false;progress.finished=false;const next=$('[data-lesson-action="next"]');if(next)next.disabled=true;const label=$('#lesson-result');if(label)label.textContent='Код изменился — собери и проверь этот шаг ещё раз.';}
    progress.drafts[progress.step]=editor.value;
  } else (state.drafts ||= {})[trainingKey()]=editor.value;
  clearTimeout(draftTimer);draftTimer=setTimeout(save,300);updateCodeLines();updateEditorExplanation();
}
function terminalWrite(text) {
  trainerOutput=(trainerOutput+(trainerOutput?'\n':'')+text).slice(-100000);
  const terminal=$('#trainer-terminal');if(terminal){terminal.textContent=trainerOutput;terminal.scrollTop=terminal.scrollHeight;}
}
function runnerHostError() {
  if(location.hostname.endsWith('.github.io'))return 'На GitHub Pages нет компилятора C: здесь можно учиться и писать код, но нельзя собрать или запустить программу.';
  if(location.protocol==='file:')return 'Файл открыт напрямую. Для компиляции нужен локальный учебный сервер, а не просто index.html.';
  return '';
}
function runnerInstructionsText() {
  return 'Для запуска на компьютере открой терминал в папке os-exam и выполни python server.py (Windows) или python3 server.py (Linux). Оставь терминал открытым. Затем на этом же компьютере открой http://127.0.0.1:8074/#trainer. На телефоне этот адрес не ведёт на твой компьютер. Пока можно редактировать и сохранять код без запуска.';
}
function showRunnerUnavailable(reason) {
  const node=$('#runner-status');if(!node)return;
  node.className='runner-status unavailable';
  node.innerHTML=`<strong>${esc(reason)}</strong><p>Для запуска <b>на компьютере</b> открой терминал в папке <code>os-exam</code> и выполни <code>python server.py</code> (Windows) или <code>python3 server.py</code> (Linux). Оставь терминал открытым, затем <a href="http://127.0.0.1:8074/#trainer">открой локальный тренажёр на этом же компьютере</a>.</p><p>На телефоне адрес <code>127.0.0.1</code> не ведёт на твой компьютер. Здесь можно читать объяснения, редактировать и сохранять код без запуска. Для переноса черновиков между сайтом и локальной версией используй экспорт и импорт прогресса.</p>`;
}
async function requestRunner(action,payload) {
  const hostError=runnerHostError();if(hostError)throw Error(hostError);
  let response;
  try {
    response=await fetch('/api/'+action,{...(action==='health'?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),signal:AbortSignal.timeout(35000)});
  } catch(error) {
    if(error.name==='TimeoutError'||error.name==='AbortError')throw Error('Локальный сервер не ответил за 35 секунд. Проверь, что Linux/WSL запускается, и повтори попытку.');
    throw Error('Нет связи с локальным сервером компилятора. Возможно, терминал с python server.py закрыт.');
  }
  if(!/\bapplication\/json\b/i.test(response.headers.get('Content-Type')||''))throw Error('Этот сервер вернул веб-страницу вместо ответа компилятора. Нужен python server.py, а не статический сервер.');
  let result;
  try {result=await response.json();}
  catch {throw Error('Ответ сервера компилятора повреждён. Проверь локальный сервер и повтори попытку.');}
  if(!result||typeof result!=='object'||typeof result.ok!=='boolean')throw Error('Этот сервер не поддерживает учебный компилятор. Открой сайт через python server.py.');
  if(!response.ok||!result.ok)throw Error(result.error||`Сервер компилятора не выполнил запрос (HTTP ${response.status}).`);
  if(action==='health'?typeof result.compiler!=='string':!result.compilation||typeof result.compilation.exitCode!=='number')throw Error('Сервер вернул неполный ответ компилятора. Проверь, что запущен актуальный python server.py.');
  return result;
}
async function checkRunner() {
  const node=$('#runner-status');if(!node)return;
  try {
    const info=await requestRunner('health');
    if(!node.isConnected)return;
    node.className='runner-status ready';node.textContent=`● Подключён настоящий Linux · ${info.compiler}`;
  } catch(error) {
    if(!node.isConnected)return;
    showRunnerUnavailable(error.message);
  }
}
function setupTrainer() {
  updateCodeLines();updateEditorExplanation();checkRunner();
  const editor=$('#code-editor');
  let releaseTab=false;
  editor.addEventListener('input',storeDraft);
  for(const event of ['click','keyup','select'])editor.addEventListener(event,updateEditorExplanation);
  editor.addEventListener('scroll',()=>$('#code-lines').scrollTop=editor.scrollTop);
  editor.addEventListener('keydown',e=>{
    if(e.key==='Escape'){releaseTab=true;return;}
    if(e.key==='Tab'&&!e.shiftKey&&!releaseTab){e.preventDefault();editor.setRangeText('    ',editor.selectionStart,editor.selectionEnd,'end');storeDraft();}
    releaseTab=false;
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();runTraining('run');}
  });
  $('#terminal-form').addEventListener('submit',async e=>{
    e.preventDefault();const input=$('#terminal-command'),command=input.value.trim();input.value='';
    if(!command)return;
    if(command==='clear'){trainerOutput='';$('#trainer-terminal').textContent='';return;}
    if(command==='help'){terminalWrite('gcc main.c -o main -pthread -lrt — собрать\n./main [аргументы] — пересобрать текущий код и запустить\ncat report.txt — показать файл последнего запуска\nclear — очистить вывод. Другие команды выполняй в терминале Linux / VS Code.');return;}
    if(command==='cat report.txt'){terminalWrite('$ cat report.txt\n'+(trainerReport||'Файл не получен: сначала запусти программу, которая его создаёт.'));return;}
    if(/^gcc\s+main\.c\s+-o\s+main(?:\s+-(?:pthread|lrt|Wall|Wextra))*$/.test(command)){await runTraining('compile');return;}
    if(command==='./main'||command.startsWith('./main ')){$('#program-args').value=command.slice(6).trim();await runTraining('run');return;}
    terminalWrite('$ '+command+'\nНеизвестная учебная команда. Введи help.');
  });
  const tick=()=>{const el=$('#trainer-clock');if(!el)return;const seconds=Math.floor((Date.now()-trainerStart)/1000);el.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');};
  tick();trainerClock=setInterval(tick,1000);
}
function trainingResultFeedback(result) {
  if(trainingMode==='steps')return lessonResultFeedback(result);
  const error=trainingExecutionError(result);if(error)return {ok:false,message:error};
  const variant=trainingMode==='variant',text=result.run.stdout;
  if(selectedTraining==='shared')return compareTrainingOutput(text,variant?'sum=-55 max=-1':'sum=55 max=10');
  if(selectedTraining==='condition') {
    const feedback=compareTrainingOutput(result.report,variant?'min=-8 max=5 sum=0':'min=2 max=9 sum=22');
    return feedback.ok?feedback:{ok:false,message:'В report.txt: '+feedback.message};
  }
  if(selectedTraining==='udp')return compareTrainingOutput(text,variant?'sum=7':'sum=30');
  if(selectedTraining==='queue')return compareTrainingOutput(text,variant?'C priority=5 A priority=2 B priority=2':'priority=3 priority=2 priority=1');
  return compareTrainingOutput(text,'total=6; byte=41 count=3; byte=FF count=2; byte=00 count=1');
}
function checkTrainingResult(result) {return trainingResultFeedback(result).ok;}
async function runTraining(action) {
  if(trainerBusy){toast('Предыдущий запуск ещё выполняется');return;}
  storeDraft();save();
  const code=$('#code-editor').value,args=$('#program-args').value,stdin=$('#program-stdin').value;
  const taskAtStart=selectedTraining,modeAtStart=trainingMode;
  const experiment=action==='experiment';
  if(action==='run'||experiment)trainerReport='';
  trainerBusy=true;document.querySelectorAll('[data-training-action="run"],[data-training-action="compile"],[data-training-action="experiment"]').forEach(b=>b.disabled=true);
  terminalWrite('\n── '+D.practice.find(p=>p.id===taskAtStart).title+' · '+(experiment?'Опыт без оценки':action==='compile'?'Сборка':'Сборка и запуск')+' ──');
  try {
    const result=await requestRunner(experiment?'run':action,{code,args,stdin});
    if(taskAtStart===selectedTraining&&modeAtStart===trainingMode&&trainingMode==='steps'&&action==='run')recordLessonResult(result,code);
    const c=result.compilation;terminalWrite('$ '+result.command);
    if(c.stdout)terminalWrite(c.stdout.trimEnd());if(c.stderr)terminalWrite(c.stderr.trimEnd());
    if(c.timedOut){terminalWrite('Сборка превысила лимит 15 секунд.');return;}
    if(c.exitCode!==0){terminalWrite(`Сборка не прошла (код ${c.exitCode}). Исправь первую ошибку выше: номер после main.c указывает строку.`);return;}
    terminalWrite('Сборка успешна.');
    if(!result.run)return;
    const r=result.run;terminalWrite('$ ./main'+(args?' '+args:''));
    if(r.stdout)terminalWrite(r.stdout.trimEnd());if(r.stderr)terminalWrite(r.stderr.trimEnd());
    trainerReport=result.report||'';if(trainerReport)terminalWrite('── report.txt ──\n'+trainerReport.trimEnd());
    if(r.truncated)terminalWrite('Вывод сокращён до 64 КиБ на поток.');
    if(r.timedOut){terminalWrite('Остановлено после 5 секунд. Проверь: есть ли sem_post, сообщения в очереди, изменение ready и условие выхода из цикла?');return;}
    terminalWrite('Код завершения: '+r.exitCode);
    if(experiment){terminalWrite('Опыт завершён без оценки: с исходным ответом не сравниваем, шаг не засчитываем. Сравни вывод со своим предсказанием; для зачёта верни исходное условие и проверь обычным запуском.');return;}
    if(taskAtStart===selectedTraining&&modeAtStart===trainingMode) {
      const feedback=trainingResultFeedback(result);
      terminalWrite(code!==$('#code-editor')?.value?'Код изменился во время запуска — результат относится к прошлой версии. Запусти текущий код ещё раз.':feedback.ok?(trainingMode==='steps'?'✓ Ответ верный — шаг засчитан. Пробелы и переносы строк не влияют на оценку. Объясни этот кусок своими словами и переходи к следующему шагу.':'✓ Результат верный — маленький тест пройден. Оформление вывода может отличаться. Теперь объясни решение и попробуй другой пример; один тест не доказывает корректность на всех данных.'):'Пока не засчитано: '+feedback.message);
    }
  } catch(error) {showRunnerUnavailable(error.message);terminalWrite('Программа не запускалась: '+error.message+'\n'+runnerInstructionsText());}
  finally {trainerBusy=false;document.querySelectorAll('[data-training-action="run"],[data-training-action="compile"],[data-training-action="experiment"]').forEach(b=>b.disabled=false);}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.trainingTask||b.dataset.trainingMode){
    if(trainerBusy){toast('Дождись завершения текущего запуска');return;}
    storeDraft();save();
    if(b.dataset.trainingTask)selectedTraining=b.dataset.trainingTask;
    if(b.dataset.trainingMode)trainingMode=b.dataset.trainingMode;
    trainingHint=0;trainerStart=Date.now();render();return;
  }
  const action=b.dataset.trainingAction;if(!action)return;
  if(action==='run'||action==='compile'||action==='experiment'){runTraining(action);return;}
  if(action==='download'){download('main.c',$('#code-editor').value);return;}
  if(action==='clear'){trainerOutput='';$('#trainer-terminal').textContent='';return;}
  if(action==='reset'){
    if(!confirm('Стереть черновик этой задачи и этого режима? Остальные черновики останутся.'))return;
    clearTimeout(draftTimer);
    if(trainingMode==='steps'){const progress=lessonProgress();delete progress.drafts[progress.step];progress.passed=false;progress.finished=false;progress.phase='read';}
    else delete (state.drafts ||= {})[trainingKey()];
    save();trainingHint=0;trainerStart=Date.now();render();return;
  }
  if(action==='hint'){
    trainingHint=Math.min(3,trainingHint+1);
    const p=D.practice.find(p=>p.id===selectedTraining);$('#training-hints').innerHTML=trainingHintsHTML(p,TRAINING_TASKS[p.id]);
  }
});
