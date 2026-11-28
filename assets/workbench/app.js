/* ============================================================
   麦芒效率工作台 · 统一应用逻辑（合并版）
   ============================================================ */

/* ---------- 日期工具 ---------- */
const D = {
  today() { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; },
  fmt(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; },
  parse(s){ const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); },
  cn(s){ const d=s?D.parse(s):new Date(); const w=['日','一','二','三','四','五','六'][d.getDay()]; return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 · 星期${w}`; },
  weekKey(dateStr){ const d=dateStr?D.parse(dateStr):new Date(); const day=(d.getDay()+6)%7; d.setDate(d.getDate()-day); return D.fmt(d); },
  weekRange(offset){ const d=new Date(); const day=(d.getDay()+6)%7; d.setDate(d.getDate()-day+(offset||0)*7); const start=new Date(d); const end=new Date(d); end.setDate(end.getDate()+6); return {key:D.fmt(d),start,end}; },
  monthKey(){ const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; },
  addDays(dateStr,n){ const d=dateStr?D.parse(dateStr):new Date(); d.setDate(d.getDate()+n); return D.fmt(d); },
  diffDays(a,b){ return Math.round((D.parse(b)-D.parse(a))/86400000); }
};
window.D = D;
// 农历安全包装：即使 lunar.js 未加载/缓存旧版也不阻断日历渲染
function lunarOf(ds){
  try{
    if(window.Lunar && window.Lunar.convert) return window.Lunar.convert(ds);
  }catch(e){}
  return {text:'',month:'',day:'',festival:'',zodiac:'',ganzhi:'',year:0};
}
function lunarTag(ds){
  const lu=lunarOf(ds);
  if(!lu.day) return '';
  const luText=lu.festival||lu.day;
  const special=lu.festival?' lunar-festival':(lu.day==='初一'?' lunar-first':'');
  return `<span class="cal-lunar${special}">${luText}</span>`;
}

/* ---------- 拆解节点时间轴（任务 / 目标通用） ---------- */
function stepsTimelineHTML(ns,id,steps){
  const list=steps||[];
  if(!list.length) return '<div class="step-empty">还没有拆解节点，把它切成几步，在下面加 👇</div>';
  return list.map((s,i)=>`
    <div class="step ${s.done?'done':''}">
      <div class="step-text" contenteditable="true" spellcheck="false" onblur="${ns}.editStepText('${id}','${s.id}',this.textContent)">${App.esc(s.text)}</div>
      <div class="step-dot" onclick="${ns}.toggleStep('${id}','${s.id}')" title="点一下标记完成">${s.done?'✓':(i+1)}</div>
      <div class="step-meta">
        <button class="step-tag ${s.date?'has':''}" onclick="${ns}.editStepDate('${id}','${s.id}',this)">📅 ${s.date?Number(s.date.slice(5,7))+'/'+Number(s.date.slice(8,10)):'日期'}</button>
        <button class="step-tag ${s.time?'has':''}" onclick="${ns}.editStepTime('${id}','${s.id}',this)">🕐 ${s.time||'时间'}</button>
      </div>
      <button class="step-del" onclick="${ns}.delStep('${id}','${s.id}')">×</button>
    </div>`).join('');
}

/* ---------- 全局 App ---------- */
const App = {
  currentView:'today', dailyFilter:'all', weekOffset:0,
  reviewType:'day', reviewFlavor:'light', moodSummaryMode:'week',

  init() {
    Store.load();
    this.bindNav(); this.bindSegs();
    this.refreshAll();
    this.checkin(); this.renderSideCheer();
    this.syncDueLabel(); this.syncTimeLabel();
    Voice.injectButtons();
    setInterval(()=>this.renderTop(), 60000);
  },

  /* 全量重绘（不动事件绑定，供云端同步等外部替换数据后调用） */
  refreshAll() {
    this.renderTop(); this.renderToday(); this.renderDaily();
    Weekly.render(); Monthly.render(); Monthly.renderCalendar();
    Review.renderForm(); Review.renderHistory();
    Inbox.render(); Energy.renderEnergy();
    Mood.render(); Mood.renderSummary(); Habit.render();
    Goal.render(); Skill.render(); Time.render(); GrowthEnergy.load();
    IO.render(); Net.render(); Method.render();
    if (window.Sync && Sync.paint) Sync.paint();
  },

  go(view) {
    document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
    const el=document.getElementById('view-'+view); if(el) el.classList.add('active');
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('active', n.dataset.view===view));
    this.currentView=view;
    if (view==='records') renderRecordSearch();
    if (view==='today') this.renderToday();
    if (view==='daily') Daily.render();
    if (view==='weekly') Weekly.render();
    if (view==='monthly') { Monthly.render(); Monthly.renderCalendar(); }
    if (view==='review') { Review.renderForm(); Review.renderHistory(); }
    if (view==='inbox') Inbox.render();
    if (view==='mood') { Mood.render(); Mood.renderSummary(); }
    if (view==='habit') Habit.render();
    if (view==='energy') Energy.renderEnergy();
    if (view==='goal') Goal.render();
    if (view==='skill') Skill.render();
    if (view==='time') Time.render();
    if (view==='growth-energy') GrowthEnergy.load();
    if (view==='io') IO.render();
    if (view==='network') Net.render();
    if (view==='methods') Method.render();
    window.scrollTo({top:0,behavior:'smooth'});
  },

  bindNav() {
    document.getElementById('nav').addEventListener('click', e=>{
      const item=e.target.closest('.nav-item'); if (item) this.go(item.dataset.view);
    });
  },
  bindSegs() {
    document.getElementById('dailyFilter').addEventListener('click', e=>{
      const b=e.target.closest('button'); if(!b) return;
      this.dailyFilter=b.dataset.f;
      document.querySelectorAll('#dailyFilter button').forEach(x=>x.classList.toggle('on',x===b));
      // 筛选联动：分类下拉自动切到对应领域
      const sel=document.getElementById('dailyDomain');
      if(sel){ const f=this.dailyFilter; if(f==='all'){ sel.value='work'; }
        else { const opt=[...sel.options].find(o=>o.value===f||o.value.startsWith(f+':')); if(opt) sel.value=opt.value; } }
      Daily.render();
    });
    document.getElementById('moodCalMode').addEventListener('click', e=>{
      const b=e.target.closest('button'); if(!b) return;
      Mood.mode=b.dataset.m;
      document.querySelectorAll('#moodCalMode button').forEach(x=>x.classList.toggle('on',x===b));
      Mood.renderCalendar();
    });
    document.getElementById('moodSumMode').addEventListener('click', e=>{
      const b=e.target.closest('button'); if(!b) return;
      App.moodSummaryMode=b.dataset.s;
      document.querySelectorAll('#moodSumMode button').forEach(x=>x.classList.toggle('on',x===b));
      Mood.renderSummary();
    });
    document.getElementById('reviewFlavor').addEventListener('click', e=>{
      const b=e.target.closest('button'); if(!b) return;
      this.reviewFlavor=b.dataset.v;
      document.querySelectorAll('#reviewFlavor button').forEach(x=>x.classList.toggle('on',x===b));
      Review.renderForm(); Review.renderHistory();
    });
    document.getElementById('reviewTabs').addEventListener('click', e=>{
      const b=e.target.closest('button'); if(!b) return;
      this.reviewType=b.dataset.t;
      document.querySelectorAll('#reviewTabs button').forEach(x=>x.classList.toggle('on',x===b));
      Review.renderForm(); Review.renderHistory();
    });
  },

  renderTop() {
    const h=new Date().getHours();
    const greet=h<6?'夜深了 🌙':h<11?'早安呀 ☀️':h<14?'午安 🌤️':h<18?'下午好 🍃':'晚上好 🌙';
    document.getElementById('greetTitle').textContent=greet;
    document.getElementById('dateLine').textContent=D.cn();
    const heroMap={
      morning:['今天也要好好生活呀','把重要的事做好，把喜欢的事留住。你已经在路上了，慢慢来，比较快。'],
      noon:['中午啦，记得吃饭休息 🍚','照顾好身体，才有力气照顾好生活。'],
      afternoon:['下午也要加油呀 🍃','再专注一小会儿，今天的目标就更近了。'],
      night:['辛苦啦，今天也谢谢你 🌙','不管今天过得怎样，能走到现在的你，已经很棒了。']
    };
    const key=h<11?'morning':h<14?'noon':h<18?'afternoon':'night';
    document.getElementById('heroTitle').textContent=heroMap[key][0];
    document.getElementById('heroSub').textContent=heroMap[key][1];
    document.getElementById('dailyDateLabel').textContent=`${new Date().getMonth()+1}月${new Date().getDate()}日`;
    const undone=Store.data.tasks.filter(t=>!t.done && (!t.date || t.date<=D.today())).length;
    document.getElementById('badgeDaily').textContent=undone;
    document.getElementById('badgeInbox').textContent=Store.data.inbox.length;
  },

  // 优先级三色按钮
  setPriority(p){
    document.querySelectorAll('#prioPicker button').forEach(b=>b.classList.toggle('on',b.dataset.p===p));
  },
  getPriority(){ const b=document.querySelector('#prioPicker button.on'); return b?b.dataset.p:'mid'; },
  // 日期/时间控件已改为可见原生控件，此处保留空实现以兼容旧调用
  syncDueLabel(){},
  syncTimeLabel(){},
  // 左下角每日鼓励语：按日期取，一天一句
  renderSideCheer(){
    const el=document.getElementById('sideCheer'); if(!el) return;
    const d=D.parse(D.today());
    const idx=Math.floor(d.getTime()/86400000) % DAILY_CHEERS.length;
    el.textContent=DAILY_CHEERS[idx];
  },

  checkin() { const t=D.today(); if(!Store.data.checkins[t]){ Store.data.checkins[t]=true; Store.save(); } },
  toast(msg){ const el=document.getElementById('toast'); el.textContent=msg; el.classList.add('show'); clearTimeout(this._tt); this._tt=setTimeout(()=>el.classList.remove('show'),2200); },
  esc(s){ return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); },

  renderToday() {
    const today=D.today();
    const stars=Store.data.tasks.filter(t=>t.star && !t.done);
    const doneStars=Store.data.tasks.filter(t=>t.star && t.done && t.date===today).length;
    const box=document.getElementById('todayTop3');
    let html='';
    if (stars.length===0 && doneStars===0) {
      html='<div class="empty"><span class="e-ico">⭐</span>还没定今日 Top 3<br>去「每日计划」里点 ☆ 选三件最重要的事</div>';
    } else {
      stars.slice(0,3).forEach(t=>{
        html+=`<div class="task"><div class="check" onclick="Daily.toggle('${t.id}')"></div><div class="t-body"><div class="t-title">${this.esc(t.title)}</div><div class="t-meta"><span class="tag ${t.domain}">${catLabel(t.domain,t.sub)}</span>${t.time?`<span class="tag time-tag">🕐 ${this.esc(t.time)}</span>`:''}</div></div><span class="star on">★</span></div>`;
      });
      if(doneStars) html+=`<div class="muted" style="margin-top:10px">✅ 今天已完成 ${doneStars} 件 Top 3，好厉害！</div>`;
    }
    box.innerHTML=html;
    document.getElementById('statTasks').textContent=Store.data.tasks.filter(t=>!t.done).length;
    document.getElementById('statToday').textContent=`${doneStars}/3`;
    let streak=0; const d=new Date();
    for(;;){ const k=D.fmt(d); if(Store.data.checkins[k]){streak++;d.setDate(d.getDate()-1);} else break; }
    document.getElementById('statStreak').textContent=streak+' 天';
    this.renderTodayGoals();
    Energy.renderDaily();
  },

  renderTodayGoals(){
    const box=document.getElementById('todayGoals'); if(!box) return;
    const key=D.weekKey();
    const goals=Store.data.weekGoals.filter(g=>g.weekKey===key).slice(0,3);
    if(!goals.length){
      box.innerHTML='<div class="empty" style="padding:14px"><span class="e-ico">🌱</span>本周还没定目标，去「每周计划」写下最重要的事，再拆成节点</div>';
      return;
    }
    box.innerHTML=goals.map(g=>{
      const st=g.steps||[]; const done=st.filter(s=>s.done).length;
      const pct=st.length?Math.round(done/st.length*100):(g.progress||0);
      const dots=st.length
        ? st.map(s=>`<span class="mini-dot ${s.done?'on':''}" title="${this.esc(s.text)}${s.date?' · '+s.date:''}">${s.done?'✓':''}</span>`).join('')
        : '<span class="muted">还没拆解节点</span>';
      return `<div class="tgoal">
        <div class="tg-top"><b title="${this.esc(g.title)}">${this.esc(g.title)}</b><span class="tg-pct">${pct}%</span></div>
        <div class="tg-track"><div class="tg-fill" style="width:${pct}%"></div></div>
        <div class="tg-dots">${dots}<span class="muted">${st.length?`${done}/${st.length} 步`:'去拆一下'}</span></div>
      </div>`;
    }).join('');
  },

  renderDaily(){ Daily.render(); },

  exportData() {
    const blob=new Blob([Store.exportData()],{type:'application/json'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
    a.download=`麦芒工作台备份_${D.today()}.json`; a.click(); URL.revokeObjectURL(a.href);
    this.toast('✅ 备份文件已下载');
  },
  importData(e) {
    const f=e.target.files[0]; if(!f) return;
    const r=new FileReader();
    r.onload=()=>{ try { Store.importData(r.result); this.toast('✅ 导入成功'); this.init(); } catch(err){ this.toast('❌ 文件格式不对'); } };
    r.readAsText(f); e.target.value='';
  },
  resetAll() {
    if(!confirm('确定清空全部数据吗？此操作不可恢复，建议先备份。')) return;
    if(!confirm('再确认一次：真的要清空所有任务、目标和复盘吗？')) return;
    Store.reset(); this.toast('已清空'); this.init();
  },
  quickAdd(){ this.go('inbox'); setTimeout(()=>document.getElementById('inboxInput').focus(),100); },
  closeModal(){ document.getElementById('overlay').classList.remove('show'); },
  showModal(html){ document.getElementById('modalBox').innerHTML=html; document.getElementById('overlay').classList.add('show'); }
};
window.App=App;

/* ---------- 语音模块：语音输入 + 萌宠语音播报 ---------- */
const Voice = {
  rec:null, listening:false, target:null, finalText:'',
  supported(){ return !!(window.SpeechRecognition||window.webkitSpeechRecognition); },
  // 去掉语音识别结果里的标点符号（保留汉字、字母、数字、空格）
  cleanText(s){ return String(s).replace(/[。．.，,、；;：:！!？?…~～\-—"'“”‘’（）()【】\[\]《》<>]/g,'').trim(); },
  // 开始语音输入，识别结果写入指定输入框
  start(inputId){
    const input=document.getElementById(inputId);
    if(!input){ App.toast('找不到输入框'); return; }
    if(!this.supported()){ App.toast('🎤 当前浏览器不支持语音输入，请用 Chrome 或 Edge 打开'); return; }
    if(this.listening){ this.stop(); return; }
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    const rec=new SR();
    rec.lang='zh-CN'; rec.continuous=false; rec.interimResults=true; rec.maxAlternatives=1;
    this.target=input; this.finalText=''; this.listening=true;
    input.classList.add('voice-listening');
    const btn=input.parentElement.querySelector('.voice-btn');
    if(btn) btn.classList.add('on');
    App.toast('🎤 听着呢，请说话…');
    let interim='';
    rec.onresult=(e)=>{
      interim=''; this.finalText='';
      for(let i=e.resultIndex;i<e.results.length;i++){
        const r=e.results[i];
        if(r.isFinal) this.finalText+=r[0].transcript;
        else interim+=r[0].transcript;
      }
      input.value=this.cleanText(this.finalText+interim);
    };
    rec.onerror=(e)=>{
      if(e.error!=='no-speech'&&e.error!=='aborted') App.toast('🎤 没听清，再试一次');
      this.cleanup();
    };
    rec.onend=()=>{
      this.cleanup();
      const finalVal=this.cleanText(input.value);
      if(finalVal){ input.value=finalVal; App.toast('✓ 语音已填入'); }
    };
    try{ rec.start(); this.rec=rec; }
    catch(err){ App.toast('🎤 无法启动，请检查麦克风权限'); this.cleanup(); }
  },
  stop(){ if(this.rec){ try{this.rec.stop();}catch(e){} this.rec=null; } this.cleanup(); },
  cleanup(){
    this.listening=false;
    if(this.target) this.target.classList.remove('voice-listening');
    document.querySelectorAll('.voice-btn.on').forEach(b=>b.classList.remove('on'));
  },
  // 给所有文本输入框/文本域注入麦克风按钮
  injectButtons(){
    const ids=['dailyInput','weekInput','inboxInput','moodNote','taskInput','singleActual','singleEval','energyNote','habitName','skillName'];
    ids.forEach(id=>{
      const input=document.getElementById(id); if(!input||input.dataset.voice==='1') return;
      input.dataset.voice='1';
      const btn=document.createElement('button');
      btn.type='button'; btn.className='voice-btn'; btn.title='语音输入'; btn.textContent='🎤';
      btn.onclick=(e)=>{ e.preventDefault(); e.stopPropagation(); Voice.start(id); };
      input.insertAdjacentElement('afterend',btn);
    });
  },
  // 萌宠语音播报：优先播放预生成的萌系音频（晓伊音色），失败降级到系统合成
  audio:null,
  voices:[
    {id:'xiaoyi',name:'晓伊 · 元气少女',dir:'../assets/workbench/voice/'},
    {id:'yunxia',name:'云夏 · 可爱少年',dir:'../assets/workbench/voice/yunxia/'}
  ],
  curVoice(){ const v=(Store.data.prefs&&Store.data.prefs.voice)||'xiaoyi'; return this.voices.find(x=>x.id===v)||this.voices[0]; },
  setVoice(id){ if(!Store.data.prefs) Store.data.prefs={}; Store.data.prefs.voice=id; Store.save(); App.toast('✓ 已切换音色'); },
  playClip(key){
    const src=this.curVoice().dir+key+'.mp3';
    try{
      if(this.audio){ this.audio.pause(); }
      this.audio=new Audio(src);
      this.audio.volume=1;
      this.audio.play().catch(()=>this.fallbackSpeak(Voice._lastText||''));
      return true;
    }catch(e){ return false; }
  },
  fallbackSpeak(text){
    if(!('speechSynthesis' in window)||!text) return false;
    try{
      window.speechSynthesis.cancel();
      const u=new SpeechSynthesisUtterance(text);
      u.lang='zh-CN'; u.pitch=1.6; u.rate=1.05;
      const voices=window.speechSynthesis.getVoices();
      const zh=voices.find(v=>/zh|cmn|Chinese/i.test(v.lang+' '+v.name));
      if(zh) u.voice=zh;
      window.speechSynthesis.speak(u);
      return true;
    }catch(e){ return false; }
  },
  speak(text,opts){
    opts=opts||{};
    this._lastText=text;
    if(opts.clip){ return this.playClip(opts.clip); }
    return this.fallbackSpeak(text);
  },
  // 根据心情说一句匹配的话（萌宠语气）
  moodMap:{
    '😄':{clip:'happy',text:'哇！今天这么开心呀，你的快乐都要溢出来啦，继续保持这份好状态！'},
    '🙂':{clip:'calm',text:'嗯，平平静静的一天也很棒呢，稳稳的节奏，就是最好的节奏。'},
    '🤩':{clip:'excited',text:'哇哦！这么兴奋，是不是有什么好事发生？快把这份热情用起来吧！'},
    '😐':{clip:'meh',text:'今天有点平淡呀，没关系，找件小事让自己开心一下，我陪着你。'},
    '😴':{clip:'tired',text:'累了吧？那就好好歇一歇，休息是为了走更远的路，别太拼啦。'},
    '😟':{clip:'anxious',text:'别着急，深呼吸，事情一件一件来，你已经做得很好了。'},
    '😢':{clip:'sad',text:'抱抱你，难过的时候不用逞强，慢慢来，明天又会是更好的一天。'},
    '😤':{clip:'angry',text:'呼，先消消气，离开一会儿喝口水，我在这儿等你，没关系的。'}
  },
  speakForMood(emoji){
    const item=this.moodMap[emoji]||{clip:'hi',text:'无论今天怎么样，我都在你这边，一起加油呀！'};
    this.currentClip=item.clip;
    this.speak(item.text,{clip:item.clip});
    return item.text;
  }
};
window.Voice=Voice;

/* ---------- 自定义日期/时间选择器 ---------- */
const Picker = {
  cur:null, mode:null, target:null, viewMonth:null, onPick:null, curVal:'',
  close(){
    if(this._outside){ document.removeEventListener('click',this._outside); this._outside=null; }
    if(this._outside2){ document.removeEventListener('click',this._outside2); this._outside2=null; }
    if(this.cur){ this.cur.remove(); this.cur=null; }
    this.target=null; this.onPick=null;
  },
  openDate(btn,onPick,curVal){
    this.close();
    this.target=btn; this.mode='date'; this.onPick=onPick||null;
    this.curVal=curVal!=null?curVal:(document.getElementById('dailyDue')?.value||'');
    const now=new Date(); this.viewMonth=new Date(now.getFullYear(),now.getMonth(),1);
    const pop=document.createElement('div'); pop.className='picker-pop';
    this.cur=pop; document.body.appendChild(pop);
    this.renderDate();
    this.position(btn,pop);
    setTimeout(()=>document.addEventListener('click',this._outside=()=>{ if(this.cur&&!this.cur.contains(event.target)) this.close(); }),0);
  },
  position(btn,pop){
    const r=btn.getBoundingClientRect();
    pop.style.left=Math.min(r.left, window.innerWidth-260)+'px';
    pop.style.top=(r.bottom+6+window.scrollY)+'px';
  },
  renderDate(){
    const pop=this.cur; if(!pop) return;
    const y=this.viewMonth.getFullYear(), m=this.viewMonth.getMonth();
    const first=new Date(y,m,1), start=(first.getDay()+6)%7, dim=new Date(y,m+1,0).getDate();
    const curVal=this.curVal;
    let h=`<div class="pk-head"><button onclick="Picker.shiftMonth(-1)">‹</button><b>${y}年${m+1}月</b><button onclick="Picker.shiftMonth(1)">›</button></div>`;
    h+='<div class="pk-grid">'+['一','二','三','四','五','六','日'].map(x=>`<div class="pk-wd">${x}</div>`).join('');
    for(let i=0;i<start;i++) h+='<div class="pk-cell blank"></div>';
    for(let d=1;d<=dim;d++){
      const ds=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      h+=`<div class="pk-cell ${ds===curVal?'on':''} ${ds===D.today()?'today':''}" onclick="Picker.pickDate('${ds}')">${d}</div>`;
    }
    h+='</div><div class="pk-quick"><button onclick="Picker.pickDate(\''+D.today()+'\')">今天</button><button onclick="Picker.pickDate(\''+D.addDays(D.today(),1)+'\')">明天</button><button onclick="Picker.clearDate()">清除</button></div>';
    pop.innerHTML=h;
  },
  shiftMonth(n){ this.viewMonth.setMonth(this.viewMonth.getMonth()+n); this.renderDate(); },
  pickDate(ds){
    const d=D.parse(ds);
    const label=`${d.getMonth()+1}月${d.getDate()}日`;
    if(this.onPick){ this.onPick(ds,label); }
    else { document.getElementById('dailyDue').value=ds; if(this.target){this.target.textContent=label; this.target.classList.add('has');} }
    this.close();
  },
  clearDate(){
    if(this.onPick){ this.onPick('','未定'); }
    else { document.getElementById('dailyDue').value=''; if(this.target){this.target.textContent='未设'; this.target.classList.remove('has');} }
    this.close();
  },
  openTime(btn,onPick,curVal){
    this.close(); this.target=btn; this.mode='time'; this.onPick=onPick||null;
    const pop=document.createElement('div'); pop.className='picker-pop pk-time'; this.cur=pop; document.body.appendChild(pop);
    const cur=curVal!=null?curVal:(document.getElementById('dailyTime')?.value||'09:00');
    const [ch,cm]=cur.split(':');
    let h='<div class="pk-time-title">选择时间</div><div class="pk-time-row"><div class="pk-col">';
    for(let i=0;i<24;i++){ const hh=String(i).padStart(2,'0'); h+=`<div class="pk-topt ${hh===ch?'on':''}" onclick="Picker.setHour('${hh}',this)">${hh}</div>`; }
    h+='</div><span class="pk-colon">:</span><div class="pk-col">';
    for(let i=0;i<60;i+=5){ const mm=String(i).padStart(2,'0'); h+=`<div class="pk-topt ${mm===cm?'on':''}" onclick="Picker.setMin('${mm}',this)">${mm}</div>`; }
    h+='</div></div><div class="pk-quick"><button onclick="Picker.confirmTime()" style="color:#2F6FED;font-weight:800">确定</button><button onclick="Picker.clearTime()">清除</button></div>';
    pop.innerHTML=h;
    this.position(btn,pop);
    this._tmp={h:ch,m:cm};
    setTimeout(()=>document.addEventListener('click',this._outside2=()=>{ if(this.cur&&!this.cur.contains(event.target)) this.close(); }),0);
  },
  setHour(hh,el){ el.parentElement.querySelectorAll('.pk-topt').forEach(x=>x.classList.remove('on')); el.classList.add('on'); this._tmp.h=hh; },
  setMin(mm,el){ el.parentElement.querySelectorAll('.pk-topt').forEach(x=>x.classList.remove('on')); el.classList.add('on'); this._tmp.m=mm; },
  commitTime(){
    const v=this._tmp.h+':'+this._tmp.m;
    if(this.onPick){ this.onPick(v,v); }
    else { document.getElementById('dailyTime').value=v; if(this.target){this.target.textContent=v; this.target.classList.add('has');} }
  },
  confirmTime(){ this.commitTime(); this.close(); },
  clearTime(){
    if(this.onPick){ this.onPick('','未设'); }
    else { document.getElementById('dailyTime').value=''; if(this.target){this.target.textContent='未设'; this.target.classList.remove('has');} }
    this.close();
  }
};
window.Picker=Picker;

/* ---------- 每日计划 ---------- */
// 领域/子分类映射（一级：work/life/grow/sport；二级 sub）
const DOM_LABEL={work:'工作',life:'生活',grow:'成长',sport:'运动'};
const SUB_LABEL={work:{'': '具体工作',skill:'技能提升'},life:{'':'生活'},grow:{'':'其他成长',read:'读书',event:'线下活动/培训'},sport:{'':'运动'}};
function catLabel(domain,sub){ const d=DOM_LABEL[domain]||domain; const s=(SUB_LABEL[domain]||{})[sub||'']; return s && s!==d ? d+'·'+s : d; }
window.catLabel=catLabel;

const Daily = {
  add() {
    const inp=document.getElementById('dailyInput'); const title=inp.value.trim(); if(!title) return;
    const raw=document.getElementById('dailyDomain').value; // 形如 work 或 work:skill
    const [domain,sub='']=raw.split(':');
    Store.data.tasks.push({id:Store.uid(),title,domain,sub,priority:App.getPriority(),due:document.getElementById('dailyDue').value||D.today(),time:document.getElementById('dailyTime').value||'',memo:'',progress:0,date:D.today(),done:false,star:false,createdAt:Date.now()});
    Store.save(); inp.value=''; document.getElementById('dailyDue').value=''; document.getElementById('dailyTime').value='';
    this.resetPickers();
    this.render(); App.renderTop(); App.toast('✓ 已添加');
  },
  resetPickers(){
    const db=document.getElementById('dueBtn'), tb=document.getElementById('timeBtn');
    if(db){ db.textContent='今天'; db.classList.remove('has'); }
    if(tb){ tb.textContent='未设'; tb.classList.remove('has'); }
    document.getElementById('dailyDue').value=''; document.getElementById('dailyTime').value='';
  },
  setMemo(id,val){ const t=Store.data.tasks.find(x=>x.id===id); if(t){ t.memo=val.trim(); Store.save(); App.toast('📝 已记下'); } },
  toggleMemo(id){ const el=document.getElementById('memo-'+id); if(!el) return; const show=el.style.display==='none'; el.style.display=show?'block':'none'; if(show) el.querySelector('input').focus(); },
  toggle(id) {
    const t=Store.data.tasks.find(x=>x.id===id); if(!t) return;
    t.done=!t.done; t.progress=t.done?100:(t.progress===100?0:t.progress);
    Store.save(); this.render(); App.renderToday(); App.renderTop();
    if(t.done) App.toast('🎉 又完成一件，很棒！');
  },
  setProgress(id,val){
    const t=Store.data.tasks.find(x=>x.id===id); if(!t) return;
    t.progress=Number(val); if(t.progress>=100) t.done=true; else if(t.done) t.done=false;
    Store.save();
    // 局部更新，不整体重绘（避免拖动打断）
    const row=document.querySelector(`.task[data-id="${id}"]`);
    if(row){ row.classList.toggle('done',t.done); const lab=row.querySelector('.pg-num'); if(lab) lab.textContent=t.progress+'%'; const chk=row.querySelector('.check'); if(chk) chk.textContent=t.done?'✓':''; }
    const ringPath=document.getElementById('ringPath'), ringText=document.getElementById('ringText');
    if(ringPath && ringText){ const pct=this.overallPct(); ringText.textContent=pct+'%'; ringPath.setAttribute('stroke-dasharray',`${pct} 100`); }
    App.renderTop();
  },
  toggleStar(id) {
    const t=Store.data.tasks.find(x=>x.id===id); if(!t) return;
    const starred=Store.data.tasks.filter(x=>x.star&&!x.done).length;
    if(!t.star && starred>=3){ App.toast('⭐ Top 3 最多三件哦'); return; }
    t.star=!t.star; Store.save(); this.render(); App.renderToday();
  },
  del(id) { if(!confirm('删除这件事？')) return; Store.data.tasks=Store.data.tasks.filter(x=>x.id!==id); Store.save(); this.render(); App.renderToday(); App.renderTop(); },
  /* ---- 任务拆解节点 ---- */
  expanded:{},
  toggleSteps(id){ this.expanded[id]=!this.expanded[id]; this.render(); },
  stepDone(t){ return (t.steps||[]).filter(s=>s.done).length; },
  stepPct(t){ const st=t.steps||[]; return st.length?Math.round(this.stepDone(t)/st.length*100):null; },
  overallPct(){
    const all=Store.data.tasks; if(!all.length) return 0;
    const sum=all.reduce((s,t)=>{
      const sp=this.stepPct(t);
      return s + (t.done?100:(sp!=null?sp:(t.progress||0)));
    },0);
    return Math.round(sum/all.length);
  },
  syncTaskProgress(t){ const p=this.stepPct(t); if(p!=null){ t.progress=p; t.done=(p>=100); } },
  addStep(taskId){
    const t=Store.data.tasks.find(x=>x.id===taskId); if(!t) return;
    const inp=document.getElementById('stepInput-'+taskId); if(!inp) return;
    const text=inp.value.trim(); if(!text) return;
    if(!Array.isArray(t.steps)) t.steps=[];
    t.steps.push({id:Store.uid(),text,date:'',time:'',done:false});
    this.syncTaskProgress(t); Store.save(); inp.value=''; this.render(); App.renderTop();
    setTimeout(()=>{ const el=document.getElementById('stepInput-'+taskId); if(el) el.focus(); },30);
  },
  toggleStep(taskId,stepId){
    const t=Store.data.tasks.find(x=>x.id===taskId); if(!t) return;
    const s=(t.steps||[]).find(x=>x.id===stepId); if(!s) return;
    s.done=!s.done; this.syncTaskProgress(t); Store.save(); this.render(); App.renderTop();
    if(t.done) Voice.speak('这一步完成啦，继续加油',{clip:'done'});
  },
  delStep(taskId,stepId){
    const t=Store.data.tasks.find(x=>x.id===taskId); if(!t) return;
    t.steps=(t.steps||[]).filter(x=>x.id!==stepId);
    this.syncTaskProgress(t); Store.save(); this.render(); App.renderTop();
  },
  editStepText(taskId,stepId,val){
    const t=Store.data.tasks.find(x=>x.id===taskId); if(!t) return;
    const s=(t.steps||[]).find(x=>x.id===stepId); if(!s) return;
    s.text=val.trim(); Store.save();
  },
  editTaskTitle(id,val){ const t=Store.data.tasks.find(x=>x.id===id); if(t&&val.trim()){ t.title=val.trim(); Store.save(); App.renderToday(); } },
  editTaskDate(id,btn){
    const t=Store.data.tasks.find(x=>x.id===id); if(!t) return;
    Picker.openDate(btn,(ds,label)=>{ t.due=ds||D.today(); Store.save(); btn.textContent=ds?label:'今天'; this.render(); });
  },
  editTaskTime(id,btn){
    const t=Store.data.tasks.find(x=>x.id===id); if(!t) return;
    Picker.openTime(btn,(v,label)=>{ t.time=v; Store.save(); btn.textContent=v||'未设'; this.render(); },t.time||'09:00');
  },
  editStepDate(taskId,stepId,btn){
    const t=Store.data.tasks.find(x=>x.id===taskId); const s=(t.steps||[]).find(x=>x.id===stepId); if(!s) return;
    Picker.openDate(btn,(ds,label)=>{ s.date=ds||''; Store.save(); this.render(); },s.date||'');
  },
  editStepTime(taskId,stepId,btn){
    const t=Store.data.tasks.find(x=>x.id===taskId); const s=(t.steps||[]).find(x=>x.id===stepId); if(!s) return;
    Picker.openTime(btn,(v,label)=>{ s.time=v||''; Store.save(); this.render(); },s.time||'09:00');
  },
  render() {
    let list=Store.data.tasks.slice().sort((a,b)=>{
      if(a.done!==b.done) return a.done?1:-1;
      if(a.star!==b.star) return a.star?-1:1;
      const p={high:0,mid:1,low:2}; return p[a.priority]-p[b.priority];
    });
    if(App.dailyFilter!=='all') list=list.filter(t=>t.domain===App.dailyFilter);
    const box=document.getElementById('dailyList');
    if(!list.length){ box.innerHTML='<div class="empty"><span class="e-ico">📝</span>这里还空空的，写下第一件事吧</div>'; }
    else {
      const pri={high:'高',mid:'中',low:'低'};
      box.innerHTML=list.map(t=>{
        const stepPct=this.stepPct(t);
        const pg=stepPct!=null?stepPct:(t.progress||0);
        const hasMemo=!!(t.memo&&t.memo.trim());
        const steps=t.steps||[];
        const open=!!this.expanded[t.id];
        const stepsHtml=stepsTimelineHTML('Daily',t.id,steps);
        return `<div class="task task-v2 ${t.done?'done':''} dom-${t.domain} ${open?'expanded':''}" data-id="${t.id}">
          <div class="check" onclick="Daily.toggle('${t.id}')">${t.done?'✓':''}</div>
          <div class="t-body">
            <div class="t-line1">
              <span class="t-title" onclick="Daily.toggleSteps('${t.id}')" title="点击展开拆解">${App.esc(t.title)}</span>
              ${steps.length?`<span class="step-count" onclick="Daily.toggleSteps('${t.id}')">🧩 ${this.stepDone(t)}/${steps.length}</span>`:''}
              <span class="t-mini ${hasMemo?'has':''}" onclick="Daily.toggleMemo('${t.id}')" title="备注">📝</span>
            </div>
            <div class="t-line2">
              <span class="tag ${t.domain}">${catLabel(t.domain,t.sub)}</span>
              <span class="tag p-${t.priority}">${pri[t.priority]}</span>
              <button class="tag time-tag mini-edit" onclick="Daily.editTaskTime('${t.id}',this)">🕐 ${t.time||'时间'}</button>
              <button class="tag date mini-edit" onclick="Daily.editTaskDate('${t.id}',this)">📅 ${t.due===D.today()?'今天':(t.due?Number(t.due.slice(5,7))+'/'+Number(t.due.slice(8,10)):'今天')}</button>
              <div class="pg-row"><div class="pg-track"><div class="pg-fill" style="width:${pg}%"></div>${stepPct==null?`<input type="range" min="0" max="100" step="5" value="${pg}" oninput="Daily.setProgress('${t.id}',this.value)" aria-label="进度">`:''}</div><span class="pg-num">${pg}%</span></div>
            </div>
            <div class="task-memo" id="memo-${t.id}" style="display:none"><input type="text" value="${App.esc(t.memo||'')}" placeholder="记一笔：总结 / 备注 / 复盘…" onchange="Daily.setMemo('${t.id}',this.value)"></div>
            <div class="steps-panel" style="display:${open?'block':'none'}">
              <div class="steps-title">🧩 任务拆解 <span class="muted">${stepPct!=null?`已完成 ${this.stepDone(t)}/${steps.length} 步`:'把大任务拆成小步骤，一步步来'}</span></div>
              <div class="steps-timeline">${stepsHtml}</div>
              <div class="step-add">
                <input type="text" id="stepInput-${t.id}" placeholder="加一个步骤，回车添加…" maxlength="40" onkeydown="if(event.key==='Enter')Daily.addStep('${t.id}')">
                <button class="step-add-btn" onclick="Daily.addStep('${t.id}')">＋</button>
              </div>
            </div>
          </div>
          <span class="star ${t.star?'on':''}" onclick="Daily.toggleStar('${t.id}')" title="设为Top3">${t.star?'★':'☆'}</span>
          <button class="t-del" onclick="Daily.del('${t.id}')">×</button>
        </div>`;
      }).join('');
    }
    const all=Store.data.tasks;
    const pct=this.overallPct();
    document.getElementById('ringText').textContent=pct+'%';
    document.getElementById('ringPath').setAttribute('stroke-dasharray',`${pct} 100`);
    // 萌宠随完成度变化
    const pet=document.getElementById('dailyPetAvatar'), say=document.getElementById('dailyPetSay');
    if(pet&&say){
      let face,word;
      if(pct===0){ face='🐱'; word=all.length?'新的一天，一件件来，我陪你～':'先写下第一件事吧，我在这儿等你～'; }
      else if(pct<30){ face='😺'; word='不错嘛，已经开始了！继续加油～'; }
      else if(pct<70){ face='😸'; word='渐入佳境！你今天状态很在线哦～'; }
      else if(pct<100){ face='🤩'; word='就差一点点啦，冲刺一下！'; }
      else { face='🏆'; word='全部完成！你太棒了，今天给自己一个大大的赞！'; }
      pet.textContent=face; say.textContent=word;
      // 完成度首次到100%时，萌宠欢呼一次
      if(pct===100 && this._lastPct!==100 && Store.data.tasks.length>0){
        Voice.speak(word,{clip:'done'});
      }
      this._lastPct=pct;
    }
  }
};
window.Daily=Daily;

/* ---------- 每周计划 ---------- */
const Weekly = {
  shift(n){ this.weekOffset+=n; this.render(); },
  addGoal(){ const inp=document.getElementById('weekInput'); const title=inp.value.trim(); if(!title) return; Store.data.weekGoals.push({id:Store.uid(),title,weekKey:D.weekRange(this.weekOffset).key,done:false,progress:0,createdAt:Date.now()}); Store.save(); inp.value=''; this.render(); App.toast('✓ 已加入本周'); },
  toggle(id){ const g=Store.data.weekGoals.find(x=>x.id===id); if(!g) return; g.done=!g.done; if(g.steps&&g.steps.length) g.steps.forEach(s=>s.done=g.done); g.progress=g.done?100:0; Store.save(); this.render(); },
  /* ---- 目标拆解：目标 → 节点（可设日期/时间，自动汇总进度） ---- */
  expanded:{},
  stepDone(g){ return (g.steps||[]).filter(s=>s.done).length; },
  stepPct(g){ const st=g.steps||[]; return st.length?Math.round(this.stepDone(g)/st.length*100):null; },
  syncProgress(g){ const p=this.stepPct(g); if(p!=null){ g.progress=p; g.done=(p>=100); } },
  toggleSteps(id){ this.expanded[id]=!this.expanded[id]; this.render(); },
  addStep(id){
    const g=Store.data.weekGoals.find(x=>x.id===id); if(!g) return;
    const inp=document.getElementById('gstepInput-'+id); if(!inp) return;
    const text=inp.value.trim(); if(!text) return;
    if(!Array.isArray(g.steps)) g.steps=[];
    g.steps.push({id:Store.uid(),text,date:'',time:'',done:false});
    this.syncProgress(g); Store.save(); inp.value=''; this.render();
    setTimeout(()=>{ const el=document.getElementById('gstepInput-'+id); if(el) el.focus(); },30);
  },
  toggleStep(id,stepId){
    const g=Store.data.weekGoals.find(x=>x.id===id); if(!g) return;
    const s=(g.steps||[]).find(x=>x.id===stepId); if(!s) return;
    s.done=!s.done; this.syncProgress(g); Store.save(); this.render();
  },
  delStep(id,stepId){
    const g=Store.data.weekGoals.find(x=>x.id===id); if(!g) return;
    g.steps=(g.steps||[]).filter(x=>x.id!==stepId);
    this.syncProgress(g); Store.save(); this.render();
  },
  editStepText(id,stepId,val){
    const g=Store.data.weekGoals.find(x=>x.id===id); if(!g) return;
    const s=(g.steps||[]).find(x=>x.id===stepId); if(!s) return;
    s.text=val.trim(); Store.save();
  },
  editStepDate(id,stepId,btn){
    const g=Store.data.weekGoals.find(x=>x.id===id); if(!g) return;
    const s=(g.steps||[]).find(x=>x.id===stepId); if(!s) return;
    Picker.openDate(btn,(ds,label)=>{ s.date=ds||''; Store.save(); this.render(); },s.date||'');
  },
  editStepTime(id,stepId,btn){
    const g=Store.data.weekGoals.find(x=>x.id===id); if(!g) return;
    const s=(g.steps||[]).find(x=>x.id===stepId); if(!s) return;
    Picker.openTime(btn,(v,label)=>{ s.time=v||''; Store.save(); this.render(); },s.time||'09:00');
  },
  setProgress(id,val){
    const g=Store.data.weekGoals.find(x=>x.id===id); if(!g) return;
    g.progress=Number(val); g.done=g.progress>=100; Store.save();
    const row=document.querySelector(`.goal[data-id="${id}"]`);
    if(row){ row.classList.toggle('g-done',g.done); const lab=row.querySelector('.pg-num'); if(lab) lab.textContent=g.progress+'%'; const chk=row.querySelector('.check'); if(chk) chk.textContent=g.done?'✓':''; }
  },
  setMemo(id,val){ const g=Store.data.weekGoals.find(x=>x.id===id); if(g){ g.memo=val.trim(); Store.save(); App.toast('📝 已记下'); } },
  del(id){ Store.data.weekGoals=Store.data.weekGoals.filter(x=>x.id!==id);Store.save();this.render(); },
  render(){
    const {key,start,end}=D.weekRange(this.weekOffset);
    document.getElementById('weekLabel').textContent=`${start.getMonth()+1}/${start.getDate()} — ${end.getMonth()+1}/${end.getDate()}`;
    const names=['周一','周二','周三','周四','周五','周六','周日']; const todayStr=D.today(); let html='';
    for(let i=0;i<7;i++){
      const d=new Date(start); d.setDate(d.getDate()+i); const ds=D.fmt(d);
      const tasks=Store.data.tasks.filter(t=>t.due===ds || (t.date===ds&&!t.due));
      html+=`<div class="day-col ${ds===todayStr?'today':''}"><div class="d-name">${names[i]}</div><div class="d-num">${d.getDate()}</div>`;
      tasks.slice(0,4).forEach(t=>{ html+=`<div class="day-item ${t.done?'done':''}" title="${App.esc(t.title)}">${App.esc(t.title.slice(0,10))}</div>`; });
      html+='</div>';
    }
    document.getElementById('weekStrip').innerHTML=html;
    const goals=Store.data.weekGoals.filter(g=>g.weekKey===key); const gbox=document.getElementById('weekGoals');
    if(!goals.length){ gbox.innerHTML='<div class="empty"><span class="e-ico">🎯</span>还没定本周最重要的事</div>'; if(window.App&&App.renderTodayGoals) App.renderTodayGoals(); return; }
    gbox.innerHTML=goals.map(g=>{
      const steps=g.steps||[]; const sp=this.stepPct(g); const pg=sp!=null?sp:(g.progress||0); const open=!!this.expanded[g.id];
      return `<div class="goal ${g.done?'g-done':''} ${open?'expanded':''}" data-id="${g.id}"><div class="goal-top">
        <div class="check" onclick="Weekly.toggle('${g.id}')">${g.done?'✓':''}</div>
        <div class="goal-body">
          <div class="goal-title" onclick="Weekly.toggleSteps('${g.id}')" style="cursor:pointer" title="点击展开目标拆解">${App.esc(g.title)}${steps.length?` <span class="step-count">🧩 ${this.stepDone(g)}/${steps.length}</span>`:''}</div>
          <div class="pg-row"><div class="pg-track"><div class="pg-fill" style="width:${pg}%"></div>${sp==null?`<input type="range" min="0" max="100" step="5" value="${pg}" oninput="Weekly.setProgress('${g.id}',this.value)" aria-label="进度">`:''}</div><span class="pg-num">${pg}%</span></div>
          <div class="task-memo"><input type="text" value="${App.esc(g.memo||'')}" placeholder="📝 记录进展 / 复盘…" onchange="Weekly.setMemo('${g.id}',this.value)"></div>
          <div class="steps-panel" style="display:${open?'block':'none'}">
            <div class="steps-title">🧩 目标拆解 <span class="muted">${steps.length?`已完成 ${this.stepDone(g)}/${steps.length} 步`:'把目标拆成能立刻动手的小步，每步给个日子'}</span></div>
            <div class="steps-timeline">${stepsTimelineHTML('Weekly',g.id,steps)}</div>
            <div class="step-add">
              <input type="text" id="gstepInput-${g.id}" placeholder="加一个拆解节点，回车添加…" maxlength="40" onkeydown="if(event.key==='Enter')Weekly.addStep('${g.id}')">
              <button class="step-add-btn" onclick="Weekly.addStep('${g.id}')">＋</button>
            </div>
          </div>
        </div>
        <div class="goal-actions"><button class="t-del" style="opacity:1" onclick="Weekly.del('${g.id}')">×</button></div>
      </div></div>`;
    }).join('');
    if(window.App && App.renderTodayGoals) App.renderTodayGoals();
  }
};
window.Weekly=Weekly;

/* ---------- 每月计划 ---------- */
const Monthly = {
  calMonth:'', selectedDay:'',
  shiftMonth(n){ const d=this.calMonth?D.parse(this.calMonth+'-01'):new Date(); d.setMonth(d.getMonth()+n); this.calMonth=D.fmt(d).slice(0,7); this.selectedDay=''; this.renderCalendar(); },
  // 点格子：展开内联输入，可直接写当天的事
  pickDay(ds){
    this.selectedDay=ds;
    document.querySelectorAll('#monthCalGrid .cal-cell').forEach(x=>x.classList.toggle('sel',x.dataset.d===ds));
    const cell=document.querySelector(`#monthCalGrid .cal-cell[data-d="${ds}"]`);
    if(!cell) return;
    if(cell.querySelector('.cal-inline')) return;
    const inp=document.createElement('input');
    inp.className='cal-inline'; inp.type='text'; inp.maxLength='24'; inp.placeholder='写下这天要做的事…';
    let done=false;
    const commit=()=>{ if(done) return; done=true; const v=inp.value.trim(); if(v) this.addDayGoal(ds,v); else { try{inp.remove();}catch(e){} } };
    inp.onkeydown=(e)=>{
      if(e.key==='Enter'){ e.preventDefault(); commit(); }
      if(e.key==='Escape'){ done=true; try{inp.remove();}catch(e){} }
    };
    inp.onblur=()=>{ setTimeout(commit,50); };
    cell.appendChild(inp);
    inp.focus();
  },
  addDayGoal(ds,title){
    Store.data.monthGoals.push({id:Store.uid(),title,monthKey:ds.slice(0,7),targetDate:ds,done:false,progress:0,createdAt:Date.now()});
    Store.save(); this.renderCalendar(); this.render(); App.toast('✓ 已加到 '+Number(ds.slice(8))+' 号');
  },
  delInline(ds,ev){ ev.stopPropagation(); const g=Store.data.monthGoals.find(x=>x.id===ev.target.dataset.id); if(g){ g.title=''; Store.save(); this.renderCalendar(); this.render(); } },
  renderCalendar(){
    if(!this.calMonth) this.calMonth=D.monthKey();
    document.getElementById('mCalLabel').textContent=this.calMonth.replace('-','年')+'月';
    const [y,m]=this.calMonth.split('-').map(Number);
    const first=new Date(y,m-1,1), start=(first.getDay()+6)%7, dim=new Date(y,m,0).getDate();
    let h=['一','二','三','四','五','六','日'].map(x=>`<div class="cal-wd">${x}</div>`).join('');
    for(let i=0;i<start;i++) h+='<div class="cal-cell blank"></div>';
    for(let d=1;d<=dim;d++){
      const ds=`${this.calMonth}-${String(d).padStart(2,'0')}`;
      const goals=Store.data.monthGoals.filter(g=>g.targetDate===ds && g.title);
      const lu=lunarOf(ds);
      const title=lu.day?` title="${ds} 农历${lu.month}${lu.day} ${lu.ganzhi}${lu.zodiac}年"`:'';
      h+=`<div class="cal-cell ${goals.length?'has':''} ${ds===D.today()?'today':''} ${ds===this.selectedDay?'sel':''}" data-d="${ds}" onclick="Monthly.pickDay('${ds}')"${title}><span class="cal-d">${d}${lunarTag(ds)}</span>`;
      if(goals.length){
        h+=goals.slice(0,3).map(g=>`<span class="goal-mini" title="${App.esc(g.title)}">${g.done?'✓ ':''}${App.esc(g.title.slice(0,7))}</span>`).join('');
        if(goals.length>3) h+=`<span class="goal-mini" style="color:var(--ink3)">+${goals.length-3} 更多</span>`;
      } else {
        h+='<span class="goal-add">＋</span>';
      }
      h+='</div>';
    }
    document.getElementById('monthCalGrid').innerHTML=h;
  },
  toggle(id){ const g=Store.data.monthGoals.find(x=>x.id===id); if(g){g.done=!g.done;g.progress=g.done?100:0;Store.save();this.render();} },
  setProgress(id,val){
    const g=Store.data.monthGoals.find(x=>x.id===id); if(!g) return;
    g.progress=Number(val); g.done=g.progress>=100; Store.save();
    const row=document.querySelector(`.goal[data-id="${id}"]`);
    if(row){ row.classList.toggle('g-done',g.done); const lab=row.querySelector('.pg-num'); if(lab) lab.textContent=g.progress+'%'; const chk=row.querySelector('.check'); if(chk) chk.textContent=g.done?'✓':''; }
  },
  del(id){ Store.data.monthGoals=Store.data.monthGoals.filter(x=>x.id!==id);Store.save();this.render(); },
  editTheme(){
    document.getElementById('themeView').style.display='none';
    document.getElementById('themeHint').style.display='none';
    const box=document.getElementById('themeEdit');
    box.style.display='flex';
    const inp=document.getElementById('monthThemeInput');
    inp.value=Store.data.monthThemes[D.monthKey()]||'';
    inp.focus(); inp.select();
  },
  cancelTheme(){ document.getElementById('themeEdit').style.display='none'; this.renderThemeView(); },
  renderThemeView(){
    const mk=D.monthKey(), theme=Store.data.monthThemes[mk]||'';
    const view=document.getElementById('themeView'), hint=document.getElementById('themeHint');
    if(!view) return;
    view.style.display=''; hint.style.display='';
    if(theme){ view.textContent=theme; view.classList.remove('empty'); hint.textContent='点一下可以修改'; }
    else { view.textContent='还没定主题，点这里写一个'; view.classList.add('empty'); hint.textContent='点一下，写下这个月想活成的样子'; }
  },
  saveTheme(){
    const v=document.getElementById('monthThemeInput').value.trim();
    Store.data.monthThemes[D.monthKey()]=v; Store.save();
    document.getElementById('themeEdit').style.display='none';
    this.renderThemeView();
    App.toast(v?'✓ 主题已保存':'已清空主题');
  },
  render(){
    const mk=D.monthKey();
    this.renderThemeView();
    document.getElementById('monthLabel').textContent=`${new Date().getFullYear()}年${new Date().getMonth()+1}月`;
    const goals=Store.data.monthGoals.filter(g=>g.monthKey===mk && g.title); const box=document.getElementById('monthGoals');
    if(!goals.length){ box.innerHTML='<div class="empty"><span class="e-ico">🏁</span>点左边日历的日期，写下这个月要做的事</div>'; return; }
    // 按日期分组：有日期的按日期排，无日期的放最后
    const dated=goals.filter(g=>g.targetDate).sort((a,b)=>a.targetDate.localeCompare(b.targetDate));
    const undated=goals.filter(g=>!g.targetDate);
    const goalHtml=g=>{ const pg=g.progress||0; return `<div class="goal ${g.done?'g-done':''}" data-id="${g.id}"><div class="goal-top"><div class="check" onclick="Monthly.toggle('${g.id}')">${g.done?'✓':''}</div><div class="goal-body"><div class="goal-title">${App.esc(g.title)}</div><div class="pg-row"><div class="pg-track"><div class="pg-fill" style="width:${pg}%"></div><input type="range" min="0" max="100" step="5" value="${pg}" oninput="Monthly.setProgress('${g.id}',this.value)" aria-label="进度"></div><span class="pg-num">${pg}%</span></div></div><div class="goal-actions"><button class="t-del" style="opacity:1" onclick="Monthly.del('${g.id}')">×</button></div></div></div>`; };
    let h='';
    if(dated.length){
      let lastDate='';
      dated.forEach(g=>{ if(g.targetDate!==lastDate){ lastDate=g.targetDate; h+=`<div style="margin:12px 0 6px;font-size:12px;font-weight:800;color:var(--peach)">📅 ${Number(g.targetDate.slice(5,7))}月${Number(g.targetDate.slice(8,10))}日</div>`; } h+=goalHtml(g); });
    }
    if(undated.length){ h+='<div style="margin:14px 0 6px;font-size:12px;font-weight:800;color:var(--ink3)">📌 未指定日期</div>'+undated.map(goalHtml).join(''); }
    box.innerHTML=h;
  }
};
window.Monthly=Monthly;

/* ---------- 复盘中心（双模板） ---------- */
const Review = {
  templates: {
    light: {
      day:[{k:'done',label:'✅ 今天做成了什么？',ph:'哪怕很小的一件事也写下来…'},{k:'undone',label:'❌ 没完成的是？',ph:'客观写，不怪自己…'},{k:'learn',label:'💡 今天学到了什么？',ph:'一个观察、一点体会…'},{k:'next',label:'➡️ 明天第一件事',ph:'只写一件…'}],
      week:[{k:'wins',label:'🏆 Wins · 这周做成了什么？',ph:'列出你的成果，多多益善…'},{k:'challenges',label:'🧗 Challenges · 卡在哪了？',ph:'遇到的阻碍和困难…'},{k:'learnings',label:'💡 Learnings · 学到什么？',ph:'经验、教训、新认知…'},{k:'focus',label:'🎯 Next Week Focus · 下周聚焦',ph:'下周最重要的方向…'},{k:'important',label:'⚠️ 重要不紧急的事，有没有被挤掉？',ph:'想一想那些一直被推迟的事…'}],
      month:[{k:'rate',label:'📊 目标达成率',ph:'对照月初的关键结果，逐条看完成情况…'},{k:'value',label:'💎 本月最有价值的一件事',ph:'哪件事最值得？…'},{k:'stop',label:'🛑 最该停止的一件事',ph:'什么在消耗你却没回报？…'},{k:'nextTheme',label:'🌱 下月主题建议',ph:'给下个月一个方向…'}],
      year:[{k:'achieve',label:'🏆 年度最重要的 3 个成果',ph:'这一年做成了什么？…'},{k:'growth',label:'📈 能力成长',ph:'练出了哪些硬本领…'},{k:'regret',label:'💭 遗憾与未完成',ph:'哪些目标没达成，为什么…'},{k:'learning',label:'💡 最大的认知升级',ph:'今年想明白的道理…'},{k:'next',label:'🎯 明年主题与方向',ph:'给下一年一个词和方向…'}]
    },
    meng: {
      day:[{k:'time',label:'⏱ 时间记录',ph:'今天的时间都花在哪了…'},{k:'undone',label:'❌ 未完成事项',ph:'客观写下来…'},{k:'extra',label:'✅ 多完成事项',ph:'计划之外还做成了什么…'},{k:'reason',label:'🔍 原因解析',ph:'为什么没完成/多完成…'},{k:'advice',label:'💡 时间管理建议',ph:'下次怎么调整…'},{k:'insight',label:'🌱 今天想明白的一个道理',ph:'一个认知上的收获…'}],
      week:[{k:'undone',label:'❌ 未完成事项',ph:'这周没完成的…'},{k:'extra',label:'✅ 多完成事项',ph:'这周额外做成的事…'},{k:'quad',label:'📊 四象限分析评估',ph:'重要不紧急的事推进得怎样…'},{k:'advice',label:'🔧 时间管理建议（≥3条）',ph:'1…2…3…'},{k:'insight',label:'🌱 想明白的一个道理',ph:'本周最大的认知收获…'}],
      month:[{k:'last',label:'📆 上月反思（遗憾+收获）',ph:'回看上个月…'},{k:'work',label:'💼 本月工作重点',ph:'金钱 or 自我提升…'},{k:'grow',label:'📚 自我提升重点',ph:'要练的硬本领、要看的书…'},{k:'health',label:'🏃 健康管理',ph:'作息、运动、饮食…'},{k:'family',label:'👨‍👩‍👧 家庭安排',ph:'陪伴家人的计划…'},{k:'custom',label:'✨ 个性化安排',ph:'其他重要的事…'}],
      year:[{k:'achieve',label:'🏆 年度成果盘点',ph:'今年最重要的成果…'},{k:'growth',label:'📈 硬本领进度',ph:'1000天计划推进到哪了…'},{k:'regret',label:'💭 未完成的目标',ph:'哪些没做到…'},{k:'learning',label:'🌱 想明白的道理',ph:'认知上的收获…'},{k:'next',label:'🎯 明年方向',ph:'下一年主题…'}]
    }
  },
  periodKey(){ if(App.reviewType==='day') return D.today(); if(App.reviewType==='week') return D.weekRange(0).key; if(App.reviewType==='month') return D.monthKey(); return String(new Date().getFullYear()); },
  key(){ return App.reviewFlavor+'|'+App.reviewType+'|'+this.periodKey(); },
  find(){ return Store.data.reviews.find(r=>r.key===this.key()); },
  renderForm(){
    const t=App.reviewType, tpl=this.templates[App.reviewFlavor][t], existing=this.find();
    const title=(App.reviewFlavor==='light'?'轻量版 · ':'萌姐六步 · ')+({day:'日复盘',week:'周复盘',month:'月复盘',year:'年复盘'}[t]);
    let inner='<div class="card"><h2><span class="h-ico">✍️</span>'+title+' · '+this.periodLabel()+'</h2><div class="review-grid">';
    tpl.forEach(f=>{ inner+=`<div class="review-block" style="margin:0"><h3>${f.label}</h3><textarea id="rv_${f.k}" placeholder="${f.ph}">${existing?(existing.fields[f.k]||''):''}</textarea></div>`; });
    const autoBtn = (App.reviewType==='day'||App.reviewType==='week'||App.reviewType==='month') ? `<button class="auto-review-btn" onclick="Review.autoGenerate()">✨ 根据记录自动生成草稿</button>` : '';
    inner+='</div><div style="margin-top:16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="chip-btn primary" onclick="Review.save()">💾 保存复盘</button>'+autoBtn+'<span class="muted">'+(existing?'已有记录，保存会更新':'写下这一期的思考')+'</span></div></div>';
    document.getElementById('reviewForm').innerHTML=inner;
  },
  periodLabel(){
    if(App.reviewType==='day') return D.cn();
    if(App.reviewType==='week'){ const r=D.weekRange(0); return `${r.start.getMonth()+1}/${r.start.getDate()} — ${r.end.getMonth()+1}/${r.end.getDate()}`; }
    if(App.reviewType==='month') return `${new Date().getFullYear()}年${new Date().getMonth()+1}月`;
    return String(new Date().getFullYear())+'年';
  },
  save(){
    const fields={}; this.templates[App.reviewFlavor][App.reviewType].forEach(f=>{ const el=document.getElementById('rv_'+f.k); fields[f.k]=el?el.value.trim():''; });
    const existing=this.find();
    if(existing){ existing.fields=fields; existing.updatedAt=Date.now(); existing.auto=false; }
    else Store.data.reviews.push({id:Store.uid(),flavor:App.reviewFlavor,key:this.key(),type:App.reviewType,periodKey:this.periodKey(),fields,createdAt:Date.now()});
    Store.save(); App.toast('🌿 复盘已保存'); this.renderHistory(); this.renderForm();
  },
  // 根据任务/进度/备忘录/心情自动生成复盘草稿（可继续编辑）
  autoGenerate(){
    const type=App.reviewType, today=D.today();
    let done=[], undone=[], memo=[];
    if(type==='day'){
      const ts=Store.data.tasks.filter(t=>t.date===today||t.due===today);
      done=ts.filter(t=>t.done).map(t=>t.title); undone=ts.filter(t=>!t.done).map(t=>t.title);
      memo=ts.filter(t=>t.memo).map(t=>t.title+'：'+t.memo);
    } else if(type==='week'){
      const r=D.weekRange(0), ds=[]; for(let i=0;i<7;i++) ds.push(D.fmt(new Date(r.start.getFullYear(),r.start.getMonth(),r.start.getDate()+i)));
      const ts=Store.data.tasks.filter(t=>ds.includes(t.date)||ds.includes(t.due));
      done=ts.filter(t=>t.done).map(t=>t.title); undone=ts.filter(t=>!t.done).map(t=>t.title);
      memo=Store.data.weekGoals.filter(g=>g.weekKey===r.key).map(g=>g.title+(g.progress?'（'+g.progress+'%）':''));
    } else if(type==='month'){
      const mk=D.monthKey(), ts=Store.data.tasks.filter(t=>(t.date||'').startsWith(mk)||(t.due||'').startsWith(mk));
      done=ts.filter(t=>t.done).map(t=>t.title); undone=ts.filter(t=>!t.done).map(t=>t.title);
      memo=Store.data.monthGoals.filter(g=>g.monthKey===mk).map(g=>g.title+(g.progress?'（'+g.progress+'%）':''));
    }
    const mood=Store.data.moods[today];
    const tpl=this.templates[App.reviewFlavor][type];
    const gen={};
    tpl.forEach(f=>{
      if(f.k==='done'||f.k==='wins'||f.k==='extra'||f.k==='achieve') gen[f.k]=(done.length?'✅ '+done.map(x=>'- '+x).join('\n'):'');
      else if(f.k==='undone') gen[f.k]=(undone.length?undone.map(x=>'- '+x).join('\n'):'');
      else if(f.k==='learn'||f.k==='insight'||f.k==='learning') gen[f.k]=memo.length?memo.map(x=>'- '+x).join('\n'):'';
      else if(f.k==='rate') gen[f.k]=`完成 ${done.length} 件 / 共 ${done.length+undone.length} 件`;
      else if(f.k==='next') gen[f.k]=(undone.length?'明天第一件事：'+undone[0]:'');
    });
    if(mood) gen.done=(gen.done?gen.done+'\n':'')+`今日心情：${mood.emoji} ${mood.label||''}${mood.note?'（'+mood.note+'）':''}`;
    const existing=this.find();
    if(existing){ Object.keys(gen).forEach(k=>{ if(gen[k] && !existing.fields[k]) existing.fields[k]=gen[k]; }); existing.auto=true; existing.updatedAt=Date.now(); }
    else Store.data.reviews.push({id:Store.uid(),flavor:App.reviewFlavor,key:this.key(),type,periodKey:this.periodKey(),fields:gen,auto:true,createdAt:Date.now()});
    Store.save(); this.renderForm(); this.renderHistory(); App.toast('✨ 草稿已生成，可继续编辑保存');
  },
  // 每天 22:00 自动生成当天复盘草稿（页面打开时生效，已生成则不重复）
  autoDailyTick(){
    const c=Store.data.remind||{}; const today=D.today();
    if(c.lastAutoReview===today) return;
    const h=new Date().getHours(); if(h<22) return;
    const has=Store.data.tasks.some(t=>t.date===today||t.due===today);
    if(!has) return;
    const key='light|day|'+today;
    if(!Store.data.reviews.find(r=>r.key===key)){
      const prev=App.reviewType, prevF=App.reviewFlavor;
      App.reviewType='day'; App.reviewFlavor='light'; this.autoGenerate();
      App.reviewType=prev; App.reviewFlavor=prevF;
    }
    c.lastAutoReview=today; Store.save();
  },
  historyList(){
    const kw=(document.getElementById('reviewKeyword')?.value||'').trim().toLowerCase();
    let list=Store.data.reviews.slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
    if(kw) list=list.filter(r=>{ const tpl=this.templates[r.flavor]?.[r.type]||[]; const txt=r.periodKey+' '+Object.values(r.fields||{}).join(' '); return txt.toLowerCase().includes(kw); });
    return list;
  },
  renderHistory(){
    const box=document.getElementById('reviewHistory'); if(!box) return;
    const list=this.historyList();
    if(!list.length){ box.innerHTML='<div class="empty"><span class="e-ico">📖</span>还没有复盘记录</div>'; return; }
    const typeName={day:'日复盘',week:'周复盘',month:'月复盘',year:'年复盘'};
    box.innerHTML=list.map(r=>{
      const tpl=(this.templates[r.flavor]||this.templates.light)[r.type]||[];
      const preview=Object.values(r.fields||{}).find(v=>v&&v.trim())||'';
      const fields=tpl.filter(f=>r.fields&&r.fields[f.k]).map(f=>`<div class="rc-field"><b>${f.label}</b><div style="white-space:pre-wrap">${App.esc(r.fields[f.k])}</div></div>`).join('');
      return `<div class="review-card" data-id="${r.id}"><div class="rc-head" onclick="Review.toggleCard('${r.id}')"><span class="rc-date">🗓️ ${App.esc(r.periodKey)}</span><span class="muted">${typeName[r.type]||r.type} · ${r.flavor==='meng'?'萌姐版':'轻量版'}</span>${r.auto?'<span class="rc-auto">✨自动生成</span>':''}<span class="rc-preview">${App.esc(preview.slice(0,60))}</span><span class="rc-arrow">▶</span></div><div class="rc-body">${fields||'<div class="muted">（空）</div>'}<div class="rc-actions"><button class="mini-btn blue" onclick="Review.edit('${r.id}')">编辑</button><button class="mini-btn" onclick="Review.del('${r.id}')">删除</button></div></div></div>`;
    }).join('');
  },
  toggleCard(id){ const el=document.querySelector(`.review-card[data-id="${id}"]`); if(el) el.classList.toggle('open'); },
  edit(id){
    const r=Store.data.reviews.find(x=>x.id===id); if(!r) return;
    App.reviewFlavor=r.flavor; App.reviewType=r.type;
    document.querySelectorAll('#reviewFlavor button').forEach(b=>b.classList.toggle('on',b.dataset.v===r.flavor));
    document.querySelectorAll('#reviewTabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===r.type));
    this.renderForm(); App.go('review');
    setTimeout(()=>document.getElementById('reviewForm')?.scrollIntoView({behavior:'smooth',block:'start'}),100);
  },
  del(id){ if(!confirm('删除这条复盘？')) return; Store.data.reviews=Store.data.reviews.filter(r=>r.id!==id);Store.save();this.renderHistory();this.renderForm(); }
};
window.Review=Review;

/* ---------- 收集箱 ---------- */
const Inbox = {
  add(){ const inp=document.getElementById('inboxInput'); const text=inp.value.trim(); if(!text) return; Store.data.inbox.push({id:Store.uid(),text,createdAt:Date.now()}); Store.save(); inp.value=''; this.render(); App.renderTop(); App.toast('✓ 已丢进收集箱'); },
  convert(id){ const it=Store.data.inbox.find(x=>x.id===id); if(!it) return; Store.data.tasks.push({id:Store.uid(),title:it.text,domain:'life',sub:'',priority:'mid',due:D.today(),time:'',progress:0,date:D.today(),done:false,star:false,createdAt:Date.now()}); Store.data.inbox=Store.data.inbox.filter(x=>x.id!==id); Store.save(); this.render(); App.renderTop(); App.toast('✓ 已转成今日任务'); },
  del(id){ Store.data.inbox=Store.data.inbox.filter(x=>x.id!==id);Store.save();this.render();App.renderTop(); },
  render(){
    const box=document.getElementById('inboxList');
    if(!Store.data.inbox.length){ box.innerHTML='<div class="empty"><span class="e-ico">📥</span>收集箱是空的，脑子里的碎片先丢进来</div>'; return; }
    box.innerHTML=Store.data.inbox.slice().reverse().map(it=>`
      <div class="inbox-item"><div class="dot"></div><div class="txt">${App.esc(it.text)}</div>
      <span class="convert" onclick="Inbox.convert('${it.id}')">转为任务</span>
      <button class="t-del" style="opacity:1" onclick="Inbox.del('${it.id}')">×</button></div>`).join('');
  }
};
window.Inbox=Inbox;

/* ---------- ① 七个人物法 ---------- */
const Goal = {
  addPerson(){ Store.data.persons.push({id:Store.uid(),name:'',level:'中',s1:'',s2:'',s3:''});Store.save();this.render(); },
  del(id){ Store.data.persons=Store.data.persons.filter(p=>p.id!==id);Store.save();this.render(); },
  update(id,field,val){ const p=Store.data.persons.find(x=>x.id===id); if(p){p[field]=val;Store.save();} },
  calc(){
    const freq={}; Store.data.persons.forEach(p=>[p.s1,p.s2,p.s3].forEach(s=>{ s=(s||'').trim(); if(s) freq[s]=(freq[s]||0)+1; }));
    const sorted=Object.entries(freq).sort((a,b)=>b[1]-a[1]); const box=document.getElementById('freqBox');
    if(!sorted.length){ box.innerHTML='<div class="empty">先填写榜样的硬本领，再统计</div>'; document.getElementById('topSkills').innerHTML=''; return; }
    const max=sorted[0][1];
    box.innerHTML=sorted.map(([n,c])=>`<div class="freq-bar"><span class="name">${App.esc(n)}</span><div class="bar" style="width:${Math.max(12,c/max*300)}px"></div><span class="cnt">${c} 次</span></div>`).join('');
    document.getElementById('topSkills').innerHTML='<div class="note-box"><b>🎯 你要重点修炼的前 3 项硬本领：</b><br>'+sorted.slice(0,3).map((x,i)=>`${i+1}. ${App.esc(x[0])}（出现 ${x[1]} 次）`).join('<br>')+'</div>';
  },
  render(){
    const box=document.getElementById('personList');
    if(!Store.data.persons.length){ box.innerHTML='<div class="empty"><span class="e-ico">👥</span>点右上角"加一行"，写下你想成为的 7 个人</div>'; return; }
    box.innerHTML=Store.data.persons.map((p,i)=>`<div class="person-row">
      <select onchange="Goal.update('${p.id}','level',this.value)" style="border:1px solid var(--line);border-radius:8px;padding:8px;font-size:12px;font-family:inherit"><option value="高" ${p.level==='高'?'selected':''}>高·够得着</option><option value="中" ${p.level==='中'?'selected':''}>中·进阶</option><option value="低" ${p.level==='低'?'selected':''}>低·遥远</option></select>
      <input value="${App.esc(p.name)}" placeholder="榜样 ${i+1}" onchange="Goal.update('${p.id}','name',this.value)">
      <input value="${App.esc(p.s1)}" placeholder="硬本领1" onchange="Goal.update('${p.id}','s1',this.value)">
      <div style="display:flex;gap:6px;align-items:center"><input value="${App.esc(p.s2)}" placeholder="硬本领2" onchange="Goal.update('${p.id}','s2',this.value)"><input value="${App.esc(p.s3)}" placeholder="硬本领3" onchange="Goal.update('${p.id}','s3',this.value)" style="max-width:110px"><button class="i-del" style="opacity:1" onclick="Goal.del('${p.id}')">×</button></div>
    </div>`).join('');
  }
};
window.Goal=Goal;

/* ---------- ② 硬本领 1000 天 ---------- */
const Skill = {
  add(){ const name=document.getElementById('skillName').value.trim(); if(!name)return; Store.data.skills.push({id:Store.uid(),name,slot:document.getElementById('skillSlot').value.trim(),start:document.getElementById('skillStart').value||D.today(),done:{}}); Store.save(); document.getElementById('skillName').value=''; document.getElementById('skillSlot').value=''; this.render(); App.toast('✓ 已加入修炼计划'); },
  check(id){ const s=Store.data.skills.find(x=>x.id===id); const t=D.today(); if(!s)return; if(s.done[t])delete s.done[t];else s.done[t]=true; Store.save(); this.render(); },
  del(id){ Store.data.skills=Store.data.skills.filter(x=>x.id!==id);Store.save();this.render(); },
  render(){
    const box=document.getElementById('skillList');
    if(!Store.data.skills.length){ box.innerHTML='<div class="card"><div class="empty"><span class="e-ico">💪</span>还没有修炼计划<br>从七个人物法选出的硬本领，这里练起来</div></div>'; return; }
    box.innerHTML=Store.data.skills.map(s=>{
      const days=Object.keys(s.done).length; const start=new Date(s.start); const diff=Math.floor((Date.now()-start.getTime())/86400000);
      return `<div class="card" style="margin-bottom:14px"><div class="card-head"><h2><span class="h-ico">💪</span>${App.esc(s.name)}</h2><button class="i-del" style="opacity:1" onclick="Skill.del('${s.id}')">×</button></div>
        <div class="i-meta" style="margin-bottom:12px"><span class="tag g">已坚持 ${days} 天</span><span class="tag t">第 ${Math.max(1,diff+1)} / 1000 天</span>${s.slot?`<span class="tag y">⏰ ${App.esc(s.slot)}</span>`:''}</div>
        <div class="habit"><span class="h-name">今日打卡</span><div class="h-days"><div class="d ${s.done[D.today()]?'on':''} today" style="width:auto;padding:0 10px;font-size:11px" onclick="Skill.check('${s.id}')">${s.done[D.today()]?'✓ 已完成':'打卡'}</div></div></div>
      </div>`;
    }).join('');
  }
};
window.Skill=Skill;

/* ---------- ③ 单点突破法 ---------- */
const Time = {
  addTask(){
    const inp=document.getElementById('taskInput'); const title=inp.value.trim(); if(!title)return;
    const q=document.getElementById('taskQuad').value;
    const today=Store.data.tasks.filter(x=>x.date===D.today()).length;
    if(today>=3){ App.toast('⚠️ 每天最多 3 件必做，先完成再添加'); return; }
    Store.data.tasks.push({id:Store.uid(),title,domain:'work',priority:'high',quad:q,due:D.today(),date:D.today(),done:false,star:false,createdAt:Date.now()});
    Store.save(); inp.value=''; this.render(); App.renderTop(); App.toast('✓ 已添加');
  },
  toggle(id){ const t=Store.data.tasks.find(x=>x.id===id); if(t){t.done=!t.done;Store.save();this.render();App.renderToday();App.renderTop();if(t.done)App.toast('✅ 完成一件！');} },
  del(id){ Store.data.tasks=Store.data.tasks.filter(x=>x.id!==id);Store.save();this.render();App.renderToday();App.renderTop(); },
  render(){
    const box=document.getElementById('taskList');
    const list=Store.data.tasks.filter(x=>x.date===D.today());
    if(!list.length){ box.innerHTML='<div class="empty"><span class="e-ico">🌅</span>今天还没定三件事</div>'; }
    else {
      const qn={q1:'重要且紧急',q2:'重要不紧急',q3:'紧急不重要',q4:'都不重要'}, qc={q1:'r',q2:'g',q3:'y',q4:''};
      box.innerHTML=list.map(x=>`<div class="item ${x.done?'done':''}"><div class="check" onclick="Time.toggle('${x.id}')">${x.done?'✓':''}</div><div class="i-body"><div class="i-title">${App.esc(x.title)}</div><div class="i-meta"><span class="tag ${qc[x.quad]||''}">${qn[x.quad]||'日常'}</span></div></div><button class="i-del" style="opacity:1" onclick="Time.del('${x.id}')">×</button></div>`).join('');
    }
    document.getElementById('todayLabel').textContent=D.today();
  },
  saveSingle(){ const a=document.getElementById('singleActual').value.trim(),e=document.getElementById('singleEval').value.trim(); Store.data.singles[D.today()]={actual:a,eval:e}; Store.save(); this.showSingle(); App.toast('💾 已保存'); },
  showSingle(){
    const s=Store.data.singles[D.today()]; const box=document.getElementById('singleSaved'); if(!s)return;
    box.innerHTML=`<div class="note-box"><b>今日记录：</b><br>实际/异动：${App.esc(s.actual||'—')}<br>评估/再计划：${App.esc(s.eval||'—')}</div>`;
    document.getElementById('singleActual').value=s.actual||''; document.getElementById('singleEval').value=s.eval||'';
  }
};
window.Time=Time;

/* ---------- ④ 精力管理 ---------- */
const GrowthEnergy = {
  save(){ Store.data.energy[D.today()]={wake:document.getElementById('wakeTime').value,sleep:document.getElementById('sleepTime').value,note:document.getElementById('energyNote').value.trim()}; Store.save(); this.load(); App.toast('💾 已记录今日精力'); },
  load(){
    const e=Store.data.energy[D.today()]; if(!e)return;
    document.getElementById('wakeTime').value=e.wake||'06:00'; document.getElementById('sleepTime').value=e.sleep||'23:00'; document.getElementById('energyNote').value=e.note||'';
    document.getElementById('energySaved').innerHTML=`<div class="note-box">✓ 今日已记录：${App.esc(e.wake)} 起 / ${App.esc(e.sleep)} 睡</div>`;
  }
};
window.GrowthEnergy=GrowthEnergy;

/* ---------- 输入输出 ---------- */
const IO = {
  add(kind){
    const id=kind==='in'?'ioInInput':'ioOutInput'; let inp=document.getElementById(id);
    if(!inp){ const col=kind==='in'?document.querySelector('.io-col.in'):document.querySelector('.io-col.out'); inp=document.createElement('input'); inp.id=id; inp.className='txt'; inp.placeholder='记一条…'; inp.style.maxWidth='100%'; inp.style.marginBottom='8px'; inp.onkeydown=(e)=>{if(e.key==='Enter')IO.add(kind)}; col.insertBefore(inp,col.querySelector('.mini-btn')); }
    const text=inp.value.trim(); if(!text)return;
    const key=kind==='in'?'ioIn':'ioOut';
    Store.data[key].push({id:Store.uid(),text,createdAt:Date.now()}); Store.save(); inp.value=''; this.render();
  },
  del(kind,id){ const key=kind==='in'?'ioIn':'ioOut';Store.data[key]=Store.data[key].filter(x=>x.id!==id);Store.save();this.render(); },
  addBook(){ const n=document.getElementById('bookName').value.trim(); if(!n)return; Store.data.books.push({id:Store.uid(),name:n,quote:document.getElementById('bookQuote').value.trim()}); Store.save(); document.getElementById('bookName').value=''; document.getElementById('bookQuote').value=''; this.render(); },
  delBook(id){ Store.data.books=Store.data.books.filter(x=>x.id!==id);Store.save();this.render(); },
  render(){
    const r=(key,el,kind)=>{ const box=document.getElementById(el); const list=Store.data[key];
      if(!list.length){ box.innerHTML='<div style="font-size:12px;color:var(--ink3)">还没有记录</div>'; return; }
      box.innerHTML=list.slice().reverse().map(x=>`<div class="io-item"><span style="flex:1">${App.esc(x.text)}</span><span class="i-del" style="opacity:1" onclick="IO.del('${kind}','${x.id}')">×</span></div>`).join('');
    };
    r('ioIn','ioIn','in'); r('ioOut','ioOut','out');
    const bl=document.getElementById('bookList');
    bl.innerHTML=Store.data.books.length?Store.data.books.slice().reverse().map(b=>`<div class="item" style="margin-top:8px"><div class="i-body"><div class="i-title">📚 ${App.esc(b.name)}</div>${b.quote?`<div class="i-meta">金句：${App.esc(b.quote)}</div>`:''}</div><button class="i-del" style="opacity:1" onclick="IO.delBook('${b.id}')">×</button></div>`).join(''):'';
  }
};
window.IO=IO;

/* ---------- 社会资本 ---------- */
const Net = {
  add(){ const n=document.getElementById('netName').value.trim(); if(!n)return; Store.data.net.push({id:Store.uid(),name:n,tier:document.getElementById('netTier').value,note:document.getElementById('netNote').value.trim()}); Store.save(); document.getElementById('netName').value=''; document.getElementById('netNote').value=''; this.render(); },
  del(id){ Store.data.net=Store.data.net.filter(x=>x.id!==id);Store.save();this.render(); },
  render(){
    const box=document.getElementById('netList');
    if(!Store.data.net.length){ box.innerHTML='<tr><td colspan="4" style="text-align:center;color:var(--ink3);padding:20px">还没有人脉记录</td></tr>'; return; }
    box.innerHTML=Store.data.net.map(p=>`<tr><td><b>${App.esc(p.name)}</b></td><td><span class="tag g">${p.tier}</span></td><td>${App.esc(p.note||'—')}</td><td><button class="i-del" style="opacity:1" onclick="Net.del('${p.id}')">×</button></td></tr>`).join('');
  }
};
window.Net=Net;

/* ---------- 能量补给 ---------- */
const Energy = {
  renderDaily(){
    const today=D.today();
    if(Store.data.lastQuoteDate!==today){ Store.data.quoteIndex=(Store.data.quoteIndex||0)+1; Store.data.lastQuoteDate=today; Store.save(); }
    const q=QUOTES.words[Store.data.quoteIndex % QUOTES.words.length];
    document.getElementById('dailyQuote').textContent=q;
    document.getElementById('dailyQuoteFrom').textContent='—— 送给你，today 💛';
  },
  refreshQuote(){ Store.data.quoteIndex=(Store.data.quoteIndex+1)%QUOTES.words.length;Store.save();this.renderDaily(); },
  idx:0,
  next(){
    const all=[...QUOTES.words.map(w=>({html:App.esc(w)})),...QUOTES.famous.map(q=>({html:'「'+App.esc(q.text)+'」<br><span style="font-size:13px;font-weight:400;color:var(--ink3)">—— '+App.esc(q.from)+'</span>'})),...QUOTES.methods.map(m=>({html:App.esc(m.name)+'<br><span style="font-size:13px;font-weight:400;color:var(--ink3)">'+App.esc(m.desc)+'</span>'}))];
    this.idx=(this.idx+1)%all.length;
    document.getElementById('energyOne').innerHTML=all[this.idx].html;
  },
  renderEnergy(){
    const d=D.parse(D.today()); const q=QUOTES.words[Math.floor(d.getTime()/86400000)%QUOTES.words.length];
    document.getElementById('energyOne').innerHTML=App.esc(q);
  }
};
window.Energy=Energy;

/* ---------- 方法速查（可点开看详情） ---------- */
const Method = {
  list:[
    {ico:'🎯',name:'七个人物法',tag:'定目标',detail:'写下 7 个你想成为的人（真实存在、分高/中/低三档），每人列 3 条硬本领，统计出现次数取前 3，作为长期精修方向。'},
    {ico:'💪',name:'1000天 / 10000小时',tag:'练能力',detail:'把选出的硬本领倒推到每天固定时段，用 1000 天 × 每天 3 小时刻意练习；配合里程碑、准确模仿和及时反馈。'},
    {ico:'🧠',name:'学习五环法',tag:'学知识',detail:'学（提问+笔记+复习）→ 思（总结内化）→ 做（马上用）→ 教（讲给别人）→ 赢（评价闭环），缺一环不算学会。'},
    {ico:'⏱️',name:'单点突破法',tag:'抓执行',detail:'计划 → 实施 → 总结 → 评估 → 再计划。用一页纸左半页写计划、右半页记实际，找出哪里没按计划走及原因。'},
    {ico:'📖',name:'日总结六步',tag:'做复盘',detail:'时间记录 → 未完成 → 多完成 → 原因解析 → 时间管理建议 → 今天想明白的一个道理。没复盘等于没做完。'},
    {ico:'🤝',name:'10/20/150 法则',tag:'经营人脉',detail:'10 位至亲、20 位与今年目标相关的人、150 位一生要维系的关系。原则是真诚与换位思考。'},
    {ico:'⚖️',name:'要事优先 · 四象限',tag:'排优先级',detail:'按重要/紧急分四象限，把「重要不紧急」的事每天至少留 3 小时；日程只排 60%，留 40% 机动。'},
    {ico:'🌗',name:'平衡法则',tag:'可持续',detail:'以月为项目管理，工作、健康、家庭、成长均衡安排；张弛有度才能长期坚持。'},
    {ico:'⭐',name:'Top 3 原则',tag:'抓重点',detail:'每天最多定 3 件必做，做完就很棒；其余是「能做更好」，不挤占核心精力。'},
    {ico:'🧩',name:'最小下一步',tag:'破拖延',detail:'焦虑常来自任务太大，把它切成一个 25 分钟就能启动的具体动作，先动起来。'}
  ],
  render(){
    const box=document.getElementById('methodGrid'); if(!box) return;
    box.innerHTML=this.list.map((m,i)=>`<div class="method-card" onclick="Method.toggle(${i})"><div class="mc-head"><span class="mc-ico">${m.ico}</span><div class="mc-title"><b>${m.name}</b><span class="tag g">${m.tag}</span></div><span class="mc-arrow">▾</span></div><div class="mc-detail">${m.detail}</div></div>`).join('');
  },
  toggle(i){ const cards=document.querySelectorAll('#methodGrid .method-card'); if(cards[i]) cards[i].classList.toggle('open'); }
};
window.Method=Method;

/* ---------- 提示词 ---------- */
const Prompt = {
  show(type){
    const title=type==='full'?'完整提示词（麦芒 · 合一版）':'飞书智能体版（可直接粘贴）';
    const text=PROMPTS[type];
    App.showModal(`<h3>${title}</h3><div class="m-sub">复制下面的内容，粘贴到 AI 助手自定义指令或飞书智能体「任务指令」框</div>
      <div class="prompt-text" id="promptArea">${App.esc(text)}</div>
      <div class="modal-actions"><button class="chip-btn" onclick="Prompt.copy()">📋 复制</button><button class="chip-btn primary" onclick="App.closeModal()">完成</button></div>`);
  },
  copy(){
    const text=document.getElementById('promptArea').textContent;
    navigator.clipboard.writeText(text).then(()=>App.toast('📋 已复制到剪贴板')).catch(()=>{ const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();App.toast('📋 已复制'); });
  },
  download(){ const blob=new Blob([PROMPTS.full],{type:'text/markdown;charset=utf-8'}); const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='麦芒-主提示词.md';a.click();URL.revokeObjectURL(a.href);App.toast('⬇️ 提示词已下载'); }
};
window.Prompt=Prompt;

/* ---------- 每日心情记录（月历 / 年历） ---------- */
const Mood = {
  selected:'', mode:'month', curYear:new Date().getFullYear(), curMonth:new Date().getMonth()+1, selectedDate:'',
  pick(emoji){
    this.selected=emoji;
    document.querySelectorAll('#moodPicker .mood-opt').forEach(x=>x.classList.toggle('on',x.dataset.emoji===emoji));
    // 萌宠伙伴：换脸 + 说话 + 语音播报
    const petMap={'😄':'😸','🙂':'😺','🤩':'🤩','😐':'😿','😴':'😴','😟':'🙀','😢':'😢','😤':'😾'};
    const avatar=document.getElementById('moodPetAvatar');
    if(avatar) avatar.textContent=petMap[emoji]||'🐱';
    this.currentPetLine=Voice.speakForMood(emoji);
    const txt=document.getElementById('moodPetText');
    if(txt) txt.textContent=this.currentPetLine;
  },
  replay(){
    if(this.currentPetLine){ Voice.speak(this.currentPetLine,{clip:Voice.currentClip}); App.toast('🔊 再听一遍'); }
    else App.toast('先选个心情吧');
  },
  save(){
    const noteEl=document.getElementById('moodNote');
    const note=noteEl.value.trim();
    if(note.length>10){ App.toast('最多 10 个字哦'); return; }
    if(!this.selected && !note){ App.toast('先选个心情或写一句吧'); return; }
    const cur=Store.data.moods[D.today()]||{};
    Store.data.moods[D.today()]={emoji:this.selected||cur.emoji||'🙂',label:(MOODS.find(m=>m.emoji===(this.selected||cur.emoji))||{}).label||'',note:note||cur.note||'',createdAt:Date.now()};
    Store.save(); App.toast('💛 已同步到今天的心情'); this.render(); this.renderSummary();
  },
  del(date){ if(!confirm('删除这一天的心情记录？')) return; delete Store.data.moods[date]; Store.save(); this.render(); },
  shift(n){
    if(this.mode==='month'){ this.curMonth+=n; if(this.curMonth>12){this.curMonth=1;this.curYear++;} if(this.curMonth<1){this.curMonth=12;this.curYear--;} }
    else { this.curYear+=n; }
    this.renderCalendar();
  },
  // 点日历格子：在格子内直接输入心情文字
  pickDay(ds){
    this.selectedDate=ds;
    document.querySelectorAll('#moodCalendar .cal-cell').forEach(x=>x.classList.toggle('sel',x.dataset.d===ds));
    const cell=document.querySelector(`#moodCalendar .cal-cell[data-d="${ds}"]`);
    if(!cell||cell.querySelector('.mood-inline')) return;
    const m=Store.data.moods[ds]||{};
    const inp=document.createElement('input');
    inp.className='mood-inline'; inp.type='text'; inp.maxLength='10';
    inp.value=m.note||''; inp.placeholder='写心情…';
    let done=false;
    const commit=()=>{
      if(done) return; done=true;
      const v=inp.value.trim();
      if(v){
        const emoji=m.emoji||this.selected||'🙂';
        Store.data.moods[ds]={emoji,label:(MOODS.find(x=>x.emoji===emoji)||{}).label||'',note:v,createdAt:Date.now()};
        Store.save();
      } else if(m.note && m.emoji){
        // 清空文字但保留表情
        Store.data.moods[ds]={...m,note:''}; Store.save();
      }
      setTimeout(()=>{ this.renderCalendar(); this.renderSummary(); },30);
    };
    inp.onkeydown=(e)=>{ if(e.key==='Enter'){e.preventDefault();commit();} if(e.key==='Escape'){done=true;this.renderCalendar();} };
    inp.onblur=()=>setTimeout(commit,50);
    cell.appendChild(inp); inp.focus(); inp.select();
  },
  render(){
    const today=D.today(), cur=Store.data.moods[today];
    this.selected=cur?cur.emoji:'';
    const picker=document.getElementById('moodPicker');
    picker.innerHTML=MOODS.map(m=>`<div class="mood-opt ${cur&&cur.emoji===m.emoji?'on':''}" data-emoji="${m.emoji}" onclick="Mood.pick('${m.emoji}')"><span class="m-e">${m.emoji}</span><span class="m-l">${m.label}</span></div>`).join('');
    document.getElementById('moodNote').value=cur?(cur.note||''):'';
    const tip=document.getElementById('moodTodayTip');
    tip.textContent=cur?`今天：${cur.emoji} ${cur.label||''}（已保存）`:'今天还没记录，选一个吧';
    this.renderVoiceOpts();
    this.renderCalendar();
  },
  renderVoiceOpts(){
    const box=document.getElementById('voiceOpts'); if(!box) return;
    const cid=Voice.curVoice().id;
    box.innerHTML=Voice.voices.map(v=>`<button class="vc-opt ${v.id===cid?'on':''}" onclick="Mood.chooseVoice('${v.id}')">${v.name}${v.id===cid?' ✓':''}</button>`).join('');
  },
  chooseVoice(id){ Voice.setVoice(id); this.renderVoiceOpts(); Voice.playClip('hi'); },
  renderCalendar(){
    const label=document.getElementById('moodCalLabel');
    label.textContent=this.mode==='month'?`${this.curYear}年${this.curMonth}月`:`${this.curYear}年`;
    const box=document.getElementById('moodCalendar');
    const today=D.today();
    if(this.mode==='month'){
      const first=new Date(this.curYear,this.curMonth-1,1);
      const start=(first.getDay()+6)%7; // 周一开头
      const dim=new Date(this.curYear,this.curMonth,0).getDate();
      let h='<div class="cal-grid">'+['一','二','三','四','五','六','日'].map(x=>`<div class="cal-wd">${x}</div>`).join('');
      for(let i=0;i<start;i++) h+='<div class="cal-cell blank"></div>';
      for(let d=1;d<=dim;d++){
        const ds=`${this.curYear}-${String(this.curMonth).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
        const m=Store.data.moods[ds];
        const lu=lunarOf(ds);
        const title=lu.day?` title="${ds} 农历${lu.month}${lu.day}${m&&m.note?' · '+m.note:''}"`:'';
        const noteHtml=m&&m.note?`<span class="cal-mnote">${App.esc(m.note.slice(0,5))}</span>`:'';
        h+=`<div class="cal-cell ${m?'has':''} ${ds===today?'today':''} ${ds===this.selectedDate?'sel':''}" data-d="${ds}" onclick="Mood.pickDay('${ds}')"${title}><span class="cal-d">${d}${lunarTag(ds)}</span>${m?`<span class="cal-e">${m.emoji}</span>`:''}${noteHtml}</div>`;
      }
      h+='</div>';
      // 本月心情统计
      const monthRecs=Object.keys(Store.data.moods).filter(k=>k.startsWith(`${this.curYear}-${String(this.curMonth).padStart(2,'0')}`));
      const cnt={}; monthRecs.forEach(k=>{const e=Store.data.moods[k].emoji;cnt[e]=(cnt[e]||0)+1;});
      h+='<div class="cal-legend">'+Object.entries(cnt).map(([e,c])=>`<span>${e} ×${c}</span>`).join('')+(monthRecs.length?'': '<span>本月还没有记录</span>')+'</div>';
      box.innerHTML=h;
    } else {
      let h='<div class="cal-year">';
      for(let m=1;m<=12;m++){
        const mk=`${this.curYear}-${String(m).padStart(2,'0')}`;
        const recs=Object.keys(Store.data.moods).filter(k=>k.startsWith(mk)).sort();
        const first=new Date(this.curYear,m-1,1), start=(first.getDay()+6)%7, dim=new Date(this.curYear,m,0).getDate();
        let g='<div class="mini-grid">';
        for(let i=0;i<start;i++) g+='<div></div>';
        for(let d=1;d<=dim;d++){ const ds=`${mk}-${String(d).padStart(2,'0')}`; const has=!!Store.data.moods[ds]; g+=`<div class="mini-c ${has?'has':''}" title="${ds}${has?' '+Store.data.moods[ds].emoji:''}">${has?Store.data.moods[ds].emoji:d}</div>`; }
        g+='</div>';
        h+=`<div class="cal-month"><h4>${m}月 · ${recs.length}天</h4>${g}</div>`;
      }
      h+='</div>';
      box.innerHTML=h;
    }
  },
  // 心情总结：近一周 / 近一月 / 近一年
  renderSummary(){
    const box=document.getElementById('moodSummary'); if(!box) return;
    const mode=App.moodSummaryMode;
    const days={week:7,month:30,year:365}[mode]||7;
    const today=D.today(), since=D.addDays(today,-(days-1));
    const recs=Object.keys(Store.data.moods).filter(k=>k>=since&&k<=today).map(k=>Store.data.moods[k]);
    const label={week:'近一周',month:'近一月',year:'近一年'}[mode];
    if(!recs.length){ box.innerHTML=`<div class="empty"><span class="e-ico">📊</span>${label}还没有心情记录，先记几天再来看分析吧</div>`; return; }
    const cnt={}; recs.forEach(m=>{ cnt[m.emoji]=(cnt[m.emoji]||0)+1; });
    const sorted=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);
    const top=sorted[0];
    const pos=recs.filter(m=>(MOODS.find(x=>x.emoji===m.emoji)||{}).tone==='good').length;
    const posPct=Math.round(pos/recs.length*100);
    const uniq=new Set(recs.map(m=>m.emoji)).size;
    const moodLabel=(e)=> (MOODS.find(m=>m.emoji===e)||{}).label||'';
    let html=`<div class="mood-sum-grid">
      <div class="mood-stat"><div class="ms-num">${recs.length}</div><div class="ms-l">记录天数</div></div>
      <div class="mood-stat"><div class="ms-num">${posPct}%</div><div class="ms-l">积极情绪占比</div></div>
      <div class="mood-stat"><div class="ms-num">${uniq}</div><div class="ms-l">情绪种类</div></div>
      <div class="mood-stat"><div class="ms-num">${top[0]}</div><div class="ms-l">最常出现 · ${moodLabel(top[0])}</div></div>
    </div>`;
    html+='<div>'+sorted.map(([e,c])=>`<div class="mood-bar-row"><span class="mb-e">${e}</span><span class="mb-name">${moodLabel(e)}</span><span class="mb-track"><span class="mb-fill" style="display:block;width:${Math.round(c/recs.length*100)}%"></span></span><span class="mb-c">${c}天</span></div>`).join('')+'</div>';
    const insight = posPct>=70
      ? `${label}你的积极情绪占了 ${posPct}%，整体状态很不错，继续保持这份节奏 😄`
      : posPct>=40
      ? `${label}情绪有起有伏（积极占 ${posPct}%），起伏是正常的，留意那些低落日，照顾好自己 🌤️`
      : `${label}积极情绪占 ${posPct}%，最近可能有些辛苦。允许自己慢下来，歇一歇再出发 🌱`;
    html+=`<div class="mood-insight">💡 ${insight}</div>`;
    box.innerHTML=html;
  }
};
window.Mood=Mood;

/* ---------- 21天习惯养成 ---------- */
const Habit = {
  presets:['早起','早睡','跑步','读书','冥想','喝水','写作','不刷手机'],
  add(){
    const inp=document.getElementById('habitName'); let name=inp.value.trim();
    if(!name){ App.toast('给习惯起个名字吧'); return; }
    const days=Number(document.getElementById('habitDays').value)||21;
    Store.data.habits.push({id:Store.uid(),name,category:document.getElementById('habitCategory').value,targetDays:days,start:D.today(),records:{},createdAt:Date.now()});
    Store.save(); inp.value=''; this.render(); App.toast('✓ 已开启，坚持就是胜利');
  },
  del(id){ if(!confirm('删除这个习惯及全部打卡记录？')) return; Store.data.habits=Store.data.habits.filter(h=>h.id!==id); Store.save(); this.render(); },
  check(id){
    const h=Store.data.habits.find(x=>x.id===id); if(!h) return; const t=D.today();
    const r=h.records[t]||{};
    if(r.checked){ delete h.records[t]; App.toast('已取消今日打卡'); }
    else {
      const sleep=document.getElementById('sleep_'+id), wake=document.getElementById('wake_'+id);
      h.records[t]={checked:true,sleep:sleep?sleep.value:'',wake:wake?wake.value:'',at:Date.now()};
      App.toast('✅ 打卡成功，又坚持一天！');
    }
    Store.save(); this.render();
  },
  render(){
    const box=document.getElementById('habitList');
    if(!Store.data.habits.length){ box.innerHTML='<div class="card"><div class="empty"><span class="e-ico">🌱</span>还没有习惯计划<br>点上面添加，从今天开始一个 21 天挑战</div></div>'; return; }
    box.innerHTML=Store.data.habits.map(h=>{
      const doneDates=Object.keys(h.records).filter(k=>h.records[k].checked).sort();
      const total=doneDates.length, target=h.targetDays||21;
      // 连续天数
      let streak=0, cursor=D.today();
      for(;;){ if(h.records[cursor]&&h.records[cursor].checked){streak++;cursor=D.addDays(cursor,-1);} else break; }
      const dayIdx=D.diffDays(h.start,D.today())+1; // 今天是第几天
      const pct=Math.min(100,Math.round(total/target*100));
      // 21 格
      let cells='';
      for(let i=0;i<target;i++){
        const ds=D.addDays(h.start,i); const rec=h.records[ds];
        const isToday=ds===D.today();
        cells+=`<div class="habit-cell ${rec&&rec.checked?'on':''} ${isToday?'today':''}" title="${ds}">${i+1}</div>`;
      }
      const todayRec=h.records[D.today()]||{};
      const isSleep=h.category==='sleep';
      const logLines=doneDates.slice(-5).reverse().map(k=>{ const r=h.records[k]; return `<div class="habit-log-line"><b>${k}</b>${isSleep?` 🌙${App.esc(r.sleep||'—')} → ☀️${App.esc(r.wake||'—')}`:' ✅ 已打卡'}</div>`; }).join('');
      return `<div class="card habit-card">
        <div class="card-head"><h2><span class="h-ico">🌱</span>${App.esc(h.name)}</h2><div style="display:flex;gap:8px;align-items:center"><span class="tag g">已坚持 ${total} 天</span><span class="tag y">🔥 连续 ${streak} 天</span><button class="i-del" style="opacity:1" onclick="Habit.del('${h.id}')">×</button></div></div>
        <div class="muted" style="margin-bottom:10px">第 ${Math.max(1,dayIdx)} 天 / ${target} 天目标 · 开始于 ${h.start}</div>
        <div class="habit-progress"><div class="pg-fill" style="width:${pct}%"></div><span>${pct}%</span></div>
        <div class="habit-cells">${cells}</div>
        <div class="habit-check-row">
          ${isSleep?`<label>🌙 入睡 <input type="time" id="sleep_${h.id}" value="${App.esc(todayRec.sleep||'23:00')}"></label><label>☀️ 起床 <input type="time" id="wake_${h.id}" value="${App.esc(todayRec.wake||'06:00')}"></label>`:''}
          <button class="btn-add ${todayRec.checked?'checked':''}" onclick="Habit.check('${h.id}')">${todayRec.checked?'✓ 今日已打卡（点击取消）':'今日打卡'}</button>
        </div>
        ${logLines?`<div class="habit-logs"><b>最近记录：</b>${logLines}</div>`:''}
      </div>`;
    }).join('');
  }
};
window.Habit=Habit;

/* ---------- 每日提醒 ---------- */
const Reminder = {
  timer:null,
  init(){ this.loadUI(); this.checkPermission(); this.timer=setInterval(()=>this.tick(),60000); this.tick(); },
  cfg(){ return Store.data.remind || (Store.data.remind={enabled:false,morning:'08:30',evening:'21:30',lastMorning:'',lastEvening:''}); },
  loadUI(){ const c=this.cfg(); const en=document.getElementById('remindEnabled'); if(!en)return; en.checked=!!c.enabled; document.getElementById('remindMorning').value=c.morning||'08:30'; document.getElementById('remindEvening').value=c.evening||'21:30'; },
  save(){ const c=this.cfg(); c.enabled=document.getElementById('remindEnabled').checked; c.morning=document.getElementById('remindMorning').value; c.evening=document.getElementById('remindEvening').value; Store.save(); App.toast(c.enabled?'✅ 每日提醒已开启':'已关闭每日提醒'); },
  requestPermission(){ if(!('Notification' in window)){ App.toast('当前浏览器不支持通知'); return; } Notification.requestPermission().then(p=>{ this.checkPermission(); App.toast(p==='granted'?'🔔 通知已开启':'未授权，提醒会显示在页面内'); }); },
  checkPermission(){ const el=document.getElementById('permStatus'); if(!el)return; let s; if(!('Notification' in window)) s='当前浏览器不支持系统通知'; else if(Notification.permission==='granted') s='✅ 通知已授权，到点会弹系统通知'; else if(Notification.permission==='denied') s='通知被拒绝，请在浏览器设置里允许本网站通知'; else s='未授权（点"开启通知权限"允许弹窗）'; el.textContent='通知状态：'+s; },
  notify(title,body){ if('Notification' in window && Notification.permission==='granted'){ try{ new Notification(title,{body,tag:'maimang-'+Date.now()}); }catch(e){} } App.toast('⏰ '+title+' — '+body); },
  test(){ this.notify('麦芒 · 提醒测试','这是一条测试提醒，收到就说明提醒功能正常 ✅'); },
  tick(){
    const c=this.cfg(); if(!c.enabled)return; const now=new Date();
    const hm=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0'); const today=D.today();
    if(hm===c.morning && c.lastMorning!==today){ const top=Store.data.tasks.filter(t=>t.star&&!t.done).slice(0,3).map(t=>t.title).join('、'); this.notify('🌅 早上好，看看今日计划','今日 Top 3：'+(top||'还没定，去安排一下吧')); c.lastMorning=today; Store.save(); }
    if(hm===c.evening && c.lastEvening!==today){ const undone=Store.data.tasks.filter(t=>!t.done).length; this.notify('🌙 该做今日复盘啦','还有 '+undone+' 件未完成任务，花 3 分钟复盘一下今天吧'); c.lastEvening=today; Store.save(); }
    const dueKey='due_'+today;
    if(!c[dueKey]){ const dueToday=Store.data.tasks.filter(t=>t.due===today && !t.done); if(dueToday.length){ this.notify('📌 今天有 '+dueToday.length+' 件事到期',dueToday.slice(0,3).map(t=>t.title).join('、')); c[dueKey]=true; Store.save(); } }
  }
};
window.Reminder=Reminder;

/* ---------- 启动 ---------- */
window.addEventListener('DOMContentLoaded',()=>{ App.init(); Reminder.init(); Review.autoDailyTick(); setInterval(()=>Review.autoDailyTick(),60000); });
