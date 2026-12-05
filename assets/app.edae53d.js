let tg=window.Telegram&&Telegram.WebApp;let telegramBootSyncDone=false;
if(tg){try{tg.ready();tg.expand();if(typeof tg.disableVerticalSwipes==='function')tg.disableVerticalSwipes();}catch(e){}}
const $=s=>document.querySelector(s);
const FLAG={ru:'<img class="game-icon" src="assets/icons/flag_russia.v2.webp">',en:'<img class="game-icon" src="assets/icons/flag_uk.v2.webp">',uk:'<img class="game-icon" src="assets/icons/flag_ukraine.v2.webp">'},NAME={ru:'Русский',en:'English',uk:'Українська'};

/* ===== ТЕКСТЫ ===== */
const T={
ru:{title:'Буквоград',tag:'Собирай слова.\nПрокачивай мозг!',play:'Играть',tg:'Войти через Telegram',pick:'Выбор уровня',normal:'Обычный',erud:'Эрудит',daily:'Ежедневный уровень',lvl:'Уровень',done:'Уровень пройден!',wordFound:'Слово найдено!',progress:'Найдено',time:'Время',words:'Слова',next:'Следующий',doubleReward:'Посмотреть рекламу и получить х2 монет',doubleClaimed:'Награда х2 получена',shop:'Магазин подсказок',bl:'Показать букву',bw:'Открыть слово',bp:'Перемешать буквы',buy:'Купить',back:'Назад',rate:'Рейтинг чата',your:'Твой результат',place:'Место',chats:'На главную',set:'Настройки',lang:'Язык:',sfx:'Звуковые эффекты',mus:'Музыка',ntf:'Уведомления',about:'О игре',sup:'Поддержка',chl:'Выберите язык',ok:'OK',poor:'Не хватает монет',found:'Уже найдено',soon:'Скоро',pause:'Пауза',cont:'Продолжить',tolv:'К уровням',noHint:'В режиме «Эрудит» подсказок нет',dailyDone:'Сегодня уже пройден',bonus:'бонус-слово',reset:'Сбросить прогресс',resetOk:'Нажми ещё раз',hi:'Привет',bought:'Куплено!',aboutT:'Буквоград v0.1',supT:'Поддержка появится позже',locked:'Сначала пройди предыдущий',tutorialTitle:'Как играть',tutorialText:'Проводи пальцем по буквам, чтобы составлять слова. Найденные слова откроют клетки на поле.',tutorialOk:'Понятно',me:'Ты',adTitle:'Награды за рекламу',adInfo:'До 10 просмотров в день на все награды',adCoins:'+60 монет',adLetter:'Открыть букву',adShuffle:'Перемешать',adWord:'Открыть слово',vipTitle:'VIP без рекламы',vipInfo:'7 дней без рекламы · без автопродления',vipBuy:'Активировать VIP',vipActive:'VIP активен до',vipActiveShort:'Активен',vipActivated:'VIP активирован!',vipProcessing:'Платёж получен. VIP активируется…',vipPaymentError:'Не удалось открыть оплату',friendsTitle:'Друзья',referralTitle:'Приглашай друзей в Буквоград',referralDescription:'Друг запустит игру по твоей ссылке — ты получишь 100 монет!',referralInvited:'Приглашено',referralEarned:'Заработано монет',referralShare:'Поделиться',referralCopy:'Копировать',referralFriend:'Друг',referralEmpty:'Пока нет приглашённых друзей',referralLoading:'Загрузка…',referralOpenTelegram:'Открой игру через Telegram',referralShareText:'Присоединяйся к Буквограду! 🎁',referralCopied:'Ссылка скопирована',referralCopyFailed:'Не удалось скопировать ссылку',referralLoadError:'Не удалось загрузить список друзей',languageFoot:'Язык можно изменить в настройках игры',selectLanguage:'Выбрать'},
uk:{title:'Буквоград',tag:'Складай слова.\nТренуй мозок!',play:'Грати',tg:'Увійти через Telegram',pick:'Вибір рівня',normal:'Звичайний',erud:'Ерудит',daily:'Щоденний рівень',lvl:'Рівень',done:'Рівень пройдено!',wordFound:'Слово знайдено!',progress:'Знайдено',time:'Час',words:'Слова',next:'Наступний',doubleReward:'Переглянути рекламу й отримати х2 монет',doubleClaimed:'Нагороду х2 отримано',shop:'Магазин підказок',bl:'Показати літеру',bw:'Відкрити слово',bp:'Перемішати літери',buy:'Купити',back:'Назад',rate:'Рейтинг чату',your:'Твій результат',place:'Місце',chats:'На головну',set:'Налаштування',lang:'Мова:',sfx:'Звукові ефекти',mus:'Музика',ntf:'Сповіщення',about:'Про гру',sup:'Підтримка',chl:'Оберіть мову',ok:'OK',poor:'Не вистачає монет',found:'Вже знайдено',soon:'Скоро',pause:'Пауза',cont:'Продовжити',tolv:'До рівнів',noHint:'У режимі «Ерудит» підказок немає',dailyDone:'Сьогодні вже пройдено',bonus:'бонус-слово',reset:'Скинути прогрес',resetOk:'Натисни ще раз',hi:'Привіт',bought:'Куплено!',aboutT:'Буквоград v0.1',supT:'Підтримка з’явиться пізніше',locked:'Спочатку пройди попередній',tutorialTitle:'Як грати',tutorialText:'Проведи пальцем по літерах, щоб складати слова. Знайдені слова відкриють клітинки на полі.',tutorialOk:'Зрозуміло',me:'Ти',adTitle:'Нагороди за рекламу',adInfo:'До 10 переглядів на день для всіх нагород',adCoins:'+60 монет',adLetter:'Відкрити літеру',adShuffle:'Перемішати',adWord:'Відкрити слово',vipTitle:'VIP без реклами',vipInfo:'7 днів без реклами · без автоподовження',vipBuy:'Активувати VIP',vipActive:'VIP активний до',vipActiveShort:'Активний',vipActivated:'VIP активовано!',vipProcessing:'Платіж отримано. VIP активується…',vipPaymentError:'Не вдалося відкрити оплату',friendsTitle:'Друзі',referralTitle:'Запрошуй друзів до Буквограда',referralDescription:'Друг запустить гру за твоїм посиланням — ти отримаєш 100 монет!',referralInvited:'Запрошено',referralEarned:'Зароблено монет',referralShare:'Поділитися',referralCopy:'Копіювати',referralFriend:'Друг',referralEmpty:'Поки немає запрошених друзів',referralLoading:'Завантаження…',referralOpenTelegram:'Відкрий гру через Telegram',referralShareText:'Приєднуйся до Буквограда! 🎁',referralCopied:'Посилання скопійовано',referralCopyFailed:'Не вдалося скопіювати посилання',referralLoadError:'Не вдалося завантажити список друзів',languageFoot:'Мову можна змінити в налаштуваннях гри',selectLanguage:'Обрати'},
en:{title:'Bukvograd',tag:'Build words.\nTrain your brain!',play:'Play',tg:'Sign in with Telegram',pick:'Select level',normal:'Normal',erud:'Genius',daily:'Daily level',lvl:'Level',done:'Level complete!',wordFound:'Word found!',progress:'Found',time:'Time',words:'Words',next:'Next',doubleReward:'Watch an ad to get 2× coins',doubleClaimed:'2× reward received',shop:'Hint shop',bl:'Show a letter',bw:'Reveal a word',bp:'Shuffle letters',buy:'Buy',back:'Back',rate:'Chat ranking',your:'Your result',place:'Rank',chats:'Home',set:'Settings',lang:'Language:',sfx:'Sound effects',mus:'Music',ntf:'Notifications',about:'About',sup:'Support',chl:'Choose language',ok:'OK',poor:'Not enough coins',found:'Already found',soon:'Coming soon',pause:'Paused',cont:'Resume',tolv:'To levels',noHint:'No hints in Genius mode',dailyDone:'Already done today',bonus:'bonus word',reset:'Reset progress',resetOk:'Tap again to confirm',hi:'Hi',bought:'Purchased!',aboutT:'Bukvograd v0.1',supT:'Support is coming later',locked:'Beat the previous level first',tutorialTitle:'How to play',tutorialText:'Drag your finger across the letters to make words. Found words will reveal tiles on the board.',tutorialOk:'Got it',me:'You',adTitle:'Ad rewards',adInfo:'Up to 10 views per day across all rewards',adCoins:'+60 coins',adLetter:'Reveal a letter',adShuffle:'Shuffle',adWord:'Reveal a word',vipTitle:'Ad-free VIP',vipInfo:'7 days ad-free · no auto-renewal',vipBuy:'Activate VIP',vipActive:'VIP active until',vipActiveShort:'Active',vipActivated:'VIP activated!',vipProcessing:'Payment received. Activating VIP…',vipPaymentError:'Could not open payment',friendsTitle:'Friends',referralTitle:'Invite friends to Bukvograd',referralDescription:'Your friend starts the game using your link — you get 100 coins!',referralInvited:'Invited',referralEarned:'Coins earned',referralShare:'Share',referralCopy:'Copy',referralFriend:'Friend',referralEmpty:'No invited friends yet',referralLoading:'Loading…',referralOpenTelegram:'Open the game through Telegram',referralShareText:'Join Bukvograd! 🎁',referralCopied:'Link copied',referralCopyFailed:'Could not copy the link',referralLoadError:'Could not load friends list',languageFoot:'You can change the language in game settings',selectLanguage:'Select'}
};

/* ===== УРОВНИ (слова; буквы для колеса считаются автоматически) ===== */
const LEVEL_SEEDS={
ru:[["КО\u0422","ТОК"],["ДОМ","МОД"],["СОН","НОС"],["ПОРТ","РОТ","ТОР","ПОТ","ТОП"],["СЛОН","СОЛ","ЛОС","НОС","СОН"],["МАРТ","ТРАМ","РАМ","МАТ"],["ЛИСА","СИЛА","ЛИС"],["ВОДА","ДВОР","ВОР","ДАР","ОРДА"],["СТОЛ","СОЛ","ЛОТ"],["РОЗА","ЗОРА","РАЗ"]],
uk:[["КІТ","ТІК"],["ДІМ","МІД"],["СОН","НОС"],["ПОРТ","ТОП","ПОТ"],["СЛОН","НОС","СОН"],["ВОДА","ДАР","ОРДА"],["ЛИСА","СИЛА"],["РОЗА","ЗОРА","РАЗ"],["СТІЛ","ЛІС"],["МІСТО","СІМ"]],
en:[["CAT","ACT"],["DOG","GOD"],["STUN","SUN","NUT","NUTS"],["STAR","RATS","ART","RAT"],["LAKE","LEAK","KALE","ALE"],["PEAR","REAP","PARE","APE"],["BEAR","BARE","BAR","ARE"],["TIME","ITEM","MITE","EMIT"],["STONE","NOTES","TONE","NOTE","ONSET"],["PLANET","PLATE","PANEL","PLAN","LEAN"]]
};
/* Curated everyday vocabulary. New levels are formed from distinct, intersecting dictionary words;
   every generated pair is checked by the same crossword placer used by gameplay. */
const WORD_BANK={
ru:"АВТОБУС АВТОР АДРЕС АКТЕР АРБУЗ АРКА БАНАН БАНКА БАРАН БАРС БАТОН БЕРЕГ БИЛЕТ БОБЕР БОКАЛ БОЛОТО БОРОДА БОЧКА БУКВА БУКЕТ БУРАН БУТЕР БЫК ВАГОН ВАЗА ВЕТЕР ВЕТОЧКА ВИНО ВОЛНА ВОРОТА ВОРОН ВОРОТА ВОРОБЕЙ ВОСК ВОСТОК ВРАЧ ГАЗЕТА ГАРАЖ ГИТАРА ГЛАЗ ГНЕЗДО ГОРА ГОРОД ГРАФ ГРИБ ГРУША ДВЕРЬ ДЕРЕВО ДИВАН ДОСКА ДРУГ ДУБ ДЫМ ЕДА ЕНОТ ЖАР ЖИВОТ ЖУК ЗАБОР ЗАВОД ЗАКАТ ЗАМОК ЗАПАХ ЗАРЯ ЗВЕЗДА ЗВЕРЬ ЗЕБРА ЗЕМЛЯ ЗЕРНО ЗИМА ЗОНТ ИГРА ИЗБА ИКРА ИМЯ ИСКРА КАБАН КАБИНА КАЗАК КАЛИНА КАМЕНЬ КАНАТ КАПЛЯ КАРТА КАРТОН КАССА КАТЕР КАЧЕЛИ КЕДР КИНО КИРПИЧ КИСТЬ КЛАД КЛАСС КЛЕЙ КЛЕН КЛЕТКА КЛУБ КНИГА КОБРА КОЖА КОЗА КОЛЕСО КОЛОС КОМАР КОМЕТА КОМОД КОНЬ КОРА КОРЗИНА КОРОВА КОСА КОСТЬ КОТЕЛ КОФЕ КРАБ КРАН КРАСКА КРЕМ КРЕСТ КРОТ КРУГ КРЫША КУБ КУКЛА КУПОЛ КУСТ ЛАМПА ЛАПА ЛАСТИК ЛЕВ ЛЕД ЛЕНТА ЛЕС ЛИМОН ЛИСТ ЛОДКА ЛОЖКА ЛОПАТА ЛОСЬ ЛУК ЛУНА МАГАЗИН МАЙКА МАК МАЛИНА МАРКА МАСКА МАЯК МЕД МЕДАЛЬ МЕЛ МЕТРО МЕШОК МИР МОДА МОЗГ МОЛОКО МОСТ МУЗЕЙ МУХА МЯЧ НАБОР НАРОД НОГА НОЖ НОРА НОС ОАЗИС ОБЛАКО ОБУВЬ ОВЕС ОВЦА ОГОНЬ ОГУРЕЦ ОКНО ОЛЕНЬ ОРЕХ ОРЕЛ ОСТРОВ ОТЕЛЬ ПАЛЕЦ ПАЛКА ПАРК ПАРУС ПАУК ПЕНАЛ ПЕРО ПЕСОК ПЕТУХ ПЕЧЬ ПИРОГ ПИРАТ ПИСЬМО ПЛАН ПЛАТЬЕ ПЛОД ПЛОТ ПЛЯЖ ПОДАРОК ПОЛЕ ПОЛКА ПОМПА ПОРОГ ПОТОК ПОЧТА ПРАВДА ПРЯНИК ПРУД ПТИЦА ПУГОВИЦА ПУШКА РАДАР РАДИО РАК РАКЕТА РАМА РАНА РЕКА РЕМЕНЬ РЕПА РИС РОБОТ РОЗА РОЙ РОМАШКА РОТ РУКА РУЧКА РЫБА РЫНОК РЫСЬ САЛАТ САПОГ САХАР СВЕТ СВЕЧА СЕЛО СЕМЯ СЕНО СЕРДЦЕ СЕТЬ СИТО СКАЛА СКЛАД СКОВОРОДА СЛОВО СЛОН СМЕХ СНЕГ СОБАКА СОВА СОК СОЛЬ СОСНА СОТЫ СПОРТ СТАДО СТАКАН СТАНОК СТАРТ СТЕНА СТОЛ СТОПА СТРАХ СУМКА СУП СУХАРЬ СЫР ТАНЕЦ ТАРЕЛКА ТЕАТР ТЕЛЕФОН ТЕМА ТЕНЬ ТЕПЛО ТИГР ТКАНЬ ТРАВА ТРАКТОР ТРУБА ТРУД ТУЧА УГОЛ УДАЧА УЖИН УЗОР УЛИЦА УМ УТКА УХО ФАКЕЛ ФАРА ФЕРМА ФИЛЬМ ФЛАГ ФОНАРЬ ФОТО ФРУКТ ХАЛАТ ХЛЕБ ХОБОТ ХОЛОД ХОР ХРАМ ЦВЕТОК ЦИФРА ЧАЙ ЧАС ЧАША ЧЕЛОВЕК ЧЕРЕП ЧЕСНОК ЧИСЛО ЧИСТОТА ЧУДО ШАР ШАРФ ШАХТА ШИШКА ШКОЛА ШЛЯПА ШУБА ЩЕКА ЭКРАН ЭЛЬФ ЮЛА ЮМОР ЯБЛОКО ЯГОДА ЯКОРЬ ЯМА ЯРМАРКА".split(" "),
uk:"АВТОБУС АВТОР АДРЕС АКТОР АРБУЗ АРКА БАНАН БАНКА БАРАН БЕРЕГ БІЛЕТ БОБЕР БОКАЛ БОЛОТО БОРОДА БОЧКА БУКВА БУКЕТ БУРАН БУТЕР БИК ВАГОН ВАЗА ВЕЖА ВЕНТИЛЬ ВЕРБА ВЕЧІР ВІТЕР ВІТКА ВІКНО ВІНО ВОВК ВОДА ВОГОНЬ ВОРОТА ВОРОН ВОСК ВОСТОК ВРАЧ ГАЗЕТА ГАРАЖ ГІТАРА ГЛАЗ ГНІЗДО ГОРА ГОРОД ГРАФ ГРИБ ГРУША ДВЕРІ ДЕРЕВО ДИВАН ДОШКА ДРУГ ДУБ ДИМ ЇЖА ЄНОТ ЖАР ЖИТО ЖУК ЗАБІР ЗАВОД ЗАКАТ ЗАМОК ЗАПАХ ЗАРЯ ЗІРКА ЗВІР ЗЕБРА ЗЕМЛЯ ЗЕРНО ЗИМА ЗОНТ ГРА ІКРА ІМЯ ІСКРА КАБАН КАБІНА КАЗАК КАЛИНА КАМІНЬ КАНАТ КАПЛЯ КАРТА КАРТОН КАСА КАТЕР КАЧКА КЕДР КІНО КИРПИЧ КИСТЬ КЛАД КЛАС КЛЕЙ КЛЕН КЛІТКА КЛУБ КНИГА КОБРА КОЖА КОЗА КОЛЕСО КОЛОС КОМАР КОМЕТА КОМОД КІНЬ КОРА КОРОВА КОСА КІСТКА КОТЕЛ КАВА КРАБ КРАН КРАСКА КРЕМ КРЕСТ КРОТ КРУГ КРИША КУБ КУКЛА КУПОЛ КУЩ ЛАМПА ЛАПА ЛАСТИК ЛЕВ ЛІД ЛЕНТА ЛІС ЛИМОН ЛИСТ ЛОДКА ЛОЖКА ЛОПАТА ЛОСЬ ЛУК ЛУНА МАГАЗИН МАЙКА МАК МАЛИНА МАРКА МАСКА МАЯК МЕД МЕДАЛЬ МЕЛ МЕТРО МІШОК МИР МОДА МОЗОК МОЛОКО МІСТ МУЗЕЙ МУХА МЯЧ НАБІР НАРОД НОГА НІЖ НОРА НІС ОАЗИС ОЛЕНЬ ОРЕХ ОРЕЛ ОСТРІВ ОТЕЛЬ ПАЛЕЦЬ ПАЛКА ПАРК ПАРУС ПАВУК ПЕНАЛ ПЕРО ПІСОК ПІВЕНЬ ПІЧ ПИРІГ ПІРАТ ЛИСТ ПЛАН ПЛАТТЯ ПЛІД ПЛІТ ПЛЯЖ ПОДАРУНОК ПОЛЕ ПОЛИЦЯ ПОРОГ ПОТІК ПОШТА ПРАВДА ПРЯНИК СТАВОК ПТАХ ПУГОВИЦЯ РАДАР РАДІО РАК РАКЕТА РАМА РАНА РІКА РЕМІНЬ РЕПА РИС РОБОТ РОЗА РІЙ РОМАШКА РОТ РУКА РУЧКА РИБА РИНОК РИСЬ САЛАТ ЧОБОТ ЦУКОР СВІТЛО СВІЧКА СЕЛО НАСІННЯ СІНО СЕРЦЕ СІТЬ СИТО СКАЛА СКЛАД СКОВОРОДА СЛОВО СЛОН СМІХ СНІГ СОБАКА СОВА СІК СІЛЬ СОСНА СОТИ СПОРТ СТАДО СТАКАН ВЕРСТАТ СТАРТ СТІНА СТІЛ СТОПА СТРАХ СУМКА СУП СУХАР ТАНЕЦЬ ТАРІЛКА ТЕАТР ТЕЛЕФОН ТЕМА ТІНЬ ТЕПЛО ТИГР ТКАНИНА ТРАВА ТРАКТОР ТРУБА ПРАЦЯ ХМАРА УГОЛ УДАЧА ВЕЧЕРЯ ВІЗЕРУНОК ВУЛИЦЯ РОЗУМ КАЧКА ВУХО ФАКЕЛ ФАРА ФЕРМА ФІЛЬМ ПРАПОР ЛІХТАР ФОТО ФРУКТ ХАЛАТ ХЛІБ ХОБОТ ХОЛОД ХОР ХРАМ КВІТКА ЦИФРА ЧАЙ ЧАС ЧАША ЛЮДИНА ЧЕРЕП ЧАСНИК ЧИСЛО ЧИСТОТА ДИВО ШАР ШАРФ ШАХТА ШИШКА ШКОЛА КАПЕЛЮХ ЩОКА ЕКРАН ЕЛЬФ ЮЛА ГУМОР ЯБЛУКО ЯГОДА ЯКІР ЯМА ЯРМАРОК".split(" "),
en:"ABLE ABOUT ABOVE ACT AGE AIR AIRPORT ALARM ALBUM ALERT ALLEY ALONE ANGEL ANIMAL ANSWER APPLE APRIL AREA ARM ARMY ART ASH ASIA AUDIO AUNT AUTO BABY BACK BADGE BAG BAKE BALL BANK BASE BASIC BEACH BEAR BEAT BEAUTY BEE BELL BELT BERRY BIRD BIRTH BLACK BLADE BLANK BLOCK BLOOD BLUE BOARD BOAT BODY BONE BOOK BOOT BORDER BOTTLE BOX BRAIN BRANCH BRAVE BREAD BREAK BRICK BRIDGE BRIGHT BROAD BROWN BRUSH BUBBLE BUDGET BUILD BULB BUNCH BURST BUS BUTTER BUTTON CABLE CAKE CAMERA CAMP CANAL CANDLE CANDY CAP CAR CARD CARE CARGO CARPET CARRY CART CASE CASH CAT CAVE CELL CHAIR CHALK CHANCE CHANGE CHART CHEESE CHEST CHIEF CHILD CHOICE CHURCH CIRCLE CITY CLASS CLEAN CLEAR CLOCK CLOUD COACH COAST COAT COFFEE COLOR COMIC CORNER COTTON COUNT COUNTRY COURT COVER CRAFT CREAM CREW CROWN CUP CURVE DANCE DARK DATA DATE DAWN DAY DEAL DEAR DECK DEER DELAY DELTA DEPTH DESK DETAIL DIARY DICE DIET DINNER DISH DOCK DOCTOR DOG DOLL DOOR DOUBT DRAFT DRAGON DREAM DRESS DRINK DRIVE DROP DRUM DUCK DUST EAR EARTH EAST EASY ECHO EDGE EDIT EGG EIGHT ELBOW ELDER ELECTRIC ELEPHANT EMPTY END ENGINE ENJOY ENTER EQUAL ERROR EVENT EXAM EXAMPLE FACE FACT FAIR FAITH FALL FAMILY FARM FAST FATHER FEAST FEATHER FIELD FIGURE FILM FINAL FIRE FISH FLAG FLAME FLASH FLAT FLOOR FLOWER FLY FOCUS FOOD FOOT FORCE FOREST FORM FRAME FREE FRESH FRIEND FRONT FRUIT GAME GARDEN GATE GEAR GIFT GIRL GLASS GLOVE GOAL GOLD GOOD GOOSE GRACE GRADE GRAIN GRAPE GRASS GREAT GREEN GROUP GROUND GUARD GUESS GUEST GUIDE GUM GYM HABIT HAIR HALF HALL HAMMER HAND HAPPY HARBOR HARD HARM HAT HEAD HEART HEAT HEAVEN HEDGE HEIGHT HELLO HONEY HOPE HORSE HOUSE HUMAN HUNGER HUNT ICE IDEA IMAGE IRON ISLAND ITEM JACKET JAR JAZZ JEWEL JOB JOIN JOKE JOURNEY JUDGE JUICE JUMP JUNGLE KEY KID KIND KING KITE KNEE KNIFE KNOCK KNOW LABEL LAKE LAMP LAND LANE LARGE LASER LAST LATE LAUGH LAYER LEAF LEARN LEASE LEAST LEATHER LEFT LEG LEMON LENDER LEVEL LIGHT LIMIT LINE LION LIST LIVER LOAD LOAN LOCAL LOCK LOGIC LONE LONG LOOK LOOP LOT LOVE LUCK LUNCH MACHINE MAGIC MAIL MAIN MAJOR MAKE MALE MANGO MAP MARCH MARKET MASK MATCH MATERIAL MEAL MEAN MEASURE MEAT MEDIA MEMORY MENU METAL METER MIDDLE MILK MIND MINE MINUTE MIRROR MODEL MONEY MONTH MOON MORNING MOTHER MOTOR MOUSE MOUTH MOVIE MUSIC NAIL NAME NARROW NATION NATURE NEAR NECK NEED NERVE NEST NET NEWS NIGHT NOBLE NOISE NORTH NOTE NOVEL NURSE OAK OCEAN OFFER OFFICE OIL OLIVE ONION OPEN ORANGE ORDER ORGAN OTHER OVEN OWNER OX PAGE PAINT PAIR PANEL PAPER PARADE PARENT PARK PART PARTY PASS PAST PATH PEACE PEAR PEN PENCIL PEOPLE PEPPER PERIOD PERSON PET PHONE PHOTO PIANO PICK PIECE PILOT PINK PIPE PLACE PLANE PLANET PLANT PLATE POINT POLAR POOL POWER PRESS PRICE PRIDE PRIME PRINT PRIZE PROBLEM PROCESS PRODUCT PROGRAM PROJECT PROMISE PROOF PUBLIC PUPIL PURPLE PURPOSE QUEEN QUESTION QUICK QUIET RACE RADIO RAIN RAISE RANGE RATE RATIO REACH READER READY REAL REASON RECORD RED REEF REFLEX REGION RELIEF REMAIN REMOTE REPAIR REPEAT REPORT RESCUE REST RESULT RETURN RICE RICH RIDE RIGHT RING RIVER ROAD ROBOT ROCK ROLE ROOF ROOM ROOT ROPE ROSE ROUND ROUTE RULE RULER RUN SAFE SAIL SALAD SALT SAME SAND SCALE SCENE SCHOOL SCIENCE SCORE SCREEN SEA SEARCH SEASON SEAT SECOND SECRET SECTION SEED SELECT SELF SENSE SERIES SERVE SET SEVEN SHADE SHADOW SHAPE SHARE SHEEP SHEET SHELL SHIELD SHIP SHIRT SHOCK SHOE SHOP SHORE SHORT SHOW SHOWER SIGHT SIGN SILK SILVER SIMPLE SINGER SINGLE SISTER SIZE SKILL SKIN SKY SLEEP SLICE SLIDE SLOW SMALL SMART SMILE SMOKE SNAKE SNOW SOAP SOCK SOFT SOLAR SOLID SONG SOUND SOUTH SPACE SPARE SPEAK SPEED SPELL SPEND SPICE SPIDER SPIRIT SPLASH SPORT SPRING SQUARE STAGE STAIR STAMP STAR START STATE STEAM STEEL STEP STICK STONE STORE STORM STORY STRANGE STREET STRING STRIP STUDY STYLE SUGAR SUIT SUMMER SUN SUPER SUPPLY SURFACE SWAN SWEET SWIM TABLE TAIL TAKE TALE TALK TANK TAPE TASK TASTE TEACH TEAM TEAR TEA TEETH TEMPLE TEN TENT TERM TEST TEXT THEME THING THINK THREAD THREE THROAT THUMB THUNDER TICKET TIDE TIGER TILE TIME TIN TINY TITLE TOAST TODAY TOKEN TONE TOOL TOOTH TOPIC TOTAL TOUCH TOWER TOWN TOY TRACK TRADE TRAIN TRAVEL TREE TRICK TRIP TROUBLE TRUCK TRUE TRUST TUBE TUNE TURN TWICE TYPE UNCLE UNDER UNIT UNIVERSE UPDATE USE VALUE VASE VAST VEIL VERSE VIDEO VIEW VILLAGE VIOLET VISIT VOICE VOTE WAGON WAIT WAKE WALK WALL WAND WAR WARM WASH WATCH WATER WAVE WAY WEALTH WEATHER WEB WEEK WEIGHT WELCOME WEST WHEEL WHITE WHOLE WIDE WIFE WIND WINDOW WINE WING WINTER WIRE WISE WISH WOMAN WOOD WORD WORK WORLD WORM WORTH WRAP WRITE YARD YEAR YELLOW YOUNG ZONE".split(" ")
};
const LEVELS=Object.fromEntries(Object.keys(LEVEL_SEEDS).map(lang=>{
 const out=LEVEL_SEEDS[lang].map(x=>[...x]),seen=new Set();
 for(const seed of out)for(let a=0;a<seed.length;a++)for(let b=a+1;b<seed.length;b++)seen.add([seed[a],seed[b]].sort().join("|"));
 const bank=[...new Set(WORD_BANK[lang].filter(w=>/^[А-ЯІЇЄҐA-Z]+$/.test(w)&&w.length>=3&&w.length<=9))];
 outer:for(let i=0;i<bank.length;i++)for(let j=i+1;j<bank.length;j++){
  const pair=[bank[i],bank[j]],key=pair.slice().sort().join("|");
  if(seen.has(key)||![...pair[0]].some(ch=>pair[1].includes(ch)))continue;
  const placed=build(pair);
  if(placed.skipped.length||placed.words.length!==2||placed.letters.length>10)continue;
  out.push(pair);seen.add(key);
  if(out.length>=1000)break outer;
 }
 return [lang,out];
}));

/* ===== ОТДЕЛЬНЫЕ УРОВНИ РЕЖИМА «ЭРУДИТ» =====
   Первые 10 уровней оставлены совместимыми со старым прогрессом.
   Далее создаются уровни из трёх слов; каждый вариант проверяется crossword-построителем. */
const EXPERT_LEVELS=Object.fromEntries(Object.keys(LEVELS).map(lang=>{
 const out=LEVELS[lang].slice(0,10).map(words=>[...words]),seen=new Set();
 for(const words of out)seen.add(words.slice().sort().join("|"));
 const bank=[...new Set(WORD_BANK[lang].filter(w=>/^[А-ЯІЇЄҐA-Z]+$/.test(w)&&w.length>=3&&w.length<=7))];
 let seed=lang.split("").reduce((a,ch)=>((a*31+ch.charCodeAt(0))>>>0),2166136261);
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let tries=0;tries<60000&&out.length<1000;tries++){
  const a=bank[(rnd()*bank.length)|0],b=bank[(rnd()*bank.length)|0],d=bank[(rnd()*bank.length)|0];
  if(!a||!b||!d||a===b||a===d||b===d)continue;
  if(![...a].some(ch=>b.includes(ch)))continue;
  if(![...a,...b].some(ch=>d.includes(ch)))continue;
  const words=[a,b,d],key=words.slice().sort().join("|");
  if(seen.has(key))continue;
  const placed=build(words);
  if(placed.skipped.length||placed.words.length!==3||placed.letters.length>8||placed.rows>12||placed.cols>12)continue;
  out.push(words);seen.add(key);
 }
 if(out.length<1000)console.warn("Expert level generation produced",out.length,"levels for",lang);
 return [lang,out];
}));


/* ===== СОХРАНЕНИЕ ===== */
let S;try{S=JSON.parse(localStorage.getItem('bukvograd1'))}catch(e){}
S=Object.assign({lang:null,langSet:false,coins:125,open:0,stars:{},sfx:true,music:true,notif:true,inv:{l:1,w:0,p:0},openE:0,starsE:{},mode:'n',daily:'',tutorialSeen:false,tutorialSeenByLang:{}},S||{});
if(!S.inv)S.inv={l:1,w:0};if(S.inv.s===undefined)S.inv.s=3;if(!S.tutorialSeenByLang||typeof S.tutorialSeenByLang!=='object')S.tutorialSeenByLang={};
if(!S.lang){const c=((tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user&&tg.initDataUnsafe.user.language_code)||navigator.language||'ru').slice(0,2);S.lang=T[c]?c:'ru'}
const PROGRESS_API='https://pvfptzqevtgaxdohgjyi.supabase.co/functions/v1/player-progress';
let progressSyncTimer=0;
function telegramProgressHeaders(){
  const initData=tg&&tg.initData;
  return initData?{'Content-Type':'application/json','x-telegram-init-data':initData}:null;
}
async function syncProgressNow(method='POST',keepalive=false){
  const headers=telegramProgressHeaders();
  if(!headers)return false;
  try{
    const options={method,headers,keepalive};
    if(method==='POST')options.body=JSON.stringify({state:S});
    const response=await fetch(PROGRESS_API,options);
    if(!response.ok)throw new Error('HTTP '+response.status);
    return true;
  }catch(error){console.warn('Bukvograd cloud save is temporarily unavailable.',error);return false}
}
function flushProgressSync(){const headers=telegramProgressHeaders();if(!headers)return;try{fetch(PROGRESS_API,{method:'POST',headers,body:JSON.stringify({state:S}),keepalive:true}).catch(()=>{})}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushProgressSync()});
window.addEventListener('pagehide',flushProgressSync);
function queueProgressSync(){
  if(!telegramProgressHeaders())return;
  clearTimeout(progressSyncTimer);
  progressSyncTimer=setTimeout(()=>syncProgressNow('POST'),500);
}
const save=()=>{try{S._localUpdatedAt=Date.now();localStorage.setItem('bukvograd1',JSON.stringify(S));queueProgressSync()}catch(e){}};
if(Array.isArray(S.townRestored)&&window.bukvogradRestoreDistrict)S.townRestored.forEach(window.bukvogradRestoreDistrict);
let tu=tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user;
const t=k=>T[S.lang][k];
const LV=()=>E()?EXPERT_LEVELS[S.lang]:LEVELS[S.lang];
let levelPage=0;
const E=()=>S.mode==='e',OP=()=>E()?S.openE:S.open,ST=()=>E()?S.starsE:S.stars,today=()=>new Date().toDateString();
levelPage=Math.floor(OP()/20);
const ALPHA={ru:'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ',uk:'АБВГДЕЖЗИІКЛМНОПРСТУФХЦЧШЮЯ',en:'ABCDEFGHIJKLMNOPRSTUVWY'};
const pad=n=>String(n).padStart(2,'0');
const fmt=s=>pad(Math.floor(s/60))+':'+pad(s%60);
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
let toastT;function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),1800)}
const DISTRICTS={square:{ru:'Центральная площадь',uk:'Центральна площа',en:'Town Square'},garden:{ru:'Садовый квартал',uk:'Садовий квартал',en:'Garden District'},harbor:{ru:'Речной причал',uk:'Річкова пристань',en:'River Harbor'}};
const DISTRICT_LEVEL={square:0,garden:2,harbor:5};
const districtOpen=id=>S.open>=(DISTRICT_LEVEL[id]||0);
window.bukvogradTownSelect=id=>{
 const d=DISTRICTS[id];if(!d)return;
 const restored=(S.townRestored||[]).includes(id);
 const locked=!districtOpen(id);
 const name=d[S.lang]||d.ru;
 const title=S.lang==='uk'?'Відновлення району':S.lang==='en'?'Restore the district':'Восстановление района';
 let desc='';
 if(locked){
  if(S.lang==='uk')desc='Пройди ще '+DISTRICT_LEVEL[id]+' рівні, щоб відкрити цей район.';
  else if(S.lang==='en')desc='Complete level '+DISTRICT_LEVEL[id]+' to unlock this district.';
  else desc='Пройди ещё '+DISTRICT_LEVEL[id]+' уровня, чтобы открыть этот район.';
 }else if(restored){
  desc=S.lang==='uk'?'Цей район уже відновлено!':S.lang==='en'?'This district has been restored!':'Этот район уже восстановлен!';
 }else{
  desc=S.lang==='uk'?'Витрать 50 монет, щоб повернути району красу.':S.lang==='en'?'Spend 50 coins to bring this district back to life.':'Потрать 50 монет, чтобы вернуть району красоту.';
 }
 const action=locked?(S.lang==='uk'?'🔒 Закрито':S.lang==='en'?'🔒 Locked':'🔒 Закрыто'):(restored?(S.lang==='uk'?'Чудово!':S.lang==='en'?'Wonderful!':'Отлично!'):(S.lang==='uk'?'Відновити · 50 🪙':S.lang==='en'?'Restore · 50 🪙':'Восстановить · 50 🪙'));
 M('<div class="mod"><div class="mh"><b>🏡 '+title+'</b><button class="x" data-a="close"><img class="game-icon" src="assets/icons/close.v2.webp"></button></div><div style="text-align:center;font-size:22px;font-weight:900">'+name+'</div><div style="text-align:center;line-height:1.5">'+desc+'</div><div style="text-align:center;font-size:18px">🪙 '+S.coins+'</div><button class="btn g" data-a="restoreDistrict" data-id="'+id+'" '+(restored||locked?'disabled':'')+'>'+action+'</button></div>');
};


/* ===== ЗВУК ===== */
let AC;function beep(f,d=.12,ty='sine',v=.07){if(!S.sfx)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.type=ty;o.frequency.value=f;g.gain.value=v;o.connect(g);g.connect(AC.destination);o.start();g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.stop(AC.currentTime+d)}catch(e){}}
setInterval(()=>{if(S.music&&AC&&S.sfx!==undefined){try{const n=[262,294,330,392,440,523];const f=n[Math.random()*n.length|0];const o=AC.createOscillator(),g=AC.createGain();o.type='triangle';o.frequency.value=f;g.gain.value=.025;o.connect(g);g.connect(AC.destination);o.start();g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+.9);o.stop(AC.currentTime+.9)}catch(e){}}},1100);

/* ===== ГЕНЕРАЦИЯ КРОССВОРДА ===== */
function build(words){
  words=[...words].sort((a,b)=>b.length-a.length);
  const g={},gd={},placed=[],skipped=[],key=(r,c)=>r+','+c;
  const fits=(w,r,c,dr,dc)=>{
    if(g[key(r-dr,c-dc)]||g[key(r+dr*w.length,c+dc*w.length)])return -1;
    let x=0;
    for(let i=0;i<w.length;i++){
      const rr=r+dr*i,cc=c+dc*i,k=key(rr,cc),e=g[k];
      if(e){if(e!==w[i]||gd[k].includes(dr+','+dc))return -1;x++}
      else if(g[key(rr+dc,cc+dr)]||g[key(rr-dc,cc-dr)])return -1;
    }
    return x;
  };
  const put=(w,r,c,dr,dc)=>{
    const cells=[];
    for(let i=0;i<w.length;i++){const k=key(r+dr*i,c+dc*i);g[k]=w[i];(gd[k]=gd[k]||[]).push(dr+','+dc);cells.push(k)}
    placed.push({w,keys:cells});
  };
  put(words[0],0,0,0,1);
  for(let n=1;n<words.length;n++){
    const w=words[n];let best=null,bx=0;
    for(const k in g){
      const [kr,kc]=k.split(',').map(Number);
      for(let i=0;i<w.length;i++){
        if(w[i]!==g[k])continue;
        for(const [dr,dc] of [[0,1],[1,0]]){
          const r=kr-dr*i,c=kc-dc*i,x=fits(w,r,c,dr,dc);
          if(x>bx){bx=x;best=[r,c,dr,dc]}
        }
      }
    }
    if(best)put(w,...best);else skipped.push(w);
  }
  let minR=1e9,minC=1e9,maxR=-1e9,maxC=-1e9;
  for(const k in g){const [r,c]=k.split(',').map(Number);minR=Math.min(minR,r);minC=Math.min(minC,c);maxR=Math.max(maxR,r);maxC=Math.max(maxC,c)}
  const cells={};
  for(const k in g){const [r,c]=k.split(',').map(Number);cells[k]={r:r-minR,c:c-minC,ch:g[k],open:false}}
  const ws=placed.map(p=>({w:p.w,cells:p.keys.map(k=>cells[k]),found:false}));
  const cnt={};
  words.forEach(w0=>{const m={};[...w0].forEach(ch=>m[ch]=(m[ch]||0)+1);for(const ch in m)cnt[ch]=Math.max(cnt[ch]||0,m[ch])});
  const letters=[];for(const ch in cnt)for(let i=0;i<cnt[ch];i++)letters.push(ch);
  return{words:ws,cells,rows:maxR-minR+1,cols:maxC-minC+1,letters,skipped};
}

/* ===== USER-SUPPLIED PREMIUM BACKGROUNDS ===== */
const BUKVOGRAD_BACKGROUNDS={
 menu:"./assets/backgrounds/bg_01.v2.webp",
 levels:"./assets/backgrounds/bg_02.v2.webp",
 game:"./assets/backgrounds/bg_03.v2.webp",
 win:"./assets/backgrounds/bg_04.v2.webp",
 rating:"./assets/backgrounds/bg_05.v2.webp",
 shop:"./assets/backgrounds/bg_06.v2.webp",
 daily:"./assets/backgrounds/bg_07.v2.webp",
 language:"./assets/backgrounds/bg_08.v2.webp"
};
function applyBukvogradBackgrounds(){
 const screen=document.querySelector("#app .scr");
 let key=cur;
 if(cur==="game"&&G&&G.daily)key="daily";
 if(cur==="game"&&G&&!G.daily&&Number.isFinite(G.i))key=(G.i%2===0)?"game":"daily";
 const bg=BUKVOGRAD_BACKGROUNDS[key]||BUKVOGRAD_BACKGROUNDS.levels;
 if(bg&&screen)screen.style.setProperty("--bv-screen-bg","url('"+bg+"')");
 const language=document.querySelector("#language-screen");
 if(language&&BUKVOGRAD_BACKGROUNDS.language)language.style.setProperty("--bv-screen-bg","url('"+BUKVOGRAD_BACKGROUNDS.language+"')");
}

/* ===== ЭКРАНЫ ===== */
let cur='menu',G=null,back='levels';
const V={},A={};
function go(n){cur=n;render()}
function render(){
 document.body.classList.toggle("menu3d",cur==="menu");
 document.body.dataset.screen=cur;
 if(cur==="menu"){
  let preload=document.getElementById("selected-logo-preload");
  if(!preload){preload=document.createElement("link");preload.id="selected-logo-preload";preload.rel="preload";preload.as="image";preload.fetchPriority="high";document.head.appendChild(preload);}
  preload.href="./assets/logo-"+S.lang+".v2.webp";
 }
 $('#app').innerHTML=V[cur]();
 A[cur]&&A[cur]();
 document.querySelectorAll("#app img,#language-screen img").forEach(img=>{
  img.decoding="async";
  if(img.matches(".brand-lockup,.mascot-art,.storybook-art,.play-cta img,.menu-secondary img,.rating-short img,.settings-short img")){
   img.loading="eager";img.fetchPriority="high";
  }else{img.loading="lazy";}
 });
 applyBukvogradBackgrounds();
 document.documentElement.classList.add("app-ready");
}

V.menu=()=>`<div class="scr menu premium-home">
<div class="menu-brand menu-brand-premium"><div class="brand-copy">
<img class="brand-lockup" src="./assets/logo-${S.lang}.v2.webp" alt="${t('title')} — ${t('tag').replace(/\n/g,' ')}" draggable="false">
</div><button class="ib rating-short" data-a="rating" aria-label="Rating"><img class="game-icon" src="assets/icons/trophy.v2.webp"></button><button class="ib settings-short" data-a="settings" aria-label="Settings"><img class="game-icon" src="assets/icons/settings.v2.webp"></button></div>
<div class="storybook-scene" aria-hidden="true">
<canvas id="hero3d" aria-hidden="true"></canvas>
<img class="storybook-art" src="./bukvograd-world.svg" alt="" draggable="false">
<div class="mascot-wrap"><img class="mascot-art" id="bukvograd-mascot" src="./assets/mascot.v2.webp" alt="${S.lang==='uk'?'Кіт-мандрівник':S.lang==='en'?'Travelling cat':'Кот-путешественник'}" draggable="false"></div>
<div class="scene-letter letter-a">${S.lang==='en'?'A':'А'}</div><div class="scene-letter letter-b">${S.lang==='en'?'B':'В'}</div><div class="scene-spark sp-a">✦</div><div class="scene-spark sp-b">✧</div>
</div>
<div class="menu-bottom"><button class="btn g big play-cta" data-a="play"><span><img class="game-icon" src="assets/icons/play.v2.webp"></span> ${t('play')}</button><div class="menu-secondary"><button class="btn p" data-a="referrals">👥 ${S.lang==='uk'?'Друзі':S.lang==='en'?'Friends':'Друзья'}</button><button class="btn b" data-a="shop"><img class="game-icon" src="assets/icons/shop.v2.webp"> ${t('shop')}</button></div></div></div>`;

V.levels=()=>{
  const n=LV().length,pages=Math.ceil(n/20);
  levelPage=Math.max(0,Math.min(levelPage,pages-1));
  const first=levelPage*20,last=Math.min(first+20,n);
  let h=`<div class="scr"><div class="bar"><button class="ib" data-a="menu"><img class="game-icon" src="assets/icons/home.v2.webp"></button><b>${t('pick')}</b><button class="ib" data-a="settings"><img class="game-icon" src="assets/icons/settings.v2.webp"></button></div>
  <div class="hud"><div class="coin"><img class="game-icon" src="assets/icons/coin.v2.webp"> <b>${S.coins}</b><button class="plus" data-a="shop">+</button></div><button class="btn b" style="padding:8px 16px;font-size:16px" data-a="shop"><img class="game-icon" src="assets/icons/shop.v2.webp"> ${t('shop')}</button></div>
  <div class="tabs"><button class="tab ${E()?'':'on'}" data-a="mode" data-m="n">${t('normal')}</button><button class="tab ${E()?'on':''}" data-a="mode" data-m="e">${t('erud')}</button></div><div class="lv">`;
  for(let i=first;i<last;i++){
    if(i<=OP()){const stars=ST()[i]||0;h+=`<button class="tile${i===OP()?' cur':''}" data-a="start" data-i="${i}">${i+1}<small>${Array.from({length:3},(_,k)=>'<img class="game-icon" src="assets/icons/star.v2.webp" style="width:13px;opacity:'+(k<stars?'1':'.28')+'">').join('')}</small></button>`}
    else h+=`<div class="tile lock"><img class="game-icon" src="assets/icons/lock.v2.webp"></div>`;
  }
  return h+`</div><div class="level-pager"><button class="level-page-btn" data-a="levelPage" data-dir="-1" ${levelPage===0?'disabled':''}>‹</button><span>${levelPage+1} / ${pages}</span><button class="level-page-btn" data-a="levelPage" data-dir="1" ${levelPage>=pages-1?'disabled':''}>›</button></div><button class="daily" data-a="daily"><img class="game-icon" src="assets/icons/calendar.v2.webp"><span><b>${t('daily')}</b><small id="dt"></small></span><em><img class="game-icon" src="assets/icons/play.v2.webp"></em></button></div>`;
};
A.levels=()=>tick();
function tick(){
 const e=$('#dt');
 if(e){const d=new Date(),m=new Date(d);m.setHours(24,0,0,0);const s=Math.floor((m-d)/1000);e.innerHTML='<img class="game-icon" src="assets/icons/timer.v2.webp"> '+pad(Math.floor(s/3600))+':'+pad(Math.floor(s%3600/60))+':'+pad(s%60)}
 if(G&&G.e&&!G.over&&!G.paused){
  const remaining=Math.max(0,180-elapsed()),clock=$('#expert-clock');
  if(clock)clock.textContent=fmt(remaining);
  if(remaining===0){
   G.over=true;G.timeout=true;
   const msg=S.lang==='uk'?'Час вичерпано! Спробуй ще раз.':S.lang==='en'?'Time is up! Try again.':'Время вышло! Попробуй ещё раз.';
   const retry=S.lang==='uk'?'Повторити':S.lang==='en'?'Try again':'Повторить';
   M('<div class="mod"><div class="mh"><b>⏱ '+msg+'</b></div><button class="btn g" data-a="expertRetry">'+retry+'</button><button class="btn p" data-a="tolv">'+t('tolv')+'</button></div>');
  }
 }
}
setInterval(tick,1000);

function start(i,daily){
  const levelList=daily?LEVELS[S.lang]:LV();
  const b=build(levelList[i]),e=E()&&!daily;let letters=shuf(b.letters);
  if(e){
   const al=shuf(ALPHA[S.lang].split('').filter(c=>!b.letters.includes(c)));
   letters=shuf([...letters,...al.slice(0,2)]);
  }
  G={i,daily:!!daily,e,words:b.words,cells:b.cells,rows:b.rows,cols:b.cols,letters,bonus:b.skipped,bf:[],used:0,t0:Date.now(),acc:0};
  go('game');
  if(!S.tutorialSeenByLang[S.lang]){M(`<div class="mod"><div class="mh"><b><img class="game-icon" src="assets/icons/puzzle.v2.webp"> ${t('tutorialTitle')}</b></div><div style="font-size:18px;line-height:1.5;text-align:center;padding:8px 4px">${t('tutorialText')}</div><button class="btn g" data-a="tutorialDone">${t('tutorialOk')}</button></div>`);}
}
V.game=()=>{
  const n=G.letters.length,R=92,C=130;
  const gs=G.e?'':(G.used===0?3:G.used<=1?2:1),gst=gs?`<span class="game-stars">${Array.from({length:3},(_,i)=>'<img class="game-icon" src="assets/icons/star.v2.webp" style="width:15px;opacity:'+(i<gs?'1':'.25')+'">').join('')}</span>`:'';
  const lt=G.letters.map((ch,i)=>{const a=-Math.PI/2+i*2*Math.PI/n;return`<div class="lt" style="left:${C+R*Math.cos(a)-25}px;top:${C+R*Math.sin(a)-25}px">${ch}</div>`}).join('');
  return `<div class="scr"><div class="hud"><button class="ib" data-a="pause"><img class="game-icon" src="assets/icons/pause.v2.webp"></button>
  <div class="coin"><img class="game-icon" src="assets/icons/coin.v2.webp"> <b id="cn">${S.coins}</b><button class="plus" data-a="shop">+</button></div>
  <div class="lvb">${t('lvl')} ${G.i+1}${G.daily?' <img class="game-icon" src="assets/icons/calendar.v2.webp">':G.e?' 🧠':''}${gst}${G.e?' <span id="expert-clock" class="expert-clock">03:00</span>':''}</div></div>
  <div class="game-progress"><span>${t('progress')}</span><div class="track"><div class="fill" id="progress-fill"></div></div><span class="count" id="progress-count">0/${G.words.length}</span></div>
  <div id="gridw"><div id="grid"></div></div><div id="prev"></div>
  <div class="wheelw"><button class="ib sq l" data-a="shuf"><img class="game-icon" src="assets/icons/refresh.v2.webp"><i>${S.inv.s}</i></button>
  <div id="wheel">${lt}<svg id="trail" viewBox="0 0 260 260"></svg></div>
  <button class="ib sq r" data-a="hint"><img class="game-icon" src="assets/icons/bulb.v2.webp"><i>${S.inv.l}</i></button><button class="ib sq r2" data-a="hintw"><img class="game-icon" src="assets/icons/wand.v2.webp"><i>${S.inv.w}</i></button></div></div>`;
};
function updateProgress(){
  if(!G)return;
  const found=G.words.filter(w=>w.found).length,total=G.words.length;
  const fill=$('#progress-fill'),count=$('#progress-count');
  if(fill)fill.style.width=(total?found/total*100:0)+'%';
  if(count)count.textContent=found+'/'+total;
}
function drawGrid(){
  const gp=4,sz=Math.max(24,Math.min(46,Math.floor((Math.min(innerWidth,480)-40)/G.cols)-gp,Math.floor(innerHeight*.36/G.rows)-gp));
  let h='';for(const k in G.cells){const c=G.cells[k];h+=`<div class="cell${c.open?' op':''}" style="left:${c.c*(sz+gp)}px;top:${c.r*(sz+gp)}px;width:${sz}px;height:${sz}px;font-size:${Math.floor(sz*.6)}px">${c.open?c.ch:''}</div>`}
  const g=$('#grid');g.style.width=G.cols*(sz+gp)-gp+'px';g.style.height=G.rows*(sz+gp)-gp+'px';g.innerHTML=h;
}
A.game=()=>{
  drawGrid();updateProgress();
  const w=$('#wheel'),n=G.letters.length,R=92,C=130;
  const P=G.letters.map((_,i)=>{const a=-Math.PI/2+i*2*Math.PI/n;return[C+R*Math.cos(a),C+R*Math.sin(a)]});
  let sel=[],pt=null,down=false;
  const pos=e=>{const r=w.getBoundingClientRect();return[(e.clientX-r.left)*260/r.width,(e.clientY-r.top)*260/r.height]};
  const hit=p=>P.findIndex(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<30);
  const draw=()=>{
    const pts=sel.map(i=>P[i]);if(pt&&down&&pts.length)pts.push(pt);
    $('#trail').innerHTML=pts.length>1?`<polyline points="${pts.map(p=>p.join(',')).join(' ')}"/>`:'';
    [...w.querySelectorAll('.lt')].forEach((el,i)=>el.classList.toggle('on',sel.includes(i)));
    const pv=$('#prev');pv.textContent=sel.map(i=>G.letters[i]).join('');pv.classList.toggle('show',sel.length>0);
  };
  w.onpointerdown=e=>{const p=pos(e),i=hit(p);if(i<0)return;down=true;try{w.setPointerCapture(e.pointerId)}catch(x){}sel=[i];pt=p;beep(520,.05);draw()};
  w.onpointermove=e=>{if(!down)return;const p=pos(e);pt=p;const i=hit(p);
    if(i>=0){if(sel.length>1&&sel[sel.length-2]===i)sel.pop();else if(!sel.includes(i)){sel.push(i);beep(520+sel.length*60,.05)}}draw()};
  const up=()=>{if(!down)return;down=false;const wd=sel.map(i=>G.letters[i]).join('');sel=[];draw();submit(wd)};
  w.onpointerup=up;w.onpointercancel=up;
};
function submit(wd){
  if(!G||G.over||wd.length<2)return;
  const w=G.words.find(x=>x.w===wd);
  if(w){if(w.found){toast(t('found'));beep(250);return}w.cells.forEach(c=>c.open=true);beep(760,.18);check();if(!G.over)toast(t('wordFound'))}
  else if(G.bonus.includes(wd)){if(G.bf.includes(wd)){toast(t('found'));return}G.bf.push(wd);S.coins+=5;save();$('#cn').textContent=S.coins;toast('+5 🪙 '+t('bonus'));beep(900,.2)}
  else{const e=$('#wheel');e.classList.remove('shake');void e.offsetWidth;e.classList.add('shake');beep(180,.2,'square',.04)}
}
function check(){
  G.words.forEach(w=>{if(!w.found&&w.cells.every(c=>c.open))w.found=true});
  drawGrid();updateProgress();
  if(G.words.every(w=>w.found)){G.over=true;setTimeout(win,650)}
}
const elapsed=()=>Math.floor((G.acc+(G.paused?0:Date.now()-G.t0))/1000);
function win(){
  const tm=elapsed(),stars=G.e?(tm<=90?3:tm<=150?2:1):(G.used===0?3:G.used<=1?2:1),reward=G.daily?50:G.e?90:30;
  S.coins+=reward;
  if(G.daily)S.daily=today();
  else if(G.e){S.starsE[G.i]=Math.max(S.starsE[G.i]||0,stars);if(G.i+1>S.openE&&G.i+1<LV().length)S.openE=G.i+1}
  else{S.stars[G.i]=Math.max(S.stars[G.i]||0,stars);if(G.i+1>S.open&&G.i+1<LV().length)S.open=G.i+1}
  if(!G.daily)levelPage=Math.floor(OP()/20);
  S.levelsSinceAd=(Number(S.levelsSinceAd)||0)+1;
  const winAdId=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  S.lastWinAd={id:winAdId,claimed:false,reward};
  save();G.res={stars,reward,time:elapsed(),words:G.words.length,winAdId};beep(880,.3);setTimeout(()=>beep(1175,.4),150);go('win');
}
V.win=()=>{const r=G.res,claimed=!!(S.lastWinAd&&S.lastWinAd.id===r.winAdId&&S.lastWinAd.claimed);return`<div class="scr">
<div class="stars">${Array.from({length:3},(_,i)=>'<img class="game-icon" src="assets/icons/star.v2.webp" style="width:54px;opacity:'+(i<r.stars?'1':'.3')+'">').join('')}</div><div class="rib">${t('done')}</div>
<div class="res">${t('time')}: ${fmt(r.time)}<br>${t('words')}: ${r.words}</div>
<div class="reward"><img class="game-icon" src="assets/icons/coin.v2.webp"> +${r.reward}</div>
${isVipActive()?'':`<button class="btn p double-reward-btn" data-a="doubleReward" ${claimed?'disabled':''}>${claimed?t('doubleClaimed'):t('doubleReward')}</button>`}
<div class="chest"><img class="game-icon" src="assets/icons/treasure.v2.webp"></div>
<button class="btn g big" data-a="next">${t('next')}</button><button class="btn p" data-a="tolv"><img class="game-icon" src="assets/icons/home.v2.webp"></button></div>`};

V.shop=()=>{
  const it=[['l','<img class="game-icon" src="assets/icons/bulb.v2.webp">',t('bl'),100],['w','<img class="game-icon" src="assets/icons/wand.v2.webp">',t('bw'),200],['s','<img class="game-icon" src="assets/icons/refresh.v2.webp">',t('bp'),150]];
  const adKeys=['coins','letter','shuffle','word'],adLabels=[t('adCoins'),t('adLetter'),t('adShuffle'),t('adWord')],usage=getGigaAdUsage();
  const active=isVipActive(),until=vipUntil?new Date(vipUntil).toLocaleDateString(S.lang==='en'?'en-GB':S.lang==='uk'?'uk-UA':'ru-RU'):'';
  const adsPanel=active?'':`<div class="panel"><div class="shop-heading">${t('adTitle')}</div><div class="shop-info">${t('adInfo')}</div>${adKeys.map((key,i)=>{const limit=GIGA_AD_DAILY_LIMITS[key],left=Math.max(0,limit-(usage[key]||0));return `<div class="shop-item"><span>${adLabels[i]}</span><button class="btn b" data-a="adReward" data-k="${key}" ${left===0?'disabled':''}>${left}/${limit}</button></div>`}).join('')}</div>`;
  return`<div class="scr shop-screen"><div class="bar"><b style="font-size:18px">${t('shop')}</b><div class="coin"><img class="game-icon" src="assets/icons/coin.v2.webp"> <b>${S.coins}</b><button class="plus" data-a="soon">+</button></div></div>
  <div class="panel shop-coins-panel">${it.map(x=>`<div class="shop-item"><div class="coin-reward-label"><span>${x[2]}</span><div class="ic">${x[1]}</div></div><button class="btn g" data-a="buy" data-k="${x[0]}" data-p="${x[3]}"><img class="game-icon" src="assets/icons/coin.v2.webp"> ${x[3]}<br>${t('buy')}</button></div>`).join('')}</div>
  ${adsPanel}
  <div class="panel"><div class="shop-heading">⭐ ${t('vipTitle')}</div><div class="shop-info">${t('vipInfo')}</div><div class="shop-item"><span>${active?t('vipActive')+' '+until:''}</span><button class="btn p" data-a="buyVip" ${active||!vipStatusReady?'disabled':''}>${active?t('vipActiveShort'):t('vipBuy')}</button></div></div>
  <button class="btn b" data-a="shopback">${t('back')}</button></div>`;
};
let referralStats={invited:0,earned:0,friends:[]};
const REFERRAL_API='https://pvfptzqevtgaxdohgjyi.supabase.co/functions/v1/referral-api';
async function loadReferralStats(){
 const h=telegramProgressHeaders();if(!h||!tu)return;
 const list=document.getElementById('ref-friends');
 try{
  const r=await fetch(REFERRAL_API,{method:'POST',headers:h});if(!r.ok)throw new Error('HTTP '+r.status);
  referralStats=await r.json();
  const count=document.getElementById('ref-invited'),earned=document.getElementById('ref-earned');
  if(count)count.textContent=referralStats.invited||0;if(earned)earned.textContent=referralStats.earned||0;
  if(list)list.innerHTML=(referralStats.friends||[]).map((f,i)=>'<div class="referral-friend"><span>'+t('referralFriend')+' '+(i+1)+'</span><span>+100</span></div>').join('')||'<div class="referral-friend">'+t('referralEmpty')+'</div>';
 }catch(e){console.warn('Referral data unavailable',e);if(list)list.textContent=t('referralLoadError')}
}
V.referrals=()=>{const link=tu?'https://t.me/BukvogradGameBot?startapp=ref_'+tu.id:'';return '<div class="scr referral-screen"><div class="bar"><button class="ib" data-a="menu">‹</button><b>'+t('friendsTitle')+'</b></div><div class="referral-card"><div class="referral-title">'+t('referralTitle')+'</div><div class="referral-description">'+t('referralDescription')+'</div><div class="panel referral-stats"><div><b id="ref-invited">0</b><span>'+t('referralInvited')+'</span></div><div><b id="ref-earned">0</b><span>'+t('referralEarned')+'</span></div></div><div class="referral-link">'+(link||t('referralOpenTelegram'))+'</div><div class="referral-actions"><button class="btn g" data-a="shareReferral">'+t('referralShare')+'</button><button class="btn b" data-a="copyReferral">'+t('referralCopy')+'</button></div></div><div class="referral-list" id="ref-friends"><div class="referral-friend">'+t('referralLoading')+'</div></div></div>'};
A.referrals=()=>loadReferralStats();
V.rating=()=>{
  const names=(S.lang==='uk'?[['Чат-воїни','<img class="game-icon" src="assets/icons/avatar_sunglasses.v2.webp">',2450],['Буквомани','<img class="game-icon" src="assets/icons/avatar_graduate.v2.webp">',2310],['Розумники','<img class="game-icon" src="assets/icons/avatar_glasses.v2.webp">',2200],['Книголюби','<img class="game-icon" src="assets/icons/avatar_teacher.v2.webp">',2100],['Ерудити','<img class="game-icon" src="assets/icons/avatar_beard.v2.webp">',1980]]:S.lang==='en'?[['Chat Warriors','<img class="game-icon" src="assets/icons/avatar_sunglasses.v2.webp">',2450],['Word Fans','<img class="game-icon" src="assets/icons/avatar_graduate.v2.webp">',2310],['Bright Minds','<img class="game-icon" src="assets/icons/avatar_glasses.v2.webp">',2200],['Book Lovers','<img class="game-icon" src="assets/icons/avatar_teacher.v2.webp">',2100],['Quiz Masters','<img class="game-icon" src="assets/icons/avatar_beard.v2.webp">',1980]]:[['Чат-воины','<img class="game-icon" src="assets/icons/avatar_sunglasses.v2.webp">',2450],['Буквоманы','<img class="game-icon" src="assets/icons/avatar_graduate.v2.webp">',2310],['Умники','<img class="game-icon" src="assets/icons/avatar_glasses.v2.webp">',2200],['Книголюбы','<img class="game-icon" src="assets/icons/avatar_teacher.v2.webp">',2100],['Эрудиты','<img class="game-icon" src="assets/icons/avatar_beard.v2.webp">',1980]]);
  const ts=[...Object.values(S.stars),...Object.values(S.starsE)].reduce((a,b)=>a+b,0),me=ts*150+S.coins;
  const all=[...names,[tu?tu.first_name:t('me'),'<img class="game-icon" src="assets/icons/avatar_hoodie.v2.webp">',me]].sort((a,b)=>b[2]-a[2]);
  const place=all.findIndex(x=>x[0]===(tu?tu.first_name:t('me')))+1;
  return`<div class="scr"><div class="bar"><button class="ib" data-a="menu"><img class="game-icon" src="assets/icons/back.v2.webp"></button><b>${t('rate')}</b><span style="width:46px"></span></div>
  <div class="panel">${all.slice(0,5).map((x,i)=>`<div class="row${i===0?' first':''}"><b>${i+1}</b>${x[1]}<span>${x[0]}</span>${x[2]}</div>`).join('')}
  <div class="row me"><b>${place}</b><img class="game-icon" src="assets/icons/avatar_hoodie.v2.webp"><span>${t('your')}:<br>${t('place')}: ${place}</span>${me}</div></div>
  <button class="btn b" data-a="menu">${t('chats')}</button></div>`;
};

/* ===== МОДАЛКИ ===== */
const M=h=>{const m=$('#modal');m.innerHTML=h;m.classList.add('on')};
const closeM=()=>$('#modal').classList.remove('on');
function settingsM(){
  const tog=(k,l)=>`<div class="set"><span>${l}</span><i class="sw ${S[k]?'on':''}" data-a="tog" data-k="${k}"></i></div>`;
  M(`<div class="mod"><div class="mh"><span style="width:36px"></span><b>${t('set')}</b><button class="x" data-a="close"><img class="game-icon" src="assets/icons/close.v2.webp"></button></div>
  <div class="set"><span>${t('lang')}</span><span>${['uk','ru','en'].map(l=>`<button class="fl ${S.lang===l?'on':''}" data-a="setlang" data-l="${l}">${FLAG[l]}</button>`).join('')}</span></div>
  ${tog('sfx',t('sfx'))}${tog('music',t('mus'))}${tog('notif',t('ntf'))}
  <div class="two"><button class="btn b" data-a="about">${t('about')}</button><button class="btn b" data-a="support">${t('sup')}</button></div>
  <button class="btn" style="background:#c0392b" data-a="reset">${t('reset')}</button>
  ${cur==='menu'?'':`<button class="btn p" data-a="rating"><img class="game-icon" src="assets/icons/trophy.v2.webp"> ${t('rate')}</button>`}</div>`);
}
function langM(){
  M(`<div class="mod"><div class="mh"><b>${t('chl')}</b></div>
  ${['ru','en','uk'].map(l=>`<button class="lrow ${S.lang===l?'on':''}" data-a="picklang" data-l="${l}"><i>${FLAG[l]}</i>${NAME[l]}</button>`).join('')}
  <button class="btn g" data-a="langok">${t('ok')}</button></div>`);
}
function pauseM(){
  G.acc+=Date.now()-G.t0;G.paused=true;
  M(`<div class="mod"><div class="mh"><b><img class="game-icon" src="assets/icons/pause.v2.webp"> ${t('pause')}</b></div><button class="btn g" data-a="resume">${t('cont')}</button><button class="btn p" data-a="tolv">${t('tolv')}</button></div>`);
}

/* ===== TELEGRAM STARS VIP ===== */
const VIP_API='https://pvfptzqevtgaxdohgjyi.supabase.co/functions/v1/vip-stars';
let vipUntil=null,vipStatusReady=!tg,vipPurchaseBusy=false;
try{vipUntil=localStorage.getItem('bukvogradVipUntil')||null}catch(e){}
function isVipActive(){return !vipStatusReady||!!(vipUntil&&Date.parse(vipUntil)>Date.now())}
async function refreshVipStatus(rerender=true){
  const headers=telegramProgressHeaders();
  if(!headers){vipStatusReady=true;return false}
  try{
    const response=await fetch(VIP_API,{method:'POST',headers,body:JSON.stringify({action:'status'})});
    if(!response.ok)throw new Error('HTTP '+response.status);
    const data=await response.json();vipUntil=data.vip_until||null;vipStatusReady=true;
    try{if(vipUntil)localStorage.setItem('bukvogradVipUntil',vipUntil);else localStorage.removeItem('bukvogradVipUntil')}catch(e){}
    if(rerender&&cur==='shop')render();
    return true;
  }catch(error){vipStatusReady=true;console.warn('VIP status is temporarily unavailable.',error);return false}
}
async function buyVipStars(button){
  if(vipPurchaseBusy||isVipActive())return;
  if(!tg||typeof tg.openInvoice!=='function'){toast(t('vipPaymentError'));return}
  const headers=telegramProgressHeaders();if(!headers){toast(t('referralOpenTelegram'));return}
  vipPurchaseBusy=true;if(button){button.disabled=true;button.textContent='…'}
  try{
    const response=await fetch(VIP_API,{method:'POST',headers,body:JSON.stringify({action:'create_invoice'})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data.invoice_url)throw new Error(data.error||t('vipPaymentError'));
    tg.openInvoice(data.invoice_url,async status=>{
      vipPurchaseBusy=false;
      if(status==='paid'){
        for(let i=0;i<8;i++){
          await refreshVipStatus(false);
          if(vipUntil&&Date.parse(vipUntil)>Date.now())break;
          await new Promise(resolve=>setTimeout(resolve,900));
        }
        render();toast(vipUntil&&Date.parse(vipUntil)>Date.now()?t('vipActivated'):t('vipProcessing'));
      }else if(status==='failed'){toast(t('vipPaymentError'));if(cur==='shop')render()}
      else if(cur==='shop')render();
    });
  }catch(error){vipPurchaseBusy=false;console.warn('VIP Stars checkout failed',error);toast(error.message||t('vipPaymentError'));if(cur==='shop')render()}
}
/* ===== GIGAPUB REWARDED ADS ===== */
const GIGA_AD_DAILY_LIMITS={coins:1,letter:1,shuffle:1,word:2};
function localAdDay(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function getGigaAdUsage(){if(S.adUsageDate!==localAdDay()){S.adUsageDate=localAdDay();S.adUsage={coins:0,letter:0,shuffle:0,word:0};save()}S.adUsage=S.adUsage||{coins:0,letter:0,shuffle:0,word:0};return S.adUsage}
async function showGigaReward(kind){
 if(isVipActive())return;
 const limits=GIGA_AD_DAILY_LIMITS,usage=getGigaAdUsage();if(!limits[kind])return;
 if((usage[kind]||0)>=limits[kind]){if(cur==='shop')render();return}
 if(typeof window.showGiga!=='function')return
 const btn=document.querySelector('[data-a="adReward"][data-k="'+kind+'"]');if(btn){btn.disabled=true;btn.textContent='…'}
 try{await window.showGiga();usage[kind]=(usage[kind]||0)+1;S.adUsage=usage;save();
 if(kind==='coins'){S.coins=(S.coins||0)+60;save();toast(S.lang==='uk'?'+60 монет':S.lang==='en'?'+60 coins':'+60 монет')}
 else if(!G||cur!=='game'){const key=kind==='letter'?'l':kind==='shuffle'?'s':'w';S.inv=S.inv||{l:0,s:0,w:0};S.inv[key]=(S.inv[key]||0)+(kind==='shuffle'?1:1);save();toast(S.lang==='uk'?'Нагороду додано до підказок':S.lang==='en'?'Reward added to hints':'Награда добавлена в подсказки')}
 else if(kind==='shuffle'){G.letters=shuf(G.letters);G.used++;save();render();toast(S.lang==='uk'?'Літери перемішано':S.lang==='en'?'Letters shuffled':'Буквы перемешаны')}
 else if(kind==='letter'){const cells=Object.values(G.cells).filter(x=>!x.open);if(cells.length){cells[Math.random()*cells.length|0].open=true;G.used++;save();render();check()}else toast(S.lang==='uk'?'Усі літери вже відкриті':S.lang==='en'?'All letters are revealed':'Все буквы уже открыты')}
 else if(kind==='word'){const words=G.words.filter(x=>!x.found);if(words.length){words[Math.random()*words.length|0].cells.forEach(x=>x.open=true);G.used++;save();render();check()}else toast(S.lang==='uk'?'Усі слова вже знайдені':S.lang==='en'?'All words are found':'Все слова уже найдены')}
 if(cur==='shop')render();
 }catch(e){console.warn('GigaPub ad failed',e)}
 finally{const b=document.querySelector('[data-a="adReward"][data-k="'+kind+'"]');if(b)b.disabled=false}
}
let winDoubleAdBusy=false;
async function showWinDoubleReward(button){
  if(isVipActive())return;
  const result=G&&G.res,claim=S.lastWinAd;
  if(!result||!claim||claim.id!==result.winAdId||claim.claimed||winDoubleAdBusy||typeof window.showGiga!=='function')return;
  winDoubleAdBusy=true;if(button){button.disabled=true;button.textContent='…'}
  try{
    await window.showGiga();
    const current=S.lastWinAd;
    if(current&&current.id===result.winAdId&&!current.claimed){
      S.coins=(Number(S.coins)||0)+result.reward;
      current.claimed=true;
      save();
      if(cur==='win')render();
    }
  }catch(error){
    const current=document.querySelector('[data-a="doubleReward"]');
    if(current)current.disabled=false;
  }finally{winDoubleAdBusy=false}
}
/* ===== GIGAPUB INTERLEVEL ADS: EVERY FOUR COMPLETED LEVELS ===== */
let interlevelAdBusy=false;
async function continueToNextLevel(button){
  const n=G.i+1,goNext=()=>{if(G.daily||n>=LV().length)go('levels');else start(n)};
  if(isVipActive()){goNext();return}
  if(interlevelAdBusy)return;
  if((Number(S.levelsSinceAd)||0)<4){goNext();return}
  interlevelAdBusy=true;if(button){button.disabled=true;button.textContent='…'}
  try{if(typeof window.showGiga==='function'){await window.showGiga();S.levelsSinceAd=Math.max(0,(Number(S.levelsSinceAd)||0)-4);save()}}
  catch(error){console.warn('GigaPub interlevel ad unavailable.',error)}
  finally{interlevelAdBusy=false;goNext()}
}
/* ===== ДЕЙСТВИЯ ===== */
function setLang(l){S.lang=l;document.documentElement.lang=l;save();if(cur==='game'){go('levels')}else render()}
document.addEventListener('click',e=>{
  const firstLang=e.target.closest('[data-first-lang]');
  if(firstLang){S.lang=firstLang.dataset.firstLang;S.langSet=true;document.documentElement.lang=S.lang;save();const screen=$('#language-screen');if(screen)screen.classList.remove('show');beep(660,.12);render();return}
  const el=e.target.closest('[data-a]');if(!el)return;
  const a=el.dataset.a,d=el.dataset;
  switch(a){
    case 'play':go('levels');break;
    case 'referrals':go('referrals');break;
    case 'shareReferral':{if(!tu){toast(t('referralOpenTelegram'));break}const u='https://t.me/BukvogradGameBot?startapp=ref_'+tu.id;const share='https://t.me/share/url?url='+encodeURIComponent(u)+'&text='+encodeURIComponent(t('referralShareText'));if(tg&&tg.openTelegramLink)tg.openTelegramLink(share);else window.open(share,'_blank');break};
    case 'copyReferral':{if(!tu){toast(t('referralOpenTelegram'));break}const referralUrl='https://t.me/BukvogradGameBot?startapp=ref_'+tu.id;const fallbackCopy=()=>{const area=document.createElement('textarea');area.value=referralUrl;area.style.position='fixed';area.style.opacity='0';document.body.appendChild(area);area.select();try{document.execCommand('copy');toast(t('referralCopied'))}catch(err){toast(t('referralCopyFailed'))}area.remove()};if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(referralUrl).then(()=>toast(t('referralCopied'))).catch(fallbackCopy)}else fallbackCopy();break}
    case 'tutorialDone':S.tutorialSeen=true;S.tutorialSeenByLang=S.tutorialSeenByLang||{};S.tutorialSeenByLang[S.lang]=true;save();closeM();break;
    case 'restoreDistrict':{const id=d.id;if(!districtOpen(id)){closeM();toast(t('locked'));break}if((S.townRestored||[]).includes(id)){closeM();break}if(S.coins<50){toast(t('poor'));break}S.coins-=50;S.townRestored=S.townRestored||[];S.townRestored.push(id);save();if(window.bukvogradRestoreDistrict)window.bukvogradRestoreDistrict(id);closeM();toast(S.lang==='uk'?'Район відновлено!':S.lang==='en'?'District restored!':'Район восстановлен!');break}

    case 'menu':closeM();go('menu');break;
    case 'mode':S.mode=d.m;levelPage=Math.floor(OP()/20);save();render();break;
    case 'levelPage':levelPage=Math.max(0,Math.min(Math.ceil(LV().length/20)-1,levelPage+(+d.dir||0)));render();break;
    case 'reset':if(el.dataset.c){localStorage.removeItem('bukvograd1');const h=telegramProgressHeaders();if(h){fetch(PROGRESS_API,{method:'DELETE',headers:h}).catch(e=>console.warn('Cloud progress reset failed',e)).finally(()=>location.reload())}else location.reload()}else{el.dataset.c=1;el.textContent=t('resetOk')}break;
    case 'lang':langM();break;
    case 'picklang':setLang(d.l);langM();break;
    case 'langok':S.langSet=true;save();closeM();break;
    case 'settings':settingsM();break;
    case 'setlang':setLang(d.l);settingsM();break;
    case 'tog':S[d.k]=!S[d.k];save();el.classList.toggle('on');break;
    case 'about':toast(t('aboutT'));break;
    case 'support':toast(t('supT'));break;
    case 'close':closeM();break;
    case 'adReward':showGigaReward(d.k);break;
    case 'doubleReward':showWinDoubleReward(el);break;
     case 'buyVip':buyVipStars(el);break;
    case 'soon':toast(t('soon'));break;
    case 'locked':toast(t('locked'));break;
    case 'start':start(+d.i);break;
    case 'daily':if(S.daily===today()){toast(t('dailyDone'));break}start(Math.floor(Date.now()/864e5)%LEVELS[S.lang].length,true);break;
    case 'expertRetry':closeM();start(G.i);break;
    case 'pause':pauseM();break;
    case 'resume':G.t0=Date.now();G.paused=false;closeM();break;
    case 'tolv':closeM();go('levels');break;
    case 'rating':closeM();go('rating');break;
    case 'shuf':if(G.over)break;if(S.inv.s<=0){back='game';go('shop');break}S.inv.s--;save();G.letters=shuf(G.letters);beep(500,.1);render();break;
    case 'shop':back=cur;go('shop');break;
    case 'shopback':go(back==='game'&&G&&!G.over?'game':back==='menu'?'menu':'levels');break;
    case 'buy':{const p=+d.p;if(S.coins<p){toast(t('poor'));beep(180,.2,'square',.04);break}
      S.coins-=p;S.inv[d.k]+=(d.k==='s'?3:1);save();beep(900,.2);toast(t('bought'));render();break}
    case 'hint':case 'hintw':{
      if(G.e){toast(t('noHint'));break}
      const w=a==='hintw';
      if(S.inv[w?'w':'l']<=0){back='game';go('shop');break}
      if(w){const c=G.words.filter(x=>!x.found);if(!c.length)break;c[Math.random()*c.length|0].cells.forEach(x=>x.open=true);S.inv.w--}
      else{const c=Object.values(G.cells).filter(x=>!x.open);if(!c.length)break;c[Math.random()*c.length|0].open=true;S.inv.l--}
      G.used++;save();beep(660,.2);render();check();break}
    case 'next':continueToNextLevel(el);break
  }
});

/* ===== FIRST RUN LANGUAGE PICKER ===== */
function showFirstLanguageScreen(){
 const screen=$('#language-screen');
 screen.innerHTML=`<div class="lang-card">
 <img class="lang-brand-logo" src="assets/logo-ru.v2.webp" alt="Буквоград">
 <h2 class="lang-heading">${t('chl')}</h2>
 <div class="lang-options">
 <button class="lang-choice" data-first-lang="uk"><span class="flag"><img class="game-icon" src="assets/icons/flag_ukraine.v2.webp"></span><span class="lang-name">Українська</span><span class="lang-next">${t('selectLanguage')} <b>›</b></span></button>
 <button class="lang-choice" data-first-lang="ru"><span class="flag"><img class="game-icon" src="assets/icons/flag_russia.v2.webp"></span><span class="lang-name">Русский</span><span class="lang-next">${t('selectLanguage')} <b>›</b></span></button>
 <button class="lang-choice" data-first-lang="en"><span class="flag"><img class="game-icon" src="assets/icons/flag_uk.v2.webp"></span><span class="lang-name">English</span><span class="lang-next">${t('selectLanguage')} <b>›</b></span></button>
 </div><p class="lang-foot"><span>⚙</span> ${t('languageFoot')}</p></div>`;
 screen.classList.add('show');
}
/* ===== START ===== */
document.documentElement.lang=S.lang;
render();
refreshVipStatus(false);
if(!S.langSet)showFirstLanguageScreen();

async function restoreBukvogradProgress(){
  const headers=telegramProgressHeaders();
  if(!headers)return;
  try{
    const response=await fetch(PROGRESS_API,{method:'GET',headers});
    if(!response.ok)throw new Error('HTTP '+response.status);
    const result=await response.json();
    if(result.state&&typeof result.state==='object'){
      const serverTime=Number(result.state._localUpdatedAt)||0;
      const localTime=Number(S._localUpdatedAt)||0;
      if(localTime>serverTime){
        await syncProgressNow('POST');
      }else{
        S=Object.assign(S,result.state);
        levelPage=Math.floor(OP()/20);
        if(!S.inv)S.inv={l:1,w:0};
        if(S.inv.s===undefined)S.inv.s=3;
        try{localStorage.setItem('bukvograd1',JSON.stringify(S))}catch(e){}
        document.documentElement.lang=S.lang||'ru';
        render();
        if(!S.langSet)showFirstLanguageScreen();
        if(Array.isArray(S.townRestored)&&window.bukvogradRestoreDistrict)S.townRestored.forEach(window.bukvogradRestoreDistrict);
      }
    }else{
      await syncProgressNow('POST');
    }
  }catch(error){
    console.warn('Bukvograd cloud progress could not be restored; local progress remains available.',error);
  }
}
if(tg){telegramBootSyncDone=true;restoreBukvogradProgress();}
setTimeout(()=>{if(tu)loadReferralStats()},1800);
function handleTelegramWebAppReady(){
 tg=window.Telegram&&Telegram.WebApp;
 if(!tg)return;
 try{tg.ready();tg.expand();if(typeof tg.disableVerticalSwipes==="function")tg.disableVerticalSwipes();}catch(e){}
 tu=tg.initDataUnsafe&&tg.initDataUnsafe.user;
 const telegramLang=(tu&&tu.language_code||"").slice(0,2);
 if(!S.langSet&&T[telegramLang]&&S.lang!==telegramLang){
  S.lang=telegramLang;document.documentElement.lang=S.lang;save();render();
  if(!S.langSet)showFirstLanguageScreen();
 }
 refreshVipStatus(false);
 if(!telegramBootSyncDone){telegramBootSyncDone=true;restoreBukvogradProgress();}
 if(tu)loadReferralStats();
}
window.addEventListener("telegram-webapp-ready",handleTelegramWebAppReady);
if(tg)handleTelegramWebAppReady();
