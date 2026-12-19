// لوحة تحكم «وين الصرافة»: الموافقات والصرافات والأماكن والإعدادات، على نفس خريطة التطبيق 3D
// الأجزاء المشتركة منسوخة من app.js (قاعدة البيانات، الحسابات، الألوان، الأيقونات)
{
const APP=window.APP||{};
const CAT='sarafa';
let cfg={requireApproval:true,tabs:{}};
const PALETTE=['#2563eb','#0f766e','#16a34a','#dc2626','#ea580c','#7c3aed','#db2777','#0891b2','#475569'];
const CITIES=[['بغداد',33.3152,44.3661],['البصرة',30.5085,47.7804],['أربيل',36.1911,44.0092],['الموصل',36.345,43.145],['النجف',32.0259,44.3462],['كربلاء',32.616,44.0249],['السليمانية',35.5613,45.43],['كركوك',35.4681,44.3922],['الحلة',32.4637,44.4196],['الناصرية',31.0439,46.2576],['الديوانية',31.9929,44.9255],['العمارة',31.8356,47.144],['الكوت',32.5128,45.8182],['الرمادي',33.4258,43.2999],['دهوك',36.8669,42.9503],['سامراء',34.1983,43.8742],['بعقوبة',33.7466,44.6437],['السماوة',31.3099,45.2803]];
const STYLE={day:'https://tiles.openfreemap.org/styles/liberty',night:'https://tiles.openfreemap.org/styles/dark'};
const H=3600000,DAY=24*H;
// ===================== مساعدات =====================
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=t=>{$('toast').textContent=t;$('toast').style.display='block';clearTimeout(toast.h);toast.h=setTimeout(()=>$('toast').style.display='none',2800)};
const ls={get:(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const normPhone=p=>String(p||'').replace(/[^\d]/g,'').replace(/^964/,'0');
const iqd=n=>Number(n).toLocaleString('en-US')+' د.ع';
const mins=t=>{const m=/^(\d\d):(\d\d)$/.exec(t||'');return m?+m[1]*60+ +m[2]:null};
const t12=t=>{const m=mins(t);if(m==null)return '';let h=Math.floor(m/60),mm=String(m%60).padStart(2,'0');const ap=h<12?'ص':'م';h=h%12||12;return `${h}${mm!=='00'?':'+mm:''} ${ap}`};
const dist=(a,b)=>{const R=6371,r=x=>x*Math.PI/180,dl=r(b[1]-a[1]),dn=r(b[0]-a[0]);
  const h=Math.sin(dl/2)**2+Math.cos(r(a[1]))*Math.cos(r(b[1]))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
const relT=t=>{const m=Math.round((Date.now()-t)/60000);if(m<60)return `قبل ${Math.max(1,m)} دقيقة`;const h=Math.round(m/60);if(h<24)return `قبل ${h} ساعة`;return `قبل ${Math.round(h/24)} يوم`};
const fmtKm=km=>km<1?[Math.round(km*1000),'متر']:[km.toFixed(1),'كم'];
const eta=km=>Math.max(1,Math.round(km*1.35/25*60));   // تقريبي: طريق أطول بـ35% وسرعة 25 كم/س
const clean=o=>{const r={};for(const k in o)if(o[k]!==undefined&&k!=='_id')r[k]=o[k];return r};
const loadScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
const errMsg=e=>/permission/i.test(e?.code||e?.message||'')?'ما مسموح تسوي هالشي':'ما انحفظ، تأكد من الإنترنت';
const DEMO=!window.FIREBASE_CONFIG;
let fs=null;
const DB={
  watchers:[],
  _load(c){return ls.get('demo:'+c,{})},
  _save(c,o){try{localStorage.setItem('demo:'+c,JSON.stringify(o))}catch(e){toast('ذاكرة الجهاز ممتلئة')}this.watchers.filter(w=>w.c===c).forEach(w=>w.run())},
  _match(d,where){return (where||[]).every(([f,op,v])=>{const x=d[f];return op==='=='?x===v:op==='>'?x>v:op==='in'?v.includes(x):true})},
  _rows(c,o={}){return Object.entries(this._load(c)).map(([id,d])=>({...d,_id:id})).filter(d=>this._match(d,o.where))},
  _q(c,o={}){let q=fs.collection(c);(o.where||[]).forEach(w=>q=q.where(...w));return q},
  async get(c,id){if(DEMO){const d=this._load(c)[id];return d?{...d,_id:id}:null}const s=await fs.collection(c).doc(id).get();return s.exists?{...s.data(),_id:id}:null},
  async set(c,id,data){if(DEMO){const o=this._load(c);o[id]=clean(data);this._save(c,o);return}await fs.collection(c).doc(id).set(clean(data))},
  async update(c,id,part){if(DEMO){const o=this._load(c);o[id]={...(o[id]||{}),...clean(part)};this._save(c,o);return}await fs.collection(c).doc(id).update(clean(part))},
  async add(c,data){const id=Date.now().toString(36)+Math.random().toString(36).slice(2,7);if(DEMO){await this.set(c,id,data);return id}const r=await fs.collection(c).add(clean(data));return r.id},
  // زيادة عداد بواحد (للإحصائيات)
  async inc(c,id,base,f){if(DEMO){const o=this._load(c);const d=o[id]||{...base,views:0,navs:0,calls:0};d[f]=(d[f]||0)+1;o[id]=d;this._save(c,o);return}
    await fs.collection(c).doc(id).set({...base,[f]:firebase.firestore.FieldValue.increment(1)},{merge:true})},
  async del(c,id){if(DEMO){const o=this._load(c);delete o[id];this._save(c,o);return}await fs.collection(c).doc(id).delete()},
  async query(c,o={}){if(DEMO)return this._rows(c,o);const q=await this._q(c,o).get();return q.docs.map(d=>({...d.data(),_id:d.id}))},
  watch(c,o,cb){if(DEMO){const w={c,run:()=>cb(this._rows(c,o))};this.watchers.push(w);w.run();return()=>{this.watchers=this.watchers.filter(x=>x!==w)}}
    return this._q(c,o).onSnapshot(q=>cb(q.docs.map(d=>({...d.data(),_id:d.id}))),e=>console.warn(c,e))}
};

// ===================== حسابات أصحاب المحلات =====================
const Auth={
  a:null,
  async init(){
    if(DEMO)return;
    await loadScript('lib/firebase-app-compat.js');
    await Promise.all([loadScript('lib/firebase-auth-compat.js'),loadScript('lib/firebase-firestore-compat.js')]);
    firebase.initializeApp(window.FIREBASE_CONFIG);
    fs=firebase.firestore();try{fs.enablePersistence({synchronizeTabs:true}).catch(()=>{})}catch(e){}
    this.a=firebase.auth();
    await new Promise(r=>{const u=this.a.onAuthStateChanged(()=>{u();r()})});
  },
  uid(){if(DEMO)return ls.get('demoUser',null);const u=this.a.currentUser;return u&&!u.isAnonymous?u.uid:null},
  // هوية مجهولة للسائق (حتى يكدر يضيف محطة بدون حساب)
  async anon(){if(DEMO){let g=ls.get('demoGuest',null);if(!g){g='g'+Math.random().toString(36).slice(2,10);ls.set('demoGuest',g)}return this.uid()||g}if(!this.a.currentUser)await this.a.signInAnonymously();return this.a.currentUser.uid},
  // كل رقم إله حساب. إذا انعمل كود من الإدارة، الرقم ينربط بحساب جديد (logins)
  async emailFor(phone){try{const l=await DB.get('logins',phone);if(l?.email)return l.email}catch(e){}return phone+'@wain-sarafa.app'},
  async signUp(phone,pass){
    if(DEMO){const u=ls.get('demoUsers',{});if(u[phone])throw{code:'auth/email-already-in-use'};u[phone]=pass;ls.set('demoUsers',u);ls.set('demoUser',phone);return}
    if(await DB.get('logins',phone).catch(()=>null))throw{code:'auth/email-already-in-use'};
    await this.a.createUserWithEmailAndPassword(phone+'@wain-sarafa.app',pass)},
  async signIn(phone,pass){
    if(DEMO){if(ls.get('demoUsers',{})[phone]!==pass)throw{code:'auth/invalid-credential'};ls.set('demoUser',phone);return}
    await this.a.signInWithEmailAndPassword(await this.emailFor(phone),pass)},
  // استلام صرافة أو تصفير كلمة السر بكود من الإدارة
  async claim(phone,code,pass){
    const c=await DB.get('claims',code);if(!c)throw{code:'bad-code'};
    if(c.phone&&normPhone(c.phone)!==phone)throw{code:'bad-phone'};
    if(DEMO){const u=ls.get('demoUsers',{});u[phone]=pass;ls.set('demoUsers',u);ls.set('demoUser',phone);
      await DB.update('shops',c.shopId,{ownerId:phone,updated:Date.now()});await DB.del('claims',code);return}
    const email=`${phone}.${Date.now().toString(36)}@wain-sarafa.app`;
    await this.a.createUserWithEmailAndPassword(email,pass);const uid=this.a.currentUser.uid;
    await DB.set('logins',phone,{email,uid,claimKey:code,at:Date.now()});
    await DB.update('shops',c.shopId,{ownerId:uid,claimKey:code,updated:Date.now()});
    await DB.del('claims',code).catch(()=>{});
  },
  async signOut(){if(DEMO)ls.set('demoUser',null);else await this.a.signOut()},
  async isAdmin(){const u=this.uid();if(!u)return false;if(DEMO)return u===normPhone(APP.DEMO_ADMIN_PHONE||'07800000000');try{return !!(await DB.get('admins',u))}catch(e){return false}}
};
const okColor=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:'#475569';
const cst=c=>` style="--c:${okColor(c)}"`;
const svcs=s=>Array.isArray(s.svc)?s.svc.filter(x=>x&&typeof x.name==='string'&&x.name.trim()).slice(0,15):(s.services||[]).map(n=>({name:n,color:'#475569',fee:null}));
const svcNames=s=>svcs(s).map(x=>x.name);
const feeTxt=x=>x.fee==null?'':+x.fee===0?'بدون عمولة':iqd(x.fee)+' / 100 ألف';
// دوام كل يوم: week فيه بس الأيام المختلفة عن الدوام العادي (open/close). المفتاح رقم اليوم (0 الأحد ... 6 السبت)
const DAYS=[[6,'السبت'],[0,'الأحد'],[1,'الاثنين'],[2,'الثلاثاء'],[3,'الأربعاء'],[4,'الخميس'],[5,'الجمعة']];
const dayName=d=>(DAYS.find(x=>x[0]===d)||[])[1]||'';
function dayH(s,d){const w=s.week&&s.week[d];if(w&&w.off)return null;const op=w?.open||s.open,cl=w?.close||s.close,o=mins(op),c=mins(cl);return o==null||c==null?undefined:{o,c,open:op,close:cl}}
const hasWeek=s=>!!s.week&&Object.keys(s.week).some(k=>s.week[k]&&(s.week[k].off||s.week[k].open));
function status(s,now=new Date()){
  if(s.mode==='open')return{open:true,label:'مفتوح هسه',cls:'o'};
  if(s.mode==='closed')return{open:false,label:'مسكّر',cls:'c'};
  const d=now.getDay(),n=now.getHours()*60+now.getMinutes(),t=dayH(s,d),y=dayH(s,(d+6)%7);
  if(t===undefined&&!y)return{open:null,label:'',cls:''};
  let left=null;
  if(y&&y.o>y.c&&n<y.c)left=y.c-n;   // دوام البارحة يكمل بعد نص الليل
  else if(t){if(t.o<=t.c){if(n>=t.o&&n<t.c)left=t.c-n}else if(n>=t.o)left=1440-n+t.c}
  if(left==null){if(t===null)return{open:false,label:'عطلة اليوم',cls:'c'};if(t&&n<t.o)return{open:false,label:'يفتح '+t12(t.open),cls:'c'};return{open:false,label:'مسكّر',cls:'c'}}
  if(left<=30)return{open:true,label:`يسد بعد ${left} دقيقة`,cls:'w'};
  return{open:true,label:'مفتوح هسه',cls:'o'};
}
const stBadge=s=>{const x=status(s);return x.label?`<span class="st ${x.cls}">${esc(x.label)}</span>`:''};
const hoursTxt=s=>{if(s.mode&&s.mode!=='auto')return '';const t=dayH(s,new Date().getDay());return t===null?'عطلة اليوم':t?`${t12(t.open)} - ${t12(t.close)}`:''};
const weekHTML=s=>{if(!hasWeek(s))return '';const td=new Date().getDay();return `<div class="wk">${DAYS.map(([d,n])=>{const h=dayH(s,d);return `<div class="${d===td?'td':''}${h===null?' off':''}"><span>${n}</span><b>${h===null?'عطلة':h?t12(h.open)+' - '+t12(h.close):'—'}</b></div>`}).join('')}</div>`};
// محرر الدوام لكل يوم: نفس الوقت / وقت ثاني / عطلة
function weekEditor(box,week,base){const draw=()=>{box.innerHTML=DAYS.map(([d,n])=>{const w=week[d],m=w?.off?'off':w?.open?'other':'same';
  return `<div class="wd ${m}" data-d="${d}"><div class="wdr"><span>${n}</span><div class="wseg"><button type="button" data-m="same" class="${m==='same'?'on':''}">نفس الوقت</button><button type="button" data-m="other" class="${m==='other'?'on':''}">وقت ثاني</button><button type="button" data-m="off" class="${m==='off'?'on':''}">عطلة</button></div></div>`+
  (m==='other'?`<div class="hours wdt"><input class="f" type="time" data-t="open" value="${esc(w.open)}"><span>إلى</span><input class="f" type="time" data-t="close" value="${esc(w.close)}"></div>`:'')+'</div>'}).join('')};
  box.onclick=e=>{const b=e.target.closest('[data-m]');if(!b)return;const d=+b.closest('[data-d]').dataset.d,m=b.dataset.m,B=base();
    if(m==='same')delete week[d];else if(m==='off')week[d]={off:true};else week[d]={open:week[d]?.open||B.open||'09:00',close:week[d]?.close||(B.close&&mins(B.close)>mins('13:00')?'13:00':B.close)||'13:00'};draw()};
  box.oninput=e=>{const i=e.target;if(!i.dataset.t)return;const d=+i.closest('[data-d]').dataset.d;if(week[d])week[d][i.dataset.t]=i.value};draw()}
const cleanWeek=w=>{const r={};for(const k in w){const x=w[k];if(x?.off)r[k]={off:true};else if(mins(x?.open)!=null&&mins(x?.close)!=null)r[k]={open:x.open,close:x.close}}return r};
// مطابقة ذكية: «طلبات» تطابق «توديع طلبات» و«طلبات»
const nrm=t=>String(t||'').toLowerCase().replace(/[ًٌٍَُِّْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/توديع|ايداع/g,'').replace(/\s+/g,'').replace(/^ال/,'');
const NC={bg:'#0d1a20',land:'#12222a',res:'#152830',park:'#123026',water:'#0a2d3e',bld:'#1b2d34',casing:'#091318',
  motor:'#4b7d7a',trunk:'#3d6664',sec:'#2e4d50',minor:'#223a40',path:'#1c3036',rail:'#2a3d44',bound:'#4d6268',text:'#d6e4df',waterText:'#7db8cf',halo:'#0d1a20'};
function nightify(){
  for(const l of map.getStyle().layers){
    const id=l.id,t=l.type,set=(k,v)=>{try{map.setPaintProperty(id,k,v)}catch(e){}};
    if(t==='background')set('background-color',NC.bg);
    else if(t==='raster')set('raster-opacity',0.12);
    else if(t==='fill'){
      if(/water/.test(id))set('fill-color',NC.water);
      else if(/park|wood|grass|wetland/.test(id))set('fill-color',NC.park);
      else if(/building/.test(id)){set('fill-color',NC.bld);set('fill-outline-color',NC.bld)}
      else if(/road_area/.test(id))set('fill-opacity',0.15);
      else set('fill-color',/residential|landuse|aeroway/.test(id)?NC.res:NC.land);
      if(!/road_area/.test(id))set('fill-opacity',/park|wood|grass/.test(id)?0.85:1);
    }
    else if(t==='line'){
      const c=/waterway/.test(id)?NC.water:/park/.test(id)?NC.park:/casing/.test(id)?NC.casing:/boundary/.test(id)?NC.bound:/rail|hatching/.test(id)?NC.rail
        :/motorway/.test(id)?NC.motor:/trunk|primary/.test(id)?NC.trunk:/secondary|tertiary/.test(id)?NC.sec:/path|pedestrian/.test(id)?NC.path:/aeroway/.test(id)?NC.sec:NC.minor;
      set('line-color',c);
    }
    else if(t==='symbol'){set('text-color',/water/.test(id)?NC.waterText:NC.text);set('text-halo-color',NC.halo);set('text-halo-width',1.4);if(/one_way/.test(id))set('icon-opacity',0.35)}
  }
}
const ICONS={
  back:'<path d="M9 6l6 6-6 6"/>',chev:'<path d="M15 6l-6 6 6 6"/>',close:'<path d="M6 6l12 12M18 6 6 18"/>',plus:'<path d="M12 5v14M5 12h14"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2"/><circle cx="12" cy="12" r="7"/>',
  loc:'<circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="8"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5 16 16"/>',mic:'<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 10.5a7 7 0 0 0 14 0M12 17.5v4"/>',
  nav:'<path d="M3.5 11 20.5 3.5 13 20.5l-2-7.5z"/>',store:'<path d="M3.5 9 5 4h14l1.5 5M4.5 9v11h15V9M3.5 9h17M9.5 20v-6h5v6"/>',
  sarafa:'<circle cx="12" cy="12" r="9"/><path d="M12 6.5v11M14.6 8.7c-.6-.8-1.5-1.2-2.6-1.2-1.6 0-2.8.9-2.8 2.1 0 2.9 5.6 1.6 5.6 4.6 0 1.3-1.2 2.2-2.9 2.2-1.2 0-2.3-.5-2.9-1.3"/>',
  bank:'<path d="M3 9.5 12 4l9 5.5M5 10v8M19 10v8M9.7 10v8M14.3 10v8M3 20.5h18"/>',
  atm:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
  fuel:'<path d="M4.5 20.5V5.5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15M3.5 20.5h12M14.5 9.5h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3M7.5 8h4"/>',
  phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',road:'<path d="M8 3 5 21M16 3l3 18M12 5v2M12 11v2M12 17v2"/>',
  gmap:'<path d="M12 2.5a6.5 6.5 0 0 0-6.5 6.5c0 5 6.5 12.5 6.5 12.5s6.5-7.5 6.5-12.5A6.5 6.5 0 0 0 12 2.5z"/><circle cx="12" cy="9" r="2.4"/>',
  waze:'<path d="M12 4c4.7 0 8.5 3.2 8.5 7.3S16.7 18.6 12 18.6c-1.2 0-2.3-.2-3.3-.6L5 19.5l1-3.2A6.9 6.9 0 0 1 3.5 11.3C3.5 7.2 7.3 4 12 4z"/><circle cx="9.3" cy="10" r=".9"/><circle cx="14.7" cy="10" r=".9"/><path d="M9.5 13.2c1.4 1.2 3.6 1.2 5 0"/>',
  map:'<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>',
  mech:'<path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17a1.9 1.9 0 0 0 2.7 2.7l5.2-5.2a4 4 0 0 0 5.3-5.3l-2.4 2.4-2.6-.6-.6-2.6z"/>',
  eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  verified:'<path d="M12 2.5l2.4 1.8 3 .1.9 2.8 2.3 1.9-1 2.9 1 2.9-2.3 1.9-.9 2.8-3 .1L12 21.5l-2.4-1.8-3-.1-.9-2.8-2.3-1.9 1-2.9-1-2.9 2.3-1.9.9-2.8 3-.1z"/><path d="M8.5 12l2.4 2.4 4.6-4.8"/>',
  heart:'<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  share:'<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>',
  flag:'<path d="M5 21V4M5 4.5h11l-2 4 2 4H5"/>',
  alert:'<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.3v.2"/>',warn:'<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.3v.2"/>',
  car:'<path d="M5 16V11l2-5h10l2 5v5M3.5 16h17M7 19.5v-3.5M17 19.5v-3.5"/><circle cx="8" cy="13" r=".8"/><circle cx="16" cy="13" r=".8"/>',
  crash:'<path d="M4 17v-4l2-4h7l2 4v4M3 17h13"/><path d="M17 4l1.5 3 3-1-1.5 3 2.5 2"/>',
  shield:'<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6z"/><path d="M12 8v5M12 15.8v.2"/>',
  barrier:'<rect x="3" y="8" width="18" height="5" rx="1.5"/><path d="M7 8l-3 5M12 8l-3 5M17 8l-3 5M21 8l-3 5M6 13v7M18 13v7"/>',
  noentry:'<circle cx="12" cy="12" r="9"/><path d="M7 12h10"/>',
  star:'<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z"/>'
};
const ic=(n,sz=22,sw=2.1)=>`<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]||''}</svg>`;
function fillIcons(root=document){root.querySelectorAll('[data-ic]').forEach(el=>{if(!el.firstChild)el.innerHTML=ic(el.dataset.ic,+el.dataset.sz||22)})}
const DC={bg:'#eef0eb',land:'#eef0eb',res:'#e8eae4',park:'#d6e9cf',water:'#b6d6ea',bld:'#e1ddd5',casing:'#d2d5cd',motor:'#ffffff',trunk:'#ffffff',sec:'#ffffff',minor:'#ffffff',path:'#e2e5de',rail:'#cdd1ca',bound:'#b7bbb4',text:'#46524c',waterText:'#4a7d9c',halo:'#ffffff'};
function dayify(){
  for(const l of map.getStyle().layers){const id=l.id,t=l.type,set=(k,v)=>{try{map.setPaintProperty(id,k,v)}catch(e){}};
    if(/^(p-|pc|pu|x-)/.test(id))continue;
    if(t==='background')set('background-color',DC.bg);
    else if(t==='raster')set('raster-opacity',0.25);
    else if(t==='fill'){if(/water/.test(id))set('fill-color',DC.water);else if(/park|wood|grass|wetland/.test(id))set('fill-color',DC.park);
      else if(/building/.test(id)){set('fill-color',DC.bld);set('fill-outline-color',DC.casing)}else if(/road_area/.test(id))set('fill-opacity',0.3);
      else set('fill-color',/residential|landuse|aeroway/.test(id)?DC.res:DC.land)}
    else if(t==='line'){const c=/waterway/.test(id)?DC.water:/park/.test(id)?DC.park:/casing/.test(id)?DC.casing:/boundary/.test(id)?DC.bound:/rail|hatching/.test(id)?DC.rail
      :/motorway|trunk|primary|secondary|tertiary|minor|street|link|service/.test(id)?'#ffffff':/path|pedestrian/.test(id)?DC.path:DC.sec;set('line-color',c)}
    else if(t==='symbol'){set('text-color',/water/.test(id)?DC.waterText:DC.text);set('text-halo-color',DC.halo);set('text-halo-width',1.4)}}
}

// ---- شكل الأماكن على الخريطة: شارة مربعة مدوّرة 3D (تدرج، لمعة، ظل على الأرض) بدل النقاط
const mix=(c,t,a)=>{const h=x=>parseInt(x,16),r=[1,3,5].map(i=>h(c.slice(i,i+2))),q=[1,3,5].map(i=>h(t.slice(i,i+2)));return'#'+r.map((v,i)=>Math.round(v+(q[i]-v)*a).toString(16).padStart(2,'0')).join('')};
function drawGlyph(g,glyph,x,y,size,col,lw){g.save();g.translate(x,y);g.scale(size/24,size/24);g.strokeStyle=col;g.lineWidth=lw;g.lineCap='round';g.lineJoin='round';
  for(const m of (ICONS[glyph]||'').matchAll(/<(path|circle|rect)([^>]*)\/>/g)){const a=Object.fromEntries([...m[2].matchAll(/(\w+)="([^"]*)"/g)].map(z=>[z[1],z[2]]));
    let p;if(m[1]==='path')p=new Path2D(a.d);else if(m[1]==='circle'){p=new Path2D();p.arc(+a.cx,+a.cy,+a.r,0,Math.PI*2)}else{p=new Path2D();p.roundRect?p.roundRect(+a.x,+a.y,+a.width,+a.height,+(a.rx||0)):p.rect(+a.x,+a.y,+a.width,+a.height)}
    g.stroke(p)}g.restore()}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function badgeImage(color,glyph,o={}){
  const R=2,W=56*R,Hh=70*R,c=document.createElement('canvas');c.width=W;c.height=Hh;const g=c.getContext('2d');
  if(o.gray)color='#8a9690';const ring=o.ring||'#ffffff',B=40*R,bx=(W-B)/2,by=4*R,cx=W/2,tip=Hh-8*R;
  // ظل على الأرض
  const sg=g.createRadialGradient(cx,tip+1*R,1,cx,tip+1*R,13*R);sg.addColorStop(0,'rgba(0,0,0,.35)');sg.addColorStop(1,'rgba(0,0,0,0)');
  g.save();g.scale(1,.38);g.fillStyle=sg;g.beginPath();g.arc(cx,(tip+1*R)/.38,13*R,0,Math.PI*2);g.fill();g.restore();
  // الساق
  g.fillStyle=ring;g.beginPath();g.moveTo(cx-8*R,by+B-6*R);g.lineTo(cx+8*R,by+B-6*R);g.lineTo(cx,tip);g.closePath();g.fill();
  g.fillStyle=mix(color,'#000000',.25);g.beginPath();g.moveTo(cx-4.5*R,by+B-2*R);g.lineTo(cx+4.5*R,by+B-2*R);g.lineTo(cx,tip-4*R);g.closePath();g.fill();
  // الشارة: إطار + تدرج + لمعة
  g.save();g.shadowColor='rgba(0,0,0,.32)';g.shadowBlur=7*R;g.shadowOffsetY=3*R;rr(g,bx,by,B,B,14*R);g.fillStyle=ring;g.fill();g.restore();
  const gr=g.createLinearGradient(0,by,0,by+B);gr.addColorStop(0,mix(color,'#ffffff',.28));gr.addColorStop(.55,color);gr.addColorStop(1,mix(color,'#000000',.28));
  rr(g,bx+3*R,by+3*R,B-6*R,B-6*R,11*R);g.fillStyle=gr;g.fill();
  g.save();rr(g,bx+3*R,by+3*R,B-6*R,B-6*R,11*R);g.clip();const gl=g.createLinearGradient(0,by,0,by+B*.55);gl.addColorStop(0,'rgba(255,255,255,.38)');gl.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gl;g.beginPath();g.ellipse(cx,by+3*R,B*.55,B*.34,0,0,Math.PI*2);g.fill();g.restore();
  drawGlyph(g,glyph,cx-11*R,by+B/2-11*R,22*R,'#ffffff',2.3);
  return{width:W,height:Hh,data:g.getImageData(0,0,W,Hh).data};
}
// تجمّع الأماكن لما تبعّد: كومة شارات بلون النوع، والرقم فوقها
function stackImage(color){
  const R=2,W=58*R,c=document.createElement('canvas');c.width=W;c.height=W;const g=c.getContext('2d'),B=38*R,x=(W-B)/2,y=(W-B)/2;
  const card=(dx,dy,rot,a)=>{g.save();g.translate(W/2+dx,W/2+dy);g.rotate(rot);g.shadowColor='rgba(0,0,0,.25)';g.shadowBlur=6*R;g.shadowOffsetY=2*R;rr(g,-B/2,-B/2,B,B,13*R);g.fillStyle='#fff';g.fill();g.shadowColor='transparent';
    const gr=g.createLinearGradient(0,-B/2,0,B/2);gr.addColorStop(0,mix(color,'#ffffff',.25+a));gr.addColorStop(1,mix(color,'#000000',.22-a/2));rr(g,-B/2+3*R,-B/2+3*R,B-6*R,B-6*R,10*R);g.fillStyle=gr;g.fill();g.restore()};
  card(-5*R,4*R,-.22,.35);card(5*R,3*R,.2,.2);card(0,-1*R,0,0);
  return{width:W,height:W,data:g.getImageData(0,0,W,W).data};
}


// ===================== لوحة التحكم =====================
Object.assign(ICONS,{
  moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',out:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
  home:'<path d="M4 11 12 4l8 7M6 9.5V20h12V9.5"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  pin:'<path d="M12 21s-6.5-6.2-6.5-11.5a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.3"/>',
  eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  trash:'<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>',key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2 2"/>',
  dl:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'
});
fillIcons();
const KC={sarafa:'#0f5c4a',bank:'#1d4ed8',atm:'#7c3aed',fuel:'#dc2626',mech:'#c2410c'};
const KN={sarafa:'صرافة',bank:'مصرف',atm:'ATM',fuel:'محطة وقود',mech:'مصلّح'};
const KNP={sarafa:'صرافات',bank:'مصارف',atm:'ATM',fuel:'محطات وقود',mech:'مصلّحين'};
const PEND='#f59e0b';
const CODEABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',newCode=()=>Array.from({length:8},()=>CODEABC[Math.floor(Math.random()*CODEABC.length)]).join('');
const placeKey=x=>(x.k||'s')+'|'+(+x.lat).toFixed(5)+'|'+(+x.lng).toFixed(5);
const near=(x)=>{let b=null,bd=1e9;for(const c of CITIES){const d=dist([x.lng,x.lat],[c[2],c[1]]);if(d<bd){bd=d;b=c[0]}}return bd<80?b:'خارج المدن'};
const confirmBtn=(el,txt='متأكد؟')=>{if(el.dataset.sure==='1')return true;el.dataset.sure='1';const o=el.innerHTML;el.textContent=txt;el.classList.add('danger');setTimeout(()=>{el.dataset.sure='';el.innerHTML=o;el.classList.remove('danger')},3000);return false};
function modal(html){$('mbox').innerHTML=html+'<button class="btn ghost" id="mClose" style="margin-top:10px">سد</button>';$('modal').hidden=false;$('mClose').onclick=()=>$('modal').hidden=true}
$('modal').onclick=e=>{if(e.target.id==='modal')$('modal').hidden=true};

let shops=[],places=[],hides=new Map(),base=[],me=null,users=[],reports=[],feedback=[],roadAlerts=[],revs=[];
const ALN={jam:'زحمة',accident:'حادث',police:'شرطة',checkpoint:'سيطرة',closed:'طريق مسدود',hazard:'خطر بالطريق'};
const liveRoad=()=>roadAlerts.filter(a=>Date.now()-(a.at||0)<3600000);let userQ='',userF='all';
let tab='home',sel=null,lay={sarafa:true,bank:true,atm:true,fuel:true,mech:true,base:true};
let night=ls.get('adNight',false),is3d=ls.get('ad3d',true);
document.body.classList.toggle('night',night);

// كل العناصر اللي يضيفها الناس، بشكل واحد
const stOf=x=>x.hidden?'hid':x.approved===true?'ok':'pend';
const ST={ok:['موافق عليها','o'],pend:['بانتظار الموافقة','w'],hid:['مخفية','c']};
const items=()=>[...shops.map(s=>({...s,col:'shops',k:'sarafa',t:s.createdAt||s.updated||0})),...places.map(p=>({...p,col:'places',k:p.cat||'fuel',t:p.at||0}))]
  .filter(x=>Number.isFinite(+x.lat)&&Number.isFinite(+x.lng));
const find=(col,id)=>items().find(x=>x.col===col&&x._id===id);
const badge=x=>{const[a,b]=ST[stOf(x)];return `<span class="st ${b}">${a}</span>`};
const kico=(k,sz=18)=>`<span class="kico" style="--c:${KC[k]}">${ic(k,sz,2.2)}</span>`;

// ===================== الخريطة =====================
try{maplibregl.setRTLTextPlugin('lib/mapbox-gl-rtl-text.js',true)}catch(e){}
const map=new maplibregl.Map({container:'map',style:night?STYLE.night:STYLE.day,center:[44.3661,33.3152],zoom:11.5,pitch:is3d?45:0,bearing:-10,maxPitch:70,attributionControl:{compact:true}});
window.__m=map;
map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'bottom-left');
function pinImage(color,glyph,outer){
  const r=2,W=44*r,Hh=54*r,c=document.createElement('canvas');c.width=W;c.height=Hh;const g=c.getContext('2d');
  g.save();g.translate(W/2,20*r);g.shadowColor='rgba(0,0,0,.28)';g.shadowBlur=6*r;g.shadowOffsetY=2*r;
  g.beginPath();g.moveTo(0,31*r);g.bezierCurveTo(-6*r,24*r,-17*r,14*r,-17*r,0);g.arc(0,0,17*r,Math.PI,0);g.bezierCurveTo(17*r,14*r,6*r,24*r,0,31*r);g.closePath();
  g.fillStyle=outer||'#fff';g.fill();g.shadowColor='transparent';g.beginPath();g.arc(0,0,14*r,0,Math.PI*2);g.fillStyle=color;g.fill();g.restore();
  g.save();g.translate(W/2-11*r,20*r-11*r);g.scale(r*22/24,r*22/24);g.strokeStyle='#fff';g.lineWidth=2.3;g.lineCap='round';g.lineJoin='round';
  for(const m of ICONS[glyph].matchAll(/<(path|circle|rect)([^>]*)\/>/g)){const a=Object.fromEntries([...m[2].matchAll(/(\w+)="([^"]*)"/g)].map(z=>[z[1],z[2]]));
    let p;if(m[1]==='path')p=new Path2D(a.d);else if(m[1]==='circle'){p=new Path2D();p.arc(+a.cx,+a.cy,+a.r,0,Math.PI*2)}else{p=new Path2D();p.roundRect?p.roundRect(+a.x,+a.y,+a.width,+a.height,+(a.rx||0)):p.rect(+a.x,+a.y,+a.width,+a.height)}
    g.stroke(p)}
  g.restore();return{width:W,height:Hh,data:g.getImageData(0,0,W,Hh).data};
}
function itemGeo(){return{type:'FeatureCollection',features:items().filter(x=>lay[x.k]).map(x=>({type:'Feature',
  properties:{col:x.col,id:x._id,k:x.k,name:x.name||'',st:stOf(x),sel:sel&&sel.col===x.col&&sel.id===x._id?1:0},geometry:{type:'Point',coordinates:[+x.lng,+x.lat]}}))}}
function baseGeo(){return{type:'FeatureCollection',features:lay.base?base.filter(x=>lay[x.k]).map(x=>({type:'Feature',properties:{key:x.key,k:x.k,name:x.name||'',h:hides.has(x.key)?1:0},geometry:{type:'Point',coordinates:[x.lng,x.lat]}})):[]}}
function redraw(){map.getSource('items')?.setData(itemGeo());map.getSource('base')?.setData(baseGeo())}
map.on('style.load',()=>{
  if(night)nightify();else dayify();
  for(const k in KC){map.addImage('pin-'+k,badgeImage(KC[k],k),{pixelRatio:2});map.addImage('pin-'+k+'-p',badgeImage(KC[k],k,{ring:PEND}),{pixelRatio:2});map.addImage('mini-'+k+'-h',badgeImage(KC[k],k,{gray:true}),{pixelRatio:2})}
  map.addImage('st-base',stackImage(night?'#3d6664':'#5f7a72'),{pixelRatio:2});
  const ar=['coalesce',['get','name:ar'],['get','name'],['get','name_en']];
  for(const l of map.getStyle().layers){if(l.type!=='symbol')continue;if(/^poi/.test(l.id)){map.setLayoutProperty(l.id,'visibility','none');continue}if(l.layout&&l.layout['text-field']&&!/shield|ref/.test(l.id)&&!JSON.stringify(l.layout['text-field']).includes('ref'))map.setLayoutProperty(l.id,'text-field',ar)}
  const srcs=map.getStyle().sources,src=Object.keys(srcs).find(k=>srcs[k].type==='vector');
  const font=(map.getStyle().layers.find(l=>l.type==='symbol'&&Array.isArray(l.layout?.['text-font']))||{}).layout?.['text-font']||['Noto Sans Regular'];
  const halo=night?'#0d1a20':'#fff',col=['match',['get','k'],'atm',KC.atm,'fuel',KC.fuel,'bank',KC.bank,KC.sarafa];
  if(src){const bh=['coalesce',['get','render_height'],10],bb=['coalesce',['get','render_min_height'],0];
    const bcol=night?['interpolate',['linear'],bh,0,'#1d3138',40,'#25404a',100,'#2d4d58']:['interpolate',['linear'],bh,0,'#efe9df',30,'#e2d9cb',80,'#d4c8b5'];
    if(map.getLayer('building-3d')){map.setPaintProperty('building-3d','fill-extrusion-color',bcol);map.setPaintProperty('building-3d','fill-extrusion-opacity',0.92)}
    else map.addLayer({id:'x-bld',type:'fill-extrusion',source:src,'source-layer':'building',minzoom:14,paint:{'fill-extrusion-color':bcol,'fill-extrusion-height':['interpolate',['linear'],['zoom'],14,0,15,bh],'fill-extrusion-base':bb,'fill-extrusion-opacity':0.9}})}
  // الخريطة الجاهزة (من OpenStreetMap): نقاط صغيرة، مجمّعة لما تبعّد
  map.addSource('base',{type:'geojson',data:baseGeo()});   // بدون تجميع
  map.addLayer({id:'b-c',type:'symbol',source:'base',filter:['has','point_count'],layout:{'icon-image':'st-base','icon-allow-overlap':true,'icon-size':['step',['get','point_count'],0.75,20,0.9,100,1.05],
    'text-field':['get','point_count_abbreviated'],'text-font':font,'text-size':13,'text-allow-overlap':true},paint:{'text-color':'#fff'}});
  map.addLayer({id:'b-p',type:'symbol',source:'base',filter:['!',['has','point_count']],layout:{'icon-image':['case',['==',['get','h'],1],['concat','mini-',['get','k'],'-h'],['concat','pin-',['get','k']]],
    'icon-anchor':'bottom','icon-allow-overlap':true,'icon-size':['interpolate',['linear'],['zoom'],6,0.26,10,0.38,14,0.6,17,0.78]},paint:{'icon-opacity':['case',['==',['get','h'],1],0.55,0.92]}});
  map.addLayer({id:'b-t',type:'symbol',source:'base',minzoom:15,filter:['!',['has','point_count']],layout:{'text-field':['get','name'],'text-font':font,'text-size':11,'text-offset':[0,0.3],'text-anchor':'top','text-optional':true},paint:{'text-color':col,'text-halo-color':halo,'text-halo-width':1.4}});
  // اللي أضافوه الناس: دبابيس، والمعلّق عليه حلقة برتقالية تنبض
  map.addSource('items',{type:'geojson',data:itemGeo()});
  map.addLayer({id:'i-h',type:'circle',source:'items',filter:['==',['get','st'],'pend'],paint:{'circle-color':PEND,'circle-opacity':0.25,'circle-radius':16,'circle-stroke-width':2,'circle-stroke-color':PEND,'circle-stroke-opacity':0.6,'circle-pitch-alignment':'map'}});
  map.addLayer({id:'i-p',type:'symbol',source:'items',layout:{'icon-image':['concat','pin-',['get','k'],['case',['==',['get','st'],'pend'],'-p','']],'icon-anchor':'bottom','icon-allow-overlap':true,
    'icon-size':['interpolate',['linear'],['zoom'],9,['case',['==',['get','sel'],1],1.1,0.6],14,['case',['==',['get','sel'],1],1.3,0.9],17,['case',['==',['get','sel'],1],1.4,1.05]],'symbol-sort-key':['case',['==',['get','sel'],1],0,1]},paint:{'icon-opacity':['case',['==',['get','st'],'hid'],0.4,1]}});
  map.addLayer({id:'i-t',type:'symbol',source:'items',minzoom:12.5,layout:{'text-field':['get','name'],'text-font':font,'text-size':12.5,'text-offset':[0,0.35],'text-anchor':'top','text-optional':true},paint:{'text-color':col,'text-halo-color':halo,'text-halo-width':1.6}});
  try{map.setLight({anchor:'viewport',color:'#ffffff',intensity:night?0.25:0.38,position:[1.4,210,35]})}catch(e){}
  try{map.setSky({'sky-color':night?'#08131a':'#9fd0f0','horizon-color':night?'#16303b':'#e8f4fb','fog-color':night?'#0d1a20':'#f3f6f2','sky-horizon-blend':0.6,'horizon-fog-blend':0.6,'fog-ground-blend':0.4})}catch(e){}
});
// نبض الحلقة البرتقالية
(function pulse(){const t=(performance.now()%1600)/1600;if(map.getLayer('i-h')){map.setPaintProperty('i-h','circle-radius',12+t*16);map.setPaintProperty('i-h','circle-opacity',0.35*(1-t));map.setPaintProperty('i-h','circle-stroke-opacity',0.8*(1-t))}setTimeout(()=>requestAnimationFrame(pulse),60)})();
map.on('click','i-p',e=>{const f=e.features[0];if(f)openItem(f.properties.col,f.properties.id,false)});
map.on('click','b-p',e=>{const f=e.features[0];if(f)openBase(f.properties.key,false)});
map.on('click','b-c',e=>{const f=e.features[0];map.getSource('base').getClusterExpansionZoom(f.properties.cluster_id).then(z=>map.easeTo({center:f.geometry.coordinates,zoom:z+0.5}))});
for(const l of['i-p','b-p','b-c'])map.on('mouseenter',l,()=>map.getCanvas().style.cursor='pointer'),map.on('mouseleave',l,()=>map.getCanvas().style.cursor='');
const fly=(x,z=17)=>map.flyTo({center:[+x.lng,+x.lat],zoom:z,pitch:is3d?55:0,bearing:is3d?-20:0,duration:1500,essential:true,padding:padNow()});
function padNow(){const w=innerWidth;if(w<=820)return{top:70,bottom:Math.round(innerHeight*0.5),left:0,right:0};return{top:80,bottom:20,right:($('panel').hidden?0:460),left:($('drawer').hidden?0:400)}}
$('b3d').classList.toggle('on',is3d);
$('b3d').onclick=()=>{is3d=!is3d;ls.set('ad3d',is3d);$('b3d').classList.toggle('on',is3d);map.easeTo({pitch:is3d?50:0,bearing:is3d?-15:0,duration:700})};
$('bNight').onclick=()=>{night=!night;ls.set('adNight',night);document.body.classList.toggle('night',night);map.setStyle(night?STYLE.night:STYLE.day)};
$('legend').onclick=e=>{const b=e.target.closest('button');if(!b)return;lay[b.dataset.l]=!lay[b.dataset.l];b.classList.toggle('on',lay[b.dataset.l]);redraw()};

// ===================== اللوحة الجانبية =====================
$('tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;tab=b.dataset.t;$('tabs').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));draw(true)};
let shopQ='',shopF='all',plK='all',plF='all',allQ='',allK='all';
const allMatches=()=>{const q=nrm(allQ);return base.filter(b=>(allK==='all'||b.k===allK||(allK==='bankatm'&&(b.k==='bank'||b.k==='atm')))&&(!q||nrm(b.name||'').includes(q)))};
function draw(anim){
  const all=items(),pend=all.filter(x=>stOf(x)==='pend');
  const prv=revs.filter(r=>r.approved!==true);const qn=pend.length+reports.length+prv.length;$('qBadge').hidden=!qn;$('qBadge').textContent=qn;
  const P=$('pbody'),keepScroll=P.scrollTop;let h='';
  if(tab==='home'){
    const ok=all.filter(x=>stOf(x)==='ok'),hid=all.filter(x=>stOf(x)==='hid');
    const byK=k=>all.filter(x=>x.k===k).length+(k==='sarafa'?0:base.filter(b=>b.k===k&&!hides.has(b.key)).length);
    const maxK=Math.max(1,...Object.keys(KC).map(byK));
    const cities={};all.forEach(x=>{const c=near(x);cities[c]=(cities[c]||0)+1});const cl=Object.entries(cities).sort((a,b)=>b[1]-a[1]).slice(0,6),maxC=Math.max(1,...cl.map(c=>c[1]));
    h+=`<h2>هلا بيك 👋</h2><p class="mut">كل شي بالتطبيق من هنا: الموافقات والصرافات والأماكن والإعدادات.</p>
    <div class="kpis">
      <button class="kpi w" data-go="queue"><b>${pend.length}</b><span>بانتظار موافقتك</span></button>
      <button class="kpi" data-go="shops"><b>${shops.filter(s=>stOf(s)==='ok').length}</b><span>صرافة شغالة</span></button>
      <button class="kpi" data-go="places"><b>${places.length}</b><span>مكان أضافه الناس</span></button>
      <button class="kpi c" data-go="places"><b>${hid.length+hides.size}</b><span>مخفي من التطبيق</span></button>
      <button class="kpi b" data-go="users"><b>${users.filter(u=>u.role==='customer').length}</b><span>زبون مسجّل</span></button>
      <button class="kpi b" data-go="users"><b>${users.filter(u=>u.role==='owner').length}</b><span>صاحب محل مسجّل</span></button>
    </div>
    ${pend.length?`<button class="cta" data-go="queue"><span class="i">${ic('check',20)}</span><div><b>عندك ${pend.length} ${pend.length===1?'شي':'أشياء'} تنتظر موافقتك</b><small>ما تطلع للناس إلا توافق عليها</small></div><span class="i">${ic('chev',18)}</span></button>`:''}
    <h3>كل الأماكن بالتطبيق</h3><div class="bars">${Object.keys(KC).map(k=>`<div class="bar"><span>${kico(k,15)}${KNP[k]}</span><i><em style="width:${byK(k)/maxK*100}%;--c:${KC[k]}"></em></i><b>${byK(k).toLocaleString('en')}</b></div>`).join('')}</div>
    ${cl.length?`<h3>حسب المدينة (اللي أضافوه الناس)</h3><div class="bars">${cl.map(([c,n])=>`<div class="bar"><span>${esc(c)}</span><i><em style="width:${n/maxC*100}%;--c:var(--g)"></em></i><b>${n}</b></div>`).join('')}</div>`:''}
    ${feedback.length?`<h3>اقتراحات الزبائن (${feedback.length})</h3><div class="list">${[...feedback].sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,20).map(f=>`<div class="fb"><p>${esc(f.text)}</p><small>${esc(f.name||'زائر')} · ${f.at?relT(f.at):''}</small><button class="ib sm" data-fbdel="${esc(f._id)}" title="مسح">${ic('close',14)}</button></div>`).join('')}</div>`:''}
    <h3>آخر الإضافات</h3><div class="list">${all.sort((a,b)=>b.t-a.t).slice(0,6).map(rowHTML).join('')||'<p class="empty">ماكو شي بعد</p>'}</div>`;
  }
  if(tab==='queue'){
    h+=`<div class="ph"><div><h2>الموافقات</h2><p class="mut">اللي يضيفه الناس ما يطلع لأحد إلا توافق عليه.</p></div>${pend.length>1?`<button class="btn sm" id="okAll">موافقة على الكل (${pend.length})</button>`:''}</div>`;
    h+=pend.length?`<div class="list">${pend.sort((a,b)=>b.t-a.t).map(x=>`<div class="qcard" data-col="${x.col}" data-id="${esc(x._id)}">
      <div class="qtop">${kico(x.k,20)}<div class="qn"><b>${esc(x.name||'بدون اسم')}</b><small>${KN[x.k]} · ${esc(near(x))}${x.t?' · '+relT(x.t):''}</small></div></div>
      ${x.col==='shops'?`<div class="qinfo">${x.phone?`<span dir="ltr">${esc(x.phone)}</span>`:''}${svcNames(x).length?' · '+svcNames(x).map(esc).join('، '):''}${hoursTxt(x)?' · '+hoursTxt(x):''}</div>`:''}
      <div class="qbtn"><button class="btn sm" data-q="ok">${ic('check',16)} موافقة</button><button class="btn sm ghost" data-q="see">${ic('eye',16)} شوف</button><button class="btn sm ghost r" data-q="no">${ic('close',16)} رفض</button></div></div>`).join('')}</div>`
      :(reports.length||prv.length||liveRoad().length?'':`<div class="empty big"><span>${ic('check',40,1.8)}</span><b>ماكو شي ينتظر</b><p class="mut">كل شي موافق عليه. أي إضافة جديدة تطلع هنا.</p></div>`);
    if(prv.length)h+=`<h3>تقييمات جديدة (${prv.length})</h3><div class="list">${prv.sort((a,b)=>(b.at||0)-(a.at||0)).map(r=>{const sh=shops.find(x=>x._id===r.shopId);return `<div class="qcard rvq" data-rv="${esc(r._id)}">
      <div class="qtop">${kico('sarafa',20)}<div class="qn"><b>${esc(sh?.name||'صرافة محذوفة')}</b><small>${esc(r.name||'زبون')} · ${r.at?relT(r.at):''}</small></div><span class="stars2">${'★'.repeat(+r.stars||0)}<i>${'★'.repeat(5-(+r.stars||0))}</i></span></div>
      ${r.text?`<div class="qinfo">«${esc(r.text)}»</div>`:''}
      <div class="qbtn"><button class="btn sm" data-v="ok">${ic('check',16)} نشر</button><button class="btn sm ghost r" data-v="del">${ic('trash',16)} حذف</button></div></div>`}).join('')}</div>`;
    if(liveRoad().length)h+=`<h3>بلاغات الطريق آخر ساعة (${liveRoad().length})</h3><p class="mut sm">تطلع للكل على الخريطة وتختفي وحدها بعد ساعة. امسح أي بلاغ كاذب.</p><div class="list">${liveRoad().sort((a,b)=>(b.at||0)-(a.at||0)).map(a=>`<div class="row" data-road="${esc(a._id)}"><span class="kico" style="--c:#ea580c">${ic('pin',18)}</span><div class="rn"><b>${ALN[a.type]||a.type}${a.n>1?' ×'+a.n:''}</b><small>${esc(near(a))} · ${relT(a.at)}</small></div><button class="btn sm ghost r" data-roaddel="${esc(a._id)}">مسح</button></div>`).join('')}</div>`;
    if(reports.length)h+=`<h3>بلاغات الزبائن (${reports.length})</h3><div class="list">${[...reports].sort((a,b)=>(b.at||0)-(a.at||0)).map(r=>`<div class="qcard rep" data-rid="${esc(r._id)}">
      <div class="qtop">${kico(KC[r.k]?r.k:'fuel',20)}<div class="qn"><b>${esc(r.name||'بدون اسم')}</b><small>${KN[r.k]||''} · ${r.at?relT(r.at):''}</small></div><span class="st c">${esc(r.reason||'')}</span></div>
      ${r.note?`<div class="qinfo">«${esc(r.note)}»</div>`:''}
      <div class="qbtn"><button class="btn sm ghost" data-r="see">${ic('eye',16)} شوف</button><button class="btn sm ghost r" data-r="hide">${ic('trash',16)} إخفاء المكان</button><button class="btn sm ghost" data-r="ok">${ic('check',16)} تجاهل</button></div></div>`).join('')}</div>`;
  }
  if(tab==='shops'){
    const S=shops.map(s=>({...s,col:'shops',k:'sarafa',t:s.createdAt||0})).filter(s=>(shopF==='all'||stOf(s)===shopF)&&(!shopQ||nrm(s.name+' '+(s.phone||'')+' '+svcNames(s).join(' ')).includes(nrm(shopQ))));
    h+=`<div class="ph"><div><h2>الصرافات</h2><p class="mut">${shops.length} صرافة</p></div><button class="btn sm" data-add="sarafa">${ic('plus',16)} صرافة</button></div>
    <input class="f" id="shopQ" placeholder="ابحث بالاسم أو الرقم أو الخدمة" value="${esc(shopQ)}">
    <div class="seg" id="shopF">${[['all','الكل'],['ok','موافق عليها'],['pend','بانتظار'],['hid','مخفية']].map(([v,t])=>`<button data-v="${v}" class="${shopF===v?'on':''}">${t}</button>`).join('')}</div>
    <div class="list">${S.sort((a,b)=>b.t-a.t).map(rowHTML).join('')||'<p class="empty">ماكو نتائج</p>'}</div>`;
  }
  if(tab==='places'){
    const L=places.map(p=>({...p,col:'places',k:p.cat||'fuel',t:p.at||0})).filter(p=>(plK==='all'||p.k===plK)&&(plF==='all'||stOf(p)===plF));
    h+=`<div class="ph"><div><h2>الأماكن</h2><p class="mut">محطات ومصارف و ATM أضافها الناس أو أنت.</p></div></div>
    <div class="chips" id="plK">${[['all','الكل'],['fuel','بنزين'],['bank','مصارف'],['atm','ATM'],['mech','مصلّحين']].map(([v,t])=>`<button data-v="${v}" class="${plK===v?'on':''}" ${v!=='all'?`style="--c:${KC[v]}"`:''}>${t}</button>`).join('')}</div>
    <div class="seg" id="plF">${[['all','الكل'],['ok','موافق عليها'],['pend','بانتظار'],['hid','مخفية']].map(([v,t])=>`<button data-v="${v}" class="${plF===v?'on':''}">${t}</button>`).join('')}</div>
    <div class="list">${L.sort((a,b)=>b.t-a.t).map(rowHTML).join('')||'<p class="empty">ماكو</p>'}</div>
    <h3>كل الأماكن بالخريطة الجاهزة</h3><p class="mut sm">${base.length.toLocaleString('en')} مكان (بنزين، مصارف، ATM). ابحث بالاسم وطفّي أي مكان، أو طفّي كل فروع مصرف ويا الـATM مالته مرة وحدة.</p>
    <input class="f" id="allQ" placeholder="ابحث، مثلاً: الرشيد أو بنزينخانة المنصور" value="${esc(allQ)}">
    <div class="chips" id="allK">${[['all','الكل'],['bankatm','مصرف + ATM'],['fuel','بنزين'],['bank','مصارف'],['atm','ATM']].map(([v,t])=>`<button data-v="${v}" class="${allK===v?'on':''}" ${KC[v]?`style="--c:${KC[v]}"`:''}>${t}</button>`).join('')}</div>
    ${(()=>{const M=allMatches();if(!allQ.trim()&&allK==='all')return '<p class="mut sm" style="margin-top:8px">اكتب اسم حتى تطلع النتائج.</p>';const off=M.filter(b=>hides.has(b.key)).length;
      return `<div class="bulk"><span>${M.length} نتيجة · ${off} مطفية</span><button class="btn sm ghost r" id="allOff">إطفاء الكل</button><button class="btn sm ghost" id="allOn">تشغيل الكل</button></div>
      <div class="list">${M.slice(0,60).map(b=>`<div class="row" data-base="${esc(b.key)}">${kico(b.k)}<div class="rn"><b>${esc(b.name||KN[b.k])}</b><small>${KN[b.k]} · ${esc(near(b))}</small></div><label class="sw"><input type="checkbox" data-bsw="${esc(b.key)}" ${hides.has(b.key)?'':'checked'}><span></span></label></div>`).join('')}${M.length>60?`<p class="mut sm">وأكثر من ${M.length-60}… دقق البحث.</p>`:''}</div>`})()}
    <h3>خفيتها من الخريطة الجاهزة (${hides.size})</h3><p class="mut sm">اضغط على أي نقطة صغيرة بالخريطة (من OpenStreetMap) حتى تخفيها من التطبيق، مثلاً محطة مسكّرة أو مكررة.</p>
    <div class="list">${[...hides.values()].map(hd=>`<div class="row" data-base="${esc(hd.key)}">${kico(hd.k||'fuel')}<div class="rn"><b>${esc(hd.name||'بدون اسم')}</b><small>${KN[hd.k]||''} · مخفية</small></div><button class="btn sm ghost" data-unhide="${esc(hd.key)}">إظهار</button></div>`).join('')||'<p class="empty">ماكو</p>'}</div>`;
  }
  if(tab==='users'){
    const cnt=u=>({sh:shops.filter(s=>s.ownerId===u._id).length,pl:places.filter(p=>p.uid===u._id).length});
    const U=users.filter(u=>(userF==='all'||u.role===userF)&&(!userQ||nrm((u.name||'')+' '+(u.phone||'')).includes(nrm(userQ)))).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
    h+=`<div class="ph"><div><h2>الزبائن والحسابات</h2><p class="mut">${users.length} حساب مسجّل. الزوار اللي يدخلون بدون حساب ما ينحسبون هنا.</p></div></div>
    <input class="f" id="userQ" placeholder="ابحث بالاسم أو الرقم" value="${esc(userQ)}">
    <div class="seg" id="userF">${[['all','الكل'],['customer','زبائن'],['owner','أصحاب محلات']].map(([v,t])=>`<button data-v="${v}" class="${userF===v?'on':''}">${t}</button>`).join('')}</div>
    <div class="list">${U.map(u=>{const c=cnt(u),wa=u.phone?'https://wa.me/'+normPhone(u.phone).replace(/^0/,'964'):'';
      return `<div class="row urow"><span class="uav ${u.role==='owner'?'o':''}">${esc((u.name||u.phone||'؟').trim().charAt(0))}</span><div class="rn"><b>${esc(u.name||'بدون اسم')}</b><small><span dir="ltr">${esc(u.phone||'')}</span>${u.createdAt?' · '+relT(u.createdAt):''}${c.sh?' · '+c.sh+' صرافة':''}${c.pl?' · أضاف '+c.pl+' مكان':''}</small></div>
      <span class="st ${u.role==='owner'?'':'o'}">${u.role==='owner'?'صاحب محل':'زبون'}</span>${wa?`<a class="ib sm" target="_blank" rel="noopener" href="${esc(wa)}" title="واتساب">${ic('phone',15)}</a>`:''}</div>`}).join('')||'<p class="empty">ماكو حسابات بعد</p>'}</div>`;
  }
  if(tab==='cfg'){
    const c=cfg,co={...(APP.CONTACT||{}),...(c.contact||{})};
    h+=`<h2>الإعدادات</h2><p class="mut">تتطبق على التطبيق عند الكل فورًا.</p>
    <div class="card"><label class="tg"><input type="checkbox" id="cAppr" ${c.requireApproval!==false?'checked':''}><span></span><div><b>الموافقة قبل النشر</b><small>الصرافات والأماكن الجديدة ما تطلع للناس إلا توافق عليها</small></div></label></div>
    <div class="card"><b>التبويبات بالتطبيق</b><small class="mut">طفّي أي قسم ما تريده يطلع</small>
      ${Object.keys(KC).map(k=>`<label class="tg"><input type="checkbox" data-tab="${k}" ${(k==='mech'?c.tabs?.[k]===true:c.tabs?.[k]!==false)?'checked':''}><span></span><div>${kico(k,15)} ${KNP[k]}</div></label>`).join('')}</div>
    <div class="card"><label class="tg"><input type="checkbox" id="cDol" ${c.dollar===true?'checked':''}><span></span><div><b>سعر الدولار</b><small>أصحاب الصرافات يكتبون سعرهم، والزبون يرتب من «أرخص دولار». مطفي من البداية.</small></div></label></div>
    <div class="card"><b>السعر الرسمي للدولار</b><small class="mut">لكل 100$ بالدينار. يطلع للزبون جنب سعر كل صرافة حتى يشوف الفرق بين الرسمي والسوق. خليه فارغ حتى ما يطلع.</small>
      <input class="f" id="cOff" type="number" inputmode="numeric" placeholder="مثلاً 131000" value="${c.officialRate?.v||''}">${c.officialRate?.at?`<small class="mut">آخر تحديث ${relT(c.officialRate.at)}</small>`:''}</div>
    <div class="card"><b>إعلان بالتطبيق</b><small class="mut">رسالة تطلع للزبائن فوق الخريطة. خليها فارغة حتى تختفي.</small>
      <textarea class="f" id="cNotice" maxlength="160" placeholder="مثلاً: صرافات جديدة بالمنصور 🎉">${esc(c.notice||'')}</textarea>
      <div class="colors" id="cNC">${[['g','#0f5c4a'],['b','#1d4ed8'],['o','#ea580c'],['r','#dc2626']].map(([v,col])=>`<button data-v="${v}" class="${(c.noticeColor||'g')===v?'on':''}" style="--c:${col}"></button>`).join('')}</div>
      <div class="nprev ${c.noticeColor||'g'}" id="cPrev" ${c.notice?'':'hidden'}>${esc(c.notice||'')}</div></div>
    <div class="card"><b>معلومات التواصل</b><small class="mut">تطلع بصفحة «عن التطبيق»</small>
      <input class="f" id="cWa" dir="ltr" placeholder="رقم الواتساب" value="${esc(co.whatsapp||'')}"><input class="f" id="cPh" dir="ltr" placeholder="رقم الهاتف" value="${esc(co.phone||'')}"><input class="f" id="cEm" dir="ltr" placeholder="الإيميل" value="${esc(co.email||'')}"></div>
    <button class="btn" id="cSave">حفظ الإعدادات</button>
    <div class="card"><b>نسخة احتياطية</b><small class="mut">نزّل كل الصرافات والأماكن بملف</small><button class="btn ghost sm" id="cExp">${ic('dl',16)} تنزيل البيانات</button></div>`;
  }
  P.innerHTML=h;if(!anim)P.scrollTop=keepScroll;else{P.scrollTop=0;P.classList.remove('anim');void P.offsetWidth;P.classList.add('anim')}
  bindPanel();
}
const LOCKS=[['name','قفل الاسم'],['phone','قفل رقم الهاتف'],['location','قفل المكان على الخريطة'],['services','قفل الخدمات والعمولات'],['hours','قفل الدوام والحالة'],['rate','منع سعر الدولار'],['live','منع «وضعك هسه»']];
const isNewItem=x=>x.t&&Date.now()-x.t<3*86400000;
function rowHTML(x){const on=stOf(x)==='ok';return `<div class="row ${sel&&sel.col===x.col&&sel.id===x._id?'on':''}" data-col="${x.col}" data-id="${esc(x._id)}">${kico(x.k)}<div class="rn"><b>${esc(x.name||'بدون اسم')}${isNewItem(x)?' <span class="st w">جديدة</span>':''}</b><small>${KN[x.k]} · ${esc(near(x))}${x.t?' · '+relT(x.t):''}${x.locks&&Object.values(x.locks).some(Boolean)?' · 🔒':''}</small></div>${stOf(x)==='pend'?badge(x):''}<label class="sw" title="${on?'شغالة: تطلع للزبائن':'مطفية'}"><input type="checkbox" data-sw="${x.col}|${esc(x._id)}" ${on?'checked':''}><span></span></label></div>`}
function bindPanel(){
  const P=$('pbody');
  P.querySelectorAll('.rvq').forEach(c=>c.onclick=async e=>{const b=e.target.closest('[data-v]');if(!b)return;c.classList.add('gone');
    if(b.dataset.v==='ok')await act(()=>DB.update('reviews',c.dataset.rv,{approved:true}),'انتشر التقييم ✓');else await act(()=>DB.del('reviews',c.dataset.rv),'انحذف التقييم')});
  P.querySelectorAll('[data-roaddel]').forEach(b=>b.onclick=e=>{e.stopPropagation();act(()=>DB.del('alerts',b.dataset.roaddel),'انمسح البلاغ')});
  P.querySelectorAll('[data-road]').forEach(r=>r.onclick=e=>{if(e.target.dataset.roaddel)return;const a=roadAlerts.find(x=>x._id===r.dataset.road);if(a)fly(a,16)});
  P.querySelectorAll('[data-fbdel]').forEach(b=>b.onclick=()=>act(()=>DB.del('feedback',b.dataset.fbdel),'انمسح'));
  P.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>$('tabs').querySelector(`[data-t=${b.dataset.go}]`).click());
  P.querySelectorAll('.row[data-col]').forEach(r=>r.onclick=e=>{if(e.target.closest('.sw'))return;openItem(r.dataset.col,r.dataset.id,true)});
  P.querySelectorAll('[data-sw]').forEach(i=>i.onchange=()=>{const [col,id]=i.dataset.sw.split('|');const on=i.checked;act(()=>DB.update(col,id,on?{approved:true,hidden:false}:{hidden:true}),on?'تشغّلت ✓ تطلع للزبائن':'انطفت، ما تطلع للزبائن')});
  P.querySelectorAll('[data-bsw]').forEach(i=>i.onchange=()=>setHide(i.dataset.bsw,!i.checked));
  if($('allQ')){$('allQ').oninput=()=>{allQ=$('allQ').value;const s=$('allQ').selectionStart;draw();$('allQ').focus();$('allQ').setSelectionRange(s,s)};
    $('allK').onclick=e=>{const b=e.target.closest('button');if(b){allK=b.dataset.v;draw()}};
    if($('allOff'))$('allOff').onclick=async()=>{if(!confirmBtn($('allOff'),'متأكد؟ اضغط مرة ثانية'))return;const L=allMatches();await act(async()=>{for(const b of L)if(!hides.has(b.key))await DB.set('hidePoi',b.key,{key:b.key,k:b.k,name:b.name||'',lat:b.lat,lng:b.lng,at:Date.now()})},'انطفى '+L.length+' مكان')};
    if($('allOn'))$('allOn').onclick=async()=>{const L=allMatches();await act(async()=>{for(const b of L)if(hides.has(b.key))await DB.del('hidePoi',b.key)},'تشغّلت ✓')}}
  P.querySelectorAll('.row[data-base]').forEach(r=>r.onclick=e=>{if(e.target.dataset.unhide||e.target.closest('.sw'))return;openBase(r.dataset.base,true)});
  P.querySelectorAll('[data-unhide]').forEach(b=>b.onclick=()=>setHide(b.dataset.unhide,false));
  P.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>startAdd(b.dataset.add));
  P.querySelectorAll('.qcard[data-col]').forEach(c=>{c.onclick=async e=>{const b=e.target.closest('[data-q]');const x=find(c.dataset.col,c.dataset.id);if(!x)return;
    if(!b)return openItem(x.col,x._id,true);
    if(b.dataset.q==='see')return openItem(x.col,x._id,true);
    if(b.dataset.q==='ok'){c.classList.add('gone');await act(()=>DB.update(x.col,x._id,{approved:true,hidden:false}),'انوافق عليه ✓ هسه يطلع للناس')}
    if(b.dataset.q==='no'){if(!confirmBtn(b,'متأكد؟ ينحذف'))return;c.classList.add('gone');await act(()=>DB.del(x.col,x._id),'انرفض وانحذف')}}});
  P.querySelectorAll('.qcard.rep').forEach(c=>c.onclick=async e=>{const b=e.target.closest('[data-r]');const r=reports.find(x=>x._id===c.dataset.rid);if(!r||!b)return;
    const same=reports.filter(x=>x.key===r.key);
    if(b.dataset.r==='see'){if(r.t==='shop')openItem('shops',r.id,true);else if(r.t==='place')openItem('places',r.id,true);else{const bb=base.find(x=>x.key===r.key);if(bb)openBase(r.key,true);else fly(r,17)}return}
    if(b.dataset.r==='hide'){if(!confirmBtn(b,'متأكد؟'))return;c.classList.add('gone');await act(async()=>{if(r.t==='shop')await DB.update('shops',r.id,{hidden:true});else if(r.t==='place')await DB.update('places',r.id,{hidden:true});
      else await DB.set('hidePoi',r.key,{key:r.key,k:r.k,name:r.name,lat:r.lat,lng:r.lng,at:Date.now()});for(const x of same)await DB.del('reports',x._id)},'انخفى المكان من التطبيق')}
    if(b.dataset.r==='ok'){c.classList.add('gone');await act(async()=>{for(const x of same)await DB.del('reports',x._id)},'انمسح البلاغ')}});
  $('okAll')&&($('okAll').onclick=async()=>{if(!confirmBtn($('okAll'),'متأكد؟ اضغط مرة ثانية'))return;const pend=items().filter(x=>stOf(x)==='pend');
    await act(async()=>{for(const x of pend)await DB.update(x.col,x._id,{approved:true,hidden:false})},`انوافق على ${pend.length} ✓`)});
  if($('shopQ')){$('shopQ').oninput=()=>{shopQ=$('shopQ').value;const s=$('shopQ').selectionStart;draw();$('shopQ').focus();$('shopQ').setSelectionRange(s,s)};
    $('shopF').onclick=e=>{const b=e.target.closest('button');if(b){shopF=b.dataset.v;draw()}}}
  if($('userQ')){$('userQ').oninput=()=>{userQ=$('userQ').value;const s=$('userQ').selectionStart;draw();$('userQ').focus();$('userQ').setSelectionRange(s,s)};
    $('userF').onclick=e=>{const b=e.target.closest('button');if(b){userF=b.dataset.v;draw()}}}
  if($('plK')){$('plK').onclick=e=>{const b=e.target.closest('button');if(b){plK=b.dataset.v;draw()}};$('plF').onclick=e=>{const b=e.target.closest('button');if(b){plF=b.dataset.v;draw()}}}
  if($('cSave')){
    let nc=cfg.noticeColor||'g';
    $('cNC').onclick=e=>{const b=e.target.closest('button');if(!b)return;nc=b.dataset.v;$('cNC').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));$('cPrev').className='nprev '+nc};
    $('cNotice').oninput=()=>{$('cPrev').hidden=!$('cNotice').value.trim();$('cPrev').textContent=$('cNotice').value};
    $('cSave').onclick=()=>{const tabs={};$('pbody').querySelectorAll('[data-tab]').forEach(i=>tabs[i.dataset.tab]=i.checked);
      if(!Object.values(tabs).some(Boolean))return toast('لازم قسم واحد على الأقل يبقى شغال');
      const ov=Math.round(+$('cOff').value)||0,n={...cfg,dollar:$('cDol').checked,officialRate:ov?{v:ov,at:(cfg.officialRate?.v===ov?cfg.officialRate.at:Date.now())}:null,requireApproval:$('cAppr').checked,tabs,notice:$('cNotice').value.trim(),noticeColor:nc,contact:{whatsapp:$('cWa').value.trim(),phone:$('cPh').value.trim(),email:$('cEm').value.trim()}};
      act(()=>DB.set('config','app',n),'انحفظت الإعدادات ✓ وتطبقت على التطبيق')};
    $('cExp').onclick=()=>{const blob=new Blob([JSON.stringify({at:new Date().toISOString(),shops,places,hidePoi:[...hides.values()],config:cfg},null,1)],{type:'application/json'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='wain-sarafa-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click()};
  }
}
async function act(fn,ok){try{await fn();toast(ok)}catch(e){console.warn(e);toast(errMsg(e))}}

// ===================== التفاصيل والتعديل =====================
let draft=null,mover=null;
function closeDrawer(){$('drawer').hidden=true;sel=null;draft=null;stopMove();redraw();draw()}
function openItem(col,id,doFly){const x=find(col,id);if(!x)return;sel={col,id};draft=JSON.parse(JSON.stringify(x));drawDrawer();redraw();draw();if(doFly||innerWidth<=820)fly(x)}
function drawDrawer(){
  const x=draft,D=$('drawer'),isShop=x.col==='shops',isNew=!x._id;D.hidden=false;
  const svc=isShop?(Array.isArray(x.svc)?x.svc:svcs(x)):[];x.svc=svc;
  D.innerHTML=`<div class="dh">${kico(x.k,22)}<div class="dn"><b>${isNew?'إضافة '+KN[x.k]:esc(x.name||'بدون اسم')}</b><small>${KN[x.k]} · ${esc(near(x))}</small></div><button class="ib" id="dX">${ic('close',18)}</button></div>
  ${isNew?'':`<div class="dst">${badge(x)}${x.verified?'<span class="st o">موثّقة ✓</span>':''}${x.byAdmin?'<span class="st">أضفتها أنت</span>':''}${x.t?`<span class="mut sm">${relT(x.t)}</span>`:''}</div>`}
  ${isShop&&!isNew?`<div class="dstats" id="dStats"></div>`:''}
  <div class="dbody">
    <label>الاسم</label><input class="f" id="eName" maxlength="${isShop?79:60}" value="${esc(x.name||'')}">
    ${isShop?`<label>رقم الهاتف</label><input class="f" id="ePhone" dir="ltr" value="${esc(x.phone||'')}">
    <label>أقرب علامة</label><input class="f" id="eNear" maxlength="80" placeholder="مثلاً: جنب جامع الرحمن" value="${esc(x.near||'')}">
    <label>الحالة</label><div class="seg" id="eMode">${[['auto','حسب الدوام'],['open','مفتوح'],['closed','مسكّر']].map(([v,t])=>`<button data-v="${v}" class="${(x.mode||'auto')===v?'on':''}">${t}</button>`).join('')}</div>
    <label>الدوام العادي</label><div class="two"><input class="f" type="time" id="eOpen" value="${esc(x.open||'09:00')}"><span>إلى</span><input class="f" type="time" id="eClose" value="${esc(x.close||'21:00')}"></div>
    <label>دوام كل يوم <small style="display:inline">(إذا يوم مختلف أو عطلة)</small></label><div id="eWeek" class="wedit"></div>
    <label>الخدمات</label><div id="eSvc">${svc.map((s,i)=>`<div class="svr" data-i="${i}"><input class="f" data-f="name" value="${esc(s.name)}" placeholder="اسم الخدمة"><select class="f" data-f="color">${PALETTE.map(c=>`<option value="${c}" ${okColor(s.color)===c?'selected':''} style="color:${c}">●</option>`).join('')}</select><input class="f" data-f="fee" type="number" min="0" placeholder="عمولة/100 ألف" value="${s.fee==null?'':s.fee}"><button class="ib sm" data-rm="${i}">${ic('close',14)}</button></div>`).join('')}</div>
    <button class="btn ghost sm" id="eAddSvc">${ic('plus',15)} خدمة</button>`
    :`<label>رقم الهاتف <small style="display:inline">(اختياري)</small></label><input class="f" id="ePh" dir="ltr" value="${esc(x.phone||'')}">
    <label>النوع</label><div class="seg" id="eKind">${['fuel','bank','atm','mech'].map(k=>`<button data-v="${k}" class="${x.k===k?'on':''}">${KN[k]}</button>`).join('')}</div>`}
    ${isShop&&!isNew?`<div class="locks"><b>${ic('key',16)} إعدادات وقيود هذي الصرافة</b><small class="mut">اللي تقفله، صاحبها ما يكدر يغيّره من التطبيق.</small>
      ${LOCKS.map(([k,t])=>`<label class="tg"><input type="checkbox" data-lock="${k}" ${x.locks?.[k]?'checked':''}><span></span><div>${t}</div></label>`).join('')}
      <label class="tg"><input type="checkbox" id="eHidePh" ${x.hidePhone?'checked':''}><span></span><div>إخفاء الرقم وزر الاتصال عن الزبائن</div></label>
      <label class="tg"><input type="checkbox" id="eNoRev" ${x.noReviews?'checked':''}><span></span><div>إيقاف التقييمات لهذي الصرافة</div></label>
      <label>رسالة لصاحب الصرافة <small style="display:inline">(تطلع له بصفحة محله)</small></label><textarea class="f" id="eNote" maxlength="200" placeholder="مثلاً: حدّث سعرك كل يوم">${esc(x.adminNote||'')}</textarea>
      <button class="btn sm" id="eLockSave">حفظ الإعدادات والقيود</button></div>`:''}
    <label>المكان</label><div class="loc"><span dir="ltr">${(+x.lat).toFixed(5)}, ${(+x.lng).toFixed(5)}</span><button class="btn ghost sm" id="eMove">${ic('pin',15)} تغيير المكان</button><a class="btn ghost sm" target="_blank" rel="noopener" href="https://maps.google.com/?q=${+x.lat},${+x.lng}">قوقل ماب</a></div>
  </div>
  <div class="dfoot"><button class="btn" id="eSave">${isNew?'إضافة ونشر':'حفظ التعديلات'}</button>
  ${isNew?'':`<div class="dacts">
    ${stOf(x)!=='ok'?`<button class="btn sm ok" data-d="approve">${ic('check',16)} موافقة</button>`:`<button class="btn sm ghost" data-d="unapprove">إلغاء الموافقة</button>`}
    <button class="btn sm ghost" data-d="hide">${ic('eye',16)} ${x.hidden?'إظهار':'إخفاء'}</button>
    ${isShop?`<button class="btn sm ghost" data-d="code">${ic('key',16)} كود لصاحبها</button><button class="btn sm ${x.verified?'ok':'ghost'}" data-d="verify">${ic('check',16)} ${x.verified?'موثّقة ✓':'توثيق'}</button>`:''}
    <button class="btn sm ghost r" data-d="del">${ic('trash',16)} حذف</button></div>`}</div>`;
  D.classList.remove('anim');void D.offsetWidth;D.classList.add('anim');
  $('dX').onclick=closeDrawer;
  if($('dStats'))DB.query('stats',{where:[['shopId','==',x._id]]}).then(rows=>{const sm=f=>rows.reduce((a,r)=>a+(+r[f]||0),0);if($('dStats'))$('dStats').innerHTML=[['eye','مشاهدة','views'],['nav','وديني','navs'],['phone','اتصال','calls']].map(([i,l,f])=>`<div>${ic(i,15)}<b>${sm(f)}</b><small>${l}</small></div>`).join('')}).catch(()=>{});
  const pull=()=>{x.name=$('eName').value;if(!isShop)x.phone=$('ePh').value;if(isShop){x.phone=$('ePhone').value;x.near=$('eNear').value;x.open=$('eOpen').value;x.close=$('eClose').value;
    $('eSvc').querySelectorAll('.svr').forEach(r=>{const s=x.svc[+r.dataset.i];s.name=r.querySelector('[data-f=name]').value;s.color=r.querySelector('[data-f=color]').value;const f=r.querySelector('[data-f=fee]').value;s.fee=f===''?null:Math.max(0,+f)})}};
  if(isShop){x.week=x.week||{};weekEditor($('eWeek'),x.week,()=>({open:$('eOpen').value,close:$('eClose').value}));
    $('eMode').onclick=e=>{const b=e.target.closest('button');if(!b)return;pull();x.mode=b.dataset.v;drawDrawer()};
    $('eAddSvc').onclick=()=>{pull();if(x.svc.length>=15)return toast('أكثر شي 15 خدمة');x.svc.push({name:'',color:PALETTE[x.svc.length%PALETTE.length],fee:null});drawDrawer();$('eSvc').lastElementChild?.querySelector('input').focus()};
    $('eSvc').onclick=e=>{const b=e.target.closest('[data-rm]');if(!b)return;pull();x.svc.splice(+b.dataset.rm,1);drawDrawer()}}
  else $('eKind').onclick=e=>{const b=e.target.closest('button');if(!b)return;pull();x.k=b.dataset.v;x.cat=x.k;drawDrawer()};
  if($('eLockSave'))$('eLockSave').onclick=()=>{const locks={};D.querySelectorAll('[data-lock]').forEach(i=>locks[i.dataset.lock]=i.checked);
    act(()=>DB.update('shops',x._id,{locks,hidePhone:$('eHidePh').checked,noReviews:$('eNoRev').checked,adminNote:$('eNote').value.trim().slice(0,200)}),'انحفظت الإعدادات ✓')};
  $('eMove').onclick=()=>{pull();startMove(x,'اسحب الدبوس للمكان الصحيح، وبعدين اضغط «تأكيد المكان»',ll=>{x.lat=+ll.lat.toFixed(6);x.lng=+ll.lng.toFixed(6);drawDrawer();toast('اضغط «حفظ» حتى ينحفظ المكان الجديد')})};
  $('eSave').onclick=async()=>{pull();const name=x.name.trim();if(!name)return toast('اكتب الاسم');
    let data;if(isShop){const svcClean=x.svc.filter(s=>s.name.trim()).map(s=>({name:s.name.trim().slice(0,30),color:okColor(s.color),fee:s.fee}));
      data={name:name.slice(0,79),phone:normPhone(x.phone),near:(x.near||'').trim().slice(0,80),mode:x.mode||'auto',open:x.open,close:x.close,week:cleanWeek(x.week||{}),svc:svcClean,lat:+x.lat,lng:+x.lng,updated:Date.now()}}
    else data={name:name.slice(0,60),cat:x.k,phone:normPhone(x.phone||''),lat:+x.lat,lng:+x.lng};
    if(isNew){Object.assign(data,isShop?{cat:'sarafa',ownerId:me,createdAt:Date.now()}:{uid:me,at:Date.now()},{approved:true,byAdmin:true});
      await act(async()=>{const id=await DB.add(x.col,data);sel={col:x.col,id};draft={...draft,...data,_id:id};drawDrawer()},'انضاف ✓ وطلع بالتطبيق')}
    else await act(()=>DB.update(x.col,x._id,data),'انحفظ ✓')};
  D.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{const a=b.dataset.d;
    if(a==='approve')return act(()=>DB.update(x.col,x._id,{approved:true,hidden:false}),'انوافق عليه ✓');
    if(a==='verify')return act(()=>DB.update(x.col,x._id,{verified:!x.verified}),x.verified?'انشالت علامة التوثيق':'صارت موثّقة ✓ تطلع للزبائن');
    if(a==='unapprove')return act(()=>DB.update(x.col,x._id,{approved:false}),'انلغت الموافقة، ما يطلع للناس');
    if(a==='hide')return act(()=>DB.update(x.col,x._id,{hidden:!x.hidden}),x.hidden?'رجع يطلع ✓':'انخفى من التطبيق');
    if(a==='del'){if(!confirmBtn(b,'متأكد؟ اضغط مرة ثانية'))return;await act(()=>DB.del(x.col,x._id),'انحذف');return closeDrawer()}
    if(a==='code'){const k=newCode();await act(()=>DB.set('claims',k,{shopId:x._id,phone:x.phone||'',at:Date.now(),by:me}),'انعمل الكود');
      const txt=`كود صرافتك بتطبيق «وين الصرافة»: ${k}\nافتح التطبيق > صاحب محل > «نسيت كلمة السر؟ عندي كود من الإدارة»، واكتب رقمك والكود وكلمة سر جديدة.`;
      const wa='https://wa.me/'+(x.phone?normPhone(x.phone).replace(/^0/,'964'):'')+'?text='+encodeURIComponent(txt);
      modal(`<h3>كود لـ ${esc(x.name)}</h3><div class="code">${k}</div><p class="mut">ينفع مرة وحدة. صاحب المحل يكتبه ويا رقمه وكلمة سر جديدة، وتصير الصرافة بحسابه. لتصفير كلمة السر أو تسليم صرافة أنت ضفتها.</p><a class="btn" target="_blank" rel="noopener" href="${esc(wa)}">إرسال بالواتساب</a>`)}
  });
}
// نقطة من الخريطة الجاهزة
function openBase(key,doFly){const b=base.find(x=>x.key===key)||hides.get(key);if(!b)return;sel={base:key};draft=null;const h=hides.has(key);const D=$('drawer');D.hidden=false;
  D.innerHTML=`<div class="dh">${kico(b.k,22)}<div class="dn"><b>${esc(b.name||'بدون اسم')}</b><small>${KN[b.k]} · ${esc(near(b))} · من الخريطة الجاهزة</small></div><button class="ib" id="dX">${ic('close',18)}</button></div>
  <div class="dst">${h?'<span class="st c">مخفية من التطبيق</span>':'<span class="st o">تطلع بالتطبيق</span>'}</div>
  <div class="dbody"><p class="mut">هذا المكان من خرائط OpenStreetMap، موجود داخل التطبيق من أول. إذا مسكّر أو مكرر أو بمكان غلط، خفّيه. وإذا تريد تعدل اسمه أو مكانه، اضغط «تعديل» فينحفظ كمكان جديد منك والقديم يختفي.</p>
  <div class="loc"><span dir="ltr">${b.lat.toFixed(5)}, ${b.lng.toFixed(5)}</span><a class="btn ghost sm" target="_blank" rel="noopener" href="https://maps.google.com/?q=${b.lat},${b.lng}">قوقل ماب</a></div></div>
  ${!h&&b.k==='bank'&&nearAtms(b).length?`<label class="chkline"><input type="checkbox" id="bAtm" checked> وإطفاء الـATM اللي جنبه (${nearAtms(b).length})</label>`:''}
  <div class="dfoot"><div class="dacts"><button class="btn sm ${h?'ok':'ghost r'}" id="bHide">${ic('eye',16)} ${h?'إظهار بالتطبيق':'إخفاء من التطبيق'}</button>${h?'':`<button class="btn sm ghost" id="bEdit">${ic('edit',16)} تعديل</button>`}</div></div>`;
  D.classList.remove('anim');void D.offsetWidth;D.classList.add('anim');
  $('dX').onclick=closeDrawer;$('bHide').onclick=async()=>{if(!h&&$('bAtm')?.checked)for(const a of nearAtms(b))if(!hides.has(a.key))await DB.set('hidePoi',a.key,{key:a.key,k:a.k,name:a.name||'',lat:a.lat,lng:a.lng,at:Date.now()}).catch(()=>{});setHide(key,!h,b)};
  if($('bEdit'))$('bEdit').onclick=async()=>{await act(async()=>{const id=await DB.add('places',{cat:b.k,name:b.name||KN[b.k],lat:b.lat,lng:b.lng,uid:me,at:Date.now(),approved:true,byAdmin:true});await DB.set('hidePoi',key,{key,k:b.k,name:b.name||'',lat:b.lat,lng:b.lng,at:Date.now()});setTimeout(()=>openItem('places',id,false),300)},'هسه تكدر تعدله')};
  redraw();if(doFly||innerWidth<=820)fly(b,17)}
const nearAtms=b=>base.filter(a=>a.k==='atm'&&dist([b.lng,b.lat],[a.lng,a.lat])<0.12);
async function setHide(key,on,b){b=b||base.find(x=>x.key===key)||hides.get(key);
  await act(()=>on?DB.set('hidePoi',key,{key,k:b?.k||'',name:b?.name||'',lat:b?.lat||0,lng:b?.lng||0,at:Date.now()}):DB.del('hidePoi',key),on?'انخفت من التطبيق':'رجعت تطلع بالتطبيق ✓');
  if(sel?.base===key)setTimeout(()=>openBase(key,false),200)}
// تحريك دبوس
function startMove(x,txt,done){stopMove();const el=document.createElement('div');el.className='mvpin';el.style.setProperty('--c',KC[x.k]);el.innerHTML=`<span>${ic(x.k,20,2.4)}</span>`;
  mover=new maplibregl.Marker({element:el,draggable:true,anchor:'bottom'}).setLngLat([+x.lng,+x.lat]).addTo(map);
  $('pbTxt').textContent=txt;$('placebar').hidden=false;document.body.classList.add('moving');
  map.easeTo({center:[+x.lng,+x.lat],zoom:Math.max(map.getZoom(),17),pitch:0,bearing:0,padding:padNow()});
  $('pbOk').onclick=()=>{const ll=mover.getLngLat();stopMove();done(ll)};$('pbNo').onclick=()=>{stopMove();if(!draft?._id&&draft)closeDrawer()}}
function stopMove(){mover?.remove();mover=null;$('placebar').hidden=true;document.body.classList.remove('moving')}
// إضافة جديد: الدبوس بنص الخريطة
$('addBtn').onclick=e=>{e.stopPropagation();$('addMenu').hidden=!$('addMenu').hidden};
document.addEventListener('click',()=>$('addMenu').hidden=true);
$('addMenu').onclick=e=>{const b=e.target.closest('button');if(b)startAdd(b.dataset.k)};
function startAdd(k){$('addMenu').hidden=true;const c=map.getCenter();const x={k,col:k==='sarafa'?'shops':'places',cat:k,name:'',lat:c.lat,lng:c.lng,svc:[],mode:'auto',open:'09:00',close:'21:00'};
  sel=null;$('drawer').hidden=true;startMove(x,'اسحب الدبوس لمكان الـ'+KN[k]+' بالضبط',ll=>{x.lat=+ll.lat.toFixed(6);x.lng=+ll.lng.toFixed(6);draft=x;drawDrawer();setTimeout(()=>$('eName')?.focus(),100)})}

// ===================== البحث =====================
$('gq').oninput=()=>{const q=nrm($('gq').value);const R=$('gres');if(!q){R.hidden=true;return}
  const res=[...CITIES.filter(c=>nrm(c[0]).includes(q)).map(c=>({t:'city',name:c[0],lat:c[1],lng:c[2]})),
    ...items().filter(x=>nrm(x.name+' '+(x.phone||'')).includes(q)).map(x=>({t:'item',x})),
    ...base.filter(b=>nrm(b.name).includes(q)).slice(0,30).map(b=>({t:'base',x:b}))].slice(0,12);
  R.innerHTML=res.map((r,i)=>r.t==='city'?`<button data-i="${i}"><span class="kico" style="--c:#475569">${ic('map',16)}</span><b>${esc(r.name)}</b><small>مدينة</small></button>`
    :`<button data-i="${i}">${kico(r.x.k,16)}<b>${esc(r.x.name||'بدون اسم')}</b><small>${KN[r.x.k]}${r.t==='base'?' · جاهزة':''}</small></button>`).join('')||'<p class="empty">ماكو نتائج</p>';
  R.hidden=false;R.onclick=e=>{const b=e.target.closest('button');if(!b)return;const r=res[+b.dataset.i];R.hidden=true;$('gq').value='';
    if(r.t==='city')map.flyTo({center:[r.lng,r.lat],zoom:12.5,pitch:is3d?45:0,duration:1800});else if(r.t==='item')openItem(r.x.col,r.x._id,true);else openBase(r.x.key,true)}};
$('gq').onkeydown=e=>{if(e.key==='Escape'){$('gq').value='';$('gres').hidden=true}};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('drawer').hidden&&document.activeElement.tagName!=='INPUT')closeDrawer()});

// ===================== الدخول والتشغيل =====================
$('lForm').onsubmit=async e=>{e.preventDefault();$('lErr').textContent='';$('lGo').disabled=true;
  const phone=normPhone($('lPhone').value),pass=$('lPass').value;
  try{
    if(DEMO){if(phone!==normPhone(APP.DEMO_ADMIN_PHONE||'07800000000'))throw{code:'auth/invalid-credential'};ls.set('demoUser',phone)}
    else await Auth.signIn(phone,pass);
    if(!await Auth.isAdmin()){if(!DEMO)await Auth.signOut();throw{code:'not-admin'}}
    start();
  }catch(err){$('lErr').textContent=err.code==='not-admin'?'هذا الحساب مو مدير':/invalid|wrong|not-found|user/.test(err.code||'')?'الرقم أو كلمة السر غلط':'ما قدرنا ندخل، تأكد من الإنترنت'}
  $('lGo').disabled=false};
$('bOut').onclick=async()=>{await Auth.signOut();location.reload()};
let started=false;
function start(){if(started)return;started=true;me=Auth.uid();
  $('login').classList.add('out');setTimeout(()=>$('login').hidden=true,600);
  $('top').hidden=$('panel').hidden=false;$('who').textContent=DEMO?'نسخة تجريبية':'مدير · '+(me||'');
  DB.watch('shops',{},r=>{shops=r;refresh()});
  DB.watch('places',{},r=>{places=r;refresh()});
  DB.watch('users',{},r=>{users=r;refresh()});
  DB.watch('reports',{},r=>{reports=r;refresh()});
  DB.watch('feedback',{},r=>{feedback=r;refresh()});
  DB.watch('alerts',{},r=>{roadAlerts=r;refresh()});
  DB.watch('reviews',{},r=>{revs=r;refresh()});
  DB.watch('hidePoi',{},r=>{hides=new Map(r.map(x=>[x.key||x._id,{...x,key:x.key||x._id}]));refresh()});
  DB.watch('config',{},r=>{const c=r.find(x=>x._id==='app');cfg={requireApproval:true,tabs:{},...(c||{})};delete cfg._id;if(tab!=='cfg')draw()});
  fetch('data/places-iraq.json').then(r=>r.json()).then(a=>{base=a.map(x=>({...x,key:placeKey(x)}));refresh()}).catch(()=>{});
  draw(true);
  setTimeout(()=>map.flyTo({center:[44.3661,33.3152],zoom:12.3,pitch:is3d?50:0,bearing:-15,duration:2600,curve:1.5}),400);
}
let rT=null;
function refresh(){clearTimeout(rT);rT=setTimeout(()=>{redraw();if(tab!=='cfg')draw();
  if(draft?._id){const x=find(draft.col,draft._id);if(!x){$('drawer').hidden=true;sel=null;draft=null}else if(document.activeElement?.closest('#drawer')==null){draft=JSON.parse(JSON.stringify(x));drawDrawer()}}},80)}
(async()=>{
  try{await Auth.init()}catch(e){$('lErr').textContent='ما قدرنا نتصل بالسيرفر'}
  if(DEMO){$('demo').hidden=false;$('lDemo').hidden=false;$('lPhone').value=APP.DEMO_ADMIN_PHONE||'07800000000'}
  if(Auth.uid()&&await Auth.isAdmin())start();
})();
}
