// Use the original grades for every calculation. Only future choices use quarter units.
const GradeMath=(()=>{
  'use strict';
  function parseGrade(value){
    const text=String(value).trim().replace(',','.').replace('½','.5').replace(/[−–]/g,'-');
    const match=text.match(/^(10|[1-9])(?:\s*(\+|-)|\.(00?|25|5|50|75))?$/);
    if(!match)return null;
    const score=Number(match[1])+(match[2]==='+'?.25:match[2]==='-'?-.25:Number('0.'+(match[3]||0)));
    return score>=1&&score<=10?score:null;
  }
  function decimal(raw){
    const text=String(raw).trim().replace(',','.');
    return /^(10|[1-9])(\.\d{1,2})?$/.test(text)&&Number(text)<=10?Number(text):null;
  }
  const inPeriod=(date,{from='',to=''}={})=>(!from||date>=from)&&(!to||date<=to);
  const countedGrades=(list,period)=>list.filter(g=>g.countsTowardAverage!==false&&inPeriod(g.date,period));
  const sum=values=>values.reduce((s,n)=>s+n,0);
  const mean=values=>values.length?sum(values)/values.length:null;
  const average=(list,period)=>mean(countedGrades(list,period).map(g=>g.value));
  function means(grades,period){
    const bySubject=new Map();
    for(const g of countedGrades(grades,period)){
      if(!bySubject.has(g.subject))bySubject.set(g.subject,[]);
      bySubject.get(g.subject).push(g.value);
    }
    return new Map([...bySubject].map(([key,v])=>[key,mean(v)]));
  }
  function required(grades,target,count,period){
    const values=countedGrades(grades,period).map(g=>g.value);
    if(!Number.isInteger(count)||count<0||count>10||!Number.isFinite(target)||target<1||target>10)throw new RangeError('INVALID_GOAL');
    const current=mean(values), achieved=current!==null&&current>=target;
    if(!count)return {current,achieved,needed:null,maximum:current,example:[],possible:achieved};
    const total=sum(values), n=values.length+count;
    const need=target*n-total, needed=need/count, maximum=(total+10*count)/n;
    // Remove only numerical noise from decimal targets such as 6.1.
    const tolerance=Number.EPSILON*8*Math.max(1,total,target*n);
    const units=Math.max(count*4,Math.ceil((need-tolerance)*4));
    const possible=units<=40*count, example=[];
    if(possible){
      for(let i=0;i<count;i++)example.push((Math.floor(units/count)+(i<units%count?1:0))/4);
      if(total+sum(example)+tolerance<target*n)throw new Error('INVALID_EXAMPLE');
    }
    return {current,achieved,needed,maximum,possible,example,minimum:possible?units/(4*count):null,any:units===count*4};
  }
  const exam=t=>['Verifica','Interrogazione'].includes(t.kind);
  // A link covers the first hypothetical grade only. A matching real result
  // or an edited/removed exam suspends that slot until the student reviews it.
  function linkState(doc,s){
    if(!s.link)return '';
    const t=doc.tasks.find(t=>t.id===s.link.id);
    if(doc.grades.some(g=>g.subject===s.subject&&g.date===s.link.due))return 'result';
    if(!t||t.subject!==s.subject||t.status==='Fatto'||t.due!==s.link.due||
       t.title!==s.link.title||t.kind!==s.link.kind||!inPeriod(t.due,s))return 'changed';
    return 'linked';
  }
  function project(doc,s){
    const bySubject=means(doc.grades,s), overall=mean([...bySubject.values()]);
    const current=bySubject.get(s.subject)??null, link=linkState(doc,s);
    const skip=!!link&&link!=='linked';
    const slots=s.values.slice(skip?1:0), real=countedGrades(doc.grades.filter(g=>g.subject===s.subject),s);
    const future=slots.map(v=>v??current).filter(v=>v!==null);
    const predicted=mean([...real.map(g=>g.value),...future]);
    if(predicted!==null)bySubject.set(s.subject,predicted);
    return {current,overall,predicted,projected:mean([...bySubject.values()]),count:real.length,link,skip,
      goal:required(real,s.target,slots.length),assumed:slots.filter(v=>v===null).length};
  }
  function priorities(doc,subjects,period,threshold,count,today){
    const bySubject=means(doc.grades,period);
    const limit=new Date(today+'T12:00:00Z');
    limit.setUTCDate(limit.getUTCDate()+7);
    const until=limit.toISOString().slice(0,10);
    const grouped={recover:[],improve:[],unknown:[],ok:[]};
    for(const subject of subjects){
      const current=bySubject.get(subject)??null;
      if(current===null){grouped.unknown.push(subject);continue}
      const targets=(doc.scenarios||[]).filter(s=>s.subject===subject&&s.from===period.from&&s.to===period.to).map(s=>s.target);
      const target=current<threshold?threshold:Math.max(threshold,...targets);
      if(current>=target){grouped.ok.push(subject);continue}
      const task=doc.tasks.filter(t=>t.subject===subject&&t.status!=='Fatto'&&exam(t)&&t.due>=today&&
        t.due<=until&&inPeriod(t.due,period)).sort((a,b)=>a.due.localeCompare(b.due))[0];
      const goal=required(doc.grades.filter(g=>g.subject===subject),target,count,period);
      grouped[current<threshold?'recover':'improve'].push({subject,current,target,task,goal});
    }
    for(const list of [grouped.recover,grouped.improve])list.sort((a,b)=>
      (a.task?.due||'9999-12-31').localeCompare(b.task?.due||'9999-12-31','it',{ignorePunctuation:false})||
      (b.target-b.current)-(a.target-a.current)||a.subject.localeCompare(b.subject,'it'));
    return grouped;
  }
  return {parseGrade,decimal,inPeriod,countedGrades,average,means,mean,required,linkState,project,priorities,exam};
})();
if(typeof module!=='undefined')module.exports=GradeMath;
