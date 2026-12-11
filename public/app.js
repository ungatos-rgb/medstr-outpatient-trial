const el=id=>document.getElementById(id);
for(const mascot of document.querySelectorAll('.hero-mascot, .share-mascot')){
  const pattern=Math.floor(Math.random()*15);
  if(pattern<12){
    mascot.style.backgroundPosition=`${(pattern % 4) * 100 / 3}% ${Math.floor(pattern / 4) * 50}%`;
  }else{
    mascot.classList.add('mascot-extra');
    mascot.style.backgroundPosition=`${(pattern-12)*50}% center`;
  }
}
const sharePrompts=[
  'あなたの地域の未来、身近な人にもシェアしてみませんか？',
  '隣のまちではどう変わる？ この結果から話を広げてみませんか。',
  '気になる数字を、地域医療を考えるきっかけに。',
  'このまちの外来需要、同僚と一緒に見てみませんか？',
  'いつもの地域の意外な変化。誰かに教えてみませんか？'
];
const sharePrompt=el('share-prompt');
if(sharePrompt)sharePrompt.textContent=sharePrompts[Math.floor(Math.random()*sharePrompts.length)];
const visitKey='medstr-trial-visit';
const sharedEntry=new URLSearchParams(location.search).get('ref')==='share';
let sharedVisit=sharedEntry;
let visitId;
try {
  visitId=sessionStorage.getItem(visitKey)||crypto.randomUUID();
  sessionStorage.setItem(visitKey,visitId);
  sharedVisit=sharedEntry||sessionStorage.getItem(visitKey+'-shared')==='yes';
  if(sharedVisit)sessionStorage.setItem(visitKey+'-shared','yes');
} catch {
  visitId=globalThis.crypto?.randomUUID?.();
}
function recordVisit(switched){
  if(!visitId)return;
  fetch('./api/visit',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id:visitId,switched,shared:sharedVisit}),
    keepalive:true
  }).catch(()=>{});
}
recordVisit(false);
function updateResultShare(region,topic,change){
  const url=new URL('./',location.href);
  url.search=new URLSearchParams({region:region.code,topic,ref:'share',card:'2'});
  const result=change===null?'2040年の外来需要を確認':`2025年から2040年に ${change>0?'+':''}${format(change)}%（参考推計）`;
  const text=`${region.name}の${topic}の外来需要｜${result}。あなたの地域も無料でチェック。`;
  const notice=el('share-notice'),field=el('share-url');
  notice.textContent='';
  field.value=url.href;
  field.hidden=true;
  el('facebook-share').href='https://www.facebook.com/sharer/sharer.php?'+new URLSearchParams({u:url.href});
  el('x-share').href='https://twitter.com/intent/tweet?'+new URLSearchParams({text,url:url.href});
  el('share-result').onclick=async()=>{
    if((isIOS||isAndroid)&&navigator.share){
      try{await navigator.share({title:'地域の外来チェック',text,url:url.href});return}
      catch(error){if(error.name==='AbortError')return}
    }
    el('share-options').open=true;
    el('facebook-share').focus();
  };
  el('copy-result').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(url.href);
      notice.textContent='結果のリンクをコピーしました。';
    }catch{
      field.hidden=false;
      field.select();
      notice.textContent='表示されたリンクを選んでコピーしてください。';
    }
  };
  el('result-share').hidden=false;
}
const format=n=>Number.isFinite(n)?n.toLocaleString('ja-JP',{maximumFractionDigits:1}):'未算出';
function trend(values,years){
  const good=values.filter(Number.isFinite);
  if(!good.length)return '<p>この診療科の推計に必要な資料が不足しています。</p>';
  const low=Math.min(...good)-4,high=Math.max(...good)+4;
  const x=i=>32+(years.length>1?270*i/(years.length-1):0),y=v=>26+70*(high-v)/(high-low);
  const lines=values.map((v,i)=>i&&Number.isFinite(v)&&Number.isFinite(values[i-1])?'<line x1="'+x(i-1)+'" y1="'+y(values[i-1])+'" x2="'+x(i)+'" y2="'+y(v)+'" stroke="#197469" stroke-width="3"/>':'').join('');
  const points=values.map((v,i)=>{const show=years.length<=5||i===0||i===years.length-1||i%Math.ceil(years.length/4)===0;return (show?'<text x="'+x(i)+'" y="119">'+years[i]+'</text>':'')+(Number.isFinite(v)?'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="4" fill="#197469"/>'+(show?'<text x="'+x(i)+'" y="'+(y(v)-9)+'">'+format(v)+'</text>':''):'');}).join('');
  return '<svg viewBox="0 0 335 126" text-anchor="middle" role="img" aria-label="'+years.map((year,i)=>year+'年 '+format(values[i])).join('、')+'">'+lines+points+'</svg>';
}
function populationPanel(region,years){
  const labels=['15歳未満','15〜64歳','65歳以上'];
  const rows=region.populationByAge||[];
  if(!rows.length)return '<section><h2>年代別の将来人口</h2><p>人口推計を確認できません。</p></section>';
  const colors=['#248b9b','#315f97','#cf8a3b'];
  const totals=years.map((_,i)=>rows[i]?.length===3&&rows[i].every(Number.isFinite)?rows[i].reduce((sum,value)=>sum+value,0):null);
  const maximum=Math.max(0,...totals.filter(Number.isFinite));
  const bars=years.map((year,i)=>{
    const total=totals[i],x=58+i*68;
    if(total===null)return '<text x="'+(x+20)+'" y="135" text-anchor="middle">未算出</text><text x="'+(x+20)+'" y="178" text-anchor="middle">'+year+'</text>';
    let y=150;
    const segments=rows[i].map((value,j)=>{const height=maximum>0?value/maximum*115:0;y-=height;return '<rect x="'+x+'" y="'+y+'" width="40" height="'+height+'" fill="'+colors[j]+'"><title>'+year+'年 '+labels[j]+' '+format(value)+'人</title></rect>'+(height>=8?'<text class="population-bar-label" x="'+(x+20)+'" y="'+(y+height/2)+'" text-anchor="middle" dominant-baseline="central">'+format(value)+'</text>':'');}).join('');
    return segments+'<text x="'+(x+20)+'" y="'+Math.max(16,y-7)+'" text-anchor="middle">'+format(total)+'</text><text x="'+(x+20)+'" y="178" text-anchor="middle">'+year+'</text>';
  }).join('');
  const legend=labels.map((label,i)=>'<span><i style="background:'+colors[i]+'"></i>'+label+'</span>').join('');
  const chart='<div class="population-legend" aria-hidden="true">'+legend+'</div><svg class="population-chart" viewBox="0 0 335 190" role="img" aria-label="年代別人口の積み上げ棒グラフ。数値は下の表に表示しています。"><line x1="42" y1="150" x2="325" y2="150" stroke="#9cb2aa"/>'+bars+'<text x="12" y="150">0</text></svg><small>棒の上は総人口、色の中は年代別の人数です。小さい部分の人数は下の表で確認できます。</small>';
  const first=years.indexOf(2025),last=years.indexOf(2040);
  const changes=labels.map((label,i)=>{const a=rows[first]?.[i],b=rows[last]?.[i];const change=Number.isFinite(a)&&a>0&&Number.isFinite(b)?(b-a)/a*100:null;const percentage=change===null?'増減率を算出できません':(change>0?'+':'')+format(change)+'%';return '<li><span>'+label+'</span><strong>'+format(a)+'人 → '+format(b)+'人 <em>'+percentage+'</em></strong></li>';}).join('');
  const comparison='<div class="population-change"><h3>2025年から2040年の変化</h3><ul>'+changes+'</ul><small>増減率は2025年の人口を基準にしています。</small></div>';
  const header=years.map(year=>'<th scope="col">'+year+'年</th>').join('');
  const body=labels.map((label,index)=>'<tr><th scope="row">'+label+'</th>'+years.map((_,i)=>'<td>'+format(rows[i]?.[index])+'</td>').join('')+'</tr>').join('');
  return '<section><h2>'+region.name+'の年代別人口</h2><p>将来の人口構成を確認できます。</p>'+chart+comparison+'<div class="population-table"><table><thead><tr><th scope="col">年齢</th>'+header+'</tr></thead><tbody>'+body+'</tbody></table></div><small>単位：人。社人研「日本の地域別将来推計人口」（2023年推計）。各年10月1日の推計値です。</small></section>';
}
async function start(){
  const response=await fetch('./data.json');
  if(!response.ok)throw Error();
  const data=await response.json(),region=el('region'),topic=el('topic'),pref=el('pref');
  const query=new URLSearchParams(location.search);
  const initial=data.regions.find(r=>r.code===query.get('region'))||data.regions.find(r=>r.code==='13101')||data.regions[0];
  for(const name of [...new Set(data.regions.map(r=>r.pref))])pref.add(new Option(name,name));
  pref.value=initial.pref;
  function regions(preferred){
    region.replaceChildren(...data.regions.filter(r=>r.pref===pref.value).map(r=>new Option(r.name,r.code)));
    if(data.regions.some(r=>r.pref===pref.value&&r.code===preferred))region.value=preferred;
  }
  regions(initial.code);
  function topics(preferred){
    const r=data.regions.find(v=>v.code===region.value);
    topic.replaceChildren(...r.items.map(i=>new Option(i.topic,i.topic)));
    if(r.items.some(i=>i.topic===preferred))topic.value=preferred;
  }
  function render(){
    const r=data.regions.find(v=>v.code===region.value),row=r.items.find(i=>i.topic===topic.value);
    const end=row.index.at(-1),change=Number.isFinite(end)?Math.round((end-100)*10)/10:null;
    const peak=Math.max(row.local.rate||0,row.prefRate||0,0.01);
    function bar(name,rate,cls){return '<div>'+name+'　<strong>'+format(rate)+'</strong></div><div class="bar '+cls+'"><i style="width:'+((rate||0)*100/peak)+'%"></i></div>'}
    el('results').innerHTML='<section><h2>'+r.name+'の'+row.topic+'の外来需要</h2><small>2025年から2040年への変化 · 参考推計</small><strong class="number">'+(change===null?'未算出':(change>0?'+':'')+format(change)+'%')+'</strong>'+trend(row.index,data.years)+'<small>需要指数（2025年＝100）</small></section><section><h2>'+r.name+(row.topic==='歯科'?'の歯科診療所':'で'+row.topic+'を掲げる診療所')+'</h2><strong class="number">'+format(row.local.count)+'</strong> 施設<p>人口1万人当たりの施設数</p>'+bar(r.name,row.local.rate,'')+bar(r.pref,row.prefRate,'pref')+'<small>医療情報ネット '+(row.topic==='歯科'?data.dentalAsOf:data.asOf).replace(/(....)(..)(..)/,'$1年$2月$3日')+'時点 ／ 2025年推計人口</small></section>';
    el('results').insertAdjacentHTML('beforeend',populationPanel(r,data.years));
    updateResultShare(r,row.topic,change);
    const url=new URL(location.href);url.searchParams.set('region',r.code);url.searchParams.set('topic',row.topic);history.replaceState(null,'',url);
  }
  topics(query.get('topic'));render();
  let displayedRegion=region.value;
  let countedSwitch=false;
  function renderRegionChange(event){
    topics(topic.value);
    render();
    if(event.isTrusted&&displayedRegion!==region.value&&!countedSwitch){
      recordVisit(true);
      countedSwitch=true;
    }
    displayedRegion=region.value;
  }
  pref.onchange=event=>{regions();renderRegionChange(event)};
  region.onchange=renderRegionChange;
  topic.onchange=render;
}
start().catch(()=>{el('results').textContent='地域データを読み込めません。通信を確認してページを開き直してください。'});
const national=el('national'),nationalContent=el('national-content');
async function loadNational(){
 if(!national.open||national.dataset.loaded==='yes'||national.dataset.loading==='yes')return;
 national.dataset.loading='yes';nationalContent.textContent='読み込み中…';
 try{
  const response=await fetch('./national.json');if(!response.ok)throw Error();const data=await response.json();
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const metrics={monthlyVisitsPerFacility:['1施設当たり月間受診延日数','日／月'],dailyPatients:['1施設当たり1診療日参考患者数','人／日'],annualCostPerFacility:['1施設当たり年間医療費','円／年'],costPerVisit:['受診1日当たり医療費','円'],costPerClaim:['レセプト1件当たり医療費','円'],facilities:['請求施設数（月平均）','施設'],cost:['全国の年間医療費','円／年'],visits:['全国の年間受診延日数','日／年'],claims:['全国の年間レセプト件数','件／年']};
  const specialties=[...new Set(data.rows.map(r=>r.specialty))];const procedureYears=[...new Set(data.procedures.map(r=>r.year))].sort((a,b)=>a-b);
  const options=(values,selected)=>values.map(v=>'<option value="'+escape(v)+'"'+(v===selected?' selected':'')+'>'+escape(v)+'</option>').join('');
  nationalContent.innerHTML='<section><h2>診療科別の医療費と受診動向</h2><p>全国の診療所・入院外の年度別実績</p><label>診療科<select id="national-specialty">'+options(specialties,'総数')+'</select></label><label>表示する項目<select id="national-metric">'+Object.entries(metrics).map(([k,v])=>'<option value="'+k+'">'+v[0]+'</option>').join('')+'</select></label><div id="national-trend"></div><small>1施設当たりは月ごとの請求施設数を平均して計算。1診療日換算は年間264日の仮定です。受診延日数は実人数ではありません。</small><p><a href="https://www.mhlw.go.jp/bunya/iryouhoken/iryouhoken03/xls/2018a.xlsx">出典：厚生労働省 概算医療費データベース</a></p></section><section><h2>診療行為別の医療費構成</h2><p>全国の診療所・入院外、各年8月審査分の点数の割合</p><label>対象年<select id="procedure-year">'+options(procedureYears,procedureYears.at(-1))+'</select></label><label>診療科<select id="procedure-specialty"></select></label><div id="procedure-content"></div><small>別の統計に基づく割合です。上の年度別医療費とは対象期間が異なります。</small><p id="procedure-source"></p></section>';
  function renderTrend(){const key=el('national-metric').value, rows=data.rows.filter(r=>r.specialty===el('national-specialty').value).sort((a,b)=>a.year-b.year), years=rows.map(r=>r.year),values=rows.map(r=>r[key]);el('national-trend').innerHTML=trend(values,years)+'<small>'+metrics[key][1]+'。年度は4月から翌年3月。</small><div class="national-table"><table><thead><tr><th>年度</th><th>'+metrics[key][0]+'</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+r.year+'年度</td><td>'+format(r[key])+'</td></tr>').join('')+'</tbody></table></div>';}
  function renderProcedure(){const row=data.procedures.find(r=>r.year===Number(el('procedure-year').value)&&r.specialty===el('procedure-specialty').value);if(!row){el('procedure-content').textContent='該当する資料がありません。';return;}el('procedure-content').innerHTML='<div class="procedure-bars">'+row.categories.map((name,i)=>'<div><span>'+escape(name)+'</span><strong>'+format(row.percentages[i])+'%</strong><div class="bar"><i style="width:'+Math.max(0,Math.min(100,row.percentages[i]))+'%"></i></div></div>').join('')+'</div>';el('procedure-source').innerHTML='<a href="'+escape(row.sourceUrl)+'">出典：社会医療診療行為別統計（'+row.year+'年8月審査分）</a>';}
  function procedureSpecialties(){const old=el('procedure-specialty').value, list=data.procedures.filter(r=>r.year===Number(el('procedure-year').value)).map(r=>r.specialty);el('procedure-specialty').innerHTML=options(list,list.includes(old)?old:'総数');renderProcedure();}
  el('national-specialty').onchange=renderTrend;el('national-metric').onchange=renderTrend;el('procedure-year').onchange=procedureSpecialties;el('procedure-specialty').onchange=renderProcedure;renderTrend();procedureSpecialties();national.dataset.loaded='yes';
 }catch{nationalContent.textContent='全国の資料を読み込めません。通信を確認し、閉じてもう一度開いてください。';}finally{national.dataset.loading='no';}
}
national.addEventListener('toggle',loadNational);
if(national.open)loadNational();
el('copy').onclick=async()=>{try{await navigator.clipboard.writeText(el('product').href);el('notice').textContent='製品ページのリンクをコピーしました。'}catch{el('notice').textContent='製品紹介のボタンを長押ししてリンクをコピーしてください。'}};
const installCard=el('install-card'),installButton=el('install-button'),installHelp=el('install-help');
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isAndroid=/Android/i.test(navigator.userAgent);
const isSocialBrowser=/FBAN|FBAV|FB_IAB|FBIOS|Twitter|XAndroid/i.test(navigator.userAgent);
const installed=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
if(isSocialBrowser&&(isAndroid||isIOS)&&!installed()){
  const card=el('external-browser'),open=el('open-browser'),copy=el('copy-address');
  card.hidden=false;
  const current=new URL(location.href);
  if(isAndroid){
    open.href='intent://'+current.host+current.pathname+current.search+current.hash+'#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end';
    el('browser-help').textContent='開かない場合は、画面の「⋮」から「外部ブラウザで開く」を選んでください。';
  }else{
    open.hidden=true;
    el('browser-help').textContent='共有メニューから「ブラウザで開く」を選ぶか、リンクをコピーしてSafariに貼り付けてください。';
  }
  copy.addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(location.href);el('browser-notice').textContent='コピーしました。ブラウザに貼り付けて開いてください。';}
    catch{el('browser-notice').textContent='共有メニューからリンクをコピーしてください。';}
  });
}
let installPrompt=null;
if((isIOS||isAndroid)&&!installed()&&!isSocialBrowser)installCard.hidden=false;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;if(!installed()&&!isSocialBrowser)installCard.hidden=false;});
window.addEventListener('appinstalled',()=>{installPrompt=null;installCard.hidden=true;});
installButton.addEventListener('click',async()=>{
  if(installed()){installCard.hidden=true;return;}
  if(installPrompt){
    const prompt=installPrompt;installPrompt=null;
    try{await prompt.prompt();await prompt.userChoice;}catch{}
    if(installed())installCard.hidden=true;
    return;
  }
  installHelp.hidden=!installHelp.hidden;
  installButton.setAttribute('aria-expanded',String(!installHelp.hidden));
  installHelp.textContent=isIOS
    ?'Safariの共有ボタン（四角から上矢印）をタップし、「ホーム画面に追加」→「追加」を選んでください。表示されない場合はメニューを下へスクロールしてください。'
    :isAndroid
      ?'ブラウザ右上のメニュー（︙）から「アプリをインストール」または「ホーム画面に追加」を選んでください。'
      :'ブラウザのメニューから「アプリをインストール」または「ホーム画面に追加」を選んでください。';
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js');
