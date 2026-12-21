const fs=require('fs'),vm=require('vm'),a=require('assert/strict');let fail=false;
const e={status:'confirmed',start:{dateTime:'2026-12-23T10:00:00Z'},description:'Адрес: Тупиковый переулок 1\nТелефон: +79000000002'};
const c={Calendar:{Events:{get:()=>{if(fail)throw Error('down');return e;}}},BATH:{BOOKING_CALENDAR:'measure'},bathOwned:(e,id)=>a.equal(id,'owner')};vm.createContext(c);vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/WebChat.gs','utf8'),c);c.lanaWebDate=()=> '23 декабря, 15:00';
const s={id:'owner',booking:{id:'existing',start:'old'},summary:'Адрес неизвестен. Старый телефон +79000000000'};
a(c.lanaWebBookingQuestion('Напомни дату, время, адрес и телефон моей записи.'));a(!c.lanaWebBookingQuestion('Замените телефон на +79000000001'));
let t=c.lanaWebBookingAnswer(s);a.match(t,/Тупиковый переулок 1/);a.match(t,/79000000002/);a(!t.includes('79000000000'));a.equal(s.booking.start,e.start.dateTime);
a.equal(c.lanaWebBookingFacts({...s,id:'other'}).lookup_failed,true);
fail=true;a.match(c.lanaWebBookingAnswer(s),/не удалось проверить/);fail=false;e.status='cancelled';a.match(c.lanaWebBookingAnswer(s),/отменена/);
console.log('PASS booking facts: calendar overrides stale summary, ownership and outage checked, cancellation distinguished.');
