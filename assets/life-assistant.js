'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
  const dateKey = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  const today = dateKey(new Date());
  const offsetDay = (day,delta) => { const d=new Date(day+'T12:00:00'); d.setDate(d.getDate()+delta); return dateKey(d); };
  const labels = {daily:'每日计划',goals:'周月目标',method:'方法练习',review:'六步复盘',mood:'心情与习惯'};
  const forms = {
    '七个人物法':['我想学习的人物','欣赏的能力','可以模仿的具体行动'],
    '1000 天硬本领':['打算长期练习的能力','每天的固定时段','怎样判断今天练到了'],
    '单点突破':['今天最想推进的一件事','我的计划','实际发生了什么','下一次调整']
  };
  const six=['回顾目标','记录结果','比较差距','分析原因','提炼经验','安排下一步'];
  const storage='maimang-life-demo-v1';
  const seed=()=>({
    goals:[{title:'完成一次产品访谈',span:'周',tasks:[
      {title:'准备访谈',nodes:[{text:'写下三个开放式问题',day:today,time:'09:00',done:true},{text:'与同伴试问一轮',day:today,time:'14:00',done:false}]},
      {title:'整理发现',nodes:[{text:'归纳访谈笔记中的共同问题',day:offsetDay(today,1),time:'10:00',done:false}]}]},
      {title:'建立稳定的阅读习惯',span:'月',tasks:[{title:'阅读并输出',nodes:[{text:'阅读十页并标记一段',day:today,time:'20:00',done:false},{text:'整理本周读书摘记',day:offsetDay(today,2),time:'19:30',done:false}]}]}],
    methods:{},reviews:{},moods:{},days:[],habit:'每天阅读十分钟'
  });
  let data=seed();
  try {const saved=JSON.parse(sessionStorage.getItem(storage)); if(saved?.goals && saved?.methods && saved?.moods && Array.isArray(saved.days)) data=saved;} catch {}
  let tab='daily', day=today, period='周', goalIndex=0, method='七个人物法', figure=0;
  const note=text=>{$('notice').textContent=text;};
  function save(){try{sessionStorage.setItem(storage,JSON.stringify(data));}catch{note('浏览器当前只保留页面内的修改。');}}
  const button=(action,text,attrs='')=>'<button type="button" data-act="'+action+'" '+attrs+'>'+esc(text)+'</button>';
  const heading=(title,right='')=>'<div class="heading"><h2>'+esc(title)+'</h2>'+right+'</div>';
  const block=html=>'<div class="block">'+html+'</div>';
  const empty=text=>'<p class="empty">'+esc(text)+'</p>';
  const dateControl=()=>'<label>日期 <input id="day" type="date" required value="'+day+'"></label>';
  function nodes(){
    return data.goals.flatMap((g,gi)=>g.tasks.flatMap((t,ti)=>t.nodes.map((n,ni)=>({g,t,n,gi,ti,ni}))))
      .sort((a,b)=>(a.n.day+a.n.time).localeCompare(b.n.day+b.n.time));
  }
  const nodeRow=(item,context=false)=>'<label class="node"><input type="checkbox" data-node="'+[item.gi,item.ti,item.ni].join('-')+'" '+(item.n.done?'checked':'')+'><span>'+esc(item.n.text)+(context?'<br><small>'+esc(item.g.title+' / '+item.t.title)+'</small>':'')+'</span><time>'+esc(context?item.n.time:item.n.day+' '+item.n.time)+'</time></label>';
  const input=(key,label)=>'<input type="text" required maxlength="90" name="'+key+'" aria-label="'+label+'" placeholder="'+label+'">';
  function daily(){
    const list=nodes().filter(x=>x.n.day===day), next=list.find(x=>!x.n.done);
    return heading('每日计划',dateControl())+'<div class="block next"><small>下一步</small><strong>'+esc(next?next.n.text:list.length?'当天节点已全部完成':'这一天还没有节点')+'</strong><span>'+esc(next?next.n.time+' · '+next.g.title:'可以到「周月目标」安排新的行动。')+'</span></div>'+
      (list.length?block(list.map(x=>nodeRow(x,true)).join('')):'')+
      button('goto-goals','拆解目标、添加节点');
  }
  function goals(){
    const selected=data.goals.map((g,i)=>({g,i})).filter(x=>x.g.span===period);
    if(!selected.some(x=>x.i===goalIndex))goalIndex=selected[0]?.i??-1;
    const g=data.goals[goalIndex], all=nodes().filter(x=>x.gi===goalIndex);
    const done=all.filter(x=>x.n.done).length;
    let html=heading('目标拆解')+'<div class="pillbar">'+['周','月'].map(s=>button('period',s+'目标','data-value="'+s+'" aria-pressed="'+(period===s)+'"')).join('')+'</div>';
    html+='<div class="pillbar">'+selected.map(x=>button('goal',x.g.title,'data-i="'+x.i+'" aria-pressed="'+(goalIndex===x.i)+'"')).join('')+'</div>';
    html+='<form class="formline" data-form="goal">'+input('title','新的'+period+'目标')+'<button>添加目标</button></form>';
    if(!g)return html;
    html+=block('<div class="row"><h3>'+esc(g.title)+'</h3><span>'+done+' / '+all.length+' 个节点已完成</span></div><progress aria-label="目标进度" value="'+done+'" max="'+(all.length||1)+'"></progress>');
    g.tasks.forEach((t,i)=>{html+=block('<h3>'+esc(t.title)+'</h3>'+all.filter(x=>x.ti===i).map(x=>nodeRow(x)).join('')+
      '<form class="formline" data-form="node" data-task="'+i+'">'+input('text','节点行动')+'<input type="date" aria-label="节点日期" name="day" required value="'+day+'"><input type="time" aria-label="节点时间" name="time" required value="09:00"><button>添加节点</button></form>');});
    return html+'<form class="formline" data-form="task">'+input('title','把目标拆成一项任务')+'<button>添加任务</button></form>';
  }
  const methodKey=()=>method==='七个人物法'?method+' · 人物 '+(figure+1):method;
  function fields(names,values=[]){return names.map((s,i)=>'<label>'+esc(s)+'<textarea maxlength="1000" name="f'+i+'" rows="2">'+esc(values[i]||'')+'</textarea></label>').join('');}
  function methods(){
    return heading('方法练习')+'<p class="muted">把《人生效率手册》的方法变成可以填写、保存和回查的练习。</p><div class="pillbar">'+Object.keys(forms).map((s,i)=>button('method',s,'data-i="'+i+'" aria-pressed="'+(method===s)+'"')).join('')+
      button('goto-review','六步复盘')+'</div>'+block((method==='七个人物法'?'<label>人物位置 <select id="figure">'+Array.from({length:7},(_,i)=>'<option value="'+i+'" '+(i===figure?'selected':'')+'>人物 '+(i+1)+'</option>').join('')+'</select></label>':'')+
      '<form class="stack" data-form="method">'+fields(forms[method],data.methods[methodKey()])+'<button class="primary">保存练习</button></form>');
  }
  function reviews(){return heading('六步复盘',dateControl())+block('<form class="stack" data-form="review">'+fields(six,data.reviews[day])+'<button class="primary">保存复盘</button></form>');}
  function moods(){
    const m=data.moods[day]||{};
    return heading('心情与习惯',dateControl())+block('<form class="stack" data-form="mood"><h3>心情记录</h3><label>当天感受<select name="feeling">'+['平静','开心','期待','疲惫','低落'].map(x=>'<option '+(m.feeling===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label>想记下的一件事<textarea name="text" rows="2" maxlength="1000">'+esc(m.text)+'</textarea></label><button>保存心情</button></form>')+
    block('<div class="row"><h3>21 天习惯打卡</h3><span>'+data.days.length+' / 21 天</span></div><p>'+esc(data.habit)+'</p><div class="days">'+Array.from({length:21},(_,i)=>button('habit','第 '+(i+1)+' 天','aria-pressed="'+data.days.includes(i)+'" data-i="'+i+'"')).join('')+'</div>');
  }
  function records(){
    const out=[];const add=(kind,text,route,info={})=>out.push({kind,text,route,...info});
    Object.keys(forms).forEach(key=>add('方法',key,'method',{key}));
    add('方法','六步复盘','review',{day});
    data.goals.forEach((g,gi)=>{add('目标',g.title,'goals',{gi});g.tasks.forEach(t=>add('任务',t.title+' · '+g.title,'goals',{gi}));});
    nodes().forEach(x=>add('节点',x.n.day+' '+x.n.time+' · '+x.n.text+' · '+x.g.title+' · '+(x.n.done?'已完成':'待完成'),'daily',{day:x.n.day}));
    Object.entries(data.methods).forEach(([key,values])=>add('练习',key+' · '+values.filter(Boolean).join(' / '),'method',{key}));
    Object.entries(data.reviews).forEach(([d,v])=>add('复盘',d+' · '+v.filter(Boolean).join(' / '),'review',{day:d}));
    Object.entries(data.moods).forEach(([d,v])=>add('心情',d+' · '+v.feeling+' · '+v.text,'mood',{day:d}));
    add('习惯',data.habit+' · 已打卡 '+data.days.length+' 天','mood');
    return out;
  }
  let hits=[];
  function search(){
    const q=$('query').value.trim().toLowerCase();$('workspace').hidden=!!q;$('results').hidden=!q;$('clear-query').hidden=!q;
    if(!q)return;
    hits=records().filter(x=>q.split(/\s+/).every(w=>(x.kind+' '+x.text).toLowerCase().includes(w)));
    $('results').innerHTML=heading('查询结果 · '+hits.length)+(hits.length?hits.map((x,i)=>'<button class="hit" data-act="hit" data-i="'+i+'"><small>'+esc(x.kind)+'</small>'+esc(x.text)+'</button>').join(''):empty('没有匹配记录。试试「访谈」「阅读」或节点日期。'));
  }
  function render(){
    $('tabs').innerHTML=Object.entries(labels).map(([key,title])=>button('tab',title,'data-value="'+key+'" aria-pressed="'+(key===tab)+'"')).join('');
    $('panel').innerHTML=({daily,goals,method:methods,review:reviews,mood:moods})[tab]();search();
  }
  document.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-act]');if(!b)return;
    const i=Number(b.dataset.i), act=b.dataset.act;note('');
    if(act==='tab')tab=b.dataset.value;
    if(act==='goto-goals')tab='goals';
    if(act==='goto-review')tab='review';
    if(act==='period')period=b.dataset.value;
    if(act==='goal')goalIndex=i;
    if(act==='method')method=Object.keys(forms)[i];
    if(act==='habit'){data.days=data.days.includes(i)?data.days.filter(d=>d!==i):[...data.days,i];save();}
    if(act==='hit'){
      const h=hits[i];tab=h.route;if(h.day)day=h.day;if(h.gi!=null){goalIndex=h.gi;period=data.goals[goalIndex].span;}
      if(h.key){method=h.key.split(' · ')[0];figure=Number(h.key.match(/人物 (\d+)/)?.[1]||1)-1;}
      $('query').value='';
    }
    render();
  });
  document.addEventListener('change',ev=>{
    const el=ev.target;
    if(el.dataset.node){const [g,t,n]=el.dataset.node.split('-').map(Number);data.goals[g].tasks[t].nodes[n].done=el.checked;save();render();note('节点和目标进度已更新。');}
    if(el.id==='day' && el.value){day=el.value;render();}
    if(el.id==='figure'){figure=Number(el.value);render();}
  });
  document.addEventListener('submit',ev=>{
    const form=ev.target;if(!form.dataset.form)return;ev.preventDefault();
    const f=new FormData(form),val=k=>String(f.get(k)||'').trim(), kind=form.dataset.form;
    if(['goal','task','node'].includes(kind)&&!val(kind==='node'?'text':'title'))return note('请先填写内容。');
    if(kind==='goal'){data.goals.push({title:val('title'),span:period,tasks:[]});goalIndex=data.goals.length-1;}
    if(kind==='task')data.goals[goalIndex].tasks.push({title:val('title'),nodes:[]});
    if(kind==='node')data.goals[goalIndex].tasks[Number(form.dataset.task)].nodes.push({text:val('text'),day:val('day'),time:val('time'),done:false});
    if(kind==='method'||kind==='review'){
      const values=(kind==='review'?six:forms[method]).map((_,i)=>val('f'+i));if(!values.some(Boolean))return note('请先写下一项内容。');
      if(kind==='method')data.methods[methodKey()]=values;else data.reviews[day]=values;
    }
    if(kind==='mood')data.moods[day]={feeling:val('feeling'),text:val('text')};
    save();render();note('已保存到本次演示，可以在顶部查询。');
  });
  $('query').addEventListener('input',search);
  $('clear-query').onclick=()=>{$('query').value='';search();$('query').focus();};
  render();
})();
