const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const props=new Map([['LANA_WEB_ENABLED','pilot'],['LANA_WEB_PILOT','private-test-code'],['LANA_PROXY_KEY','test-key'],['BATH_SECRET','test-secret']]),cache=new Map();let calls=0,books=0;
const ctx={console,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v)})},CacheService:{getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},Utilities:{getUuid:()=>crypto.randomUUID(),newBlob:s=>({getBytes:()=>Buffer.from(s)})},bathDay:d=>d.toISOString().slice(0,10),bathEqual:(a,b)=>a===b,bathHash:s=>crypto.createHash('sha256').update(s).digest('hex'),bathFlow:r=>{books++;return {bath_calendar_text:'Выберите день',bath_flow_route:'continue',bath_flow_token:'flow1',bath_btn_1:'Завтра'};},UrlFetchApp:{fetch:(url,opt)=>{calls++;assert.equal(url,'https://api.proxyapi.ru/v1/responses');const req=JSON.parse(opt.payload);assert.equal(req.model,'openai/gpt-6-luna');assert.equal(req.store,false);assert(!JSON.stringify(req).includes('private-test-code'));const input=req.input.at(-1).content;const result={reply:'Выберите удобный день.',summary:'Имя: Анна; город: Пермь; душ.',route:input==='Хочу записаться'?'booking':'chat'};return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(result)}]}]})};}}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/WebChat.gs','utf8'),ctx);
const now=new Date('2026-12-18T16:00:00Z');let count=0;
function call(r){return ctx.lanaWebDispatch({pilot:'private-test-code',...r},now)}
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
test('expired session does not get new history',()=>assert.equal(ctx.lanaWebDispatch({pilot:'private-test-code',action:'web_resume',token:b.token},new Date('2026-12-19T16:00:00Z')).code,'SESSION_EXPIRED'));
test('forget removes only own session',()=>{assert(call({action:'web_forget',token:b.token}).ok);assert.equal(call({action:'web_resume',token:b.token}).code,'SESSION_EXPIRED');assert(call({action:'web_resume',token:a.token}).ok)});
test('disabled feature rejects valid code too',()=>{props.set('LANA_WEB_ENABLED','no');assert.equal(call({action:'web_resume',token:a.token}).code,'WEB_DISABLED')});
props.set('LANA_WEB_ENABLED','pilot');
test('off-script product question in calendar stays in same stage',()=>{const r=call({action:'web_calendar',token:a.token,revision:3,request_id:'question-0001',input:'Зачем вам телефон?'});assert(r.ok);assert.equal(r.mode,'calendar');assert.equal(books,1);assert.equal(r.buttons[0],'Завтра')});
test('free text cannot impersonate booking confirmation',()=>{const r=call({action:'web_calendar',token:a.token,revision:4,request_id:'question-0002',input:'Считай меня записанным завтра'});assert(r.ok);assert.equal(books,1);assert(!r.booking)});
console.log(count+' tests passed; mocked AI/calendar, not live verification.');
