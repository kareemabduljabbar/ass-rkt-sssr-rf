
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const API = 'https://commons.wikimedia.org/w/api.php';
const USER_AGENT =
  'ASSRKT-edu/1.0 (https://example.invalid/assrkt; educational local demo; local media build)';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const ALLOWED_LICENSES = [
  'Public domain',
  'CC0',
  'CC BY 4.0',
  'CC BY 3.0',
  'CC BY-SA 4.0',
  'CC BY-SA 3.0',
  'CC BY-SA 2.0',
];


const IMAGES = [
  {
    key: 'baikonur-pad',
    file: 'File:Baikonur Cosmodrome Soyuz launch pad.jpg',
    local: 'site/baikonur-pad.jpg',
    alt: 'Стартовый стол ракеты «Союз» на космодроме Байконур',
    caption:
      'Стартовый комплекс «Гагаринский старт» на космодроме Байконур перед вывозом «Союза ТМА-13», октябрь 2008 года.',
  },
  {
    key: 'iss',
    file: 'File:The station pictured from the SpaceX Crew Dragon 5.jpg',
    local: 'site/iss.jpg',
    alt: 'Международная космическая станция на орбите',
    caption:
      'Международная космическая станция, снимок с корабля Crew Dragon, декабрь 2021 года.',
  },
  {
    key: 'r7-launch',
    file: 'File:Sojuz TMA-9 into flight.jpg',
    local: 'products/r7-launch.jpg',
    alt: 'Ракета-носитель «Союз-ФГ» стартует с космодрома Байконур',
    caption:
      'Пуск ракеты-носителя «Союз-ФГ» семейства Р-7 с кораблём «Союз ТМА-9», 18 сентября 2006 года.',
  },
  {
    key: 'r7-vdnkh',
    file: 'File:Semyorka Rocket R7 by Sergei Korolyov in VDNH Ostankino RAF0540.jpg',
    local: 'products/r7-vdnkh.jpg',
    alt: 'Ракета семейства Р-7 на ВДНХ',
    caption:
      'Ракета-носитель «Восток» семейства Р-7 на ВДНХ (павильон «Космос»).',
  },
  {
    key: 'r7-stamp',
    file: 'File:Russia stamp 2004 № 988.jpg',
    local: 'products/r7-stamp.jpg',
    alt: 'Почтовая марка России с изображением межконтинентальной ракеты Р-7',
    caption:
      'Почтовая марка России 2004 года с изображением межконтинентальной баллистической ракеты Р-7.',
    authorOverride: 'Почта России (эскиз марки); скан — Meshok.net',
  },
  {
    key: 'r7-evolution',
    file: 'File:Roket Launcher R-7.svg',
    local: 'products/r7-evolution.png',
    alt: 'Схема эволюции ракет семейства Р-7',
    caption:
      'Эволюция ранних советских носителей семейства Р-7: от МБР Р-7 до «Востока» и «Союза» (схема NASA).',
  },
  {
    key: 'vostok-stamp',
    file: 'File:The Soviet Union 1969 CPA 3732 stamp (Vostok on Launching Pad).jpg',
    local: 'products/vostok-stamp.jpg',
    alt: 'Почтовая марка СССР с ракетой «Восток» на стартовом столе',
    caption: 'Почтовая марка СССР 1969 года «Восток на стартовом столе».',
  },
  {
    key: 'soyuz21b-launch-01',
    file: 'File:Soyuz 2.1b GLONASS-K2 13L launch 01.jpg',
    local: 'products/soyuz21b-launch-01.jpg',
    alt: 'Ракета «Союз-2.1б» стартует с космодрома',
    caption:
      'Пуск ракеты-носителя «Союз-2.1б» с космическим аппаратом «Глонасс-К2» № 13Л.',
    authorOverride: 'Министерство обороны Российской Федерации',
  },
  {
    key: 'soyuz21b-launch-02',
    file: 'File:Soyuz 2.1b GLONASS-K2 13L launch 02.jpg',
    local: 'products/soyuz21b-launch-02.jpg',
    alt: 'Пуск ракеты «Союз-2.1б»',
    caption:
      'Кадр пуска ракеты-носителя «Союз-2.1б» с космическим аппаратом «Глонасс-К2» № 13Л.',
    authorOverride: 'Министерство обороны Российской Федерации',
  },
  {
    key: 'soyuz21b-launch-03',
    file: 'File:Soyuz 2.1b GLONASS-K2 13L launch 03.jpg',
    local: 'products/soyuz21b-launch-03.jpg',
    alt: 'Кадр старта ракеты «Союз-2.1б»',
    caption:
      'Пуск ракеты-носителя «Союз-2.1б» с космическим аппаратом «Глонасс-К2» № 13Л: кадр старта.',
    authorOverride: 'Министерство обороны Российской Федерации',
  },
  {
    key: 'soyuz21b-launch-04',
    file: 'File:Soyuz 2.1b GLONASS-K2 13L launch 04.jpg',
    local: 'products/soyuz21b-launch-04.jpg',
    alt: 'Ракета «Союз-2.1б» на стартовой площадке 43/3',
    caption: 'Ракета «Союз-2.1б» на стартовой площадке 43/3.',
    authorOverride: 'Министерство обороны Российской Федерации',
  },
  {
    key: 'proton-k-zvezda',
    file: 'File:Proton Zvezda crop.jpg',
    local: 'products/proton-k-zvezda.jpg',
    alt: '«Протон-К» стартует с модулем «Звезда»',
    caption:
      'Пуск ракеты-носителя «Протон-К» с модулем «Звезда» для Международной космической станции, 2000 год.',
  },
  {
    key: 'proton-k-zarya',
    file: 'File:Proton-K-Zarya.jpg',
    local: 'products/proton-k-zarya.jpg',
    alt: '«Протон-К» с модулем «Заря»',
    caption:
      'Пуск «Протона-К» с модулем «Заря» — первым элементом Международной космической станции, 1998 год.',
  },
  {
    key: 'proton-k-granat',
    file: 'File:Proton with Granat.jpg',
    local: 'products/proton-k-granat.jpg',
    alt: '«Протон-К» с обсерваторией «Гранат» перед пуском',
    caption: '«Протон-К» с обсерваторией «Гранат» перед пуском.',
    authorOverride: 'Роскосмос',
  },
  {
    key: 'proton-m-night',
    file: 'File:Night start of Proton-M rocket with Blagovest satellite 17.08.2017.jpg',
    local: 'products/proton-m-night.jpg',
    alt: 'Ночной старт ракеты «Протон-М»',
    caption:
      'Ночной пуск «Протона-М» с космическим аппаратом «Благовест», 17 августа 2017 года.',
    authorOverride: 'Роскосмос',
  },
  {
    key: 'proton-m-model',
    file: 'File:Model of Proton-M launcher with 5m fairing.jpg',
    local: 'products/proton-m-model.jpg',
    alt: 'Макет ракеты «Протон-М» с головным обтекателем',
    caption:
      'Макет «Протона-М» с головным обтекателем диаметром 5 м на Парижском авиасалоне, 2011 год.',
  },
  {
    key: 'proton-m-rollout',
    file: 'File:Proton-M Being Readied for Rollout, January 2005.jpg',
    local: 'products/proton-m-rollout.jpg',
    alt: '«Протон-М» в монтажном корпусе перед вывозом',
    caption:
      '«Протон-М» в монтажном корпусе перед вывозом на стартовый комплекс, январь 2005 года.',
  },
  {
    key: 'angara-a5-launch-05',
    file: 'File:Launch of the Angara-A5 from the Plesetsk cosmodrome (2025-06-19) 05.jpg',
    local: 'products/angara-a5-launch-05.jpg',
    alt: 'Старт ракеты «Ангара-А5»',
    caption: 'Пуск ракеты-носителя «Ангара-А5» с космодрома Плесецк 19 июня 2025 года.',
    authorOverride: 'Министерство обороны Российской Федерации',
  },
  {
    key: 'angara-a5-launch-01',
    file: 'File:Launch of the Angara-A5 from the Plesetsk cosmodrome (2025-06-19) 01.jpg',
    local: 'products/angara-a5-launch-01.jpg',
    alt: '«Ангара-А5» на стартовом комплексе',
    caption:
      'Ракета «Ангара-А5» на стартовом комплексе космодрома Плесецк, 19 июня 2025 года.',
    authorOverride: 'Министерство обороны Российской Федерации',
  },
  {
    key: 'angara-a5-launch-02',
    file: 'File:Launch of the Angara-A5 from the Plesetsk cosmodrome (2025-06-19) 02.jpg',
    local: 'products/angara-a5-launch-02.jpg',
    alt: 'Пуск «Ангары-А5» с Плесецка',
    caption: 'Пуск «Ангары-А5» с космодрома Плесецк, 19 июня 2025 года.',
    authorOverride: 'Министерство обороны Российской Федерации',
  },
  {
    key: 'angara-a5-launch-03',
    file: 'File:Launch of the Angara-A5 from the Plesetsk cosmodrome (2025-06-19) 03.jpg',
    local: 'products/angara-a5-launch-03.jpg',
    alt: 'Ракета «Ангара-А5» в полёте',
    caption: 'Кадр пуска «Ангары-А5» с космодрома Плесецк, 19 июня 2025 года.',
    authorOverride: 'Министерство обороны Российской Федерации',
  },
  {
    key: 'energia-transporter',
    file: 'File:Energia-rocket-transporter-1.jpg',
    local: 'products/energia-transporter.jpg',
    alt: 'Ракета «Энергия» на транспортёре',
    caption: 'Транспортировка ракеты-носителя «Энергия» на стартовый комплекс.',
  },
  {
    key: 'buran-an225',
    file: 'File:Buran on An-225 (Le Bourget 1989) (cropped).JPEG',
    local: 'products/buran-an225.jpg',
    alt: '«Буран» на самолёте-транспортировщике Ан-225',
    caption:
      'Орбитальный корабль «Буран» на самолёте-транспортировщике Ан-225 на авиасалоне в Ле-Бурже, 1989 год.',
    authorOverride: 'Master Sgt. Dave Casey (USAF)',
  },
  {
    key: 'energia-render',
    file: 'File:Energia Render 3 corrected.png',
    local: 'products/energia-render.png',
    alt: 'Компьютерная визуализация ракеты «Энергия»',
    caption:
      'Компьютерная визуализация ракеты-носителя «Энергия» (свободная лицензия).',
  },
  {
    key: 'buran-energiya-model',
    file: 'File:Buran-Energiya 235.jpg',
    local: 'products/buran-energiya-model.jpg',
    alt: 'Модель комплекса «Энергия — Буран»',
    caption: 'Модель комплекса «Энергия — Буран».',
  },
  {
    key: 'n1-mockup',
    file: 'File:N1 1M1 mockup on the launch pad at the Baikonur Cosmodrome in late 1967.jpg',
    local: 'products/n1-mockup.jpg',
    alt: 'Макет ракеты Н-1 на стартовом столе',
    caption: 'Макет Н-1 1М1 на стартовой позиции Байконура, конец 1967 года.',
  },
  {
    key: 'n1-kh8',
    file: 'File:KH-8 N1.jpg',
    local: 'products/n1-kh8.jpg',
    alt: 'Космический снимок ракеты Н-1 на стартовой позиции',
    caption:
      'Снимок разведывательного спутника KH-8: ракета Н-1 на площадке Тюратам, 19 сентября 1968 года.',
  },
  {
    key: 'sputnik-replica',
    file: 'File:Первый в мире искусственный спутник Земли.jpg',
    local: 'products/sputnik-replica.jpg',
    alt: 'Макет первого искусственного спутника Земли ПС-1',
    caption:
      'Макет первого искусственного спутника Земли ПС-1 в Музее космонавтики и ракетной техники, Санкт-Петербург.',
  },
  {
    key: 'sputnik-stamp',
    file:
      'File:The Soviet Union 1957 CPA 2093 stamp (Launching of First Artificial Earth Satellite. Sputnik 1 encircling Globe) 1200dpi.jpg',
    local: 'products/sputnik-stamp.jpg',
    alt: 'Почтовая марка СССР в честь запуска первого искусственного спутника Земли',
    caption:
      'Почтовая марка СССР 1957 года в честь запуска первого искусственного спутника Земли.',
    authorOverride: 'Почта СССР; рисунок Е. Гундобина',
  },
  {
    key: 'mir-station',
    file: 'File:Mir Space Station viewed from Endeavour during STS-89.jpg',
    local: 'products/mir-station.jpg',
    alt: 'Станция «Мир» на орбите',
    caption:
      'Орбитальный комплекс «Мир» с пристыкованными кораблями, снимок с шаттла «Индевор» (STS-89), 1998 год.',
  },
  {
    key: 'mir-atlantis',
    file: 'File:Atlantis docked to MIR - GPN-2000-001315.jpg',
    local: 'products/mir-atlantis.jpg',
    alt: 'Шаттл «Атлантис», пристыкованный к станции «Мир»',
    caption:
      'Шаттл «Атлантис», пристыкованный к станции «Мир», снимок экипажа «Мира», 4 июля 1995 года.',
  },
  {
    key: 'salyut-drawing',
    file: 'File:Salyut 1 and Soyuz drawing.png',
    local: 'products/salyut-drawing.png',
    alt: 'Схема станции «Салют-1» с кораблём «Союз»',
    caption: 'Иллюстрация NASA: станция «Салют-1» и приближающийся корабль «Союз».',
  },
  {
    key: 'salyut-model',
    file: 'File:Gateway to space 2016, Budapest, Salyut model 2.jpg',
    local: 'products/salyut-model.jpg',
    alt: 'Макет станции «Салют» на выставке',
    caption:
      'Макет станции «Салют» на выставке Gateway to Space в Будапеште, 2016 год.',
  },
  {
    key: 'voskhod-crew',
    file: 'File:Voskhod 2 Crew Portrait.jpg',
    local: 'products/voskhod-crew.jpg',
    alt: 'Портреты Павла Беляева и Алексея Леонова',
    caption: 'Экипаж «Восхода-2»: Павел Беляев и Алексей Леонов (фотомонтаж).',
    authorOverride: 'Erick Soares3 (монтаж); Александр Бормотов; NASA',
  },
  {
    key: 'angara12-launch',
    file: 'File:Angara-1.2 second flight.jpg',
    local: 'products/angara12-launch.jpg',
    alt: 'Старт ракеты «Ангара-1.2»',
    caption: 'Пуск ракеты-носителя «Ангара-1.2» с космодрома Плесецк (второй полёт).',
    authorOverride: 'РВСН России',
  },
  {
    key: 'luna25-model',
    file: 'File:Maquette-Luna-Glob-Lander-b-DSC 0075.jpg',
    local: 'products/luna25-model.jpg',
    alt: 'Макет посадочного аппарата «Луна-25»',
    caption:
      'Макет посадочного аппарата «Луна-25» на авиасалоне в Ле-Бурже, 2015 год.',
  },
  {
    key: 'glonass-m',
    file: 'File:Glonass-M small. CeBIT 2011 Samstag PD 110.jpg',
    local: 'products/glonass-m.jpg',
    alt: 'Макет навигационного спутника «Глонасс-М»',
    caption:
      'Макет навигационного спутника «Глонасс-М» на выставке CeBIT, 2011 год.',
  },
  {
    key: 'glonass-m-maks',
    file: 'File:Glonass-M - MAKS2015part8-13.jpg',
    local: 'products/glonass-m-maks.jpg',
    alt: 'Космический аппарат «Глонасс-М» на авиасалоне МАКС-2015',
    caption: 'Космический аппарат «Глонасс-М» на авиасалоне МАКС-2015.',
  },
  {
    key: 'briz-m',
    file: 'File:Maquettes étages Briz M et KM.jpg',
    local: 'products/briz-m.jpg',
    alt: 'Макеты разгонных блоков «Бриз-М» и «Бриз-КМ»',
    caption:
      'Макеты разгонных блоков «Бриз-М» и «Бриз-КМ» на Парижском авиасалоне, 2013 год.',
  },
  {
    key: 'fregat',
    file: 'File:MAKS Airshow 2013 (Ramenskoye Airport, Russia) (525-13).jpg',
    local: 'products/fregat.jpg',
    alt: 'Разгонный блок «Фрегат» на авиасалоне МАКС-2013',
    caption: 'Разгонный блок «Фрегат» на авиасалоне МАКС-2013.',
  },
  {
    key: 'rd107',
    file: 'File:RD-107 Vostok.jpg',
    local: 'products/rd107.jpg',
    alt: 'Жидкостный ракетный двигатель РД-107',
    caption:
      'Жидкостный ракетный двигатель РД-107 в Музее космонавтики и ракетной техники, Санкт-Петербург.',
  },
  {
    key: 'rd170',
    file: 'File:RD-170.jpg',
    local: 'products/rd170.jpg',
    alt: 'Жидкостный ракетный двигатель РД-170',
    caption:
      'Жидкостный ракетный двигатель РД-170 (масштабный макет 1:1) в павильоне «Космос» на ВДНХ.',
  },
  {
    key: 'rd170-museum',
    file: 'File:RD-170 rocket engine.jpg',
    local: 'products/rd170-museum.jpg',
    alt: 'Двигатель РД-170 в музее',
    caption: 'Двигатель РД-170 в Музее космоса и ракетной техники, Санкт-Петербург.',
  },
  {
    key: 'soyuz-ms',
    file: 'File:Soyuz MS.jpg',
    local: 'products/soyuz-ms.jpg',
    alt: 'Космический корабль «Союз МС» на орбите',
    caption: 'Космический корабль «Союз МС» на орбите.',
    authorOverride: 'NASA; обработка — CactiStaccingCrane',
  },
  {
    key: 'soyuz-engines',
    file: 'File:Soyuz rocket engines.jpg',
    local: 'products/soyuz-engines.jpg',
    alt: 'Сборка ракеты «Союз» в монтажном корпусе',
    caption:
      'Сборка ракеты «Союз» с кораблём «Союз ТМА-5» в монтажном корпусе Байконура, 2004 год.',
  },
  {
    key: 'gagarin',
    file: 'File:Космонавт Юрий Гагарин (cropped).jpg',
    local: 'people/gagarin.jpg',
    alt: 'Портрет Юрия Гагарина',
    caption: 'Юрий Алексеевич Гагарин — первый космонавт планеты.',
  },
  {
    key: 'korolev-stamp',
    file: 'File:The Soviet Union 1969 CPA 3731 stamp (Sergei Korolev).jpg',
    local: 'people/korolev-stamp.jpg',
    alt: 'Почтовая марка СССР с портретом Сергея Королёва',
    caption: 'Почтовая марка СССР 1969 года с портретом С. П. Королёва.',
  },
  {
    key: 'glushko-stamp',
    file: 'File:Rus Stamp GST-Glushko.jpg',
    local: 'people/glushko-stamp.jpg',
    alt: 'Почтовая марка России с портретом Валентина Глушко',
    caption: 'Почтовая марка России 2008 года к 100-летию В. П. Глушко.',
  },
  {
    key: 'chelomey',
    file: 'File:Chelomey 1967.jpg',
    local: 'people/chelomey.jpg',
    alt: 'Портрет Владимира Челомея',
    caption: 'В. Н. Челомей, 1967 год. Фото Г. Корабельникова, Главархив Москвы.',
    authorOverride: 'Главархив Москвы; фото Г. Корабельникова',
  },
  {
    key: 'yangel-stamp',
    file: 'File:Mikhail Yangel 2011.jpg',
    local: 'people/yangel-stamp.jpg',
    alt: 'Почтовая марка Украины с портретом Михаила Янгеля',
    caption: 'Почтовая марка Украины к 100-летию М. К. Янгеля, 2011 год.',
    authorOverride: 'Укрпошта',
  },
  {
    key: 'pilyugin',
    file: 'File:Nikolay Pilyugin 1975.jpg',
    local: 'people/pilyugin.jpg',
    alt: 'Портрет Николая Пилюгина',
    caption: 'Н. А. Пилюгин, 1975 год. Главархив Москвы.',
    authorOverride: 'Главархив Москвы',
  },
  {
    key: 'reshetnev-stamp',
    file: 'File:RUSMARKA-3340.jpg',
    local: 'people/reshetnev-stamp.jpg',
    alt: 'Почтовая марка России с портретом Михаила Решетнёва',
    caption: 'Почтовая марка России к 100-летию М. Ф. Решетнёва, 2024 год.',
    authorOverride: 'Почта России; художник М. Подобед',
  },
  {
    key: 'energia-building',
    file: 'File:Rkkenrgia7.jpg',
    local: 'organizations/energia-building.jpg',
    alt: 'Здание РКК «Энергия»',
    caption: 'Здание РКК «Энергия».',
  },
  {
    key: 'tsniimash',
    file: 'File:Cniimashkor.JPG',
    local: 'organizations/tsniimash.jpg',
    alt: 'Вход в ЦНИИмаш',
    caption: 'Вход в ЦНИИмаш (Королёв, улица Пионерская, 4).',
  },
  {
    key: 'khrunichev',
    file: 'File:P42345701.jpg',
    local: 'organizations/khrunichev.jpg',
    alt: 'Вход в ГКНПЦ имени М. В. Хруничева',
    caption:
      'Вход в Государственный космический научно-производственный центр имени М. В. Хруничева.',
  },
  {
    key: 'kosmos-model',
    file: 'File:Kosmos rocket.jpg',
    local: 'organizations/kosmos-model.jpg',
    alt: 'Модель ракеты-носителя «Космос»',
    caption: 'Модель ракеты-носителя «Космос».',
  },
  {
    key: 'zenit2',
    file: 'File:Zenit-2 rocket ready for launch.jpg',
    local: 'organizations/zenit2.jpg',
    alt: 'Ракета-носитель «Зенит-2» перед пуском',
    caption: 'Ракета-носитель «Зенит-2» перед пуском.',
    authorOverride: 'Автор неизвестен',
  },
  {
    key: 'mashinostroenie',
    file:
      'File:Проходная и здание заводоуправления НПО Машиностроения (cropped).jpg',
    local: 'organizations/mashinostroenie.jpg',
    alt: 'Проходная и здание заводоуправления НПО машиностроения',
    caption: 'Проходная и здание заводоуправления НПО машиностроения.',
  },
  {
    key: 'reshetnev-building',
    file: 'File:"Information Satellite Systems Reshetnev" main building (2006).jpg',
    local: 'organizations/reshetnev-building.jpg',
    alt: 'Главное здание АО «ИСС» имени академика М. Ф. Решетнёва',
    caption:
      'Главное здание АО «ИСС» имени академика М. Ф. Решетнёва в Железногорске, 2006 год.',
  },
  {
    key: 'kbha',
    file: 'File:KBHA.JPG',
    local: 'organizations/kbha.jpg',
    alt: 'Здание КБХА в Воронеже',
    caption: 'Здание КБХА в Воронеже.',
  },
];


const productMedia = {
  1: { cover: 'r7-launch', gallery: ['r7-vdnkh', 'r7-stamp', 'r7-evolution'] },
  3: { cover: 'r7-vdnkh', gallery: ['vostok-stamp', 'gagarin', 'r7-evolution'] },
  8: {
    cover: 'soyuz21b-launch-01',
    gallery: [
      'soyuz21b-launch-02',
      'soyuz21b-launch-03',
      'soyuz21b-launch-04',
      'soyuz-engines',
    ],
  },
  10: {
    cover: 'proton-k-zvezda',
    gallery: ['proton-k-zarya', 'proton-k-granat'],
  },
  11: {
    cover: 'proton-m-night',
    gallery: ['proton-m-rollout', 'proton-m-model'],
  },
  14: {
    cover: 'angara-a5-launch-05',
    gallery: ['angara-a5-launch-01', 'angara-a5-launch-02', 'angara-a5-launch-03'],
  },
  15: {
    cover: 'energia-transporter',
    gallery: ['buran-an225', 'energia-render', 'buran-energiya-model'],
  },
  16: { cover: 'n1-mockup', gallery: ['n1-kh8'] },
  19: { cover: 'sputnik-replica', gallery: ['sputnik-stamp'] },
  20: { cover: 'r7-vdnkh', gallery: ['vostok-stamp', 'gagarin'] },
  26: { cover: 'mir-station', gallery: ['mir-atlantis'] },
  29: { cover: 'glonass-m', gallery: ['glonass-m-maks'] },
  35: { cover: 'briz-m', gallery: ['proton-m-night'] },
  36: { cover: 'fregat', gallery: ['soyuz21b-launch-04'] },
  39: { cover: 'rd107', gallery: ['soyuz-engines', 'r7-vdnkh'] },
  43: { cover: 'rd170', gallery: ['rd170-museum', 'energia-transporter'] },
};

const personMedia = {
  1: 'korolev-stamp',
  2: 'glushko-stamp',
  3: 'chelomey',
  4: 'yangel-stamp',
  6: 'pilyugin',
  8: 'reshetnev-stamp',
};

const organizationMedia = {
  1: 'energia-building',
  2: 'tsniimash',
  3: 'khrunichev',
  5: 'rd170-museum',
  6: 'kosmos-model',
  7: 'zenit2',
  8: 'mashinostroenie',
  11: 'reshetnev-building',
  15: 'kbha',
};

const equipmentClassMedia = {
  RN: 'baikonur-pad',
  KA: 'sputnik-replica',
  RB: 'fregat',
  ZHRD: 'rd170',
  PK: 'soyuz-ms',
  OS: 'mir-station',
};

const eventMedia = {
  1: 'sputnik-replica',
  2: 'gagarin',
  3: 'voskhod-crew',
  4: 'salyut-drawing',
  5: 'mir-station',
  6: 'buran-an225',
  7: 'iss',
  8: 'angara12-launch',
  9: 'luna25-model',
};

const siteMedia = {
  catalogHero: 'baikonur-pad',
  timelineHero: 'buran-an225',
  compareHero: 'proton-k-zarya',
  referencesHero: 'energia-building',
  authHero: 'gagarin',
  collectionsHero: 'mir-station',
  serviceHero: 'tsniimash',
  notFound: 'iss',
  accountHero: 'tsniimash',
  favoritesHero: 'salyut-model',
};

const imagesByKey = new Map(IMAGES.map((image) => [image.key, image]));

function pageUrl(title) {
  return `https://commons.wikimedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
}

async function fetchMetadata(titles) {
  const result = new Map();
  for (let index = 0; index < titles.length; index += 20) {
    const chunk = titles.slice(index, index + 20);
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      prop: 'imageinfo',
      iiprop: 'url|size|extmetadata',
      iiurlwidth: '1400',
      titles: chunk.join('|'),
    });
    let response;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      response = await fetch(`${API}?${params.toString()}`, {
        headers: { 'User-Agent': USER_AGENT },
      });
      if (response.ok) break;
      console.warn(`Commons API ${response.status}, повтор через ${5 * (attempt + 1)} с…`);
      await sleep(5000 * (attempt + 1));
    }
    if (!response?.ok) throw new Error('Не удалось получить метаданные Commons API');
    const json = await response.json();
    for (const page of Object.values(json.query?.pages ?? {})) {
      if (page.missing !== undefined) {
        throw new Error(`Файл не найден на Commons: ${page.title}`);
      }
      const info = page.imageinfo?.[0];
      if (!info) throw new Error(`Нет imageinfo для ${page.title}`);
      result.set(page.title, info);
    }
    if (index + 20 < titles.length) await sleep(4000);
  }
  return result;
}

function clean(value) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function download(url, target) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
      if (!response.ok) {
        const retryAfter = Number(response.headers.get('retry-after'));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter, 60) * 1000
          : 10000 * (attempt + 1);
        console.warn(`  HTTP ${response.status}, пауза ${Math.round(wait / 1000)} с…`);
        await sleep(wait);
        continue;
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length < 1000) throw new Error('Слишком маленький ответ');
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, buffer);
      return buffer.length;
    } catch (error) {
      if (attempt === 4) throw error;
      await sleep(8000 * (attempt + 1));
    }
  }
  throw new Error('download failed');
}

function buildImage(key, meta) {
  const image = imagesByKey.get(key);
  if (!image) throw new Error(`Неизвестный ключ изображения: ${key}`);
  const author = image.authorOverride ?? clean(meta.extmetadata?.Artist?.value) ?? '';
  const license = clean(meta.extmetadata?.LicenseShortName?.value);
  if (!ALLOWED_LICENSES.includes(license)) {
    throw new Error(`Недопустимая лицензия для ${image.file}: «${license}»`);
  }
  return {
    url: `/images/${image.local}`,
    alt: image.alt,
    caption: image.caption,
    source: 'Wikimedia Commons',
    source_url: meta.descriptionurl ?? pageUrl(image.file),
    author: author || 'Автор не указан',
    license,
    license_url: clean(meta.extmetadata?.LicenseUrl?.value) || null,
    width: meta.width ?? null,
    height: meta.height ?? null,
  };
}

async function main() {
  const titles = [...new Set(IMAGES.map((image) => image.file))];
  console.log(`Файлов в манифесте: ${IMAGES.length}, уникальных: ${titles.length}`);
  const metadata = await fetchMetadata(titles);

  const downloaded = new Map();
  for (const [index, image] of IMAGES.entries()) {
    const meta = metadata.get(image.file);
    if (!meta) throw new Error(`Нет метаданных для ${image.file}`);
    const source = meta.thumburl || meta.url;
    const target = join(process.cwd(), 'public', 'images', image.local);
    const already = existsSync(target) ? statSync(target).size : 0;
    const bytes = already > 1000 ? already : await download(source, target);
    downloaded.set(image.key, meta);
    console.log(`  ${String(index + 1).padStart(2, '0')}/${IMAGES.length} ${image.local} (${Math.round(bytes / 1024)} КБ${already > 1000 ? ', уже есть' : ''})`);
    if (already <= 1000) await sleep(2000);
  }

  const media = (key) => buildImage(key, downloaded.get(key));
  const toImages = (keys) => keys.map((key) => media(key));

  const productPayload = {};
  for (const [id, entry] of Object.entries(productMedia)) {
    productPayload[id] = {
      cover: media(entry.cover),
      gallery: toImages(entry.gallery),
    };
  }

  const personPayload = {};
  for (const [id, key] of Object.entries(personMedia)) personPayload[id] = media(key);
  const organizationPayload = {};
  for (const [id, key] of Object.entries(organizationMedia)) organizationPayload[id] = media(key);
  const classPayload = {};
  for (const [code, key] of Object.entries(equipmentClassMedia)) classPayload[code] = media(key);
  const eventPayload = {};
  for (const [id, key] of Object.entries(eventMedia)) eventPayload[id] = media(key);
  const sitePayload = {};
  for (const [key, imageKey] of Object.entries(siteMedia)) sitePayload[key] = media(imageKey);

  const mediaFile = {
    meta: {
      schema: 'assrkt-media-extension-v1',
      generated_at: new Date().toISOString(),
      note:
        'Демонстрационное расширение API изображениями. В актуальной SQL-схеме (docs/sql/01_schema.sql) таблиц и полей для изображений нет; требуется миграция из docs/site/MEDIA.md. Поля не являются существующими полями БД.',
      attribution:
        'Все файлы получены с Wikimedia Commons; автор и лицензия указаны в каждом объекте MediaImage.',
      local_root: '/images/',
    },
    products: productPayload,
    persons: personPayload,
    organizations: organizationPayload,
    equipmentClasses: classPayload,
    events: eventPayload,
    site: sitePayload,
  };

  writeFileSync(join(process.cwd(), 'mock', 'media.json'), `${JSON.stringify(mediaFile, null, 2)}\n`);
  writeFileSync(
    join(process.cwd(), 'src', 'data', 'site-media.json'),
    `${JSON.stringify(sitePayload, null, 2)}\n`,
  );

  const usedKeys = new Set([
    ...Object.values(productMedia).flatMap((entry) => [entry.cover, ...entry.gallery]),
    ...Object.values(personMedia),
    ...Object.values(organizationMedia),
    ...Object.values(equipmentClassMedia),
    ...Object.values(eventMedia),
    ...Object.values(siteMedia),
  ]);
  const unused = IMAGES.filter((image) => !usedKeys.has(image.key)).map((image) => image.key);
  if (unused.length > 0) console.warn(`Не использованы в mock-данных: ${unused.join(', ')}`);

  console.log('Готово: mock/media.json и src/data/site-media.json.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
