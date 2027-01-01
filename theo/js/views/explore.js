// Theo's Explorer, moved in from its own app. Same pages, same saved searches, same key.
// New here: every search leaves a trace of what he is curious about, and each page leads on to other areas.
import {getCfg} from '../coach.js';
import {state,log,interest} from '../store.js';
import {coin,passes} from '../ui.js';
import {keep} from '../words.js';
import {complete} from '../day.js';
import {syncSoon} from '../sync.js';


let root,out,form,qIn,goBtn,recentEl;
const STARTERS=['Diego Maradona','volcano','generous','fraction','세종대왕','지구 온난화'];

const EXAMPLE={ok:true,lang:'en',title:'Diego Maradona',kindLabel:'Soccer legend',partOfSpeech:'',sayIt:'DYAY-go mah-rah-DOH-nah',
meaning:'An Argentine soccer player, famous for amazing dribbling. Many people call him one of the greatest players ever.',
bigIdea:'He led Argentina to win the 1986 World Cup.',imageTitle:'Diego Maradona',theme:{accent:'#3A8FD0'},
blocks:[
{type:'stats',size:'full',title:'By the numbers',items:[{value:'1',label:'World Cup won (1986)'},{value:'4',label:'World Cups played'},{value:'91',label:'Games for Argentina'},{value:'34',label:'Goals for Argentina'}]},
{type:'timeline',size:'full',title:'His life',items:[{year:'1960',text:'Born near Buenos Aires, Argentina.'},{year:'1976',text:'Plays his first pro game at 15, for Argentinos Juniors.'},{year:'1982',text:'Moves to Barcelona in Spain.'},{year:'1984',text:'Joins Napoli in Italy and becomes a hero there.'},{year:'1986',text:'Wins the World Cup as Argentina\u2019s captain.'},{year:'1990',text:'Reaches the World Cup final again.'},{year:'2020',text:'Dies at age 60.'}]},
{type:'map',size:'full',title:'Where he played',places:[{name:'Buenos Aires',lat:-34.6,lon:-58.38,years:'1976\u20131982',text:'Argentinos Juniors and Boca Juniors'},{name:'Barcelona',lat:41.39,lon:2.17,years:'1982\u20131984',text:'FC Barcelona'},{name:'Naples',lat:40.85,lon:14.27,years:'1984\u20131991',text:'Napoli: won 2 Italian league titles'},{name:'Seville',lat:37.39,lon:-5.98,years:'1992\u20131993',text:'Sevilla'},{name:'Mexico City',lat:19.3,lon:-99.15,years:'1986',text:'Won the World Cup final here'}]},
{type:'facts',size:'half',title:'Wow facts',items:['In 1986 he dribbled past five English players to score what FIFA fans voted the Goal of the Century.','In Naples, people painted huge murals of him on city walls.']},
{type:'translation',size:'third',word:'디에고 마라도나',sayIt:'Di-e-go Ma-ra-do-na',note:'In Korean, 축구 선수 means soccer player.'},
{type:'explore',size:'third',items:['Lionel Messi','World Cup','Argentina','Pelé']},
{type:'quiz',question:'Which country did Maradona win the World Cup with?',options:['Brazil','Argentina','Italy'],answer:1,why:'He was Argentina\u2019s captain when they won in 1986.'}]};

const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const hasKo=s=>/[\u3131-\u318E\uAC00-\uD7A3]/.test(s);
const T={
en:{idea:'Idea',example:'Example',say:'Say it: ',big:'Big idea: ',hear:'Hear it',photoBy:'Wikipedia',stats:'By the numbers',timeline:'Timeline',map:'On the map',gallery:'Pictures',facts:'Wow facts',story:'The story',compare:'Compare',parts:'Parts',steps:'How it happens',ladder:'Word ladder',
ladderNote:w=>'From strongest to weakest. Where does '+w+' fit?',math:'Picture it',top:'Top: ',topT:'how many pieces you have.',bottom:'Bottom: ',bottomT:'how many equal pieces in all.',groupsT:(g,e)=>g+' groups of '+e,
analogy:"It's like…",translation:'In Korean',tLang:'ko',tVoice:'ko-KR',hearT:'Hear it in Korean',examples:'Real-life examples',sentences:'See it in a sentence',sameOpposite:'Same and opposite',similar:'Similar: ',opposite:'Opposite: ',wordFamily:'Word family',useIt:'Use it today',
explore:'Explore next',exploreNote:'Tap one to keep going.',quiz:'Quick check',yes:'Yes! ',exNote:'This is an example page. Search anything to make a new one.',voice:'en-US',
exploring:q=>'Exploring "'+q+'"…',finding:'Designing a page just for this. It can take about 20 seconds.',another:'Let\u2019s try another one',notFound:'I couldn\u2019t find that one.',oops:'Oops',
noKey:'A grown-up needs to add a Claude key first, in the 어른용 screen.',ready:'Almost ready!',auth:'The API key isn\u2019t working. A grown-up should check it in settings.',rate:'Lots of searches! Take a short break and try again.',offline:'No internet right now. Things you searched before still work.',fail:'Something went wrong. Try again in a moment.',again:'Try again',recent:'Recent:',tryL:'Try:'},
ko:{idea:'궁금한 것',example:'예시',say:'한자: ',big:'핵심: ',hear:'들어 보기',photoBy:'위키백과',stats:'숫자로 보기',timeline:'연표',map:'지도로 보기',gallery:'사진',facts:'놀라운 사실',story:'이야기',compare:'비교해 보기',parts:'구조',steps:'이렇게 일어나요',ladder:'낱말 사다리',
ladderNote:w=>'센 말부터 약한 말까지. '+w+'은(는) 어디쯤일까요?',math:'그림으로 보기',top:'위: ',topT:'내가 가진 조각 수',bottom:'아래: ',bottomT:'똑같이 나눈 전체 조각 수',groupsT:(g,e)=>e+'개씩 '+g+'묶음',
analogy:'이건 마치…',translation:'영어로는',tLang:'en',tVoice:'en-US',hearT:'영어로 들어 보기',examples:'실제로 볼 수 있는 곳',sentences:'문장으로 보기',sameOpposite:'비슷한 말, 반대말',similar:'비슷한 말: ',opposite:'반대말: ',wordFamily:'함께 쓰는 말',useIt:'오늘 써 보기',
explore:'더 알아보기',exploreNote:'눌러서 계속 알아봐요.',quiz:'퀴즈',yes:'정답! ',exNote:'예시 화면이에요. 궁금한 걸 검색해 보세요.',voice:'ko-KR',
exploring:q=>'"'+q+'" 알아보는 중…',finding:'이 주제만을 위한 화면을 만들고 있어요. 20초쯤 걸릴 수 있어요.',another:'다른 걸 찾아볼까요?',notFound:'그건 찾지 못했어요.',oops:'앗!',
noKey:'어른이 먼저 Claude API 키를 넣어야 해요. 어른용 버튼을 2초 동안 눌러 주세요.',ready:'거의 다 됐어요!',auth:'API 키가 작동하지 않아요. 어른이 설정을 확인해 주세요.',rate:'검색을 많이 했어요! 잠깐 쉬었다가 다시 해 봐요.',offline:'지금은 인터넷이 안 돼요. 전에 찾아본 건 볼 수 있어요.',fail:'문제가 생겼어요. 잠시 후 다시 해 봐요.',again:'다시 하기',recent:'최근:',tryL:'해 보기:'}};
let L=T.en,stamp=null,ctl=null,current='';
let recent=store.get('te-recent',[]);
const cache=store.get('te-c2',{});
let cfg=getCfg();

function el(tag,attrs,...kids){const e=document.createElement(tag);for(const k in attrs||{}){if(k==='class')e.className=attrs[k];else if(k==='on')e.onclick=attrs[k];else e.setAttribute(k,attrs[k])}for(const c of kids.flat()){if(c==null||c===false)continue;e.append(c instanceof Node?c:String(c))}return e}
const str=v=>typeof v==='string'?v.trim():(v==null?'':String(v));
const arr=v=>Array.isArray(v)?v:[];

const canSpeak='speechSynthesis' in window;
function speak(text,lang){if(!canSpeak)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=lang;u.rate=.85;speechSynthesis.speak(u)}catch{}}
const SPK='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>';
function spkBtn(text,lang,label){if(!canSpeak)return null;const b=el('button',{class:'spk',type:'button','aria-label':label,on:()=>speak(text,lang)});b.innerHTML=SPK;return b}

/* Photos: Wikipedia's page image, sized by Wikipedia itself */
const imgMemo=store.get('te-img3',{});
async function wikiPic(title,size){title=str(title);if(!title)return null;const k=title+'|'+size;if(k in imgMemo)return imgMemo[k];
try{const u='https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize='+size+'&titles='+encodeURIComponent(title);
const r=await fetch(u);if(!r.ok)return null;const j=await r.json();const pg=j&&j.query&&j.query.pages&&j.query.pages[0];
const src=pg&&pg.thumbnail&&pg.thumbnail.source;const ok=src&&/^https:\/\/upload\.wikimedia\.org\//.test(src)?src:null;
imgMemo[k]=ok;const ks=Object.keys(imgMemo);if(ks.length>300)delete imgMemo[ks[0]];store.set('te-img3',imgMemo);return ok}catch{return null}}
function picInto(box,title,size,alt,onFail){const my=stamp;wikiPic(title,size).then(src=>{if(stamp!==my)return;if(!src){onFail&&onFail();return}
const i=el('img',{src,alt:alt||'',decoding:'async'});i.onerror=()=>onFail&&onFail();box.classList.remove('wait');box.prepend(i)})}

/* Map: Leaflet, loaded only when a page has a map */
let leafletP=null;
function loadLeaflet(){if(window.L_)return Promise.resolve(window.L_);if(leafletP)return leafletP;
leafletP=new Promise((res,rej)=>{const css=el('link',{rel:'stylesheet',href:'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'});document.head.append(css);
const s=el('script',{src:'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'});s.onload=()=>{window.L_=window.L;res(window.L)};s.onerror=()=>{leafletP=null;rej()};document.head.append(s)});return leafletP}

function bolded(sentence,word){const p=el('p');const stem=hasKo(word)?word.replace(/(하다|다)$/,''):word.toLowerCase().replace(/(e|y|s)$/,'').slice(0,Math.max(3,word.length-2));if(!stem){p.textContent=sentence;return p}
const re=new RegExp('('+stem.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'[\\w\\uAC00-\\uD7A3]*)','ig');sentence.split(re).forEach((part,i)=>p.append(i%2?el('b',{},part):part));return p}

function pie(n,d){d=Math.max(1,Math.min(12,Math.round(d)));n=Math.max(0,Math.min(d,Math.round(n)));const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');svg.setAttribute('width','150');svg.setAttribute('height','150');svg.setAttribute('viewBox','0 0 150 150');svg.setAttribute('role','img');svg.setAttribute('aria-label',`${n} of ${d} equal pieces colored`);
for(let i=0;i<d;i++){const a0=i/d*2*Math.PI-Math.PI/2,a1=(i+1)/d*2*Math.PI-Math.PI/2;const p=document.createElementNS(ns,'path');
p.setAttribute('d',d===1?'M75 5A70 70 0 1 1 74.99 5Z':`M75 75L${75+70*Math.cos(a0)} ${75+70*Math.sin(a0)}A70 70 0 0 1 ${75+70*Math.cos(a1)} ${75+70*Math.sin(a1)}Z`);
p.setAttribute('fill',i<n?'var(--btn)':'var(--soft)');p.setAttribute('stroke','var(--card)');p.setAttribute('stroke-width','3');svg.append(p)}return svg}

/* Blocks: each returns the inside of a card, or null to skip */
const B={
stats:b=>{const it=arr(b.items).filter(x=>str(x.value));if(!it.length)return null;return el('div',{class:'stats'},it.slice(0,6).map(x=>el('div',{class:'stat'},el('span',{class:'num'},str(x.value)),el('span',{},str(x.label)))))},
timeline:b=>{const it=arr(b.items).filter(x=>str(x.year)||str(x.text));if(it.length<2)return null;return el('div',{class:'tl',tabindex:'0'},it.slice(0,12).map(x=>el('div',{class:'ev'},el('div',{class:'yr'},str(x.year)),el('div',{class:'ln'}),el('p',{},str(x.text)))))},
map:b=>{const ps=arr(b.places).filter(p=>isFinite(+p.lat)&&isFinite(+p.lon)&&Math.abs(+p.lat)<=90&&Math.abs(+p.lon)<=180).slice(0,10);if(!ps.length)return null;
const box=el('div',{class:'map',role:'img','aria-label':ps.map(p=>str(p.name)).join(', ')});
const list=el('ol',{class:'places'},ps.map((p,i)=>el('li',{},el('span',{class:'pin'},i+1),el('div',{},el('b',{},str(p.name)),str(p.years)?el('small',{},str(p.years)):null,str(p.text)?el('div',{},str(p.text)):null))));
const my=stamp;loadLeaflet().then(Lf=>{if(stamp!==my||!box.isConnected)return;const m=Lf.map(box,{scrollWheelZoom:false,attributionControl:true});
Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(m);
const pts=ps.map((p,i)=>{const ll=[+p.lat,+p.lon];Lf.marker(ll,{icon:Lf.divIcon({className:'',html:'<div class="mpin">'+(i+1)+'</div>',iconSize:[28,28],iconAnchor:[14,14]}),title:str(p.name)}).addTo(m);return ll});
if(pts.length===1)m.setView(pts[0],6);else m.fitBounds(pts,{padding:[40,40],maxZoom:7})}).catch(()=>box.remove());
return [box,list]},
gallery:b=>{const it=arr(b.items).filter(x=>str(x.wiki)).slice(0,6);if(!it.length)return null;const g=el('div',{class:'gal'});
for(const x of it){const f=el('figure',{class:'wait'},el('figcaption',{},str(x.caption)||str(x.wiki)));g.append(f);picInto(f,x.wiki,500,str(x.caption),()=>{f.remove();if(!g.children.length)g.closest('.card')?.remove()})}return g},
facts:b=>{const it=arr(b.items).map(str).filter(Boolean);if(!it.length)return null;return el('ul',{class:'facts'},it.slice(0,5).map(x=>el('li',{},x)))},
story:b=>str(b.text)?el('p',{style:'font-size:18px'},str(b.text)):null,
compare:b=>{const it=arr(b.items).filter(x=>isFinite(+x.value)&&+x.value>=0);if(it.length<2)return null;const mx=Math.max(...it.map(x=>+x.value))||1;
return el('div',{class:'bars'},it.slice(0,6).map(x=>el('div',{class:'bar'},el('span',{},str(x.label)),el('div',{},el('i',{style:`width:${Math.max(2,+x.value/mx*80)}%`}),el('em',{},(+x.value).toLocaleString()+(str(x.unit)?' '+str(x.unit):''))))))},
parts:b=>{const it=arr(b.items);if(!it.length)return null;return el('div',{class:'parts'},it.slice(0,8).map(x=>el('div',{class:'tile'},el('b',{},str(x.name)),el('span',{},str(x.what)))))},
steps:b=>{const it=arr(b.items).map(str).filter(Boolean);if(!it.length)return null;return el('ol',{class:'steps'},it.slice(0,8).map(x=>el('li',{},el('span',{},x))))},
ladder:(b,d)=>{const W=arr(b.words);if(W.length<2)return null;const me=str(d.title).toLowerCase(),n=Math.min(7,W.length);
return [el('p',{class:'note',style:'margin-bottom:12px'},L.ladderNote(str(d.title))),el('div',{class:'ladder'},W.slice(0,7).map((w,i)=>el('div',{class:'rung'+(str(w.word).toLowerCase()===me?' me':'')},el('div',{style:`width:${Math.round(95-i*(60/Math.max(1,n-1)))}%`},str(w.word),str(w.note)?el('small',{},str(w.note)):null))))]},
math:b=>{if(b.kind==='fraction'&&+b.denominator>0){const n=+b.numerator,dd=+b.denominator;return el('div',{class:'viz'},pie(n,dd),el('div',{class:'frac','aria-hidden':'true'},el('span',{},n),el('i'),el('span',{},dd)),el('div',{class:'note',style:'flex:1 1 140px'},el('div',{},el('b',{},L.top),L.topT),el('div',{},el('b',{},L.bottom),L.bottomT)))}
if(b.kind==='groups'&&+b.groups>0&&+b.each>0){const g=Math.min(10,+b.groups),e=Math.min(12,+b.each);return [el('div',{class:'groups',role:'img','aria-label':L.groupsT(g,e)},Array.from({length:g},()=>el('div',{class:'grp'},Array.from({length:e},()=>el('i',{class:'dot'}))))),el('p',{class:'note',style:'margin-top:10px'},`${L.groupsT(g,e)}: ${g} × ${e} = ${g*e}`)]}return null},
analogy:b=>str(b.text)?el('p',{style:'font-size:18px'},str(b.text)):null,
translation:b=>{if(!str(b.word))return null;return [el('div',{style:'display:flex;align-items:center;gap:12px;flex-wrap:wrap'},el('div',{class:'ko',lang:L.tLang},str(b.word)),spkBtn(str(b.word),L.tVoice,L.hearT)),str(b.sayIt)?el('div',{class:'sub'},str(b.sayIt)):null,str(b.note)?el('p',{style:'margin-top:8px;font-size:15px'},str(b.note)):null]},
examples:b=>{const it=arr(b.items);if(!it.length)return null;return el('div',{class:'tiles'},it.slice(0,4).map(x=>{const t=el('div',{class:'tile'},el('b',{},str(x.name)),el('span',{},str(x.text)));if(str(x.wiki))picInto(t,x.wiki,500,str(x.name));return t}))},
sentences:(b,d)=>{const it=arr(b.items).map(str).filter(Boolean);if(!it.length)return null;return el('div',{class:'sent'},it.slice(0,4).map(x=>bolded(x,str(d.title))))},
sameOpposite:b=>{const s=arr(b.same).map(str).filter(Boolean),o=arr(b.opposite).map(str).filter(Boolean);if(!s.length&&!o.length)return null;return [s.length?el('p',{},el('b',{},L.similar),s.join(', ')):null,o.length?el('p',{style:'margin-top:6px'},el('b',{},L.opposite),o.join(', ')):null]},
wordFamily:b=>{const it=arr(b.items);if(!it.length)return null;return it.slice(0,5).map(x=>el('p',{},el('b',{},str(x.word)),str(x.note)?' ('+str(x.note)+')':''))},
useIt:b=>str(b.text)?el('p',{style:'font-size:18px'},str(b.text)):null,
explore:b=>{const it=arr(b.items).map(str).filter(Boolean);if(!it.length)return null;return [el('p',{class:'note',style:'margin-bottom:12px'},L.exploreNote),el('div',{class:'chips'},it.slice(0,6).map(t=>el('button',{class:'chip',type:'button',on:()=>go(t)},t)))]}
};
const TINTED=new Set(['analogy','useIt','story','facts']);
const SPAN={full:6,half:3,third:2};

function quizEl(q){if(!q||!str(q.question)||arr(q.options).length<2)return null;const ans=+q.answer;const why=el('p',{class:'why',hidden:''},str(q.why));let done=false;
const btns=arr(q.options).slice(0,4).map((o,i)=>el('button',{class:'opt',type:'button',on:e=>{if(done)return;const ok=i===ans;if(!why.dataset.logged){why.dataset.logged=1;log('explore','quiz',{ok,topic:current,q:str(q.question)});if(ok)coin(5)}e.currentTarget.classList.add(ok?'right':'wrong');if(ok){done=true;why.prepend(el('b',{},L.yes));why.hidden=false}else e.currentTarget.disabled=true}},str(o)));
return el('section',{class:'quiz'},el('div',{class:'q'},el('div',{class:'lbl'},L.quiz),el('div',{class:'qt'},str(q.question))),el('div',{class:'opts'},btns),why)}

function setTheme(hex){root.style.setProperty('--acc',/^#[0-9a-f]{6}$/i.test(str(hex))?hex:'#0C7C7C')}

function render(d,isExample){stamp={};out.replaceChildren();L=T[d.lang==='ko'?'ko':'en'];out.lang=L===T.ko?'ko':'en';setTheme(d.theme&&d.theme.accent);
const grid=el('div',{class:'grid'});
const pic=str(d.imageTitle)?el('figure',{class:'pic wait'},el('figcaption',{},L.photoBy)):null;
const hero=el('section',{class:'hero'},el('div',{class:'txt'},
el('div',{class:'tags'},el('span',{class:'tag'},str(d.kindLabel)||L.idea),str(d.partOfSpeech)?el('span',{class:'tag plain'},str(d.partOfSpeech)):null,isExample?el('span',{class:'tag plain'},L.example):null),
el('h1',{},str(d.title)),
el('div',{class:'say'},spkBtn(str(d.title),L.voice,L.hear),str(d.sayIt)?el('span',{},L===T.ko?L.say:T.en.say,el('b',{},str(d.sayIt))):null),
el('p',{class:'meaning'},str(d.meaning)),
str(d.bigIdea)?el('p',{class:'big'},L.big+str(d.bigIdea)):null),pic);
grid.append(hero);
if(pic)picInto(pic,d.imageTitle,960,str(d.title),()=>pic.remove());
let blocks=arr(d.blocks).filter(b=>b&&typeof b==='object');
if(!blocks.some(b=>b.type==='explore')&&arr(d.explore).length)blocks.push({type:'explore',items:d.explore});
let quiz=null;const cards=[];
for(const b of blocks){const t=str(b.type);if(t==='quiz'){quiz=b;continue}if(!B[t])continue;let inner=null;try{inner=B[t](b,d)}catch{}if(!inner)continue;
cards.push({sp:SPAN[b.size]||3,c:el('section',{class:'card'+(TINTED.has(t)?' tinted':'')},el('h2',{},str(b.title)||L[t]||''),...[].concat(inner))})}
/* pack into rows of 6; widen the last card of a row so no row has a gap */
let left=6,prev=null;for(const x of cards){if(x.sp>left){if(prev)prev.sp+=left;left=6}x.sp=Math.min(x.sp,left);left-=x.sp;prev=x;if(left===0)left=6}
if(prev&&left<6)prev.sp+=left;
for(const x of cards){x.c.style.setProperty('--sp',x.sp);grid.append(x.c)}
const qz=quizEl(quiz||d.quiz);if(qz)grid.append(qz);
out.append(grid);
if(isExample)out.append(el('p',{class:'note',style:'margin-top:14px;text-align:center'},L.exNote))}

function status(title,msg,extra){out.replaceChildren(el('section',{class:'status'},title.spin?el('div',{class:'spin','aria-hidden':'true'}):null,el('h2',{},title.text),msg?el('p',{style:'margin:0;color:var(--muted)'},msg):null,extra||null))}
function chips(list){return el('div',{class:'chips',style:'justify-content:center'},list.map(t=>el('button',{class:'chip',type:'button',on:()=>go(t)},t)))}
function drawRecent(){recentEl.replaceChildren();const list=recent.length?recent:STARTERS.slice(0,4);recentEl.append(el('span',{},recent.length?T.en.recent:T.en.tryL),...list.slice(0,5).map(t=>el('button',{class:'pill',type:'button',on:()=>go(t)},t)))}

const PROMPT=(q,lang)=>`You design one page of a learning app for Theo, a curious third grader (8-9 years old) in a Korean-English family who loves soccer. He searched: "${q.replace(/"/g,"'")}"

${lang==='ko'?'Write EVERY text value in Korean (한국어) that a Korean third grader reads easily. Only imageTitle and wiki fields stay as English Wikipedia titles.':'Write every text value in simple English for a third grader.'}
${levelHint(lang)}
Be accurate. Only include numbers, dates and places you are sure of; leave a block out rather than guess. Keep everything kind and suitable for a child (for people, focus on what they are known for).
If he misspelled it, use what he most likely meant. If it is not suitable for a child or is not a real thing, reply only {"ok":false,"message":"<one kind sentence>","suggestions":["<3 kid-friendly searches>"]}.

Otherwise reply with only this JSON object:
{"ok":true,
"title":"<the name, word or idea, nicely written>",
"kindLabel":"<2-3 words: Soccer legend, Science idea, Animal, Place, Describing word, Math idea…>",
"partOfSpeech":"<for single words: noun/verb/adjective… else empty>",
"sayIt":"${lang==='ko'?'<한자어라면 한자 (예: 火山), 아니면 빈칸>':'<simple pronunciation, stressed part in capitals, e.g. vol-KAY-no>'}",
"meaning":"<1-2 sentences: what or who it is>",
"bigIdea":"<1 sentence: the most important thing to remember>",
"imageTitle":"<exact English Wikipedia article title whose main photo shows this (e.g. Diego Maradona, Volcano); empty for words a photo can't show>",
"theme":{"accent":"<#RRGGBB color that fits this topic, e.g. Argentina sky blue for Maradona, lava red for volcano, leaf green for photosynthesis, ocean blue for whale>"},
"blocks":[ ... 6 to 9 blocks, chosen and ordered to make the best page for THIS topic, like a magazine designer ... ]}

Each block is {"type":"…","size":"full|half|third","title":"<short heading>", …fields}. Sizes: a row is full, or two halves, or three thirds, so make sizes add up to whole rows. Types:
- stats: "items":[{"value":"<a number>","label":"<what it counts>"}] 2-4 big numbers (titles won, height, speed, year built, population…)
- timeline: "items":[{"year":"","text":"<short>"}] 4-8 events in order (a life, history, how something developed). Use size full.
- map: "places":[{"name":"","lat":0,"lon":0,"years":"<optional>","text":"<short>"}] 2-6 real places with accurate coordinates (where someone lived or played, where an animal lives, where something happened). Use size full.
- gallery: "items":[{"wiki":"<exact English Wikipedia title>","caption":"<short>"}] 2-4 related things worth seeing
- facts: "items":["<surprising true fact>"] 2-4
- story: "text":"<3-4 sentences telling the story>"
- compare: "items":[{"label":"","value":<number>,"unit":""}] 2-5 numbers of the same unit, to see sizes side by side
- parts: "items":[{"name":"","what":"<short>"}] parts of a thing, body or machine
- steps: "items":["<short step>"] how a process happens, 3-6 steps
- examples: "items":[{"name":"","wiki":"<English Wikipedia title or empty>","text":"<short>"}] 3 real-life examples
- analogy: "text":"<comparison to something from a kid's life>"
- math: {"kind":"fraction","numerator":3,"denominator":4} or {"kind":"groups","groups":3,"each":4} only when it shows the idea (denominator ≤12, groups ≤10, each ≤12)
- ladder: "words":[{"word":"","note":"<2-4 words>"}] 4-6 similar words strongest to weakest, including the searched word
- sentences: "items":["<3 sentences using the word>"]
- sameOpposite: "same":[""],"opposite":[""]
- wordFamily: "items":[{"word":"","note":""}]
- useIt: "text":"<a tiny challenge to try it today>"
- translation: ${lang==='ko'?'"word":"<the English word>","sayIt":"<English pronunciation written in Hangul, e.g. 볼케이노>"':'"word":"<the Korean word in Hangul>","sayIt":"<romanization>"'},"note":"<one helpful fact about that word, or empty>"
- explore: "items":["<4-6 connected things to search next${lang==='ko'?', in Korean':''}>"]
- quiz: "question":"","options":["","",""],"answer":<index of right option>,"why":"<1 sentence>"

Always include translation, explore and quiz (quiz last). Pick the rest to fit the topic, for example:
person → stats, timeline, map, gallery, facts · place → map, stats, gallery, facts · animal → stats, map (where it lives), parts, compare, gallery · event or history → story, timeline, map, gallery · science or nature → steps or parts, analogy, gallery, facts, compare · math → math, steps, examples, analogy · a word → sentences, ladder, sameOpposite, wordFamily, useIt, analogy.`;

async function askClaude(prompt,signal){let res;
try{res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal,headers:{'content-type':'application/json','x-api-key':cfg.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
body:JSON.stringify({model:cfg.model||'claude-sonnet-5-5',max_tokens:8000,messages:[{role:'user',content:prompt+'\n\nReply with the JSON object only, no other text.'}]})})}
catch(e){if(signal.aborted)throw{code:'cancelled'};throw{code:navigator.onLine?'network':'offline'}}
if(res.status===401||res.status===403)throw{code:'auth'};if(res.status===429||res.status===529)throw{code:'rate_limited'};if(!res.ok)throw{code:'http_'+res.status};
const j=await res.json();if(j.stop_reason==='refusal')throw{code:'refused'};const t=(j.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('');
const a=t.indexOf('{'),b=t.lastIndexOf('}');const bad=j.stop_reason==='max_tokens'?'too_long':'invalid_json';if(a<0||b<a)throw{code:bad};
try{return JSON.parse(t.slice(a,b+1))}catch{throw{code:bad}}}

async function search(raw){const q=str(raw).slice(0,80);if(!q)return;qIn.value=q;current=q;cfg=getCfg();
const key=q.toLowerCase(),lang=hasKo(q)?'ko':'en';L=T[lang];
recent=[q,...recent.filter(r=>r.toLowerCase()!==key)].slice(0,8);store.set('te-recent',recent);drawRecent();
if(cache[key]){show(cache[key],q);return}
if(!cfg.key){status({text:L.ready},L.noKey);return}
ctl?.abort();ctl=new AbortController();const my=ctl;stamp={};
goBtn.disabled=true;status({text:L.exploring(q),spin:true},L.finding);
try{const ask=()=>askClaude(PROMPT(q,lang),my.signal);let d;try{d=await ask()}catch(e1){if(e1&&(e1.code==='invalid_json'||e1.code==='too_long'))d=await ask();else throw e1}
if(my!==ctl)return;
if(!d||d.ok===false){const sg=arr(d&&d.suggestions).map(str).filter(Boolean).slice(0,3);status({text:L.another},str(d&&d.message)||L.notFound,chips(sg.length?sg:STARTERS.slice(0,3)));return}
d.title=str(d.title)||str(d.word);if(!d.title||!str(d.meaning))throw{code:'invalid_json'};
d.lang=lang;cache[key]=d;const ks=Object.keys(cache);if(ks.length>40)delete cache[ks[0]];store.set('te-c2',cache);show(d,q)}
catch(e){if(e&&e.code==='cancelled')return;const c=e&&e.code;
const msg=c==='auth'?L.auth:c==='rate_limited'?L.rate:c==='offline'?L.offline:L.fail;
status({text:L.oops},msg+(c&&c!=='auth'?' ('+c+')':''),c==='auth'?null:el('button',{class:'go',type:'button',on:()=>search(q)},L.again))}
finally{if(my===ctl)goBtn.disabled=false}}


const go=q=>{const h='#/explore/'+encodeURIComponent(str(q));if(location.hash===h)search(q);else location.hash=h};
// how well he understood recent Theo Times stories sets how hard the words may be
function levelHint(lang){const r=state.read[lang]||{n:0,p:.6};if(r.n<4)return'';return r.p>.85?'He reads above grade level: slightly longer sentences and two or three richer words are welcome.':r.p<.5?'Keep sentences very short and use only common words.':''}
function show(d,q){render(d);interest(d.title||q,1);log('explore','search',{topic:q,title:str(d.title),kind:str(d.kindLabel),lang:d.lang});complete('explore');syncSoon();
const t=str(d.title),lang=d.lang==='ko'?'ko':'en',tr=arr(d.blocks).find(b=>b&&b.type==='translation'),isWord=!!str(d.partOfSpeech);
const box=el('div');box.innerHTML=passes([
{area:'write',href:'#/write/new/'+encodeURIComponent(JSON.stringify({t:lang==='ko'?t+', 어떻게 생각해요?':'What do you think about '+t+'?'})),label:lang==='ko'?'내 생각을 글로 쓰기':'Write what you think',sub:t},
isWord?{area:'words',href:'#/words',label:lang==='ko'?'단어 금고 열기':'Open your Word Vault',sub:t}:{area:'times',href:'#/times',label:lang==='ko'?'신문 읽기':'Read the paper',sub:'The Theo Times'},
/[0-9]/.test(JSON.stringify(arr(d.blocks).filter(b=>b&&(b.type==='compare'||b.type==='stats'))))?{area:'math',href:'#/math/go/sense',label:lang==='ko'?'큰 수 감 잡기':'Get a feel for big numbers',sub:'Ballpark training'}:null],lang==='ko'?'이어서 해 보기':'Pass it on');
if(isWord&&tr&&str(tr.word))keep(lang==='ko'?{word:t,ko:str(d.meaning),en:str(tr.word)}:{word:t,ko:str(tr.word),en:str(d.meaning)},lang);
out.append(box)}
export const clearSearches=()=>{for(const k in cache)delete cache[k];store.set('te-c2',{});recent=[];store.set('te-recent',[])};
export default function explore(view,parts){
root=el('div',{class:'explorer wrap'});
root.innerHTML='<form class="exf"><label for="exq" class="sr">Search a word or idea</label><input id="exq" type="search" placeholder="Type anything · 궁금한 걸 써 봐요" autocomplete="off" enterkeyhint="search"><button class="go" type="submit">Explore</button></form><div class="recent"></div><div class="exout" aria-live="polite"></div>';
view.replaceChildren(root);const f=s=>root.querySelector(s);
form=f('form');qIn=f('#exq');goBtn=f('.go');recentEl=f('.recent');out=f('.exout');
form.addEventListener('submit',e=>{e.preventDefault();if(str(qIn.value))go(qIn.value)});
drawRecent();if(parts[0])search(parts[0]);else{render(EXAMPLE,true);qIn.value=''}
return()=>{stamp=null;ctl?.abort();try{speechSynthesis.cancel()}catch{}}}
