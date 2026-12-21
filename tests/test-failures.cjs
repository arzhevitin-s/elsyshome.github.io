const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const props=new Map([['LANA_WEB_ENABLED','pilot'],['LANA_WEB_PILOT','private-test-code'],['LANA_PROXY_KEY','test-key'],['BATH_SECRET','test-secret']]),cache=new Map();let calls=0,books=0;
const ctx={console,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k),getProperties:()=>Object.fromEntries(props)})},CacheService:{getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},Utilities:{getUuid:()=>crypto.randomUUID(),newBlob:s=>({getBytes:()=>Buffer.from(s)})},bathDay:d=>d.toISOString().slice(0,10),bathEqual:(a,b)=>a===b,bathHash:s=>crypto.createHash('sha256').update(s).digest('hex'),bathFlow:r=>{books++;return {bath_calendar_text:'Выберите день',bath_flow_route:'continue',bath_flow_token:'flow1',bath_btn_1:'Завтра'};},UrlFetchApp:{fetch:(url,opt)=>{calls++;assert.equal(url,'https://api.proxyapi.ru/v1/responses');const req=JSON.parse(opt.payload);assert.equal(req.model,'openai/gpt-6-luna');assert.equal(req.store,false);assert(!JSON.stringify(req).includes('private-test-code'));const input=req.input.at(-1).content;const result={reply:'Выберите удобный день.',summary:'Имя: Анна; город: Пермь; душ.',route:input==='Хочу записаться'?'booking':'chat'};return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(result)}]}]})};}}};
const zlib=require('node:zlib'),blob=s=>({getBytes:()=>Buffer.from(s),getDataAsString:()=>Buffer.from(s).toString('utf8')});Object.assign(ctx.Utilities,{newBlob:blob,gzip:b=>blob(zlib.gzipSync(b.getBytes())),ungzip:b=>blob(zlib.gunzipSync(b.getBytes())),base64Encode:b=>Buffer.from(b).toString('base64'),base64Decode:s=>Buffer.from(s,'base64')});
vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/SessionStore.gs','utf8'),ctx);vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/WebChat.gs','utf8'),ctx);

const now=new Date('2026-12-21T12:45:00Z');
const call=r=>{now.setTime(now.getTime()+6000);return ctx.lanaWebDispatch({pilot:'private-test-code',...r},now);};
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name)}
const savedFetch=ctx.UrlFetchApp.fetch;
for(const kind of ['HTTP429','HTTP500','TIMEOUT','BAD_JSON','INCOMPLETE'])test('AI '+kind+' keeps history and permits retry',()=>{
 const s=call({action:'web_start',consent:true});assert(s.ok);
 const req={action:'web_message',token:s.token,revision:0,request_id:'failure-'+kind,input:'Что входит в замер?'};
 ctx.UrlFetchApp.fetch=()=>{if(kind==='TIMEOUT')throw Error('TIMEOUT');return {getResponseCode:()=>kind==='HTTP429'?429:kind==='HTTP500'?500:200,getContentText:()=>kind==='BAD_JSON'?'not json':JSON.stringify({status:'incomplete',output:[]})}};
 const r=call(req);assert.equal(r.ok,false);assert(!r.booking);const resumed=call({action:'web_resume',token:s.token});assert(resumed.ok);assert.equal(resumed.revision,0);assert.equal(resumed.messages.length,1);
 ctx.UrlFetchApp.fetch=savedFetch;const retry=call(req);assert(retry.ok);assert.equal(retry.revision,1);
});
test('calendar failure before booking preserves selected stage and retry works',()=>{
 const s=call({action:'web_start',consent:true}),key='lw:'+ctx.bathHash(s.token),state=JSON.parse(ctx.lanaWebLoad(key));state.mode='calendar';state.buttons=['Подтвердить запись'];ctx.lanaWebSave(key,state);
 const req={action:'web_calendar',token:s.token,revision:0,request_id:'calendar-failure',input:'Подтвердить запись'};
 const original=ctx.bathFlow;ctx.bathFlow=()=>{throw Error('CALENDAR_UNAVAILABLE')};const r=call(req);assert(!r.ok);const resumed=call({action:'web_resume',token:s.token});assert(!resumed.booking);assert.equal(resumed.mode,'calendar');assert.equal(resumed.revision,0);assert(resumed.buttons.includes('Подтвердить запись'));ctx.bathFlow=original;assert(call(req).ok);
});
console.log(count+' failure scenarios passed with simulated services; no live provider outage induced.');
