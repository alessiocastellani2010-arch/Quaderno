/* Quaderno: app senza framework, dati locali nel browser. */
const SUBJECTS=['Arte','Fisica','Italiano','Inglese','Motoria','Matematica','Storia','Scienze','Informatica','Filosofia'];
const DEMO_MODE=new URLSearchParams(location.search).has('demo');
const STORAGE_KEY=`quaderno-data-v1${DEMO_MODE?'-demo':''}`;
const emptyData=()=>({grades:[],tasks:[],settings:{dark:false}});
let data=loadData();
let editingGradeId=null;
let selectedSubjectFilter=null;
const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];

function demoData(){const today=new Date(`${localDate()}T12:00:00`),date=offset=>{const value=new Date(today);value.setDate(value.getDate()+offset);return localDate(value)};return{grades:[{id:'demo-g1',subject:'Italiano',value:7.5,date:date(-24),kind:'Scritto',note:'Analisi del testo'},{id:'demo-g2',subject:'Italiano',value:8,date:date(-10),kind:'Orale',note:'Il Rinascimento'},{id:'demo-g3',subject:'Matematica',value:5.5,date:date(-18),kind:'Scritto',note:'Equazioni'},{id:'demo-g4',subject:'Matematica',value:6,date:date(-5),kind:'Scritto',note:'Funzioni'},{id:'demo-g5',subject:'Scienze',value:8.5,date:date(-12),kind:'Orale',note:''},{id:'demo-g6',subject:'Inglese',value:7,date:date(-3),kind:'Scritto',note:'Past tenses'}],tasks:[{id:'demo-t1',subject:'Matematica',title:'Verifica sulle funzioni',due:date(2),kind:'Verifica',difficulty:3,status:'Da fare'},{id:'demo-t2',subject:'Italiano',title:'Leggere capitoli 4–6',due:date(4),kind:'Compito',difficulty:2,status:'Da fare'},{id:'demo-t3',subject:'Scienze',title:'Ripasso apparato digerente',due:date(7),kind:'Interrogazione',difficulty:2,status:'Da fare'}],settings:{dark:false}}}
function loadData(){try{const stored=localStorage.getItem(STORAGE_KEY),parsed=stored?JSON.parse(stored):(DEMO_MODE?demoData():null);return{...emptyData(),...parsed,grades:Array.isArray(parsed?.grades)?parsed.grades:[],tasks:Array.isArray(parsed?.tasks)?parsed.tasks:[],settings:{dark:false,...parsed?.settings,themeChosen:!!parsed?.settings?.themeChosen}}}catch{return DEMO_MODE?demoData():emptyData()}}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(data));render()}
function uid(){return crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`}
function escapeHtml(value=''){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function localDate(date=new Date()){const offset=date.getTimezoneOffset();return new Date(date.getTime()-offset*60000).toISOString().slice(0,10)}
function parseGrade(value){let normalized=value.trim().replace(',','.').replace('½','.5').replace(/[−–]/g,'-');const match=normalized.match(/^(10|[1-9])(?:\s*(\+|-))?$/)||normalized.match(/^(10|[1-9])\.(25|5|50|75)$/);if(!match)return null;let score=Number(match[1]);if(match[2]==='+')score+=.25;if(match[2]==='-')score-=.25;if(match[2]==='25')score+=.25;if(match[2]==='5'||match[2]==='50')score+=.5;if(match[2]==='75')score+=.75;return score>=1&&score<=10?score:null}
function formatGrade(value){if(value===null||value===undefined)return'—';let rounded=Math.round(value*4)/4,whole=Math.floor(rounded),fraction=rounded-whole;if(fraction===.25)return`${whole}+`;if(fraction===.5)return`${whole}½`;if(fraction===.75)return`${whole+1}−`;return String(whole)}
function gradeTone(value){if(value>=8)return'tone-excellent';if(value>=6)return'tone-good';if(value>=5)return'tone-ok';return'tone-poor'}
function gradesFor(subject){return data.grades.filter(g=>g.subject===subject)}
function average(list){return list.length?list.reduce((sum,g)=>sum+g.value,0)/list.length:null}
function averageLabel(value){return value===null?'—':value.toFixed(2).replace('.',',')}
function populateSelects(){ $$('select[name="subject"]').forEach(select=>{const current=select.value;select.innerHTML=SUBJECTS.map(s=>`<option>${s}</option>`).join('');if(current)select.value=current});const chart=$('#chartSubject');if(chart){const current=chart.value;chart.innerHTML='<option value="__all">Tutte le materie</option>'+SUBJECTS.map(s=>`<option>${s}</option>`).join('');if(current)chart.value=current} }
function gradeRow(g, bySubject, swipe=true) {
  const id = escapeHtml(g.id);
  const subject = escapeHtml(g.subject);
  const value = escapeHtml(formatGrade(g.value));
  const date = new Date(`${g.date}T12:00:00`).toLocaleDateString('it-IT');
  const detail = g.note ? `${date} · ${escapeHtml(g.note)}` : date;
  const tone = gradeTone(g.value);
  const kind = escapeHtml(g.kind || 'Altro');
  const score = `<strong class="grade-score ${tone}">${value}</strong>`;
  const row = bySubject
    ? `<button type="button" class="subject-grade-row" data-edit-grade="${id}"${swipe ? ' aria-expanded="false"' : ''}
          aria-label="Modifica il voto ${value} di ${subject}">
        ${score}
        <span><strong>${kind}</strong><small>${detail}</small></span>
        <span class="inline-edit-label">Modifica ›</span>
      </button>`
    : `<article class="grade-item">
        ${score}
        <div class="grade-info"><strong>${subject}</strong><span>${kind} · ${detail}</span></div>
        <button type="button" class="edit-button" aria-expanded="false" data-edit-grade="${id}" aria-label="Modifica voto di ${subject}">✎</button>
        <button type="button" class="remove-button" data-delete-grade="${id}" aria-label="Elimina voto">×</button>
      </article>`;
  if (!swipe) return row;
  return `<div class="grade-swipe" data-swipe-grade="${id}">
    <span class="grade-delete-cue" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/></svg>
    </span>
    ${row}
  </div>`;
}

function subjectAverageCard(subject, swipe){
  const grades=gradesFor(subject),avg=average(grades);
  if(avg===null)return'';
  const tone=gradeTone(avg),sum=grades.reduce((total,g)=>total+g.value,0),needed=6*(grades.length+1)-sum,neededLabel=needed<=1?'1 (sufficiente)':needed>10?'oltre 10':formatGrade(Math.ceil(needed*4)/4),sorted=[...grades].sort((a,b)=>b.date.localeCompare(a.date));
  return`<details class="subject-card" data-subject="${escapeHtml(subject)}"><summary class="subject-item ${tone}"><div class="subject-info"><strong>${escapeHtml(subject)}</strong><span>${grades.length} ${grades.length===1?'voto':'voti'} · tocca per vedere i voti</span><div class="meter"><span class="${tone}" style="width:${Math.min(100,avg*10)}%"></span></div></div><strong class="subject-score ${tone}">${averageLabel(avg)}</strong><span class="needed-grade"><small>Per arrivare a 6</small><strong>${neededLabel}</strong></span></summary>
    <div class="subject-grade-list">${sorted.map(g=>gradeRow(g,true,swipe)).join('')}</div></details>`
}
function renderSubjectCards(selector, emptyMessage) {
  const box = $(selector);
  const open = new Set($$('details[open]',box).map(card=>card.dataset.subject));
  box.innerHTML = SUBJECTS.map(subject=>subjectAverageCard(subject,selector==='#gradeAverages')).join('') || '<div class="empty-state">'+emptyMessage+'</div>';
  $$('details',box).forEach(card=>{ card.open = open.has(card.dataset.subject) });
}
function dateParts(date){const d=new Date(`${date}T12:00:00`);return{day:d.getDate(),month:d.toLocaleDateString('it-IT',{month:'short'}).replace('.','')}}
function daysTo(date){return Math.ceil((new Date(`${date}T00:00:00`)-new Date(`${localDate()}T00:00:00`))/86400000)}
function dueText(date){const days=daysTo(date);if(days<0)return`Scaduto da ${Math.abs(days)} ${Math.abs(days)===1?'giorno':'giorni'}`;if(days===0)return'Oggi';if(days===1)return'Domani';return`Tra ${days} giorni`}
function priority(task){const d=daysTo(task.due),difficulty=Number(task.difficulty)||2,avg=average(gradesFor(task.subject));return(10-Math.max(-5,Math.min(10,d)))*2+difficulty*2+(avg===null?0:(10-avg)*.7)+(task.kind==='Verifica'?2:0)}
function taskMarkup(task,controls=false){const date=dateParts(task.due),d=daysTo(task.due),avg=average(gradesFor(task.subject));return`<article class="task-item ${task.status==='Fatto'?'done':''}"><div class="task-date"><strong>${date.day}</strong>${escapeHtml(date.month)}</div><div class="task-info"><strong>${escapeHtml(task.title)}</strong><span>${escapeHtml(task.subject)} · ${escapeHtml(dueText(task.due))}</span><div class="task-meta"><span class="pill ${d<=1?'due-soon':''}">${escapeHtml(task.kind||'Compito')}</span><span class="pill">${['','Tranquilla','Media','Impegnativa'][task.difficulty]||'Media'}</span>${avg!==null&&avg<6.5?'<span class="pill due-soon">Da ripassare</span>':''}</div></div>${controls?`<div class="task-controls"><button class="task-toggle ${task.status==='Fatto'?'is-done':''}" type="button" data-toggle-task="${task.id}" aria-pressed="${task.status==='Fatto'}" aria-label="${task.status==='Fatto'?'Segna come da fare':'Segna come fatto'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg></button><button class="remove-button" data-delete-task="${task.id}" aria-label="Elimina impegno">×</button></div>`:''}</article>`}
function renderGradeList() {
  const filter = selectedSubjectFilter;
  const recent = data.grades.filter(g=>!filter || g.subject===filter)
    .sort((a,b)=>b.date.localeCompare(a.date));
  $('#gradeListTitle').textContent = filter ? `Voti di ${filter}` : 'Ultimi voti';
  $('#activeGradeFilter').hidden = !filter;
  $('#activeGradeFilterName').textContent = filter || '';
  $('#gradeList').innerHTML = recent.map(g=>gradeRow(g,false)).join('') ||
    `<div class="empty-state">${filter?`Non ci sono voti registrati per ${escapeHtml(filter)}.`:'Nessun voto ancora registrato.'}</div>`;
  restoreGradeEditor();
}
function setGradeEditMode(isEditing){$('#gradeForm h2').textContent=isEditing?'Modifica voto':'Nuovo voto';$('#gradeSubmitText').textContent=isEditing?'Salva modifiche':'Aggiungi voto';$('#gradeSubmitIcon').textContent=isEditing?'✓':'＋';$('#cancelGradeEdit').hidden=!isEditing}
function finishGradeEdit(){editingGradeId=null;const form=$('#gradeForm');form.reset();form.elements.date.value=localDate();updateGradePreview('');setGradeEditMode(false)}

let inlineEdit = null;

function attachGradeEditor(row) {
  const button = $('[data-edit-grade]',row);
  button.setAttribute('aria-expanded','true');
  button.setAttribute('aria-controls',inlineEdit.form.id);
  row.after(inlineEdit.form);
  inlineEdit.row = row;
}

// Un aggiornamento delle medie può ricreare le righe mentre si sta scrivendo.
function restoreGradeEditor() {
  if (!inlineEdit || inlineEdit.form.isConnected) return;
  const {grade, list} = inlineEdit;
  const row = $$('[data-swipe-grade]',list).find(el=>el.dataset.swipeGrade===String(grade.id));
  if (row && data.grades.includes(grade)) attachGradeEditor(row);
  else inlineEdit = null;
}

function closeGradeEditor(returnFocus=false) {
  if (!inlineEdit) return;
  const button = $('[data-edit-grade]',inlineEdit.row);
  button.setAttribute('aria-expanded','false');
  button.removeAttribute('aria-controls');
  inlineEdit.form.remove();
  inlineEdit = null;
  if (returnFocus) button.focus({preventScroll:true});
}

function fillGradeForm(form, grade) {
  const fields = form.elements;
  fields.subject.value = grade.subject;
  fields.grade.value = formatGrade(grade.value);
  fields.date.value = grade.date;
  const kind = grade.kind || 'Altro';
  if (![...fields.kind.options].some(option=>option.value===kind)) {
    fields.kind.add(new Option(kind, kind));
  }
  fields.kind.value = kind;
  fields.note.value = grade.note || '';
  updateGradePreview(fields.grade.value, $('.grade-preview',form));
}

function startGradeEdit(button, grade) {
  const row = button.closest('[data-swipe-grade]');
  if (inlineEdit?.row===row) {
    closeGradeEditor(true);
    return;
  }
  const top = row.getBoundingClientRect().top;
  closeGradeEditor();
  if (editingGradeId !== null) finishGradeEdit();

  // La copia ha campi e anteprima indipendenti dalla scheda Nuovo voto.
  const form = $('#gradeForm').cloneNode(true);
  form.id = 'inlineGradeForm';
  form.classList.add('grade-inline-editor');
  form.setAttribute('aria-label','Modifica voto di '+grade.subject);
  $('h2',form).textContent = 'Modifica voto';
  $('#gradeSubmitText',form).textContent = 'Salva modifiche';
  $('#gradeSubmitIcon',form).textContent = '✓';
  const cancel = $('.cancel-edit',form);
  cancel.hidden = false;
  $$('[id]',form).forEach(el=>el.removeAttribute('id'));
  fillGradeForm(form,grade);
  cancel.addEventListener('click',()=>closeGradeEditor(true));
  form.elements.grade.addEventListener('change',()=>{
    updateGradePreview(form.elements.grade.value, $('.grade-preview',form));
  });
  form.addEventListener('submit',submitGrade);
  inlineEdit = {grade, form, list:row.closest('#gradeAverages, #gradeList')};
  attachGradeEditor(row);

  // Compensa solo l'eventuale chiusura di una scheda più in alto.
  const shift = row.getBoundingClientRect().top - top;
  if (shift) window.scrollBy({top:shift,behavior:'instant'});
}

function editGradeFromHome(grade) {
  closeGradeEditor();
  showPage('grades');
  editingGradeId = grade.id;
  const form = $('#gradeForm');
  fillGradeForm(form,grade);
  setGradeEditMode(true);
  form.scrollIntoView({behavior:'smooth',block:'start'});
  form.elements.grade.focus({preventScroll:true});
}
function renderSuggestions(){
  const box=$('#suggestions');
  if(!box)return;
  const suggestions=[];
  const upcoming=data.tasks.filter(task=>task.status!=='Fatto'&&daysTo(task.due)>=0&&daysTo(task.due)<=7).sort((a,b)=>a.due.localeCompare(b.due));
  for(const task of upcoming.slice(0,2)){
    suggestions.push({icon:task.kind==='Verifica'?'✎':'◷',text:`${task.kind||'Compito'} di ${task.subject} ${dueText(task.due).toLowerCase()}: ripassa gli argomenti e prepara il materiale.`});
  }
  for(const subject of SUBJECTS){
    const ordered=gradesFor(subject).slice().sort((a,b)=>a.date.localeCompare(b.date));
    if(ordered.length<4)continue;
    const previous=average(ordered.slice(-6,-3));
    const recent=average(ordered.slice(-3));
    if(previous!==null&&recent<=previous-.5){
      suggestions.push({icon:'↘',text:`I voti di ${subject} sono in calo. Un ripasso mirato può aiutarti a recuperare.`});
    }
  }
  if(!suggestions.length){
    const lowest=SUBJECTS.map(subject=>({subject,avg:average(gradesFor(subject))})).filter(item=>item.avg!==null).sort((a,b)=>a.avg-b.avg)[0];
    if(lowest&&lowest.avg<6){
      suggestions.push({icon:'↗',text:`Parti da ${lowest.subject}: la media è ${averageLabel(lowest.avg)}. Ripassa un argomento alla volta.`});
    }else{
      suggestions.push({icon:'✦',text:data.grades.length?'Buon ritmo: al momento non ci sono materie urgenti da recuperare.':'Aggiungi qualche voto e una verifica: qui troverai suggerimenti su cosa ripassare.'});
    }
  }
  box.innerHTML=suggestions.slice(0,4).map(item=>`<article class="suggestion-item"><span class="suggestion-icon">${item.icon}</span><p>${escapeHtml(item.text)}</p></article>`).join('');
}
function renderTrendChart(){const box=$('#trendChart');if(!box)return;const subject=$('#chartSubject')?.value||'__all',grades=data.grades.filter(g=>subject==='__all'||g.subject===subject),tasks=data.tasks.filter(t=>subject==='__all'||t.subject===subject);const events=[...grades.map(g=>g.date),...tasks.map(t=>t.due)].filter(Boolean).sort();if(!events.length){box.innerHTML='<div class="empty-state">Aggiungi voti o scadenze per vedere l’andamento.</div>';return}let start=new Date(`${events[0]}T00:00:00`),end=new Date(`${events.at(-1)}T00:00:00`);if(start.getTime()===end.getTime()){start.setDate(start.getDate()-3);end.setDate(end.getDate()+3)}const min=start.getTime(),span=end.getTime()-min,width=360,height=276,left=35,right=12,top=16,bottom=198,plotWidth=width-left-right,plotHeight=bottom-top;const xFor=date=>left+((new Date(`${date}T00:00:00`).getTime()-min)/span)*plotWidth;const yFor=value=>bottom-((Math.max(1,Math.min(10,value))-1)/9)*plotHeight;const yTicks=[2,4,6,8,10].map(value=>`<g class="chart-tick"><line x1="${left}" y1="${yFor(value)}" x2="${width-right}" y2="${yFor(value)}"/><text x="${left-9}" y="${yFor(value)+4}" text-anchor="end">${value}</text></g>`).join('');const tickDates=[...new Set([events[0],events[Math.floor((events.length-1)/2)],events.at(-1)])];const xTicks=tickDates.map(date=>`<text class="chart-date" x="${xFor(date)}" y="${height-9}" text-anchor="middle">${new Date(`${date}T12:00:00`).toLocaleDateString('it-IT',{day:'2-digit',month:'short'}).replace('.','')}</text>`).join('');const sorted=[...grades].sort((a,b)=>a.date.localeCompare(b.date));const line=sorted.length>1?`<polyline class="trend-line" points="${sorted.map(g=>`${xFor(g.date)},${yFor(g.value)}`).join(' ')}"/>`:'';let sum=0;const running=sorted.map((g,index)=>{sum+=g.value;return{...g,mean:sum/(index+1)}});const averageLine=running.length>1?`<polyline class="average-trend-line" points="${running.map(g=>`${xFor(g.date)},${yFor(g.mean)}`).join(' ')}"><title>Media progressiva</title></polyline>`:'';const points=sorted.map(g=>`<circle class="trend-point ${gradeTone(g.value)}" cx="${xFor(g.date)}" cy="${yFor(g.value)}" r="5"><title>${escapeHtml(g.subject)} · ${escapeHtml(formatGrade(g.value))} · ${escapeHtml(g.date)}</title></circle>`).join('');const marks=tasks.map((task,index)=>{const x=Math.max(left+6,Math.min(width-right-6,xFor(task.due))),markY=bottom+10+(index%4)*12,points=`${x},${markY-6} ${x+6},${markY} ${x},${markY+6} ${x-6},${markY}`;return`<polygon class="deadline-mark" points="${points}"><title>${escapeHtml(task.kind||'Compito')}: ${escapeHtml(task.title)} · ${escapeHtml(task.due)}</title></polygon>`}).join('');box.innerHTML=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Voti, media progressiva e scadenze nel tempo">${yTicks}<line class="chart-axis" x1="${left}" y1="${bottom}" x2="${width-right}" y2="${bottom}"/>${averageLine}${line}${points}${marks}${xTicks}</svg>`}
function csvRows(text){const delimiter=(text.split(/\r?\n/,1)[0].match(/;/g)||[]).length>(text.split(/\r?\n/,1)[0].match(/,/g)||[]).length?';':',';const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++}else if(ch==='"'){quoted=!quoted}else if(ch===delimiter&&!quoted){row.push(cell.trim());cell=''}else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(v=>v!==''))rows.push(row);row=[];cell=''}else cell+=ch}row.push(cell.trim());if(row.some(v=>v!==''))rows.push(row);return rows}
function csvDate(value){const raw=value.trim();let date='';if(/^\d{4}-\d{2}-\d{2}$/.test(raw))date=raw;else{const match=raw.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);if(match)date=`${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`}if(!date)return'';const parsed=new Date(`${date}T00:00:00`);return Number.isNaN(parsed.getTime())||localDate(parsed)!==date?'':date}
function importCsv(text){const rows=csvRows(text);if(rows.length<2)throw new Error('CSV vuoto o senza righe di dati.');const key=value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]/g,'');const headers=rows[0].map(key),index=(...names)=>headers.findIndex(h=>names.includes(h)),subjectIndex=index('materia','subject'),gradeIndex=index('voto','grade'),dateIndex=index('data','date'),typeIndex=index('tipo','type'),noteIndex=index('nota','note'),titleIndex=index('titolo','title'),dueIndex=index('scadenza','due'),difficultyIndex=index('difficolta','difficulty'),statusIndex=index('stato','status');let addedGrades=0,addedTasks=0,skipped=0;for(const row of rows.slice(1)){const valueAt=i=>i<0?'':row[i]||'',subjectRaw=valueAt(subjectIndex),subject=SUBJECTS.find(s=>s.toLowerCase()===subjectRaw.trim().toLowerCase()),gradeRaw=valueAt(gradeIndex);if(subject&&gradeIndex>=0&&gradeRaw){const value=parseGrade(gradeRaw),date=csvDate(valueAt(dateIndex)),kind=valueAt(typeIndex)||'Altro',note=valueAt(noteIndex);if(value!==null&&date){const exists=data.grades.some(g=>g.subject===subject&&g.value===value&&g.date===date&&g.kind===kind&&g.note===note);if(!exists){data.grades.push({id:uid(),subject,value,date,kind,note});addedGrades++}else skipped++}else skipped++}const taskTitle=valueAt(titleIndex),due=csvDate(valueAt(dueIndex));if(subject&&taskTitle&&due){const exists=data.tasks.some(t=>t.subject===subject&&t.title.toLowerCase()===taskTitle.toLowerCase()&&t.due===due);if(!exists){const diff=valueAt(difficultyIndex).toLowerCase();data.tasks.push({id:uid(),subject,title:taskTitle,due,kind:valueAt(typeIndex)||'Compito',difficulty:/3|alta|impegnativa/.test(diff)?3:/1|bassa|tranquilla/.test(diff)?1:2,status:/fatto|completato|done/i.test(valueAt(statusIndex))?'Fatto':'Da fare'});addedTasks++}else skipped++}if(!subject||(!taskTitle&&!gradeRaw))skipped++}if(!addedGrades&&!addedTasks)throw new Error('Nessun voto o impegno riconosciuto. Controlla intestazioni e date.');save();return{addedGrades,addedTasks,skipped}}
function downloadFile(content,name,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function calendarText(value){return String(value).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;')}
function exportCalendar(){const tasks=data.tasks.filter(t=>t.status!=='Fatto');if(!tasks.length){toast('Non ci sono scadenze aperte da esportare.');return}const events=tasks.map(task=>{const start=task.due.replace(/-/g,''),endDate=new Date(`${task.due}T00:00:00`);endDate.setDate(endDate.getDate()+1);const end=localDate(endDate).replace(/-/g,'');return['BEGIN:VEVENT',`UID:${task.id}@quaderno.local`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,`DTSTART;VALUE=DATE:${start}`,`DTEND;VALUE=DATE:${end}`,`SUMMARY:${calendarText(`${task.kind||'Compito'}: ${task.title}`)}`,`DESCRIPTION:${calendarText(`${task.subject} · ${task.difficulty===3?'Impegnativo':task.difficulty===1?'Tranquillo':'Media'}`)}`,'BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY',`DESCRIPTION:${calendarText(`${task.kind||'Compito'} domani: ${task.title}`)}`,'END:VALARM','END:VEVENT'].join('\r\n')});downloadFile(['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Quaderno//IT','CALSCALE:GREGORIAN','METHOD:PUBLISH',...events,'END:VCALENDAR'].join('\r\n'),'quaderno-scadenze.ics','text/calendar;charset=utf-8');toast('Calendario esportato')}
function render(){
  document.body.classList.toggle('dark',!!data.settings.dark);
  $('#themeButton').textContent=data.settings.dark?'☼':'◐';
  const subjectMeans=SUBJECTS.map(subject=>average(gradesFor(subject))).filter(value=>value!==null);
  const allAverage=subjectMeans.length?subjectMeans.reduce((sum,value)=>sum+value,0)/subjectMeans.length:null;
  const overall=$('#overallAverage');
  overall.textContent=averageLabel(allAverage);
  overall.className=`average-value ${allAverage===null?'':gradeTone(allAverage)}`;
  $('#gradeCount').textContent=`${data.grades.length} ${data.grades.length===1?'voto registrato':'voti registrati'}`;
  const open=data.tasks.filter(t=>t.status!=='Fatto');
  $('#taskCount').textContent=open.length;
  const sorted=[...open].sort((a,b)=>a.due.localeCompare(b.due));
  $('#homeTasks').innerHTML=sorted.slice(0,3).map(t=>taskMarkup(t)).join('')||'<div class="empty-state">Nessuna scadenza in vista. Goditi il momento.</div>';
  renderSubjectCards('#subjectAverages','Aggiungi il primo voto per vedere le medie.');
  renderSubjectCards('#gradeAverages','Le medie appariranno qui.');
  renderGradeList();
  $('#taskList').innerHTML=[...open].sort((a,b)=>priority(b)-priority(a)).map(t=>taskMarkup(t,true)).join('')||'<div class="empty-state">Nessun impegno aperto. Hai spazio per respirare.</div>';
  populateSelects();
  renderSuggestions();
  renderTrendChart()
}
function showPage(page){$$('.page').forEach(p=>p.classList.toggle('active',p.id===page));$$('.tab').forEach(t=>t.classList.toggle('active',t.dataset.page===page));window.scrollTo({top:0,behavior:'smooth'})}
function toast(message,undo){const el=$('#toast');el.replaceChildren(document.createTextNode(message));if(undo){const button=document.createElement('button');button.type='button';button.className='toast-undo';button.textContent='Annulla';button.addEventListener('click',()=>{el.classList.remove('show');undo()},{once:true});el.append(button)}el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),4000)}
function updateGradePreview(raw, preview=$('#gradePreview')) {
  if (!raw.trim()) {
    preview.className = 'grade-preview';
    preview.textContent = 'Colore del voto';
    return;
  }
  const value = parseGrade(raw);
  preview.className = 'grade-preview ' + (value===null ? '' : gradeTone(value));
  preview.textContent = value===null ? 'Inserisci un voto valido' :
    formatGrade(value)+' · '+(value>=8 ? 'Ottimo' : value>=6 ? 'Bene' :
      value>=5 ? 'Da rinforzare' : value>=4 ? 'Insufficiente' : 'Da recuperare');
}

$('#todayLabel').textContent=new Date().toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'});
$('#gradeForm').elements.date.value=localDate();$('#taskForm').elements.due.value=localDate();$('#gradeInput').innerHTML='<option value="">Scegli un voto</option>'+Array.from({length:37},(_,i)=>{const value=1+i*.25;return`<option value="${formatGrade(value)}">${formatGrade(value)}</option>`}).join('');
$$('[data-page]').forEach(button=>button.addEventListener('click',()=>showPage(button.dataset.page)));
$('#themeButton').addEventListener('click',()=>{data.settings.dark=!document.body.classList.contains('dark');data.settings.themeChosen=true;save()});
$('#quickAddGrade').addEventListener('click',()=>{$('#gradeForm').scrollIntoView({behavior:'smooth',block:'start'});$('#gradeInput').focus({preventScroll:true})});
function saveGradeChange(onSuccess) {
  save();
  onSuccess();
}

function submitGrade(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const fields = form.elements;
  const value = parseGrade(fields.grade.value);
  if (value===null) {
    toast('Inserisci un voto tra 1 e 10, ad esempio 7+ o 6½.');
    return;
  }
  const inline = form===inlineEdit?.form;
  const id = inline ? inlineEdit.grade.id : editingGradeId;
  const grade = {
    subject:fields.subject.value, value, date:fields.date.value,
    kind:fields.kind.value, note:fields.note.value.trim()
  };
  if (id!==null) {
    const existing = data.grades.find(item=>item.id===id);
    if (!existing) return;
    Object.assign(existing,grade);
    if (selectedSubjectFilter) selectedSubjectFilter = grade.subject;
  } else {
    data.grades.push({id:uid(), ...grade});
  }
  if (inline) closeGradeEditor();
  saveGradeChange(()=>{
    if (!inline && editingGradeId===id) finishGradeEdit();
    toast(id===null ? 'Voto aggiunto' : 'Voto aggiornato');
  });
}

function deleteGradeById(id) {
  const grades = data.grades;
  const index = grades.findIndex(g=>String(g.id)===id);
  if (index<0) return;
  const [removed] = grades.splice(index,1);
  if (inlineEdit?.grade===removed) closeGradeEditor();
  if (editingGradeId===removed.id) finishGradeEdit();
  const undo = ()=>{
    if (data.grades!==grades || grades.some(g=>g.id===removed.id)) return;
    grades.splice(index,0,removed);
    saveGradeChange(()=>toast('Voto ripristinato'));
  };
  saveGradeChange(()=>toast('Voto eliminato', undo));
}

$('#gradeForm').addEventListener('submit',submitGrade);
$('#cancelGradeEdit').addEventListener('click',()=>finishGradeEdit());
$('#gradeInput').addEventListener('change',event=>updateGradePreview(event.currentTarget.value));
$('#chartSubject').addEventListener('change',renderTrendChart);
$('#taskForm').addEventListener('submit',event=>{event.preventDefault();const form=event.currentTarget;data.tasks.push({id:uid(),title:form.elements.title.value.trim(),subject:form.elements.subject.value,due:form.elements.due.value,kind:form.elements.kind.value,difficulty:Number(form.elements.difficulty.value),status:'Da fare'});save();form.reset();form.elements.due.value=localDate();toast('Impegno aggiunto')});
$('#calculatorForm').addEventListener('submit',event=>{event.preventDefault();const f=event.currentTarget,subject=f.elements.subject.value,target=Number(f.elements.target.value),count=Number(f.elements.count.value),list=gradesFor(subject),current=average(list),required=(target*(list.length+count)-list.reduce((s,g)=>s+g.value,0))/count;const output=$('#calculatorResult');if(required>10)output.textContent=`Con ${count} ${count===1?'voto':'voti'} non basta: servirebbe una media di ${required.toFixed(2).replace('.',',')}, oltre il 10.`;else if(required<=1)output.textContent=`Hai già raggiunto la media obiettivo ${target.toFixed(1).replace('.',',')} con i voti attuali.`;else output.textContent=`Ti serve una media di ${required.toFixed(2).replace('.',',')} nei prossimi ${count} ${count===1?'voto':'voti'} per arrivare a ${target.toFixed(1).replace('.',',')}.`});
document.addEventListener('click',event=>{
  const target = event.target;
  if (target.closest('#clearGradeFilter')) {
    selectedSubjectFilter = null;
    renderGradeList();
    return;
  }
  const edit = target.closest('[data-edit-grade]');
  if (edit) {
    const grade = data.grades.find(g=>String(g.id)===edit.dataset.editGrade);
    if (!grade) return;
    if (edit.closest('#grades')) startGradeEdit(edit,grade);
    else editGradeFromHome(grade);
    return;
  }
  const delGrade = target.closest('[data-delete-grade]');
  if (delGrade) {
    deleteGradeById(delGrade.dataset.deleteGrade);
    return;
  }
  const toggleTask = target.closest('[data-toggle-task]');
  if (toggleTask) {
    const task = data.tasks.find(t=>t.id===toggleTask.dataset.toggleTask);
    if (task) {
      task.status = task.status==='Fatto' ? 'Da fare' : 'Fatto';
      save();
    }
    return;
  }
  const delTask = target.closest('[data-delete-task]');
  if (delTask && confirm('Eliminare questo impegno?')) {
    data.tasks = data.tasks.filter(t=>t.id!==delTask.dataset.deleteTask);
    save();
    toast('Impegno eliminato');
  }
});
document.addEventListener('change',event=>{if(event.target.matches('[data-status]')){const task=data.tasks.find(t=>t.id===event.target.dataset.status);if(task){task.status=event.target.value;save()}}});
$('#exportButton').addEventListener('click',()=>{const file=new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),...data},null,2)],{type:'application/json'}),url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=`quaderno-backup-${localDate()}.json`;a.click();URL.revokeObjectURL(url);toast('Backup esportato')});
$('#importFile').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{const parsed=JSON.parse(await file.text());if(!Array.isArray(parsed.grades)||!Array.isArray(parsed.tasks))throw new Error();if(!confirm('Importare questo backup? I dati attuali verranno sostituiti.'))return;data={grades:parsed.grades,tasks:parsed.tasks,settings:{dark:!!parsed.settings?.dark,themeChosen:!!parsed.settings?.themeChosen}};save();toast('Backup importato')}catch{toast('File non valido: scegli un backup Quaderno JSON.')}finally{event.target.value=''}});
$('#csvFile').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;const status=$('#csvStatus');try{const text=await file.text(),preview=csvRows(text),resultPreview=preview[0]?.join(', ')||'CSV vuoto';status.textContent=`Colonne lette: ${resultPreview}`;if(!confirm('Aggiungere al tuo archivio i voti e gli impegni riconosciuti nel CSV? I dati presenti non saranno sostituiti.'))return;const result=importCsv(text);status.textContent=`Importati ${result.addedGrades} voti e ${result.addedTasks} impegni${result.skipped?` · ${result.skipped} righe ignorate o già presenti`:''}.`;toast('CSV aggiunto')}catch(error){status.textContent=error.message||'Impossibile leggere questo CSV.';toast('CSV non importato')}finally{event.target.value=''}});
$('#csvExampleButton').addEventListener('click',()=>downloadFile('materia,voto,data,tipo,nota,titolo,scadenza,difficolta,stato\nMatematica,7+,2026-11-20,Scritto,Equazioni,,,,\nFisica,,,,,Verifica capitolo 3,2026-12-04,Impegnativa,Da fare\n','quaderno-esempio.csv','text/csv;charset=utf-8'));
$('#calendarExportButton').addEventListener('click',exportCalendar);
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
if(DEMO_MODE){document.body.classList.add('demo-mode');$('#demoBanner').hidden=false}
render();

function enableGradeSwipe() {
  const page = $('#grades');
  let drag = null;
  let suppressClick = false;

  function reset() {
    if (!drag) return;
    const {row, face, pointerId} = drag;
    drag = null;
    row.classList.remove('dragging','delete-ready');
    row.style.removeProperty('--swipe-x');
    if (face.hasPointerCapture(pointerId)) face.releasePointerCapture(pointerId);
  }

  document.addEventListener('pointerdown',event=>{
    if (drag) {
      reset();
      return;
    }
    suppressClick = false;
    if (!event.isPrimary || event.button!==0) return;
    const face = event.target.closest('.subject-grade-row, .grade-item');
    if (!face || !page.contains(face) || event.target.closest('.edit-button, .remove-button')) return;
    const row = face.closest('[data-swipe-grade]');
    if (!row) return;
    const width = row.clientWidth;
    face.setPointerCapture(event.pointerId);
    drag = {
      row, face, width, pointerId:event.pointerId, x:event.clientX, y:event.clientY,
      threshold:Math.max(72, Math.min(120,width/3)), active:false
    };
  });

  page.addEventListener('pointermove',event=>{
    if (!drag || drag.pointerId!==event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = Math.abs(event.clientY - drag.y);
    if (!drag.active && Math.max(Math.abs(dx),dy)<10) return;

    // Una volta riconosciuto uno scroll, non riattivare il gesto fino al rilascio.
    suppressClick = true;
    if (dx<=0 || dx<1.6*dy) {
      reset();
      return;
    }
    drag.active = true;
    drag.row.classList.add('dragging');
    drag.row.classList.toggle('delete-ready',dx>=drag.threshold);
    drag.row.style.setProperty('--swipe-x',Math.min(dx,drag.width)+'px');
  });

  page.addEventListener('pointerup',event=>{
    if (!drag || drag.pointerId!==event.pointerId) return;
    const {row, active, threshold, x, y} = drag;
    const dx = event.clientX-x;
    const dy = Math.abs(event.clientY-y);
    const remove = active && dx>=threshold && dx>=1.6*dy;
    reset();
    if (remove) deleteGradeById(row.dataset.swipeGrade);
  });

  page.addEventListener('pointercancel',event=>{
    if (drag?.pointerId===event.pointerId) reset();
  });
  document.addEventListener('lostpointercapture',event=>{
    if (drag?.pointerId===event.pointerId) reset();
  });
  window.addEventListener('blur',reset);

  // La riga della materia è anche un pulsante. Dopo un trascinamento ignora il clic.
  page.addEventListener('click',event=>{
    if (!suppressClick || !event.detail) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  },true);
}
enableGradeSwipe();
