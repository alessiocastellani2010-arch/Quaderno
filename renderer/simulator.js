// The simulator only writes private scenarios. Real grades use the regular grade form.
window.schoolSimulator=(()=>{
  'use strict';
  const M=GradeMath, t=(it,en)=>english?en:it, esc=escapeHtml, fmt=averageLabel;
  const root=$('#simulator');
  const num=n=>String(n).replace('.',english?'.':',');
  const tests=n=>n===1?t('1 prova','1 test'):n+t(' prove',' tests');
  const date=d=>new Date(d+'T12:00:00').toLocaleDateString(locale,{day:'numeric',month:'short',year:'numeric'});
  const period=s=>s.from||s.to?[s.from?t('Dal ','From ')+date(s.from):'',s.to?t('al ','to ')+date(s.to):''].filter(Boolean).join(' '):t('Tutto il registro','All dates');
  const list=()=>data.scenarios||[];
  const byId=id=>list().find(s=>s.id===id);
  const mark=v=>v==null?'—':fmt(v);
  const action=(key,label,klass='text-button',id='')=>`<button type="button" class="${klass}" data-sim="${key}" data-key="${esc(id)}">${label}</button>`;
  root.innerHTML=`
    <div class="page-heading"><p class="eyebrow">${t('Il tuo percorso','Your progress')}</p>
      <h1 id="simHeading">${t('Simulatore','Grade simulator')}</h1>
      <p class="intro">${t('Prova i prossimi voti. Solo tu vedi le ipotesi e le medie reali restano invariate.','Try future grades. Only you can see your scenarios, and real averages stay unchanged.')}</p>
    </div>
    <div class="sim-layout">
      <form class="sim-pane" id="simForm" autocomplete="off">
        <div class="sim-head"><h2 id="simEditorTitle"></h2>${action('new',t('Nuovo','New'))}</div>
        <div class="sim-grid">
          <label>${t('Materia','Subject')}<select id="simSubject">${SUBJECTS.map(s=>`<option value="${s}">${tr(s)}</option>`).join('')}</select></label>
          <label>${t('Media obiettivo','Target average')}<input id="simTarget" type="text" inputmode="decimal" maxlength="5" required></label>
        </div>
        <details id="simOptions"><summary id="simPeriod"></summary>
          <div class="sim-grid"><label>${t('Dal','From')}<input type="date" id="simFrom" max="9999-12-31"></label>
          <label>${t('Al','To')}<input type="date" id="simTo" max="9999-12-31"></label>
          <label>${t('Sufficienza','Pass mark')}<input id="simThreshold" type="text" inputmode="decimal" maxlength="5" required></label>
          ${action('all',t('Tutte le date','All dates'))}</div>
        </details>
        <div id="simForecast" aria-live="polite"></div>
        <div class="sim-head sim-counter"><label for="simCount">${t('Prove rimanenti','Remaining tests')}</label>
          <select id="simCount">${Array.from({length:11},(_,n)=>`<option>${n}</option>`).join('')}</select></div>
        <div id="simGoal"></div>
        <div id="simMarks" class="sim-marks"></div>
        <p id="simAssumption" class="sim-note"></p>
        <label id="simLinkLabel">${t('Collega la prima ipotesi a una prova','Link the first estimate to a test')}<select id="simLink"></select></label>
        <div id="simReview"></div>
        <label>${t('Nome dello scenario','Scenario name')}<input type="text" id="simName" maxlength="48"></label>
        <button id="simSave" type="submit" class="primary-button"></button>
        <p id="simMessage" role="status" class="sim-note"></p>
      </form>
      <div class="sim-right">
        <section class="sim-pane" aria-labelledby="simRankHeading">
          <div class="sim-head"><h2 id="simRankHeading">${t('Da dove inizio?','Where to start?')}</h2></div>
          <div id="simPriorities"></div>
        </section>
        <section class="sim-pane" aria-labelledby="simCompareHeading">
          <div class="sim-head"><h2 id="simCompareHeading">${t('Confronta scenari','Compare scenarios')}</h2><span id="simTotal"></span></div>
          <div id="simSaved"></div>
        </section>
      </div>
    </div>
    <p class="sim-foot">${t('Stima di fine periodo. Ogni voto conteggiato ha lo stesso peso. La media generale usa le medie delle materie con voti. La valutazione finale spetta al docente.','End-of-term estimate. Counted grades have equal weight. The overall average uses the means of graded subjects. Teachers decide final marks.')}</p>`;
  let initialized=false, original=null, link=null, dirty=false;
  const value=id=>$('#sim'+id).value;
  const set=(id,v)=>{$('#sim'+id).value=v};
  const text=(id,v)=>{$('#sim'+id).textContent=v};
  const marks=()=>[...root.querySelectorAll('#simMarks select')].map(el=>el.value===''?null:Number(el.value));
  function draft(){
    return {subject:value('Subject'),from:value('From'),to:value('To'),threshold:M.decimal(value('Threshold')),
      target:M.decimal(value('Target')),values:marks(),link,name:value('Name').trim()||$('#simName').placeholder};
  }
  function drawMarks(values){
    const choices=Array.from({length:37},(_,i)=>10-i/4).map(n=>`<option value="${n}">${num(n)}</option>`).join('');
    $('#simMarks').innerHTML=Array.from({length:Number(value('Count'))},(_,i)=>`<label>${t('Ipotesi','Estimate')} ${i+1}
      <select><option value="">${t('Media attuale','Current avg.')}</option>${choices}</select></label>`).join('');
    root.querySelectorAll('#simMarks select').forEach((el,i)=>el.value=values[i]??'');
  }
  function drawLinks(){
    const s=draft();
    const available=data.tasks.filter(task=>task.subject===s.subject&&M.exam(task)&&task.status!=='Fatto'&&M.inPeriod(task.due,s))
      .sort((a,b)=>a.due.localeCompare(b.due));
    if(!s.values.length)link=null;
    const stale=link&&M.linkState(data,s)!=='linked';
    const options=available.map(task=>new Option(date(task.due)+' · '+task.title,task.id));
    if(stale)options.unshift(new Option(t('Da rivedere','Review')+' · '+link.title,'!'));
    $('#simLink').replaceChildren(new Option(t('Nessuna prova','No test'),''),...options);
    set('Link',stale?'!':link?.id||'');
    $('#simLinkLabel').hidden=!s.values.length||!options.length;
  }
  function selectTask(task){
    link=task?{id:task.id,title:task.title,due:task.due,kind:task.kind}:null;
  }
  function load(s,editing=false){
    original=editing?Planner.copy(s):null;
    link=s.link||null;
    set('Subject',s.subject);set('Target',num(s.target));set('Count',s.values.length);
    set('Threshold',num(s.threshold));set('From',s.from);set('To',s.to);set('Name',s.name||'');
    $('#simOptions').open=!!(s.from||s.to);
    drawMarks(s.values);drawLinks();dirty=false;
    text('Message','');update();
  }
  function fresh(subject){
    load({subject:subject||data.grades.at(-1)?.subject||'Matematica',values:[null],threshold:6,target:6,from:'',to:''});
  }
  const delta=(a,b)=>a===null||b===null?'':(b>a?'+':'')+fmt(b-a);
  function forecast(s,r){
    const trend=delta(r.overall,r.projected);
    const newSubject=r.current==null&&r.predicted!=null;
    const line=(name,real,predicted)=>`<span>${name}</span><b>${mark(real)}</b><strong>${mark(predicted)}</strong>`;
    return `<div class="sim-metrics"><span></span><small>${t('Reale','Actual')}</small><small>${t('Stima','Estimate')}</small>
      ${line(tr(s.subject),r.current,r.predicted)}
      ${line(t('Generale','Overall'),r.overall,r.projected)}</div>
      <p>${r.count===1?t('1 voto in media','1 counted grade'):r.count?t(`${r.count} voti in media`,`${r.count} counted grades`):t('Nessun voto conteggiato','No counted grades')}
      ${newSubject?' · '+t('La materia entra nella stima generale','New subject in overall estimate'):trend?' · '+t('Variazione generale ','Overall change ')+trend:''}</p>`;
  }
  function goalText(goal,target){
    if(goal.needed===null)return goal.achieved?t('Obiettivo già raggiunto.','Target already reached.'):t('Nessuna prova rimasta. Aggiungi una prova per simulare il recupero.','No tests left. Add a test to plan your next grade.');
    if(!goal.possible)return t(`Servirebbe ${fmt(goal.needed)}. Con il massimo arrivi a ${fmt(goal.maximum)}. Prova con più voti o abbassa l’obiettivo.`,
      `You would need ${fmt(goal.needed)}. Full marks get you to ${fmt(goal.maximum)}. Try more tests or a lower target.`);
    if(goal.any)return t('Anche con il minimo mantieni l’obiettivo.','Even the lowest grades keep you on target.');
    if(goal.example.length===1&&Math.abs(goal.needed-goal.example[0])<1e-10)
      return t(`Con <b>${num(goal.example[0])}</b> arrivi a ${num(target)}.`,`A <b>${num(goal.example[0])}</b> takes you to ${num(target)}.`);
    const example=goal.example.map(num).join(' · ');
    return t(`Per arrivare a ${num(target)} serve ${fmt(goal.needed)} di media. ${goal.example.length===1?'Voto minimo':'Una combinazione minima'} <b>${example}</b>.`,
      `To reach ${num(target)} you need an average of ${fmt(goal.needed)}. ${goal.example.length===1?'Minimum grade':'One minimum combination'} <b>${example}</b>.`);
  }
  function notice(r){
    return r.skip?`<p class="sim-alert">${r.link==='result'?
      t('C’è già un voto nella data della prova. Prima ipotesi sospesa per evitare doppioni.','A grade exists on the test date. The first estimate is paused to avoid duplicates.'):
      t('Prova cambiata, conclusa o rimossa. Prima ipotesi sospesa. Controlla il collegamento.','Test changed, completed or removed. First estimate paused. Review the link.')}</p>`:'';
  }
  function drawPriorities(s){
    const k=s.values.length;
    const groups=M.priorities(data,SUBJECTS,s,s.threshold,k,localDate());
    const row=(item,i)=>{
      const {task,subject,current,target,goal}=item;
      const due=task?tr(task.kind)+' · '+dueText(task.due)+' · '+date(task.due):t('Nessuna prova nei prossimi 7 giorni','No test in the next 7 days');
      return `<div class="sim-rank"><span aria-hidden="true">${i+1}</span><div>
        <div class="sim-head"><strong>${tr(subject)} · ${fmt(current)}</strong>${action('plan',t('Simula','Simulate'),'text-button',subject)}</div>
        <small>${due}</small><p>${goalText(goal,target)}</p></div></div>`;
    };
    $('#simPriorities').innerHTML=`<p class="sim-note">${period(s)} · ${t('Sufficienza','Pass mark')} ${num(s.threshold)} · ${tests(k)}</p>
      ${groups.recover.length?`<h3>${t('Da recuperare','Below pass mark')}</h3>
        <p class="sim-note">${t('Prima le prove entro 7 giorni, poi le medie più basse.','Tests within 7 days first, then the lowest averages.')}</p>
        ${groups.recover.map(row).join('')}`:`<p>${groups.ok.length+groups.improve.length?t('Nessuna materia sotto la soglia.','No subjects below the pass mark.'):t('Registra il primo voto per scoprire le priorità.','Record a grade to see your priorities.')}</p>`}
      ${groups.improve.length?`<h3>${t('Obiettivi personali','Personal goals')}</h3>${groups.improve.map(row).join('')}`:''}
      ${groups.unknown.length?`<details><summary>${t('Da valutare','Ungraded')} · ${groups.unknown.length}</summary><p>${groups.unknown.map(tr).join(', ')}</p></details>`:''}`;
  }
  function drawSaved(){
    text('Total',list().length+' / 3');
    $('#simSaved').innerHTML=list().map(s=>{
      const r=M.project(data,s);
      const values=s.values.map(v=>v==null?t('media','avg.'):num(v)).join(' · ');
      return `<article class="sim-saved"><h3>${esc(s.name)}</h3>
        <p class="sim-note">${period(s)} · ${t('Obiettivo','Target')} ${num(s.target)}</p>
        <p>${t('Ipotesi','Estimates')} · ${values||'—'}</p>
        ${forecast(s,r)}${notice(r)}
        <div class="sim-actions">${action('edit',t('Modifica','Edit'),'text-button',s.id)}
        ${action('copy',t('Duplica','Duplicate'),'text-button',s.id)}
        ${action('delete',t('Elimina','Delete'),'text-button',s.id)}</div></article>`;
    }).join('')||`<p>${t('Salva fino a tre scenari per confrontare le stime. Si aggiornano quando registri nuovi voti.','Save up to three scenarios to compare estimates. They update when you record grades.')}</p>`;
  }
  function update(){
    const s=draft();
    text('EditorTitle',original?t('Modifica scenario','Edit scenario'):t('Se prendessi…','What if…'));
    text('Period',period(s)+' · '+t('Sufficienza','Pass mark')+' '+(s.threshold??'—').toString().replace('.',english?'.':','));
    $('#simName').placeholder=tr(s.subject)+' · '+t('Scenario','Scenario')+' '+(list().length+1);
    const invalid=!s.target||!s.threshold||s.from&&s.to&&s.from>s.to||!$('#simFrom').validity.valid||!$('#simTo').validity.valid;
    const stale=original&&!Planner.equal(original,byId(original.id));
    const full=!original&&list().length>=3;
    $('#simSave').disabled=!!(invalid||stale||full);
    text('Save',original?t('Salva modifiche','Save changes'):t('Salva scenario','Save scenario'));
    text('Message',stale?t('Scenario cambiato su un altro dispositivo. Riaprilo dal confronto.','Scenario changed elsewhere. Reopen it from the comparison.'):
      full?t('Hai già tre scenari. Modifica o elimina uno di quelli salvati.','You have three scenarios. Edit or delete a saved one.'):'');
    if(invalid){
      text('Forecast',t('Controlla le date e inserisci medie da 1 a 10, con al massimo due decimali.','Check the dates and enter values from 1 to 10, with up to two decimals.'));
      for(const id of ['Goal','Review','Priorities','Assumption'])text(id,'');
      return;
    }
    const r=M.project(data,s);
    $('#simForecast').innerHTML=forecast(s,r);
    $('#simGoal').innerHTML=`<p>${r.goal.achieved&&r.goal.needed!==null?t('Obiettivo già raggiunto. ','Target already reached. '):''}${goalText(r.goal,s.target)}</p>`+
      (r.goal.example.length?action('use',r.goal.example.length===1?t('Prova questo voto','Try this grade'):t('Prova questi voti','Try these grades')):'');
    const first=root.querySelector('#simMarks select');
    if(first)first.disabled=r.skip;
    text('Assumption',r.assumed?(r.current===null?t('Scegli un voto per vedere una stima. I campi vuoti sono esclusi.','Choose a grade to see an estimate. Blank slots are excluded.'):
      t('Le ipotesi lasciate su “Media attuale” proiettano la tua media sulle prove rimanenti.','“Current avg.” projects your current average for those tests.')):'');
    $('#simReview').innerHTML=notice(r)+(r.link==='linked'?action('record',t('Registra il voto reale','Record actual grade')):'');
    drawPriorities(s);
  }
  function refresh(){
    if(!root.classList.contains('active'))return;
    if(!initialized){
      initialized=true;
      const first=M.priorities(data,SUBJECTS,{from:'',to:''},6,1,localDate()).recover[0];
      fresh(first?.subject);
    }else{drawLinks();update()}
    drawSaved();
  }
  function focusEditor(){
    $('#simSubject').focus({preventScroll:true});
    root.scrollIntoView({block:'start'});
  }
  function canDiscard(){
    return !dirty||confirm(t('Scartare le modifiche allo scenario aperto?','Discard changes to the open scenario?'));
  }
  $('#simForm').addEventListener('input',event=>{
    const id=event.target.id;
    dirty=true;
    if(id==='simCount')drawMarks(marks());
    if(id==='simSubject')link=null;
    if(id==='simLink'&&value('Link')!=='!')selectTask(data.tasks.find(task=>task.id===value('Link')));
    if(['simCount','simFrom','simTo','simSubject','simLink'].includes(id))drawLinks();
    if(id!=='simName')update();
  });
  $('#simForm').addEventListener('submit',async e=>{
    e.preventDefault();
    if(busySaving||failedSave||preparing||$('#simSave').disabled)return;
    const s={...draft(),id:original?.id||uid()};
    if(original){
      if(!Planner.equal(original,byId(original.id))){update();return}
      data.scenarios=list().map(item=>item.id===s.id?s:item);
    }else{
      if(list().length>=3)return;
      data.scenarios=[...list(),s];
    }
    if(await save()){
      dirty=false;original=null;
      load({...s,name:''});drawSaved();
      toast(t('Scenario salvato','Scenario saved'));
    }
  });
  root.addEventListener('click',async e=>{
    const button=e.target.closest('[data-sim]');
    if(!button||busySaving||failedSave||preparing)return;
    const {sim,key}=button.dataset, saved=byId(key), s=draft();
    if(sim==='delete'){
      if(!saved||!confirm(t('Eliminare lo scenario ','Delete scenario ')+saved.name+'?'))return;
      data.scenarios=list().filter(item=>item.id!==key);
      if(await save()){
        if(original?.id===key)fresh();
        drawSaved();update();toast(t('Scenario eliminato','Scenario deleted'));
      }
      return;
    }
    if(sim==='use'){
      const r=M.project(data,s);
      drawMarks(r.skip?[s.values[0],...r.goal.example]:r.goal.example);
      dirty=true;update();root.querySelector('#simMarks select:enabled')?.focus();return;
    }
    if(sim==='all'){
      set('From','');set('To','');dirty=true;drawLinks();update();return;
    }
    if(sim==='record'){
      if(!s.link||M.linkState(data,s)!=='linked')return;
      const f=$('#gradeForm').elements;
      if(editingGradeId||inlineEdit||f.grade.value||f.note.value){
        toast(t('Completa prima il voto già aperto.','Finish the open grade form first.'),'error');return;
      }
      if(!confirm(t('Aprire il modulo dei voti reali? Scegli il voto ottenuto e conferma con “Aggiungi voto”.','Open the real grade form? Choose your actual grade and confirm with “Add grade”.')))return;
      finishGradeEdit(s.subject);
      f.date.value=s.link.due;f.kind.value=s.link.kind==='Verifica'?'Scritto':'Orale';
      showPage('grades');f.grade.focus();return;
    }
    if(!canDiscard())return;
    if(sim==='new')fresh(s.subject);
    if(sim==='plan'){
      const g=M.priorities(data,SUBJECTS,s,s.threshold,s.values.length,localDate());
      const item=[...g.recover,...g.improve].find(row=>row.subject===key);
      if(!item)return;
      selectTask(item.task);
      load({...s,name:'',subject:key,target:item.target,link,values:Array(s.values.length||1).fill(null)});
    }
    if(saved&&sim==='edit')load(saved,true);
    if(saved&&sim==='copy'){
      if(list().length>=3){toast(t('Elimina prima uno scenario per fare spazio.','Delete a scenario to make room.'),'error');return}
      load({...saved,name:(saved.name.slice(0,39)+t(' · copia',' · copy'))});dirty=true;
    }
    focusEditor();
  });
  return {refresh};
})();
