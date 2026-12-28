'use strict';
// Небольшой учебный справочник, не компилятор и не проверка корректности C.
const codeFunction=(kind,summary,args,result,caution='')=>({kind,summary,args,result,caution});
const CODE_FUNCTIONS={
  printf:codeFunction('Библиотека C · stdio.h','Печатает форматированный текст в stdout — обычный вывод программы.',['Формат: текст с местами для значений','Значения для подстановки по порядку'],'Число напечатанных символов; отрицательное число при ошибке.','%d ждёт int, %ld — long, %zu — size_t, %s — строку; \\n переводит строку. Имена переменных внутри кавычек сами не вычисляются.'),
  puts:codeFunction('Библиотека C · stdio.h','Печатает строку и автоматически добавляет перевод строки.',['Строка'],'Неотрицательное число при успехе; EOF при ошибке.'),
  fprintf:codeFunction('Библиотека C · stdio.h','Как printf, но пишет в указанный поток: файл или stderr.',['Поток назначения','Формат','Значения для подстановки'],'Число записанных символов; отрицательное число при ошибке.'),
  snprintf:codeFunction('Библиотека C · stdio.h','Формирует строку в буфере, а не печатает в терминал.',['Буфер назначения','Вместимость буфера в байтах','Формат','Подставляемые значения'],'Длина, которая потребовалась бы без ограничения, не считая нуля.','Если результат не меньше вместимости, строка обрезана. При вместимости > 0 сохраняет завершающий ноль.'),
  perror:codeFunction('Библиотека C · stdio.h','Пишет в stderr своё сообщение и описание текущего errno.',['Подпись к ошибке'],'Ничего (void).','Вызывай после ошибки операции, которая устанавливает errno. У pthread-функций код ошибки обычно возвращается напрямую: для него используют strerror(error).'),
  strerror:codeFunction('Библиотека C · string.h','Даёт читаемое описание кода ошибки.',['Код ошибки'],'Указатель на строку с описанием.'),
  fopen:codeFunction('Библиотека C · stdio.h','Открывает поток для работы с файлом.',['Путь к файлу','Режим: например "w" — создать или обнулить для записи'],'FILE * при успехе; NULL при ошибке.','"w" перезаписывает существующий файл. Это не числовой дескриптор open.'),
  fclose:codeFunction('Библиотека C · stdio.h','Сбрасывает буфер вывода и закрывает файловый поток.',['Поток FILE *'],'0 при успехе; EOF при ошибке.'),
  fflush:codeFunction('Библиотека C · stdio.h','Передаёт накопленный в буфере вывод потоку назначения, не закрывая его.',['Поток, например stdout; NULL — все выходные потоки'],'0 при успехе; EOF при ошибке.','Перед _exit вывод stdio сбрасывают явно: _exit сам этого не делает.'),
  fork:codeFunction('POSIX · unistd.h','Создаёт процесс-потомок. Оба процесса продолжают с места возврата fork.',['Аргументов нет'],'0 в ребёнке, PID ребёнка в родителе, -1 при ошибке.','Обычные переменные после fork независимы. MAP_SHARED нужен для совместно видимых изменений.'),
  waitpid:codeFunction('POSIX · sys/wait.h','Ожидает изменение состояния заданного ребёнка; с флагами 0 обычно ждёт его завершения.',['PID ребёнка','Адрес для статуса завершения','Флаги ожидания; 0 — обычное ожидание'],'PID ребёнка при успехе, -1 при ошибке.','Статус — закодированное значение, не сам код return: его разбирают WIFEXITED и WEXITSTATUS.'),
  WIFEXITED:codeFunction('Макрос POSIX · sys/wait.h','Проверяет, закончил ли ребёнок работу обычным завершением.',['Статус из waitpid'],'Ненулевое значение, если завершился нормально.'),
  WEXITSTATUS:codeFunction('Макрос POSIX · sys/wait.h','Извлекает код завершения ребёнка.',['Статус из waitpid'],'Младшие 8 бит кода завершения.','Применяй только если WIFEXITED истинен.'),
  _exit:codeFunction('POSIX · unistd.h','Немедленно завершает текущий процесс без сброса буферов stdio и обработчиков atexit.',['Код завершения'],'Не возвращается.','После fork это помогает не сбрасывать скопированные буферы родителя второй раз. Собственный printf ребёнка перед _exit может остаться в буфере.'),
  exit:codeFunction('Библиотека C · stdlib.h','Завершает весь процесс со сбросом потоков stdio.',['Код завершения'],'Не возвращается.','Вызов из рабочего потока завершает всю программу, не только этот поток.'),
  getpid:codeFunction('POSIX · unistd.h','Возвращает идентификатор текущего процесса.',['Аргументов нет'],'PID текущего процесса.'),
  mmap:codeFunction('POSIX · sys/mman.h','Подключает область памяти: файл или анонимные страницы. Возвращает адрес начала.',['Предпочтительный адрес; NULL — выберет ОС','Размер в байтах','Права: PROT_READ / PROT_WRITE','Флаги: MAP_SHARED или MAP_PRIVATE; MAP_ANONYMOUS — без файла','Дескриптор файла; -1 для анонимного отображения Linux','Смещение в файле'],'Адрес при успехе; MAP_FAILED при ошибке (не NULL).','MAP_SHARED разрешает совместно видимые изменения. MAP_PRIVATE не публикует изменения другим отображениям; после fork новые записи частные.'),
  munmap:codeFunction('POSIX · sys/mman.h','Отключает отображённую область; её адреса больше нельзя использовать.',['Начальный адрес','Размер области в байтах'],'0 при успехе; -1 при ошибке.'),
  pthread_create:codeFunction('POSIX · pthread.h','Запускает новый поток с общей памятью процесса.',['Адрес для идентификатора потока','Атрибуты; NULL — по умолчанию','Функция, которую выполнит поток','Один аргумент для этой функции'],'0 при успехе; код ошибки напрямую.','Передаём имя функции без (): поток вызовет её позже. Объект-аргумент должен жить, пока поток его использует.'),
  pthread_join:codeFunction('POSIX · pthread.h','Ждёт завершения указанного потока и позволяет читать его готовые результаты.',['Идентификатор потока','Адрес для возвращённого void *; NULL — результат не нужен'],'0 при успехе; код ошибки напрямую.'),
  pthread_mutex_lock:codeFunction('POSIX · pthread.h','Захватывает мьютекс; если он занят, обычно ждёт освобождения.',['Адрес общего мьютекса'],'0 при успехе; код ошибки напрямую.','Конфликтующие обращения должны использовать один и тот же мьютекс. Не оставляй захваченный замок на пути выхода.'),
  pthread_mutex_unlock:codeFunction('POSIX · pthread.h','Освобождает захваченный этим потоком мьютекс.',['Адрес мьютекса'],'0 при успехе; код ошибки напрямую.'),
  pthread_mutex_destroy:codeFunction('POSIX · pthread.h','Освобождает ресурсы больше не используемого мьютекса.',['Адрес мьютекса'],'0 при успехе; код ошибки напрямую.','Уничтожают только когда никто не держит и больше не использует замок.'),
  pthread_cond_wait:codeFunction('POSIX · pthread.h','Атомарно отпускает мьютекс и засыпает на условной переменной. Перед возвратом снова захватывает мьютекс.',['Адрес условной переменной','Адрес уже захваченного мьютекса'],'0 при успехе; код ошибки напрямую.','Жди внутри while (!ready): пробуждение не доказывает истинность условия. Сам флаг проверяют под тем же мьютексом.'),
  pthread_cond_signal:codeFunction('POSIX · pthread.h','Будит как минимум одного ожидающего, если они есть.',['Адрес условной переменной'],'0 при успехе; код ошибки напрямую.','Не хранит разрешение на будущее. Готовность хранят отдельным флагом и проверяют под мьютексом.'),
  pthread_cond_destroy:codeFunction('POSIX · pthread.h','Уничтожает условную переменную после окончания использования.',['Адрес условной переменной'],'0 при успехе; код ошибки напрямую.','На ней уже никто не должен ждать.'),
  sem_init:codeFunction('POSIX · semaphore.h','Инициализирует счётчик разрешений.',['Адрес sem_t','pshared: 0 — потоки; ненулевой — процессы','Начальное число разрешений'],'0 при успехе; -1 при ошибке.','Для разных процессов сам sem_t должен находиться в общей памяти; одного pshared недостаточно.'),
  sem_wait:codeFunction('POSIX · semaphore.h','Берёт одно разрешение; если их нет, ждёт.',['Адрес семафора'],'0 при успехе; -1 при ошибке.','При EINTR ожидание прервано сигналом; в примере повторяем его циклом.'),
  sem_post:codeFunction('POSIX · semaphore.h','Добавляет одно разрешение и позволяет ожидающему продолжить.',['Адрес семафора'],'0 при успехе; -1 при ошибке.','В задаче с очередью разрешаем чтение только после отправки всех сообщений.'),
  sem_destroy:codeFunction('POSIX · semaphore.h','Уничтожает семафор после завершения всех его пользователей.',['Адрес семафора'],'0 при успехе; -1 при ошибке.'),
  mq_open:codeFunction('POSIX · mqueue.h','Открывает или создаёт именованную очередь сообщений.',['Имя очереди','Флаги открытия','Права при создании','Адрес атрибутов при создании'],'mqd_t при успехе; (mqd_t)-1 при ошибке.','O_CREAT создаёт, O_EXCL требует новое имя, O_RDWR разрешает чтение и запись; 0600 даёт доступ владельцу.'),
  mq_unlink:codeFunction('POSIX · mqueue.h','Удаляет имя очереди. Уже открытые дескрипторы продолжают работать до закрытия.',['Имя очереди'],'0 при успехе; -1 при ошибке.'),
  mq_send:codeFunction('POSIX · mqueue.h','Отправляет в очередь одно сообщение с приоритетом.',['Дескриптор очереди','Адрес байтов сообщения','Длина в байтах','Приоритет'],'0 при успехе; -1 при ошибке.','В заполненной блокирующей очереди ждёт места. Нулевой символ строки не добавляется автоматически.'),
  mq_receive:codeFunction('POSIX · mqueue.h','Получает сообщение максимального уже ожидающего приоритета.',['Дескриптор очереди','Буфер для байтов','Вместимость буфера','Адрес для приоритета'],'Число полученных байтов; -1 при ошибке.','Буфер должен быть не меньше mq_msgsize. Конец строки не добавляется: оставь место и запиши ноль сам, если это текст.'),
  mq_close:codeFunction('POSIX · mqueue.h','Закрывает дескриптор очереди этого процесса.',['Дескриптор очереди'],'0 при успехе; -1 при ошибке.'),
  socket:codeFunction('POSIX · sys/socket.h','Создаёт сокет — местный объект для обмена данными.',['Семейство AF_INET — IPv4','SOCK_DGRAM — датаграммы UDP','Протокол; 0 — стандартный для выбранного типа'],'Дескриптор при успехе; -1 при ошибке.','Это ещё не адрес и не порт. UDP не гарантирует доставку, порядок или отсутствие дублей.'),
  bind:codeFunction('POSIX · sys/socket.h','Назначает сокету местный адрес и порт.',['Дескриптор сокета','Адрес структуры sockaddr','Размер структуры'],'0 при успехе; -1 при ошибке.','Порт 0 просит ОС выбрать свободный порт; узнаём его через getsockname.'),
  getsockname:codeFunction('POSIX · sys/socket.h','Записывает фактический местный адрес сокета в структуру.',['Дескриптор сокета','Куда записать адрес','Адрес переменной размера структуры'],'0 при успехе; -1 при ошибке.','Перед вызовом длина содержит вместимость; после — размер возвращённого адреса.'),
  htons:codeFunction('Сеть · arpa/inet.h','Переводит 16-битное число (например порт) в сетевой порядок байтов.',['Число в порядке байтов компьютера'],'То же числовое значение в сетевом представлении.'),
  htonl:codeFunction('Сеть · arpa/inet.h','Переводит 32-битное число (например IPv4-адрес) в сетевой порядок байтов.',['32-битное число'],'Значение в сетевом представлении.'),
  sendto:codeFunction('POSIX · sys/socket.h','Отправляет датаграмму по заданному адресу.',['Дескриптор сокета','Адрес байтов','Длина сообщения','Флаги; 0 — обычная отправка','Адрес получателя','Размер структуры адреса'],'Число отправленных байтов; -1 при ошибке.','Успех говорит о местной отправке, а не подтверждает доставку получателю.'),
  recvfrom:codeFunction('POSIX · sys/socket.h','Получает одну датаграмму в буфер; обычно ждёт, пока она появится.',['Дескриптор сокета','Буфер назначения','Максимум принимаемых байтов','Флаги','Куда записать адрес отправителя; NULL — не нужен','Адрес длины адреса; NULL при ненужном адресе'],'Число полученных байтов; -1 при ошибке.','Не дописывает конец строки. sizeof text - 1 оставляет место для text[n] = 0 после проверки n.'),
  strlen:codeFunction('Библиотека C · string.h','Считает байты строки до первого нулевого символа.',['Нуль-терминированная строка'],'Длина типа size_t, без завершающего нуля.','Не знает вместимость массива. Для незавершённого сетевого буфера использовать нельзя.'),
  atoi:codeFunction('Библиотека C · stdlib.h','Преобразует начало корректного числового текста в int.',['Указатель на строку'],'Целое число.','Не позволяет надёжно отличить ошибки; 0 может означать и ноль, и нечисловой ввод. Здесь вход гарантирован условием; для проверки ввода есть strtol.'),
  strtol:codeFunction('Библиотека C · stdlib.h','Читает long из строки и сообщает место окончания разбора.',['Строка','Адрес char * для конца разбора','Основание системы счисления; 10 — десятичное'],'Число типа long.','Проверь errno (обнули до вызова), был ли прочитан хоть один символ, нет ли хвоста и подходит ли диапазон.'),
  open:codeFunction('POSIX · fcntl.h','Открывает файл как числовой дескриптор.',['Путь к файлу','Флаги; O_RDONLY — только чтение'],'Дескриптор при успехе; -1 при ошибке.'),
  close:codeFunction('POSIX · unistd.h','Закрывает числовой дескриптор файла или сокета.',['Дескриптор'],'0 при успехе; -1 при ошибке.','Закрытие fd после mmap не отменяет отображение: для него нужен munmap.'),
  fstat:codeFunction('POSIX · sys/stat.h','Записывает сведения об уже открытом файле.',['Дескриптор файла','Адрес struct stat'],'0 при успехе; -1 при ошибке.','Размер берут из st_size, тип — из st_mode.'),
  S_ISREG:codeFunction('Макрос POSIX · sys/stat.h','Проверяет, описывает ли режим обычный файл.',['Поле st_mode'],'Ненулевое значение для обычного файла.'),
  calloc:codeFunction('Библиотека C · stdlib.h','Выделяет память для массива и заполняет её нулевыми байтами.',['Количество элементов','Размер одного элемента'],'Указатель при успехе; NULL при ошибке.','Память освобождают через free после окончания работы всех пользователей.'),
  free:codeFunction('Библиотека C · stdlib.h','Возвращает память, ранее выделенную malloc/calloc/realloc.',['Указатель на выделенную память или NULL'],'Ничего (void).','Не подходит для mmap; повторное освобождение и доступ после free недопустимы.'),
  clock_gettime:codeFunction('POSIX · time.h','Записывает текущее показание выбранных часов.',['CLOCK_MONOTONIC — монотонный отсчёт','Адрес struct timespec'],'0 при успехе; -1 при ошибке.','Разность start и finish даёт длительность. Секунды и наносекунды хранятся отдельно.')
};
const CODE_TYPES={int:'целое число',long:'целое число типа long',char:'символ или байт; unsigned char — байт 0..255',double:'число с дробной частью',size_t:'беззнаковый тип для размеров и индексов',ssize_t:'знаковый тип для количества байтов; допускает -1 при ошибке',pid_t:'тип идентификатора процесса',pthread_t:'тип идентификатора потока',pthread_mutex_t:'тип мьютекса',pthread_cond_t:'тип условной переменной',sem_t:'тип семафора',mqd_t:'тип дескриптора очереди',socklen_t:'тип длины структуры сетевого адреса',FILE:'тип файлового потока stdio',uintmax_t:'беззнаковый целый тип максимальной ширины'};

// Маска сохраняет позиции символов, но исключает текст строк и комментариев.
function codeMask(source) {
  return source.replace(/\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g,token=>token.replace(/[^\n]/g,' '));
}
function codeModel(source) {
  const mask=codeMask(source),lines=source.split('\n'),offsets=[];let offset=0;
  for(const line of lines){offsets.push(offset);offset+=line.length+1;}
  const calls=[];
  for(const match of mask.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)) {
    const name=match[1];if(['if','for','while','switch','sizeof','return'].includes(name))continue;
    const open=mask.indexOf('(',match.index);let depth=1,end=open+1,start=end;const args=[];
    for(;end<mask.length&&depth;end++) {
      const ch=mask[end];
      if('([{'.includes(ch))depth++;
      if(')]}'.includes(ch))depth--;
      if((ch===','&&depth===1)||depth===0){args.push(source.slice(start,end).trim());start=end+1;}
    }
    if(!depth) {
      const prefix=mask.slice(mask.lastIndexOf('\n',match.index)+1,match.index);
      const definition=/^\s*(?:(?:static|const|unsigned|struct)\s+)*(?:void|int|long|char|struct\s+\w+)\s*\**\s*$/.test(prefix)&&/^\s*\{/.test(mask.slice(end));
      calls.push({name,start:match.index,end,args:args.filter(Boolean),definition});
    }
  }
  return {source,mask,lines,offsets,calls};
}
function codeLineInfo(model,index) {
  index=Math.max(0,Math.min(index,model.lines.length-1));
  const line=model.lines[index],start=model.offsets[index],end=start+line.length;
  const clean=model.mask.slice(start,end),notes=[],types=[];
  const calls=model.calls.filter(c=>c.start<=end&&c.end>start);
  if(!line.trim())notes.push('Пустая строка отделяет части программы для читаемости. Действия не выполняет.');
  else if(/^\s*#include/.test(line))notes.push('Подключение заголовка: компилятор узнаёт объявления функций и типов. Само по себе не запускает функцию.');
  else if(/^\s*#define/.test(line))notes.push('Директива препроцессора: задаёт макрос. Здесь макрос перед заголовками может включать нужные объявления POSIX/Linux.');
  else if(!clean.trim())notes.push(/TODO/.test(line)?'Место для твоего решения. Комментарий TODO ничего не выполняет: вместо него напиши действия из условия.':'Комментарий поясняет код человеку, но не выполняется.');
  else {
    if(/\bmain\s*\(/.test(clean))notes.push('Определение main — точки входа. int означает целочисленный код завершения; void в параметрах — аргументов нет. argc и argv, если они есть, описывают аргументы запуска.');
    if(/\bfor\s*\(/.test(clean))notes.push('Цикл for: начальное действие; условие продолжения; действие после каждой итерации. Тело выполняется, пока условие истинно. Индекс массива обычно начинается с 0, последняя позиция — длина минус 1.');
    if(/\bwhile\s*\(/.test(clean))notes.push('Цикл while снова проверяет условие перед повторением. Ненулевое значение — истина, 0 — ложь. Проверь, какое действие позволит условию измениться.');
    if(/\bif\s*\(/.test(clean))notes.push('Условие if: следующая команда или блок выполняется только при истинном условии. == сравнивает равенство, != — неравенство; = сохраняет значение и не заменяет сравнение.');
    if(/\belse\b/.test(clean))notes.push('else — ветка для случая, когда условие соответствующего if ложно.');
    if(/\breturn\b/.test(clean))notes.push('return выходит из текущей функции. Из main: 0 — успех, ненулевое — ошибка; из функции потока return NULL завершает этот поток, не весь процесс.');
    if(/\bstruct\b/.test(clean))notes.push('struct объединяет несколько полей в один объект. Доступ через точку у самого объекта и через -> у указателя на него.');
    if(/\bsizeof\b/.test(clean))notes.push('sizeof — оператор языка, не библиотечная функция: даёт размер типа или объекта в байтах. sizeof *p измеряет объект по типу, а не размер самого адреса.');
    if(/\bNULL\b/.test(clean))notes.push('NULL — нулевой указатель, то есть отсутствие адреса объекта. Смысл зависит от параметра: например, в pthread_create это стандартные атрибуты, а в waitpid — не сохранять подробный статус. Это не строка "NULL".');
    if(/'\\0'/.test(line))notes.push("'\\0' — символ с кодом 0: отмечает конец строки C, а не цифру '0'. После приёма текста его ставят на позицию сразу за последним полученным байтом, если есть место.");
    if(/\s\/\s|%/.test(clean))notes.push('Для целых чисел / делит с отбрасыванием дробной части к нулю, а % даёт остаток. Это помогает вычислять границы участков; делитель не должен быть нулём.');
    if(/\?/.test(clean))notes.push('Условие ? значение_да : значение_нет выбирает одно из двух значений в зависимости от условия. Это выражение, которое можно использовать в вычислении.');
    for(const [type,meaning] of Object.entries(CODE_TYPES))if(new RegExp('\\b'+type+'\\b').test(clean))types.push(type+' — '+meaning);
    if(types.length)notes.push('Типы: '+types.join('; ')+'. Имя после типа обозначает переменную, поле или функцию в зависимости от записи.');
    const accumulation=clean.match(/([A-Za-z_][\w.\[\]>-]*)\s*\+=\s*([^;]+);/);
    if(accumulation)notes.push(`Накопление: к текущему ${accumulation[1]} прибавляем значение ${accumulation[2].trim()} и сохраняем итог обратно в ${accumulation[1]}. Это не печать и не сравнение.`);
    else if(/\+=/.test(clean))notes.push('Накопление: x += y означает прибавить y к текущему x и сохранить итог обратно в x. Это не печать и не сравнение.');
    if(/\+\+/.test(clean))notes.push(/\[\s*\w+\s*\[/.test(clean)?'Увеличение счётчика: сначала внутренние скобки выбирают байт по позиции i, затем внешние выбирают счётчик по значению этого байта; ++ прибавляет к нему 1.':'++ увеличивает указанный объект на 1. Например i++ в конце for переводит индекс к следующей позиции.');
    if(/(?<![=!<>+\-*/%&|])=(?!=)/.test(clean))notes.push('Присваивание или инициализация: правая часть вычисляется, значение сохраняется слева. Последующее изменение исходных данных не пересчитывает сохранённый результат автоматически.');
    if(/->/.test(clean))notes.push('p->поле — поле структуры по адресу p; это сокращение (*p).поле. Адрес и значение в памяти — разные вещи.');
    if(/(?<!&)&(?!&)/.test(clean))notes.push('Унарный & перед объектом даёт его адрес: функция сможет записать туда результат. Между двумя выражениями & означает побитовое И.');
    if(/\b\w+\s*\[/.test(clean))notes.push('Квадратные скобки в объявлении задают массив/его размер, в выражении выбирают элемент по индексу. Чтение за границами недопустимо; char-строке нужен завершающий ноль.');
    if(/\*/.test(clean)&&!/^\s*#/.test(clean))notes.push('Звёздочка зависит от места: в объявлении int *p — указатель; *p в выражении — объект по адресу; между числами — умножение. void * — адрес без указанного типа объекта.');
    if(/\|/.test(clean))notes.push('Одиночный | объединяет биты флагов; двойной || — логическое «или» с проверкой слева направо. && — логическое «и», ! — отрицание.');
    if(/[{}]/.test(clean))notes.push('Фигурные скобки ограничивают блок действий, тело функции/структуры или список начальных значений — смотри, что стоит перед ними.');
    if(!notes.length&&!calls.length)notes.push('Это часть выражения или блока. Посмотри предыдущую строку и парные скобки. Справочник не исполняет код и не определяет автоматически смысл произвольной программы.');
  }
  return {index,line,notes,calls};
}
function codeExplanationHTML(model,index) {
  const info=codeLineInfo(model,index);
  return `<div class="coach-label">СТРОКА ${info.index+1} · ЧТО ЗДЕСЬ ПРОИСХОДИТ</div><pre class="coach-selected"><code>${esc(info.line||'Пустая строка')}</code></pre>${info.notes.map(n=>`<p>${esc(n)}</p>`).join('')}${info.calls.map(call=>{
    const entry=CODE_FUNCTIONS[call.name];
    if(call.definition)return `<section class="function-card"><h4>${esc(call.name)} — определение функции</h4><p>Здесь описывается собственная функция программы, а не вызывается встроенная. Параметры: <code>${esc(call.args.join(', ')||'нет')}</code>. Действия находятся в её теле между фигурными скобками.</p></section>`;
    if(!entry)return `<section class="function-card"><h4>${esc(call.name)}(…) — вызов</h4><p>Для этой функции нет отдельной статьи. Это может быть функция этой программы или другой библиотеки. Найди её объявление и тело; справочник не угадывает поведение по имени.</p></section>`;
    return `<section class="function-card"><span class="muted">${esc(entry.kind)}</span><h4>${esc(call.name)}(…)</h4><p>${esc(entry.summary)}</p>${call.args.length?`<ol>${call.args.map((arg,i)=>`<li><code>${esc(arg)}</code> — ${esc(entry.args[Math.min(i,entry.args.length-1)]||'Аргумент')}</li>`).join('')}</ol>`:'<p>Аргументов нет.</p>'}<p><b>Что возвращает:</b> ${esc(entry.result)}</p>${entry.caution?`<p class="coach-caution"><b>Не перепутай:</b> ${esc(entry.caution)}</p>`:''}</section>`;
  }).join('')}`;
}
let codeWalkSequence=0;
function codeWalkHTML(source,title='Разобрать код по строкам',open=false) {
  const id='code-walk-'+(++codeWalkSequence),model=codeModel(source);
  return `<details class="code-walk no-terms" ${open?'open':''}><summary>${esc(title)}</summary><p class="muted">Наведи на строку, выбери её клавишами ↑ ↓ или нажми на телефоне. Справа или ниже появится разбор. Это справочник по синтаксису и функциям, не доказательство правильности кода.</p><div class="code-walk-layout"><div class="code-walk-lines" role="group" aria-label="Строки C">${model.lines.map((line,i)=>`<button type="button" class="code-walk-line ${/TODO/.test(line)?'code-todo':''}" data-code-line="${i}" tabindex="${i===0?0:-1}" aria-label="Строка ${i+1}: ${esc(line.trim()||'пусто')}" aria-controls="${id}"><span aria-hidden="true">${i+1}</span><code>${esc(line)}</code></button>`).join('')}</div><div class="code-explanation" id="${id}" role="region" aria-label="Объяснение выбранной строки">${codeExplanationHTML(model,0)}</div></div></details>`;
}
const codeWalkModels=new WeakMap();
function selectCodeLine(button,activate=false) {
  const root=button.closest('.code-walk');if(!root)return;
  let model=codeWalkModels.get(root);
  if(!model){model=codeModel([...root.querySelectorAll('.code-walk-line code')].map(n=>n.textContent).join('\n'));codeWalkModels.set(root,model);}
  root.querySelector('.code-explanation').innerHTML=codeExplanationHTML(model,Number(button.dataset.codeLine));
  root.querySelectorAll('.code-walk-line').forEach(b=>b.classList.toggle('selected',b===button));
  if(activate)root.querySelectorAll('.code-walk-line').forEach(b=>b.tabIndex=b===button?0:-1);
}
let editorCodeModel=null;
function updateEditorExplanation() {
  const editor=document.querySelector('#code-editor'),panel=document.querySelector('#editor-explanation');if(!editor||!panel)return;
  if(!editorCodeModel||editorCodeModel.source!==editor.value)editorCodeModel=codeModel(editor.value);
  const index=editor.value.slice(0,editor.selectionStart).split('\n').length-1;
  panel.innerHTML=codeExplanationHTML(editorCodeModel,index);
}
function editorCoachHTML() {
  return `<section class="panel editor-coach no-terms"><h3>Что означает код, который я пишу?</h3><p>Поставь курсор на непонятную строку в редакторе выше — здесь появится разбор её синтаксиса и функций. На телефоне достаточно коснуться строки. Если вызов занимает несколько строк, аргументы разбираются вместе.</p><div id="editor-explanation" class="code-explanation" role="region" tabindex="-1" aria-label="Объяснение строки курсора"></div></section>`;
}
document.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const b=e.target.closest('[data-code-line]');if(b)selectCodeLine(b);});
document.addEventListener('focusin',e=>{const b=e.target.closest('[data-code-line]');if(b)selectCodeLine(b,true);});
document.addEventListener('click',e=>{const b=e.target.closest('[data-code-line]');if(b)selectCodeLine(b,true);});
document.addEventListener('click',e=>{
  if(!e.target.closest('[data-code-explain]'))return;
  updateEditorExplanation();const panel=document.querySelector('#editor-explanation');
  panel?.scrollIntoView({block:'center',behavior:'smooth'});panel?.focus({preventScroll:true});
});
document.addEventListener('keydown',e=>{
  const b=e.target.closest('[data-code-line]');if(!b||!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
  const rows=[...b.closest('.code-walk').querySelectorAll('[data-code-line]')],index=rows.indexOf(b);
  const next=e.key==='Home'?0:e.key==='End'?rows.length-1:Math.max(0,Math.min(rows.length-1,index+(e.key==='ArrowDown'?1:-1)));
  e.preventDefault();rows[next].focus();
});
