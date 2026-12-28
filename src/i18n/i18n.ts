import { useEffect, useState } from 'react';

export type AppLanguage = 'ru' | 'en';

export const LANG_STORAGE_KEY = 'citytycoon3d_lang_v1';

/**
 * Правильное русское склонение существительных (1 участок, 2 участка, 5 участков).
 */
export function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.floor(n)) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 19) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

export function pluralDeeds(n: number, lang: AppLanguage): string {
  return lang === 'ru'
    ? `${n} ${pluralRu(n, 'участок', 'участка', 'участков')}`
    : `${n} ${n === 1 ? 'deed' : 'deeds'}`;
}

export function pluralHouses(n: number, lang: AppLanguage): string {
  return lang === 'ru'
    ? `${n} ${pluralRu(n, 'дом', 'дома', 'домов')}`
    : `${n} ${n === 1 ? 'House' : 'Houses'}`;
}

export function pluralPlayers(n: number, lang: AppLanguage): string {
  return lang === 'ru'
    ? `${n} ${pluralRu(n, 'игрок', 'игрока', 'игроков')}`
    : `${n} ${n === 1 ? 'player' : 'players'}`;
}

export function pluralTurns(n: number, lang: AppLanguage): string {
  return lang === 'ru'
    ? `${n} ${pluralRu(n, 'ход', 'хода', 'ходов')}`
    : `${n} ${n === 1 ? 'turn' : 'turns'}`;
}

const DISTRICT_RU: Record<string, string> = {
  harbor: 'Старая Гавань',
  market: 'Рыночный квартал',
  arts: 'Арт-район',
  parkside: 'Парковый район',
  midtown: 'Деловой центр',
  uptown: 'Верхний город',
  civic: 'Городские высоты',
  skyline: 'Аллея небоскрёбов',
};

const SPACE_NAME_RU: Record<string, string> = {
  start: 'Проспект Старт',
  harbor_lane: 'Фонарный причал',
  civic_1: 'Городская казна',
  civic_2: 'Городская казна',
  civic_3: 'Городская казна',
  cobbled_quay: 'Мощёная набережная',
  city_tax: 'Городской налог',
  south_station: 'Южный вокзал',
  bakers_row: 'Пекарный ряд',
  pulse_1: 'Метро Пульс',
  pulse_2: 'Метро Пульс',
  pulse_3: 'Метро Пульс',
  spice_market: 'Рынок специй',
  canal_walk: 'Набережная канала',
  detention: 'Заключение',
  canvas_court: 'Двор искусств',
  solar_grid: 'Солнечная сеть',
  lyric_lane: 'Лирический переулок',
  gallery_square: 'Галерейная площадь',
  west_station: 'Западный вокзал',
  maple_commons: 'Кленовый сквер',
  fountain_way: 'Фонтанная улица',
  linden_park: 'Липовый парк',
  plaza: 'Бесплатная парковка',
  clocktower_blvd: 'Бульвар Башни',
  commerce_st: 'Торговая улица',
  grand_arcade: 'Гранд-аркада',
  north_station: 'Северный вокзал',
  suncrest_ave: 'Солнечный проспект',
  orchard_hill: 'Фруктовый холм',
  hydro_works: 'Водоканал',
  belvedere_row: 'Бельведер',
  go_to_detention: 'В тюрьму',
  botanic_drive: 'Ботанический проезд',
  founders_plaza: 'Площадь Основателей',
  emerald_promenade: 'Изумрудный променад',
  east_station: 'Восточный вокзал',
  beacon_tower: 'Терраса Маяк',
  luxury_tax: 'Налог на роскошь',
  crown_point: 'Коронный мыс',
};

const SPACE_SHORT_RU: Record<string, string> = {
  start: 'СТАРТ',
  harbor_lane: 'Фонарный\nпричал',
  civic_1: 'ГОРОДСКАЯ\nКАЗНА',
  civic_2: 'ГОРОДСКАЯ\nКАЗНА',
  civic_3: 'ГОРОДСКАЯ\nКАЗНА',
  cobbled_quay: 'Мощёная\nнабер.',
  city_tax: 'НАЛОГ',
  south_station: 'Южный\nвокзал',
  bakers_row: 'Пекарный\nряд',
  pulse_1: 'МЕТРО\nПУЛЬС',
  pulse_2: 'МЕТРО\nПУЛЬС',
  pulse_3: 'МЕТРО\nПУЛЬС',
  spice_market: 'Рынок\nспеций',
  canal_walk: 'Канал\nУолк',
  detention: 'ТЮРЬМА',
  canvas_court: 'Двор\nискусств',
  solar_grid: 'Солнеч.\nсеть',
  lyric_lane: 'Лирич.\nпер.',
  gallery_square: 'Галерей.\nпл.',
  west_station: 'Запад.\nвокзал',
  maple_commons: 'Кленовый\nсквер',
  fountain_way: 'Фонтан.\nулица',
  linden_park: 'Липовый\nпарк',
  plaza: 'ПАРКОВКА',
  clocktower_blvd: 'Бульвар\nБашни',
  commerce_st: 'Торговая\nулица',
  grand_arcade: 'Гранд-\nаркада',
  north_station: 'Северный\nвокзал',
  suncrest_ave: 'Солнеч.\nпр-кт',
  orchard_hill: 'Фрукт.\nхолм',
  hydro_works: 'Водо-\nканал',
  belvedere_row: 'Бель-\nведер',
  go_to_detention: 'В ТЮРЬМУ',
  botanic_drive: 'Ботан.\nпроезд',
  founders_plaza: 'Пл. Осн.',
  emerald_promenade: 'Изумр.\nпромен.',
  east_station: 'Восточ.\nвокзал',
  beacon_tower: 'Терраса\nМаяк',
  luxury_tax: 'НАЛОГ НА\nРОСКОШЬ',
  crown_point: 'Корон.\nмыс',
};

const TIER_RU: Record<string, string> = {
  Starter: 'Стартовый',
  Standard: 'Стандарт',
  Premium: 'Премиум',
  Elite: 'Элитный',
  Legendary: 'Легендарный',
};

const TOKEN_RU: Record<string, string> = {
  roadster: 'Классический болид',
  tram: 'Городской трамвай',
  yacht: 'Яхта гавани',
  airship: 'Дирижабль',
  tophat: 'Цилиндр магната',
  crown: 'Корона города',
};

export function translateDistrict(districtId: string | undefined, fallback: string, lang: AppLanguage): string {
  if (!districtId) return fallback;
  return lang === 'ru' ? (DISTRICT_RU[districtId] ?? fallback) : fallback;
}

export function translateSpaceName(id: string, fallback: string, lang: AppLanguage, hasBrand = false): string {
  // Официальные компании, автосалоны и коммунальные предприятия на английском не переводим
  if (
    hasBrand ||
    id.endsWith('_station') ||
    id === 'solar_grid' ||
    id === 'hydro_works'
  ) {
    return fallback;
  }
  return lang === 'ru' ? (SPACE_NAME_RU[id] ?? fallback) : fallback;
}

export function translateSpaceShort(id: string, fallback: string, lang: AppLanguage, hasBrand = false): string {
  if (
    hasBrand ||
    id.endsWith('_station') ||
    id === 'solar_grid' ||
    id === 'hydro_works'
  ) {
    return fallback;
  }
  return lang === 'ru' ? (SPACE_SHORT_RU[id] ?? fallback) : fallback;
}

export function translateTier(tier: string, lang: AppLanguage): string {
  return lang === 'ru' ? (TIER_RU[tier] ?? tier) : tier;
}

export function translateTokenLabel(tokenId: string, fallback: string, lang: AppLanguage): string {
  return lang === 'ru' ? (TOKEN_RU[tokenId] ?? fallback) : fallback;
}

const dict = {
  ru: {
    // Menu
    kicker: 'Мегаполис Харборвью',
    menuSubtitle:
      'Стройте районы, торгуйте компаниями и развивайте солнечный 3D-мегаполис на 40 игровых клетках.',
    newGame: 'Новая игра',
    continueAutosave: 'Продолжить автосохранение',
    loadGame: 'Загрузить',
    boardThemes: 'Темы доски',
    playerProfile: 'Профиль',
    settings: 'Настройки',
    menuFooter: '2–6 игроков · Локальная игра и ИИ · Офлайн-сохранения',
    // HUD
    turn: 'Ход',
    aiBadge: 'ИИ',
    out: 'ВЫБЫЛ',
    detained: 'В тюрьме',
    pass: 'Пропуск',
    camIsometric: 'Изометрия',
    camTop: 'Сверху',
    camBoard: 'Доска',
    camCity: 'Город',
    camPlayer: 'Игрок',
    autoFollowOn: 'Авто: Вкл',
    autoFollowOff: 'Авто: Выкл',
    rollDice: 'Бросить кубики',
    rollForDoubles: 'Бросить на дубль',
    rollDoublesAgain: 'Бросить снова (дубль)',
    rollShort: 'Бросок',
    rollAgainShort: 'Ещё раз',
    payFine: 'Заплатить штраф',
    usePass: 'Использовать пропуск',
    buy: 'Купить',
    auction: 'Аукцион',
    endTurn: 'Завершить ход',
    trade: 'Обмен',
    deeds: 'Участки',
    log: 'Журнал',
    menu: 'Меню',
    moving: 'Перемещение...',
    aiThinking: 'думает (ИИ)...',
    recentActivity: 'Последние события',
    noPropertiesOwned: 'У игрока пока нет участков.',
    // Deed card
    status: 'Статус',
    available: 'Свободно',
    mortgaged: 'Заложено',
    purchasePrice: 'Цена покупки',
    baseRentMonopoly: 'Аренда / Монополия',
    house1: '1 дом',
    house2: '2 дома',
    house3: '3 дома',
    house4: '4 дома',
    hotel: 'Отель / Небоскрёб',
    buildCost: 'Цена постройки',
    currentLevel: 'Текущий уровень',
    empty: 'Пусто',
    mortgageValue: 'Залог',
    buildHouse: 'Построить дом',
    upgradeHotel: 'Построить небоскрёб',
    sellBuilding: 'Продать здание',
    mortgage: 'Заложить',
    unmortgage: 'Выкупить',
    rail1: '1 станция',
    rail2: '2 станции',
    rail3: '3 станции',
    rail4: '4 станции',
    util1: '1 предприятие',
    util2: '2 предприятия',
    diceRollMult: '× сумма кубиков',
    startDesc: 'Пройдите или остановитесь на «Старте», чтобы получить $200.',
    taxDesc: 'Уплатите налог в городскую казну при остановке на этой клетке.',
    pulseDesc: 'Возьмите карточку «Метро Пульс» с неожиданным городским событием.',
    civicDesc: 'Возьмите карточку «Городская казна» с наградой или сбором.',
    detentionDesc: 'Гости ждут свободно; заключённые бросают дубль или платят $50.',
    plazaDesc: 'Тихий городской парк — отдыхайте без штрафов.',
    goDetentionDesc: 'Отправляйтесь прямо в тюрьму без получения $200.',
    // Modals
    paused: 'Пауза',
    resume: 'Продолжить',
    saveGame: 'Сохранить игру',
    mainMenu: 'Главное меню',
    quitDesktop: 'Выйти из приложения',
    settingsTitle: 'Настройки',
    soundEffects: 'Звуковые эффекты',
    ambientMusic: 'Фоновая музыка',
    cameraSensitivity: 'Чувствительность камеры',
    graphicsQuality: 'Качество графики',
    autoFollowCamera: 'Автоследование камеры',
    hotseatHandoff: 'Экран передачи хода',
    aiTurnSpeed: 'Скорость хода ИИ',
    turnTimer: 'Таймер хода',
    tradeTimer: 'Таймер обмена',
    timerOff: 'Выкл',
    language: 'Язык интерфейса',
    fullscreen: 'Полный экран',
    exitFullscreen: 'Оконный режим',
    done: 'Готово',
    setupTitle: 'Настройка новой игры',
    singlePlayer: 'Против ИИ',
    localHotseat: 'За одним устройством',
    playersLabel: 'Игроки',
    human: 'Игрок',
    startGame: 'Начать игру',
    cancel: 'Отмена',
    continueBtn: 'Продолжить',
    close: 'Закрыть',
    // Auction / Trade / Debt / Victory
    propertyAuction: 'Аукцион участка',
    listPrice: 'Номинал',
    highestBid: 'Высшая ставка',
    noBidsYet: 'Ставок пока нет — старт от $10',
    bidBtn: 'Ставка',
    passAuction: 'Пас',
    tradeDesk: 'Стол обменов',
    tradeOffer: 'Предложение обмена',
    tradePartner: 'Партнёр по обмену',
    youOffer: 'Вы отдаёте',
    youRequest: 'Вы просите',
    sendProposal: 'Отправить предложение',
    acceptTrade: 'Принять обмен',
    declineTrade: 'Отклонить',
    cashLabel: 'Деньги',
    debtTitle: 'Задолженность',
    payBtn: 'Оплатить',
    manageProps: 'Управлять участками',
    declareBankruptcy: 'Объявить банкротство',
    winsTitle: 'Победа!',
    playAgain: 'Играть снова',
    bankrupt: 'Банкрот',
    passTo: 'Передайте ход игроку',
    imReady: 'Готово',
    cardPulse: 'Метро Пульс',
    cardCivic: 'Городская казна',
    saveTitle: 'Сохранить игру',
    loadTitle: 'Загрузить игру',
    autosave: 'Автосохранение',
    slot: 'Слот',
    exportJson: 'Экспорт JSON',
    importJson: 'Импорт JSON',
    saveBtn: 'Сохранить',
    loadBtn: 'Загрузить',
  },
  en: {
    kicker: 'Harborview Metropolis',
    menuSubtitle:
      'Build neighborhoods, trade companies, and shape a sunlit 3D metropolis across 40 handcrafted spaces.',
    newGame: 'New Game',
    continueAutosave: 'Continue Autosave',
    loadGame: 'Load Game',
    boardThemes: 'Board Themes',
    playerProfile: 'Profile',
    settings: 'Settings',
    menuFooter: '2–6 Players · Local Hot-Seat & AI · Offline Saves',
    turn: 'Turn',
    aiBadge: 'AI',
    out: 'OUT',
    detained: 'Detained',
    pass: 'Pass',
    camIsometric: 'Isometric',
    camTop: 'Top View',
    camBoard: 'Board',
    camCity: 'City',
    camPlayer: 'Player',
    autoFollowOn: 'Auto: On',
    autoFollowOff: 'Auto: Off',
    rollDice: 'Roll Dice',
    rollForDoubles: 'Roll for Doubles',
    rollDoublesAgain: 'Roll Doubles Again',
    rollShort: 'Roll',
    rollAgainShort: 'Roll Again',
    payFine: 'Pay Fine',
    usePass: 'Use Pass',
    buy: 'Buy',
    auction: 'Auction',
    endTurn: 'End Turn',
    trade: 'Trade',
    deeds: 'Deeds',
    log: 'Log',
    menu: 'Menu',
    moving: 'Moving...',
    aiThinking: 'is taking their turn...',
    recentActivity: 'Recent Activity',
    noPropertiesOwned: 'No properties owned yet.',
    status: 'Status',
    available: 'Available',
    mortgaged: 'Mortgaged',
    purchasePrice: 'Purchase Price',
    baseRentMonopoly: 'Base Rent / Monopoly',
    house1: '1 House',
    house2: '2 Houses',
    house3: '3 Houses',
    house4: '4 Houses',
    hotel: 'Hotel / Skyscraper',
    buildCost: 'Build Cost',
    currentLevel: 'Current Level',
    empty: 'Empty',
    mortgageValue: 'Mortgage Value',
    buildHouse: 'Build House',
    upgradeHotel: 'Upgrade Skyscraper',
    sellBuilding: 'Sell Building',
    mortgage: 'Mortgage',
    unmortgage: 'Unmortgage',
    rail1: '1 Station',
    rail2: '2 Stations',
    rail3: '3 Stations',
    rail4: '4 Stations',
    util1: '1 Utility',
    util2: '2 Utilities',
    diceRollMult: '× Dice Roll',
    startDesc: 'Pass or land on Start Avenue to collect $200.',
    taxDesc: 'Pay tax to the City Treasury when landing here.',
    pulseDesc: 'Draw a Metro Pulse card for fast opportunities and city surprises.',
    civicDesc: 'Draw a Civic Chest card for community rewards or public fees.',
    detentionDesc: 'Visiting players wait freely; detained players roll doubles or pay $50.',
    plazaDesc: 'A quiet Harborview park. Relax with no fees or penalties.',
    goDetentionDesc: 'Sent straight to Detention Plaza without collecting $200.',
    paused: 'Game Paused',
    resume: 'Resume',
    saveGame: 'Save Game',
    mainMenu: 'Main Menu',
    quitDesktop: 'Quit Desktop App',
    settingsTitle: 'Settings',
    soundEffects: 'Sound Effects',
    ambientMusic: 'Ambient Music',
    cameraSensitivity: 'Camera Sensitivity',
    graphicsQuality: 'Graphics Quality',
    autoFollowCamera: 'Dynamic Camera Auto-Follow',
    hotseatHandoff: 'Hot-Seat Turn Handoff Screen',
    aiTurnSpeed: 'AI Turn Speed',
    turnTimer: 'Turn Timer',
    tradeTimer: 'Trade Timer',
    timerOff: 'Off',
    language: 'Language',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    done: 'Done',
    setupTitle: 'New Game Setup',
    singlePlayer: 'Single-Player vs AI',
    localHotseat: 'Local Hot-Seat',
    playersLabel: 'Players',
    human: 'Human',
    startGame: 'Start Game',
    cancel: 'Cancel',
    continueBtn: 'Continue',
    close: 'Close',
    propertyAuction: 'Property Auction',
    listPrice: 'List',
    highestBid: 'Highest Bid',
    noBidsYet: 'No bids yet — starting at $10',
    bidBtn: 'Bid',
    passAuction: 'Pass Auction',
    tradeDesk: 'Trade Desk',
    tradeOffer: 'Trade Offer',
    tradePartner: 'Trade Partner',
    youOffer: 'You Offer',
    youRequest: 'You Request',
    sendProposal: 'Send Proposal',
    acceptTrade: 'Accept Trade',
    declineTrade: 'Decline',
    cashLabel: 'Cash',
    debtTitle: 'Pending Debt',
    payBtn: 'Pay',
    manageProps: 'Manage Properties',
    declareBankruptcy: 'Declare Bankruptcy',
    winsTitle: 'Wins!',
    playAgain: 'Play Again',
    bankrupt: 'Bankrupt',
    passTo: 'Pass to',
    imReady: "I'm Ready",
    cardPulse: 'Metro Pulse',
    cardCivic: 'Civic Chest',
    saveTitle: 'Save Game',
    loadTitle: 'Load Game',
    autosave: 'Autosave',
    slot: 'Slot',
    exportJson: 'Export JSON Backup',
    importJson: 'Import JSON Save',
    saveBtn: 'Save',
    loadBtn: 'Load',
  },
} as const;

export type I18nKey = keyof typeof dict.ru;

let currentLang: AppLanguage = (() => {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'ru') return saved;
    } catch {
      /* ignore */
    }
  }
  return 'ru';
})();

const listeners = new Set<() => void>();

export function getLanguage(): AppLanguage {
  return currentLang;
}

export function setLanguage(lang: AppLanguage): void {
  if (lang === currentLang) return;
  currentLang = lang;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    document.documentElement.lang = lang;
  }
  listeners.forEach((fn) => fn());
}

export function t(key: I18nKey, lang: AppLanguage = currentLang): string {
  return dict[lang][key] ?? dict.en[key] ?? key;
}

export function useI18n() {
  const [lang, setLangState] = useState<AppLanguage>(currentLang);
  useEffect(() => {
    const sync = () => setLangState(currentLang);
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);
  return {
    lang,
    setLanguage,
    t: (key: I18nKey) => t(key, lang),
    pluralDeeds: (n: number) => pluralDeeds(n, lang),
    pluralHouses: (n: number) => pluralHouses(n, lang),
    pluralPlayers: (n: number) => pluralPlayers(n, lang),
    pluralTurns: (n: number) => pluralTurns(n, lang),
  };
}
