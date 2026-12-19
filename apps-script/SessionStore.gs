/** Private pilot: seven-day sessions; bounded durable storage, no raw access tokens. */
const LANA_WEB_RETENTION_MS=7*86400000;
function lanaWebStoredKey(key){return 'LW_SESSION_'+key.slice(3);}
function lanaWebDelete(key){
  const p=PropertiesService.getScriptProperties(),name=lanaWebStoredKey(key),raw=p.getProperty(name);
  if(raw){const m=JSON.parse(raw);p.deleteProperty(name);for(let i=0;i<m.parts;i++)p.deleteProperty(m.prefix+i);if(m.user)p.deleteProperty('BATH_FLOW_'+m.user);}
  CacheService.getScriptCache().remove(key);
}
function lanaWebPrune(now){
  const all=PropertiesService.getScriptProperties().getProperties();
  for(const name of Object.keys(all).filter(k=>k.indexOf('LW_SESSION_')===0)){
    const m=JSON.parse(all[name]);if(m.expires<=now.getTime())lanaWebDelete('lw:'+name.slice('LW_SESSION_'.length));
  }
}
function cleanupLanaWebSessions(){return lanaWebLock(()=>lanaWebPrune(new Date()));}
function lanaWebLoad(key){
  const p=PropertiesService.getScriptProperties(),raw=p.getProperty(lanaWebStoredKey(key));
  if(!raw)return CacheService.getScriptCache().get(key); // legacy six-hour session
  const m=JSON.parse(raw);let data='';
  for(let i=0;i<m.parts;i++){const part=p.getProperty(m.prefix+i);if(part===null)throw new Error('STORAGE_UNAVAILABLE');data+=part;}
  return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(data),'application/gzip')).getDataAsString('UTF-8');
}
function lanaWebPersist(key,s){
  const p=PropertiesService.getScriptProperties(),name=lanaWebStoredKey(key);
  const body=JSON.stringify(s);if(Utilities.newBlob(body).getBytes().length>80000)throw new Error('LIMIT');
  const encoded=Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(body)).getBytes());
  const oldRaw=p.getProperty(name),old=oldRaw?JSON.parse(oldRaw):null;
  const prefix='LW_DATA_'+key.slice(3)+'_'+Utilities.getUuid().replace(/-/g,'')+'_';
  const values={},parts=Math.ceil(encoded.length/7500);
  for(let i=0;i<parts;i++)values[prefix+i]=encoded.slice(i*7500,(i+1)*7500);
  const manifest=JSON.stringify({prefix,parts,expires:s.expires,user:s.id});
  const all=p.getProperties();let bytes=0;
  for(const k of Object.keys(all))bytes+=Utilities.newBlob(k+all[k]).getBytes().length;
  for(const k of Object.keys(values))bytes+=k.length+values[k].length;
  bytes+=name.length+manifest.length;
  if(bytes>350000)throw new Error('STORAGE_UNAVAILABLE');
  // Publish pointer only after every chunk is durable. Keep the prior session on failure.
  try{for(const k of Object.keys(values))p.setProperty(k,values[k]);p.setProperty(name,manifest);}
  catch(e){for(const k of Object.keys(values))p.deleteProperty(k);throw new Error('STORAGE_UNAVAILABLE');}
  if(old)for(let i=0;i<old.parts;i++)p.deleteProperty(old.prefix+i);
  CacheService.getScriptCache().put(key,body,21600);
}
