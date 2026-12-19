// وين الصرافة: السائق يلكى أقرب صرافة، وصاحب المحل يحط موقعه وخدماته
{
const APP=window.APP||{};
// نوع المكان: هسه صرافات بس. مستقبلًا نضيف محطات وقود ومصلّحين بنفس النظام
const CAT='sarafa';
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
const tick=()=>{try{const Hp=window.Capacitor?.Plugins?.Haptics;if(Hp)Hp.impact({style:'LIGHT'});else navigator.vibrate?.(8)}catch(e){}};
document.addEventListener('click',e=>{if(e.target.closest('.btn,.chip,.seg button,.choice,.ib,.mapctl button,.shop,.best'))tick()},true);

// ===================== قاعدة البيانات: Firebase أو تجريبي محلي =====================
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
const authMsg=e=>({'bad-code':'الكود غلط أو انستخدم قبل','bad-phone':'هذا الكود مو لهذا الرقم','auth/email-already-in-use':'هذا الرقم مسجل من قبل، سوّ تسجيل دخول','auth/invalid-credential':'الرقم أو كلمة السر غلط','auth/wrong-password':'الرقم أو كلمة السر غلط','auth/user-not-found':'الرقم مو مسجل','auth/weak-password':'كلمة السر لازم 6 أحرف أو أكثر','auth/network-request-failed':'ماكو إنترنت'}[e?.code]||'صار خطأ، حاول مرة ثانية');

// ===================== الخدمات والحالة =====================
const CFG0={requireApproval:true,tabs:{sarafa:true,bank:true,atm:true,fuel:true,mech:false},dollar:false,notice:'',noticeColor:'g'};
let cfg={...CFG0};
let hiddenPoi=new Set();   // أماكن من الخريطة الجاهزة خفّاها المدير
const okColor=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:'#475569';
const cst=c=>` style="--c:${okColor(c)}"`;
const svcs=s=>Array.isArray(s.svc)?s.svc.filter(x=>x&&typeof x.name==='string'&&x.name.trim()).slice(0,15):(s.services||[]).map(n=>({name:n,color:'#475569',fee:null}));
const svcNames=s=>svcs(s).map(x=>x.name);
const feeTxt=x=>x.fee==null?'':+x.fee===0?'بدون عمولة':iqd(x.fee)+' / 100 ألف';
const visible=s=>!s.hidden&&(s.cat||CAT)===CAT&&(!cfg.requireApproval||s.approved===true)&&Number.isFinite(+s.lat)&&Number.isFinite(+s.lng);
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
const svcHit=(name,key)=>{const a=nrm(name),b=nrm(key);return !!a&&!!b&&(a.includes(b)||b.includes(a))};
const myComp=()=>ls.get('myComp',[]);
const mineCount=s=>myComp().filter(k=>svcNames(s).some(n=>svcHit(n,k))).length;

// ===================== بيانات تجريبية =====================
function seedDemo(){
  const now=Date.now(),sh=DB._load('shops');
  const add=o=>{for(const k in o)if(!sh[k])sh[k]=o[k]};   // ما نمسح تعديلات الإدارة على الأمثلة
  add({
    d1:{cat:CAT,ownerId:'demo',name:'صرافة مثال ١',phone:'07700000001',lat:33.3128,lng:44.3615,svc:[{name:'توديع طلبات',color:'#ea580c',fee:0},{name:'ماستر كارد',color:'#2563eb',fee:1500},{name:'زين كاش',color:'#16a34a',fee:0}],open:'09:00',close:'21:00',mode:'auto',approved:true,createdAt:now-40*DAY},
    d2:{cat:CAT,ownerId:'demo',name:'صرافة مثال ٢',phone:'07700000002',lat:33.3225,lng:44.379,svc:[{name:'توديع توترز',color:'#16a34a',fee:0},{name:'بريد',color:'#7c3aed',fee:null},{name:'ماستر كارد',color:'#2563eb',fee:1000}],open:'10:00',close:'23:00',mode:'auto',approved:true,createdAt:now-20*DAY},
    d3:{cat:CAT,ownerId:'demo',name:'صرافة مثال ٣',phone:'07700000003',lat:33.305,lng:44.388,svc:[{name:'توديع طلبات',color:'#ea580c',fee:0},{name:'توديع توترز',color:'#16a34a',fee:0}],open:'08:00',close:'16:00',mode:'open',approved:true,createdAt:now-2*DAY}});
  // أمثلة: سعر دولار وحالة مباشرة (تتجدد كل مرة حتى تبين بالنسخة التجريبية)
  if(sh.d1&&!sh.d1.rate)Object.assign(sh.d1,{rate:{sell:145500,buy:144500,at:now-40*60000},live:{s:'ok',at:now-15*60000}});
  if(sh.d2&&!sh.d2.rate)Object.assign(sh.d2,{rate:{sell:145250,buy:144250,at:now-2*3600000},live:{s:'busy',at:now-30*60000}});
  if(sh.d3&&!sh.d3.rate)Object.assign(sh.d3,{rate:{sell:145750,buy:144750,at:now-5*3600000}});
  DB._save('shops',sh);
  const rv=DB._load('reviews');const addR=(k,o)=>{if(!rv[k])rv[k]=o};
  addR('d1_a',{shopId:'d1',uid:'a',stars:5,text:'سريعين والتوديع ما ياخذ دقيقة',name:'علي',at:now-3*3600000,approved:true});
  addR('d1_b',{shopId:'d1',uid:'b',stars:4,text:'زين بس أحيانًا زحمة العصر',name:'حسين',at:now-26*3600000,approved:true});
  addR('d2_c',{shopId:'d2',uid:'c',stars:5,text:'أرخص سعر بالمنطقة',name:'مصطفى',at:now-5*3600000,approved:true});
  DB._save('reviews',rv);
}

// ===================== الخريطة (3D) =====================
try{maplibregl.setRTLTextPlugin('lib/mapbox-gl-rtl-text.js',true)}catch(e){}
let themeMode=ls.get('nightMode',ls.get('night',false)?'night':'auto');
const calcNight=()=>themeMode==='night'||(themeMode==='auto'&&(()=>{const h=new Date().getHours();return h>=18||h<6})());
let night=calcNight(),big=ls.get('big',false),is3d=ls.get('3d',true);
document.body.classList.toggle('night',night);document.body.classList.toggle('big',big);
const city0=CITIES.find(c=>c[0]===ls.get('city','بغداد'))||CITIES[0];
const map=new maplibregl.Map({container:'map',style:STYLE.day,center:[city0[2],city0[1]],zoom:11,pitch:0,maxPitch:70,attributionControl:{compact:true}});window.__m=map;
const P3=()=>is3d?50:0;
// ألوان الخريطة الليلية: أزرق غامق مرتب بدل الرمادي الباهت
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
map.on('style.load',()=>{
  if(night)nightify();else dayify();
  addPinImages();
  const ar=window.LANG==='en'?['coalesce',['get','name:en'],['get','name_en'],['get','name:latin'],['get','name']]:window.LANG==='ku'?['coalesce',['get','name:ckb'],['get','name:ku'],['get','name:ar'],['get','name']]:['coalesce',['get','name:ar'],['get','name'],['get','name_en']];
  for(const l of map.getStyle().layers){
    if(l.type!=='symbol')continue;
    if(/^poi/.test(l.id)){map.setLayoutProperty(l.id,'visibility','none');continue}
    if(l.layout&&l.layout['text-field']&&!/shield|ref/.test(l.id)&&!JSON.stringify(l.layout['text-field']).includes('ref'))map.setLayoutProperty(l.id,'text-field',ar);
  }
  const srcs=map.getStyle().sources,src=Object.keys(srcs).find(k=>srcs[k].type==='vector');if(!src)return;POISRC=src;
  // المصارف و ATM: طبقة مخفية تقرا بيانات الخريطة، وطبقة مجمّعة نرسم بيها اللي محفوظ (تبقى بأي تكبير)
  const font=(map.getStyle().layers.find(l=>l.type==='symbol'&&Array.isArray(l.layout?.['text-font']))||{}).layout?.['text-font']||['Noto Sans Regular'];
  map.addLayer({id:'p-probe',type:'circle',source:src,'source-layer':'poi',minzoom:13,filter:['match',['get','class'],['bank','atm','fuel'],true,false],paint:{'circle-radius':1,'circle-opacity':0}});
  map.addSource('pois',{type:'geojson',data:poiGeo()});   // بدون تجميع: كل مكان شارة لحاله بأي تكبير
  const col=['match',['get','k'],'atm',POI.atm.color,'fuel',POI.fuel.color,POI.bank.color],halo=night?'#0d1a20':'#fff';
  map.addLayer({id:'pc',type:'symbol',source:'pois',filter:['has','point_count'],layout:{'icon-image':'st-'+(POI[kind]?kind:'bank'),'icon-allow-overlap':true,'icon-size':['step',['get','point_count'],0.85,10,0.95,50,1.08],
    'text-field':['get','point_count_abbreviated'],'text-font':font,'text-size':14,'text-allow-overlap':true,'text-offset':[0,-0.05]},paint:{'text-color':'#fff','text-halo-color':'rgba(0,0,0,.25)','text-halo-width':1}});
  map.addLayer({id:'pu',type:'symbol',source:'pois',filter:['!',['has','point_count']],
    layout:{'icon-image':['concat','pin-',['get','k']],'icon-anchor':'bottom','icon-allow-overlap':true,'icon-size':['interpolate',['linear'],['zoom'],6,0.3,10,0.45,13,0.66,15,0.85,17,1]},
    paint:{'icon-opacity':1,'icon-opacity-transition':{duration:350}}});
  map.addLayer({id:'pu-t',type:'symbol',source:'pois',minzoom:14.5,filter:['!',['has','point_count']],layout:{'text-field':['get','name'],'text-font':font,'text-size':12,'text-offset':[0,0.4],'text-anchor':'top','text-optional':true},
    paint:{'text-color':night?'#d6e4df':col,'text-halo-color':halo,'text-halo-width':1.5}});
  const bh=['coalesce',['get','render_height'],10],bb=['coalesce',['get','render_min_height'],0];
  const bcol=night?['interpolate',['linear'],bh,0,'#1d3138',40,'#25404a',100,'#2d4d58']:['interpolate',['linear'],bh,0,'#efe9df',30,'#e2d9cb',80,'#d4c8b5'];
  if(map.getLayer('building-3d')){map.setPaintProperty('building-3d','fill-extrusion-color',bcol);map.setPaintProperty('building-3d','fill-extrusion-opacity',0.92)}
  else map.addLayer({id:'x-bld',type:'fill-extrusion',source:src,'source-layer':'building',minzoom:14,
    paint:{'fill-extrusion-color':bcol,'fill-extrusion-height':['interpolate',['linear'],['zoom'],14,0,15,bh],'fill-extrusion-base':bb,'fill-extrusion-opacity':0.9}});
  try{map.setSky({'sky-color':night?'#08131a':'#9fd0f0','horizon-color':night?'#16303b':'#e8f4fb','fog-color':night?'#0d1a20':'#f3f6f2','sky-horizon-blend':0.6,'horizon-fog-blend':0.6,'fog-ground-blend':0.4})}catch(e){}
  try{map.setLight({anchor:'viewport',color:'#ffffff',intensity:night?0.25:0.38,position:[1.4,210,35]})}catch(e){}
  // خط من مكانك للمكان المختار + حلقة تنبض على الأرض تحته
  map.addSource('route',{type:'geojson',data:{type:'FeatureCollection',features:[]},lineMetrics:true});
  map.addLayer({id:'route-glow',type:'line',source:'route',layout:{'line-cap':'round'},paint:{'line-color':KC.sarafa,'line-width':12,'line-opacity':0.18,'line-blur':4}});
  map.addLayer({id:'route',type:'line',source:'route',layout:{'line-cap':'round'},paint:{'line-color':KC.sarafa,'line-width':4.5,'line-dasharray':[0,4,3]}});
  map.addSource('selg',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'selg',type:'circle',source:'selg',paint:{'circle-pitch-alignment':'map','circle-color':KC.sarafa,'circle-opacity':0.2,'circle-radius':20,'circle-stroke-width':2.5,'circle-stroke-color':KC.sarafa,'circle-stroke-opacity':0.6}});
  if(selPt)setRoute(selPt);
});
// ---- المصارف و ATM
const POI={bank:{name:'مصرف',plural:'مصارف',color:'#1d4ed8',near:'أقرب مصرف إلي'},atm:{name:'صراف آلي',plural:'ATM',color:'#7c3aed',near:'أقرب ATM إلي'},
  fuel:{name:'محطة وقود',plural:'محطات وقود',color:'#dc2626',near:'أقرب بنزينخانة إلي'},
  mech:{name:'مصلّح',plural:'مصلّحين',color:'#c2410c',near:'أقرب مصلّح إلي'}};
const clsK=c=>c==='atm'?'atm':c==='fuel'?'fuel':'bank';
let userPlaces=[],allPlaces=[];  // أماكن أضافها المستخدمين (تطلع للكل بعد موافقة الإدارة، وصاحبها يشوفها من أول)
const meId=()=>DEMO?(ls.get('demoUser',null)||ls.get('demoGuest',null)):(Auth.a?.currentUser?.uid||null);
function filterPlaces(){const me=meId();userPlaces=allPlaces.filter(x=>!x.hidden&&(x.approved===true||!cfg.requireApproval||(me&&x.uid===me)));dedC.key='';if(typeof map!=='undefined'&&map.getSource&&map.getSource('pois'))refreshPois()}
let POISRC=null,kind='sarafa',poiList=[],poiOpen=null;
// مخزن المصارف و ATM على الجوال: من Overpass (كل المنطقة) ومن الخريطة لما تكون مقرّبة
const PS=ls.get('poiStore',{items:{},cells:{}});
const pkey=x=>x.k+'|'+x.lat.toFixed(4)+'|'+x.lng.toFixed(4);
function addPois(arr){let n=0;for(const x of arr){if(!Number.isFinite(x.lat)||!Number.isFinite(x.lng))continue;const k=pkey(x);if(!PS.items[k]){n++}PS.items[k]={k:x.k,name:x.name,lat:+x.lat.toFixed(6),lng:+x.lng.toFixed(6)}}
  if(n){const ks=Object.keys(PS.items);if(ks.length>15000)ks.slice(0,ks.length-15000).forEach(k=>delete PS.items[k]);ls.set('poiStore',PS);refreshPois()}return n}
function allPois(){const key=kind+'|'+Object.keys(PS.items).length+'|'+hiddenPoi.size+'|'+userPlaces.map(x=>x._id+(x.approved?1:0)).join(',');if(dedC.key===key)return dedC.val;
  const raw=[...userPlaces.map(x=>({k:x.cat,name:x.name,lat:+x.lat,lng:+x.lng,u:x._id,pend:x.approved!==true,ph:x.phone||''})),...Object.values(PS.items).filter(x=>!hiddenPoi.has(placeKey(x)))].filter(x=>x.k===kind&&Number.isFinite(x.lat)&&Number.isFinite(x.lng));
  dedC={key,val:dedupe(raw)};return dedC.val}
// ---- دمج المكررات: نفس المحطة أو المصرف مسجل كم مرة (نقطة وبناية، أو اسمين متشابهين)
const STOPW=/بهنزينخانهي|بنزينخانهي|ويستكهي|سووتهمهني|سوتهمهني|اويل|ويل|اوءيل|نهوت|محطه|وقود|تعبءه|تعبئه|لتعبئه|بانزين|بنزين|بانزينخانا|بنزينخانه|خانه|مصرف|بنك|فرع|صراف|الي|منفذ|مكتب|اهلي|gas|station|fuel|petrol|bank|atm|branch|the|of/g;
const nm2=t=>String(t||'').toLowerCase().replace(/[\u064B-\u0652\u0640\u200c]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[گک]/g,'ك').replace(/ی/g,'ي')
  .replace(/ە/g,'ه').replace(/ێ/g,'ي').replace(/ۆ/g,'و').replace(/ڵ/g,'ل').replace(/ڕ/g,'ر').replace(/ئ/g,'ء').replace(/پ/g,'ب').replace(/(^|\s)ال/g,'$1').replace(STOPW,' ')
  .split(/[\s\-_,،.()0-9٠-٩]+/).filter(w=>w.length>=3);
const simName=(x,y)=>{const a=nm2(x.name),b=nm2(y.name);if(!x.name||!y.name||!a.length||!b.length||x.name===POI[x.k]?.name||y.name===POI[y.k]?.name)return true;
  const A=a.join(''),B=b.join('');return a.some(w=>b.includes(w))||A.includes(B)||B.includes(A)};
const DUP={fuel:[0.12,0.04],bank:[0.05,0],atm:[0.025,0]};   // كم: (أسماء متشابهة، أي اسم)
const arName=n=>/[\u0600-\u06FF]/.test(n||'');
function dedupe(list){
  const keep=[],grid=new Map();
  for(const x of list){const[sim,any]=DUP[x.k]||[0.03,0],gx=Math.floor(x.lat/0.002),gy=Math.floor(x.lng/0.002);let hit=-1;
    for(let i=-1;i<=1&&hit<0;i++)for(let j=-1;j<=1&&hit<0;j++)for(const idx of grid.get((gx+i)+','+(gy+j))||[]){const y=keep[idx],d=dist([x.lng,x.lat],[y.lng,y.lat]);
      if(d<any||(d<sim&&simName(x,y))){hit=idx;break}}
    if(hit<0){const k=gx+','+gy;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(keep.length);keep.push(x)}
    else{const y=keep[hit];
      // نخلي: اللي أضافه مستخدم، وبعده الاسم العربي، وبعده الاسم الأطول
      const better=y.u?false:x.u?true:arName(x.name)!==arName(y.name)?arName(x.name):(x.name||'').length>(y.name||'').length;
      if(better)keep[hit]=x}}
  return keep;
}
let dedC={key:'',val:[]};
const poiGeo=()=>({type:'FeatureCollection',features:allPois().map(x=>({type:'Feature',properties:{k:x.k,name:x.name,u:x.u||'',id:placeKey(x)},geometry:{type:'Point',coordinates:[x.lng,x.lat]}}))});
function refreshPois(){const src=map.getSource('pois');if(src&&map.getLayer('pu')){map.setPaintProperty('pu','icon-opacity',0);setTimeout(dimPois,60)}if(src)src.setData(kind==='sarafa'?{type:'FeatureCollection',features:[]}:poiGeo());if(kind!=='sarafa')loadPoi()}
// من بيانات الخريطة (لما تكون مقرّبة)
function harvest(){if(!POISRC||map.getZoom()<13)return;let f=[];try{f=map.querySourceFeatures(POISRC,{sourceLayer:'poi',filter:['match',['get','class'],['bank','atm','fuel'],true,false]})}catch(e){}
  addPois(f.filter(x=>x.geometry?.type==='Point').map(x=>{const c=x.geometry.coordinates,pr=x.properties||{},k=clsK(pr.class);return{k,name:pr['name:ar']||pr.name||POI[k].name,lng:+c[0],lat:+c[1]}}))}
// من Overpass: كل المصارف و ATM حوالي 10 كم، مرة وحدة كل أسبوع لكل منطقة
const OVP=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
let ovBusy=false;
async function fetchArea(){
  if(ovBusy)return;const[lng,lat]=origin(),cell='v2_'+(Math.floor(lat*10)/10).toFixed(1)+'_'+(Math.floor(lng*10)/10).toFixed(1);
  if(PS.cells[cell]&&Date.now()-PS.cells[cell]<7*DAY)return;ovBusy=true;
  const b=[lat-0.09,lng-0.11,lat+0.09,lng+0.11].map(v=>v.toFixed(4)).join(',');
  const q=`[out:json][timeout:25];(nwr["amenity"="bank"](${b});nwr["amenity"="atm"](${b});nwr["amenity"="fuel"](${b}););out center tags 3000;`;
  for(const u of OVP){try{const r=await fetch(u,{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded'}});if(!r.ok)continue;
    const j=await r.json();addPois((j.elements||[]).map(e=>{const t=e.tags||{},k=clsK(t.amenity);return{k,name:t['name:ar']||t.name||t.operator||POI[k].name,lat:+(e.lat??e.center?.lat),lng:+(e.lon??e.center?.lon)}}));
    PS.cells[cell]=Date.now();ls.set('poiStore',PS);break}catch(e){}}
  ovBusy=false;if(mode==='guest'&&kind!=='sarafa')loadPoi();
}
function loadPoi(){
  if(kind==='sarafa')return;const o=origin();
  poiList=allPois().map(x=>({...x,km:dist(o,[x.lng,x.lat])})).sort((a,b)=>a.km-b.km).slice(0,200);
  renderGuest();
}
map.on('idle',()=>{if(mode==='guest'){harvest();if(kind!=='sarafa')loadPoi()}});
// بيانات جاهزة داخل التطبيق: محطات الوقود والمصارف و ATM لـ18 مدينة عراقية من OpenStreetMap، تنحمل مرة وحدة
const BUILTIN={v:3,files:['data/places-iraq.json']};
(async()=>{if(ls.get('builtinV',0)>=BUILTIN.v)return;
  PS.items={};PS.cells={};   // نسخة جديدة من البيانات: نبدي من جديد
  for(const f of BUILTIN.files){try{const r=await fetch(f);if(r.ok)addPois((await r.json()).map(x=>({...x,name:x.name||POI[x.k]?.name||''})))}catch(e){}}
  ls.set('builtinV',BUILTIN.v)})();
map.on('click','pu',e=>{const f=e.features[0];if(f)openPoi({k:f.properties.k,name:f.properties.name,u:f.properties.u||'',lng:f.geometry.coordinates[0],lat:f.geometry.coordinates[1]})});
map.on('click','pc',e=>{const f=e.features[0];if(!f)return;map.getSource('pois').getClusterExpansionZoom(f.properties.cluster_id).then(z=>map.easeTo({center:f.geometry.coordinates,zoom:z+0.5})).catch(()=>map.easeTo({center:f.geometry.coordinates,zoom:map.getZoom()+2}))});
function setKind(k){
  kind=k;$('gKind').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.k===k));paintKind(k);selectPlace(null);
  if(map.getLayer('pc'))map.setLayoutProperty('pc','icon-image','st-'+(POI[k]?k:'bank'));
  refreshPois();if(k!=='sarafa')fetchArea();
  const sar=k==='sarafa';$('gAddPl').hidden=sar;if(!sar)$('gAddPl').lastChild.textContent=ADDTXT[k].btn;$('gBest').hidden=!sar;$('gFilter').hidden=!sar;$('gNear').hidden=sar;
  if(!sar){$('gNearT').textContent=POI[k].near;$('gNear').style.setProperty('--c',POI[k].color);setTimeout(loadPoi,300)}
  $('gSearch').placeholder=sar?'ابحث باسم الصرافة أو الخدمة':'ابحث باسم '+POI[k].name;
  renderGuest(true);requestAnimationFrame(measureSheet);
}
function openPoi(x){
  if(openId)closeDetail();poiOpen=x;pushRecent({k:x.k,name:x.name,lat:+x.lat,lng:+x.lng,u:x.u||''});$('guest').hidden=true;$('settings').hidden=true;$('detail').hidden=false;$('detail').scrollTop=0;updateCards();
  const km=dist(origin(),[x.lng,x.lat]),P=POI[x.k];document.documentElement.style.setProperty('--kc',KC[x.k]);
  $('dBody').innerHTML=`<div class="dhead"><span class="ico">${ic(KI[x.k],28)}</span><div><h3>${esc(x.name)}</h3><span class="kbadge" style="--c:${P.color}">${P.name}</span></div></div>
  ${bigNums(km)}
  <div class="acts ${x.ph?'two':'one'}"><button class="p" id="dGo">${ic('nav',22,2.4)}وديني</button>${x.ph?`<a href="tel:${esc(x.ph)}">${ic('phone',20)}اتصال</a>`:''}</div>
  ${minorHTML(placeKey(x))}
  <p class="hint" style="margin:8px 0 0">${x.u?'أضافه واحد من مستخدمي التطبيق.':'المعلومات من خرائط OpenStreetMap، وممكن الدوام أو المكان يكون تغيّر.'}</p>`;
  $('dBody').querySelectorAll('[data-to]').forEach(countUp);selectPlace(x);bindMinor({t:x.u?'place':'poi',id:x.u||'',key:placeKey(x),name:x.name,k:x.k,lat:+x.lat,lng:+x.lng});
  requestAnimationFrame(()=>{padFor($('detail'));map.flyTo({center:[x.lng,x.lat],zoom:17,pitch:is3d?60:0,bearing:is3d?-25:0,duration:1400,essential:true})});
}
let mapErr=0;map.on('error',()=>{if(++mapErr===3)toast('الخريطة تحتاج إنترنت')});
$('btn3d').classList.toggle('on',is3d);
$('btn3d').onclick=()=>{is3d=!is3d;ls.set('3d',is3d);$('btn3d').classList.toggle('on',is3d);map.easeTo({pitch:P3(),duration:700})};
$('compass').onclick=()=>map.easeTo({bearing:0,duration:600});
map.on('rotate',()=>{$('compass').querySelector('svg').style.transform=`rotate(${-map.getBearing()}deg)`});
function pinPad(on){if(!on)return map.setPadding({top:0,bottom:0,left:0,right:0});
  const Hh=map.getContainer().clientHeight,r=$('cross').getBoundingClientRect();map.setPadding({top:0,left:0,right:0,bottom:Math.max(0,Hh-2*r.bottom)})}
function padFor(el,top=150){const Hh=map.getContainer().clientHeight;map.setPadding({top,left:0,right:0,bottom:Math.max(0,Math.min(el.offsetHeight,Hh-top-260))})}
const markers=[],seen=new Set(),mkById={};
const clearMarkers=()=>{while(markers.length)markers.pop().remove();for(const k in mkById)delete mkById[k]};
function shopMarker(s,onClick,i=0){
  const el=document.createElement('div'),inner=document.createElement('div');
  const dc=svcs(s).slice(0,4).map(x=>`<s style="background:${okColor(x.color)}"></s>`).join('');
  const o=status(s).open,key=s._id||'new';
  inner.className='mk'+(o===true?' live':'')+(seen.has(key)?'':' drop')+(s._id&&s._id===openId?' sel':'');inner.style.setProperty('--d',Math.min(i,12)*0.06+'s');seen.add(key);
  inner.innerHTML=`<span class="ring"></span><div class="pin${o===false?' off':''}"><i>${ic('sarafa',22,2.3)}</i><s></s></div>${dc?`<div class="dots">${dc}</div>`:''}`;
  el.appendChild(inner);
  if(onClick){el.style.cursor='pointer';el.addEventListener('click',e=>{e.stopPropagation();onClick()})}
  const m=new maplibregl.Marker({element:el,anchor:'bottom',offset:[0,-9],pitchAlignment:'viewport',rotationAlignment:'viewport'}).setLngLat([+s.lng,+s.lat]).addTo(map);
  markers.push(m);if(s._id)mkById[s._id]=inner;return m;
}
const selMarker=id=>{for(const[k,el]of Object.entries(mkById))el.classList.toggle('sel',k===id)};
let me=null,meLL=null;
function locate(zoom,cb){
  if(!navigator.geolocation)return toast('الجهاز ما يدعم تحديد الموقع');
  navigator.geolocation.getCurrentPosition(p=>{
    meLL=[p.coords.longitude,p.coords.latitude];
    if(!me){me=new maplibregl.Marker({element:meEl(),rotationAlignment:'map',pitchAlignment:'map'})}startWatch();
    me.setLngLat(meLL).addTo(map);
    // المدينة تتحدد وحدها من موقعك
    {let bc=null,bd=1e9;for(const c of CITIES){const d=dist(meLL,[c[2],c[1]]);if(d<bd){bd=d;bc=c}}if(bc&&bd<80){ls.set('city',bc[0]);if(mode==='guest')$('barTitle').textContent=bc[0]}}
    if(zoom)map.flyTo({center:meLL,zoom,speed:1.6});cb?.();
  },()=>toast('شغّل الموقع (GPS) من إعدادات الجوال'),{enableHighAccuracy:true,timeout:15000});
}
const origin=()=>meLL||(()=>{const c=map.getCenter();return[c.lng,c.lat]})();

// ===================== التنقل بين الشاشات =====================
let mode=null,subs=[],openId=null,cur=null;
const unsub=()=>{subs.forEach(f=>{try{f()}catch(e){}});subs=[]};
const SHEETS=['oHome','oStep1','oStep2','guest','detail','settings','addPl'];
function show(id){['start','auth','about','admin'].forEach(s=>$(s).hidden=s!==id)}
function setMode(m){
  mode=m;show(m?null:'start');unsub();clearMarkers();openId=null;
  SHEETS.forEach(id=>$(id).hidden=true);$('cross').hidden=true;
  $('bar').hidden=!m;$('setBtn').hidden=m!=='guest';$('mapctl').hidden=!m;$('whereBtn').hidden=m!=='guest';$('repBtn').hidden=m!=='guest';if(RT.on||RT.dest)endRoute();
  $('barTitle').textContent=m==='guest'?ls.get('city','بغداد'):'صرافتي';
  map.setPadding({top:0,bottom:0,left:0,right:0});
  if(m==='guest')enterGuest();
  if(m==='owner')enterOwner();
}
$('back').onclick=async()=>{if(mode==='owner'){await Auth.signOut();toast('تم تسجيل الخروج')}setMode(null)};
$('locBtn').onclick=()=>locate(mode==='guest'?15:18,()=>mode==='guest'&&renderGuest());
// الزبون: حساب أو زائر. صاحب المحل: لازم حساب
let authRole='owner';
function openAuth(role){authRole=role;const c=role==='customer';
  $('authTitle').textContent=c?'حساب زبون':'أصحاب المحلات';
  $('authSub').textContent=c?'سوّ حساب حتى تنحفظ إعداداتك والأماكن اللي تضيفها، أو ادخل كزائر':'حط محلك على الخريطة حتى يلكاه الزبائن';
  $('aName').placeholder=c?'اسمك':'اسم الصرافة';$('aName').autocomplete=c?'name':'organization';
  $('aGuest').hidden=!c;$('aCodeBtn').hidden=c;if(!$('codeForm').hidden)$('aCodeBtn').click();$('aErr').textContent='';show('auth')}
$('goGuest').onclick=()=>Auth.uid()||ls.get('asGuest',false)?setMode('guest'):openAuth('customer');
$('goOwner').onclick=()=>Auth.uid()?setMode('owner'):openAuth('owner');
$('aGuest').onclick=()=>{ls.set('asGuest',true);setMode('guest')};
$('goAbout').onclick=()=>openAbout(true);
$('aBack').onclick=()=>show('start');
function modal(html){$('mBody').innerHTML=html;$('modal').hidden=false}
$('mClose').onclick=()=>$('modal').hidden=true;
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')$('modal').hidden=true});

// ===================== التسجيل =====================
let authTab='up';
$('authTabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;authTab=b.dataset.t;
  $('authTabs').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
  $('aName').hidden=authTab!=='up';$('aSubmit').textContent=authTab==='up'?'إنشاء الحساب':'دخول';$('aErr').textContent='';
  $('aPass').autocomplete=authTab==='up'?'new-password':'current-password'};
$('aCodeBtn').onclick=()=>{const on=$('codeForm').hidden;$('codeForm').hidden=!on;$('authForm').hidden=on;$('authTabs').hidden=on;
  $('aCodeBtn').textContent=on?'رجوع لتسجيل الدخول':'نسيت كلمة السر؟ عندي كود من الإدارة'};
$('codeForm').addEventListener('submit',async e=>{
  e.preventDefault();$('cErr').textContent='';const phone=normPhone($('cPhone').value),code=$('cCode').value.trim().toUpperCase();
  if(phone.length<10)return $('cErr').textContent='اكتب رقم هاتف صحيح';
  $('cSubmit').disabled=true;
  try{await Auth.claim(phone,code,$('cPass').value);$('cPass').value='';$('cCode').value='';toast('تم ✓ هسه تكدر تدير صرافتك');$('aCodeBtn').click();setMode('owner')}
  catch(err){$('cErr').textContent=authMsg(err)}
  $('cSubmit').disabled=false;
});
$('authForm').addEventListener('submit',async e=>{
  e.preventDefault();$('aErr').textContent='';
  const phone=normPhone($('aPhone').value);
  if(phone.length<10)return $('aErr').textContent='اكتب رقم هاتف صحيح';
  $('aSubmit').disabled=true;
  try{
    const nm=$('aName').value.trim().slice(0,60);
    if(authTab==='up'){if(authRole==='customer'&&!nm){$('aSubmit').disabled=false;return $('aErr').textContent='اكتب اسمك'}
      await Auth.signUp(phone,$('aPass').value);if(authRole==='owner')ls.set('pendingShop',{name:nm,phone});
      await DB.set('users',Auth.uid(),{name:authRole==='customer'?nm:'',phone,role:authRole,createdAt:Date.now()}).catch(()=>{})}
    else await Auth.signIn(phone,$('aPass').value);
    $('aPass').value='';ls.set('asGuest',false);loadMe();
    if(authRole==='customer'){toast(authTab==='up'?'هلا '+nm+' ✓ انسوى حسابك':'هلا بيك ✓');setMode('guest')}else setMode('owner');
  }catch(err){$('aErr').textContent=authMsg(err)}
  $('aSubmit').disabled=false;
});

// ===================== صاحب المحل =====================
let myShop=null,picked=null,edit=null,isAdm=false;   // edit: المدير يضيف أو يعدل صرافة غيره
const tgt=()=>edit?edit.shop:myShop;
async function enterOwner(){
  const uid=Auth.uid();if(!uid)return setMode(null);
  Auth.isAdmin().then(a=>{$('hAdmin').hidden=!a;isAdm=a;$('s1Admin').hidden=!a||!!edit});
  subs.push(DB.watch('shops',{where:[['ownerId','==',uid]]},rows=>{myShop=rows.find(r=>r._id===uid)||rows[0]||null;if(cur==='home'&&myShop&&!edit)drawHome()}));
  try{const r=await DB.query('shops',{where:[['ownerId','==',uid]]});myShop=r.find(x=>x._id===uid)||r[0]||null}catch(e){toast('تأكد من الإنترنت')}
  if(mode!=='owner')return;
  if(myShop)step('home');else{step(1);locate(18)}
}
function step(n){
  cur=n;['oHome','oStep1','oStep2'].forEach(id=>$(id).hidden=true);$('cross').hidden=n!==1;clearMarkers();
  $('oStep1').querySelector('h3').textContent=edit?'وين الصرافة؟':'وين صرافتك؟';
  $('s1Admin').hidden=!isAdm||!!edit;
  if(n===1){$('oStep1').hidden=false;pinPad(true);const T=tgt();const at=picked||(T&&[T.lng,T.lat]);map.jumpTo({...(at?{center:at}:{}),zoom:Math.max(map.getZoom(),17),pitch:0,bearing:0});return}
  const sheet=$(n==='home'?'oHome':'oStep2');sheet.hidden=false;sheet.scrollTop=0;
  if(n==='home'){picked=null;drawHome()}
  const T=tgt(),at=picked||(T&&{lat:T.lat,lng:T.lng});if(!at)return;
  shopMarker({lat:at.lat,lng:at.lng,svc:n===2?svcDraft:svcs(T||{})},null);
  padFor(sheet,0);map.easeTo({center:[at.lng,at.lat],zoom:Math.max(map.getZoom(),16),pitch:P3(),duration:300});
}
function drawHome(){
  const s=myShop;if(!s)return;
  $('hName').textContent=s.name;
  $('hPending').hidden=!(cfg.requireApproval&&s.approved!==true);
  $('hMode').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.m===(s.mode||'auto')));
  const st=status(s),hs=$('hState');hs.className='hero2 '+(st.open?'':st.cls==='w'?'w':'c');
  hs.innerHTML=`<span class="big"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4">${st.open?'<path d="M5 12l5 5 9-10"/>':'<path d="M6 6l12 12M18 6L6 18"/>'}</svg></span>
    <span><b>${esc(st.label||'حدد الدوام')}</b><span>هيج تطلع صرافتك للزبائن هسه${hoursTxt(s)&&hoursTxt(s)!==st.label?' · '+esc(hoursTxt(s)):''}</span></span>`;
  drawStats();
  {const L=s.locks||{},names={name:'الاسم',phone:'الرقم',location:'المكان',services:'الخدمات',hours:'الدوام',rate:'سعر الدولار',live:'«وضعك هسه»'},on=Object.keys(names).filter(k=>L[k]);
   $('hLock').hidden=!on.length&&!s.adminNote;$('hLock').innerHTML=(on.length?`🔒 الإدارة قفلت: ${on.map(k=>names[k]).join('، ')}`:'')+(s.adminNote?`<div class="anote">💬 ${esc(s.adminNote)}</div>`:'');
   $('hMove').hidden=!!L.location;$('hMode').classList.toggle('locked',!!L.hours);$('hLive').parentElement&&($('hLive').hidden=!!L.live,$('hLiveT').hidden=!!L.live,$('hLive').previousElementSibling.hidden=!!L.live)}
  $('hRate').hidden=cfg.dollar!==true||!!s.locks?.rate;
  {const l=liveOf(s);$('hLive').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.l===l));$('hLiveT').textContent=l?'تحدّثت '+relT(s.live.at)+' · تختفي بعد 3 ساعات':'اضغط وحدة حتى يعرف الزبون وضعك هسه';
   $('rSell').value=s.rate?.sell||'';$('rBuy').value=s.rate?.buy||'';$('rateT').textContent=rateOk(s)?'تحدّث '+relT(s.rate.at)+' · يختفي بعد 24 ساعة':'حدّثه كل يوم حتى تطلع بقائمة «أرخص دولار»'}
  $('hSvc').innerHTML=svcs(s).length?svcs(s).map(x=>`<div class="dep"${cst(x.color)}><span>${esc(x.name)}</span>${feeTxt(x)?`<b>${esc(feeTxt(x))}</b>`:''}</div>`).join(''):'<p class="hint" style="grid-column:1/-1">ما ضفت خدمات بعد. اضغط «تعديل البيانات».</p>';
}
$('hLive').onclick=async e=>{const b=e.target.closest('[data-l]');const s=myShop;if(!b||!s)return;const was=liveOf(s)===b.dataset.l;s.live=was?{s:'',at:0}:{s:b.dataset.l,at:Date.now()};drawHome();
  try{await DB.update('shops',s._id,{live:s.live,updated:Date.now()});toast(was?'انشالت الحالة':'تحدّثت ✓ الزبائن يشوفونها هسه')}catch(err){toast(errMsg(err))}};
$('rateSave').onclick=async()=>{const s=myShop;if(!s)return;const sell=Math.round(+$('rSell').value),buy=Math.round(+$('rBuy').value)||0;if(!(sell>1000&&sell<1000000))return toast('اكتب سعر البيع لكل 100 دولار، مثلاً 145500');
  s.rate={sell,buy,at:Date.now()};try{await DB.update('shops',s._id,{rate:s.rate,updated:Date.now()});drawHome();toast('تحدّث السعر ✓')}catch(err){toast(errMsg(err))}};
$('hMode').onclick=async e=>{const b=e.target.closest('button');const s=myShop;if(s?.locks?.hours)return toast('الإدارة قفلت الدوام');if(!b||!s||b.dataset.m===(s.mode||'auto'))return;
  const old=s.mode;s.mode=b.dataset.m;drawHome();
  try{await DB.update('shops',s._id,{mode:s.mode,updated:Date.now()});toast({auto:'صرافتك تفتح وتسد حسب الدوام',open:'صرافتك مفتوحة هسه ✓',closed:'صرافتك مسكّرة هسه'}[s.mode])}
  catch(err){s.mode=old;drawHome();toast(errMsg(err))}};
$('hEdit').onclick=()=>{fillForm(myShop);step(2)};
$('hMove').onclick=()=>step(1);
function startAdminEdit(shop){edit={id:shop?shop._id:'a'+Date.now().toString(36),shop:shop||null};picked=null;delete $('oStep2').dataset.filled;$('admin').hidden=true;
  if(shop){fillForm(shop);step(2)}else{step(1)}}
function doneAdminEdit(){edit=null;picked=null;delete $('oStep2').dataset.filled;if(myShop)step('home');else{['oHome','oStep1','oStep2'].forEach(id=>$(id).hidden=true);$('cross').hidden=true}openAdmin()}
$('hAdmin').onclick=()=>openAdmin();
$('s1Admin').onclick=()=>openAdmin();
// ---- محرر الخدمات
let svcDraft=[],svcEdit=-1,svcColorPick=PALETTE[0];
function drawSvcList(){
  $('sSvcList').innerHTML=svcDraft.length?svcDraft.map((x,i)=>`<div class="svcrow"${cst(x.color)}><i></i><span class="t"><b>${esc(x.name)}</b>${feeTxt(x)?`<small>${esc(feeTxt(x))}</small>`:''}</span>
    <button type="button" data-se="${i}">تعديل</button><button type="button" class="r" data-sd="${i}">حذف</button></div>`).join(''):'<p class="hint">ما ضفت خدمات بعد. اضغط «+ إضافة خدمة».</p>';
  $('sSvcAdd').hidden=svcEdit!==-1||svcDraft.length>=15;
}
function openSvcForm(i){svcEdit=i;const x=svcDraft[i]||{name:'',color:PALETTE[svcDraft.length%PALETTE.length],fee:null};
  $('svName').value=x.name;$('svFee').value=x.fee==null?'':x.fee;svcColorPick=okColor(x.color);drawPalette();
  $('svForm').hidden=false;$('svTitle').textContent=svcDraft[i]?'تعديل الخدمة':'خدمة جديدة';$('svOk').textContent=svcDraft[i]?'حفظ التعديل':'إضافة';drawSvcList();setTimeout(()=>$('svName').focus(),50)}
function drawPalette(){$('svColors').innerHTML=PALETTE.map(c=>`<button type="button" data-c="${c}" class="${c===svcColorPick?'on':''}" style="background:${c}" aria-label="لون"></button>`).join('')}
function closeSvcForm(){svcEdit=-1;$('svForm').hidden=true;drawSvcList()}
$('sSvcAdd').onclick=()=>openSvcForm(svcDraft.length);
$('svColors').onclick=e=>{const b=e.target.closest('[data-c]');if(b){svcColorPick=b.dataset.c;drawPalette()}};
$('svCancel').onclick=closeSvcForm;
$('svOk').onclick=()=>{const n=$('svName').value.trim().replace(/\s+/g,' ').slice(0,30);if(!n)return toast('اكتب اسم الخدمة');
  if(svcDraft.some((x,j)=>j!==svcEdit&&x.name===n))return toast('هذي الخدمة موجودة');
  const f=$('svFee').value.trim();svcDraft[svcEdit]={name:n,color:svcColorPick,fee:f===''?null:Math.max(0,parseInt(f,10)||0)};
  closeSvcForm();toast('انضافت ✓ لا تنسى تضغط حفظ')};
$('sSvcList').onclick=e=>{const t=e.target;if(t.dataset.se!=null)openSvcForm(+t.dataset.se);if(t.dataset.sd!=null){svcDraft.splice(+t.dataset.sd,1);drawSvcList()}};
let weekDraft={};
function fillForm(s){
  const p=edit?{}:(ls.get('pendingShop',null)||{});
  $('sName').value=s?.name||p.name||'';$('sPhone').value=s?.phone||p.phone||'';$('sNear').value=s?.near||'';
  {const L=(!edit&&s?.locks)||{};$('sName').disabled=!!L.name;$('sPhone').disabled=!!L.phone;$('sOpen').disabled=$('sClose').disabled=!!L.hours;$('sWeekBox').hidden=!!L.hours;$('sSvcAdd').hidden=!!L.services;$('sSvcList').classList.toggle('locked',!!L.services);$('editLoc').hidden=!!L.location}
  $('sOpen').value=s?.open||'09:00';$('sClose').value=s?.close||'22:00';weekDraft=JSON.parse(JSON.stringify(s?.week||{}));weekEditor($('sWeek'),weekDraft,()=>({open:$('sOpen').value,close:$('sClose').value}));$('sWeekBox').open=hasWeek({week:weekDraft});
  svcDraft=s?svcs(s).map(x=>({...x})):[];svcEdit=-1;$('svForm').hidden=true;drawSvcList();$('delShop').hidden=!s;
}
$('confirmLoc').onclick=()=>{picked=map.getCenter();if(!$('oStep2').dataset.filled){fillForm(tgt())}step(2)};
$('editLoc').onclick=()=>{$('oStep2').dataset.filled='1';step(1)};
$('oStep2').addEventListener('submit',async e=>{
  e.preventDefault();delete $('oStep2').dataset.filled;
  const uid=Auth.uid(),T=tgt(),at=picked||(T&&{lat:T.lat,lng:T.lng});if(!at)return step(1);
  if(svcEdit!==-1)$('svOk').click();
  const id=edit?edit.id:(myShop?myShop._id:uid);
  const d={...(T||{mode:'auto',createdAt:Date.now()}),cat:CAT,ownerId:edit?(T?.ownerId||uid):uid,...(edit&&!T?{approved:true,byAdmin:true}:{}),
    name:$('sName').value.trim().slice(0,79),phone:normPhone($('sPhone').value),near:$('sNear').value.trim().slice(0,80),
    open:$('sOpen').value||'',close:$('sClose').value||'',week:cleanWeek(weekDraft),
    svc:svcDraft.map(x=>({name:x.name,color:okColor(x.color),fee:x.fee??null})),services:svcDraft.map(x=>x.name),
    lat:+(+at.lat).toFixed(6),lng:+(+at.lng).toFixed(6),updated:Date.now()};
  delete d._id;if(!T&&!edit)for(const k of['approved','hidden'])delete d[k];
  {const L=(!edit&&T?.locks)||{};const keep=f=>{for(const k of f){if(T&&k in T)d[k]=T[k];else delete d[k]}};if(L.name)keep(['name']);if(L.phone)keep(['phone']);if(L.services)keep(['svc','services']);if(L.hours)keep(['open','close','week','mode']);if(L.location)keep(['lat','lng'])}
  $('sSave').disabled=true;
  try{await DB.set('shops',id,d);
    if(edit){toast('انحفظت الصرافة ✓');doneAdminEdit()}
    else{myShop={...d,_id:id};ls.set('pendingShop',null);toast('انحفظت صرافتك ✓ هسه تطلع للزبائن');step('home')}}
  catch(err){toast(errMsg(err))}
  $('sSave').disabled=false;
});
let delSure=false;
$('delShop').onclick=async()=>{
  if(!delSure){delSure=true;$('delShop').textContent='متأكد؟ اضغط مرة ثانية للحذف';setTimeout(()=>{delSure=false;$('delShop').textContent='حذف صرافتي من الخريطة'},4000);return}
  try{await DB.del('shops',(tgt()||{})._id);toast('انحذفت');delSure=false;$('delShop').textContent='حذف الصرافة من الخريطة';if(edit)return doneAdminEdit();myShop=null;picked=null;step(1)}
  catch(e){toast(errMsg(e))}
};

// ===================== السائق =====================
let shops=[],filter=null,search='',firstList=true;
function allSvc(){const m=new Map();for(const s of shops)for(const x of svcs(s)){const k=x.name.trim();const e=m.get(k)||{name:k,n:0,c:{}};e.n++;e.c[x.color]=(e.c[x.color]||0)+1;m.set(k,e)}
  return[...m.values()].sort((a,b)=>b.n-a.n).map(e=>({name:e.name,color:Object.entries(e.c).sort((a,b)=>b[1]-a[1])[0][0]}))}
const svcColor=name=>allSvc().find(x=>x.name===name)?.color;
// «وديني»: قوقل ماب، ويز، أو أي تطبيق خرائط ثاني بالجوال
const NAVS={g:['قوقل ماب',s=>`https://www.google.com/maps/dir/?api=1&destination=${+s.lat},${+s.lng}`],
  w:['ويز',s=>`https://waze.com/ul?ll=${+s.lat},${+s.lng}&navigate=yes`],
  o:['تطبيق خرائط ثاني',s=>`geo:${+s.lat},${+s.lng}?q=${+s.lat},${+s.lng}(${encodeURIComponent(s.name||'صرافة')})`]};
function openUrl(u){const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove()}
function goTo(s,ext){
  const pref=ls.get('nav','ask');if(pref==='a'&&!ext)return startRoute(s);if(NAVS[pref])return openUrl(NAVS[pref][1](s));
  modal(`<h3>وديني بـ</h3>${ext?'':`<button class="navin" id="navIn"><span class="ni">${ic('nav',22,2.4)}</span><span><b>داخل التطبيق</b><small>اتجاهات بالصوت خطوة بخطوة</small></span></button>`}<div class="navs">${Object.entries(NAVS).map(([k,[n,f]])=>`<a class="navopt" data-k="${k}" href="${esc(f(s))}" target="_blank" rel="noopener"><span class="ni ni-${k}">${ic({g:'gmap',w:'waze',o:'map'}[k],22)}</span><b>${n}</b></a>`).join('')}</div>
  <label class="chk" style="justify-content:center"><input type="checkbox" id="navRem"> تذكّر اختياري وما تسألني مرة ثانية</label>`);
  if($('navIn'))$('navIn').onclick=()=>{if($('navRem').checked)ls.set('nav','a');$('modal').hidden=true;startRoute(s)};
  $('mBody').querySelector('.navs').onclick=e=>{const a=e.target.closest('.navopt');if(!a)return;if($('navRem').checked)ls.set('nav',a.dataset.k);setTimeout(()=>$('modal').hidden=true,300)};
}
const F={OPEN:'مفتوح هسه',MINE:'شغلي',FAV:'المفضلة ♥',CHEAP:'أرخص دولار 💵',LIVE:'يقبل توديع هسه'};
function enterGuest(){
  $('guest').hidden=false;setSheet('peek');firstList=true;{const f=['sarafa','bank','atm','fuel','mech'].find(k=>cfg.tabs?.[k]!==false)||'sarafa';kind=f;setTimeout(()=>{setKind(f);applyCfg()},0)}
  $('gList').innerHTML=skels(3);
  subs.push(DB.watch('shops',{},r=>{shops=r.filter(visible);renderGuest();if(openId)drawDetail()}));
  filterPlaces();
  setTimeout(()=>{if(mode==='guest'&&!meLL)map.flyTo({center:map.getCenter(),zoom:14,pitch:P3(),bearing:-12,duration:2200,curve:1.6})},300);
  locate(0,()=>{map.flyTo({center:meLL,zoom:14.6,pitch:P3(),bearing:-12,duration:2400,curve:1.6});renderGuest()});
}
$('gSearch').addEventListener('input',()=>{search=$('gSearch').value.trim();renderGuest(true)});
$('gSearch').addEventListener('focus',()=>setSheet('full'));
$('gFilter').onclick=e=>{const b=e.target.closest('button');if(!b)return;filter=b.dataset.s||null;renderGuest(true)};
function passFilter(s){if(!filter)return true;if(filter===F.CHEAP)return rateOk(s);if(filter===F.LIVE)return liveOf(s)==='ok';if(filter===F.FAV)return isFav('s:'+s._id);if(filter===F.OPEN)return status(s).open===true;if(filter===F.MINE)return mineCount(s)>0;return svcNames(s).includes(filter)}
function listShops(){
  const q=nrm(search),o=origin(),mc=myComp().length;
  return shops.filter(s=>passFilter(s)&&(!q||nrm([s.name,...svcNames(s)].join(' ')).includes(q)))
    .map(s=>({...s,km:dist(o,[+s.lng,+s.lat])})).sort((a,b)=>filter===F.CHEAP?(+a.rate.sell-+b.rate.sell)||a.km-b.km:(mc?(mineCount(b)>0)-(mineCount(a)>0):0)||a.km-b.km);
}
function renderGuest(anim){
  if(mode!=='guest')return;
  if(kind!=='sarafa'){
    clearMarkers();const P=POI[kind],q=nrm(search),l=poiList.filter(x=>!q||nrm(x.name).includes(q));
    $('gNearS').textContent=l.length?`${l[0].name} · ${fmtKm(l[0].km).join(' ')}`:(ovBusy?'جاري التحميل…':'قرّب الخريطة على منطقتك');
    $('gHead').textContent=l.length?`${P.plural} قريبة (${l.length})`:'';
    $('gList').innerHTML=recentHTML()+(l.length?l.slice(0,40).map((x,i)=>{const d=fmtKm(x.km);return `<button class="shop" data-p="${i}" style="--i:${i}"><span class="ico">${ic(KI[kind],24)}</span><span class="t"><b>${esc(x.name)}</b><small>${P.name}${x.u?' · أضافها مستخدم':''}</small></span><span class="km">${d[0]}<small>${d[1]}</small><small>~${eta(x.km)} د</small></span></button>`}).join('')
      :(ovBusy?skels(3):emptyArt('ما لكينا '+P.plural+' هنا','قرّب الخريطة على منطقتك أو حرّكها')));
    renderCards(l.map(x=>({...x})));renderGuest.pl=l;return;
  }
  if(firstList&&shops.length){anim=true;firstList=false}
  if(anim){$('gList').classList.add('anim');clearTimeout(renderGuest.t);renderGuest.t=setTimeout(()=>$('gList').classList.remove('anim'),1400)}
  const fl=[['','الكل'],...(favs().some(k=>k.startsWith('s:'))?[[F.FAV]]:[]),[F.OPEN],...(shops.some(rateOk)?[[F.CHEAP]]:[]),...(shops.some(s=>liveOf(s)==='ok')?[[F.LIVE]]:[]),...(myComp().length?[[F.MINE]]:[]),...allSvc().slice(0,20).map(x=>[x.name,null,x.color])];
  $('gFilter').innerHTML=fl.map(([v,t,c])=>`<button class="chip ${(filter||'')===v?'on':''}" data-s="${esc(v)}"${c?cst(c):''}>${esc(t||v)}</button>`).join('');
  const mcs=myComp();$('gBestSub').textContent=mcs.length?mcs.join(' · '):'اختار شنو تشتغل أول';$('gBestChg').hidden=!mcs.length;
  const list=listShops();renderCards(list.map(s=>({...s,k:null,st:status(s).label})));
  clearMarkers();list.forEach((s,i)=>shopMarker(s,()=>openDetail(s._id),i));
  $('gHead').textContent=list.length?(meLL?`الأقرب لك (${list.length})`:`الصرافات (${list.length})`):'';
  $('gList').innerHTML=recentHTML()+(list.length?list.slice(0,30).map((s,i)=>{const d=fmtKm(s.km),mine=mcs.length&&mineCount(s)>0;
    return `<button class="shop${mine?' mine':''}" data-id="${esc(s._id)}" style="--i:${i}">
    <span class="ico">${ic('sarafa',24)}</span><span class="t"><b>${esc(s.name)}${s.verified?`<span class="vbad" title="موثّقة">${ic('verified',16,2)}</span>`:''}${stBadge(s)}${liveBadge(s)}</b>
    ${rateTag(s)||avgTag(s)?`<span class="meta2">${rateTag(s)}${avgTag(s)}</span>`:''}<span class="tags">${svcs(s).slice(0,4).map(x=>`<span${cst(x.color)}>${esc(x.name)}</span>`).join('')}${svcs(s).length>4?`<span>+${svcs(s).length-4}</span>`:''}</span></span>
    <span class="km">${d[0]}<small>${d[1]}</small><small>~${eta(s.km)} د</small></span></button>`}).join('')
    :emptyArt(filter||search?'ماكو صرافات بهالبحث':'ماكو صرافات مسجلة بعد',filter||search?'جرّب كلمة ثانية أو شيل الفلتر':'أول ما تسجل صرافات تطلع هنا'));
}
$('gList').onclick=e=>{const b=e.target.closest('.shop');if(!b)return;setSheet('peek');if(b.dataset.p!=null)openPoi(renderGuest.pl[+b.dataset.p]);else openDetail(b.dataset.id)};
// ---- إضافة محطة ما موجودة
const ADDTXT={mech:{btn:'مصلّح ما موجود؟ ضيفه',h:'ضيف مصلّح',ph:'اسمه، مثلاً: تصليح دراجات أبو علي',save:'حفظ',move:'حرّك الخريطة لين الدبوس يصير على المحل'},fuel:{btn:'محطة ما موجودة؟ ضيفها',h:'ضيف محطة وقود',ph:'اسم المحطة، مثلاً: محطة وقود الكرادة',save:'حفظ المحطة',move:'حرّك الخريطة لين الدبوس يصير على المحطة'},
  bank:{btn:'مصرف ما موجود؟ ضيفه',h:'ضيف مصرف',ph:'اسم المصرف، مثلاً: مصرف الرافدين فرع الكرادة',save:'حفظ المصرف',move:'حرّك الخريطة لين الدبوس يصير على المصرف'},
  atm:{btn:'ATM ما موجود؟ ضيفه',h:'ضيف صراف آلي ATM',ph:'اسمه أو مكانه، مثلاً: ATM مصرف الرشيد',save:'حفظ',move:'حرّك الخريطة لين الدبوس يصير على الجهاز'}};
$('gAddPl').onclick=()=>{const T=ADDTXT[kind]||ADDTXT.fuel;$('plTitle').textContent=T.h;$('plName').placeholder=T.ph;$('plSave').textContent=T.save;$('guest').hidden=true;$('addPl').hidden=false;$('cross').hidden=false;$('plName').value='';pinPad(true);if(meLL)map.easeTo({center:meLL,zoom:Math.max(map.getZoom(),17),pitch:0,bearing:0});toast(T.move)};
function closeAddPl(){$('addPl').hidden=true;$('cross').hidden=true;map.setPadding({top:0,bottom:0,left:0,right:0});map.easeTo({pitch:P3()});if(mode==='guest')$('guest').hidden=false}
$('plCancel').onclick=closeAddPl;
$('addPl').addEventListener('submit',async e=>{e.preventDefault();const n=$('plName').value.trim().slice(0,60);if(!n)return;const c=map.getCenter();
  $('plSave').disabled=true;
  try{const uid=await Auth.anon();await DB.add('places',{cat:ADDTXT[kind]?kind:'fuel',name:n,lat:+c.lat.toFixed(6),lng:+c.lng.toFixed(6),uid,at:Date.now()});toast(cfg.requireApproval?'انضاف ✓ شكرًا. يطلع للكل بعد موافقة الإدارة':'انضاف ✓ شكرًا');closeAddPl()}
  catch(err){toast(errMsg(err))}
  $('plSave').disabled=false});
$('gKind').onclick=e=>{const b=e.target.closest('[data-k]');if(b&&b.dataset.k!==kind){setKind(b.dataset.k);setTimeout(fitNear,650)}};
// لما تبدّل التبويب: الخريطة تتوسع حتى تبين مكانك وأقرب 5 أماكن، بحركة 3D
function fitNear(){if(mode!=='guest'||!meLL||openId||poiOpen)return;
  const L=kind==='sarafa'?listShops().slice(0,5):(poiList||[]).slice(0,5);if(!L.length)return;
  const b=new maplibregl.LngLatBounds(meLL,meLL);L.forEach(x=>b.extend([+x.lng,+x.lat]));
  const sh=$('guest').offsetHeight||300;try{map.fitBounds(b,{padding:{top:110,bottom:Math.min(sh,innerHeight*0.55)+30,left:50,right:50},maxZoom:16,pitch:P3(),bearing:-12,duration:1600})}catch(e){}}
// آخر الأماكن اللي شفتها
const recent=()=>ls.get('recent',[]);
function pushRecent(x){const key=x.id?'s:'+x.id:placeKey(x);ls.set('recent',[{...x,key},...recent().filter(r=>r.key!==key)].slice(0,8))}
function recentHTML(){const R=recent().filter(r=>(r.id?'sarafa':r.k)===kind);if(!R.length||search)return'';
  return `<div class="recent"><span>شفتها مؤخرًا</span><div class="chips scroll">${R.map((r,i)=>`<button class="chip rc" data-ri="${recent().indexOf(r)}">${ic(r.id?'sarafa':KI[r.k],14)} ${esc(r.name)}</button>`).join('')}</div></div>`}
$('gList').addEventListener('click',e=>{const b=e.target.closest('[data-ri]');if(!b)return;e.stopPropagation();const r=recent()[+b.dataset.ri];if(!r)return;
  if(r.id){if(shops.some(s=>s._id===r.id))openDetail(r.id);else toast('هذي الصرافة ما بقت موجودة')}else openPoi({k:r.k,name:r.name,lat:r.lat,lng:r.lng,u:r.u||''})},true);
$('gNear').onclick=()=>{loadPoi();const x=poiList[0];if(!x){fetchArea();return toast('جاري التحميل… جرب بعد ثواني، أو قرّب الخريطة على منطقتك')}toast(`${POI[kind].near.replace(' إلي','')}: ${x.name} (${fmtKm(x.km).join(' ')})`);openPoi(x)};
// ---- زر «أقرب توديع إلي»
$('gBest').onclick=()=>{
  const mc=myComp(),o=origin();if(!mc.length)return pickWork(true);
  const ok=shops.filter(s=>status(s).open!==false&&liveOf(s)!=='nocash').map(s=>({s,km:dist(o,[+s.lng,+s.lat]),m:mineCount(s)})).filter(x=>x.m>0);
  const c=ok.filter(x=>x.m===mc.length).sort((a,b)=>a.km-b.km)[0]||ok.sort((a,b)=>b.m-a.m||a.km-b.km)[0];
  if(!c)return toast('ماكو صرافة مفتوحة بيها '+mc.join(' أو ')+' قريبة');
  toast(`أقرب توديع إلك: ${c.s.name} (${fmtKm(c.km).join(' ')})`);openDetail(c.s._id);
};
function pickWork(thenGo){
  const mc=myComp(),opts=[...new Set([...allSvc().map(x=>x.name),...mc])].slice(0,24),sel=new Set(mc);
  modal(`<h3>شنو تشتغل؟</h3><p class="hint">اختار الشركات أو الخدمات اللي تودع إلها، حتى نطلع لك أقرب صرافة بيها.</p>
  <div class="chips" id="pwChips" style="justify-content:center">${opts.map(n=>`<button class="chip ${mc.includes(n)?'on':''}" data-n="${esc(n)}"${svcColor(n)?cst(svcColor(n)):''}>${esc(n)}</button>`).join('')}</div>
  <div class="hours"><input class="f" id="pwIn" maxlength="30" placeholder="ما موجودة؟ اكتبها، مثلاً: طلبات"><button class="btn ghost" id="pwAdd" style="width:auto;padding:0 14px;height:52px">إضافة</button></div>
  <button class="btn" id="pwOk">${thenGo?'حفظ ووديني لأقرب وحدة':'حفظ'}</button>`);
  $('pwChips').onclick=e=>{const b=e.target.closest('[data-n]');if(!b)return;const n=b.dataset.n;sel.has(n)?sel.delete(n):sel.add(n);b.classList.toggle('on',sel.has(n))};
  $('pwAdd').onclick=()=>{const v=$('pwIn').value.trim().slice(0,30);if(!v)return;sel.add(v);$('pwIn').value='';$('pwChips').insertAdjacentHTML('beforeend',`<button class="chip on" data-n="${esc(v)}">${esc(v)}</button>`)};
  $('pwOk').onclick=()=>{if(!sel.size)return toast('اختار وحدة على الأقل');ls.set('myComp',[...sel]);$('modal').hidden=true;renderGuest(true);if(thenGo)$('gBest').click()};
}
$('gBestChg').onclick=e=>{e.stopPropagation();pickWork(false)};
// ---- بحث بالصوت (إذا الجهاز يدعمه)
const SR=window.Capacitor?.Plugins?.SpeechRecognition;
if(SR)SR.available().then(r=>{if(r.available)$('gMic').hidden=false}).catch(()=>{});
$('gMic').onclick=async()=>{try{await SR.requestPermissions();toast('احجي هسه…');const r=await SR.start({language:'ar-IQ',maxResults:1,partialResults:false,popup:true});
  const t=(r?.matches||[])[0];if(t){$('gSearch').value=t;search=t;renderGuest(true);setSheet('full')}}catch(e){toast('ما اشتغل البحث بالصوت')}};
// ---- صفحة الصرافة
function openDetail(id){
  if(mode!=='guest')setMode('guest');
  openId=id;$('guest').hidden=true;$('settings').hidden=true;$('detail').hidden=false;$('detail').scrollTop=0;drawDetail();
  selMarker(id);updateCards();const s=shops.find(x=>x._id===id);if(!s)return;selectPlace({...s,k:null});bump(s,'views');pushRecent({id:s._id,name:s.name,lat:+s.lat,lng:+s.lng});
  requestAnimationFrame(()=>{padFor($('detail'));map.flyTo({center:[+s.lng,+s.lat],zoom:17,pitch:is3d?60:0,bearing:is3d?-25:0,duration:1600,curve:1.4,essential:true})});
}
function closeDetail(){openId=null;poiOpen=null;$('detail').hidden=true;selMarker(null);selectPlace(null);paintKind(kind);setTimeout(updateCards,50);map.easeTo({padding:{top:0,left:0,right:0,bottom:0},pitch:P3(),zoom:Math.min(map.getZoom(),15.5),duration:800});if(mode==='guest')$('guest').hidden=false}
$('dClose').onclick=closeDetail;
$('dBody').addEventListener('click',e=>{if(e.target.closest('#dGo')){const s=poiOpen||shops.find(x=>x._id===openId);if(s){goTo(s);if(!poiOpen)bump(s,'navs')}}
  if(e.target.closest('a[href^="tel:"]')&&!poiOpen)bump(shops.find(x=>x._id===openId),'calls')});
function drawDetail(){
  const s=shops.find(x=>x._id===openId);if(!s)return;
  const km=dist(origin(),[+s.lng,+s.lat]);document.documentElement.style.setProperty('--kc',KC.sarafa);
  $('dBody').innerHTML=`<div class="dhead"><span class="ico">${ic('sarafa',28)}</span><div><h3>${esc(s.name)}${s.verified?`<span class="vbad" title="موثّقة">${ic('verified',16,2)}</span>`:''}</h3><div class="meta" style="margin:2px 0 0">${s.verified?'<span class="st o">موثّقة ✓</span>':''}${liveBadge(s)}${stBadge(s).replace('margin-inline-start:6px','')}${hoursTxt(s)&&hoursTxt(s)!==status(s).label?`<span>${ic('clock',14)} ${esc(hoursTxt(s))}</span>`:''}</div></div></div>
  ${s.near?`<div class="nearl">${ic('gmap',16)}<span>${esc(s.near)}</span></div>`:''}
  ${bigNums(km)}
  ${rateHTML(s)}
  ${weekHTML(s)?`<div class="lbl">الدوام</div>${weekHTML(s)}`:''}
  ${svcs(s).length?`<div class="lbl">الخدمات</div><div class="deps">${svcs(s).map(x=>`<div class="dep"${cst(x.color)}><span>${esc(x.name)}</span>${feeTxt(x)?`<b>${esc(feeTxt(x))}</b>`:''}</div>`).join('')}</div>`:''}
  <div class="acts ${s.phone&&!s.hidePhone?'two':'one'}"><button class="p" id="dGo">${ic('nav',22,2.4)}وديني</button>${s.phone&&!s.hidePhone?`<a href="tel:${esc(s.phone)}">${ic('phone',20)}اتصال</a>`:''}</div>
  ${s.phone&&!s.hidePhone?`<p class="hint" style="text-align:center;margin:4px 0 0" dir="ltr">${esc(s.phone)}</p>`:''}
  ${minorHTML('s:'+s._id)}
  ${s.noReviews?'':reviewsHTML(s)}`;
  if($('dRate'))$('dRate').onclick=()=>reviewModal(s);
  $('dBody').querySelectorAll('[data-to]').forEach(countUp);bindMinor({t:'shop',id:s._id,key:'s:'+s._id,name:s.name,k:'sarafa',lat:+s.lat,lng:+s.lng});
}

// ===================== الإعدادات =====================
$('setBtn').onclick=openSettings;$('barTitle').onclick=()=>{if(mode==='guest')openSettings()};
$('stClose').onclick=()=>{$('settings').hidden=true;if(mode==='guest'&&!openId)$('guest').hidden=false};
let meProf=null;
async function loadMe(){const u=Auth.uid();meProf=u?await DB.get('users',u).catch(()=>null):null;if(meProf?.favs){const m=[...new Set([...favs(),...meProf.favs])];ls.set('favs',m);if(m.length!==meProf.favs.length)DB.update('users',u,{favs:m}).catch(()=>{})}if(!$('settings').hidden)drawAcct()}
function drawAcct(){const u=Auth.uid(),b=$('stAcct');
  b.innerHTML=u?`<span class="av">${esc((meProf?.name||'؟').trim().charAt(0))}</span><div><b>${esc(meProf?.name||'حسابي')}</b><small dir="ltr">${esc(meProf?.phone||(DEMO?u:''))}</small><button class="link dark acdel" id="stDel">احذف حسابي</button></div><button class="btn ghost sm" id="stOut">تسجيل خروج</button>`
    :`<span class="av g">${ic('nav',18)}</span><div><b>داخل كزائر</b><small>سوّ حساب حتى تنحفظ إعداداتك</small></div><button class="btn sm" id="stSign">سوّ حساب</button>`;
  if($('stOut'))$('stOut').onclick=async()=>{await Auth.signOut();meProf=null;ls.set('asGuest',false);toast('تم تسجيل الخروج');setMode(null)};
  if($('stDel'))$('stDel').onclick=deleteAccount;
  if($('stSign'))$('stSign').onclick=()=>{setMode(null);openAuth('customer')}}
function openSettings(){drawAcct();if(openId)closeDetail();$('guest').hidden=true;$('settings').hidden=false;$('settings').scrollTop=0;
  $('stCity').innerHTML=CITIES.map(c=>`<option ${c[0]===ls.get('city','بغداد')?'selected':''}>${c[0]}</option>`).join('');drawSettings()}
function drawSettings(){
  const mc=myComp();
  $('stComp').innerHTML=[...new Set([...allSvc().slice(0,20).map(x=>x.name),...mc])].map(n=>`<button class="chip ${mc.includes(n)?'on':''}" data-c="${esc(n)}"${cst(svcColor(n)||'#475569')}>${esc(n)}</button>`).join('')||'<p class="hint">ماكو خدمات بعد</p>';
  $('stNav').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===ls.get('nav','ask')));
  $('stTheme').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===themeMode));$('stBig').checked=big;
}
$('stComp').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;const m=myComp(),i=m.indexOf(b.dataset.c);i>=0?m.splice(i,1):m.push(b.dataset.c);ls.set('myComp',m);drawSettings();renderGuest()};
$('stCompAdd').onclick=()=>{const v=$('stCompIn').value.trim().slice(0,30);if(!v)return;const m=myComp();if(!m.includes(v))m.push(v);ls.set('myComp',m);$('stCompIn').value='';drawSettings();renderGuest()};
$('stCity').onchange=()=>{const c=CITIES.find(x=>x[0]===$('stCity').value);if(!c)return;ls.set('city',c[0]);$('barTitle').textContent=c[0];map.flyTo({center:[c[2],c[1]],zoom:13,pitch:P3()});setTimeout(renderGuest,1500)};
$('stNav').onclick=e=>{const b=e.target.closest('button');if(!b)return;ls.set('nav',b.dataset.v);drawSettings()};
function applyTheme(){const n=calcNight();if(n===night)return;night=n;document.body.classList.toggle('night',night);map.setStyle(STYLE.day,{diff:false})}
$('stTheme').onclick=e=>{const b=e.target.closest('button');if(!b)return;themeMode=b.dataset.v;ls.set('nightMode',themeMode);$('stTheme').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));applyTheme()};
setInterval(()=>{if(themeMode==='auto')applyTheme()},5*60000);
$('stBig').onchange=()=>{big=$('stBig').checked;ls.set('big',big);document.body.classList.toggle('big',big)};
$('stAbout').onclick=()=>openAbout(false);

// ===================== عن التطبيق =====================
let aboutFromStart=false;
function openAbout(fromStart){aboutFromStart=fromStart;$('about').hidden=false;$('about').scrollTop=0;
  const c={...(APP.CONTACT||{}),...Object.fromEntries(Object.entries(cfg.contact||{}).filter(([k,v])=>v))},rows=[];
  if(c.whatsapp)rows.push(`<a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${esc(normPhone(c.whatsapp).replace(/^0/,'964'))}">واتساب: <span dir="ltr">${esc(c.whatsapp)}</span></a>`);
  if(c.phone)rows.push(`<p>الهاتف: <a href="tel:${esc(c.phone)}" dir="ltr">${esc(c.phone)}</a></p>`);
  if(c.email)rows.push(`<p>الإيميل: <a href="mailto:${esc(c.email)}">${esc(c.email)}</a></p>`);
  $('contactBox').innerHTML=rows.length?rows.join(''):'<p class="hint">معلومات التواصل تنضاف قريبًا.</p>'}
$('aboutBack').onclick=()=>{$('about').hidden=true;if(aboutFromStart)show('start')};

// ===================== لوحة تحكم الإدارة =====================
let adSub=null,adShops=[],adPlSub=null,adPlaces=[];
async function openAdmin(){if(!await Auth.isAdmin())return toast('هذي للإدارة بس');$('admin').hidden=false;$('cfgAppr').checked=!!cfg.requireApproval;
  adSub?.();adSub=DB.watch('shops',{},x=>{adShops=x;drawAdmin()});adPlSub?.();adPlSub=DB.watch('places',{},x=>{adPlaces=x;drawAdmin()})}
$('adClose').onclick=()=>{$('admin').hidden=true;adSub?.();adSub=null;adPlSub?.();adPlSub=null};
const CODEABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',newCode=()=>Array.from({length:8},()=>CODEABC[Math.floor(Math.random()*CODEABC.length)]).join('');
$('adAdd').onclick=()=>startAdminEdit(null);
$('adSearch').addEventListener('input',()=>drawAdmin());
function drawAdmin(){
  const q=nrm($('adSearch').value);
  const S=[...adShops].filter(s=>!q||nrm(s.name+' '+(s.phone||'')).includes(q)).sort((a,b)=>(a.approved===true)-(b.approved===true)||(b.createdAt||0)-(a.createdAt||0));
  const PL=[...adPlaces].sort((a,b)=>(b.at||0)-(a.at||0));
  $('adBody').innerHTML=`<div class="kpi"><div><b>${S.length}</b><span>كل الصرافات</span></div><div><b>${S.filter(s=>s.approved!==true).length}</b><span>بانتظار الموافقة</span></div><div><b>${S.filter(s=>s.hidden).length}</b><span>مخفية</span></div></div>`+
  (S.map(s=>`<div class="adrow"><b>${esc(s.name)}</b> ${s.approved===true?'<span class="st o">موافق عليها</span>':'<span class="st w">بانتظار الموافقة</span>'}${s.hidden?'<span class="st c">مخفية</span>':''}
    <div class="hint" style="margin:4px 0 0"><span dir="ltr">${esc(s.phone||'')}</span> · ${svcNames(s).map(esc).join('، ')||'بدون خدمات'}</div>
    ${s.byAdmin?'<div class="hint" style="margin:2px 0 0">أضفتها أنت'+(s.claimKey?' · استلمها صاحبها':'')+'</div>':''}
    <div class="btns"><button data-a="edit" data-id="${esc(s._id)}">تعديل</button><button data-a="code" data-id="${esc(s._id)}">كود لصاحبها</button><button data-a="approved" data-id="${esc(s._id)}">${s.approved===true?'إلغاء الموافقة':'موافقة'}</button><button data-a="hidden" data-id="${esc(s._id)}">${s.hidden?'إظهار':'إخفاء'}</button><button class="r" data-a="del" data-id="${esc(s._id)}">حذف</button></div></div>`).join('')||'<p class="hint">ماكو صرافات بعد</p>');
  $('adBody').insertAdjacentHTML('beforeend',`<h3 style="margin:18px 0 8px">محطات أضافها المستخدمين (${PL.length})</h3>`+(PL.map(x=>`<div class="adrow"><b>${esc(x.name)}</b> ${x.hidden?'<span class="st c">مخفية</span>':''}<div class="hint" style="margin:4px 0 0">${x.at?relT(x.at):''} · <a target="_blank" rel="noopener" href="https://maps.google.com/?q=${+x.lat},${+x.lng}">شوف المكان</a></div><div class="btns"><button data-pa="hide" data-id="${esc(x._id)}">${x.hidden?'إظهار':'إخفاء'}</button><button class="r" data-pa="del" data-id="${esc(x._id)}">حذف</button></div></div>`).join('')||'<p class="hint">ماكو</p>'));
}
$('adBody').addEventListener('click',async e=>{const t=e.target,pa=t.dataset.pa;if(!pa)return;const x=adPlaces.find(y=>y._id===t.dataset.id);if(!x)return;
  try{if(pa==='hide')await DB.update('places',x._id,{hidden:!x.hidden});if(pa==='del'){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='متأكد؟';return}await DB.del('places',x._id)}toast('تم ✓')}catch(err){toast(errMsg(err))}});
$('adBody').addEventListener('click',async e=>{const t=e.target,a=t.dataset.a,id=t.dataset.id;if(!a)return;
  try{const s=adShops.find(x=>x._id===id);
    if(a==='edit')return startAdminEdit(s);
    if(a==='code'){const k=newCode();await DB.set('claims',k,{shopId:id,phone:s.phone||'',at:Date.now(),by:Auth.uid()});
      const txt=`كود صرافتك بتطبيق «وين الصرافة»: ${k}\nافتح التطبيق > صاحب محل > «نسيت كلمة السر؟ عندي كود من الإدارة»، واكتب رقمك والكود وكلمة سر جديدة.`;
      const wa=s.phone?'https://wa.me/'+normPhone(s.phone).replace(/^0/,'964')+'?text='+encodeURIComponent(txt):'https://wa.me/?text='+encodeURIComponent(txt);
      return modal(`<h3>كود لـ ${esc(s.name)}</h3><div class="code">${k}</div><p class="hint">ينفع مرة وحدة. صاحب المحل يكتبه ويا رقمه${s.phone?' ('+esc(s.phone)+')':''} وكلمة سر جديدة، وتصير الصرافة بحسابه. ينفع لتصفير كلمة السر، أو لتسليم صرافة أنت ضفتها.</p><a class="btn" target="_blank" rel="noopener" href="${esc(wa)}">إرسال بالواتساب</a>`)}
    if(a==='approved')await DB.update('shops',id,{approved:!(s.approved===true)});
    if(a==='hidden')await DB.update('shops',id,{hidden:!s.hidden});
    if(a==='del'){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='متأكد؟';return}await DB.del('shops',id)}
    toast('تم ✓')}catch(err){toast(errMsg(err))}});
$('cfgAppr').onchange=async()=>{try{await DB.set('config','app',{...cfg,requireApproval:$('cfgAppr').checked});toast('انحفظ ✓')}catch(err){toast(errMsg(err))}};

// ===================== التصميم والحركة =====================
// ---- أيقونات موحدة (نفس السماكة والأسلوب بكل التطبيق)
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
  qr:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><path d="M14 14h2.5v2.5M20.5 14v6.5H14M17 17.5v3"/>',
  dl:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  star:'<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z"/>'
};
const ic=(n,sz=22,sw=2.1)=>`<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]||''}</svg>`;
function fillIcons(root=document){root.querySelectorAll('[data-ic]').forEach(el=>{if(!el.firstChild)el.innerHTML=ic(el.dataset.ic,+el.dataset.sz||22)})}
fillIcons();
const KC={sarafa:'#0f5c4a',bank:'#1d4ed8',atm:'#7c3aed',fuel:'#dc2626',mech:'#c2410c'};
const KI={sarafa:'sarafa',bank:'bank',atm:'atm',fuel:'fuel',mech:'mech'};

// ---- رسومات الحالة الفارغة
const emptyArt=(t,sub)=>`<div class="empty"><svg viewBox="0 0 140 100"><rect x="10" y="18" width="120" height="72" rx="14" style="fill:color-mix(in srgb,var(--kc) 8%,var(--bg))"/>
  <path d="M10 62 Q40 46 70 58 T130 50" style="stroke:color-mix(in srgb,var(--kc) 25%,transparent);fill:none" stroke-width="5" stroke-linecap="round"/>
  <path d="M38 18 L50 90M96 18 L88 90" style="stroke:color-mix(in srgb,var(--kc) 14%,transparent)" stroke-width="3"/>
  <g class="e-pin"><path d="M70 22c-9 0-16 7-16 16 0 12 16 26 16 26s16-14 16-26c0-9-7-16-16-16z" style="fill:var(--kc)" opacity=".85"/><circle cx="70" cy="38" r="6" fill="#fff"/></g>
  <g class="e-mag"><circle cx="104" cy="70" r="10" fill="none" style="stroke:var(--mut)" stroke-width="4"/><path d="M111 77l9 9" style="stroke:var(--mut)" stroke-width="4" stroke-linecap="round"/></g></svg><b>${t}</b>${sub||''}</div>`;
const skels=n=>Array.from({length:n},()=>'<div class="skel"></div>').join('');

// ---- لون التبويب والحبة اللي تتزحلق
function paintKind(k){
  document.documentElement.style.setProperty('--kc',KC[k]||KC.sarafa);
  const b=$('gKind').querySelector(`[data-k="${k}"]`),pill=$('gPill');if(!b||!pill)return;
  pill.style.right='auto';pill.style.left=b.offsetLeft+'px';pill.style.width=b.offsetWidth+'px';pill.style.background=KC[k];
}
addEventListener('resize',()=>{paintKind(kind);measureSheet()});

// ---- القائمة بثلاث ارتفاعات: صغيرة، نص، كاملة
const SH=['peek','half','full'];
function measureSheet(){const g=$('guest');if(g.hidden)return;const sc=$('gScroll');
  const peek=Math.round(sc.offsetTop+(parseFloat(getComputedStyle(g).paddingBottom)||16)+6);document.documentElement.style.setProperty('--peek',peek+'px')}
function setSheet(s){const g=$('guest');g.dataset.s=s;g.style.height='';if(s!=='full')$('gSearch').blur();
  if(s==='peek')$('gScroll').scrollTop=0;requestAnimationFrame(()=>{measureSheet();updateCards()})}
$('grab').onclick=()=>{const g=$('guest');if(g._dragged){g._dragged=false;return}setSheet(SH[(SH.indexOf(g.dataset.s)+1)%3])};
{ // السحب بالإصبع: القائمة تلحك الإصبع وبعدين تقفز لأقرب ارتفاع
  const g=$('guest');let y0=0,h0=0,t0=0,on=false;
  const hs=()=>{const vh=innerHeight;return{peek:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--peek'))||250,half:vh*0.56,full:vh-84}};
  const start=(y,target)=>{const sc=$('gScroll');if(sc.contains(target)&&!(g.dataset.s==='peek'||sc.scrollTop<=0))return;
    if(target.closest('input'))return;on=true;y0=y;h0=g.getBoundingClientRect().height;t0=performance.now()};
  const move=(y,ev)=>{if(!on)return;const dy=y0-y;if(Math.abs(dy)<6)return;
    const sc=$('gScroll');if(sc.contains(ev.target)&&dy>0&&g.dataset.s==='full'){on=false;return}
    g.classList.add('drag');g._dragged=true;const H=hs();g.style.height=Math.max(H.peek*0.8,Math.min(H.full,h0+dy))+'px';ev.cancelable&&ev.preventDefault()};
  const end=y=>{if(!on)return;on=false;if(!g.classList.contains('drag'))return;g.classList.remove('drag');
    const H=hs(),h=g.getBoundingClientRect().height,v=(y0-y)/Math.max(1,performance.now()-t0);
    let best='peek';if(Math.abs(v)>0.6)best=v>0?(g.dataset.s==='peek'?'half':'full'):(g.dataset.s==='full'?'half':'peek');
    else{let bd=1e9;for(const s of SH){const d=Math.abs(H[s]-h);if(d<bd){bd=d;best=s}}}
    setSheet(best);setTimeout(()=>g._dragged=false,50)};
  g.addEventListener('touchstart',e=>start(e.touches[0].clientY,e.target),{passive:true});
  g.addEventListener('touchmove',e=>move(e.touches[0].clientY,e),{passive:false});
  g.addEventListener('touchend',e=>end(e.changedTouches[0].clientY));
}

// ---- بطاقات أفقية فوق الخريطة: أقرب 6 أماكن
let cardItems=[],cardAuto=false,cardT=null;
function renderCards(items){
  cardItems=items.slice(0,1);/* اقتراح واحد بس حتى الخريطة تبين أكبر */const box=$('cards');
  box.innerHTML=cardItems.map((x,i)=>{const d=fmtKm(x.km);return `<div class="card2${i===0?' on':''}" data-i="${i}"><span class="ico">${ic(KI[x.k||'sarafa'],22)}</span>
    <span class="t"><b>${esc(x.name)}</b><small>${d[0]} ${d[1]} · ~${eta(x.km)} دقيقة${x.st?' · '+esc(x.st):''}${x.rate&&!x.k&&rateOk(x)?' · 💵 '+(+x.rate.sell).toLocaleString('en'):''}</small></span><button class="go" data-go="${i}" aria-label="وديني">${ic('nav',20)}</button></div>`}).join('');
  updateCards();
}
function updateCards(){const box=$('cards');box.classList.toggle('off',!(mode==='guest'&&!$('guest').hidden&&$('guest').dataset.s==='peek'&&cardItems.length&&!openId&&!poiOpen))}
$('cards').addEventListener('scroll',()=>{clearTimeout(cardT);cardT=setTimeout(()=>{
  const box=$('cards'),c=box.getBoundingClientRect(),mid=c.left+c.width/2;let bi=0,bd=1e9;
  box.querySelectorAll('.card2').forEach((el,i)=>{const r=el.getBoundingClientRect(),d=Math.abs(r.left+r.width/2-mid);if(d<bd){bd=d;bi=i}});
  box.querySelectorAll('.card2').forEach((el,i)=>el.classList.toggle('on',i===bi));
  const x=cardItems[bi];if(x&&!cardAuto){map.easeTo({center:[+x.lng,+x.lat],zoom:Math.max(map.getZoom(),15),duration:700});if(!x.k)selMarker(x._id);selectPlace(x,true)}cardAuto=false},140)},{passive:true});
$('cards').addEventListener('click',e=>{const g=e.target.closest('[data-go]');const x=cardItems[g?+g.dataset.go:+(e.target.closest('.card2')?.dataset.i??-1)];if(!x)return;
  if(g)return goTo(x);if(x.k)openPoi(x);else openDetail(x._id)});

// ---- المكان المختار: فقاعة باسمه ودبوس كبير، والباقي يخفت
let bubble=null,selKey=null;
const placeKey=x=>(x.k||'s')+'|'+(+x.lat).toFixed(5)+'|'+(+x.lng).toFixed(5);

// ---- خط متحرك من مكانك للمكان المختار، وحلقة على الأرض
let selPt=null;
const DASH=[[0,4,3],[0.5,4,2.5],[1,4,2],[1.5,4,1.5],[2,4,1],[2.5,4,0.5],[3,4,0],[0,0.5,3,3.5],[0,1,3,3],[0,1.5,3,2.5],[0,2,3,2],[0,2.5,3,1.5],[0,3,3,1],[0,3.5,3,0.5]];
function setRoute(x){selPt=x;const r=map.getSource('route'),g=map.getSource('selg');if(!r||!g)return;
  const col=KC[x?.k||'sarafa']||KC.sarafa;
  if(!x){r.setData({type:'FeatureCollection',features:[]});g.setData({type:'FeatureCollection',features:[]});return}
  for(const l of['route','route-glow'])map.setPaintProperty(l,'line-color',col);map.setPaintProperty('selg','circle-color',col);map.setPaintProperty('selg','circle-stroke-color',col);
  g.setData({type:'Feature',properties:{},geometry:{type:'Point',coordinates:[+x.lng,+x.lat]}});
  r.setData(meLL&&dist(meLL,[+x.lng,+x.lat])<40?{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[meLL,[+x.lng,+x.lat]]}}:{type:'FeatureCollection',features:[]})}
(function anim(){const t=performance.now();if(selPt&&map.getLayer('route')){try{map.setPaintProperty('route','line-dasharray',DASH[Math.floor(t/70)%DASH.length]);
  const k=(t%1600)/1600;map.setPaintProperty('selg','circle-radius',14+k*26);map.setPaintProperty('selg','circle-opacity',0.28*(1-k));map.setPaintProperty('selg','circle-stroke-opacity',0.7*(1-k))}catch(e){}}
  setTimeout(()=>requestAnimationFrame(anim),70)})();
function selectPlace(x,soft){setRoute(x||null);
  bubble?.remove();bubble=null;selKey=x?placeKey(x):null;
  if(!x){$('map').classList.remove('has-sel');dimPois();return}
  const el=document.createElement('div');el.className='bubble';el.style.setProperty('--kc',KC[x.k||'sarafa']);
  el.innerHTML=`<div class="bin"><span class="lab">${esc(x.name)}</span><span class="bp"><span class="i">${ic(KI[x.k||'sarafa'],20,2.4)}</span></span><span class="halo"></span></div>`;
  bubble=new maplibregl.Marker({element:el,anchor:'bottom',offset:[0,-2]}).setLngLat([+x.lng,+x.lat]).addTo(map);
  $('map').classList.toggle('has-sel',!x.k);dimPois();
}
function dimPois(){if(!map.getLayer('pu'))return;map.setPaintProperty('pu','icon-opacity',selKey&&kind!=='sarafa'?['case',['==',['get','id'],selKey],0,0.4]:1)}

// ---- دبابيس بأيقونات للمصارف و ATM والبنزين (ترسم مرة وحدة كصور)
function pinImage(color,glyph){
  const r=2,W=44*r,Hh=54*r,c=document.createElement('canvas');c.width=W;c.height=Hh;const g=c.getContext('2d');
  g.save();g.translate(W/2,20*r);g.shadowColor='rgba(0,0,0,.28)';g.shadowBlur=6*r;g.shadowOffsetY=2*r;
  g.beginPath();g.moveTo(0,31*r);g.bezierCurveTo(-6*r,24*r,-17*r,14*r,-17*r,0);g.arc(0,0,17*r,Math.PI,0);g.bezierCurveTo(17*r,14*r,6*r,24*r,0,31*r);g.closePath();
  g.fillStyle='#fff';g.fill();g.shadowColor='transparent';g.beginPath();g.arc(0,0,14*r,0,Math.PI*2);g.fillStyle=color;g.fill();g.restore();
  g.save();g.translate(W/2-11*r,20*r-11*r);g.scale(r*22/24,r*22/24);g.strokeStyle='#fff';g.lineWidth=2.3;g.lineCap='round';g.lineJoin='round';
  for(const m of ICONS[glyph].matchAll(/<(path|circle|rect)([^>]*)\/>/g)){const a=Object.fromEntries([...m[2].matchAll(/(\w+)="([^"]*)"/g)].map(z=>[z[1],z[2]]));
    let p;if(m[1]==='path')p=new Path2D(a.d);else if(m[1]==='circle'){p=new Path2D();p.arc(+a.cx,+a.cy,+a.r,0,Math.PI*2)}else{p=new Path2D();p.roundRect?p.roundRect(+a.x,+a.y,+a.width,+a.height,+(a.rx||0)):p.rect(+a.x,+a.y,+a.width,+a.height)}
    g.stroke(p)}
  g.restore();return{width:W,height:Hh,data:g.getImageData(0,0,W,Hh).data};
}
function addPinImages(){for(const k of['bank','atm','fuel','mech','sarafa']){if(!map.hasImage('pin-'+k))map.addImage('pin-'+k,badgeImage(KC[k],KI[k]),{pixelRatio:2});if(!map.hasImage('st-'+k))map.addImage('st-'+k,stackImage(KC[k]),{pixelRatio:2})}}

// ---- ألوان الخريطة النهارية: أهدأ، حتى الدبابيس هي اللي تبين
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

// ---- موقعك: سهم يدور حسب اتجاهك
let watchId=null,lastHead=null;
function meEl(){const el=document.createElement('div');el.className='me';el.innerHTML='<span class="cone"></span><span class="dot"></span>';return el}
function setHeading(h){if(!me||h==null||isNaN(h))return;if(RT?.on){lastHead=h;return}lastHead=h;me.setRotation(h);me.getElement().classList.add('dir')}
let navTick=null;
function startWatch(){if(watchId!=null||!navigator.geolocation)return;
  watchId=navigator.geolocation.watchPosition(p=>{meLL=[p.coords.longitude,p.coords.latitude];if(me)me.setLngLat(meLL);navTick?.(p);if(p.coords.heading!=null&&p.coords.speed>0.8)setHeading(p.coords.heading)},()=>{},{enableHighAccuracy:true,maximumAge:1000});
  const onOri=e=>{const h=e.webkitCompassHeading??(e.absolute&&e.alpha!=null?360-e.alpha:null);if(h!=null&&(lastHead==null||Math.abs(h-lastHead)>3))setHeading(h)};
  addEventListener('deviceorientationabsolute',onOri);addEventListener('deviceorientation',e=>{if(e.webkitCompassHeading!=null)onOri(e)});
}

// ---- عدّاد للأرقام الكبيرة (المسافة والوقت)
function countUp(el){const to=parseFloat(el.dataset.to),dec=+(el.dataset.dec||0),t0=performance.now(),d=650;
  const f=t=>{const k=Math.min(1,(t-t0)/d),e=1-(1-k)**3;el.textContent=(to*e).toFixed(dec);if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
function bigNums(km){const d=fmtKm(km),dec=km<1?0:1;
  return `<div class="big2"><div><b data-to="${km<1?Math.round(km*1000):km.toFixed(1)}" data-dec="${dec}">0</b><span>${d[1]} عنك</span></div><div><b data-to="${eta(km)}">0</b><span>دقيقة بالسيارة (تقريبي)</span></div></div>`}

// ===================== زر الرجوع بالأندرويد =====================
const CapApp=window.Capacitor?.Plugins?.App;
CapApp?.addListener('backButton',()=>{
  if(!$('modal').hidden)return $('modal').hidden=true;
  if(!$('admin').hidden)return $('adClose').click();
  if(!$('about').hidden)return $('aboutBack').click();
  if(!$('settings').hidden)return $('stClose').click();
  if(!$('addPl').hidden)return closeAddPl();
  if(openId||poiOpen)return closeDetail();
  if(mode==='guest'&&$('guest').dataset.s!=='peek')return setSheet('peek');
  if(edit)return doneAdminEdit();
  if(mode==='owner'&&cur!=='home'&&myShop)return step('home');
  if(mode)return setMode(null);
  if(!$('auth').hidden)return show('start');
  CapApp.exitApp();
});

// ===================== إحصائيات صاحب المحل (مشاهدات، وديني، اتصال) =====================
const today=()=>{const d=new Date();return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')};
const seenViews=new Set();
async function bump(s,f){if(!s?._id||!s.ownerId||Auth.uid()===s.ownerId)return;if(f==='views'){if(seenViews.has(s._id))return;seenViews.add(s._id)}
  try{await Auth.anon();await DB.inc('stats',s._id+'_'+today(),{shopId:s._id,day:today()},f)}catch(e){}}
async function drawStats(){const s=myShop,b=$('hStats');if(!s||!b)return;
  let rows=[];try{rows=await DB.query('stats',{where:[['shopId','==',s._id]]})}catch(e){}
  const t=today(),wk=new Date(Date.now()-6*DAY),w=wk.getFullYear()+String(wk.getMonth()+1).padStart(2,'0')+String(wk.getDate()).padStart(2,'0');
  const sum=(f,flt)=>rows.filter(flt).reduce((a,r)=>a+(+r[f]||0),0),T=r=>r.day===t,W=r=>r.day>=w,A=()=>true;
  const cell=(ico,lbl,f)=>`<div class="sc"><span class="i">${ic(ico,18)}</span><b data-to="${sum(f,W)}">${sum(f,W)}</b><small>${lbl}</small><em>اليوم ${sum(f,T)} · الكل ${sum(f,A)}</em></div>`;
  b.innerHTML=`<div class="lbl">إحصائيات آخر 7 أيام</div><div class="stats">${cell('eye','شافوا صرافتك','views')}${cell('nav','ضغطوا «وديني»','navs')}${cell('phone','اتصلوا','calls')}</div>`;
  b.querySelectorAll('[data-to]').forEach(countUp)}

// ===================== سعر الدولار، الحالة المباشرة، التقييمات =====================
const RATE_TTL=24*H,LIVE_TTL=3*H;
const rateOk=s=>cfg.dollar===true&&s.rate&&+s.rate.sell>0&&Date.now()-(s.rate.at||0)<RATE_TTL;
const liveOf=s=>s.live&&Date.now()-(s.live.at||0)<LIVE_TTL?s.live.s:null;
const LIVE={ok:['يقبل توديع هسه','o','check'],nocash:['ما عنده كاش هسه','c','close'],busy:['زحمة هسه','w','clock']};
const liveBadge=s=>{const l=liveOf(s);return l&&LIVE[l]?`<span class="st ${LIVE[l][1]} live">${LIVE[l][0]}</span>`:''};
const rateTag=s=>rateOk(s)?`<span class="rate">💵 ${(+s.rate.sell).toLocaleString('en')}</span>`:'';
let reviews=[];const revOf=id=>reviews.filter(r=>r.shopId===id);
const avgOf=id=>{const R=revOf(id);return R.length?{a:R.reduce((x,r)=>x+(+r.stars||0),0)/R.length,n:R.length}:null};
const starsHTML=(v,sz=14)=>`<span class="stars" style="--v:${(v/5*100).toFixed(0)}%;font-size:${sz}px">★★★★★</span>`;
const avgTag=s=>{if(s.noReviews)return'';const A=avgOf(s._id);return A?`<span class="avg">★ ${A.a.toFixed(1)} <small>(${A.n})</small></span>`:''};
function reviewModal(s){const mine=revOf(s._id).find(r=>r.uid===meId());let st=mine?.stars||0;
  modal(`<h3>قيّم ${esc(s.name)}</h3><div class="pick" id="rvPick">${[1,2,3,4,5].map(i=>`<button data-s="${i}" class="${i<=st?'on':''}">★</button>`).join('')}</div>
  <textarea class="f" id="rvT" maxlength="200" style="height:80px;padding-top:10px" placeholder="شنو عجبك أو شنو ما عجبك؟ (اختياري)">${esc(mine?.text||'')}</textarea>
  <p class="hint">التقييم يطلع للكل بعد مراجعة الإدارة.</p><button class="btn" id="rvGo" ${st?'':'disabled'}>إرسال التقييم</button>`);
  $('rvPick').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;st=+b.dataset.s;$('rvPick').querySelectorAll('button').forEach(x=>x.classList.toggle('on',+x.dataset.s<=st));$('rvGo').disabled=false;tick()};
  $('rvGo').onclick=async()=>{$('rvGo').disabled=true;try{const uid=await Auth.anon();await DB.set('reviews',s._id+'_'+uid,{shopId:s._id,uid,stars:st,text:$('rvT').value.trim().slice(0,200),name:meProf?.name||'',at:Date.now()});
    $('modal').hidden=true;toast('وصل تقييمك ✓ يطلع بعد المراجعة')}catch(e){toast(errMsg(e));$('rvGo').disabled=false}}}
function rateHTML(s){if(!rateOk(s))return'';return `<div class="ratebox"><span>💵 سعر الدولار اليوم <small>${relT(s.rate.at)} · لكل 100$</small></span><div><b>${(+s.rate.sell).toLocaleString('en')}</b><small>بيع</small></div>${+s.rate.buy?`<div><b>${(+s.rate.buy).toLocaleString('en')}</b><small>شراء</small></div>`:''}</div>${cfg.officialRate?.v?`<div class="offr">السعر الرسمي <b>${(+cfg.officialRate.v).toLocaleString('en')}</b> · فرق السوق <b>${(+s.rate.sell-cfg.officialRate.v>0?'+':'')}${(+s.rate.sell-cfg.officialRate.v).toLocaleString('en')}</b></div>`:''}`}
function reviewsHTML(s){const R=revOf(s._id).sort((a,b)=>(b.at||0)-(a.at||0)),A=avgOf(s._id);
  return `<div class="lbl">التقييمات ${A?`<span class="avg big">★ ${A.a.toFixed(1)} <small>(${A.n})</small></span>`:''}</div>
  ${R.slice(0,3).map(r=>`<div class="rv">${starsHTML(r.stars)}<b>${esc(r.name||'زبون')}</b><small>${relT(r.at)}</small>${r.text?`<p>${esc(r.text)}</p>`:''}</div>`).join('')}
  <button class="btn ghost sm" id="dRate">${ic('star',16)} قيّم الصرافة</button>`}

// ===================== المفضلة، البلاغات، المشاركة =====================
const favs=()=>ls.get('favs',[]);const isFav=k=>favs().includes(k);
async function setFavs(a){ls.set('favs',a);const u=Auth.uid();if(u&&meProf)await DB.update('users',u,{favs:a}).catch(()=>{})}
const minorHTML=key=>`<div class="minor"><button id="dFav" class="${isFav(key)?'on':''}">${ic('heart',18)}<span>${isFav(key)?'بالمفضلة':'مفضلة'}</span></button><button id="dShare">${ic('share',18)}<span>مشاركة</span></button><button id="dRep">${ic('flag',18)}<span>بلّغ عن مشكلة</span></button></div>`;
const REASONS=['مسكّر نهائيًا','المكان على الخريطة غلط','المعلومات أو الرقم غلط','مكرر','شي ثاني'];
function bindMinor(x){
  $('dFav').onclick=async()=>{const a=favs(),on=a.includes(x.key);await setFavs(on?a.filter(k=>k!==x.key):[...a,x.key]);const b=$('dFav');b.classList.toggle('on',!on);b.querySelector('span').textContent=on?'مفضلة':'بالمفضلة';
    if(!on){b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')}toast(on?'انشال من المفضلة':'انضاف للمفضلة ♥');tick();if(x.t==='shop')renderGuest()};
  $('dShare').onclick=()=>{const txt=`${x.name} (${({sarafa:'صرافة',bank:'مصرف',atm:'ATM',fuel:'محطة وقود'})[x.k]||''})\nhttps://maps.google.com/?q=${x.lat},${x.lng}\nمن تطبيق «وين الصرافة»`;
    if(navigator.share)navigator.share({text:txt}).catch(()=>{});else window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank')};
  $('dRep').onclick=()=>{modal(`<h3>شنو المشكلة؟</h3><p class="hint">${esc(x.name)}</p><div class="reasons">${REASONS.map((r,i)=>`<button class="chip" data-r="${i}">${r}</button>`).join('')}</div>
    <textarea class="f" id="repNote" maxlength="200" placeholder="تفاصيل (اختياري)" style="height:70px;padding-top:10px"></textarea><button class="btn" id="repGo" disabled>إرسال البلاغ</button>`);
    let r=null;$('mBody').querySelector('.reasons').onclick=e=>{const b=e.target.closest('[data-r]');if(!b)return;r=REASONS[+b.dataset.r];$('mBody').querySelectorAll('.reasons .chip').forEach(c=>c.classList.toggle('on',c===b));$('repGo').disabled=false};
    $('repGo').onclick=async()=>{$('repGo').disabled=true;try{const uid=await Auth.anon();await DB.add('reports',{t:x.t,id:x.id||'',key:x.key,name:String(x.name||'').slice(0,80),k:x.k,lat:x.lat,lng:x.lng,reason:r,note:$('repNote').value.trim().slice(0,200),uid,at:Date.now()});
      $('modal').hidden=true;toast('وصل البلاغ ✓ شكرًا، الإدارة راح تراجعه')}catch(e){toast(errMsg(e));$('repGo').disabled=false}}};
}
// ===================== اقتراحات الزبائن (توصل للوحة التحكم) =====================
$('stShare').onclick=()=>{const u=APP.APP_URL||location.href.split('#')[0];const t=`جرّب تطبيق «وين الصرافة»: أقرب صرافة ومصرف و ATM وبنزين، وملاحة مثل ويز 👇\n${u}`;if(navigator.share)navigator.share({text:t}).catch(()=>{});else window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank')};
$('stFb').onclick=()=>{modal(`<h3>اقتراحك يهمنا</h3><p class="hint">شنو عجبك؟ شنو ناقص؟ أي مشكلة؟ تقرأها إدارة التطبيق.</p><textarea class="f" id="fbT" maxlength="500" style="height:120px;padding-top:10px" placeholder="اكتب هنا..."></textarea><button class="btn" id="fbGo">إرسال</button>`);
  $('fbGo').onclick=async()=>{const t=$('fbT').value.trim();if(t.length<3)return toast('اكتب شوية أكثر');$('fbGo').disabled=true;
    try{const uid=await Auth.anon();await DB.add('feedback',{text:t.slice(0,500),name:meProf?.name||'',uid,at:Date.now()});$('modal').hidden=true;toast('وصل ✓ شكرًا إلك')}catch(e){toast(errMsg(e));$('fbGo').disabled=false}}};
// ===================== اللغة =====================
document.querySelectorAll('.langs button,.langs2 button').forEach(b=>{b.classList.toggle('on',b.dataset.l===(window.LANG||'ar'));
  b.onclick=()=>{if(b.dataset.l===(window.LANG||'ar'))return;ls.set('lang',b.dataset.l);location.reload()}});
// ===================== ملصق QR، دعوة صرافة، حذف الحساب، الروابط =====================
const SITE=()=>APP.APP_URL||location.origin+location.pathname;
function qrSvg(text,px=8){if(!window.qrcode)return'';const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:px,margin:2,scalable:true})}
async function stickerPNG(s){const url=SITE()+'?shop='+encodeURIComponent(s._id);const W=1080,H=1500,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#1d8366');gr.addColorStop(.55,'#0f5c4a');gr.addColorStop(1,'#072f26');g.fillStyle=gr;g.fillRect(0,0,W,H);
  g.fillStyle='#fff';g.textAlign='center';g.direction='rtl';g.font='900 92px Cairo, Tahoma, sans-serif';g.fillText('لكيتنا على',W/2,170);g.font='900 120px Cairo, Tahoma, sans-serif';g.fillText('«وين الصرافة»',W/2,310);
  g.fillStyle='#fff';const qx=190,qy=380,qs=700;g.beginPath();g.roundRect?g.roundRect(qx-40,qy-40,qs+80,qs+80,60):g.rect(qx-40,qy-40,qs+80,qs+80);g.fill();
  const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qrSvg(url,10));await new Promise(r=>{img.onload=r;img.onerror=r});g.drawImage(img,qx,qy,qs,qs);
  g.fillStyle='#fff';g.font='800 64px Cairo, Tahoma, sans-serif';g.fillText(String(s.name||'').slice(0,26),W/2,1250);g.font='600 46px Cairo, Tahoma, sans-serif';g.fillStyle='#bff3dc';
  g.fillText('امسح الكود: الدوام، الخدمات، ووديني',W/2,1340);g.font='700 36px Cairo, Tahoma, sans-serif';g.fillStyle='#fff';g.direction='ltr';g.fillText(SITE().replace(/^https?:\/\//,'').replace(/\/$/,''),W/2,1430);
  return c.toDataURL('image/png')}
$('hQr').onclick=async()=>{const s=myShop;if(!s)return;modal(`<h3>ملصق QR لمحلك</h3><p class="hint">اطبعه وعلّقه على الباب أو الكاونتر. الزبون يمسحه بكاميرا الجوال فتنفتح صفحة صرافتك.</p><div class="qrimg" id="qrImg"><div class="rload"><i></i><i></i><i></i></div></div>
  <a class="btn" id="qrSave" download="wain-sarafa-qr.png">${ic('dl',18)} حفظ الصورة</a><button class="btn ghost" id="qrShare">${ic('share',18)} مشاركة</button><p class="hint" style="text-align:center">إذا الحفظ ما اشتغل، خذ لقطة شاشة واطبعها.</p>`);
  const png=await stickerPNG(s);$('qrImg').innerHTML=`<img src="${png}" alt="QR">`;$('qrSave').href=png;
  $('qrShare').onclick=async()=>{try{const b=await (await fetch(png)).blob();const f=new File([b],'wain-sarafa-qr.png',{type:'image/png'});if(navigator.canShare?.({files:[f]}))await navigator.share({files:[f],text:s.name});else toast('خذ لقطة شاشة للملصق')}catch(e){}}};
$('stInvite').onclick=()=>{const t=`عندك صرافة؟ سجّلها مجانًا بتطبيق «وين الصرافة» حتى يلكاك سواق الدليفري والزبائن القريبين 👇\n${SITE()}?join=1`;
  if(navigator.share)navigator.share({text:t}).catch(()=>{});else window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank')};
// حذف الحساب (مطلوب بـ Google Play)
async function deleteAccount(){const u=Auth.uid();if(!u)return;
  modal(`<h3>احذف حسابي</h3><p class="hint">ينحذف حسابك واسمك ورقمك، وصرافتك إذا عندك وحدة، وتقييماتك. ما يرجع بعدها.</p>${DEMO?'':'<input class="f" id="delPass" type="password" placeholder="اكتب كلمة السر للتأكيد">'}<button class="btn danger" id="delGo">نعم، احذف حسابي</button>`);
  $('delGo').onclick=async()=>{$('delGo').disabled=true;try{
    if(!DEMO){const ph=meProf?.phone||'';const em=Auth.a.currentUser.email;await Auth.a.currentUser.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(em,$('delPass').value))}
    const mine=await DB.query('shops',{where:[['ownerId','==',u]]}).catch(()=>[]);for(const sh of mine)await DB.del('shops',sh._id).catch(()=>{});
    for(const r of reviews.filter(r=>r.uid===u))await DB.del('reviews',r._id).catch(()=>{});
    await DB.del('users',u).catch(()=>{});
    if(DEMO){const us=ls.get('demoUsers',{});delete us[u];ls.set('demoUsers',us);ls.set('demoUser',null)}else await Auth.a.currentUser.delete();
    ls.set('favs',[]);meProf=null;$('modal').hidden=true;toast('انحذف حسابك');setMode(null)}
  catch(e){$('delGo').disabled=false;toast(/wrong-password|invalid-credential/.test(e?.code||'')?'كلمة السر غلط':errMsg(e))}}}
$('hDel').onclick=deleteAccount;
// روابط: ?shop=ID يفتح صفحة الصرافة، ?join=1 يفتح تسجيل صاحب محل
function deepLink(){const q=new URLSearchParams(location.search);const sid=q.get('shop'),join=q.get('join');if(!sid&&!join)return;history.replaceState(null,'',location.pathname);
  if(join){if(!Auth.uid())openAuth('owner');else setMode('owner');return}
  ls.set('asGuest',ls.get('asGuest',false)||!Auth.uid());setMode('guest');let n=0;const t=setInterval(()=>{if(shops.some(s=>s._id===sid)){clearInterval(t);openDetail(sid)}else if(++n>40){clearInterval(t);toast('هذي الصرافة مو موجودة')}},250)}

// ===================== بدون إنترنت =====================
const netUp=()=>{$('offline').hidden=navigator.onLine!==false};addEventListener('online',()=>{netUp();toast('رجع الإنترنت ✓')});addEventListener('offline',netUp);netUp();
// ===================== أول مرة يفتح التطبيق =====================
(function onb(){if(ls.get('onbDone',false))return;const O=$('onb'),S=$('onbS'),D=[...$('onbD').children];O.hidden=false;let i=0;
  const go=n=>{i=n;S.children[i].scrollIntoView({behavior:'smooth',inline:'center'});};
  const done=()=>{setTimeout(()=>typeof deepLink==='function'&&deepLink(),600);ls.set('onbDone',true);O.classList.add('out');setTimeout(()=>O.hidden=true,500)};
  S.addEventListener('scroll',()=>{const n=Math.round(Math.abs(S.scrollLeft)/S.clientWidth);if(n!==i){i=n}D.forEach((d,k)=>d.classList.toggle('on',k===i));[...S.children].forEach((c,k)=>c.classList.toggle('in',k===i));$('onbNext').textContent=i===2?'يلا نبدي':'التالي'},{passive:true});
  S.children[0].classList.add('in');$('onbNext').onclick=()=>i>=2?done():go(i+1);$('onbSkip').onclick=done})();

// ===================== الملاحة داخل التطبيق (مثل ويز) =====================
// الطريق من OSRM (OpenStreetMap)، والبحث عن العناوين من Nominatim. بدون زحمة مباشرة: الزحمة من بلاغات الناس.
const ROUTERS=['https://router.project-osrm.org/route/v1/driving/','https://routing.openstreetmap.de/routed-car/route/v1/driving/'];
const LG=window.LANG||'ar',LI=LG==='ku'?1:LG==='en'?2:0,tl=(a,k,e)=>[a,k,e][LI];
let RT={dest:null,routes:[],sel:0,on:false,follow:true,muted:ls.get('navMute',false),said:{},lastReroute:0,off:0,prog:0,alertSaid:{}};
const m2=(a,b)=>dist(a,b)*1000;
const fmtD=m=>m<1000?Math.round(m/10)*10+' '+tl('متر','مەتر','m'):(m/1000).toFixed(m<10000?1:0)+' '+tl('كم','کم','km');
const fmtT=s=>{const mn=Math.max(1,Math.round(s/60));return mn<60?mn+' '+tl('دقيقة','خولەک','min'):Math.floor(mn/60)+tl(' س ',' ک ',' h ')+(mn%60)+tl(' د',' خ',' min')};
const clock=s=>{const d=new Date(Date.now()+s*1000);let h=d.getHours(),m=String(d.getMinutes()).padStart(2,'0');return LG==='en'?`${h%12||12}:${m} ${h<12?'AM':'PM'}`:`${h%12||12}:${m} ${h<12?tl('ص','پ.ن'):tl('م','د.ن')}`};
// ---- نص الاتجاهات بثلاث لغات
const DIRW={right:['يمين','ڕاست','right'],left:['يسار','چەپ','left'],'slight right':['يمين شوية','کەمێک ڕاست','slightly right'],'slight left':['يسار شوية','کەمێک چەپ','slightly left'],
  'sharp right':['يمين حاد','ڕاستی تیژ','sharp right'],'sharp left':['يسار حاد','چەپی تیژ','sharp left'],straight:['مستقيم','ڕاست بڕۆ','straight'],uturn:['يوتيرن','گەڕانەوە','U-turn']};
function say(st,short){const t=st.maneuver.type,mo=st.maneuver.modifier||'straight',nm=st.name||st.ref||'',dw=(DIRW[mo]||DIRW.straight)[LI];
  const onto=nm?tl(` على ${nm}`,` بۆ ${nm}`,` onto ${nm}`):'';
  if(t==='arrive')return tl('وصلت للمكان','گەیشتیت','You have arrived');
  if(t==='depart')return tl('انطلق','دەست پێبکە','Head out')+onto;
  if(t==='roundabout'||t==='rotary'||t==='roundabout turn'){const n=st.maneuver.exit;return n?tl(`بالفلكة اطلع من المخرج ${n}`,`لە فولکەکە لە دەرچەی ${n} دەرچۆ`,`At the roundabout take exit ${n}`)+onto:tl('ادخل الفلكة','بچۆ ناو فولکەکە','Enter the roundabout')+onto}
  if(mo==='uturn')return tl('استدر للخلف','بگەڕێوە','Make a U-turn')+onto;
  if(t==='fork')return tl(`عند التفرع خلّك ${dw}`,`لە لقەکە ${dw} بڕۆ`,`Keep ${dw} at the fork`)+onto;
  if(t==='merge')return tl('اندمج بالطريق','تێکەڵی ڕێگاکە ببە','Merge')+onto;
  if(t==='on ramp')return tl(`خذ المدخل ${dw}`,`چوونەژوورەوەی ${dw} بگرە`,`Take the ramp ${dw}`)+onto;
  if(t==='off ramp')return tl(`اطلع من المخرج ${dw}`,`لە دەرچەی ${dw} دەرچۆ`,`Take the exit ${dw}`)+onto;
  if(t==='end of road')return tl(`بنهاية الشارع لف ${dw}`,`لە کۆتایی شەقام ${dw} بسوڕێوە`,`At the end of the road turn ${dw}`)+onto;
  if(mo==='straight'||t==='new name'||t==='continue')return tl('استمر مستقيم','ڕاست بڕۆ','Continue straight')+onto;
  return tl(`لف ${dw}`,`${dw} بسوڕێوە`,`Turn ${dw}`)+onto}
const ARROW={straight:'M12 20V5M6 11l6-6 6 6',right:'M6 20v-6a4 4 0 0 1 4-4h9M14 5l5 5-5 5',left:'M18 20v-6a4 4 0 0 0-4-4H5M10 5l-5 5 5 5','slight right':'M8 20v-6l8-8M10 6h6v6','slight left':'M16 20v-6L8 6M14 6H8v6',
  'sharp right':'M7 4v9l9 7M16 13v7H9','sharp left':'M17 4v9l-9 7M8 13v7h7',uturn:'M8 20V9a4 4 0 0 1 8 0v4M12 10l4 4 4-4',round:'M12 21v-5M12 16a4 4 0 1 0-4-4M8 12l-3-3M5 9v4h4',arrive:'M6 21V4M6 4h11l-2 4 2 4H6'};
const arrowOf=st=>{const t=st.maneuver.type;if(t==='arrive')return ARROW.arrive;if(/roundabout|rotary/.test(t))return ARROW.round;return ARROW[st.maneuver.modifier]||ARROW.straight};
const arrSvg=(st,sz=40)=>`<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${arrowOf(st)}"/></svg>`;
// ---- الصوت: إضافة الجوال (APK) أو المتصفح
function speak(t){if(RT.muted||!t)return;const lang=LG==='en'?'en-US':'ar-SA';if(LG==='ku')return;   // ماكو صوت كوردي بأغلب الجوالات
  try{const P=window.Capacitor?.Plugins?.TextToSpeech;if(P){P.speak({text:t,lang,rate:1.0}).catch(()=>{});return}
    if(window.speechSynthesis){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang=lang;speechSynthesis.speak(u)}}catch(e){}}
const keepAwake=on=>{try{const K=window.Capacitor?.Plugins?.KeepAwake;if(K)on?K.keepAwake():K.allowSleep();else if(on&&navigator.wakeLock)navigator.wakeLock.request('screen').then(l=>RT.lock=l).catch(()=>{});else RT.lock?.release?.()}catch(e){}};
// ---- طبقات الطريق على الخريطة
function routeLayers(){if(!map.getStyle()||map.getSource('nav'))return;
  map.addSource('navalt',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addSource('nav',{type:'geojson',data:{type:'FeatureCollection',features:[]},lineMetrics:true});
  map.addLayer({id:'navalt',type:'line',source:'navalt',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':night?'#5b6f78':'#9fb1c2','line-width':7,'line-opacity':.85}});
  map.addLayer({id:'nav-case',type:'line',source:'nav',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#0b3d91','line-width':13}});
  map.addLayer({id:'nav',type:'line',source:'nav',layout:{'line-cap':'round','line-join':'round'},paint:{'line-width':8,'line-gradient':['interpolate',['linear'],['line-progress'],0,'#2f80ff',1,'#3fa0ff']}});
  map.addLayer({id:'nav-arrows',type:'symbol',source:'nav',layout:{'symbol-placement':'line','symbol-spacing':90,'text-field':'›','text-size':22,'text-keep-upright':false,'text-rotation-alignment':'map','text-font':(map.getStyle().layers.find(l=>l.type==='symbol'&&Array.isArray(l.layout?.['text-font']))||{}).layout?.['text-font']||['Noto Sans Regular']},paint:{'text-color':'#fff','text-opacity':.85}});
  map.on('click','navalt',e=>{const i=+e.features[0]?.properties?.i;if(Number.isFinite(i))pickRoute(i)})}
function drawRoutes(){routeLayers();const R=RT.routes,s=R[RT.sel];if(!map.getSource('nav'))return;
  map.getSource('navalt').setData({type:'FeatureCollection',features:RT.on?[]:R.map((r,i)=>i===RT.sel?null:{type:'Feature',properties:{i},geometry:r.geometry}).filter(Boolean)});
  map.getSource('nav').setData(s?{type:'Feature',properties:{},geometry:s.geometry}:{type:'FeatureCollection',features:[]});paintProg()}
function paintProg(){if(!map.getLayer('nav'))return;const s=RT.routes[RT.sel];const f=RT.on&&s?Math.min(.999,Math.max(0,RT.prog/s.distance)):0;
  map.setPaintProperty('nav','line-gradient',f>0.002?['step',['line-progress'],night?'#55636b':'#9aa7b0',f,'#2f80ff']:['interpolate',['linear'],['line-progress'],0,'#2f80ff',1,'#3fa0ff'])}
// ---- جلب الطريق
async function fetchRoutes(from,to){
  for(const base of ROUTERS){try{const r=await fetch(`${base}${from[0]},${from[1]};${to[0]},${to[1]}?overview=full&geometries=geojson&steps=true&alternatives=true`);if(!r.ok)continue;
    const j=await r.json();if(j.code==='Ok'&&j.routes?.length)return j.routes.map(prep)}catch(e){}}
  throw new Error('route')}
function prep(r){const c=r.geometry.coordinates,cum=[0];for(let i=1;i<c.length;i++)cum.push(cum[i-1]+m2(c[i-1],c[i]));
  let acc=0;const steps=r.legs[0].steps.map(st=>{const o={...st,at:acc};acc+=st.distance;return o});return{...r,cum,steps}}
// ---- معاينة الطريق
async function startRoute(dest){
  if(!meLL){toast(tl('ننتظر موقعك…','چاوەڕێی شوێنەکەتین…','Waiting for your location…'));return locate(15,()=>meLL&&startRoute(dest))}
  if(openId||poiOpen)closeDetail();$('guest').hidden=true;$('cards').classList.add('off');
  RT={...RT,dest:{name:dest.name||tl('المكان المختار','شوێنی هەڵبژێردراو','Selected place'),lat:+dest.lat,lng:+dest.lng,k:dest.k||'pin'},routes:[],sel:0,on:false};
  const R=$('rSheet');R.hidden=false;R.innerHTML=`<div class="rhead"><span class="rdot"></span><div><small>${tl('إلى','بۆ','To')}</small><b>${esc(RT.dest.name)}</b></div><button class="x" id="rX">${ic('close',20)}</button></div><div class="rload"><i></i><i></i><i></i></div>`;
  $('rX').onclick=endRoute;destMarker(RT.dest);
  try{RT.routes=await fetchRoutes(meLL,[RT.dest.lng,RT.dest.lat])}catch(e){R.querySelector('.rload').outerHTML=`<p class="hint" style="text-align:center">${tl('ما قدرنا نحسب الطريق. تأكد من الإنترنت وحاول مرة ثانية.','نەمانتوانی ڕێگا حیساب بکەین. ئینتەرنێت بپشکنە.','Couldn’t get a route. Check your internet and try again.')}</p><button class="btn ghost" id="rRetry">${tl('حاول مرة ثانية','دووبارە هەوڵ بدەرەوە','Try again')}</button>`;$('rRetry').onclick=()=>startRoute(RT.dest);return}
  drawRoutes();drawPreview();fitRoute()}
function fitRoute(){const s=RT.routes[RT.sel];if(!s)return;const b=new maplibregl.LngLatBounds(meLL,meLL);s.geometry.coordinates.forEach(c=>b.extend(c));
  map.fitBounds(b,{padding:{top:90,bottom:($('rSheet').offsetHeight||260)+30,left:40,right:40},pitch:0,bearing:0,duration:1200,maxZoom:16.5})}
function pickRoute(i){RT.sel=i;drawRoutes();drawPreview()}
function drawPreview(){const R=$('rSheet'),best=Math.min(...RT.routes.map(r=>r.duration));
  const al=nearAlerts(RT.routes[RT.sel]).length;
  R.innerHTML=`<div class="rhead"><span class="rdot"></span><div><small>${tl('إلى','بۆ','To')}</small><b>${esc(RT.dest.name)}</b></div><button class="x" id="rX">${ic('close',20)}</button></div>
  <div class="ropts">${RT.routes.map((r,i)=>`<button class="ropt ${i===RT.sel?'on':''}" data-i="${i}"><b>${fmtT(r.duration)}</b><span>${fmtD(r.distance)}</span>${r.duration===best?`<em>${tl('الأسرع','خێراترین','Fastest')}</em>`:''}${esc(r.legs[0].summary||'')?`<small>${tl('عبر','بە','via')} ${esc(r.legs[0].summary)}</small>`:''}</button>`).join('')}</div>
  ${al?`<div class="ralert">${ic('alert',16)} ${al} ${tl('بلاغ على هذا الطريق (زحمة، سيطرة…)','ڕاپۆرت لەسەر ئەم ڕێگایە','report(s) on this route')}</div>`:''}
  <div class="rmeta">${tl('توصل الساعة','دەگەیت لە','Arrive at')} <b>${clock(RT.routes[RT.sel].duration)}</b> · ${tl('بدون زحمة مباشرة','بێ قەرەباڵغی ڕاستەوخۆ','no live traffic')}</div>
  <button class="btn go" id="rGo">${ic('nav',22,2.4)} ${tl('ابدأ','دەست پێبکە','Start')}</button>
  <button class="link dark" id="rExt">${tl('أو افتح بقوقل ماب / ويز','یان لە گووگڵ ماپ / Waze بیکەرەوە','Or open in Google Maps / Waze')}</button>`;
  $('rX').onclick=endRoute;R.querySelector('.ropts').onclick=e=>{const b=e.target.closest('[data-i]');if(b)pickRoute(+b.dataset.i)};
  $('rGo').onclick=beginNav;$('rExt').onclick=()=>{const d=RT.dest;endRoute();goTo({...d},true)}}
let dMk=null;function destMarker(d){dMk?.remove();const el=document.createElement('div');el.className='dmk';el.innerHTML=`<span>${ic(d.k&&KI[d.k]?KI[d.k]:'flag',20,2.3)}</span>`;dMk=new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat([d.lng,d.lat]).addTo(map)}
// ---- الملاحة خطوة بخطوة
function beginNav(){const s=RT.routes[RT.sel];if(!s)return;RT.on=true;RT.follow=true;RT.said={};RT.alertSaid={};RT.prog=0;RT.idx=0;RT.t0=Date.now();
  $('rSheet').hidden=true;document.body.classList.add('navmode');if(me){me.setPitchAlignment('viewport');me.setRotationAlignment('viewport');me.setRotation(0);me.getElement().classList.add('puck')}$('navUI').hidden=false;drawRoutes();keepAwake(true);startWatch();
  if(window.Capacitor?.Plugins?.TextToSpeech===undefined&&!window.speechSynthesis&&!RT.muted&&LG!=='ku')toast(tl('الصوت مو مدعوم بهذا الجهاز','دەنگ پشتگیری ناکرێت','Voice isn’t supported here'));
  speak(say(s.steps[0])+'. '+(s.steps[1]?tl('بعدها ','دواتر ','Then ')+say(s.steps[1]):''));navUpdate(null,true)}
function endRoute(){if(me&&me.getElement().classList.contains('puck')){me.getElement().classList.remove('puck');me.setPitchAlignment('map');me.setRotationAlignment('map');if(lastHead!=null)me.setRotation(lastHead)}RT.on=false;RT.routes=[];RT.dest=null;$('rSheet').hidden=true;$('navUI').hidden=true;document.body.classList.remove('navmode');dMk?.remove();dMk=null;keepAwake(false);
  try{window.speechSynthesis?.cancel()}catch(e){}drawRoutes();if(mode==='guest'){$('guest').hidden=false;$('cards').classList.remove('off');map.easeTo({pitch:P3(),bearing:-12,zoom:Math.min(map.getZoom(),15),padding:{top:0,bottom:0,left:0,right:0},duration:900})}}
// نقطة على الطريق: أقرب قطعة لمكانك
function snap(p){const s=RT.routes[RT.sel],c=s.geometry.coordinates;let best=1e9,bi=0,bt=0;const from=Math.max(0,(RT.idx||0)-30),to=Math.min(c.length-1,(RT.idx||0)+120);
  const scan=(a,b)=>{for(let i=a;i<b;i++){const A=c[i],B=c[i+1],kx=Math.cos(A[1]*Math.PI/180)*111320,ky=110540;const ax=(B[0]-A[0])*kx,ay=(B[1]-A[1])*ky,px=(p[0]-A[0])*kx,py=(p[1]-A[1])*ky;
    const L=ax*ax+ay*ay,t=L?Math.max(0,Math.min(1,(px*ax+py*ay)/L)):0,dx=px-t*ax,dy=py-t*ay,d=Math.hypot(dx,dy);if(d<best){best=d;bi=i;bt=t}}};
  scan(from,to);if(best>80)scan(0,c.length-1);RT.idx=bi;return{off:best,along:s.cum[bi]+bt*(s.cum[bi+1]-s.cum[bi]),i:bi}}
function navUpdate(p,first){if(!RT.on)return;const s=RT.routes[RT.sel];if(!s||!meLL)return;
  const sn=snap(meLL);RT.prog=sn.along;paintProg();
  // طلعت من الطريق؟ نحسب طريق جديد
  if(sn.off>45){RT.off++;if(RT.off>=2&&Date.now()-RT.lastReroute>12000){RT.lastReroute=Date.now();RT.off=0;reroute();return}}else RT.off=0;
  const left=s.distance-RT.prog;
  if(m2(meLL,[RT.dest.lng,RT.dest.lat])<35||left<25){arrived();return}
  const nx=s.steps.findIndex(st=>st.at>RT.prog+3),st=nx>=0?s.steps[nx]:s.steps[s.steps.length-1],dTo=Math.max(0,(nx>=0?st.at:s.distance)-RT.prog),after=nx>=0?s.steps[nx+1]:null;
  const remT=s.duration*(left/s.distance);
  $('nArr').innerHTML=arrSvg(st,44);$('nDist').textContent=fmtD(dTo);$('nTxt').textContent=say(st);
  $('nNext').hidden=!after||dTo>400;if(after)$('nNext').innerHTML=`${tl('بعدها','دواتر','Then')} ${arrSvg(after,18)} ${esc(say(after))}`;
  $('nEta').textContent=fmtT(remT);$('nLeft').textContent=fmtD(left);$('nClock').textContent=clock(remT);
  const sp=p?.coords?.speed;$('nSpeed').hidden=!(sp>=0);if(sp>=0)$('nSpeed').querySelector('b').textContent=Math.round(sp*3.6);
  // الصوت قبل المنعطف: 500 متر، 150 متر، وهسه
  const key=nx+'';for(const [lim,tag] of [[500,'a'],[150,'b'],[35,'c']])if(dTo<=lim&&!RT.said[key+tag]&&!(tag==='a'&&dTo<200)){RT.said[key+tag]=1;
    speak(tag==='c'?say(st):tl(`بعد ${fmtD(dTo)}، `,`دوای ${fmtD(dTo)}، `,`In ${fmtD(dTo)}, `)+say(st));break}
  alertAhead(s,sn);
  // الكاميرا تلحكك 3D
  if(RT.follow){let br=p?.coords?.heading;if(!(p?.coords?.speed>1.5)||br==null||isNaN(br)){const c=s.geometry.coordinates,j=Math.min(c.length-1,sn.i+3);br=bearing(meLL,c[j])}
    const z=p?.coords?.speed>16?15.6:p?.coords?.speed>9?16.4:17.2;
    map.easeTo({center:meLL,bearing:br,pitch:62,zoom:z,padding:{top:Math.round(innerHeight*.42),bottom:90,left:0,right:0},duration:first?1200:900,easing:t=>t})}}
const bearing=(a,b)=>{const r=Math.PI/180,y=Math.sin((b[0]-a[0])*r)*Math.cos(b[1]*r),x=Math.cos(a[1]*r)*Math.sin(b[1]*r)-Math.sin(a[1]*r)*Math.cos(b[1]*r)*Math.cos((b[0]-a[0])*r);return(Math.atan2(y,x)/r+360)%360};
async function reroute(){toast(tl('نحسب طريق جديد…','ڕێگای نوێ حیساب دەکەین…','Rerouting…'));speak(tl('نحسب طريق جديد','ڕێگای نوێ','Rerouting'));
  try{const r=await fetchRoutes(meLL,[RT.dest.lng,RT.dest.lat]);RT.routes=r;RT.sel=0;RT.idx=0;RT.said={};drawRoutes();navUpdate(null)}catch(e){}}
function arrived(){speak(tl('وصلت للمكان','گەیشتیت','You have arrived'));const d=RT.dest;
  $('navUI').hidden=true;modal(`<div class="arrived"><span>${ic('flag',34,2.2)}</span><h3>${tl('وصلت!','گەیشتیت!','You’ve arrived!')}</h3><p class="hint">${esc(d.name)}</p></div>`);endRoute()}
// ---- بلاغات الطريق (مثل ويز): زحمة، حادث، شرطة، سيطرة، طريق مسدود، خطر
const ALT={jam:['زحمة','قەرەباڵغی','Traffic jam','#e11d48','car'],accident:['حادث','ڕووداو','Accident','#f97316','crash'],police:['شرطة','پۆلیس','Police','#2563eb','shield'],
  checkpoint:['سيطرة','خاڵی پشکنین','Checkpoint','#7c3aed','barrier'],closed:['طريق مسدود','ڕێگا داخراوە','Road closed','#475569','noentry'],hazard:['خطر بالطريق','مەترسی','Hazard','#ca8a04','warn']};
const ALIVE=60*60000;let alerts=[];
const liveAlerts=()=>alerts.filter(a=>Date.now()-(a.at||0)<ALIVE&&ALT[a.type]);
function alertGeo(){return{type:'FeatureCollection',features:liveAlerts().map(a=>({type:'Feature',properties:{t:a.type,id:a._id},geometry:{type:'Point',coordinates:[+a.lng,+a.lat]}}))}}
function alertLayers(){if(!map.getStyle()||map.getSource('alerts'))return;for(const k in ALT)if(!map.hasImage('al-'+k))map.addImage('al-'+k,badgeImage(ALT[k][3],ALT[k][4]),{pixelRatio:2});
  map.addSource('alerts',{type:'geojson',data:alertGeo()});
  map.addLayer({id:'alerts',type:'symbol',source:'alerts',layout:{'icon-image':['concat','al-',['get','t']],'icon-anchor':'bottom','icon-allow-overlap':true,'icon-size':['interpolate',['linear'],['zoom'],9,.45,14,.75,17,.95]}});
  map.on('click','alerts',e=>{const f=e.features[0];if(!f)return;const a=alerts.find(x=>x._id===f.properties.id);if(!a)return;const T=ALT[a.type];
    modal(`<div class="altm" style="--c:${T[3]}"><span>${ic(T[4],30,2.2)}</span><h3>${T[LI]}</h3><p class="hint">${relT(a.at)}${a.n>1?' · '+a.n+tl(' بلاغات',' ڕاپۆرت',' reports'):''}</p></div>`)})}
function drawAlerts(){alertLayers();map.getSource('alerts')?.setData(alertGeo())}
const nearAlerts=r=>{if(!r)return[];const c=r.geometry.coordinates;return liveAlerts().filter(a=>{for(let i=0;i<c.length;i+=3)if(m2(c[i],[+a.lng,+a.lat])<60)return true;return false})};
function alertAhead(s,sn){const c=s.geometry.coordinates;for(const a of liveAlerts()){if(RT.alertSaid[a._id])continue;const p=[+a.lng,+a.lat];
  for(let i=sn.i;i<Math.min(c.length,sn.i+400);i+=2){if(m2(c[i],p)<50){const d=s.cum[i]-RT.prog;if(d>0&&d<400){RT.alertSaid[a._id]=1;const T=ALT[a.type];
    $('nAlert').hidden=false;$('nAlert').style.setProperty('--c',T[3]);$('nAlert').innerHTML=`${ic(T[4],20,2.2)} ${T[LI]} · ${fmtD(d)}`;clearTimeout(RT.at);RT.at=setTimeout(()=>$('nAlert').hidden=true,9000);
    speak(tl(`انتبه، ${T[0]} بعد ${fmtD(d)}`,'',`Caution, ${T[2]} in ${fmtD(d)}`))}break}}}}
function reportRoad(){const html=`<h3>${tl('شنو بالطريق؟','چی لە ڕێگادایە؟','What’s on the road?')}</h3><p class="hint">${tl('ينحط بمكانك هسه، ويطلع للكل لمدة ساعة.','لە شوێنی ئێستات دادەنرێت و بۆ ماوەی کاتژمێرێک دەردەکەوێت.','Placed at your location, visible to everyone for an hour.')}</p>
  <div class="altgrid">${Object.entries(ALT).map(([k,T])=>`<button data-t="${k}" style="--c:${T[3]}"><span>${ic(T[4],26,2.2)}</span>${T[LI]}</button>`).join('')}</div>`;modal(html);
  $('mBody').querySelector('.altgrid').onclick=async e=>{const b=e.target.closest('[data-t]');if(!b)return;if(!meLL)return toast(tl('ما عرفنا مكانك','شوێنەکەت نەزانرا','Location unknown'));
    const near=liveAlerts().find(a=>a.type===b.dataset.t&&m2(meLL,[+a.lng,+a.lat])<120);
    try{const uid=await Auth.anon();if(near)await DB.update('alerts',near._id,{n:(near.n||1)+1,at:Date.now()});else await DB.add('alerts',{type:b.dataset.t,lat:+meLL[1].toFixed(5),lng:+meLL[0].toFixed(5),uid,n:1,at:Date.now()});
      $('modal').hidden=true;tick();toast(tl('وصل ✓ شكرًا، ينفع الكل','گەیشت ✓ سوپاس','Thanks ✓ reported'))}catch(err){toast(errMsg(err))}}}
// ---- البحث عن أي مكان (عنوان، شارع، منطقة)
let wT=null,wLast=0;
function openWhere(){if(openId||poiOpen)closeDetail();$('guest').hidden=true;$('wSheet').hidden=false;$('wq').value='';$('wRes').innerHTML=whereLocal('');setTimeout(()=>$('wq').focus(),60)}
function closeWhere(){$('wSheet').hidden=true;if(mode==='guest'&&!RT.dest)$('guest').hidden=false}
function whereLocal(q){const n=nrm(q),o=origin();const items=[...shops.map(s=>({name:s.name,k:'sarafa',lat:+s.lat,lng:+s.lng})),...userPlaces.map(x=>({name:x.name,k:x.cat,lat:+x.lat,lng:+x.lng}))]
    .filter(x=>!n||nrm(x.name).includes(n)).map(x=>({...x,km:dist(o,[x.lng,x.lat])})).sort((a,b)=>a.km-b.km).slice(0,n?6:4);
  const rec=n?[]:recent().slice(0,4);
  return (rec.length?`<div class="wl">${tl('شفتها مؤخرًا','دواتر بینیوتن','Recent')}</div>`+rec.map(r=>wRow({name:r.name,k:r.id?'sarafa':r.k,lat:r.lat,lng:r.lng})).join(''):'')+
    (items.length?`<div class="wl">${n?tl('بالتطبيق','لە ئەپەکەدا','In the app'):tl('قريب منك','نزیکت','Near you')}</div>`+items.map(wRow).join(''):'')}
const wRow=(x,sub)=>`<button class="wrow" data-lat="${x.lat}" data-lng="${x.lng}" data-name="${esc(x.name)}" data-k="${esc(x.k||'')}"><span class="ico" style="--c:${KC[x.k]||'#475569'}">${ic(KC[x.k]?KI[x.k]:'gmap',20)}</span><span class="t"><b>${esc(x.name)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span>${meLL?`<span class="km">${fmtD(m2(meLL,[x.lng,x.lat]))}</span>`:''}</button>`;
async function whereSearch(q){if(q.trim().length<3){$('wRes').innerHTML=whereLocal(q);return}
  const local=whereLocal(q);$('wRes').innerHTML=local+`<div class="wl">${tl('بالخريطة','لە نەخشەدا','On the map')}</div><div class="rload"><i></i><i></i><i></i></div>`;
  const wait=Math.max(0,1100-(Date.now()-wLast));await new Promise(r=>setTimeout(r,wait));wLast=Date.now();
  try{const o=origin(),vb=[o[0]-1.2,o[1]+1.2,o[0]+1.2,o[1]-1.2].join(',');
    const r=await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&countrycodes=iq&limit=8&viewbox=${vb}&accept-language=${LG==='ku'?'ckb,ar':LG}`);const j=await r.json();
    if($('wq').value!==q)return;
    $('wRes').innerHTML=local+`<div class="wl">${tl('بالخريطة','لە نەخشەدا','On the map')}</div>`+(j.length?j.map(x=>{const parts=String(x.display_name).split(',');return wRow({name:x.name||parts[0],lat:+x.lat,lng:+x.lon},parts.slice(1,4).join('،'))}).join(''):`<p class="hint" style="text-align:center">${tl('ما لكينا شي بهالاسم','هیچ نەدۆزرایەوە','Nothing found')}</p>`)}
  catch(e){$('wRes').innerHTML=local+`<p class="hint" style="text-align:center">${tl('البحث يحتاج إنترنت','گەڕان ئینتەرنێتی دەوێت','Search needs internet')}</p>`}}
$('wq').addEventListener('input',()=>{clearTimeout(wT);const q=$('wq').value;wT=setTimeout(()=>whereSearch(q),450)});
$('wRes').onclick=e=>{const b=e.target.closest('.wrow');if(!b)return;closeWhere();startRoute({name:b.dataset.name,lat:+b.dataset.lat,lng:+b.dataset.lng,k:b.dataset.k||null})};
$('wBack').onclick=closeWhere;$('whereBtn').onclick=openWhere;$('repBtn').onclick=reportRoad;$('nRep').onclick=reportRoad;
// ---- ضغطة طويلة على الخريطة: «وديني هنا»
let lp=null;const lpCancel=()=>{clearTimeout(lp);lp=null};
map.on('touchstart',e=>{if(e.originalEvent.touches?.length>1||mode!=='guest'||RT.on)return;lpCancel();const ll=e.lngLat;lp=setTimeout(()=>{lp=null;tick();dropPin(ll)},650)});
map.on('touchmove',lpCancel);map.on('touchend',lpCancel);map.on('dragstart',lpCancel);
map.on('contextmenu',e=>{if(mode==='guest'&&!RT.on)dropPin(e.lngLat)});
function dropPin(ll){destMarker({lat:ll.lat,lng:ll.lng,k:null});modal(`<h3>${tl('هذا المكان','ئەم شوێنە','This place')}</h3><p class="hint" dir="ltr" style="text-align:center">${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}</p>
  <button class="btn" id="pinGo">${ic('nav',20,2.4)} ${tl('وديني هنا','بمبە ئێرە','Take me here')}</button><button class="btn ghost" id="pinShare">${ic('share',18)} ${tl('شارك المكان','هاوبەشی بکە','Share location')}</button>`);
  $('pinGo').onclick=()=>{$('modal').hidden=true;startRoute({lat:ll.lat,lng:ll.lng})};
  $('pinShare').onclick=()=>{const t=`https://maps.google.com/?q=${ll.lat.toFixed(6)},${ll.lng.toFixed(6)}`;if(navigator.share)navigator.share({text:t}).catch(()=>{});else window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank')};
  $('mClose').addEventListener('click',()=>{if(!RT.dest){dMk?.remove();dMk=null}},{once:true})}
// ---- أزرار الملاحة
$('nEnd').onclick=()=>{endRoute();toast(tl('انتهت الملاحة','ڕێنمایی کۆتایی هات','Navigation ended'))};
$('nMute').onclick=()=>{RT.muted=!RT.muted;ls.set('navMute',RT.muted);$('nMute').classList.toggle('off',RT.muted);if(RT.muted)try{speechSynthesis.cancel()}catch(e){}toast(RT.muted?tl('الصوت مطفي','دەنگ کوژاوەتەوە','Voice off'):tl('الصوت شغال','دەنگ هەڵکراوە','Voice on'))};
$('nMute').classList.toggle('off',RT.muted);
$('nCenter').onclick=()=>{RT.follow=true;$('nCenter').hidden=true;navUpdate(null,true)};
$('nOver').onclick=()=>{RT.follow=false;$('nCenter').hidden=false;const s=RT.routes[RT.sel];if(!s)return;const b=new maplibregl.LngLatBounds(meLL,meLL);s.geometry.coordinates.forEach(c=>b.extend(c));map.fitBounds(b,{padding:{top:200,bottom:140,left:40,right:40},pitch:0,bearing:0,duration:1000})};
map.on('dragstart',e=>{if(RT.on&&e.originalEvent){RT.follow=false;$('nCenter').hidden=false}});
map.on('style.load',()=>{setTimeout(()=>{routeLayers();drawRoutes();drawAlerts()},50)});
navTick=p=>{if(RT.on)navUpdate(p)};

// ===================== إعدادات من لوحة التحكم =====================
function applyCfg(){
  const on=k=>cfg.tabs?.[k]!==false;
  $('gKind').querySelectorAll('button').forEach(b=>b.hidden=!on(b.dataset.k));
  if(!on(kind)){const f=['sarafa','bank','atm','fuel','mech'].find(on);if(f&&mode==='guest')setKind(f);else if(f)kind=f}
  if(mode==='guest')requestAnimationFrame(()=>{paintKind(kind);measureSheet()});
  const n=$('notice');n.hidden=!cfg.notice;n.textContent=cfg.notice||'';n.className='notice '+(cfg.noticeColor||'g');
  filterPlaces();
}

// ===================== تشغيل =====================
$('goOwner').disabled=$('goGuest').disabled=true;
(async()=>{
  try{
    await Auth.init();
    if(DEMO){$('demo').hidden=false;seedDemo()}
    DB.watch('config',{},rows=>{const c=rows.find(r=>r._id==='app');cfg={...CFG0,...(c||{})};cfg.tabs={...CFG0.tabs,...(c?.tabs||{})};delete cfg._id;applyCfg();if(mode==='guest')renderGuest()});
    DB.watch('hidePoi',{},rows=>{hiddenPoi=new Set(rows.map(r=>r.key||r._id));dedC.key='';if(mode==='guest')refreshPois()});
    DB.watch('places',{},r=>{allPlaces=r;filterPlaces()});
    DB.watch('alerts',{},r=>{alerts=r;drawAlerts()});
    DB.watch('reviews',{where:[['approved','==',true]]},r=>{reviews=r;if(mode==='guest'){renderGuest();if(openId)drawDetail()}});setInterval(()=>drawAlerts(),60000);
    $('goOwner').disabled=$('goGuest').disabled=false;loadMe();ls.get('onbDone',false)&&deepLink();
    DB.query('shops',{}).then(r=>{const v=r.filter(visible),o=v.filter(s=>status(s).open===true).length;
      const np=Object.keys(PS.items).length;$('miniStats').innerHTML=(v.length?`<div><b>${v.length}</b>صرافة مسجلة</div><div><b>${o}</b>مفتوحة هسه</div>`:'')+(np?`<div><b>${np.toLocaleString('en')}</b>مكان على الخريطة</div>`:'')}).catch(()=>{});
  }catch(e){toast('ما قدرنا نتصل بالسيرفر، تأكد من الإنترنت وافتح التطبيق مرة ثانية')}
})();
if('serviceWorker' in navigator&&location.protocol==='https:'&&location.hostname!=='localhost')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
