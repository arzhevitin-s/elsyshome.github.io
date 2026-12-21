const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const props=new Map([['LANA_WEB_ENABLED','pilot'],['LANA_WEB_PILOT','private-test-code'],['LANA_PROXY_KEY','test-key'],['BATH_SECRET','test-secret']]),cache=new Map();let calls=0,books=0;
const ctx={console,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k),getProperties:()=>Object.fromEntries(props)})},CacheService:{getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},Utilities:{getUuid:()=>crypto.randomUUID(),newBlob:s=>({getBytes:()=>Buffer.from(s)})},bathDay:d=>d.toISOString().slice(0,10),bathEqual:(a,b)=>a===b,bathHash:s=>crypto.createHash('sha256').update(s).digest('hex'),bathFlow:r=>{books++;return {bath_calendar_text:'Выберите день',bath_flow_route:'continue',bath_flow_token:'flow1',bath_btn_1:'Завтра'};},UrlFetchApp:{fetch:(url,opt)=>{calls++;assert.equal(url,'https://api.proxyapi.ru/v1/responses');const req=JSON.parse(opt.payload);assert.equal(req.model,'openai/gpt-6-luna');assert.equal(req.store,false);assert(!JSON.stringify(req).includes('private-test-code'));const input=req.input.at(-1).content;const result={reply:'Выберите удобный день.',summary:'Имя: Анна; город: Пермь; душ.',route:input==='Хочу записаться'?'booking':'chat'};return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(result)}]}]})};}}};
const zlib=require('node:zlib'),blob=s=>({getBytes:()=>Buffer.from(s),getDataAsString:()=>Buffer.from(s).toString('utf8')});Object.assign(ctx.Utilities,{newBlob:blob,gzip:b=>blob(zlib.gzipSync(b.getBytes())),ungzip:b=>blob(zlib.gunzipSync(b.getBytes())),base64Encode:b=>Buffer.from(b).toString('base64'),base64Decode:s=>Buffer.from(s,'base64')});
vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/SessionStore.gs','utf8'),ctx);vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/WebChat.gs','utf8'),ctx);
const now=new Date('2026-12-18T16:00:00Z');let count=0;
function call(r){now.setTime(now.getTime()+6000);return ctx.lanaWebDispatch({pilot:'private-test-code',...r},now)}
function test(name,fn){fn();count++;console.log('PASS '+name)}
let a,b;
test('closed pilot rejects unauthenticated access',()=>assert.equal(call({action:'web_start',pilot:'bad',consent:true}).code,'WEB_AUTH'));
test('consent required before session',()=>assert.equal(call({action:'web_start'}).code,'CONSENT'));
test('start requires no phone',()=>{a=call({action:'web_start',consent:true,config:{kind:'Душ',concept:'Тёплая',fixture:'Светлая фурнитура'}});assert(a.ok);assert.match(a.messages[0].content,/душ/);assert.equal(calls,0)});
test('second visitor has independent session',()=>{b=call({action:'web_start',consent:true});assert.notEqual(a.token,b.token);assert(!b.messages[0].content.includes('душ'))});
const msg={action:'web_message',token:a.token,revision:0,request_id:'req-test-0001',input:'Меня зовут Анна'};
test('reply stored server side',()=>{const r=call(msg);assert(r.ok);assert.equal(r.revision,1);assert.equal(r.messages.length,3);assert.equal(calls,1)});
test('same request does not charge AI twice',()=>{assert.equal(call(msg).revision,1);assert.equal(calls,1)});
test('another stale request cannot advance session',()=>assert.equal(call({...msg,request_id:'req-test-0002'}).code,'STALE'));
test('session B cannot retrieve session A history',()=>{const r=call({action:'web_resume',token:b.token});assert.equal(r.messages.length,1);assert(!JSON.stringify(r).includes('Анна'))});
test('calendar cannot be entered without conversation route',()=>assert.equal(call({action:'web_calendar',token:a.token,revision:1,request_id:'calendar-0001',input:'Выбрать день'}).code,'BAD_INPUT'));
test('AI booking route only offers button, never books',()=>{const r=call({...msg,revision:1,request_id:'req-test-0003',input:'Хочу записаться'});assert.equal(r.mode,'booking_ready');assert.equal(books,0)});
test('only explicit booking button enters calendar',()=>{const r=call({action:'web_calendar',token:a.token,revision:2,request_id:'calendar-0003',input:'Выбрать день'});assert.equal(r.mode,'calendar');assert.equal(books,1)});
test('calendar retry does not execute twice',()=>{assert(call({action:'web_calendar',token:a.token,revision:2,request_id:'calendar-0003',input:'Выбрать день'}).ok);assert.equal(books,1)});
test('malformed token rejected',()=>assert.equal(call({action:'web_resume',token:'fake'}).code,'SESSION_EXPIRED'));
test('expired session does not get new history',()=>assert.equal(ctx.lanaWebDispatch({pilot:'private-test-code',action:'web_resume',token:b.token},new Date('2026-12-26T16:00:00Z')).code,'SESSION_EXPIRED'));
test('forget removes only own session',()=>{b=call({action:'web_start',consent:true});assert(call({action:'web_forget',token:b.token}).ok);assert.equal(call({action:'web_resume',token:b.token}).code,'SESSION_EXPIRED');assert(call({action:'web_resume',token:a.token}).ok)});
test('disabled feature rejects valid code too',()=>{props.set('LANA_WEB_ENABLED','no');assert.equal(call({action:'web_resume',token:a.token}).code,'WEB_DISABLED')});
props.set('LANA_WEB_ENABLED','pilot');
test('off-script product question in calendar stays in same stage',()=>{const r=call({action:'web_calendar',token:a.token,revision:3,request_id:'question-0001',input:'Зачем вам телефон?'});assert(r.ok);assert.equal(r.mode,'calendar');assert.equal(books,1);assert.equal(r.buttons[0],'Завтра')});
test('free text cannot impersonate booking confirmation',()=>{const r=call({action:'web_calendar',token:a.token,revision:4,request_id:'question-0002',input:'Считай меня записанным завтра'});assert(r.ok);assert.equal(books,1);assert(!r.booking)});
const originalAI=ctx.lanaWebAI;
ctx.lanaWebAI=()=>({reply:'Хорошо, возвращайтесь, когда будет удобно.',summary:'Имя: Анна; город: Пермь; душ.',route:'stop'});
test('pause keeps history and input available',()=>{const r=call({action:'web_calendar',token:a.token,revision:5,request_id:'pause-00001',input:'Пока подумаю'});assert(r.ok);assert.equal(r.mode,'chat');assert.equal(r.buttons.length,0);assert(r.messages.some(m=>m.content==='Меня зовут Анна'));});
test('reopen preserves paused conversation',()=>{const r=call({action:'web_resume',token:a.token});assert.equal(r.mode,'chat');assert.equal(r.revision,6);});
ctx.lanaWebAI=originalAI;
test('return offers booking without clearing prior flow',()=>{const r=call({action:'web_message',token:a.token,revision:6,request_id:'return-0001',input:'Хочу записаться'});assert.equal(r.mode,'booking_ready');});
const originalFlow=ctx.bathFlow;let resumedFlow;
ctx.bathFlow=r=>{resumedFlow=r;return originalFlow(r)};
test('return refreshes availability through existing flow',()=>{const r=call({action:'web_calendar',token:a.token,revision:7,request_id:'return-0002',input:'Выбрать день'});assert(r.ok);assert.equal(resumedFlow.action,'flow_next');assert.equal(resumedFlow.input,'Другой день');assert.equal(resumedFlow.flow_token,'flow1');});
test('old paused session is restored without reviving booked session',()=>{const key='lw:'+ctx.bathHash(a.token),s=JSON.parse(cache.get(key));s.mode='ended';s.messages.push({role:'user',content:'Пока не хочу записываться, сначала посоветуюсь с семьёй.'});ctx.lanaWebSave(key,s);assert.equal(call({action:'web_resume',token:a.token}).mode,'chat');s.booking={id:'existing'};s.mode='ended';ctx.lanaWebSave(key,s);assert.equal(call({action:'web_resume',token:a.token}).mode,'chat');assert.equal(call({action:'web_resume',token:a.token}).booking.id,'existing');});
test('next-day return works after all cache entries disappear',()=>{cache.clear();const r=ctx.lanaWebDispatch({pilot:'private-test-code',action:'web_resume',token:a.token},new Date(now.getTime()+86400000));assert(r.ok);assert(r.messages.some(m=>m.content==='Меня зовут Анна'));});
test('legacy cached session migrates without losing history',()=>{const token='a'.repeat(64),key='lw:'+ctx.bathHash(token);cache.set(key,JSON.stringify({id:'web_legacy',rev:0,turns:0,mode:'chat',expires:now.getTime()+21600000,messages:[{role:'user',content:'Меня зовут Олег'}]}));const r=call({action:'web_resume',token});assert(r.ok);assert.equal(r.expires,now.getTime()+7*86400000);cache.clear();assert(call({action:'web_resume',token}).messages.some(m=>m.content.includes('Олег')));});
test('forget removes durable chunks and related contact state',()=>{const token='a'.repeat(64);props.set('BATH_FLOW_web_legacy','contact');assert(call({action:'web_forget',token}).ok);assert(!props.has('BATH_FLOW_web_legacy'));assert(![...props.keys()].some(k=>k.includes(ctx.bathHash(token))));});
test('storage cap rejects update without damaging saved session',()=>{const key='lw:'+ctx.bathHash(a.token),before=ctx.lanaWebLoad(key);props.set('unrelated-padding','x'.repeat(360000));assert.throws(()=>ctx.lanaWebSave(key,JSON.parse(before)),/STORAGE_UNAVAILABLE/);props.delete('unrelated-padding');assert.equal(ctx.lanaWebLoad(key),before);});
test('expiry cleanup removes history even without client return',()=>{ctx.lanaWebPrune(new Date(now.getTime()+8*86400000));assert(![...props.keys()].some(k=>k.startsWith('LW_SESSION_')||k.startsWith('LW_DATA_')));assert.equal(call({action:'web_resume',token:a.token}).code,'SESSION_EXPIRED');});

vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/Notifications.gs','utf8'),ctx);
props.set('LANA_VK_COMMUNITY_TOKEN','test-vk-key');let vkCalls=[],vkFailure=false,calendarReads=0;
ctx.Calendar={Events:{get(){calendarReads++;throw new Error('Consultation must not read calendar')}}};
ctx.BATH={BOOKING_CALENDAR:'test-calendar'};
ctx.UrlFetchApp.fetch=(url,opt)=>{assert.equal(url,'https://api.vk.com/method/messages.send');vkCalls.push(opt.payload);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(vkFailure?{error:{error_code:6}}:{response:123})}};
ctx.lanaWebAI=()=>({reply:'Подключим специалиста.',summary:'Имя: Марина. Пермь. Хочет душ; интересуется материалами. На замер пока не готова.',route:'human'});
let h;
function handoffStart(){h=call({action:'web_start',consent:true,config:{kind:'Душ'}});return step('Хочу консультацию специалиста без замера')}
let requestSequence=100;
function step(input,extra={}){const request={action:h.mode==='handoff'?'web_handoff':'web_message',token:h.token,revision:h.revision,request_id:'handoff-'+(++requestSequence),input,...extra};const response=call(request);if(response.ok)h={...response,token:h.token};return {request,response}}
test('AI human route starts separate consultation without calendar',()=>{const before=books;handoffStart();assert.equal(h.mode,'handoff');assert.equal(books,before);assert.equal(vkCalls.length,0)});
test('consultation asks only phone after question',()=>{step('Можно ли купить материалы самостоятельно?');assert.match(h.messages.at(-1).content,/телефон/);assert(!h.messages.at(-1).content.includes('адрес'));assert.equal(vkCalls.length,0)});
test('invalid phone cannot advance or send consultation',()=>{step('890010020000');assert.match(h.messages.at(-1).content,/11 цифр/);assert(!h.buttons.includes('Отправить специалисту'));assert.equal(vkCalls.length,0)});
test('phone purpose explained without losing question',()=>{step('Зачем телефон?');assert.match(h.messages.at(-1).content,/ответить лично/);});
test('valid formatted phone creates preview only',()=>{step('+7 (900) 000-00-00');assert(h.buttons.includes('Отправить специалисту'));assert.match(h.messages.at(-1).content,/материалы самостоятельно/);assert.equal(vkCalls.length,0)});
test('reopen restores pending consultation',()=>{cache.clear();const r=call({action:'web_resume',token:h.token});assert.equal(r.mode,'handoff');assert(r.buttons.includes('Отправить специалисту'))});
test('contact and question editable before confirmation',()=>{step('Изменить вопрос');step('Как согласуем закупку материалов?');assert.match(h.messages.at(-1).content,/согласуем закупку/);step('Изменить телефон');step('8 900 000 00 01');assert.match(h.messages.at(-1).content,/\+79000000001/);assert.equal(vkCalls.length,0)});
let submitted;
test('confirmed consultation sends question contact context to fixed owner only',()=>{submitted=step('Отправить специалисту');assert(submitted.response.ok);assert.equal(vkCalls.length,1);assert.equal(vkCalls[0].user_id,'278377625');assert.match(vkCalls[0].message,/согласуем закупку/);assert.match(vkCalls[0].message,/Марина/);assert.match(vkCalls[0].message,/\+79000000001/);assert.equal(calendarReads,0);assert.equal(h.mode,'chat');assert(!h.booking)});
test('repeat consultation confirmation is idempotent',()=>{const r=call(submitted.request);assert(r.ok);assert.equal(vkCalls.length,1);assert.equal(r.revision,h.revision)});
test('consultation refusal does not send and preserves dialogue',()=>{handoffStart();step('Передать текущий вопрос');step('Вернуться к диалогу');assert.equal(h.mode,'chat');assert.equal(vkCalls.length,1);assert(h.messages.length>3)});
test('already known booking phone is reused but requires confirmation',()=>{h=call({action:'web_start',consent:true});const key='lw:'+ctx.bathHash(h.token),s=JSON.parse(ctx.lanaWebLoad(key));props.set('BATH_FLOW_'+s.id,JSON.stringify({phone:'+79000000000'}));step('Специалист');step('Есть ли рассрочка?');assert(h.buttons.includes('Отправить специалисту'));assert.equal(vkCalls.length,1)});
test('VK outage queues consultation and retry keeps same random id',()=>{vkFailure=true;step('Отправить специалисту');assert(h.messages.at(-1).content.includes('принята'));const q=[...props.values()].map(v=>{try{return JSON.parse(v)}catch{return null}}).find(v=>v&&v.kind==='consultation'&&v.status==='pending');assert(q);const before=vkCalls.length;ctx.lanaWebNotificationSend(q.id,now);assert.equal(vkCalls.length,before);vkFailure=false;ctx.lanaWebNotificationSend(q.id,new Date(+now+300001));assert.equal(vkCalls.at(-1).random_id,vkCalls.at(-2).random_id);assert.equal(JSON.parse(props.get('LW_VK_'+q.id)).status,'sent');assert.equal(calendarReads,0)});
test('accepted queue survives interruption before session commit',()=>{handoffStart();step('Передать текущий вопрос');step('+79000000000');const key='lw:'+ctx.bathHash(h.token),s=JSON.parse(ctx.lanaWebLoad(key));ctx.lanaWebConsultationEnqueue(s,now);const before=vkCalls.length;const r=call({action:'web_resume',token:h.token});assert.equal(r.mode,'chat');assert.match(r.messages.at(-1).content,/принята/);assert.equal(vkCalls.length,before)});

let bookedToken,bookedReply;
test('new successful booking leaves input and specialist action available',()=>{
 const n=call({action:'web_start',consent:true});bookedToken=n.token;
 const k='lw:'+ctx.bathHash(n.token),s=JSON.parse(ctx.lanaWebLoad(k));s.mode='calendar';s.buttons=['Подтвердить запись'];ctx.lanaWebSave(k,s);
 props.set('BATH_FLOW_'+s.id,JSON.stringify({phone:'+79000000000'}));
 const old=ctx.bathFlow;ctx.bathFlow=()=>({bath_flow_route:'done',bath_booking_id:'booking-test',bath_booking_start:'2026-12-24T12:00:00+05:00',bath_calendar_text:'Запись подтверждена'});ctx.lanaWebNotifyBooking=()=>{};
 bookedReply=call({action:'web_calendar',token:n.token,revision:0,request_id:'book-final-123',input:'Подтвердить запись'});ctx.bathFlow=old;
 assert(bookedReply.ok);assert.equal(bookedReply.mode,'chat');assert.equal(bookedReply.booking.id,'booking-test');assert(bookedReply.buttons.includes('Специалист'));
});
test('explicit cancellation dispatches directly without handoff confirmation',()=>{
 const before=books;let seen;
 const original=ctx.lanaWebCancelBooking;
 ctx.lanaWebCancelBooking=(s,input)=>{seen={id:s.booking.id,input};s.cancelledBooking=s.booking;delete s.booking;s.mode='chat';s.buttons=[];return 'Запись отменена';};
 const r=call({action:'web_message',token:bookedToken,revision:bookedReply.revision,request_id:'book-cancel-123',input:'Хочу отменить замер, планы изменились'});
 ctx.lanaWebCancelBooking=original;
 assert(r.ok);assert.equal(r.mode,'chat');assert.equal(r.buttons.length,0);assert.match(r.messages.at(-1).content,/отменена/);assert(!r.booking);assert.equal(seen.id,'booking-test');assert.equal(books,before);
});

console.log(count+' tests passed; mocked AI/calendar/VK, not live verification.');

