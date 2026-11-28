<div align="center">

<img src="brand/logo.svg" width="96" height="96" alt="Tracker Studio logo">

# Tracker Studio

**Современный интерфейс для RuTracker: обложки, тёмная тема, быстрый просмотр.**

[![Версия](https://img.shields.io/github/v/release/CharlesSBL/tracker-studio?label=версия&color=blue)](https://github.com/CharlesSBL/tracker-studio/releases)
[![Лицензия](https://img.shields.io/badge/лицензия-GPL--3.0-green)](LICENSE)
![Chrome / Edge](https://img.shields.io/badge/Chrome%20%2F%20Edge-✓-brightgreen)
![Firefox](https://img.shields.io/badge/Firefox-✓-brightgreen)
![Safari](https://img.shields.io/badge/Safari-macOS-lightgrey)

[English version](readme_ENGLISH.md) · [Установка](#установка) · [Возможности](#возможности) · [Безопасность](#безопасность)

</div>

> [!NOTE]
> Плагин меняет **только внешний вид** HTML-страниц RuTracker. Он ничего не продвигает, не связан с пиратством и не трогает контент, раздачи и правила сервиса.

У RuTracker один из лучших каталогов в интернете и интерфейс, застрявший в 2005 году. Tracker Studio это исправляет: бесплатно, с открытым кодом, без аккаунта, сервера и телеметрии. Всё работает в вашем браузере.

<table>
  <tr>
    <th align="center">До</th>
    <th align="center">После</th>
  </tr>
  <tr>
    <td><img src="photos/before.jpg" alt="Классический RuTracker"></td>
    <td><img src="photos/after.jpg" alt="Tracker Studio"></td>
  </tr>
</table>

## Установка

<details open>
<summary><b>Chrome / Edge</b> (и любой Chromium-браузер)</summary>

1. Скачайте `tracker-studio-<версия>-chrome.zip` из [Releases](https://github.com/CharlesSBL/tracker-studio/releases) и распакуйте в постоянное место.
2. Откройте `chrome://extensions` (или `edge://extensions`) и включите **Режим разработчика**.
3. Нажмите **Загрузить распакованное** и выберите папку. Перезагрузите RuTracker.

</details>

<details>
<summary><b>Firefox</b></summary>

1. Скачайте `tracker-studio-<версия>-firefox.zip` из Releases и распакуйте.
2. Откройте `about:debugging#/runtime/this-firefox`, нажмите **Загрузить временное дополнение…** и выберите `manifest.json`.

> [!WARNING]
> Временные дополнения удаляются при перезапуске Firefox. Постоянная публикация в AMO в планах.

</details>

<details>
<summary><b>Safari</b> (только macOS + Xcode)</summary>

Apple не позволяет собирать расширения Safari на Windows и Linux. Скачайте `tracker-studio-<версия>-safari.zip` и следуйте `SAFARI-BUILD.md` внутри (одна команда `xcrun safari-web-extension-converter`).

</details>

## Возможности

| | |
|---|---|
| 🎬 **Витрина вместо таблицы** | Постеры, сетка, бесконечная прокрутка. Таблица доступна в один клик. |
| ⚡ **Быстрый просмотр** | Панель с обложкой, трейлером YouTube, скриншотами, файлами и комментариями. Без перезагрузки страницы. |
| 🖼️ **Просмотрщик скриншотов** | Полноэкранный режим с листанием. |
| 🏆 **Топ по нескольким разделам** | Вежливый опрос разделов по очереди, с паузами и экспоненциальной задержкой при 429/503; топ-500 собирается локально (до 40 разделов сразу). |
| ⌨️ **Ctrl+K** | Переход в раздел, поиск, смена темы и языка, сохранённые фильтры. |
| 🩹 **Мёртвые обложки** | Заменяет рекламные заглушки с мёртвых фотохостингов настоящими обложками. |
| 🎨 **Настройки** | Тема, размер карточек, ширина сетки, анимации, русский или английский. Всё хранится локально. |

<details>
<summary><b>Больше скриншотов</b></summary>

**Режим таблицы**

![Режим таблицы](photos/table.jpg)

**Быстрый просмотр раздачи**

![Быстрый просмотр раздачи](photos/item-preview.jpg)

**Просмотр скриншотов**

![Просмотр скриншотов](photos/item-photo.jpg)

**Сортировка по нескольким разделам (светлая тема)**

![Сортировка по нескольким разделам](photos/light-theme.jpg)

**Дерево категорий с поиском**

![Дерево категорий](photos/menu.png)

</details>

## Безопасность

- **Один клик назад.** Классический RuTracker всегда доступен (кнопка ✨ Studio). Страницы вроде posting и личных сообщений сохраняют оригинальный интерфейс.
- **Всё остаётся в браузере.** Настройки и кэш обложек хранятся локально (localStorage / IndexedDB), без аналитики и бэкенда. Подробнее: [`PRIVACY.md`](PRIVACY.md).
- **Бережно к серверу.** Запросы идут парами с паузами, на HTTP 429/503 включается экспоненциальная задержка.
- **Минимум разрешений.** Служебных разрешений нет (permissions: []); google.com, bing.com и youtube.com нужны только для загрузки обложек и трейлеров, которых нет в раздаче.
- **Без ключей и регистраций.** Поддерживаются зеркала .org, .net и .nl.

<details>
<summary><b>Для любопытных: как это работает</b></summary>

У RuTracker нет публичного API, только серверный HTML в `windows-1251`. Studio парсит живой DOM чистыми функциями (`Document → Object`), декодирует страницы через `TextDecoder`, кодирует поисковые POST собственным энкодером windows-1251 и маршрутизирует через `history.pushState`. Старая страница лишь скрыта CSS-классом, но не уничтожена.

- **Архитектура:** IIFE-модули в едином пространстве имён `window.RT`, порядок загрузки задан в `manifest.json`, стили разбиты на 12 слоёв каскада. Без сборки: файлы репозитория и есть расширение.
- **Обложки:** `IntersectionObserver` грузит постеры только для видимых карточек, кэш в `IndexedDB` (с RAM-фолбэком).
- **Безопасность:** импортированный HTML проходит `RT.sanitizeImported()`: вырезаются атрибуты `on*`, `<script>`, чужие `<iframe>` и `javascript:`-ссылки.
- **Качество:** AST-проверка (`tools/check.ts`) и 35 регрессионных тестов на Bun + happy-dom. Запуск: `bun run verify`.
- **Ограничения:** парсер зависит от разметки RuTracker (`#tor-tbl`, `tr.hl-tr`, …). Если шаблоны изменятся, часть функций откатится к классическому виду.

</details>

## Лицензия

[GPL-3.0-or-later](LICENSE). Неофициальный проект, не связан с RuTracker.org; «RuTracker» является товарным знаком его владельцев. Код обрабатывает только общедоступный HTML страниц и не распространяет ресурсы сервиса. Используйте в соответствии с правилами сервиса и применимым законодательством.

---

<div align="center">

Если проект полезен, поставьте ⭐: это помогает другим его найти.

[![Star History Chart](https://api.star-history.com/svg?repos=CharlesSBL/tracker-studio&type=Date)](https://star-history.com/#CharlesSBL/tracker-studio&Date)

</div>