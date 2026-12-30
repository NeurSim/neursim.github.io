(() => {
  'use strict';
  const c=window.NEURSIM||{}, $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  function safe(url) {try { const v=new URL(url); return v.protocol==='https:'&&!v.username&&!v.password?v.href:''; }catch(e){return ''}}
  function link(href,text,cl='inline'){
    const a=document.createElement('a');a.href=href;a.className=cl;a.textContent=text;return a
  }
  // Keep the names and links usable when an image is pending or fails to load.
  all('.portrait[data-person]').forEach(frame=>{
    const custom=c.portraitFiles?.[frame.dataset.person];
    const current=frame.querySelector('img');
    if(current){
      current.addEventListener('error',()=>current.remove(),{once:true});
      if(current.complete&&!current.naturalWidth)current.remove();
    }
    if(typeof custom!=='string'||!/^[-_a-z0-9][-_a-z0-9. ]*\.(png|jpe?g|webp|avif)$/i.test(custom))return;
    const replacement=new Image();
    replacement.alt='Portrait of '+frame.nextElementSibling.textContent.replace('↗','').trim();
    replacement.decoding='async';
    replacement.onload=()=>frame.replaceChildren(replacement);
    replacement.src='assets/portraits/'+encodeURIComponent(custom);
  });
  // Let the browser place the initial URL fragment before enabling animated navigation.
  const enableNavigation=()=>requestAnimationFrame(()=>document.documentElement.classList.add('nav-ready'));
  if(document.readyState==='complete')enableNavigation();
  else window.addEventListener('pageshow',enableNavigation,{once:true});
  const menu=$('#menu'), nav=$('#nav');
  const collapse = matchMedia('(max-width:1050px)');
  function toggle(open) {
    if (!menu || !nav) return;
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.textContent=open?'×':'☰';
  }
  if (menu && nav) {
    const expanded=()=>nav.classList.contains('open');
    menu.addEventListener('click',e=>{
      toggle(!expanded());
      if(expanded() && e.detail===0) {
        const items=Array.from(nav.querySelectorAll('a')).filter(a=>a.getClientRects().length);
        (items.find(a=>a.hasAttribute('aria-current'))||items[0])?.focus({preventScroll:true});
      }
    });
    document.addEventListener('click',e=>{
      if(expanded() && !menu.contains(e.target)) toggle(false);
    });
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape' && expanded()){toggle(false);menu.focus({preventScroll:true})}
    });
    document.addEventListener('focusin',e=>{
      if(expanded() && !nav.contains(e.target) && !menu.contains(e.target)) toggle(false);
    });
    collapse.addEventListener?.('change',()=>toggle(false));
    window.addEventListener('pageshow',()=>toggle(false));
  }
  const tabs=all('nav a[href^="#"]');
  if(tabs.length){
    const navItems=tabs.map(a=>[a,$(a.hash)]).filter(x=>x[1]);
    let nextFrame=0;
    const paint=()=>{
      nextFrame=0;
      const line=Math.max(90,Math.min(innerHeight*.25,165));
      const atEnd=window.scrollY>0&&Math.ceil(window.scrollY+innerHeight)>=document.documentElement.scrollHeight-1;
      const current=atEnd ? navItems[navItems.length-1] : navItems.filter(([a,s])=>s.getBoundingClientRect().top<=line).pop();
      for(const [a] of navItems){
        if(current?.[0]===a)a.setAttribute('aria-current','location');
        else a.removeAttribute('aria-current');
      }
    };
    const schedule=()=>{if(!nextFrame)nextFrame=requestAnimationFrame(paint)};
    addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);paint();
  }
  if(/^2027-06-2[01]$/.test(c.workshopDay)){
    all('[data-date]').forEach(el=>el.textContent=el.closest('.date-list')?'Jun '+c.workshopDay.slice(-2):'June '+c.workshopDay.slice(-2)+', 2027');
    all('[data-room]').forEach(el=>el.textContent=[c.room,c.slot==='morning'?'Morning session':c.slot==='afternoon'?'Afternoon session':''].filter(Boolean).join(' · '));
  }
  if(c.showNusLogo===false) all('[data-nus]').forEach(a=>{a.textContent='NUS School of Computing';a.classList.add('out')});
  else all('[data-nus] img').forEach(img=>{img.src=img.dataset.src});
  if(!c.workshopDay&&c.room)all('[data-room]').forEach(el=>el.textContent=c.room);
  const fixed=['morning','afternoon'].includes(c.slot);
  if($('#program-rows')){
    const render=s=>{
      all('[data-clock]').forEach(el=>{
        el.textContent=el.dataset.clock.replace(/\d\d(?=:)/g,h=>String(Number(h)+(s==='afternoon'?5:0)).padStart(2,'0'))
      });
      const times=s==='morning'?'08:00–12:50':'13:00–17:50';
      $('#slotnote').textContent=fixed?times+' PDT (Seattle) · Talk titles and order are provisional.':times+' PDT (Seattle) · Times and talk titles are provisional.';
    };
    render(fixed?c.slot:'morning');
  }
// Only official challenge links go into the live resource and standings controls.
  if ($('#entry-dates, .guide-body')) {
    const keys=['build','observe','act'];
    const plannedOpen=Date.parse('2027-02-01T12:00:00Z');
    const label=k=>k[0].toUpperCase()+k.slice(1);
    const elem=(type,cls,message)=>{
      const node=document.createElement(type);
      if(cls)node.className=cls;
      if(message)node.textContent=message;
      return node;
    };
    const aoe=(end,short=false)=>{
      // Configured cutoffs are exclusive. Display the final included minute in UTC-12.
      const t=new Date(end-43260000);
      const date=t.toLocaleDateString('en-US',{timeZone:'UTC',month:short?'short':'long',day:'numeric',...(short?{}:{year:'numeric'})});
      return {date,time:t.toISOString().slice(11,16)+'\u00a0AoE'};
    };
    const groupCutoffs=(sets)=>{
      const groups=new Map();
      for(const item of sets){
        if(!groups.has(item.end))groups.set(item.end,[]);
        groups.get(item.end).push(item);
      }
      return groups;
    };
    const dateFilter=$('#dates-filter'), calendar=$('#entry-dates');
    const groupNames={all:'All dates',poster:'Posters',challenge:'Challenges'};
    let mode='all';

    function filterDates(next) {
      mode=next;
      let count=0;
      for(const row of calendar.rows) {
        const group=row.dataset.sessionType;
        row.hidden=mode!=='all' && group!=='both' && group!==mode;
        if(group==='both' && row.classList.contains('deadline')) {
          row.querySelector('td div').firstChild.nodeValue=mode==='poster'?'Poster abstracts due ':
            mode==='challenge'?row.dataset.challenges:row.dataset.combined;
        }
        if(!row.hidden)count++;
      }
      for(const t of dateFilter.querySelectorAll('button')) {
        t.setAttribute('aria-pressed',String(t.dataset.group===mode));
      }
      $('#dates-status').textContent=groupNames[mode]+', '+count+' dates shown';
    }
    if(dateFilter && calendar) {
      dateFilter.addEventListener('click',event=>{
        const trigger=event.target.closest('button[data-group]');
        if(trigger)filterDates(trigger.dataset.group);
      });
      for(const a of all('a[href="#dates"]')) {
        a.addEventListener('click',()=>filterDates(a.closest('#challenges')?'challenge':a.closest('#posters')?'poster':'all'));
      }
    }

    // Sort by the calendar day in AoE. No parsing of localized text.
    function fillCalendar(poster,blocks,now) {
      const meeting=$('#meeting-date');
      if(/^2027-06-2[01]$/.test(c.workshopDay)) {
        meeting.textContent='Jun '+c.workshopDay.slice(-2);
        meeting.closest('tr').dataset.day=c.workshopDay;
      }
      const open=Date.parse(c.posterOpen);
      if(Number.isFinite(open)) {
        const opens=calendar.querySelector('tr[data-session-type="poster"]:not(.deadline) time');
        const d=new Date(open-43200000);
        opens.dateTime=d.toISOString().slice(0,10);
        opens.textContent=d.toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
      }
      if(Number.isFinite(poster)) {
        const {date,time}=aoe(poster);
        $('.deadline20 b').textContent=date;
        $('.deadline20 span').textContent=now>=poster?'Poster submissions closed':time+' · Planned deadline';
      }
      calendar.querySelectorAll('tr.deadline').forEach(row=>row.remove());
      for(const [end,items] of groupCutoffs([{end:poster,name:'Posters'},...blocks])) {
        const row=elem('tr','deadline');
        const ps=items.some(t=>t.name==='Posters');
        const cs=items.filter(t=>t.name!=='Posters');
        row.dataset.sessionType=ps?(cs.length?'both':'poster'):'challenge';
        const track=cs.map(t=>t.name==='Challenges'?'challenge':t.name).join(' and ');
        const what=(ps?'Poster abstracts':'')+(track?(ps?' and final ':'Final ')+track+' entries':'')+' due ';
        const th=elem('th'), td=elem('td'), content=elem('div',null,what);
        th.scope='row';
        row.dataset.combined=what;
        row.dataset.challenges='Final '+track+' entries due ';
        row.classList.toggle('is-past',now>=end);
        if(Number.isFinite(end)) {
          const {date,time}=aoe(end,true);
          const stamp=elem('time',null,date);
          stamp.dateTime=new Date(end-43260000).toISOString().slice(0,10);
          th.append(stamp);
          content.append(elem('span',null,time+' (UTC−12)'));
        } else th.textContent='TBD';
        td.append(content);
        row.append(th,td);
        calendar.append(row);
      }
      const key=row=>row.dataset.day||row.querySelector('time')?.dateTime||'9999-12-31';
      const ordered=Array.from(calendar.rows).sort((a,b)=>key(a).localeCompare(key(b)));
      calendar.append(...ordered);
      dateFilter.hidden=false;
      filterDates(mode);
    }

    function renderDates(now,tracks) {
      const poster=Date.parse(c.posterClose);
      const unified=new Set(tracks.map(t=>t.end)).size===1;
      const blocks=unified?[{end:tracks[0].end,name:'Challenges'}]:tracks;
      const expired=tracks.every(t=>t.closed);
      const groups=[...groupCutoffs(blocks)].sort((a,b)=>a[0]-b[0]);
      const deadline=groups.map(([end,items])=>{
        const names=unified?'':items.map(item=>item.name).join(' and ')+' · ';
        if(!Number.isFinite(end))return names+'Date to be confirmed';
        const {date,time}=aoe(end);
        return names+date+' at '+time;
      }).join('  /  ');
      const guide=$('[data-guide-deadline]');
      if(guide)guide.textContent=expired?'Submissions closed':(unified?'Planned deadline · ':'')+deadline;
      const row=$('.date-list .due-row');
      if(row) {
        row.classList.toggle('is-past',expired);
        if(unified && Number.isFinite(tracks[0].end)) {
          const {date,time}=aoe(tracks[0].end,true);
          row.querySelector('dt').textContent=date;
          row.querySelector('[data-rule-deadline]').textContent='Final entries due at '+time+' (UTC−12)';
        } else {
          row.querySelector('dt').textContent='Final entries';
          row.querySelector('[data-rule-deadline]').textContent=deadline;
        }
      }
      if(calendar)fillCalendar(poster,blocks,now);
    }
    function materials(t){
      return [['Challenge data',safe(t.cfg.data)],['Starter kit',safe(t.cfg.kit)]]
        .filter(([,url])=>url).map(([name,url])=>{
          const a=link(url,name+' ↗','out');
          a.setAttribute('aria-label',t.name+' '+name.toLowerCase());
          return a;
        });
    }
    function renderTracks(tracks,now){
      const released=tracks.some(t=>safe(t.cfg.data)||safe(t.cfg.kit));
      const official=$('#official-links');
      if(official){
        const rows=[];
        for(const t of tracks){
          const links=materials(t);
          if(!links.length)continue;
          const row=elem('div','published-track');
          row.append(elem('b',null,t.name),...links);
          rows.push(row);
        }
        official.replaceChildren(...(released?rows:[elem('p',null,'Official data splits and starter kits are not yet available.')]));
      }
      // Only the guide contains the comparison table. Dates never enable a service.
      const state=$('#standings-state');
      const heading=$('#entry-heading');
      if(!state||!heading)return;
      const closed=tracks.every(t=>t.closed);
      const hasBoard=tracks.some(t=>!t.paused&&t.board);
      const hasSubmit=tracks.some(t=>!t.paused&&t.submit);
      const hasUpdates=tracks.some(t=>t.paused||t.cfg.notice||(!closed&&t.closed));
      const showActions=hasBoard||hasSubmit||hasUpdates;
      heading.hidden=!showActions;
      heading.textContent=hasSubmit?(hasBoard?'Entries & results':'Submissions'):hasBoard?'Leaderboards':'Status';
      heading.closest('table').classList.toggle('has-entries',showActions);
      state.textContent=closed?(hasBoard?'Only verified results qualify for prizes.':'Results are pending verification.'):
        hasSubmit?'Submit up to 10 entries per track and select one for the final ranking.':
        hasBoard||hasUpdates?'Each track opens independently.':
        now<plannedOpen?'Leaderboards are scheduled to open on February 1, 2027.':
        'Submission and leaderboard links will appear here as each track opens.';
      for(const t of tracks){
        const area=$('[data-official="'+t.key+'"]');
        if(area){
          const links=materials(t);
          area.hidden=!links.length;
          area.querySelector('.resources').replaceChildren(...links);
        }
        const actions=$('[data-board="'+t.key+'"]');
        if(!actions)continue;
        actions.hidden=!showActions;
        if(!showActions){actions.replaceChildren();continue}
        const parts=[];
        if(t.paused)parts.push(elem('span','track-state','Track paused'));
        else{
          for(const [url,name] of [[t.board,'View standings'],[t.submit,'Submit entry']]){
            if(!url)continue;
            const a=link(url,name+' ↗','board-action');
            a.setAttribute('aria-label',name+' · '+t.name);
            parts.push(a);
          }
          if(!t.board&&!t.submit&&!t.cfg.notice)parts.push(elem('span','track-state',t.closed?'Results pending':'Not open yet'));
          if(!closed&&t.closed&&t.board)parts.push(elem('span','track-state','Submissions closed'));
        }
        if(t.cfg.notice)parts.push(elem('p','track-notice',t.cfg.notice));
        actions.replaceChildren(...parts);
      }
    }
    let wake,previous;
    function updateCompetition(){
      clearTimeout(wake);
      const now=Date.now();
      const tracks=keys.map(key=>{
        const cfg=c.tracks?.[key]||{},end=Date.parse(cfg.close||c.challengeClose);
        const closed=now>=end,paused=!!cfg.paused;
        return {key,cfg,end,closed,paused,name:label(key),board:safe(cfg.board)||safe(c.commonBoard),
          submit:closed?'':safe(cfg.submit)||safe(c.commonSubmit)};
      });
      const boundaries=[Date.parse(c.posterClose), ...tracks.map(t=>t.end),plannedOpen];
      const phase=boundaries.map(t=>now>=t).join();
      if(previous!==phase){renderDates(now,tracks);renderTracks(tracks,now);previous=phase}
      const next=Math.min(...boundaries.filter(t=>t>now));
      if(Number.isFinite(next))wake=setTimeout(updateCompetition,Math.min(next-now+20,2147483647));
    }
    updateCompetition();
    window.addEventListener('pageshow',updateCompetition);
    document.addEventListener('visibilitychange',updateCompetition);
  }
  // The public form and the email backup are independent. A draft is never posted by this page.
  const form=$('#poster-form'), entry=$('[data-poster-cta]');
  if(!form&&!entry)return;
  const opens=Date.parse(c.posterOpen), closes=Date.parse(c.posterClose);
  const responseUrl=safe(c.posterFormUrl);
  const isForms=/^https:\/\/forms\.(?:cloud\.microsoft|office\.com)\/(?:r\/[a-zA-Z0-9_-]+|Pages\/ResponsePage\.aspx\?id=[a-zA-Z0-9_-]+)$/i.test(responseUrl);
  function phase(){
    const now=Date.now();
    if(!(opens<closes)||now<opens)return 'preview';
    if(now>=closes)return 'closed';
    return isForms?'open':'email';
  }
  const previewText='Microsoft Forms opens January 1, 2027 (AoE). No sign-in required.';
  const online=$('#poster-online'), mail=$('#poster-mail'), draft=$('#draft');
  const abs=$('#abstract'), send=$('#send'), result=$('#result'), ready=$('#email-draft');
  const emailText=$('#email-body'), copyMessage=$('#copy-message');
  const recipient=mail?.textContent.trim();
  const mailBase='mailto:'+recipient+'?subject='+encodeURIComponent('[NeurSim 2027] Poster submission');
  const names=['title','authors','presenter','email','abstract','url'];
  const labels=['Poster title','Authors and affiliations (one per line)','Presenting author','Contact email','Abstract (200–300 words in English)','Paper or project link (optional)'];
  function emailBody(filled){
    const rows=labels.map((label,i)=>label+'\r\n'+(filled?form.elements[names[i]].value.trim().replace(/\r?\n/g,'\r\n'):''));
    rows.push('Author consent'+(filled?'':' (type "I agree" to confirm)')+'\r\n'+$('#consent').nextElementSibling.textContent);
    return rows.join('\r\n\r\n');
  }
  function clearDraftResult(){
    ready.hidden=true;
    result.textContent=copyMessage.textContent=emailText.value='';
  }
  let last='', timer;
  function render(){
    const state=phase(), preview=state==='preview', closed=state==='closed';
    clearTimeout(timer);
    const boundary=preview?opens:closes;
    if(boundary>Date.now())timer=setTimeout(render,Math.min(boundary-Date.now()+5,2147483647));
    if(state===last)return;
    if(entry){
      entry.textContent=preview?'Preview poster form ↗':closed?'Submission details ↗':'Submit a poster ↗';
      const note=$('#intake-pending');
      note.hidden=!closed;
      note.textContent=closed?'Poster submissions have closed.':'';
    }
    if(form){
      const byMail=state==='email';
      if(!last)draft.open=preview||byMail;
      $('[data-preview-flag]').hidden=!preview;
      $('#submission-heading').textContent=closed?'Submissions closed':byMail?'Submit by email':'How to submit';
      $('#form-status').textContent={
        preview:previewText,open:'No sign-in required. Submit once per poster.',
        email:'Microsoft Forms is unavailable. Please submit by email.',
        closed:'For corrections or withdrawals, contact the organizers with your poster title and presenting author.'
      }[state];
      online.hidden=state!=='open';
      if(!online.hidden)online.href=responseUrl;else online.removeAttribute('href');
      $('#email-option').hidden=closed;
      $('#email-instructions').textContent=byMail?'Send the details below to':preview?
        'If you can’t access the form during the submission window, email your poster details to':
        'If the form won’t open, email the same details to';
      mail.href=preview||closed?'mailto:'+recipient:mailBase+'&body='+encodeURIComponent(emailBody(false));
      $('#draft-heading').textContent=preview?'Preview the submission fields':'Prepare an email submission';
      $('#draft-hint').textContent=preview?'Check a draft here before submissions open. It stays in this tab.':
        'Use this draft to check the word count and prepare a message. You’ll send it from your own mailbox.';
      draft.hidden=closed;
      $('#fields').disabled=closed;
      send.textContent=preview?'Check draft':'Prepare email';
      if(last&&last!==state)clearDraftResult();
    }
    last=state;
  }
  render();
  document.addEventListener('visibilitychange',render);
  window.addEventListener('pageshow',render);
  if(!form)return;
  function validate(){
    const count=abs.value.trim().split(/\s+/).filter(Boolean).length;
    $('#count').textContent=count+(count===1?' word':' words');
    abs.setCustomValidity(count<200||count>300?'Enter an abstract of 200–300 words.':'');
    for(const name of ['title','authors','presenter']) {
      const item=form.elements[name];item.setCustomValidity(item.value.trim()?'':'Please provide this information.');
    }
    const email=form.elements.email;
    email.setCustomValidity(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())?'':'Enter a complete email address.');
    const url=form.elements.url;
    url.setCustomValidity(!url.value.trim()||safe(url.value)?'':'Enter a valid HTTPS address.');
  }
  form.addEventListener('input',()=>{clearDraftResult();validate()});
  form.addEventListener('submit',e=>{
    e.preventDefault();
    render();
    if(phase()==='closed')return;
    validate();
    if(!form.checkValidity()){form.reportValidity();return}
    if(phase()==='preview'){
      result.textContent='Draft checks passed. Nothing has been submitted. Keep a copy before leaving this page.';
    }else{
      // Long abstracts can be truncated by email clients. Keep the full text available to copy.
      emailText.value=emailBody(true);
      ready.hidden=false;
      const compose=link(mailBase,'open your email app','');
      result.replaceChildren('Copy the text below, ',compose,' and paste it into a message to '+recipient+'. Send it from your mailbox.');
    }
    result.focus();
  });
  $('#copy-email').addEventListener('click',async()=>{
    if(ready.hidden||!emailText.value)return;
    try{
      await navigator.clipboard.writeText(emailText.value);
      copyMessage.textContent='Copied. Paste the text into your email and send it.';
    }catch{
      emailText.focus();emailText.select();
      copyMessage.textContent='Copy the selected text and paste it into your email.';
    }
  });
  validate();
})();
