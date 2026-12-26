/* Portail BPAC · Travaux T3 : Gantt simplifié (CdC PIL-05), en lecture seule.
   Construit à partir des colonnes existantes : début, échéance initiale et courante, avancement, statut, jalons, dépendances.
   Aucune saisie propre au Gantt : il se met à jour à chaque modification d'une mission ou d'un projet.
   La logique de calcul (plan) est pure et testable ; le rendu (html) ne fait que traduire le plan en HTML accessible. */
(function(){
 'use strict';
 const DAY=86400000,TZ='Europe/Paris';
 const MONTHS_SHORT=new Intl.DateTimeFormat('fr-FR',{month:'short',timeZone:TZ});
 const DATE_FR=new Intl.DateTimeFormat('fr-FR',{timeZone:TZ});
 const MONTH_PX=46;
 const MIN_SPAN_DAYS=60; /* une fenêtre plus courte rend les barres illisibles */
 const esc0=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const startOfMonth=d=>new Date(d.getFullYear(),d.getMonth(),1);
 const startOfNextMonth=d=>new Date(d.getFullYear(),d.getMonth()+1,1);
 const fr=d=>d?DATE_FR.format(d):'—';

 /* Fenêtre affichée : du premier mois au dernier mois couverts par les dates connues et par aujourd'hui. */
 function domain(rows,today){
  const ts=[today.getTime()];
  rows.forEach(r=>[r.start,r.end,r.initialEnd].forEach(d=>{if(d)ts.push(d.getTime());}));
  let from=startOfMonth(new Date(Math.min(...ts))),to=startOfNextMonth(new Date(Math.max(...ts)));
  while((to-from)/DAY<MIN_SPAN_DAYS)to=startOfNextMonth(to);
  return {from,to};
 }

 /* Plan : positions en pourcentage de la fenêtre, et nature de chaque barre.
    - début et échéance : barre pleine ;
    - échéance seule : marqueur d'échéance (début non renseigné) ;
    - début seul : barre ouverte jusqu'au bord droit (sans échéance) ;
    - aucune date : ligne listée comme « non planifiée ». */
 function plan(rows,today){
  const dated=rows.filter(r=>r.start||r.end);
  if(!dated.length)return {from:null,to:null,months:[],todayPct:null,rows:rows.map(r=>({...r,shape:'none'}))};
  const {from,to}=domain(dated,today),span=to-from,pct=d=>Math.max(0,Math.min(100,(d-from)/span*100));
  const months=[];for(let m=new Date(from);m<to;m=startOfNextMonth(m))months.push({label:MONTHS_SHORT.format(m).replace('.',''),year:m.getMonth()===0||!months.length?String(m.getFullYear()).slice(2):null,left:pct(m),width:pct(startOfNextMonth(m))-pct(m)});
  return {from,to,months,todayPct:pct(today),rows:rows.map(r=>{
   const out={...r};
   if(r.kind==='jalon'){out.shape=r.end?'jalon':'none';out.left=r.end?pct(r.end):0;return out;}
   if(r.start&&r.end&&r.end>=r.start){out.shape='bar';out.left=pct(r.start);out.width=Math.max(.6,pct(new Date(r.end.getTime()+DAY))-out.left);}
   else if(r.end){out.shape='due';out.left=pct(r.end);}
   else if(r.start){out.shape='open';out.left=pct(r.start);out.width=100-out.left;}
   else out.shape='none';
   /* Report d'échéance : trait entre l'échéance initiale et l'échéance courante. */
   if(r.initialEnd&&r.end&&r.end>r.initialEnd){out.slipLeft=pct(r.initialEnd);out.slipWidth=pct(r.end)-out.slipLeft;out.slipDays=Math.round((r.end-r.initialEnd)/DAY);}
   return out;
  })};
 }

 const STATE_LABEL={late:'en retard',done:'terminée',wait:'en attente ou suspendue',todo:'à engager',run:'en cours'};
 function describe(r){
  const parts=[];
  if(r.kind==='jalon')parts.push('Jalon au '+fr(r.end));
  else if(r.shape==='bar')parts.push('Du '+fr(r.start)+' au '+fr(r.end));
  else if(r.shape==='due')parts.push('Échéance au '+fr(r.end)+', début non renseigné');
  else if(r.shape==='open')parts.push('Depuis le '+fr(r.start)+', sans échéance');
  if(r.kind!=='jalon'&&typeof r.pct==='number')parts.push(r.pct+' % réalisés');
  if(r.state&&STATE_LABEL[r.state])parts.push(STATE_LABEL[r.state]);
  if(r.slipDays)parts.push('échéance reportée de '+r.slipDays+' jour(s)');
  (r.warnings||[]).forEach(w=>parts.push(w));
  return parts.join(', ');
 }

 function barHtml(r){
  const title=esc0(describe(r));
  const slip=r.slipWidth>0?`<span class="g-slip" style="left:${r.slipLeft}%;width:${r.slipWidth}%" aria-hidden="true"></span>`:'';
  if(r.shape==='jalon')return `<span class="g-jalon g-${r.state||'run'}" style="left:${r.left}%" role="img" aria-label="${title}" title="${title}"></span>`;
  if(r.shape==='due')return slip+`<span class="g-due g-${r.state}" style="left:${r.left}%" role="img" aria-label="${title}" title="${title}"></span>`;
  if(r.shape==='bar'||r.shape==='open'){
   const fill=typeof r.pct==='number'?`<span class="g-fill" style="width:${r.pct}%"></span>`:'';
   const txt=typeof r.pct==='number'&&r.kind!=='projet'&&r.width>=5?`<span class="g-txt">${r.pct} %</span>`:'';
   return slip+`<span class="g-bar g-${r.state} ${r.shape==='open'?'g-open':''} g-k-${r.kind}" style="left:${r.left}%;width:${r.width}%" role="img" aria-label="${title}" title="${title}">${fill}${txt}</span>`;
  }
  return `<span class="g-unplanned">Non planifiée : ni début ni échéance</span>`;
 }

 /* opts.labelAttr(row) renvoie l'attribut data-* qui ouvre la fiche (ex. data-pm-mission="12"). */
 function html(rows,opts){
  const o=opts||{},today=o.today||new Date(),p=plan(rows,today);
  if(!rows.length)return `<p class="empty">${esc0(o.empty||'Aucun élément à représenter.')}</p>`;
  if(!p.from)return `<p class="empty">Aucune date renseignée : renseignez le début et l’échéance des missions pour construire le Gantt.</p>`;
  const head=`<div class="g-row g-head" aria-hidden="true"><div class="g-label"></div><div class="g-track">${p.months.map(m=>`<span class="g-month" style="left:${m.left}%;width:${m.width}%">${esc0(m.label)}${m.year?` <small>${m.year}</small>`:''}</span>`).join('')}</div></div>`;
  const today_=`<span class="g-today" style="left:${p.todayPct}%" aria-hidden="true"></span>`;
  const body=p.rows.map(r=>{
   const attr=o.labelAttr?o.labelAttr(r):'';
   const label=attr?`<button type="button" class="linklike" ${attr}>${esc0(r.label)}</button>`:`<span>${esc0(r.label)}</span>`;
   const warn=(r.warnings||[]).length?`<span class="g-warn" role="img" aria-label="Alerte : ${esc0(r.warnings.join(' ; '))}" title="${esc0(r.warnings.join(' ; '))}">▲</span>`:'';
   return `<li class="g-row g-lv${r.level||0} g-k-${r.kind}"><div class="g-label"><div>${warn}${label}</div>${r.sub?`<small>${esc0(r.sub)}</small>`:''}</div><div class="g-track">${p.months.map(m=>`<span class="g-grid" style="left:${m.left}%"></span>`).join('')}${today_}${barHtml(r)}</div></li>`;
  }).join('');
  const legend=`<p class="g-legend"><span><i class="g-sw g-run"></i>En cours</span><span><i class="g-sw g-late"></i>En retard</span><span><i class="g-sw g-wait"></i>En attente ou suspendue</span><span><i class="g-sw g-todo"></i>À engager</span><span><i class="g-sw g-done"></i>Terminée</span><span><i class="g-sw-slip"></i>Report d’échéance</span><span><i class="g-sw-jalon"></i>Jalon</span><span><i class="g-sw-today"></i>Aujourd’hui (${fr(today)})</span></p>`;
  /* Largeur minimale par mois : au-delà, la zone défile et s'ouvre sur la date du jour. */
  return `<div class="gantt" style="--g-min:${Math.max(520,p.months.length*MONTH_PX)}px" data-today="${p.todayPct}" role="region" aria-label="${esc0(o.label||'Diagramme de Gantt')}" tabindex="0">${head}<ul class="g-body">${body}</ul></div>${legend}`;
 }

 /* Positionne le défilement horizontal pour que la date du jour reste visible (au tiers de la zone). */
 function scrollToToday(root){
  root.querySelectorAll('.gantt').forEach(g=>{const track=g.querySelector('.g-track');if(!track)return;const visible=g.clientWidth-track.offsetLeft;g.scrollLeft=Math.max(0,track.offsetWidth*Number(g.dataset.today)/100-visible/3);});
 }
 window.PortailGantt={plan,html,describe,scrollToToday};
})();
