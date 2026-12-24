// Fase 2 · Inviti. Il frammento del link non viene inviato al server nella URL.
window.quadernoFriends = (()=>{
  const el = id=>document.getElementById(id);
  const page = el('friends');
  let epoch = 0, busy = false, pending = '', offer = null, selected = null;
  let state = null, ready = false;
  let syncing = false, retryAt = 0;
  const expandedSubjects = new Set();
  const active = ()=>ready && page.classList.contains('active') &&
    !document.body.classList.contains('account-auth') && !document.hidden;

  function takeLink() {
    if (!location.hash.startsWith('#amici=')) return false;
    pending = new URLSearchParams(location.hash.slice(1)).get('amici') || '!';
    history.replaceState(history.state,'',location.pathname+location.search);
    return true;
  }
  takeLink();
  window.pendingInvite=()=>pending;
  window.addEventListener('hashchange',()=>{
    if (takeLink() && ready) showPage('friends');
  });

  async function api(endpoint, payload={}) {
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),15000);
    try {
      const response = await fetch('./api/friends/'+endpoint,{
        method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json','X-CSRF-Token':csrfToken},
        body:JSON.stringify(payload),signal:controller.signal
      });
      const result = await response.json().catch(()=>null);
      if (response.status===401) {
        window.dispatchEvent(new Event("quaderno-expired"));
        throw new Error(tr('Sessione scaduta. Accedi di nuovo.'));
      }
      if (!response.ok || !result) {
        throw new Error(result?.error || tr('Operazione non riuscita. Ricarica la pagina e riprova.'));
      }
      return result;
    } catch (error) {
      if (error.name==='AbortError' || error instanceof TypeError)
        throw Object.assign(new Error(tr('Connessione interrotta. Riprova per controllare lo stato aggiornato.')),{network:true});
      throw error;
    } finally { clearTimeout(timer) }
  }

  function notice(message, error=false) {
    el('friendNotice').textContent = tr(message);
    el('friendNotice').classList.toggle('friend-error',error);
    el('friendsRetry').hidden = !error;
    if (message && el('friendNotice').getBoundingClientRect().bottom<0)
      toast(message,error?'error':'success');
  }

  function lock(value) {
    busy = value;
    page.setAttribute('aria-busy',String(value));
    page.querySelectorAll('button,select').forEach(button=>button.disabled=value);
  }

  function reset() {
    epoch++;
    retryAt = 0;
    state = offer = null;
    lock(false);
    el('friendAccount').hidden = el('friendOffer').hidden = true;
    el('friendCode').value = el('friendURL').value = '';
    el('inviterName').textContent = el('offerText').textContent = '';
    el('friendResults').replaceChildren();
    el('friendDetail').replaceChildren();
    notice('');
  }

  async function run(work,keepForm=false) {
    if (busy || !active()) return;
    const token = epoch;
    lock(true);
    notice('');
    try {
      await work(()=>token===epoch && active());
    } catch (error) {
      if (token!==epoch) return;
      if (!keepForm) reset();
      if (!keepForm && error.network) retryAt = Date.now()+5000;
      notice(error.message,true);
      if (keepForm) el('friendsRetry').hidden = true;
    } finally {
      if (token===epoch) lock(false);
    }
  }

  function renderInvite() {
    const invite = state.invite;
    el('invitePrivacy').textContent = privacyText(state.level);
    el('friendCodeBox').hidden = el('friendRevoke').hidden = !invite;
    el('friendGenerate').textContent = invite ? tr('Rigenera') : tr('Genera codice');
    el('friendCode').value = invite ? invite.code.match(/.{4}/g).join('-') : '';
    el('friendURL').value = invite ? new URL('./#amici='+invite.code,location.href).href : '';
    el('friendExpiry').textContent = invite ? tr('Scade il ')+new Date(invite.expires*1000)
      .toLocaleString(locale,{dateStyle:'short',timeStyle:'short'}) : '';
    el('friendOffer').hidden = !offer;
    if (offer) {
      el('inviterName').textContent = offer.name;
      el('offerText').textContent = tr('Accettando diventerete amici. ')+privacyText(state.level);
    }
  }

  async function refresh(current) {
    const result = await api('list',{ref:selected});
    if (!current()) return;
    state = result;
    if (!result.detail) {
      selected = null;
      expandedSubjects.clear();
    }
    el('friendAccount').hidden = false;
    renderInvite();
    renderPrivacy();
    renderResults();
  }

  async function preview(current,code) {
    offer = null;
    el('friendOffer').hidden = true;
    const result = await api('invite',{action:'preview',code});
    if (!current()) return;
    pending = '';
    offer = result;
    renderInvite();
    el('friendOffer').scrollIntoView({block:'nearest'});
  }

  function load() {
    reset();
    run(async current=>{
      notice(tr('Aggiornamento in corso…'));
      await refresh(current);
      if (!current()) return;
      notice('');
      if (!state.friends.length) el('friendTools').open = true;
      if (pending) {
        const code = pending;
        pending = '';
        el('friendTools').open = true;
        el('friendRedeem').elements.code.value = code.slice(0,40);
        try { await preview(current,code) }
        catch (error) {
          if (current()) {
            notice(error.message,true);
            el('friendsRetry').hidden = true;
          }
        }
      }
    });
  }

  function change(endpoint,payload,message) {
    run(async current=>{
      await api(endpoint,payload);
      if (!current()) return;
      if (['accept','decline'].includes(payload.action)) {
        offer = null;
        el('friendRedeem').reset();
        el('friendTools').open = false;
      }
      await refresh(current);
      if (current()) notice(message);
    });
  }

  el('friendsRetry').onclick = load;
  el('friendRedeem').onsubmit = event=>{
    event.preventDefault();
    run(current=>preview(current,event.target.elements.code.value),true);
  };
  el('friendGenerate').onclick = ()=>{
    if (!state.invite || confirm(tr('Il vecchio codice smetterà di funzionare. Rigenerarlo?')))
      change('invite',{action:'generate'},tr('Invito pronto. Copia il codice o il link.'));
  };
  el('friendRevoke').onclick = ()=>change('invite',{action:'revoke'},tr('Invito revocato.'));
  el('friendAccept').onclick = ()=>change('invite',{action:'accept',code:offer.code},tr('Ora siete amici.'));
  el('friendDecline').onclick = ()=>change('invite',{action:'decline',code:offer.code},tr('Invito rifiutato.'));
  function removeFriend(friend) {
    if (confirm(tr('Rimuovere ')+friend.name+tr('? Il confronto non sarà più disponibile per entrambi.')))
      change('remove',{ref:friend.ref},tr('Amicizia rimossa.'));
  }
  async function copy(input) {
    try {
      await navigator.clipboard.writeText(input.value);
      toast(tr('Copiato'));
    } catch {
      input.focus();
      input.select();
      input.setSelectionRange(0,input.value.length);
      toast(tr('Seleziona Copia per copiare il testo.'));
    }
  }
  el('copyCode').onclick = ()=>copy(el('friendCode'));
  el('copyURL').onclick = ()=>copy(el('friendURL'));

  // Fase 3 · Solo una scelta salvata autorizza il server a condividere.
  function privacyText(level) {
    return {
      off:tr('I tuoi amici vedono solo il tuo nome utente.'),
      overall:tr('Condividi solo la tua media generale attuale.'),
      subjects:tr('Condividi la media generale e le medie per materia.'),
      grades:tr('Condividi medie e singoli voti con materia, data e indicazione fuori media. Note e tipo di prova restano privati.')
    }[level];
  }
  function renderPrivacy() {
    el('friendLevel').value = state.level;
    el('friendPrivacyHint').textContent = privacyText(state.level);
    el('friendStop').hidden = state.level==='off';
  }
  el('friendLevel').onchange = event=>{
    const level = event.target.value;
    el('friendPrivacyHint').textContent = (level===state.level?'':tr('Scelta da salvare. '))+privacyText(level);
  };
  el('friendPrivacy').onsubmit = event=>{
    event.preventDefault();
    change('privacy',{level:el('friendLevel').value},tr('Scelta salvata.'));
  };
  el('friendStop').onclick = ()=>change('privacy',{level:'off'},tr('Condivisione interrotta.'));

  // Fase 4 · Confronti. Il profilo personale usa le funzioni del registro.
  function personalResults() {
    const subjects = {};
    for (const subject of SUBJECTS) {
      const mean = average(gradesFor(subject));
      if (mean!==null) subjects[subject] = mean;
    }
    const values = Object.values(subjects);
    const overall = values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
    return {name:tr('Tu'),mine:true,overall,subjects,grades:data.grades};
  }
  const score = value=>value==null ? '—' : averageLabel(value);
  const signed = n=>(n>0?'+':'')+score(n);
  const cents = n=>Number(n.toFixed(2));
  function diff(a,b) {
    return a==null || b==null ? '—' : signed(cents(a)-cents(b));
  }
  const when = date=>new Date(date+'T12:00:00').toLocaleDateString(locale,
    {day:'2-digit',month:'2-digit',year:'2-digit'});

  function renderResults() {
    const box = el('friendResults'), panel = el('friendDetail');
    panel.replaceChildren();
    if (!state.friends.length) {
      box.innerHTML = '<div class="form-card"><h2>'+tr('Il tuo primo amico')+'</h2><p class="intro">'+tr('Invia un invito o inserisci il codice di un amico. Qui vedrai i vostri progressi.')+'</p></div>';
      return;
    }
    const me = personalResults();
    const people = [me,...state.friends].sort((a,b)=>
      (b.overall==null ? -1 : cents(b.overall)) - (a.overall==null ? -1 : cents(a.overall)));
    box.innerHTML = `<div class="section-heading"><h2>${tr('Classifica tra amici')}</h2></div>
      <p class="hint">${tr('La tua posizione è personale. Le medie uguali condividono il posto. Scegli un amico per confrontarvi.')}</p>`;
    let last = null, rank = 0;
    people.forEach((person,index)=>{
      const value = person.overall==null ? null : cents(person.overall);
      if (last!==value) rank = index+1;
      last = value;
      const row = document.createElement(person.mine?'div':'button');
      row.className = 'friend-line'+(person.mine?' friend-me':'');
      const status = person.overall===undefined ? tr('Dati privati') :
        person.overall===null ? tr('Senza media') : score(person.overall);
      row.innerHTML = `<span class="friend-rank">${value===null?'–':rank}</span>
        <strong>${escapeHtml(person.name)}</strong><span>${status}</span>`;
      if (!person.mine) {
        row.type = 'button';
        row.setAttribute('aria-controls','friendDetail');
        row.setAttribute('aria-expanded',String(person.ref===selected));
        row.insertAdjacentHTML('beforeend','<span aria-hidden="true">›</span>');
        row.onclick = ()=>run(async current=>{
          expandedSubjects.clear();
          selected = selected===person.ref ? null : person.ref;
          await refresh(current);
          if (!current()) return;
          if (selected) {
            panel.focus({preventScroll:true});
            panel.scrollIntoView({block:'start'});
          }
        });
      }
      box.append(row);
    });
    if (state.detail) renderDetail(panel,me,state.detail);
  }

  function renderDetail(panel, me, friend) {
    const name = escapeHtml(friend.name);
    const cell = (value, delta)=>{
      const tone = delta>0 ? 'higher' : delta<0 ? 'lower' : 'equal';
      return `<td><span class="comparison-value ${tone}">${value}</span></td>`;
    };
    const row = (label,a,b)=>{
      const delta = a==null || b==null ? 0 : cents(a)-cents(b);
      return `<tr><th scope="row">${label}</th>
        ${cell(score(a),delta)}${cell(score(b),-delta)}${cell(diff(a,b),delta)}</tr>`;
    };
    let html = `<h2>${english?'You and':'Tu e'} ${name}</h2>`;
    if (friend.overall===undefined) {
      html += '<p class="intro">'+tr('Per ora questo amico non condivide risultati.')+'</p>';
    } else {
      const subjects = friend.subjects && SUBJECTS.filter(s=>s in me.subjects || s in friend.subjects);
      html += `<table class="friend-table"><thead><tr><th>${english?'Average':'Media'}</th><th>${tr('Tu')}</th><th>${name}</th><th>${tr('Scarto')}</th></tr></thead>
        <tbody>${row(tr('Generale'),me.overall,friend.overall)}
        ${subjects ? subjects.map(s=>row(tr(s),me.subjects[s],friend.subjects[s])).join('') : ''}</tbody></table>
        <p class="hint">${english?'Difference = your average minus the average of':'Scarto = la tua media meno quella di'} ${name}. ${english?'A dash means no average is available.':'Il trattino indica che manca una media.'}</p>`;
      if (friend.overall===null) html += '<p class="intro">'+tr('Il tuo amico non ha ancora voti che fanno media.')+'</p>';
      if (!subjects) html += '<p class="intro">'+tr('È condivisa solo la media generale.')+'</p>';
      if (friend.grades) {
        html += trend(me,friend);
        html += '<h3>'+tr('Singoli voti')+'</h3><p class="hint">'+tr('Ogni colonna segue le proprie date. I voti fuori media sono esclusi dai calcoli.')+'</p>';
        const cards = SUBJECTS.map(s=>gradeColumns(s,me,friend)).join('');
        html += cards || '<p class="intro">'+tr('Ancora nessun voto da confrontare.')+'</p>';
      } else {
        html += '<p class="hint">'+tr('Il grafico richiede la condivisione dei singoli voti e delle date da parte del tuo amico.')+'</p>';
      }
    }
    panel.innerHTML = `<article class="form-card">${html}
      <button type="button" class="secondary-button">${tr('Rimuovi amico')}</button></article>`;
    panel.querySelector('button').onclick = ()=>removeFriend(friend);
    panel.querySelectorAll('.friend-subject').forEach(section=>{
      const subject = section.querySelector('summary').textContent;
      section.open = expandedSubjects.has(subject);
      section.ontoggle = ()=>{
        if (!section.isConnected) return;
        if (section.open) expandedSubjects.add(subject);
        else expandedSubjects.delete(subject);
      };
    });
  }

  function gradeColumns(subject, me, friend) {
    const lists = [me,friend].map(p=>p.grades.filter(g=>g.subject===subject)
      .sort((a,b)=>b.date.localeCompare(a.date)));
    if (!lists[0].length && !lists[1].length) return '';
    const columns = lists.map((grades,i)=>`<div><strong>${i?escapeHtml(friend.name):tr('Tu')}</strong>
      ${grades.map(g=>`<p><small>${when(g.date)}</small> <b>${formatGrade(g.value)}</b>
        ${g.countsTowardAverage===false?'<small>'+tr('Fuori media')+'</small>':''}</p>`).join('')||'<p>—</p>'}</div>`);
    return `<details class="friend-subject"><summary>${tr(subject)}</summary>
      <div class="friend-columns">${columns.join('')}</div></details>`;
  }

  // Per ogni giorno con voti ricalcoliamo la media delle medie per materia.
  function historyFor(person) {
    const totals = new Map(), days = new Map();
    const sorted = countedGrades(person.grades).sort((a,b)=>a.date.localeCompare(b.date));
    for (const grade of sorted) {
      const bucket = totals.get(grade.subject) || {sum:0,n:0};
      bucket.sum += grade.value;
      bucket.n++;
      totals.set(grade.subject,bucket);
      let sum = 0;
      for (const item of totals.values()) sum += item.sum/item.n;
      days.set(grade.date,sum/totals.size);
    }
    return days;
  }

  function trend(me,friend) {
    const series = [historyFor(me),historyFor(friend)];
    const dates = [...new Set(series.flatMap(days=>[...days.keys()]))].sort();
    const latest = [null,null], points = [];
    for (const date of dates) {
      series.forEach((days,i)=>{ if (days.has(date)) latest[i]=days.get(date) });
      if (latest.every(n=>n!==null)) points.push({date,time:Date.parse(date),values:[...latest]});
    }
    const heading = '<h3>'+tr('Andamento della media')+'</h3>';
    if (points.length<2)
      return heading+'<p class="intro">'+tr('Servono due date diverse da quando entrambi avete una media.')+'</p>';
    const first = points[0], last = points.at(-1);
    const values = points.flatMap(p=>p.values);
    const low = Math.max(1,Math.floor(Math.min(...values)-0.25));
    const high = Math.min(10,Math.ceil(Math.max(...values)+0.25));
    const x = p=>(32+266*(p.time-first.time)/(last.time-first.time)).toFixed(2);
    const y = n=>(14+108*(high-n)/(high-low)).toFixed(2);
    const axis = [low,(low+high)/2,high].map(n=>`<path d="M32 ${y(n)}H298"/>
      <text x="26" y="${y(n)}" dy="4" text-anchor="end">${String(n).replace('.',english?'.':',')}</text>`).join('');
    const lines = [0,1].map(i=>{
      const path = points.map((p,j)=>j?`H${x(p)}V${y(p.values[i])}`:`M${x(p)} ${y(p.values[i])}`).join('');
      return `<path class="friend-curve series-${i}" d="${path}"/>`;
    });
    const delta = [0,1].map(i=>cents(last.values[i])-cents(first.values[i]));
    const name = escapeHtml(friend.name);
    const caption = `${when(first.date)} – ${when(last.date)}`;
    return heading+`<p class="hint">${caption} · ${english?'change in points':'variazione in punti'}</p>
      <div class="friend-legend"><span class="series-0">${tr('Tu')} <b>${signed(delta[0])}</b></span>
        <span class="series-1">${name} <b>${signed(delta[1])}</b></span></div>
      <svg class="friend-chart" viewBox="0 0 310 150" role="img"
        aria-label="${tr('Media progressiva')} · ${caption}">
        ${axis}${lines.join('')}
        <text x="32" y="144">${when(first.date)}</text>
        <text x="298" y="144" text-anchor="end">${when(last.date)}</text>
      </svg>`;
  }

  // Fase 5 · Non conservare confronti nello sfondo o nella cache di navigazione.
  document.addEventListener('visibilitychange',()=>{
    if (!page.classList.contains('active')) return;
    if (document.hidden) {
      if (offer && !busy) pending = offer.code;
      reset();
    } else if (active()) load();
  });
  window.addEventListener('pagehide',()=>{
    ready = false;
    selected = null;
    expandedSubjects.clear();
    el('friendRedeem').reset();
    reset();
  });
  // Una richiesta alla volta, solo con Amici visibile. Ignora le risposte superate.
  async function syncNow() {
    if (!active() || busy || syncing || !navigator.onLine || Date.now()<retryAt) return;
    if (!state && !retryAt) return;
    const snapshot = state, token = epoch;
    syncing = true;
    try {
      const next = await api('list',{ref:selected});
      if (token!==epoch || busy || !active() || state!==snapshot) return;
      const changed = !snapshot || JSON.stringify(next.friends)!==JSON.stringify(snapshot.friends) ||
        JSON.stringify(next.detail)!==JSON.stringify(snapshot.detail);
      const privacyChanged = snapshot?.level!==next.level;
      const inviteChanged = JSON.stringify(snapshot?.invite)!==JSON.stringify(next.invite);
      state = next;
      retryAt = 0;
      if (!snapshot) {
        notice('');
        el('friendAccount').hidden = false;
      }
      if (!next.detail) {
        selected = null;
        expandedSubjects.clear();
      }
      if (changed) renderResults();
      if (privacyChanged) renderPrivacy();
      if (privacyChanged || inviteChanged) renderInvite();
    } catch (error) {
      if (token===epoch && !busy && state===snapshot) {
        reset();
        retryAt = Date.now()+5000;
        notice(error.message,true);
      }
    } finally {
      syncing = false;
    }
  }
  setInterval(syncNow,2000);
  window.addEventListener('online',()=>{
    if (!active()) return;
    if (!state) load();
    else syncNow();
  });
  window.addEventListener('focus',syncNow);

  return {
    pause(){ready=false;selected=null;expandedSubjects.clear();reset()},
    accountReady(){
      ready = true;
      if (pending) showPage('friends');
      else if (active()) load();
    },
    pageChanged(name){
      if (!ready) return; if (name==='friends') load();
      else {
        selected = null;
        expandedSubjects.clear();
        el('friendRedeem').reset();
        reset();
      }
    }
  };
})();