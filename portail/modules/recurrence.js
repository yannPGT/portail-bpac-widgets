/* Portail BPAC · Travaux T5 : missions récurrentes.
   Chaque occurrence est une mission à part entière, avec sa propre clôture. La clôture (terminée ou annulée) lance l'occurrence suivante.
   Le calendrier se calcule depuis la date d'ancrage de la série : le report d'une occurrence ne décale pas les suivantes. */
(function(){
 'use strict';
 const PERIODS={Hebdomadaire:{days:7},Mensuelle:{months:1},Trimestrielle:{months:3},Semestrielle:{months:6},Annuelle:{months:12}};
 const DAY=86400000,CLOSED=['Terminée','Annulée'];

 /* ---------- Logique pure (dates au format AAAA-MM-JJ, calculées en UTC) ---------- */
 const isoDay=v=>{if(v===null||v===undefined||v==='')return '';if(typeof v==='number')return new Date(v*1000).toISOString().slice(0,10);return String(v).slice(0,10);};
 const toUtc=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10));
 const iso=t=>new Date(t).toISOString().slice(0,10);
 function addPeriods(anchor,period,n){
  const p=PERIODS[period],t=toUtc(anchor);
  if(p.days)return iso(t+n*p.days*DAY);
  const d=new Date(t),y=d.getUTCFullYear(),m=d.getUTCMonth()+n*p.months,last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
  return iso(Date.UTC(y,m,Math.min(d.getUTCDate(),last)));
 }
 /* Première date de la série strictement postérieure à l'échéance initiale de l'occurrence close. */
 function nextDates(m){
  const due=isoDay(m.EcheanceInitiale)||isoDay(m.EcheanceCourante),anchor=isoDay(m.SerieAncre)||due;
  if(!PERIODS[m.Recurrence]||!due)return null;
  let n=1,end=addPeriods(anchor,m.Recurrence,n);
  while(end<=due)end=addPeriods(anchor,m.Recurrence,++n);
  const limit=isoDay(m.RecurrenceFin);if(limit&&end>limit)return null;
  const start=isoDay(m.DateDebut);
  return {end,start:start&&start<=due?iso(toUtc(end)-(toUtc(due)-toUtc(start))):''};
 }
 const laterExists=(m,all)=>{const due=isoDay(m.EcheanceInitiale);return all.some(x=>x.SerieUID===m.SerieUID&&x.UID!==m.UID&&isoDay(x.EcheanceInitiale)>due);};
 const needsNext=(m,all)=>!!m.SerieUID&&CLOSED.includes(m.Statut)&&!!nextDates(m)&&!laterExists(m,all);

 /* ---------- Intégration ---------- */
 const T=()=>window.PortailTravaux,H=()=>T().helpers,S=()=>T().state,E=()=>window.PortailEdition;
 /* La récurrence reste masquée tant que les colonnes n'existent pas dans Grist. */
 const available=()=>!live||S().pm.Missions.some(m=>'Recurrence' in m);
 const canLaunch=m=>available()&&needsNext(m,S().pm.Missions)&&(H().canM(m)||H().isChef());
 const COPIED=['ProjetUID','Intitule','ResponsableUID','EntitePiloteUID','Priorite','Visibilite','Contexte','Attendus','Origine','SuperviseurUID','ValideurUID','Recurrence','SerieUID','ActionUID'];

 async function launch(id){
  const rows=await E().freshAll('Missions'),m=rows.find(r=>r.id===id);
  if(!m||!needsNext(m,rows))return false;
  const d=nextDates(m),now=E().nowIso(),uid=E().stamp('MIS:');
  const fields=Object.fromEntries(COPIED.filter(k=>k!=='ActionUID'||'ActionUID' in m).map(k=>[k,m[k]??'']));
  Object.assign(fields,{UID:uid,Statut:'À engager',Avancement:0,MotifAttente:'',Resultat:'',CreeLe:now,ModifieLe:now,Version:1,
   DateDebut:E().dateOut(d.start),EcheanceInitiale:E().dateOut(d.end),EcheanceCourante:E().dateOut(d.end),
   SerieAncre:E().dateOut(isoDay(m.SerieAncre)||isoDay(m.EcheanceInitiale)),RecurrenceFin:E().dateOut(isoDay(m.RecurrenceFin))});
  const taches=window.PortailTaches.reconduites(m.Taches);if(taches)fields.Taches=taches;
  try{await E().write([['AddRecord','Missions',null,fields],E().journal('Missions',uid,0,'Occurrence suivante lancée',{Precedente:m.UID,Echeance:d.end})]);}
  catch(e){say('Occurrence suivante non créée : '+(e.message||e)+'. Un profil habilité peut la lancer depuis la mission close.');return false;}
  await copyCollaborators(m.UID,uid);
  say((live?'':'Simulation : ')+'Occurrence suivante lancée, échéance au '+H().dFr(d.end)+'.');render();return true;
 }
 /* Écriture séparée : les droits sur la nouvelle mission ne sont calculés qu'après sa création. */
 async function copyCollaborators(from,to){
  const list=S().pm.MissionsAcces.filter(a=>a.MissionUID===from&&!a.CourrielInvite&&!a.DateFin);
  if(!list.length)return;
  try{await E().write(list.map(a=>['AddRecord','MissionsAcces',null,{UID:E().stamp('MA:'),MissionUID:to,EntiteUID:a.EntiteUID||'',PersonneUID:a.PersonneUID||'',CourrielInvite:'',Droit:a.Droit,DateFin:null,AjouteLe:E().nowIso()}]));}
  catch(e){say('Occurrence créée, mais collaborateurs non repris : '+(e.message||e));}
 }
 /* À appeler après toute écriture susceptible d'avoir clos la mission. */
 async function afterClose(id){const m=S().pm.Missions.find(x=>x.id===id);if(m&&available()&&needsNext(m,S().pm.Missions))await launch(id);}

 const tagHtml=m=>PERIODS[m.Recurrence]?' '+H().tag(m.Recurrence,'tag-none'):'';
 function panel(m){
  if(!available()||!m.SerieUID)return '';
  const h=H(),others=S().pm.Missions.filter(x=>x.SerieUID===m.SerieUID&&x.id!==m.id).sort((a,b)=>isoDay(b.EcheanceInitiale).localeCompare(isoDay(a.EcheanceInitiale)));
  const next=nextDates(m),limit=isoDay(m.RecurrenceFin);
  const intro=!PERIODS[m.Recurrence]?'Récurrence arrêtée : aucune nouvelle occurrence ne sera lancée.':`Périodicité <strong>${esc(m.Recurrence.toLowerCase())}</strong>${limit?' jusqu’au '+h.dFr(limit):''}. ${h.closed(m)?'':next?'La clôture lancera l’occurrence au '+h.dFr(next.end)+'.':'Dernière occurrence de la série.'}`;
  const button=canLaunch(m)?`<button type="button" class="btn-s" data-rec="${m.id}">Lancer l’occurrence suivante</button>`:'';
  const list=others.length?`<ul class="plist">${others.map(x=>`<li><button type="button" class="linklike" data-rec-open="${x.id}">Échéance du ${h.dFr(x.EcheanceInitiale)}</button> · ${esc(x.Statut)}</li>`).join('')}</ul>`:'';
  return `<section class="panel"><h3><span>Récurrence</span>${button?`<span class="h3-actions">${button}</span>`:''}</h3><p>${intro}</p>${list}</section>`;
 }
 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-rec]'),o=ev.target.closest('[data-rec-open]');
  if(b){b.disabled=true;return launch(Number(b.dataset.rec));}
  if(o){S().sel={t:'M',id:Number(o.dataset.recOpen)};tab='missions';render();}
 });

 window.PortailRecurrence={PERIODS,addPeriods,nextDates,needsNext,available,canLaunch,launch,afterClose,panel,tag:tagHtml};
})();
