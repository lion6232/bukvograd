const corsHeaders = {
 "Access-Control-Allow-Origin":"https://bukvograd.empmai.workers.dev",
 "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-telegram-init-data",
 "Access-Control-Allow-Methods":"POST, OPTIONS",
};
function response(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}})}
function hex(bytes:Uint8Array){return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")}
async function verifyTelegram(initData:string,botToken:string){
 if(!initData||initData.length>8192)return null;
 const params=new URLSearchParams(initData);
 if([...params.keys()].filter(k=>k==="hash").length!==1||[...params.keys()].length!==new Set(params.keys()).size)return null;
 const receivedHash=params.get("hash");
 if(!receivedHash||!/^[a-f0-9]{64}$/i.test(receivedHash))return null;
 const pairs:string[]=[];for(const [k,v] of params.entries())if(k!=="hash")pairs.push(k+"="+v);
 pairs.sort();const enc=new TextEncoder();
 const k=await crypto.subtle.importKey("raw",enc.encode("WebAppData"),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const secret=await crypto.subtle.sign("HMAC",k,enc.encode(botToken));
 const vk=await crypto.subtle.importKey("raw",secret,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const calculated=hex(new Uint8Array(await crypto.subtle.sign("HMAC",vk,enc.encode(pairs.join("\n")))));
 if(calculated.length!==receivedHash.length)return null;let mismatch=0;
 for(let i=0;i<calculated.length;i++)mismatch|=calculated.charCodeAt(i)^receivedHash.toLowerCase().charCodeAt(i);
 if(mismatch)return null;
 const authDate=Number(params.get("auth_date")),now=Math.floor(Date.now()/1000);
 if(!Number.isFinite(authDate)||authDate>now+30||now-authDate>86400)return null;
 let user:any;try{user=JSON.parse(params.get("user")||"null")}catch{return null}
 if(!user?.id||!/^\d+$/.test(String(user.id)))return null;
 return {id:String(user.id)};
}
const LEVEL_SEEDS={
ru:[["КО\u0422","ТОК"],["ДОМ","МЁД"],["СОН","НОС"],["ПОРТ","РОТ","ТОР","ПОТ","ТОП"],["СЛОН","НОС","СОН"],["МАРТ","ТАРА","МАТ"],["ЛИСА","СИЛА","ЛИС"],["ВОДА","ДВОР","ВОР","ДАР","ОРДА"],["СТОЛ","ЛОТ"],["МОСТ","СОМ","ТОМ"]],
uk:[["КІТ","ТІК"],["ДІМ","МІМ"],["СОН","НІС"],["ПОРТ","ТОП","ПІТ"],["СЛОН","НІС","СОН"],["ВОДА","ДАР","ОРДА"],["ЛИС","СИЛА"],["РОЗА","ЗОРЯ","РАЗ"],["СТІЛ","ЛІС"],["МІСТО","СІМ"]],
en:[["CAT","ACT"],["DOG","GOD"],["STUN","SUN","NUT","NUTS"],["STAR","RATS","ART","RAT"],["LAKE","LEAK","KALE","ALE"],["PEAR","REAP","PARE","APE"],["BEAR","BARE","BAR","ARE"],["TIME","ITEM","MITE","EMIT"],["STONE","NOTES","TONE","NOTE","ONSET"],["PLANET","PLATE","PANEL","PLAN","LEAN"]]
};
const WORD_BANK={
ru:"АВТОБУС АВТОР АДРЕС АКТЕР АРБУЗ АРКА БАНАН БАНКА БАРАН БАРС БАТОН БЕРЕГ БИЛЕТ БОБЕР БОКАЛ БОЛОТО БОРОДА БОЧКА БУКВА БУКЕТ БУРАН ТОРТ БЫК ВАГОН ВАЗА ВЕТЕР ВЕТОЧКА ВИНО ВОЛНА ВОРОТА ВОРОН ВОРОБЕЙ ВОСК ВОСТОК ВРАЧ ГАЗЕТА ГАРАЖ ГИТАРА ГЛАЗ ГНЕЗДО ГОРА ГОРОД ГРАФ ГРИБ ГРУША ДЕРЕВО ДИВАН ДОСКА ДРУГ ДУБ ДЫМ ЕДА ЕНОТ ЖАР ЖИВОТ ЖУК ЗАБОР ЗАВОД ЗАПАД ЗАМОК ЗАПАХ ЗАРЯ ЗВЕЗДА ЗЕБРА ЗЕМЛЯ ЗЕРНО ЗИМА ЗОНТ ИГРА ИЗБА ИКРА ИМЯ ИСКРА КАБАН КАБИНА КАЗАК КАЛИНА КАНАТ КАПЛЯ КАРТА КАРТОН КАССА КАТЕР КАЧЕЛИ КЕДР КИНО КИРПИЧ КЛАД КЛАСС КЛЕЙ КЛЕН КЛЕТКА КЛУБ КНИГА КОБРА КОЗА КОЛЕСО КОЛОС КОМАР КОМЕТА КОМОД КОРА КОРЗИНА КОРОВА КОСА КОТЕЛ КОФЕ КРАБ КРАН КРАСКА КРЕМ КРЕСТ КРОТ КРУГ КРЫША КУБ КУКЛА КУПОЛ КУСТ ЛАМПА ЛАПА ЛАСТИК ЛЕВ ЛУНА ЛЕНТА ЛЕС ЛИМОН ЛИСТ ЛОДКА ЛОЖКА ЛОПАТА ЛУК МЕСЯЦ МАГАЗИН МАЙКА МАК МАЛИНА МАРКА МАСКА МАЯК МЕД МЕЛ МЕТРО МЕШОК МИР МОДА МОЗГ МОЛОКО МОСТ МУЗЕЙ МУХА ПУЛЯ НАБОР НАРОД НОГА НОЖ НОРА НОС ОАЗИС ОБЛАКО ОВЕС ОВЦА ОГУРЕЦ ОКНО ОРЕХ ОРЕЛ ОСТРОВ ПАЛЕЦ ПАЛКА ПАРК ПАРУС ПАУК ПЕНАЛ ПЕРО ПЕСОК ПЕТУХ ПИРОГ ПИРАТ ПЛАН ПЛОД ПЛОТ ПЛЯЖ ПОДАРОК ПОЛЕ ПОЛКА ПОМПА ПОРОГ ПОТОК ПОЧТА ПРАВДА ПРЯНИК ПРУД ПТИЦА ПУГОВИЦА ПУШКА РАДАР РАДИО РАК РАКЕТА РАМА РАНА РЕКА РЕПА РИС РОБОТ РОЗА РОЙ РОМАШКА РОТ РУКА РУЧКА РЫБА РЫНОК САЛАТ САПОГ САХАР СВЕТ СВЕЧА СЕЛО СЕМЯ СЕНО СЕРДЦЕ СИТО СКАЛА СКЛАД СКОВОРОДА СЛОВО СЛОН СМЕХ СНЕГ СОБАКА СОВА СОК СОСНА СОТЫ СПОРТ СТАДО СТАКАН СТАНОК СТАРТ СТЕНА СТОЛ СТОПА СТРАХ СУМКА СУП СЫР ТАНЕЦ ТАРЕЛКА ТЕАТР ТЕЛЕФОН ТЕМА ТЕПЛО ТИГР ТРАВА ТРАКТОР ТРУБА ТРУД ТУЧА УГОЛ УДАЧА УЖИН УЗОР УЛИЦА УМ УТКА УХО ФАКЕЛ ФАРА ФЕРМА ФЛАГ ФОТО ФРУКТ ХАЛАТ ХЛЕБ ХОБОТ ХОЛОД ХОР ХРАМ ЦВЕТОК ЦИФРА ЧАЙ ЧАС ЧАША ЧЕЛОВЕК ЧЕРЕП ЧЕСНОК ЧИСЛО ЧИСТОТА ЧУДО ШАР ШАРФ ШАХТА ШИШКА ШКОЛА ШЛЯПА ШУБА ЩЕКА ЭКРАН ЮЛА ЮМОР ЯБЛОКО ЯГОДА ЯМА ЯРМАРКА АБРИКОС АГЕНТ АЗБУКА АЛМАЗ АНАНАС АНГАР АПТЕКА АРЕНА АРХИВ АТЛАС БАГАЖ БАГЕТ БАЗАР БАЛКОН БАЛЕТ БАЛКА БАНЯ БАСНЯ БЕТОН БИЗОН БИНТ БЛИН БЛОК БЛОКНОТ БЛЮДО БОКС БОРТ БРУС БУМАГА БУТЫЛКА БУХТА ВАЛИК ВАННА ВАТА ВЕДРО ВЕСНА ВИЛКА ВИНОГРАД ВИТРИНА ВОЗДУХ ВОЙНА ВОЛАН ВОЛОС ГАМАК ГЕРОЙ ГИМН ГЛИНА ГОРОХ ГРАДУС ГРАНИТ ГРОЗА ГРУЗ ГУБА ДАЧА ДИСК ДОБРО ДОЗОР ДОКЛАД ДОЛИНА ДРАМА ДУЭТ ЖАЖДА ЖАЛО ЖАРА ЖЕТОН ЗАВТРАК ЗАДАЧА ЗАКАТ ЗАЛ ЗАМЕТКА ЗАПИСКА ЗВУК ЗДАНИЕ ЗЕМЛЯНИКА ЗЕРКАЛО ЗОЛОТО ИЗУМРУД ИКОНА ИНДЮК ИНЖИР КАПУСТА КАРМАН КАЧЕСТВО КВАРЦ КИПАРИС КЛУБНИКА КОМАНДА КОМПАС КОНВЕРТ КОНЦЕРТ КОРОНА КОСТЮМ КОЧАН КРУЖКА КУВШИН КУЗНЕЦ КУЛАК ЛАВКА ЛАЗЕР ЛАЙМ ЛЕГЕНДА ЛИМУЗИН ЛИНИЯ ЛИСТОК ЛОТОС ЛУЧ МАГНИТ МАНГО МАРШРУТ МАТРАС МАШИНА МЕЛОДИЯ МИКРОБ МИНУТА МОЛОТ МОРОЗ МОТИВ МРАМОР МУЗЫКА НАВЕС НАВЫК НАЛОГ НАПИТОК НАРЯД НЕБО НЕРПА НИВА НИТКА НОТЫ ОВАЛ ОВОЩ ОДЕЖДА ОКЕАН ОЛИМП ОПЕРА ОРБИТА ОРКЕСТР ОТВЕТ ОТДЫХ ОФИС ПАЛАТА ПАЛИТРА ПАЛУБА ПАНДА ПАНИКА ПАРТА ПАСТА ПАСТУХ ПАУЗА ПЕЙЗАЖ ПЕНА ПЕРЕЦ ПЕСНЯ ПИЖАМА ПИЛА ПИРАМИДА ПИРС ПЛАКАТ ПЛАМЯ ПЛАНКА ПЛАСТИК ПЛАТА ПЛАТАН ПЛЕД ПЛЕЧО ПЛИТА ПОВАР ПОЕЗД ПОЖАР ПОЗА ПОКУПКА ПОЛЕТ ПОРОДА ПОСУДА ПОЭМА ПРАЗДНИК ПРЕДМЕТ ПРЕСС ПРИБОР ПРИЗ ПРИМЕР ПРИРОДА ПРИЧАЛ ПРОВОД ПРОЕКТ ПРОЗА ПРОКАТ ПРОПУСК ПРОСО ПРОХОД ПРУЖИНА ПРЫЖОК ПУДРА ПУНКТ ПУСТЫНЯ РАБОТА РАЗМЕР РАКОВИНА РАСЧЕТ РАЦИОН РЕБРО РЕГИОН РЕДИС РЕЖИМ РЕЗИНА РЕМОНТ РЕСУРС РЕЦЕПТ РЕШЕТО РИСУНОК РИТМ РОДНИК РОМАН РОСТ РУБИН РУЛОН РУМБ РУЧЕЙ РЫВОК САМОКАТ САНКИ САРАЙ САУНА СБОР СВАРКА СВИСТ СВИТЕР СДОБА СЕЗОН СЕКТОР СИГНАЛ СИМВОЛ СИРЕНА СКАНЕР СКАТ СКЛОН СКРИПКА СЛЕД СЛИВА СЛОЙ СЛУХ СМЕНА СМОЛА СМЫСЛ СНАРЯД СОБОР СОВЕТ СОЗВЕЗДИЕ СОКОЛ СОПКА СОСТАВ СОСУД СПЕКТР СПИСОК СПЛАВ СПРОС СПУТНИК СРЕДА СТАЖ СТАНЦИЯ СТАРИК СТЕКЛО СТИХ СТОЛБ СТОЛИЦА СТОРОНА СТРАУС СТРОЙ СТРУНА СУД СУДНО СУК СУЛТАН СУММА СУРОК СУТКИ СУШИ СХЕМА СЦЕНА ТАБАК ТАБЛО ТАЙГА ТАЛАНТ ТАНКЕР ТАРАН ТАРИФ ТАЧКА ТВОРЕЦ ТЕКСТ ТЕЛЕГА ТЕЛЕСКОП ТЕМП ТЕРРАСА ТЕСТО ТЕХНИКА ТИШИНА ТОЛПА ТОННА ТОРГ ТОРМОЗ ТРАМВАЙ ТРАП ТРЕК ТРЕНЕР ТРЕСК ТРОС ТРОТУАР ТУМАН ТУРНИР ТЫКВА УБОР УГЛИ УКЛАД УМЕНИЕ УПАКОВКА УРОК УСТАВ УТРО ФАБРИКА ФАЗА ФАКТ ФАНЕРА ФАРТУК ФАСАД ФАУНА ФЕН ФИГУРА ФИЗИКА ФИНИШ ФЛОТ ФОРМА ФОРУМ ФОСФОР ФРАЗА ФУТБОЛ ХВОСТ ХИМИЯ ХИТ ХЛОПОК ХОЛСТ ХОРДА ХОСТЕЛ ХРУСТ ХУДОЖНИК ЦЕНА ЦИКЛ ЦИРК ЧЕК ЧЕРНИКА ЧЕРНОВИК ЧЕРНОЗЕМ ЧЕРТОГ ЧЕТВЕРГ ЧИП ЧУГУН ШАГ ШАССИ ШВЕЯ ШЕДЕВР ШЕЛК ШЕСТ ШИФР ШКАЛА ШЛАНГ ШЛЕМ ШОК ШОССЕ ШПАГА ШПАЛА ШПРИЦ ШРИФТ ШТАНГА ШТАМП ШТОРМ ШТРАФ ШУМ ЩИТ ЭКИПАЖ ЭКОНОМИКА ЭЛЕКТРОН ЭЛЕМЕНТ ЭПОХА ЭСКИЗ ЭСТАКАДА ЭТАЖ ЭТИКА ЭТЮД ЮБКА ЮВЕЛИР ЮРТА ЯВЛЕНИЕ ЯДРО ЯЗЫК".split(" "),
uk:"АВТОБУС АВТОР АДРЕСА АКТОР КАВУН АРКА БАНАН БАНКА БАРАН БЕРЕГ БІЛЕТ БОБЕР БОКАЛ БОЛОТО БОРОДА БОЧКА БУКВА БУКЕТ БУРАН БИК ВАГОН ВАЗА ВЕЖА ВЕРБА ВЕЧІР ВІТЕР ВІТКА ВІКНО ВИНО ВОВК ВОДА ВОРОТА ВОРОН ВІСК ВРАЖЕННЯ ВУЗОЛ ГАЗЕТА ГАРАЖ ГІТАРА ГНІЗДО ГОРА ГОРОХ ГРАФ ГРИБ ГРУША ДВЕРІ ДЕРЕВО ДИВАН ДОШКА ДРУГ ДУБ ДИМ ЇЖА ЄНОТ ЖАР ЖИТО ЖУК ЗАБІР ЗАВОД ЗАХІД ЗАМОК ЗАПАХ ЗОРЯ ЗІРКА ЗВІР ЗЕБРА ЗЕМЛЯ ЗЕРНО ЗИМА ПАРАСОЛЯ ЗОШИТ ГРА ІКРА ІСКРА КАБАН КАБІНА КАЗАК КАЛИНА КАНАТ КАПЛЯ КАРТА КАРТОПЛЯ КАСА КАТЕР КАЧКА КЕДР КІНО КИШЕНЯ КЛАД КЛАС КЛЕЙ КЛЕН КЛІТКА КЛУБ КНИГА КОБРА КОЗА КОЛЕСО КОЛОС КОМАР КОМЕТА КОМОД КОРА КОРОВА КОСА КІСТКА КОТЕЛ КАВА КРАБ КРАН ФАРБА КРЕМ КРЕЙДА КРІТ КРУГ ДАХ КУБ КУПОЛ КУЩ ЛАМПА ЛАПА ГУМКА ЛЕВ ЛІД ЛІС ЛИМОН ЛИСТ ЧОВЕН ЛОЖКА ЛОПАТА ЛУК МАГАЗИН МАЙКА МАК МАЛИНА МАРКА МАСКА МАЯК МЕД МЕТРО МІШОК МИР МОДА МОЗОК МОЛОКО МІСТ МУЗЕЙ МУХА КУЛЯ НАБІР НАРОД НОГА НІЖ НОРА НІС ОАЗИС ГОРІХ ОРЕЛ ОСТРІВ ПАЛКА ПАРК ВІТРИЛО ПАВУК ПЕНАЛ ПЕРО ПІСОК ПІЧ ПИРІГ ПІРАТ ПЛАН ПЛАТТЯ ПЛІД ПЛІТ ПЛЯЖ ПОДАРУНОК ПОЛЕ ПОЛИЦЯ ПОРІГ ПОТІК ПОШТА ПРАВДА ПРЯНИК СТАВОК ПТАХ ҐУДЗИК РАДАР РАДІО РАК РАКЕТА РАМА РАНА РІКА РІПА РИС РОБОТ РОЗА РІЙ РОМАШКА РОТ РУКА РУЧКА РИБА РИНОК САЛАТ ЧОБІТ ЦУКОР СВІТЛО СВІЧКА СЕЛО НАСІННЯ СІНО СЕРЦЕ СИТО СКАЛА СКЛАД СКОВОРОДА СЛОВО СЛОН СМІХ СНІГ СОБАКА СОВА СІК СОСНА СПОРТ СТАДО СКЛЯНКА ВЕРСТАТ СТАРТ СТІНА СТІЛ СТОПА СТРАХ СУМКА СУП СУХАР ТАРІЛКА ТЕАТР ТЕЛЕФОН ТЕМА ТЕПЛО ТИГР ТКАНИНА ТРАВА ТРАКТОР ТРУБА ПРАЦЯ ХМАРА КУТ УДАЧА ВЕЧЕРЯ ВІЗЕРУНОК ВУЛИЦЯ РОЗУМ ВУХО СМОЛОСКИП ФАРА ФЕРМА ПРАПОР ЛІХТАР ФОТО ФРУКТ ХАЛАТ ХЛІБ ХОБОТ ХОЛОД ХОР ХРАМ КВІТКА ЦИФРА ЧАЙ ЧАС ЧАША ЛЮДИНА ЧЕРЕП ЧАСНИК ЧИСЛО ЧИСТОТА ДИВО ШАР ШАРФ ШАХТА ШИШКА ШКОЛА КАПЕЛЮХ ЩОКА ЕКРАН ДЗИҐА ГУМОР ЯБЛУКО ЯГОДА ЯКІР ЯМА ЯРМАРОК ГІЛКА ЦИБУЛЯ КРИНИЦЯ КРАЇНА МОВА КАЗКА ПІСНЯ КОШИК МАЛЮК ДІТИ КІШКА САД КВІТ ПІТ АБЕТКА АБРИКОС АВТОРКА АГЕНТ АДЖИКА АЗБУКА АКВАРІУМ АЛМАЗ АНАНАС АНГАР АПТЕКА АРЕНА АРХІВ АТЛАС БАГАЖ БАГЕТ БАЗАР БАЛКОН БАЛЕТ БАЛКА БАНЯ БЕТОН БІЗОН БИНТ БЛОК БЛОКНОТ БОКС БОРТ БРУС ВАННА ВАТА ВЕСНА ВІДРО ВИДЕЛКА ВИНОГРАД ВІТРИНА ВІЙНА ВОЛАН ВОЛОССЯ ГАМАК ГЕРОЙ ГІМН ГЛИНА ГРАДУС ГРАНІТ ГРОЗА ГУБА ДАЧА ДИСК ДОБРО ДОЗОР ДОКЛАД ДОЛИНА ДРАМА ДРІБ ДУЕТ СПРАГА ЖАЛО ЖАРА ЖЕТОН СНІДАНОК ЗАДАЧА ЗАЛ ЗАМІТКА ЗАПИСКА ЗВУК БУДІВЛЯ ЗЕМЛЯНИКА ДЗЕРКАЛО ЗОЛОТО СМАРАГД ІКОНА ІНДИК ІНЖИР КАПУСТА КАТАЛОГ КАФЕ КВАРЦ КИПАРИС ПОЛУНИЦЯ КОМАНДА КОМПАС КОНВЕРТ КОНЦЕРТ КОРОНА КОСТЮМ КОЧАН ГОРНЯТКО КУЛАК КРАМНИЦЯ ЛАЗЕР ЛАЙМ ЛАК ЛЕГЕНДА ЛІМУЗИН ЛІНІЯ ЛИСТОК ЛОТОС МАГНІТ МАНГО МАРШРУТ МАТРАЦ МАШИНА МЕЛОДІЯ МІКРОБ ХВИЛИНА МОЛОТ МОРОЗ МОТИВ МАРМУР МУЗИКА НАВІС НАВИЧКА ПОДАТОК НАПОЇ НАРЯД НЕБО НОРКА НИВА НИТКА НОТИ ОВАЛ ОВОЧ ОДЯГ ОКЕАН ОЛІМП ОПЕРА ОРБІТА ОРКЕСТР ОФІС ПАЛАТА ПАЛІТРА ПАЛУБА ПАНДА ПАНІКА ПАРТА ПАСТА ПАСТУХ ПАУЗА ПЕЙЗАЖ ПІНА ПІЖАМА ПИЛА ПІРАМІДА ПІРС ПЛАКАТ ПЛАНКА ПЛАСТИК ПЛИТА ПЛЕД ПЛЕЧЕ ПЛИТКА КУХАР ПОЇЗД ПОЖЕЖА ПОЗА ПОКУПКА ПОЛІТ ПОРОДА ПОСУД ПОЕМА СВЯТО ПРЕДМЕТ ПРЕС ПРИЛАД ПРИЗ ПРИКЛАД ПРИРОДА ПРИЧАЛ ПРОВІД ПРОЄКТ ПРОЗА ПРОКАТ ПРОПУСК ПРОСО ПРОХІД ПРУЖИНА СТРИБОК ПУДРА ПУНКТ ПУСТЕЛЯ РОЗМІР РАКОВИНА РОЗКЛАД РАЦІОН РЕБРО РЕГІОН РЕДИС РЕЖИМ ГУМА РЕМОНТ РЕСУРС РЕЦЕПТ РЕШЕТО МАЛЮНОК РИТМ ДЖЕРЕЛО РОМАН РІСТ РУБІН РУЛОН РУМБ СТРУМОК РИВОК САМОКАТ САНЧАТА САРАЙ САУНА ЗБІР ЗВАРКА СВИСТ СВЕТР СЕЗОН СЕКТОР СИГНАЛ СИМВОЛ СИРЕНА СКАНЕР СКАТ СХИЛ СКРИПКА СЛІД СЛИВА СЛУХ ЗМІНА СМОЛА ЗМІСТ СНАРЯД СОБОР ПОРАДА СОКІЛ СОПКА СУДИНА СПЕКТР СПИСОК СПЛАВ ПОПИТ СУПУТНИК СЕРЕДА СТАЖ СТАНЦІЯ ВІРШ СТОВП СТОЛИЦЯ СТОРОНА СТРАУС ЛАД СТРУНА СУД СУДНО СУК СУЛТАН СУМА СУРОК ДОБА СУШІ СХЕМА СЦЕНА ТЮТЮН ТАБЛО ТАЙГА ТАЛАНТ ТАНКЕР ТАРАН ТАРИФ ВІЗОК ТЕКСТ ВІЗ ТЕЛЕСКОП ТЕМП ТЕРАСА ТІСТО ТЕХНІКА ТИША НАТОВП ТОННА ТОРГ ТРАМВАЙ ТРАП ТРЕК ТРЕНЕР ТРІСК ТРОС ТРОТУАР ТУМАН ТУРНІР ГАРБУЗ ВУГІЛЛЯ УМІННЯ ПАКУВАННЯ УРОК СТАТУТ РАНОК ФАБРИКА ФАЗА ФАКТ ФАНЕРА ФАРТУХ ФАСАД ФАУНА ФЕН ФІГУРА ФІЗИКА ФІНІШ ФЛОТ ФОРМА ФОРУМ ФОСФОР ФРАЗА ФУТБОЛ ХВІСТ ХІМІЯ ХІТ БАВОВНА ПОЛОТНО ХОРДА ХРУСТ ЦІНА ЦИКЛ ЦИРК ЧЕК ЧОРНИЦЯ ЧЕРНЕТКА ЧОРНОЗЕМ ЧЕРТОГ ЧЕТВЕР ЧИП ЧАВУН КРОК ШАСІ ШЕДЕВР ШОВК ШИФР ШКАЛА ШЛАНГ ШОЛОМ ШОК ШОСЕ ШПАГА ШПАЛА ШПРИЦ ШРИФТ ШТАНГА ШТАМП ШТОРМ ШТРАФ ШУМ ЩИТ ЕКІПАЖ ЕКОНОМІКА ЕЛЕКТРОН ЕЛЕМЕНТ ЕПОХА ЕСКІЗ ЕСТАКАДА ПОВЕРХ ЕТИКА ЕТЮД СПІДНИЦЯ ЮВЕЛІР ЮРТА ЯВИЩЕ ЯДРО БАЙКА ВАНТАЖ СКЛО СТРАВА НАЛИСНИК".split(" "),
en:"ABLE ABOUT ABOVE ACT AGE AIR AIRPORT ALARM ALBUM ALERT ALLEY ALONE ANGEL ANIMAL ANSWER APPLE APRIL AREA ARM ARMY ART ASH ASIA AUDIO AUNT AUTO BABY BACK BADGE BAG BAKE BALL BANK BASE BASIC BEACH BEAR BEAT BEAUTY BEE BELL BELT BERRY BIRD BIRTH BLACK BLADE BLANK BLOCK BLOOD BLUE BOARD BOAT BODY BONE BOOK BOOT BORDER BOTTLE BOX BRAIN BRANCH BRAVE BREAD BREAK BRICK BRIDGE BRIGHT BROAD BROWN BRUSH BUBBLE BUDGET BUILD BULB BUNCH BURST BUS BUTTER BUTTON CABLE CAKE CAMERA CAMP CANAL CANDLE CANDY CAP CAR CARD CARE CARGO CARPET CARRY CART CASE CASH CAT CAVE CELL CHAIR CHALK CHANCE CHANGE CHART CHEESE CHEST CHIEF CHILD CHOICE CHURCH CIRCLE CITY CLASS CLEAN CLEAR CLOCK CLOUD COACH COAST COAT COFFEE COLOR COMIC CORNER COTTON COUNT COUNTRY COURT COVER CRAFT CREAM CREW CROWN CUP CURVE DANCE DARK DATA DATE DAWN DAY DEAL DEAR DECK DEER DELAY DELTA DEPTH DESK DETAIL DIARY DICE DIET DINNER DISH DOCK DOCTOR DOG DOLL DOOR DOUBT DRAFT DRAGON DREAM DRESS DRINK DRIVE DROP DRUM DUCK DUST EAR EARTH EAST EASY ECHO EDGE EDIT EGG EIGHT ELBOW ELDER ELECTRIC ELEPHANT EMPTY END ENGINE ENJOY ENTER EQUAL ERROR EVENT EXAM EXAMPLE FACE FACT FAIR FAITH FALL FAMILY FARM FAST FATHER FEAST FEATHER FIELD FIGURE FILM FINAL FIRE FISH FLAG FLAME FLASH FLAT FLOOR FLOWER FLY FOCUS FOOD FOOT FORCE FOREST FORM FRAME FREE FRESH FRIEND FRONT FRUIT GAME GARDEN GATE GEAR GIFT GIRL GLASS GLOVE GOAL GOLD GOOD GOOSE GRACE GRADE GRAIN GRAPE GRASS GREAT GREEN GROUP GROUND GUARD GUESS GUEST GUIDE GUM GYM HABIT HAIR HALF HALL HAMMER HAND HAPPY HARBOR HARD HARM HAT HEAD HEART HEAT HEAVEN HEDGE HEIGHT HELLO HONEY HOPE HORSE HOUSE HUMAN HUNGER HUNT ICE IDEA IMAGE IRON ISLAND ITEM JACKET JAR JAZZ JEWEL JOB JOIN JOKE JOURNEY JUDGE JUICE JUMP JUNGLE KEY KID KIND KING KITE KNEE KNIFE KNOCK KNOW LABEL LAKE LAMP LAND LANE LARGE LASER LAST LATE LAUGH LAYER LEAF LEARN LEASE LEAST LEATHER LEFT LEG LEMON LENDER LEVEL LIGHT LIMIT LINE LION LIST LIVER LOAD LOAN LOCAL LOCK LOGIC LONE LONG LOOK LOOP LOT LOVE LUCK LUNCH MACHINE MAGIC MAIL MAIN MAJOR MAKE MALE MANGO MAP MARCH MARKET MASK MATCH MATERIAL MEAL MEAN MEASURE MEAT MEDIA MEMORY MENU METAL METER MIDDLE MILK MIND MINE MINUTE MIRROR MODEL MONEY MONTH MOON MORNING MOTHER MOTOR MOUSE MOUTH MOVIE MUSIC NAIL NAME NARROW NATION NATURE NEAR NECK NEED NERVE NEST NET NEWS NIGHT NOBLE NOISE NORTH NOTE NOVEL NURSE OAK OCEAN OFFER OFFICE OIL OLIVE ONION OPEN ORANGE ORDER ORGAN OTHER OVEN OWNER OX PAGE PAINT PAIR PANEL PAPER PARADE PARENT PARK PART PARTY PASS PAST PATH PEACE PEAR PEN PENCIL PEOPLE PEPPER PERIOD PERSON PET PHONE PHOTO PIANO PICK PIECE PILOT PINK PIPE PLACE PLANE PLANET PLANT PLATE POINT POLAR POOL POWER PRESS PRICE PRIDE PRIME PRINT PRIZE PROBLEM PROCESS PRODUCT PROGRAM PROJECT PROMISE PROOF PUBLIC PUPIL PURPLE PURPOSE QUEEN QUESTION QUICK QUIET RACE RADIO RAIN RAISE RANGE RATE RATIO REACH READER READY REAL REASON RECORD RED REEF REFLEX REGION RELIEF REMAIN REMOTE REPAIR REPEAT REPORT RESCUE REST RESULT RETURN RICE RICH RIDE RIGHT RING RIVER ROAD ROBOT ROCK ROLE ROOF ROOM ROOT ROPE ROSE ROUND ROUTE RULE RULER RUN SAFE SAIL SALAD SALT SAME SAND SCALE SCENE SCHOOL SCIENCE SCORE SCREEN SEA SEARCH SEASON SEAT SECOND SECRET SECTION SEED SELECT SELF SENSE SERIES SERVE SET SEVEN SHADE SHADOW SHAPE SHARE SHEEP SHEET SHELL SHIELD SHIP SHIRT SHOCK SHOE SHOP SHORE SHORT SHOW SHOWER SIGHT SIGN SILK SILVER SIMPLE SINGER SINGLE SISTER SIZE SKILL SKIN SKY SLEEP SLICE SLIDE SLOW SMALL SMART SMILE SMOKE SNAKE SNOW SOAP SOCK SOFT SOLAR SOLID SONG SOUND SOUTH SPACE SPARE SPEAK SPEED SPELL SPEND SPICE SPIDER SPIRIT SPLASH SPORT SPRING SQUARE STAGE STAIR STAMP STAR START STATE STEAM STEEL STEP STICK STONE STORE STORM STORY STRANGE STREET STRING STRIP STUDY STYLE SUGAR SUIT SUMMER SUN SUPER SUPPLY SURFACE SWAN SWEET SWIM TABLE TAIL TAKE TALE TALK TANK TAPE TASK TASTE TEACH TEAM TEAR TEA TEETH TEMPLE TEN TENT TERM TEST TEXT THEME THING THINK THREAD THREE THROAT THUMB THUNDER TICKET TIDE TIGER TILE TIME TIN TINY TITLE TOAST TODAY TOKEN TONE TOOL TOOTH TOPIC TOTAL TOUCH TOWER TOWN TOY TRACK TRADE TRAIN TRAVEL TREE TRICK TRIP TROUBLE TRUCK TRUE TRUST TUBE TUNE TURN TWICE TYPE UNCLE UNDER UNIT UNIVERSE UPDATE USE VALUE VASE VAST VEIL VERSE VIDEO VIEW VILLAGE VIOLET VISIT VOICE VOTE WAGON WAIT WAKE WALK WALL WAND WAR WARM WASH WATCH WATER WAVE WAY WEALTH WEATHER WEB WEEK WEIGHT WELCOME WEST WHEEL WHITE WHOLE WIDE WIFE WIND WINDOW WINE WING WINTER WIRE WISE WISH WOMAN WOOD WORD WORK WORLD WORM WORTH WRAP WRITE YARD YEAR YELLOW YOUNG ZONE ACORN ACTOR ADAPT ADMIRE ADMIT ADOPT ADULT ADVICE AGENCY AGENT AGILE AGREE AHEAD AIRLINE ALGAE ALIEN ALLOW ALMOND ALTAR AMBER AMOUNT ANCHOR ANCIENT ANGLE ANKLE ANNUAL ANTENNA ANVIL APPEAL APPEAR APPLY APRON ARCADE ARCH ARGUE ARMOR ARRANGE ARROW ARTIST ASHORE ASIDE ASSET ATTACK ATTEND AUTHOR AUTUMN AVENUE AWAKE AWARD AXIS AZURE BABBLE BAKERY BALANCE BALCONY BALLET BAMBOO BANJO BARBER BARGAIN BARREL BARRIER BASKET BATTLE BEACON BEAVER BEHAVE BELIEF BENEATH BENEFIT BICYCLE BINARY BIOLOGY BISHOP BISON BLANKET BLAZER BLINK BLISS BLOSSOM BOILER BOLDLY BONUS BOOKLET BOULEVARD BOUNCE BOWLING BRAND BRASS BRAVO BREEZE BRONZE BUDDY BUFFER BURDEN BURGER CABIN CACTUS CALENDAR CAMEL CANARY CANOE CANOPY CAPABLE CAPITAL CAPTAIN CARBON CAREER CARROT CASINO CASTLE CATALOG CATTLE CAUTION CAVERN CEMENT CENSUS CENTER CERAMIC CHAMBER CHAMPION CHANNEL CHAPTER CHARCOAL CHARGE CHARM CHARTER CHASE CHEER CHERRY CHESS CHESTNUT CHICKEN CHIMNEY CHORUS CIPHER CITIZEN CLARITY CLASSIC CLIMATE CLINIC CLOVER COASTAL COCOA COCONUT COLONY COMBAT COMEDY COMFORT COMMAND COMMENT COMMON COMPASS COMPOSE CONCERT CONDUCT CONFIRM CONNECT CONSOLE CONSUME CONTACT CONTEST CONTEXT CONTROL CONVERT COPPER CORAL COSMIC COSTUME COTTAGE COUPON COURAGE CRADLE CRATER CREDIT CRICKET CRISIS CRYSTAL CULTURE CURTAIN CUSHION CUSTOM CYCLE DANGER DASHBOARD DAZZLE DECADE DECENT DECIDE DECIMAL DECLARE DECORATE DEDUCE DEFEND DEFINE DEGREE DELIGHT DENTIST DEPOSIT DERIVE DESERT DESIGN DESIRE DEVICE DIAMOND DIALOGUE DIGNITY DINOSAUR DIRECT DISCOVER DISEASE DISPLAY DISTANCE DIVER DOMAIN DONATE DOUBLE DRAMA DRAWER DYNAMIC EAGLE EARN EARTHEN ECONOMY EDITION EFFECT EFFORT ELASTIC ELEGANT ELEMENT ELEVATOR EMBLEM EMERALD EMOTION EMPLOY ENABLE ENERGY ENHANCE ENOUGH ENSURE ENTIRE ENTRY ENVELOPE EPIC EQUATOR EQUITY ESCAPE ESSENCE ESTATE ETERNAL ETHICS EUROPE EVIDENCE EVOLVE EXAMINE EXCITE EXPAND EXPECT EXPLAIN EXPLORE EXPORT EXTEND FABRIC FACIAL FACTOR FACTORY FALCON FAMOUS FANTASY FEATURE FENCE FERRY FESTIVAL FIBER FILTER FINANCE FINGER FLAVOR FLIGHT FLOAT FLOOD FLORAL FOLDER FORECAST FOREIGN FORMAL FORMAT FORTUNE FOSSIL FOSTER FOUNTAIN FRAMEWORK FREEDOM FROSTY FROZEN GALAXY GALLERY GARAGE GARLIC GATHER GAZEBO GENERAL GENIUS GENTLE GENUINE GIRAFFE GLACIER GLAMOUR GLANCE GLOBAL GLOWING GOLDEN GOSPEL GOSSIP GOVERN GRADUAL GRAINY GRAMMAR GRAVITY GROCERY GROWTH GUITAR GUTTER HABITAT HAMLET HANDLE HARMONY HARVEST HAZARD HEALTHY HELMET HERBAL HEROIC HIDDEN HIKING HISTORY HOBBY HOLIDAY HONEST HORIZON HOSPITAL HUMBLE HUNTER HYBRID ICONIC IDENTIFY IGNORE ILLNESS IMAGINE IMPACT IMPORT IMPROVE INCLUDE INCOME INCREASE INDEX INDIGO INDOOR INDUSTRY INFANT INFINITE INFORM INJURY INNOCENT INSIGHT INSPIRE INSTALL INSTANT INTEGER INTEREST INVOLVE ITALIAN IVORY JASMINE JEWELRY JOURNAL JUBILEE JUSTICE KETTLE KIDNEY KITTEN KNIGHT LAGOON LANDMARK LANGUAGE LAPTOP LANTERN LAVENDER LEAGUE LEGEND LEISURE LEXICON LIBRARY LICENSE LIFETIME LIGHTNING LILAC LIMITLESS LINEN LINGER LIZARD LOBSTER LOGBOOK LOUNGE LUGGAGE LUMBER LUXURY MAGAZINE MAGNET MAJESTIC MANAGER MANDATE MANUAL MARBLE MARGIN MARINE MASCOT MASTER MEADOW MEDICAL MELODY MEMBER MENTOR MERCURY MESSAGE METEOR METHOD MIGRATE MINERAL MINIMUM MIRACLE MISSION MISTAKE MIXTURE MOBILE MOMENT MONARCH MONITOR MONUMENT MORAL MOSAIC MOTION MOUNTAIN MUSEUM MUTUAL NATIVE NECTAR NETWORK NEUTRAL NICKEL NOBODY NOMINEE NORMAL NOTICE NUCLEAR NUTRIENT OBJECT OBLIGE OBSERVE OBTAIN OCTAVE OFFICIAL ONWARD OPINION OPTION ORCHARD ORGANIC ORIGIN ORNAMENT OXYGEN PACKAGE PALACE PALLET PANCAKE PARCEL PARDON PARENTAL PARISH PARROT PARTNER PASSAGE PASSION PATENT PATIENT PATTERN PEANUT PEBBLE PELICAN PENALTY PENGUIN PERFECT PERFORM PERMIT PETAL PHOENIX PHRASE PHYSICS PICTURE PILLOW PINNACLE PIONEER PLASTIC PLAYER POCKET POETRY POLARIS POLITE POLYGON POPULAR PORTAL POSTER POTTERY POWDER PRACTICE PRECISE PREDICT PREMIUM PREPARE PRESENT PREVENT PRIMARY PRINTER PRISON PRIVATE PRODUCE PROFILE PROGRESS PROSPER PROTECT PROTEIN PROTOCOL PROVIDE PRUDENT PUMPKIN PUPPET PURSUE PYRAMID QUARTER QUARTZ QUEST QUOTA RABBIT RADIANT RADIUS RANCH RANDOM RANGER RAPID RARELY RATHER RAVEN REALITY REBUILD RECALL RECEIVE RECENT RECIPE RECOVER REDUCE REFLECT REFORM REGULAR REJECT RELAX RELEASE REMARK REMEDY REMOVE RENDER REPLACE RESERVE RESIDENT RESIST RESOLVE RESOURCE RESPECT RESPOND RESTORE RETAIL RETAIN RETIRE RETREAT REVEAL REVENUE REVERSE REVIEW REWARD RHYTHM RIBBON RIDDLE ROBUST ROCKET ROMANCE ROTATE RUBBER RUGGED RUMBLE RUSTIC SADDLE SAILOR SALMON SAMPLE SANDAL SATELLITE SAUCE SAVING SCANNER SCENERY SCHOLAR SCISSOR SCRIPT SCULPTURE SECTOR SECURE SEMINAR SENSIBLE SENSOR SERVICE SETTLE SEVERAL SHALLOW SHAMPOO SHELTER SHIMMER SHINGLE SHIVER SHOULDER SILENCE SILICON SINCERE SKETCH SKILLET SLENDER SMOOTH SNEAKER SOLACE SOLUTION SONATA SPARKLE SPEAKER SPECIAL SPHERE SPIRAL SPLENDOR SPONSOR STADIUM STAMINA STANDARD STARLIGHT STATION STATUE STEADY STEAMER STENCIL STICKER STOMACH STORAGE STRATEGY STRETCH STRIKE STUDIO STUMBLE SUBJECT SUDDEN SUFFER SUGGEST SUMMARY SUNRISE SUNSET SUPREME SURGEON SURPLUS SURVIVE SUSTAIN SWEATER TABLET TANGERINE TANKARD TAVERN TEACHER TENDER TENNIS THEORY THERMAL THIMBLE THRIVE TIMBER TISSUE TOOLBOX TORCH TORNADO TOURISM TRADITION TRAFFIC TRAGEDY TRAINER TRANSFER TRANSIT TREASURE TREATMENT TRIBUTE TRIGGER TRIUMPH TROPICAL TUMBLE TURBINE TUTOR TYCOON UNIFORM UNIQUE UNITED UNITY UPGRADE UPHILL UPRIGHT URBAN URGENT USABLE USEFUL USUAL VACUUM VALLEY VALUABLE VANILLA VARIANT VASTLY VELVET VENDOR VENTURE VERBAL VERIFY VERSION VESSEL VETERAN VIBRANT VICTORY VINTAGE VIOLIN VIRTUAL VISIBLE VISITOR VOCAL VOLCANO VOYAGE WALNUT WANDER WARMTH WARRIOR WEALTHY WEBCAST WELFARE WESTERN WHISPER WILLOW WITNESS WOODEN WORKER WORLDWIDE WORSHIP YONDER ZEALOT ZENITH ZODIAC".split(" ")
};
const WORD_CHARSETS:Record<string,RegExp>={ru:/^[А-ЯЁ]+$/,uk:/^[А-ЯІЇЄҐ]+$/,en:/^[A-Z]+$/};
const WORD_BLOCKLIST:Record<string,Set<string>>={ru:new Set(["РАМ","ТУННЕЛ"]),uk:new Set(["КОЖА","ЛУЖА","ОКРАС","СТАРОЖ"]),en:new Set()};
function isPlayableDictionaryWord(lang:string,word:string):boolean{
 const value=String(word||"").normalize("NFC").toLocaleUpperCase();
 return value.length>=3&&value.length<=9&&!/[ЬЪ'’ʼ]/u.test(value)&&!!WORD_CHARSETS[lang]?.test(value)&&!WORD_BLOCKLIST[lang]?.has(value);
}
function playableWordBank(lang:string):string[]{return [...new Set((WORD_BANK[lang]||[]).filter((word:string)=>isPlayableDictionaryWord(lang,word)))];}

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
function makeLevels(lang:string,expert=false):string[][]{
 const base=makeNormal(lang);
 if(!expert)return base;
 const out=base.slice(0,10).map(x=>[...x]),seen=new Set<string>();
 for(const words of out)seen.add(words.slice().sort().join("|"));
 const bank=[...new Set(playableWordBank(lang).filter(w=>w.length<=7))];
 let seed=lang.split("").reduce((a,ch)=>((a*31+ch.charCodeAt(0))>>>0),2166136261);
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let tries=0;tries<60000&&out.length<1000;tries++){
  const a=bank[(rnd()*bank.length)|0],b=bank[(rnd()*bank.length)|0],d=bank[(rnd()*bank.length)|0];
  if(!a||!b||!d||a===b||a===d||b===d)continue;
  if(![...a].some(ch=>b.includes(ch)))continue;
  if(![...a,...b].some(ch=>d.includes(ch)))continue;
  const words=[a,b,d],key=words.slice().sort().join("|");if(seen.has(key))continue;
  const placed=build(words);
  if(placed.skipped.length||placed.words.length!==3||placed.letters.length>8||placed.rows>12||placed.cols>12)continue;
  out.push(words);seen.add(key);
 }
 return out;
}
function makeNormal(lang:string):string[][]{
 const out=LEVEL_SEEDS[lang].map(x=>x.filter(w=>isPlayableDictionaryWord(lang,w))),seen=new Set<string>();
 for(const seed of out)seen.add(seed.slice().sort().join("|"));
 const bank=[...new Set(playableWordBank(lang))];
 let seed=lang.split("").reduce((a,ch)=>((a*33+ch.charCodeAt(0))>>>0),5381);
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const gen:{pair:string[],n:number}[]=[];
 for(let tries=0;tries<60000&&gen.length<1000-out.length;tries++){
  const a=bank[(rnd()*bank.length)|0],b=bank[(rnd()*bank.length)|0];
  if(!a||!b||a===b)continue;
  const pair=[a,b],key=pair.slice().sort().join("|");
  if(seen.has(key)||![...a].some(ch=>b.includes(ch)))continue;
  const placed=build(pair);
  if(placed.skipped.length||placed.words.length!==2||placed.letters.length>10)continue;
  gen.push({pair,n:placed.letters.length});seen.add(key);
 }
 gen.sort((x,y)=>x.n-y.n);gen.forEach(g=>out.push(g.pair));return out;
}
const cache=new Map<string,string[][]>();
function getLevels(lang:string,expert:boolean){const k=lang+":"+expert;if(!cache.has(k))cache.set(k,makeLevels(lang,expert));return cache.get(k)!}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return response({error:"Method not allowed"},405);
 try{
  const botToken=Deno.env.get("TELEGRAM_BOT_TOKEN"),supabaseUrl=Deno.env.get("SUPABASE_URL");
  const raw=Deno.env.get("SUPABASE_SECRET_KEYS");
  const secretKey=raw?JSON.parse(raw)["default"]:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!botToken||!supabaseUrl||!secretKey)return response({error:"Server configuration error"},500);
  const user=await verifyTelegram(req.headers.get("x-telegram-init-data")||"",botToken);
  if(!user)return response({error:"Invalid Telegram session"},401);
  const body=await req.json();const action=body?.action;
  const base=supabaseUrl.replace(/\/$/,"")+"/rest/v1/rpc/";
  const headers={apikey:secretKey,"Content-Type":"application/json"};
  if(action==="start"){
   const lang=body.lang,mode=body.mode,index=Number(body.level_index),duelId=body.duel_id?String(body.duel_id):"";
   if(!["ru","uk","en"].includes(lang)||!["normal","expert"].includes(mode)||!Number.isInteger(index)||index<0||index>=1000)return response({error:"Invalid level"},400);
   if(duelId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(duelId))return response({error:"Invalid duel"},400);
   const words=getLevels(lang,mode==="expert")[index];
   if(!words||words.length<2)return response({error:"Level unavailable"},404);
   const canonicalWords=[...words].sort((a,b)=>b.length-a.length);
   const rpcName=duelId?"start_duel_verified_level":"start_verified_level";
   const params=duelId
    ?{p_telegram_user_id:user.id,p_duel_id:duelId,p_mode:mode,p_level_index:index,p_lang:lang,p_expected_words:canonicalWords}
    :{p_telegram_user_id:user.id,p_mode:mode,p_level_index:index,p_expected_words:canonicalWords};
   const r=await fetch(base+rpcName,{method:"POST",headers,body:JSON.stringify(params)});
   const t=await r.text();if(!r.ok){console.warn("Verified level start rejected",r.status,t);return response({error:"Could not start verified level"},409)}
   const id=JSON.parse(t);return response({ok:true,session_id:id,words:canonicalWords});
  }
  if(action==="progress"){
   const sessionId=String(body.session_id||""),duelId=String(body.duel_id||""),word=String(body.word||"").normalize("NFC").toLocaleUpperCase();
   if(!/^[0-9a-f-]{36}$/i.test(sessionId)||!/^[0-9a-f-]{36}$/i.test(duelId)||!word||word.length>9)return response({error:"Invalid duel progress"},400);
   const r=await fetch(base+"record_duel_word",{method:"POST",headers,body:JSON.stringify({p_telegram_user_id:user.id,p_session_id:sessionId,p_duel_id:duelId,p_word:word})});
   const t=await r.text();if(!r.ok){console.warn("Duel progress rejected",r.status,t);return response({error:"Could not save duel progress"},409)}
   return response({ok:true,found_words:Number(JSON.parse(t))||0});
  }
  if(action==="complete"){
   const sessionId=String(body.session_id||""),duelId=body.duel_id?String(body.duel_id):"";
   if(!/^[0-9a-f-]{36}$/i.test(sessionId)||!Array.isArray(body.words)||body.words.length<2||body.words.length>5||!body.words.every((w:any)=>typeof w==="string"))return response({error:"Invalid completion"},400);
   if(duelId&&!/^[0-9a-f-]{36}$/i.test(duelId))return response({error:"Invalid duel"},400);
   const used=Number(body.used);
   if(!Number.isInteger(used)||used<0||used>100)return response({error:"Invalid hint count"},400);
   // Read the canonical word list from the server-owned session. The client board
   // can be rebuilt or cached differently; it must never decide what the server expects.
   const projectUrl=supabaseUrl.endsWith("/")?supabaseUrl.slice(0,-1):supabaseUrl;
   const sessionUrl=projectUrl+"/rest/v1/player_level_sessions?session_id=eq."+encodeURIComponent(sessionId)+"&telegram_user_id=eq."+encodeURIComponent(user.id)+"&select=expected_words";
   const sessionResponse=await fetch(sessionUrl,{headers:{apikey:secretKey,Authorization:"Bearer "+secretKey}});
   if(!sessionResponse.ok){console.warn("Could not load verified level session",sessionResponse.status);return response({error:"Could not load level session"},409)}
   const sessionRows=await sessionResponse.json();
   const canonicalWords=sessionRows?.[0]?.expected_words;
   if(!Array.isArray(canonicalWords)||canonicalWords.length<2||canonicalWords.length>5||!canonicalWords.every((w:any)=>typeof w==="string"))return response({error:"Invalid level session"},409);
   if(body.words.length!==canonicalWords.length)console.warn("Client/server level word count differs",body.words.length,canonicalWords.length);
   const rpcName=duelId?"complete_duel_verified_level":"complete_verified_level";
   const params=duelId
    ?{p_telegram_user_id:user.id,p_session_id:sessionId,p_duel_id:duelId,p_words:canonicalWords,p_used:used}
    :{p_telegram_user_id:user.id,p_session_id:sessionId,p_words:canonicalWords,p_used:used};
   const r=await fetch(base+rpcName,{method:"POST",headers,body:JSON.stringify(params)});
   const t=await r.text();if(!r.ok){console.warn("Verified level completion rejected",r.status,t);return response({error:"Completion not verified"},409)}
   return response(JSON.parse(t));
  }
  return response({error:"Unknown action"},400);
 }catch(error){console.error("Level verification error",error);return response({error:"Internal server error"},500)}
});