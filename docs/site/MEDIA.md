# Медиатека и лицензии изображений

Документ описывает происхождение изображений, атрибуцию и ограничения поставки.
Он сформирован скриптом `scripts/build-media-report.mjs` из `mock/media.json` и
`src/data/site-media.json`. Если меняете состав медиатеки, пересоберите данные командой
`npm run seed:media` и документ командой `npm run docs:media`.

## 1. Статус

- В актуальной SQL-схеме (`docs/sql/01_schema.sql`) нет таблиц и полей для изображений.
  Поля `cover`, `gallery`, `image` и объект `MediaImage` — **расширение контракта API 1.1**,
  а не существующие поля БД.
- Предлагаемая миграция БД описана в [API_CONTRACT.md](API_CONTRACT.md#12-изображения-расширение-контракта-11).
  Проект DDL лежит в `docs/sql/12_media_extension.proposed.sql` и не входит в актуальную
  схему. Файлы изображений хранятся в файловой системе, в БД предполагается хранить путь и
  атрибуцию.
- В mock-режиме данные лежат в `mock/media.json` (сущности API) и
  `src/data/site-media.json` (обложки разделов). `mock/seed.json` и `docs/sql/04_seed.sql`
  не изменялись.
- Все 60 файлов скачаны локально в `public/images/` с Wikimedia Commons. Хотлинков на
  внешние URL в интерфейсе нет. У каждого объекта `MediaImage` заполнены `url`, `alt`,
  `caption`, `source`, `author`, `license`; у большинства также есть `source_url`.

## 2. Политика лицензий

Используются только свободные лицензии, разрешающие повторное использование с указанием
авторства: Public domain, CC0, CC BY 2.0/3.0/4.0, CC BY-SA 2.0/3.0/4.0. Файлы с лицензией
`Fair use` и несвободные логотипы не включены. Для каждого файла в `mock/media.json`
указана ссылка на страницу файла Wikimedia Commons и, где есть, ссылка на текст лицензии.

Авторство и лицензия показываются рядом с каждым изображением в компоненте
`MediaFigure` (подпись, автор, источник, лицензия). Фото без доступного свободного
изображения (например, портреты В. П. Мишина и Н. Д. Кузнецова) не подменяются чужими
фотографиями: интерфейс показывает нейтральную иллюстрацию-заглушку.

## 3. Каталог файлов

| Файл | Alt | Автор | Лицензия | Источник | Где используется |
|---|---|---|---|---|---|
| `organizations/energia-building.jpg` | Здание РКК «Энергия» | Qweasdqwe | CC0 | [Commons](https://commons.wikimedia.org/wiki/File:Rkkenrgia7.jpg) | организация 1; раздел · referencesHero; клиентский раздел · referencesHero |
| `organizations/kbha.jpg` | Здание КБХА в Воронеже | Insider | CC BY-SA 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:KBHA.JPG) | организация 15 |
| `organizations/khrunichev.jpg` | Вход в ГКНПЦ имени М. В. Хруничева | Анатолий Терентьев | CC BY-SA 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:P42345701.jpg) | организация 3 |
| `organizations/kosmos-model.jpg` | Модель ракеты-носителя «Космос» | Dmitry Shipulja (Дмитрий Шипуля) | CC0 | [Commons](https://commons.wikimedia.org/wiki/File:Kosmos_rocket.jpg) | организация 6 |
| `organizations/mashinostroenie.jpg` | Проходная и здание заводоуправления НПО машиностроения | YesSayYes | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:%D0%9F%D1%80%D0%BE%D1%85%D0%BE%D0%B4%D0%BD%D0%B0%D1%8F_%D0%B8_%D0%B7%D0%B4%D0%B0%D0%BD%D0%B8%D0%B5_%D0%B7%D0%B0%D0%B2%D0%BE%D0%B4%D0%BE%D1%83%D0%BF%D1%80%D0%B0%D0%B2%D0%BB%D0%B5%D0%BD%D0%B8%D1%8F_%D0%9D%D0%9F%D0%9E_%D0%9C%D0%B0%D1%88%D0%B8%D0%BD%D0%BE%D1%81%D1%82%D1%80%D0%BE%D0%B5%D0%BD%D0%B8%D1%8F_(cropped).jpg) | организация 8 |
| `organizations/reshetnev-building.jpg` | Главное здание АО «ИСС» имени академика М. Ф. Решетнёва | MaxBioHazard at Russian Wikipedia | CC BY-SA 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:%22Information_Satellite_Systems_Reshetnev%22_main_building_(2006).jpg) | организация 11 |
| `organizations/tsniimash.jpg` | Вход в ЦНИИмаш | Qweasdqwe | CC0 | [Commons](https://commons.wikimedia.org/wiki/File:Cniimashkor.JPG) | организация 2; раздел · serviceHero; раздел · accountHero; клиентский раздел · serviceHero; клиентский раздел · accountHero |
| `organizations/zenit2.jpg` | Ракета-носитель «Зенит-2» перед пуском | Автор неизвестен | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Zenit-2_rocket_ready_for_launch.jpg) | организация 7 |
| `people/chelomey.jpg` | Портрет Владимира Челомея | Главархив Москвы; фото Г. Корабельникова | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Chelomey_1967.jpg) | персоналия 3 |
| `people/gagarin.jpg` | Портрет Юрия Гагарина | ТАСС | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:%D0%9A%D0%BE%D1%81%D0%BC%D0%BE%D0%BD%D0%B0%D0%B2%D1%82_%D0%AE%D1%80%D0%B8%D0%B9_%D0%93%D0%B0%D0%B3%D0%B0%D1%80%D0%B8%D0%BD_(cropped).jpg) | изделие 3 · галерея 2; изделие 20 · обложка; событие 2; раздел · authHero; клиентский раздел · authHero |
| `people/glushko-stamp.jpg` | Почтовая марка России с портретом Валентина Глушко | почта России Нет данных: | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Rus_Stamp_GST-Glushko.jpg) | персоналия 2 |
| `people/korolev-stamp.jpg` | Почтовая марка СССР с портретом Сергея Королёва | Почта CCCH | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:The_Soviet_Union_1969_CPA_3731_stamp_(Sergei_Korolev).jpg) | персоналия 1 |
| `people/pilyugin.jpg` | Портрет Николая Пилюгина | Главархив Москвы | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Nikolay_Pilyugin_1975.jpg) | персоналия 6 |
| `people/reshetnev-stamp.jpg` | Почтовая марка России с портретом Михаила Решетнёва | Почта России; художник М. Подобед | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:RUSMARKA-3340.jpg) | персоналия 8 |
| `people/yangel-stamp.jpg` | Почтовая марка Украины с портретом Михаила Янгеля | Укрпошта | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Mikhail_Yangel_2011.jpg) | персоналия 4 |
| `products/angara-a5-launch-01.jpg` | «Ангара-А5» на стартовом комплексе | Министерство обороны Российской Федерации | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Launch_of_the_Angara-A5_from_the_Plesetsk_cosmodrome_(2025-06-19)_01.jpg) | изделие 14 · галерея 1 |
| `products/angara-a5-launch-02.jpg` | Пуск «Ангары-А5» с Плесецка | Министерство обороны Российской Федерации | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Launch_of_the_Angara-A5_from_the_Plesetsk_cosmodrome_(2025-06-19)_02.jpg) | изделие 14 · галерея 2 |
| `products/angara-a5-launch-03.jpg` | Ракета «Ангара-А5» в полёте | Министерство обороны Российской Федерации | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Launch_of_the_Angara-A5_from_the_Plesetsk_cosmodrome_(2025-06-19)_03.jpg) | изделие 14 · галерея 3 |
| `products/angara-a5-launch-05.jpg` | Старт ракеты «Ангара-А5» | Министерство обороны Российской Федерации | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Launch_of_the_Angara-A5_from_the_Plesetsk_cosmodrome_(2025-06-19)_05.jpg) | изделие 14 · обложка |
| `products/angara12-launch.jpg` | Старт ракеты «Ангара-1.2» | РВСН России | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Angara-1.2_second_flight.jpg) | событие 8 |
| `products/briz-m.jpg` | Макеты разгонных блоков «Бриз-М» и «Бриз-КМ» | Pline | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Maquettes_%C3%A9tages_Briz_M_et_KM.jpg) | изделие 35 · обложка |
| `products/buran-an225.jpg` | «Буран» на самолёте-транспортировщике Ан-225 | Master Sgt. Dave Casey (USAF) | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Buran_on_An-225_(Le_Bourget_1989)_(cropped).JPEG) | изделие 15 · галерея 1; событие 6; раздел · timelineHero; клиентский раздел · timelineHero |
| `products/buran-energiya-model.jpg` | Модель комплекса «Энергия — Буран» | CucaEd | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Buran-Energiya_235.jpg) | изделие 15 · галерея 3 |
| `products/energia-render.png` | Компьютерная визуализация ракеты «Энергия» | Galopujacyjez , Liquidhype777 | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Energia_Render_3_corrected.png) | изделие 15 · галерея 2 |
| `products/energia-transporter.jpg` | Ракета «Энергия» на транспортёре | Аркадий Тарасов | CC BY-SA 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:Energia-rocket-transporter-1.jpg) | изделие 15 · обложка; изделие 43 · галерея 2 |
| `products/fregat.jpg` | Разгонный блок «Фрегат» на авиасалоне МАКС-2013 | Vitaly V. Kuzmin | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:MAKS_Airshow_2013_(Ramenskoye_Airport,_Russia)_(525-13).jpg) | изделие 36 · обложка; класс RB |
| `products/glonass-m-maks.jpg` | Космический аппарат «Глонасс-М» на авиасалоне МАКС-2015 | Vitaly V. Kuzmin | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Glonass-M_-_MAKS2015part8-13.jpg) | изделие 29 · галерея 1 |
| `products/glonass-m.jpg` | Макет навигационного спутника «Глонасс-М» | Bin im Garten | CC BY-SA 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:Glonass-M_small._CeBIT_2011_Samstag_PD_110.jpg) | изделие 29 · обложка |
| `products/luna25-model.jpg` | Макет посадочного аппарата «Луна-25» | Pline | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Maquette-Luna-Glob-Lander-b-DSC_0075.jpg) | событие 9 |
| `products/mir-atlantis.jpg` | Шаттл «Атлантис», пристыкованный к станции «Мир» | NASA | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Atlantis_docked_to_MIR_-_GPN-2000-001315.jpg) | изделие 26 · галерея 1 |
| `products/mir-station.jpg` | Станция «Мир» на орбите | NASA | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Mir_Space_Station_viewed_from_Endeavour_during_STS-89.jpg) | изделие 26 · обложка; класс OS; событие 5; раздел · collectionsHero; клиентский раздел · collectionsHero |
| `products/n1-kh8.jpg` | Космический снимок ракеты Н-1 на стартовой позиции | U.S. Air Force | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:KH-8_N1.jpg) | изделие 16 · галерея 1 |
| `products/n1-mockup.jpg` | Макет ракеты Н-1 на стартовом столе | National Reconnaissance Office | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:N1_1M1_mockup_on_the_launch_pad_at_the_Baikonur_Cosmodrome_in_late_1967.jpg) | изделие 16 · обложка |
| `products/proton-k-granat.jpg` | «Протон-К» с обсерваторией «Гранат» перед пуском | Роскосмос | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Proton_with_Granat.jpg) | изделие 10 · галерея 2 |
| `products/proton-k-zarya.jpg` | «Протон-К» с модулем «Заря» | NASA | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Proton-K-Zarya.jpg) | изделие 10 · галерея 1; раздел · compareHero; клиентский раздел · compareHero |
| `products/proton-k-zvezda.jpg` | «Протон-К» стартует с модулем «Звезда» | NASA | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Proton_Zvezda_crop.jpg) | изделие 10 · обложка |
| `products/proton-m-model.jpg` | Макет ракеты «Протон-М» с головным обтекателем | Pavel Kolotilov | CC BY-SA 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:Model_of_Proton-M_launcher_with_5m_fairing.jpg) | изделие 11 · галерея 2 |
| `products/proton-m-night.jpg` | Ночной старт ракеты «Протон-М» | Роскосмос | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Night_start_of_Proton-M_rocket_with_Blagovest_satellite_17.08.2017.jpg) | изделие 11 · обложка; изделие 35 · галерея 1 |
| `products/proton-m-rollout.jpg` | «Протон-М» в монтажном корпусе перед вывозом | alexpgp | CC BY-SA 2.0 | [Commons](https://commons.wikimedia.org/wiki/File:Proton-M_Being_Readied_for_Rollout,_January_2005.jpg) | изделие 11 · галерея 1 |
| `products/r7-evolution.png` | Схема эволюции ракет семейства Р-7 | NASA / Peter Gorin / Emmanuel Dissais | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Roket_Launcher_R-7.svg) | изделие 1 · галерея 3; изделие 3 · галерея 3 |
| `products/r7-launch.jpg` | Ракета-носитель «Союз-ФГ» стартует с космодрома Байконур | Bill Ingalls | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Sojuz_TMA-9_into_flight.jpg) | изделие 1 · обложка |
| `products/r7-stamp.jpg` | Почтовая марка России с изображением межконтинентальной ракеты Р-7 | Почта России (эскиз марки); скан — Meshok.net | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Russia_stamp_2004_%E2%84%96_988.jpg) | изделие 1 · галерея 2 |
| `products/r7-vdnkh.jpg` | Ракета семейства Р-7 на ВДНХ | Sergei Arssenev | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Semyorka_Rocket_R7_by_Sergei_Korolyov_in_VDNH_Ostankino_RAF0540.jpg) | изделие 1 · галерея 1; изделие 3 · обложка; изделие 20 · галерея 2; изделие 39 · галерея 2 |
| `products/rd107.jpg` | Жидкостный ракетный двигатель РД-107 | Photo by A. Sdobnikov | CC BY 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:RD-107_Vostok.jpg) | изделие 39 · обложка |
| `products/rd170-museum.jpg` | Двигатель РД-170 в музее | Andrey Butko | CC BY-SA 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:RD-170_rocket_engine.jpg) | изделие 43 · галерея 1; организация 5 |
| `products/rd170.jpg` | Жидкостный ракетный двигатель РД-170 | Stanislav Kozlovskiy | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:RD-170.jpg) | изделие 43 · обложка; класс ZHRD |
| `products/salyut-drawing.png` | Схема станции «Салют-1» с кораблём «Союз» | NASA | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Salyut_1_and_Soyuz_drawing.png) | событие 4 |
| `products/salyut-model.jpg` | Макет станции «Салют» на выставке | Christo | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Gateway_to_space_2016,_Budapest,_Salyut_model_2.jpg) | раздел · favoritesHero; клиентский раздел · favoritesHero |
| `products/soyuz-engines.jpg` | Сборка ракеты «Союз» в монтажном корпусе | Bill Ingalls | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Soyuz_rocket_engines.jpg) | изделие 8 · галерея 4; изделие 39 · галерея 1 |
| `products/soyuz-ms.jpg` | Космический корабль «Союз МС» на орбите | NASA; обработка — CactiStaccingCrane | CC0 | [Commons](https://commons.wikimedia.org/wiki/File:Soyuz_MS.jpg) | класс PK |
| `products/soyuz21b-launch-01.jpg` | Ракета «Союз-2.1б» стартует с космодрома | Министерство обороны Российской Федерации | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Soyuz_2.1b_GLONASS-K2_13L_launch_01.jpg) | изделие 8 · обложка |
| `products/soyuz21b-launch-02.jpg` | Пуск ракеты «Союз-2.1б» | Министерство обороны Российской Федерации | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Soyuz_2.1b_GLONASS-K2_13L_launch_02.jpg) | изделие 8 · галерея 1 |
| `products/soyuz21b-launch-03.jpg` | Кадр старта ракеты «Союз-2.1б» | Министерство обороны Российской Федерации | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Soyuz_2.1b_GLONASS-K2_13L_launch_03.jpg) | изделие 8 · галерея 2 |
| `products/soyuz21b-launch-04.jpg` | Ракета «Союз-2.1б» на стартовой площадке 43/3 | Министерство обороны Российской Федерации | CC BY 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Soyuz_2.1b_GLONASS-K2_13L_launch_04.jpg) | изделие 8 · галерея 3; изделие 36 · галерея 1 |
| `products/sputnik-replica.jpg` | Макет первого искусственного спутника Земли ПС-1 | Andrey Butko | CC BY-SA 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:%D0%9F%D0%B5%D1%80%D0%B2%D1%8B%D0%B9_%D0%B2_%D0%BC%D0%B8%D1%80%D0%B5_%D0%B8%D1%81%D0%BA%D1%83%D1%81%D1%81%D1%82%D0%B2%D0%B5%D0%BD%D0%BD%D1%8B%D0%B9_%D1%81%D0%BF%D1%83%D1%82%D0%BD%D0%B8%D0%BA_%D0%97%D0%B5%D0%BC%D0%BB%D0%B8.jpg) | изделие 19 · обложка; класс KA; событие 1 |
| `products/sputnik-stamp.jpg` | Почтовая марка СССР в честь запуска первого искусственного спутника Земли | Почта СССР; рисунок Е. Гундобина | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:The_Soviet_Union_1957_CPA_2093_stamp_(Launching_of_First_Artificial_Earth_Satellite._Sputnik_1_encircling_Globe)_1200dpi.jpg) | изделие 19 · галерея 1 |
| `products/voskhod-crew.jpg` | Портреты Павла Беляева и Алексея Леонова | Erick Soares3 (монтаж); Александр Бормотов; NASA | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Voskhod_2_Crew_Portrait.jpg) | событие 3 |
| `products/vostok-stamp.jpg` | Почтовая марка СССР с ракетой «Восток» на стартовом столе | USSR Post | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:The_Soviet_Union_1969_CPA_3732_stamp_(Vostok_on_Launching_Pad).jpg) | изделие 3 · галерея 1; изделие 20 · галерея 1 |
| `site/baikonur-pad.jpg` | Стартовый стол ракеты «Союз» на космодроме Байконур | Bill Ingalls | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Baikonur_Cosmodrome_Soyuz_launch_pad.jpg) | класс RN; раздел · catalogHero; клиентский раздел · catalogHero |
| `site/iss.jpg` | Международная космическая станция на орбите | NASA | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:The_station_pictured_from_the_SpaceX_Crew_Dragon_5.jpg) | событие 7; раздел · notFound; клиентский раздел · notFound |

## 4. Клиентские обложки разделов

Обложки разделов (`src/data/site-media.json`) ссылаются на те же локальные файлы и
используются как атмосферные изображения страниц: каталог, хронология, сравнение,
справочники, вход, подборки, служебный раздел, личный кабинет, избранное, 404. Каждая
обложка сопровождается видимой подписью и атрибуцией. Это клиентские медиа-ассеты, а не
сущности БД и не часть REST-контракта.

## 5. Воспроизведение

```bash
npm run seed:media   # скачать изображения и пересобрать mock/media.json + site-media.json
npm run docs:media   # пересобрать этот документ
```

Для сборки нужен доступ к `commons.wikimedia.org`. Скрипт проверяет лицензию по белому
списку, скачивает файлы с задержкой и повторными попытками, а при расхождении ожидаемых
количеств или отсутствии файла завершается с ошибкой.
