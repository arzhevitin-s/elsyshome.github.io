/* Feature is enabled only after Senler + Apps Script end-to-end acceptance. */
const BATH_SITE_ENABLED = false;
const BATH_SITE_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwYyj4b1boBNCYMAOGn5nFJegbsVWZElVz2-fZu_O7ONNvasnEM1Q-xbQHQMpu8KoNb/exec';

function bathWebsitePayload(intent, form) {
  const fd = form ? new FormData(form) : new FormData();
  const phone = String(fd.get('phone') || '').trim();
  const dimensions = String(fd.get('size') || '').trim();
  const visitDate = String(fd.get('visit_date') || '');
  const name = String(fd.get('name') || '').trim();
  const hasPersonalData = Boolean(phone || name || dimensions || visitDate);
  if (hasPersonalData && !fd.get('pd_consent')) throw new Error('CONSENT');
  if (!state.kind || !state.concept || !state.fixture) throw new Error('CONFIG');
  return {action:'site_create', intent, kind:state.kind, concept:state.concept,
    fixture:state.fixture, name, phone, dimensions, requested_date:visitDate,
    consent:hasPersonalData, source:'website', utm:getStoredUtm()};
}

async function bathContinueInVK(button, intent, formId) {
  const status = document.getElementById(button.dataset.status);
  status.replaceChildren(); button.disabled = true;
  try {
    const body = bathWebsitePayload(intent, formId ? document.getElementById(formId) : null);
    status.textContent = 'Сохраняем выбранный вариант…';
    const response = await fetch(BATH_SITE_ENDPOINT, {method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify(body),
      signal:AbortSignal.timeout(20000), credentials:'omit', referrerPolicy:'no-referrer'});
    if (!response.ok) throw new Error('SERVER');
    const result = await response.json();
    if (result.ok !== true || !/^[a-f0-9]{64}$/.test(result.token || '')) throw new Error('SERVER');
    const link = document.createElement('a');
    link.href = 'https://vk.ru/app5898182_-207179302#s=4137373&force=1&utm_source=website&utm_medium=handoff&utm_campaign=bath_lana&utm_content=' + result.token;
    link.textContent = 'Открыть диалог с Ланой'; link.className = 'cta';
    link.rel = 'noopener noreferrer';
    status.replaceChildren(document.createTextNode('Открываем ВК с выбранной комплектацией. Если переход не произошёл: '), link);
    goal('lana_handoff_created', {intent});
    // Same-tab navigation works after the async request without popup permission.
    window.location.assign(link.href);
  } catch (error) {
    status.textContent = error.message === 'CONSENT'
      ? 'Для передачи заполненных данных отметьте согласие на их обработку.'
      : error.message === 'CONFIG' ? 'Сначала выберите вариант ванной в конструкторе.'
      : 'Не удалось передать данные Лане. Попробуйте ещё раз или оставьте заявку на сайте. Запись на выезд не создана.';
  } finally { button.disabled = false; }
}

if ((BATH_SITE_ENABLED || new URLSearchParams(location.search).get('lana_test') === '1') && new URLSearchParams(location.search).get('lana_chat_test') !== '1') {
  document.querySelectorAll('[data-lana-intent]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => bathContinueInVK(button, button.dataset.lanaIntent, button.dataset.form));
  });
}
