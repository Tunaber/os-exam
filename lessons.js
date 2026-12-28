'use strict';
/* Каждый шаг — маленькая запускаемая программа с одним дописываемым блоком.
   Уже знакомая обвязка дана; новую часть сначала разбираем, затем скрываем. */
function practiceLessons(p) {
  const begin='#include <stdio.h>\n\nint main(void) {\n',end='    return 0;\n}\n';
  const step=(title,why,explain,before,block,after,expected,args='',report='')=>({title,why,explain,before,block,after,expected,args,report});
  const gap=(start,finish)=>({before:p.code.slice(0,p.code.indexOf(start)),
    block:p.code.slice(p.code.indexOf(start),p.code.indexOf(finish,p.code.indexOf(start))),
    after:p.code.slice(p.code.indexOf(finish,p.code.indexOf(start)))});
  const fromGap=(title,why,explain,start,finish,expected,args='',report='')=>{
    const g=gap(start,finish);return step(title,why,explain,g.before,g.block,g.after,expected,args,report);
  };
  if(p.id==='shared')return [
    step('Сначала просто выведем строку','Не начинаем с процессов. Сначала увидим, как одна строка C превращается в действие.',
      ['int main(void) — место, с которого начинается обычная программа. Скобки { } ограничивают её действия.',
       'printf выводит текст. Текст пишется в двойных кавычках. \\n переносит вывод на новую строку.',
       'После команды ставится ;. return 0 означает: программа закончилась успешно. #include подключает готовые функции.'],
      begin,'    printf("Hello\\n");\n',end,'Hello'),
    step('Переменные и сложение','Переменная — место с именем, где хранится значение. Не надо запоминать весь файл: добавляем всего три строки.',
      ['int a = 7 — создали целое число с именем a и положили туда 7. Знак = присваивает значение.',
       'a + b складывает значения. Результат сохраняем в sum.',
       '%d — место для целого числа в выводе. Значение для него передаём после запятой: sum.'],
      begin,'    int a = 7, b = 3;\n    int sum = a + b;\n    printf("sum=%d\\n", sum);\n',end,'sum=10'),
    step('Массив, цикл, сумма и максимум','Теперь решим только вычисление, вообще без процессов. Этот кусок можно будет перенести в другую задачу.',
      ['int a[] — несколько чисел под одним именем. a[0] — первое, a[1] — второе. Считаем с нуля.',
       'for: сначала i = 0; работаем, пока i < 4; после каждого круга i++ увеличивает i на 1.',
       'sum += a[i] значит sum = sum + a[i]. if выполняет действие только если условие верно.',
       'Максимум начинаем с a[0], не с нуля: все числа могут оказаться отрицательными.'],
      begin+'    int a[] = {7, 2, 9, 4};\n',
      '    int sum = 0, max = a[0];\n    for (int i = 0; i < 4; i++) {\n        sum += a[i];\n        if (a[i] > max) max = a[i];\n    }\n    printf("sum=%d max=%d\\n", sum, max);\n',end,'sum=22 max=9'),
    step('Родитель и потомок','fork создаёт второго участника. Сначала научимся только отличать их и ждать окончания, без общей памяти.',
      ['Оба продолжают после fork. Потомку возвращается 0; родителю — номер потомка. -1 означает ошибку.',
       'if (pid == 0) — действия только потомка. == сравнивает, а = присваивает.',
       'return 0 внутри этой ветки завершает потомка. Родитель доходит до waitpid и ждёт его.',
       'NULL здесь означает: подробный статус нам пока не нужен. pid_t — тип для номера процесса.'],
      '#include <stdio.h>\n#include <sys/wait.h>\n#include <unistd.h>\n\nint main(void) {\n',
      '    pid_t pid = fork();\n    if (pid == -1) { perror("fork"); return 1; }\n    if (pid == 0) {\n        printf("child\\n");\n        return 0;\n    }\n    if (waitpid(pid, NULL, 0) == -1) return 1;\n    printf("parent\\n");\n',end,'child\nparent'),
    step('Указатель и общая память','Обычные переменные после fork не дают общих изменений. Нужен участок, который оба действительно видят как один.',
      ['int *p — переменная с адресом целого числа. *p — само число по этому адресу.',
       'mmap создаёт участок. MAP_SHARED означает общие изменения, MAP_ANONYMOUS — без обычного файла.',
       'PROT_READ | PROT_WRITE разрешает чтение и запись. sizeof *p — размер числа, для которого берём место.',
       'MAP_FAILED означает неудачу. munmap отключает участок, когда он больше не нужен. Сейчас просто запусти этот маленький пример; длинный вызов позже можно восстановить по схеме.'],
      '#define _GNU_SOURCE\n#include <stdio.h>\n#include <sys/mman.h>\n\nint main(void) {\n',
      '    int *p = mmap(NULL, sizeof *p, PROT_READ | PROT_WRITE,\n                  MAP_SHARED | MAP_ANONYMOUS, -1, 0);\n    if (p == MAP_FAILED) { perror("mmap"); return 1; }\n    *p = 42;\n    printf("value=%d\\n", *p);\n    if (munmap(p, sizeof *p) == -1) return 1;\n',end,'value=42'),
    fromGap('Собираем всё: потомок считает, родитель выводит','Ничего принципиально нового: соединяем уже разобранные вычисление, общую память и ожидание.',
      ['struct Data объединяет массив и результаты в один объект. p->sum — поле sum объекта по адресу p.',
       'Вычисление теперь в потомке, поэтому пишем результаты в общую память p.',
       'Родитель сначала делает waitpid, потом читает результат: потомок к этому времени уже закончил.',
       'Обвязка с проверками уже дана. Допиши знакомый цикл; не пытайся заново зазубрить весь файл.'],
      '        p->sum = 0;','        _exit(0);','sum=55 max=10')
  ];
  if(p.id==='condition')return [
    step('Сначала один поток и ожидание','Поток — ещё одна последовательность действий в той же программе. Пока никаких замков и условий.',
      ['worker — имя функции, которую запустит поток. void *arg — требуемая форма входного значения; пока оно не нужно.',
       'pthread_create создаёт поток, pthread_join ждёт, когда он закончит. Эти строки пока даны ниже.',
       'return NULL завершает функцию потока. Это не завершение всей программы.'],
      '#include <stdio.h>\n#include <pthread.h>\n\nvoid *worker(void *arg) {\n    (void)arg;\n',
      '    printf("worker\\n");\n    return NULL;\n',
      '}\n\nint main(void) {\n    pthread_t t;\n    if (pthread_create(&t, NULL, worker, NULL)) return 1;\n    if (pthread_join(t, NULL)) return 1;\n    printf("done\\n");\n    return 0;\n}\n','worker\ndone'),
    step('Результат потока после join','Пусть поток посчитает сумму, а главный выведет её только после окончания работы.',
      ['Глобальная result доступна обеим функциям. До начала работы она равна нулю.',
       'Цикл тот же, что в обычном подсчёте массива. Меняется только место выполнения.',
       'Главный читает result после join. В этой маленькой схеме отдельный замок не нужен: одновременного чтения и записи нет.'],
      '#include <stdio.h>\n#include <pthread.h>\nint a[] = {7, 2, 9, 4};\nint result;\n\nvoid *worker(void *arg) {\n    (void)arg;\n',
      '    int sum = 0;\n    for (int i = 0; i < 4; i++) sum += a[i];\n    result = sum;\n    return NULL;\n',
      '}\n\nint main(void) {\n    pthread_t t;\n    if (pthread_create(&t, NULL, worker, NULL)) return 1;\n    if (pthread_join(t, NULL)) return 1;\n    printf("sum=%d\\n", result);\n    return 0;\n}\n','sum=22'),
    step('Замок вокруг общего изменения','Если два потока меняют одно число, защитим изменение замком. По одному входит, по одному выходит.',
      ['pthread_mutex_lock захватывает замок; pthread_mutex_unlock освобождает его.',
       'counter++ увеличивает общее число на один. Оба потока делают это под одним и тем же замком.',
       'Не держим замок при ожидании окончания этих потоков: иначе можно помешать им закончить.'],
      '#include <stdio.h>\n#include <pthread.h>\nint counter;\npthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;\n\nvoid *worker(void *arg) {\n    (void)arg;\n',
      '    if (pthread_mutex_lock(&mutex)) return NULL;\n    counter++;\n    if (pthread_mutex_unlock(&mutex)) return NULL;\n    return NULL;\n',
      '}\n\nint main(void) {\n    pthread_t a, b;\n    if (pthread_create(&a, NULL, worker, NULL)) return 1;\n    if (pthread_create(&b, NULL, worker, NULL)) return 1;\n    if (pthread_join(a, NULL) || pthread_join(b, NULL)) return 1;\n    printf("counter=%d\\n", counter);\n    pthread_mutex_destroy(&mutex);\n    return 0;\n}\n','counter=2'),
    fromGap('Ждём готовности, а не просто конца потока','В полной задаче главный ждёт флаг ready. Поток под замком пишет результат, ставит флаг и уведомляет.',
      ['while (!result.ready) означает: пока результат не готов, ждём. ! превращает «нет» в «да» и наоборот.',
       'pthread_cond_wait на время ожидания отпускает mutex, чтобы worker смог его захватить и записать результат.',
       'После пробуждения замок снова захвачен. Проверяем while, потому что пробуждение само по себе ещё не доказывает готовность.',
       'Запись report.txt и остальные проверки уже даны. Прочитай их после успешного запуска, не пытайся всё выучить одним куском.'],
      '    while (!result.ready) {','    int min = result.min','', '', 'min=2 max=9 sum=22')
  ];
  if(p.id==='queue')return [
    step('Счётчик разрешений без процессов','Сначала семафор сам по себе. Одно разрешение берём, выполняем действие, возвращаем.',
      ['sem_init(&s, 0, 1): подготовить s; здесь он внутри одной программы, в начале есть 1 разрешение.',
       'sem_wait забирает разрешение. Если их нет, ждёт. sem_post возвращает разрешение.',
       '&s означает адрес s: функция должна изменить именно этот объект.'],
      '#include <stdio.h>\n#include <semaphore.h>\n\nint main(void) {\n    sem_t s;\n    if (sem_init(&s, 0, 1) == -1) return 1;\n',
      '    if (sem_wait(&s) == -1) return 1;\n    printf("allowed\\n");\n    if (sem_post(&s) == -1) return 1;\n',
      '    sem_destroy(&s);\n'+end,'allowed'),
    step('Одно сообщение в очереди','Теперь очередь: положим строку и заберём её. Пока всё в одном процессе, чтобы понять сам обмен.',
      ['q — открытая очередь. Код подготовки и удаления её имени уже дан.',
       'mq_send кладёт байты строки, длину и важность. Здесь "Hi" имеет длину 2.',
       'mq_receive возвращает число полученных байтов. В конце ставим \\0, чтобы printf понял, где заканчивается строка.'],
      '#include <stdio.h>\n#include <fcntl.h>\n#include <mqueue.h>\n#include <unistd.h>\n\nint main(void) {\n    char name[64];\n    snprintf(name, sizeof name, "/lesson_%ld", (long)getpid());\n    struct mq_attr attr = {.mq_maxmsg=3, .mq_msgsize=32};\n    mqd_t q = mq_open(name, O_CREAT|O_EXCL|O_RDWR, 0600, &attr);\n    if (q == (mqd_t)-1) return 1;\n    mq_unlink(name);\n    char text[33];\n    unsigned priority;\n',
      '    if (mq_send(q, "Hi", 2, 1) == -1) return 1;\n    ssize_t n = mq_receive(q, text, 32, &priority);\n    if (n == -1) return 1;\n    text[n] = \'\\0\';\n    printf("%s priority=%u\\n", text, priority);\n',
      '    mq_close(q);\n'+end,'Hi priority=1'),
    fromGap('Родитель отправляет, потом разрешает чтение','Соединяем очередь и разрешение. Ребёнок уже ждёт sem_wait; его часть дана.',
      ['Общий sem находится в общей памяти. sem_init(sem, 1, 0): между процессами, изначально разрешений нет.',
       'Сначала отправляем ВСЕ три сообщения. Только потом sem_post разрешает ребёнку читать.',
       'Так к началу чтения в очереди уже есть все приоритеты: получим 3, 2, 1, а не случайный порядок появления.'],
      '    for (int i = 0; i < 3; i++) {\n        if (mq_send','    int status;','priority=3\nmessage priority=2\nmessage priority=1')
  ];
  if(p.id==='udp')return [
    step('Открываем сетевой объект','Сетевой обмен начинается с socket. Пока просто создадим объект и убедимся, что получилось.',
      ['AF_INET — используем обычные IPv4-адреса. SOCK_DGRAM — отправляем отдельные сообщения UDP.',
       's — небольшой номер открытого объекта. -1 означает, что создать его не удалось.',
       'close(s) закрывает объект после работы. Число номера может быть разным при каждом запуске — его не заучиваем.'],
      '#include <stdio.h>\n#include <sys/socket.h>\n#include <unistd.h>\n\nint main(void) {\n',
      '    int s = socket(AF_INET, SOCK_DGRAM, 0);\n    if (s == -1) { perror("socket"); return 1; }\n    printf("socket ready\\n");\n    close(s);\n',end,'socket ready'),
    step('Отправляем строку самому себе','Чтобы не смешивать сеть и потоки сразу, один объект отправит сообщение на свой местный адрес.',
      ['Подготовка адреса дана: 127.0.0.1 — этот же компьютер. Порт 0 просит систему выбрать свободный.',
       'sendto передаёт текст по адресу. recvfrom забирает текст, n — длина в байтах.',
       'text[n] = \\0 завершает строку. atoi превращает "12" в число 12. Порядок прихода двух сообщений в UDP не гарантируется.'],
      '#include <stdio.h>\n#include <stdlib.h>\n#include <arpa/inet.h>\n#include <sys/socket.h>\n#include <unistd.h>\n\nint main(void) {\n    int s = socket(AF_INET, SOCK_DGRAM, 0);\n    if (s == -1) return 1;\n    struct sockaddr_in address = {0};\n    address.sin_family = AF_INET;\n    address.sin_addr.s_addr = htonl(INADDR_LOOPBACK);\n    socklen_t len = sizeof address;\n    if (bind(s, (struct sockaddr *)&address, len) == -1) return 1;\n    if (getsockname(s, (struct sockaddr *)&address, &len) == -1) return 1;\n    char text[32];\n',
      '    if (sendto(s, "12", 2, 0, (struct sockaddr *)&address, len) == -1) return 1;\n    ssize_t n = recvfrom(s, text, sizeof text - 1, 0, NULL, NULL);\n    if (n == -1) return 1;\n    text[n] = \'\\0\';\n    printf("number=%d\\n", atoi(text));\n',
      '    close(s);\n'+end,'number=12'),
    fromGap('Теперь два отправителя и один получатель','Сам обмен уже знаком. В полной задаче отправители работают отдельными потоками, а получатель складывает числа.',
      ['Каждый отправитель посылает одну строку. Получатель два раза делает recvfrom.',
       'После превращения строки в число прибавляем его к локальной sum.',
       'Только получатель пишет result.sum. Главный выводит её после join, поэтому здесь не нужен общий замок для сложения.'],
      '        sum += atoi(text);','    }\n    result.sum','sum=30')
  ];
  if(p.id==='histogram')return [
    step('Частоты без файла и потоков','Гистограмма — просто счётчик для каждого возможного значения. Сначала считаем маленький массив.',
      ['unsigned char хранит байт от 0 до 255. Поэтому его можно использовать как номер ячейки.',
       'int counts[256] = {0} создаёт 256 нулевых счётчиков.',
       'counts[data[i]]++: смотрим байт и увеличиваем именно его счётчик. Для трёх 65 получим counts[65] = 3.'],
      begin+'    unsigned char data[] = {0, 255, 255, 65, 65, 65};\n    int counts[256] = {0};\n',
      '    for (int i = 0; i < 6; i++) counts[data[i]]++;\n    printf("count65=%d count255=%d\\n", counts[65], counts[255]);\n',end,'count65=3 count255=2'),
    step('Те же байты, но из файла через mmap','Вычисление не меняется. Меняется только источник байтов: теперь это подключённое содержимое input.bin.',
      ['Открытие файла, получение размера и подключение памяти уже даны.',
       'data[i] читает байт файла по номеру i, словно это обычный массив.',
       'size_t — тип для размеров и количества элементов. Для его вывода в printf используется %zu.',
       'Образец относится к непустому учебному input.bin. В полной задаче отдельно обработан пустой файл.'],
      '#include <stdio.h>\n#include <fcntl.h>\n#include <sys/mman.h>\n#include <sys/stat.h>\n#include <unistd.h>\n\nint main(void) {\n    int fd = open("input.bin", O_RDONLY);\n    if (fd == -1) return 1;\n    struct stat st;\n    if (fstat(fd, &st) == -1 || st.st_size <= 0) return 1;\n    size_t size = (size_t)st.st_size;\n    unsigned char *data = mmap(NULL, size, PROT_READ, MAP_PRIVATE, fd, 0);\n    if (data == MAP_FAILED) return 1;\n    size_t counts[256] = {0};\n',
      '    for (size_t i = 0; i < size; i++) counts[data[i]]++;\n    printf("count65=%zu count255=%zu\\n", counts[65], counts[255]);\n',
      '    munmap(data, size);\n    close(fd);\n'+end,'count65=3 count255=2'),
    step('Делим работу на участки','Сначала только границы, без потоков. Если байтов 6, а участников 8, некоторые участки законно пустые.',
      ['Участник i берёт [begin, end): начало входит, конец не входит.',
       'begin = size * i / n, end = size * (i + 1) / n. Целое деление отбрасывает дробную часть.',
       'В этом маленьком примере произведения безопасны. Полная программа использует форму без большого промежуточного произведения.',
       'Если сложить длины всех участков, должны получить все 6 байтов без пропусков и дублей.'],
      begin+'    int size = 6, n = 8, covered = 0;\n',
      '    for (int i = 0; i < n; i++) {\n        int begin = size * i / n;\n        int end = size * (i + 1) / n;\n        covered += end - begin;\n    }\n    printf("covered=%d\\n", covered);\n',end,'covered=6'),
    fromGap('Каждый считает своё, потом объединяем','Полная программа уже раздаёт каждому потоку свой участок. Допиши только работу внутри одного потока.',
      ['part->begin и part->end — начало и конец участка именно этого потока.',
       'local[256] у каждого свой. Поэтому при подсчёте каждого байта замок не нужен.',
       'Затем под общим mutex прибавляем local к общей histogram. Только это объединение требует согласования.',
       'Сначала запускай на маленьком файле с известным ответом, а уже потом меняй число потоков.'],
      '    size_t local[256]','    return NULL;','total=6','input.bin 4')
  ];
  return [];
}
function lessonProgress() {
  return (state.lessons ||= {})[selectedTraining] ||= {step:0,phase:'read',passed:false,finished:false,drafts:{}};
}
function currentLesson() {
  const p=D.practice.find(p=>p.id===selectedTraining),steps=practiceLessons(p);
  const progress=lessonProgress();progress.step=Math.min(progress.step,steps.length-1);
  return {p,steps,progress,step:steps[progress.step]};
}
function lessonSource() {
  const {step,progress}=currentLesson();
  return progress.drafts[progress.step] ?? step.before+'    /* TODO: напиши здесь блок этого шага */\n'+step.after;
}
function renderLessonPanel() {
  const {steps,progress,step}=currentLesson();
  return `<section class="panel lesson-panel"><div class="section-heading"><div><span class="badge">С НУЛЯ · ШАГ ${progress.step+1} ИЗ ${steps.length}</span><h2 style="margin-top:12px">${esc(step.title)}</h2></div><button class="quiet" data-lesson-action="restart">С первого шага</button></div><div class="progress"><i style="width:${100*(progress.step+(progress.passed?1:0))/steps.length}%"></i></div>
    ${lessonAssignmentHTML()}<p>${esc(step.why)}</p>${lessonPlanHTML()}
    <details class="coach-concepts"><summary>Что важно понять в этом шаге</summary><ol class="explain-list">${step.explain.map(text=>`<li>${esc(text)}</li>`).join('')}</ol></details>
    ${coachQuestionHTML()}
    ${progress.phase==='read'?`<div class="answer-label">ПРИМЕР РЕШЕНИЯ — НЕ ТЕКСТ ДЛЯ ЗУБРЁЖКИ</div>${codeWalkHTML(step.block,'Разобрать пример: строки и функции',true)}<button class="primary" data-lesson-action="write">Скрыть пример — решить по условию ↓</button>`:`<div class="recall-prompt"><b>Напиши своё решение на месте TODO.</b><p>Ориентируйся на условие и план, не на точный текст примера. Непонятную функцию можно посмотреть в разборе строки курсора. Затем запусти и объясни полученный результат.</p></div><button class="outline small" data-lesson-action="read">Ещё раз разобрать пример</button>`}
    ${lessonExperimentHTML()}<div class="lesson-next"><span id="lesson-result" role="status">${progress.finished?'✓ Разбор закончен. Можно повторить шаги или перейти к следующему режиму.':progress.passed?'✓ Маленький тест шага пройден. Объясни своими словами, что ты написал.':'Реши по условию, проверь и попробуй объяснить, почему получилось именно так.'}</span><button class="secondary" data-lesson-action="next" ${!progress.passed||progress.finished?'disabled':''}>${progress.step===steps.length-1?'Закончить разбор ✓':'Понял решение → следующий шаг'}</button></div><p class="muted" style="font-size:11px;margin:12px 0 0">Совпадение вывода проверяет только маленький пример, не любые варианты решения. Вопрос на понимание — для себя и не блокирует переход.</p></section>`;
}
// Сравниваем значения, а не оформление printf. Имена помогают отличить сумму
// от максимума; без имён числа принимаются в порядке показанного примера.
function compareTrainingOutput(actual,expected) {
  actual=String(actual||'');expected=String(expected||'');
  const pass={ok:true,message:'Результат верный.'};if(!expected)return pass;
  const aliases={сумма:'sum',максимум:'max',минимум:'min',значение:'value',счётчик:'counter',счетчик:'counter',приоритет:'priority',итого:'total'};
  const parse=text=>{
    const fields=[];
    const rest=text.replace(/(^|[^\p{L}\p{N}_])([\p{L}_][\p{L}\p{N}_]*)\s*[:=]\s*([+-]?\d+)(?![\p{L}\p{N}_]|[.,]\d)/gu,(match,before,key,value)=>{
      key=key.toLowerCase();fields.push({key:aliases[key]||key,value:Number(value)});return before;
    });
    return {fields,rest};
  };
  const words=text=>(text.toLowerCase().match(/[\p{L}\p{N}_]+/gu)||[]).join(' ');
  const containsWords=(text,target)=>(' '+words(text)+' ').includes(' '+words(target)+' ');
  // В гистограмме важна связь «байт → частота», но не порядок строк.
  if(/\bbyte\s*[:=]/i.test(expected)) {
    const rows=text=>[...text.matchAll(/\bbyte\s*[:=]\s*(?:0x)?([\da-f]{1,2})(?![\da-z_])\s*[,;|\s]+count\s*[:=]\s*([+-]?\d+)(?![\p{L}\p{N}_]|[.,]\d)/giu)].map(m=>[parseInt(m[1],16),Number(m[2])]);
    const wanted=rows(expected),got=rows(actual),wantedMap=new Map(wanted),gotMap=new Map(got);
    if(!wanted.length||gotMap.size!==got.length)return {ok:false,message:'Не удалось однозначно прочитать гистограмму. Выведи для каждого байта его частоту, например byte=41 count=3.'};
    for(const [byte,count] of wanted)if(gotMap.get(byte)!==count)return {ok:false,message:`Для byte=${byte.toString(16).toUpperCase().padStart(2,'0')} ожидается count=${count}, получено ${gotMap.has(byte)?gotMap.get(byte):'нет значения'}.`};
    if(got.some(([byte,count])=>!wantedMap.has(byte)&&count!==0))return {ok:false,message:'В гистограмме есть ненулевые частоты лишних байтов.'};
    const total=parse(expected).fields.find(f=>f.key==='total');
    return total?compareTrainingOutput(actual,`total=${total.value}`):pass;
  }
  const wanted=parse(expected),got=parse(actual);
  if(wanted.fields.length) {
    if(!got.fields.length&&!words(wanted.rest)&&/^\s*[+-]?\d+(?:[\s,;|]+[+-]?\d+)*\s*$/.test(actual)) {
      const values=actual.match(/[+-]?\d+/g).map(Number);
      return values.length===wanted.fields.length&&values.every((v,i)=>v===wanted.fields[i].value)?pass:{ok:false,message:`Ожидаются числа ${wanted.fields.map(f=>f.value).join(', ')} в таком порядке; получено ${values.join(', ')}.`};
    }
    for(const key of new Set(wanted.fields.map(f=>f.key))) {
      const values=wanted.fields.filter(f=>f.key===key).map(f=>f.value),found=got.fields.filter(f=>f.key===key).map(f=>f.value);
      if(!found.length)return {ok:false,message:`Не найден результат ${key}. Ожидается ${key}=${values.join(', ')}. Можно использовать = или :, любые пробелы и переносы строк.`};
      const matches=values.length===1?found.every(v=>v===values[0]):found.length===values.length&&found.every((v,i)=>v===values[i]);
      if(!matches)return {ok:false,message:`Для ${key} ожидается ${values.join(', ')}, получено ${found.join(', ')}.${values.length>1?' Здесь порядок результатов важен.':''}`};
    }
    if(words(wanted.rest)&&!containsWords(got.rest,wanted.rest))return {ok:false,message:`Числа совпали, но не найдены сообщения в нужном порядке: ${words(wanted.rest)}.`};
    return pass;
  }
  return containsWords(actual,expected)?pass:{ok:false,message:`Ожидается вывод «${expected.replace(/\s+/g,' ').trim()}», получено «${actual.replace(/\s+/g,' ').trim().slice(0,200)||'пусто'}».`};
}
function trainingExecutionError(result) {
  if(result.compilation?.timedOut)return 'Сборка превысила лимит времени.';
  if(result.compilation&&result.compilation.exitCode!==0)return 'Сначала исправь ошибку компиляции: программа ещё не запускалась.';
  if(!result.run)return 'Для проверки результата нажми «Собрать и запустить», а не только «Собрать».';
  if(result.run.timedOut)return 'Программа не завершилась за отведённое время.';
  if(result.run.exitCode!==0)return `Программа завершилась с ошибкой (код ${result.run.exitCode}).`;
  if(result.run.truncated)return 'Вывод слишком длинный и обрезан. Сократи лишнюю печать и запусти ещё раз.';
  return '';
}
function lessonResultFeedback(result) {
  const error=trainingExecutionError(result);if(error)return {ok:false,message:error};
  const {step}=currentLesson();
  const output=compareTrainingOutput(result.run.stdout,step.expected);if(!output.ok)return output;
  const report=compareTrainingOutput(result.report,step.report);
  return report.ok?report:{ok:false,message:'В report.txt: '+report.message};
}
function checkLessonResult(result) {return lessonResultFeedback(result).ok;}
function recordLessonResult(result,code) {
  if(trainingMode!=='steps')return;
  const feedback=lessonResultFeedback(result),sameCode=code===$('#code-editor')?.value;
  const progress=lessonProgress();progress.passed=feedback.ok&&sameCode;
  save();
  const text=$('#lesson-result'),next=$('[data-lesson-action="next"]');
  if(text)text.textContent=!sameCode?'Код изменился во время запуска — проверь текущую версию ещё раз.':progress.passed?'✓ Ответ верный — шаг засчитан. Можешь объяснить этот кусок? Тогда переходи дальше.':feedback.message;
  if(next)next.disabled=!progress.passed||progress.finished;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-lesson-action]');if(!b)return;
  if(trainerBusy){toast('Дождись завершения запуска');return;}
  storeDraft();const progress=lessonProgress(),action=b.dataset.lessonAction;
  if(action==='write'||action==='read')progress.phase=action;
  if(action==='next'&&progress.passed) {
    const count=currentLesson().steps.length;
    if(progress.step===count-1)progress.finished=true;
    else {progress.step++;progress.phase='read';progress.passed=false;}
  }
  if(action==='restart') {
    if(!confirm('Вернуться к первому шагу? Написанные кусочки останутся сохранены.'))return;
    progress.step=0;progress.phase='read';progress.passed=false;progress.finished=false;
  }
  save();trainingHint=0;render();
  if(action==='write') {
    const editor=$('#code-editor'),marker=editor.value.indexOf('/* TODO:');
    if(marker>=0){const start=editor.value.lastIndexOf('\n',marker)+1,end=editor.value.indexOf('\n',marker);editor.setSelectionRange(start,end<0?editor.value.length:end);editor.scrollTop=Math.max(0,(editor.value.slice(0,start).split('\n').length-5)*21);}
    editor.focus({preventScroll:true});editor.scrollIntoView({block:'center',behavior:'smooth'});
  }
});
