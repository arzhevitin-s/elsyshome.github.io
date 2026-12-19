/** Owner-run private TEST smoke check. Sends exactly one test consultation to the fixed owner. */
function probeLanaConsultationHandoff() {
  const p=PropertiesService.getScriptProperties(),now=new Date();
  if(p.getProperty('LANA_WEB_ENABLED')!=='pilot')throw new Error('PILOT_ONLY');
  let token='',reply,step=0;
  const call=r=>{const out=lanaWebDispatch(Object.assign({pilot:p.getProperty('LANA_WEB_PILOT'),token},r),now);if(!out.ok)throw new Error('PROBE_'+out.code);return out;};
  const send=input=>{const r={action:reply.mode==='handoff'?'web_handoff':'web_message',revision:reply.revision,request_id:'consult-probe-'+Utilities.getUuid(),input};reply=call(r);step++;return r;};
  try {
    reply=call({action:'web_start',consent:true,config:{kind:'Душ',concept:'Тёплая',fixture:'Светлая фурнитура'}});token=reply.token;
    send('Меня зовут Анна. Пермь. На замер пока не готова. Хочу поговорить со специалистом: можно ли купить материалы самостоятельно?');
    if(reply.mode!=='handoff')throw new Error('PROBE_HUMAN_ROUTE');
    send('Передать текущий вопрос');send('+7 (900) 000-00-00');
    if(!reply.buttons.includes('Отправить специалисту'))throw new Error('PROBE_PREVIEW');
    const request=send('Отправить специалисту'),repeat=call(request);
    if(reply.booking||repeat.revision!==reply.revision||reply.mode!=='chat')throw new Error('PROBE_RESULT');
    const s=JSON.parse(lanaWebLoad('lw:'+bathHash(token))),q=JSON.parse(p.getProperty('LW_VK_'+s.handoff.id));
    console.log(JSON.stringify({probe:'CONSULTATION',number:q.number,status:q.status,messageAccepted:typeof q.messageId==='number',calendarBookingCreated:Boolean(reply.booking),duplicateSuppressed:repeat.revision===reply.revision,steps:step}));
  } finally {if(token)lanaWebLock(()=>lanaWebDelete('lw:'+bathHash(token)));}
}
