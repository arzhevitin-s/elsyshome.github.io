/** Website booking -> owner VK. Token stays in Script Properties.
 * Install retryLanaWebNotifications as a five-minute time trigger.
 * Booking confirmation is independent of notification delivery.
 */
function initializeLanaWebNotifications() {
  const p=PropertiesService.getScriptProperties();
  if(!p.getProperty('LW_VK_RECOVERY_FROM'))p.setProperty('LW_VK_RECOVERY_FROM',String(Date.now()));
  console.log('Website notification recovery initialized.');
}
function lanaWebNotifyBooking(flow, now) {
  if (!flow.bath_booking_id || !flow.bath_owner_summary) return;
  try {
    lanaWebNotificationEnqueue(flow, now);
    lanaWebNotificationSend(flow.bath_booking_id, now);
  } catch (e) { console.log('LANA_VK_NOTIFICATION_PENDING'); }
}
function lanaWebNotificationEnqueue(flow, now) {
  const id=String(flow.bath_booking_id);
  if (!/^[a-z0-9]{10,100}$/.test(id)) throw new Error('INVALID_BOOKING_ID');
  return lanaWebLock(()=>{
    const p=PropertiesService.getScriptProperties(), key='LW_VK_'+id;
    if(p.getProperty(key))return;
    const sequence=Number(p.getProperty('LANA_BOOKING_SEQUENCE')||0)+1;
    if(!Number.isSafeInteger(sequence)||sequence<1)throw new Error('INVALID_BOOKING_SEQUENCE');
    p.setProperty('LANA_BOOKING_SEQUENCE',String(sequence));
    const number='ЗМ-'+String(sequence).padStart(4,'0');
    const message='ТЕСТ — Лана | Заявка с сайта\n'+String(flow.bath_owner_summary).slice(0,2800)+
      '\nНомер заявки: '+number+'\nЭто тестовая запись, выезд не требуется.';
    p.setProperty(key,JSON.stringify({id,number,message,status:'pending',attempts:0,created:now.getTime(),next:now.getTime()}));
  });
}
function lanaWebConsultationEnqueue(s,now) {
  const h=s.handoff;
  if(!h||!/^consult[a-f0-9]{40}$/.test(h.id)||!lanaWebHandoffPhone(h.phone)||!h.question)throw new Error('BAD_INPUT');
  return lanaWebLock(()=>{
    const p=PropertiesService.getScriptProperties(),key='LW_VK_'+h.id,existing=p.getProperty(key);
    if(existing)return JSON.parse(existing);
    const sequence=Number(p.getProperty('LANA_CONSULTATION_SEQUENCE')||0)+1;
    if(!Number.isSafeInteger(sequence)||sequence<1)throw new Error('INVALID_CONSULTATION_SEQUENCE');
    const number='КС-'+String(sequence).padStart(4,'0');
    const message='ТЕСТ — Лана | Консультация с сайта\nЗаявка: '+number+'\nТелефон: '+h.phone+'\nВопрос: '+h.question.slice(0,1200)+'\nКраткая история: '+(h.summary||'Детали пока не сообщены.')+'\nКомплектация: '+Object.values(s.config||{}).join(', ')+(s.booking?'\nРанее созданная запись: '+s.booking.id:'')+'\nФрагмент беседы:\n'+String(h.history||'').slice(0,1100)+'\nЗапись на замер этой заявкой не создаётся. Это тест, звонить не требуется.';
    const q={id:h.id,kind:'consultation',number,message:message.slice(0,3900),status:'pending',attempts:0,created:now.getTime(),next:now.getTime()};
    p.setProperty('LANA_CONSULTATION_SEQUENCE',String(sequence));
    p.setProperty(key,JSON.stringify(q));return q;
  });
}
function lanaWebNotificationSend(id, now) {
  const key='LW_VK_'+id, p=PropertiesService.getScriptProperties();
  const task=lanaWebLock(()=>{
    const raw=p.getProperty(key);if(!raw)return null;
    const q=JSON.parse(raw);
    if(q.status!=='pending'||q.next>now.getTime()||(q.lease||0)>now.getTime())return null;
    q.lease=now.getTime()+180000;p.setProperty(key,JSON.stringify(q));return q;
  });
  if(!task)return;
  let messageId=null,errorCode='TEMPORARY',cancelled=false;
  try {
    const event=['consultation','cancellation','reschedule','contact_update'].includes(task.kind)?{status:'confirmed'}:Calendar.Events.get(BATH.BOOKING_CALENDAR,id);
    if(event.status==='cancelled')cancelled=true;
    else {
      const token=p.getProperty('LANA_VK_COMMUNITY_TOKEN');
      if(!token)throw new Error('KEY_MISSING');
      const res=UrlFetchApp.fetch('https://api.vk.com/method/messages.send',{
        method:'post',payload:{access_token:token,v:'5.199',user_id:'278377625',
          random_id:String(parseInt(bathHash('lana-web:'+id).slice(0,7),16)||1),message:task.message},muteHttpExceptions:true});
      let body={};try{body=JSON.parse(res.getContentText());}catch(e){}
      if(res.getResponseCode()===200&&typeof body.response==='number'&&body.response>0)messageId=body.response;
      else errorCode=body.error&&Number.isInteger(body.error.error_code)?'VK_'+body.error.error_code:'HTTP_'+res.getResponseCode();
    }
  } catch(e) { errorCode=e.message==='KEY_MISSING'?'KEY_MISSING':'TEMPORARY'; }
  lanaWebLock(()=>{
    const raw=p.getProperty(key);if(!raw)return;
    const q=JSON.parse(raw);if(q.status!=='pending')return;
    if(messageId||cancelled) {
      p.setProperty(key,JSON.stringify({id,number:q.number,status:cancelled?'cancelled':'sent',messageId,created:q.created,finished:now.getTime()}));
    } else {
      q.attempts++;delete q.lease;q.errorCode=errorCode;
      q.next=now.getTime()+Math.min(3600000,300000*Math.pow(2,Math.min(q.attempts-1,4)));
      if(q.attempts>=12||now.getTime()-q.created>86400000)q.status='failed';
      p.setProperty(key,JSON.stringify(q));
    }
  });
}
function retryLanaWebNotifications() {
  try{if(typeof cleanupLanaWebSessions==='function')cleanupLanaWebSessions();}catch(e){console.log('LANA_SESSION_CLEANUP_PENDING');}
  const now=new Date(), p=PropertiesService.getScriptProperties();
  try{if(typeof retryLanaWebCancellations==='function')retryLanaWebCancellations(now);}catch(e){console.log('LANA_CANCEL_RECOVERY_PENDING');}
  try{if(typeof retryLanaWebMoves==='function')retryLanaWebMoves(now);}catch(e){console.log('LANA_MOVE_RECOVERY_PENDING');}
  try{if(typeof retryLanaWebContacts==='function')retryLanaWebContacts(now);}catch(e){console.log('LANA_CONTACT_RECOVERY_PENDING');}
  try{if(typeof retryLanaWebDetails==='function')retryLanaWebDetails(now);}catch(e){console.log('LANA_DETAILS_RECOVERY_PENDING');}
  // Recover confirmed bookings even if the request stopped before enqueueing.
  const all=p.getProperties();
  for(const key of Object.keys(all).filter(k=>k.indexOf('BATH_FLOW_web_')===0)) {
    try {
      const s=JSON.parse(all[key]);
      if(s.stage==='booked'&&s.updated>=Math.max(now.getTime()-86400000,Number(p.getProperty('LW_VK_RECOVERY_FROM')||now.getTime()))&&s.view&&s.view.bath_booking_id)
        lanaWebNotificationEnqueue(s.view,now);
    }catch(e){console.log('LANA_VK_RECOVERY_PENDING');}
  }
  const jobs=p.getProperties();let attempted=0;
  for(const key of Object.keys(jobs).filter(k=>k.indexOf('LW_VK_')===0&&k!=='LW_VK_RECOVERY_FROM')) {
    const q=JSON.parse(jobs[key]);
    if(q.status==='pending'&&q.next<=now.getTime()&&attempted<10){attempted++;try{lanaWebNotificationSend(q.id,now);}catch(e){console.log('LANA_VK_RETRY_PENDING');}}
    // Recovery only scans the last day; keep deduplication markers for 30 days.
    if(q.status!=='pending'&&now.getTime()-(q.finished||q.created)>30*86400000)p.deleteProperty(key);
  }
}
function inspectLanaWebNotifications() {
  const all=PropertiesService.getScriptProperties().getProperties(),counts={pending:0,sent:0,failed:0,cancelled:0};
  const errors=[];
  for(const key of Object.keys(all).filter(k=>k.indexOf('LW_VK_')===0&&k!=='LW_VK_RECOVERY_FROM')){
    const q=JSON.parse(all[key]);counts[q.status]=(counts[q.status]||0)+1;
    if(q.errorCode)errors.push(q.errorCode);
  }
  console.log(JSON.stringify({counts,errors}));
}

