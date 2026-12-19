# Лана на сайте — закрытый пилот

Цель: консультация по выбранной ванной без обязательного мессенджера и телефона, затем осознанное согласие на бесплатный выезд и запись в общий календарь.

## Состояние

На 19.12.2026 закрытый пилот подключён: живой диалог Luna через ProxyAPI, браузерные запросы и сквозная запись в Google Calendar проверены. Добавлены уведомления владельцу в ВК после подтверждения записи. 18 проверок чата и 10 проверок уведомлений с подменёнными внешними сервисами пройдены. Публичный запуск ещё не выполнен; мобильная приёмка и остальные production-вопросы ниже остаются открыты.

## Файлы

- `lana-chat.js` — отдельный виджет с Shadow DOM, короткими сообщениями и вертикальными кнопками. Отображается только с `?lana_chat_test=1`.
- `apps-script/WebChat.gs` — закрытый серверный пилот. Все запросы требуют отдельного кода доступа. Ключ ProxyAPI хранится только в Script Properties.
- `apps-script/calendar-web-integration.md` — изменения в существующем календарном обработчике.
- `tests/test-web-chat.cjs` — проверки разделения сессий, идемпотентности, ограничений, вопросов вне сценария.
- `docs/lana-dialogue-acceptance.md` — приёмка полноценного разговора.

## Подключение Apps Script

1. Добавить WebChat.gs в существующий проект календаря; не создавать отдельный календарный движок.
2. Внести минимальные изменения из calendar-web-integration.md, сохранив VK-ветку.
3. Выполнить initializeLanaWebPilot. Он оставляет LANA_WEB_ENABLED=no и создаёт закрытый код LANA_WEB_PILOT.
4. Владелец вводит ключ ProxyAPI в свойство LANA_PROXY_KEY (не в чат, код или GitHub).
5. Проверить разрешения UrlFetch и календаря. Для закрытого теста установить LANA_WEB_ENABLED=pilot, обновить существующее развёртывание.
6. Открыть сайт с ?lana_chat_test=1 и ввести LANA_WEB_PILOT в поле закрытого теста. Это НЕ ключ провайдера ИИ. Код не публиковать.
7. До завершения приёмки все календарные события от веб-чата помечаются ТЕСТ. Ограничения: 20 стартов / 100 запросов в сутки на весь пилот, до 40 ходов в сессии, 6 часов жизни сессии.

## Не закрытые вопросы перед production

- Уведомления о подтверждённой записи реализованы и проверены. Отдельная передача незаписавшегося клиента человеку ещё не реализована: эта ветка предлагает телефон компании.
- Защита публичного (без кода) доступа и лимит расходов. Нельзя просто удалить проверку pilot.
- Управляемое хранение и удаление заявок/историй, корректное согласие и политика данных для нового канала.
- Проверка вопросов на этапах ввода адреса и телефона: свободные вопросы не должны сохраняться как контакты. Подтверждение записи — только детерминированная кнопка и повторная проверка календаря.
- Контроль пробуждения/перезагрузки страницы и восстановления после истечения сессии.
- Удаление тестовых событий после приёмки. Очистка чата не отменяет запись.
- Никаких обещаний автоматических напоминаний после закрытия сайта.

## Проверка

`node tests/test-web-chat.cjs`

ИИ и календарь подменены в тестах. Тесты не доказывают качество модели или работоспособность внешнего API.


## Уведомления сайта → ВК: проверка 19.12.2026

- `apps-script/Notifications.gs` отправляет подтверждённую заявку фиксированному владельцу; ключ `LANA_VK_COMMUNITY_TOKEN` хранится только в Script Properties.
- В сообщении: дата/время по Перми, адрес, телефон, подтверждённые сведения и имя из итога разговора, номер записи. Заявки остаются тестовыми.
- Опубликована версия Apps Script 8 (19.12.2026, 16:44 по Перми), URL обработчика прежний. Senler не изменялся.
- Полный браузерный тест: Алексей → Пермь/ванная/душ → 23.12.2026 12:00 → тестовые контакты → подтверждение. В календаре проверено одно событие 12:00–14:00, ВК принял уведомление, Сергей подтвердил получение полных данных.
- Тестовое событие удалено, повторный поиск в календаре вернул пустой результат.
- Сохранён один триггер `retryLanaWebNotifications`: основное развертывание, по времени, каждые 5 минут. Ручной прогон того же обработчика после отправки завершился без ошибок; очередь осталась sent=1, pending=0, failed=0. Первое выполнение именно таймером отдельно не наблюдалось.
- Сбой ВК не отменяет созданную бронь. Очередь хранится в Script Properties; повторные попытки используют один random_id и собственный маркер отправки. До 12 попыток с увеличивающимся интервалом; после исчерпания нужна проверка оператором через `inspectLanaWebNotifications` (отдельного аварийного канала пока нет).
- Восстановление пропущенной постановки в очередь сканирует только новые подтверждённые веб-заявки за последние сутки. Восстановление после простоя более суток не покрыто.
- Проверка: `node tests/test-web-chat.cjs` и `node tests/test-notifications.cjs`. Внешние сбои и повторы проверялись на подменённых сервисах; реальный сбой ВК намеренно не создавался.


## Дополнение 19.12.2026, 17:42 (Пермь)

- Мобильная проверка Сергеем: чат восстанавливается после закрытия, кнопки удобны, вопрос о телефоне не сбрасывает выбранные дату и время. Запись Марины на 22.12 15:00–17:00 создана, уведомление с совпадающими данными получено. Тестовое событие удалено.
- В журнале Google подтверждены успешные автоматические запуски retryLanaWebNotifications каждые 5 минут, включая 17:18, 17:23, 17:28, 17:33 и 17:38.
- Опубликована версия 9 с последовательными номерами ЗМ-0001 и далее в новых уведомлениях. Длинный календарный ID хранится внутри очереди. Нумерация проверена локально; новое живое уведомление с коротким номером ещё ожидается в следующем тесте.
- Следующий тест: два независимых браузерных контекста, разные данные, одинаковый слот, оба доведены до подтверждения до первого бронирования. После первого подтверждения второму клиенту должно быть отказано в занятом слоте с предложением другого времени. Результат ещё не получен.


## 2026-12-20 — seven-day retention (v12, private pilot)

- Deployment v12 confirmed 00:09 Perm. SessionStore.gs is appended to live WebChat.gs; repository keeps it separate. Do not duplicate its declarations when deploying.
- Seven-day fixed expiry from chat start (legacy live sessions migrate at first access); gzip chunks in Script Properties, 350 KB total-property safety budget, cache-independent reads. This bounded storage is for private pilot, not production-scale acceptance.
- Existing five-minute notification worker also expires sessions/contact-flow state. Forget deletes session/chunks/contact-flow; existing calendar booking is not cancelled.
- Browser token/pilot code moved from sessionStorage to localStorage; no chat content or ProxyAPI key stored there. Same browser/profile required; clearing site data or closing all incognito windows loses return access.
- Live Code.gs adjustment in >24h stale flow branch: preserve address/phone for user IDs starting web_; refresh dates with bathFlowDays. VK behaviour remains unchanged.
- 28 mocked backend tests passed, including next-day return after clearing cache, migration, deletion and storage budget. Google live verifyLanaDurableSession passed restore after cache removal and deletion; no booking or notification created by probe.
- User confirmed two-client conflict protection, pause/resume and retained memory. Calendar has one latest TEST event bathe088e547cda42cb6625d1b22c5df87df8100161de88e0570 at 22 Dec 12:00–14:00; cleanup pending.
- Public launch remains off. Website browser-restart verification and next-day live user confirmation pending.

- Browser verification completed: after reloading the updated asset (`lana-chat.js?v=20261220-retention7`), a different ordinary user tab restored Marina's complete history without requesting the pilot code. Old cached HTML initially loaded pilot1; reload fixed it. Actual overnight return remains for user acceptance; backend simulated next-day/cache-loss tests passed.
