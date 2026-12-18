# Изменения в существующем календарном проекте

Перед изменением прочитать актуальный Code.gs. Не заменять весь файл старой копией.

В doPost сразу после JSON.parse и до site_create / bathHandle:

```js
if (typeof r.action === 'string' && r.action.indexOf('web_') === 0) {
  return bathJson(lanaWebDispatch(r, new Date()));
}
```

В bathBook описание источника должно различать web_ и VK. Заменить начало description:

```js
description: (user.indexOf('web_') === 0 ? 'Канал: чат сайта\n' : 'ВК: https://vk.ru/id' + user + '\n') +
  bathSafeText(r.summary || '',1000) + '\nДва часа включают дорогу. Бесплатный выезд.\nИсточник: ' +
  (user.indexOf('web_') === 0 ? 'Чат сайта / Apps Script.' : 'Senler / Apps Script.'),
```

В bathFlowSummary аналогично заменить префикс ВК для web_. В bathSitePrefill не импортировать VK-передачу для web_ (в начале return). Ветка сайта передаёт комплектацию и имя через summary.

Все web_* запросы обходят только VK-проверку после собственной проверки закрытого доступа в lanaWebHandle. НЕ расширять TEST_USERS и НЕ ослаблять проверку секрета для Senler. Calendar API, общий lock, повторная проверка занятости, две занятые часы, ограничения воскресенья и записи со следующего дня остаются общими.

Пилот передаёт mode=test в bathFlow независимо от режима VK. Публичную запись включать отдельным осознанным изменением после тестов.
