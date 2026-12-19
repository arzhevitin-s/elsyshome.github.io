// Reference replacement for bathParseContact in existing Code.gs; do not add as duplicate function.
function bathParseContact(input) {
  if(input.length>500) return {error:'Пришлите адрес и один телефон коротким сообщением — до 500 символов.'};
  const phoneCandidates=input.match(/\+?\d{9,}/g)||[];
  if(phoneCandidates.some(value=>{const digits=value.replace(/\D/g,'');return digits.length>=9 && !(digits.length===10 || (digits.length===11&&/^[78]/.test(digits)));}))return {error:'Проверьте телефон: укажите 11 цифр, начиная с +7 или 8. Например: +79000000000. Пришлите адрес и исправленный телефон одним сообщением.'};
  const re=/(?:\+?[78][\s(-]*)?\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}/g;
  const found=[];let m;
  while((m=re.exec(input))!==null) {
    if((m.index>0&&/\d/.test(input[m.index-1]))||/\d/.test(input[m.index+m[0].length]||'')) continue;
    const digits=m[0].replace(/\D/g,'');
    if(digits.length===10 || (digits.length===11&&/^[78]/.test(digits))) found.push({text:m[0],phone:'+7'+digits.slice(-10)});
  }
  if(found.length>1) return {error:'Укажите один телефон, по которому специалист сможет связаться с вами перед выездом.'};
  const phone=found.length?found[0].phone:'';
  let address=found.length?input.replace(found[0].text,''):input;
  address=address.replace(/(?:телефон|тел\.?|номер(?: телефона)?|для связи)\s*[:—-]?/gi,'').replace(/^\s*адрес\s*[:—-]?/i,'').replace(/^[\s,;:—-]+|[\s,;:—-]+$/g,'').trim();
  if(address.length<8 || address.length>300 || !/[а-яёa-z]/i.test(address) || /^(да|нет|тест|подтвердить запись)$/i.test(address)) address='';
  return {phone:phone,address:bathSafeText(address,300)};
}
