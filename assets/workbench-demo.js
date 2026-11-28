// All records are examples scoped to the current portfolio tab.
function demoRecords() {
  const day=D.today(), previous=D.addDays(day,-1), now=Date.now();
  const steps=[
    {id:'outline',text:'整理访谈提纲',date:day,time:'09:30',done:true},
    {id:'practice',text:'与同伴试问一轮',date:day,time:'14:00',done:false},
    {id:'notes',text:'汇总访谈记录',date:D.addDays(day,1),time:'10:30',done:false}
  ];
  return {
    tasks:[{id:'interview',title:'准备产品访谈',domain:'work',sub:'',priority:'high',star:true,done:false,progress:33,date:day,due:day,time:'14:00',steps,memo:'',createdAt:now}],
    weekGoals:[{id:'study',title:'完成一次产品访谈',weekKey:D.weekKey(),done:false,progress:33,steps:steps.map(s=>({...s})),memo:'',createdAt:now}],
    monthGoals:[{id:'prototype',title:'完成访谈并调整一页原型',monthKey:day.slice(0,7),targetDate:day,done:false,progress:0,createdAt:now}],
    reviews:[{id:'example',flavor:'light',type:'day',key:'light|day|'+previous,periodKey:previous,fields:{done:'列好了访谈提纲。',learn:'一次只问一个问题。',next:'与同伴试问一轮。'},createdAt:now-86400000}],
    habits:[{id:'reading',name:'每天阅读十分钟',category:'normal',targetDays:21,start:day,records:{},createdAt:now}]
  };
}

// Cloud sync in the personal app is isolated from the public portfolio.
document.getElementById('syncBtn').onclick=()=>{
  App.showModal('<h3>☁️ 同步</h3><p class="sync-note">这里是作品集演示。你可以查看、编辑示例，修改会保存在当前标签页。自用工作台的数据独立保存。</p><button class="btn-add" onclick="App.closeModal()">知道了</button>');
};

function renderRecordSearch() {
  const query=document.getElementById('record-query').value.trim().toLocaleLowerCase();
  const result=document.getElementById('record-results');
  result.replaceChildren();
  if (!query) return;
  function hit(label,detail,open) {
    if (!(label+' '+detail).toLocaleLowerCase().includes(query)) return;
    const button=document.createElement('button');
    button.type='button'; button.className='record-hit';
    const title=document.createElement('strong'), info=document.createElement('span');
    title.textContent=label;info.textContent=detail;
    button.append(title,info);button.onclick=open;result.append(button);
  }
  for (const [items,view,group] of [[Store.data.tasks,'daily','每日计划'],[Store.data.weekGoals,'weekly','每周计划']]) {
    for (const item of items) {
      const open=()=>{
        if(view==='weekly') App.weekOffset=Math.round(D.diffDays(item.weekKey,D.weekKey())/7);
        else {App.dailyFilter='all';document.querySelectorAll('#dailyFilter button').forEach(b=>b.classList.toggle('on',b.dataset.f==='all'));}
        (view==='weekly'?Weekly:Daily).expanded[item.id]=true;App.go(view);
        document.querySelector('[data-id="'+CSS.escape(item.id)+'"]')?.scrollIntoView({block:'center'});
      };
      hit(item.title,group+' · '+(item.due||item.weekKey||''),open);
      for(const s of item.steps||[]) hit(s.text,[group,item.title,s.date,s.time].filter(Boolean).join(' · '),open);
    }
  }
  for(const g of Store.data.monthGoals)hit(g.title,'每月计划 · '+(g.targetDate||g.monthKey),()=>{
    Monthly.calMonth=g.monthKey; Monthly.selectedDay=g.targetDate; App.go('monthly');
  });
  for(const r of Store.data.reviews)hit(r.periodKey+' 复盘',Object.values(r.fields).filter(Boolean).join(' · '),()=>{
    document.getElementById('reviewKeyword').value=r.periodKey;App.go('review');Review.toggleCard(r.id);
  });
  Method.list.forEach((m,i)=>hit(m.name,'方法速查 · '+m.detail,()=>{
    App.go('methods');Method.toggle(i);document.querySelectorAll('#methodGrid .method-card')[i]?.scrollIntoView({block:'center'});
  }));
  if (!result.childElementCount) result.textContent='没有找到匹配的记录';
}
document.getElementById('record-query').addEventListener('input',renderRecordSearch);
