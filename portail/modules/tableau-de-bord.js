/* Portail BPAC · tableau de bord de l'accueil : indicateurs à gauche, travail au centre, réalisations et plan d'action à droite,
   selon le périmètre choisi (personne, service, bureau). Graphiques en HTML/SVG sans bibliothèque, palette DSFR exclusive. */
(function(){
 'use strict';
 const T=window.PortailTravaux,H=T.helpers,S=T.state,X=window.PortailEchanges;
 const BAR_ORDER=['À engager','En cours','En attente interne','En attente externe','Suspendue','Terminée','Annulée'];
 const pct=(a,b)=>b?Math.round(100*a/b):0;
 const go=(fn)=>()=>{fn();render();};
 const kpi=(n,l,s,cls,act)=>`<button type="button" class="kpi ${cls||''}" data-dash="${act}"><span class="n">${n}</span><span class="l">${esc(l)}</span>${s?`<span class="s">${esc(s)}</span>`:''}</button>`;
 function annuaireBlock(){
  const c=C.coverage(data),ents=data.Entites.filter(e=>C.active(e)),fresh=ents.filter(e=>!C.stale(e.ConfirmeLe,days())).length;
  const ps=data.Personnes.filter(p=>C.active(p)),complete=ps.filter(p=>p.Nom&&p.Fonction&&C.addresses(p.Courriel).length).length;
  const meter=(t,n,d)=>`<div class="meter"><span>${esc(t)}</span><b>${n} / ${d}</b><div class="track"><span class="fill" style="width:${pct(n,d)}%"></span></div></div>`;
  return `<div class="meters">${meter('Territoires avec un contact',c.person,c.expected)}${meter('Territoires avec un courriel',c.email,c.expected)}${meter('Services confirmés à jour',fresh,ents.length)}${meter('Fiches complètes',complete,ps.length)}</div>`;
 }
 const openLink=m=>`<button class="linklike" data-pm-open="${m.id}">${esc(m.Intitule)}</button>`;
 const empty=t=>`<p class="empty">${esc(t)}</p>`;
 const meUid=()=>S.me.uid;
 const retardsDe=p=>H.missionsDe(p).filter(H.retard).length;
 /* Barre d'avancement d'un projet ; extra = ligne complémentaire (rôle, responsable…). */
 const prog=(p,extra)=>{const a=H.avancement(p),r=retardsDe(p);return `<div class="prog"><div class="t"><button class="linklike" data-pm-projet-travaux="${p.id}">${esc(p.Titre)}</button>${r?H.tag(r+' en retard','tag-late'):''}</div><span class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${a.pct}" aria-label="Avancement de ${esc(p.Titre)}"><span class="fill" style="width:${a.pct}%"></span></span><b>${a.pct}&nbsp;%</b><small>${a.done} sur ${H.pl(a.total,'mission terminée','missions terminées')} · ${extra}</small></div>`;};

 /* Périmètre de la page : il commande les indicateurs, le travail affiché, les réalisations et le plan d'action. */
 const BUREAU='E:DGSCGC:BPAC',MAX_LIGNES=5,SOUS_7_JOURS=7*86400000;
 const vue={perimetre:'moi'};
 const monEntite=()=>{const o=H.meOpt();return (o.perm&&o.perm.entUid)||[...H.myEntites()][0]||'';};
 const aUnService=()=>{const e=monEntite();return !!e&&e!==BUREAU;};
 const perimetres=()=>[...(meUid()?[['moi','Mon travail']]:[]),...(meUid()&&aUnService()?[['service','Mon service']]:[]),['tous','Mon bureau']];
 const perimetre=()=>{const l=perimetres();return l.some(x=>x[0]===vue.perimetre)?vue.perimetre:l[0][0];};
 const dansM=p=>p==='moi'?H.isMineM:p==='service'?H.inService:()=>true;
 const dansP=p=>p==='moi'?H.isMineP:p==='service'?H.inService:()=>true;
 const proche=m=>{const e=H.toDate(m.EcheanceCourante);return !!e&&!H.closed(m)&&!H.retard(m)&&e<=new Date(H.today().getTime()+SOUS_7_JOURS);};
 const situation=m=>H.retard(m)?{rang:0,motif:'En retard',cls:'tag-late'}:X.bloquee(m)?{rang:0.5,motif:'Bloquée',cls:'tag-wait'}:proche(m)?{rang:1,motif:'Sous 7 jours',cls:'tag-run'}:H.sansEch(m)?{rang:2,motif:'Échéance à fixer',cls:'tag-none'}:{rang:3,motif:m.Statut,cls:''};

 /* Travail de la personne : d'un côté ce qui attend sa décision (avis, validation), de l'autre ses missions ouvertes. */
 function aTraiter(){
  const decisions=[],missions=[];
  S.pm.Missions.forEach(m=>{
   if(m.ResponsableUID===meUid()&&window.PortailRecurrence.canLaunch(m))return decisions.push({o:m,rang:0,motif:'Occurrence suivante à lancer',cls:'tag-run'});
   if(H.closed(m))return;
   /* Un même travail peut appeler plusieurs décisions : chacune a sa ligne. */
   const avis=window.PortailAvis.pending(m),l=[avis&&avis.rang===0&&avis,window.PortailValidation.pending(m),X.pending(m)].filter(Boolean);
   if(!l.length&&avis)l.push(avis);
   if(l.length)return decisions.push(...l.map(d=>({o:m,rang:0,...d})));
   if(!H.isMineM(m))return;
   const s=situation(m),resp=m.ResponsableUID===meUid(),r=window.PortailTaches.rappel(m),urgente=r&&r.alerte&&r.alerte.rang<s.rang?r.alerte:{};
   missions.push({o:m,...s,...(s.rang===3&&/^En attente/.test(m.Statut)&&resp?{motif:'À relancer',cls:'tag-wait'}:{}),...urgente,note:[resp?'':H.rolesDe(m,meUid()).join(', '),r?r.note:''].filter(Boolean).join(' · ')});
  });
  S.pm.Projets.forEach(p=>{[X,window.PortailValidation,window.PortailAvis].map(x=>x.pending(p)).filter(Boolean).forEach(v=>decisions.push({o:p,rang:0,...v,note:'Projet'}));});
  const tri=(a,b)=>a.rang-b.rang||H.compact(a.o,b.o);
  return {decisions:decisions.sort(tri),missions:missions.sort(tri)};
 }
 const ligne=({o,motif,cls,echeance,note})=>{
  const projet=o.Titre!==undefined,p=!projet&&H.byUid('Projets',o.ProjetUID),d=echeance||o.EcheanceCourante;
  return `<li><span class="t">${projet?`<button class="linklike" data-pm-fiche-projet="${o.id}">${esc(o.Titre)}</button>`:openLink(o)}</span><span class="d">${d?H.dFr(d):''}</span><span class="m">${H.tag(motif,cls)}${!projet&&cls!=='tag-late'&&H.retard(o)?H.tag('En retard','tag-late'):''} ${[note,p?p.Titre:projet?'':'Mission ponctuelle'].filter(Boolean).map(esc).join(' · ')}</span></li>`;};
 const liste=l=>`<ul class="mine">${l.slice(0,MAX_LIGNES).map(ligne).join('')}</ul>`;
 const toutVoir=(n,t)=>n>MAX_LIGNES?`<button type="button" class="linklike tout" data-dash="ouvertes">${t} (${n})</button>`:'';
 function blocTravail(p){
  if(p==='moi'){
   const {decisions,missions}=aTraiter();
   const abs=window.PortailConges.accueil();
   return panel('h-dec',{titre:'Décisions attendues',n:decisions.length,html:decisions.length?`<ul class="mine">${decisions.map(ligne).join('')}</ul>`:empty('Aucun avis, arbitrage ni validation en attente de votre part.')})
    +(abs&&abs.n?panel('h-abs',{titre:'Congés et absences',n:abs.n,html:abs.html}):'')
    +panel('h-mis',{titre:'Mes missions',n:missions.length,html:missions.length?liste(missions)+toutVoir(missions.length,'Voir toutes mes missions'):empty('Aucune autre mission ouverte.')});
  }
  const l=S.pm.Missions.filter(m=>!H.closed(m)&&dansM(p)(m)).map(m=>({o:m,...situation(m),note:H.personne(m.ResponsableUID)})).sort((a,b)=>a.rang-b.rang||H.compact(a.o,b.o));
  return (p==='tous'&&H.isChef()?panel('h-chef',{titre:'Situation par service',html:chefferie()}):'')
   +panel('h-mis',{titre:'Missions à suivre',n:l.length,html:l.length?liste(l)+toutVoir(l.length,'Voir toutes les missions'):empty('Aucune mission ouverte.')});
 }
 function blocProjets(p){
  const l=S.pm.Projets.filter(x=>x.Statut==='En cours'&&dansP(p)(x));
  return l.length?panel('h-prj',{titre:p==='moi'?'Mes projets':'Projets en cours',n:l.length,html:`<div class="projets">${l.map(x=>prog(x,x.ResponsableUID===meUid()?'vous pilotez':esc(H.personne(x.ResponsableUID)))).join('')}</div>`}):'';
 }
 const RAYON=42,TOUR=2*Math.PI*RAYON;
 const anneau=(v,titre)=>`<svg class="anneau" viewBox="0 0 100 100" role="img" aria-label="${esc(titre)} : ${v} %"><circle cx="50" cy="50" r="${RAYON}" class="fond"/>${v?`<circle cx="50" cy="50" r="${RAYON}" class="part" stroke-dasharray="${TOUR*v/100} ${TOUR}" transform="rotate(-90 50 50)"/>`:''}<text x="50" y="51" text-anchor="middle" dominant-baseline="middle">${v} %</text></svg>`;
 function blocRealise(missions){
  const annee=H.today().getFullYear(),b=window.PortailSuivi.bilanAnnuel(missions,annee,S.pm.Historique);
  const closes=`<p class="closes"><strong>${b.closes}</strong> ${H.pl(b.closes,'mission clôturée','missions clôturées').replace(/^\d+ /,'')} en ${annee}</p>`;
  return panel('h-real',{titre:`Réalisation ${annee}`,html:(b.prevues?`<div class="taux">${anneau(pct(b.faites,b.prevues),'Missions à échéance '+annee+' terminées')}<p><strong>${b.faites}</strong> sur ${b.prevues}<br>à échéance ${annee}</p></div>`:empty('Aucune mission à échéance '+annee+'.'))+closes});
 }
 function blocPlan(p){
  const ent=p==='tous'?BUREAU:monEntite()||BUREAU,r=window.PortailPlan.resume(ent);
  if(!r)return panel('h-plan',{titre:'Plan d’action',html:empty('Aucun plan d’action enregistré.')});
  const repli=ent!==BUREAU&&r.entite===BUREAU;
  return panel('h-plan',{titre:'Plan d’action',html:`<div class="taux">${anneau(r.pct,'Réalisation du plan d’action')}<p><strong>${r.entite===BUREAU?'Bureau':esc(nomCourt(r.entite))}</strong><br>${esc(r.periode)}</p></div>
   ${repli?'<p class="muted">Votre service n’a pas encore de plan.</p>':''}<ul class="lo">${r.lignes.map(x=>`<li><span>${esc(x.titre)}</span><b>${x.pct}&nbsp;%</b><span class="track" aria-hidden="true"><span class="fill" style="width:${x.pct}%"></span></span></li>`).join('')}</ul><button type="button" class="linklike tout" data-plan="${esc(r.entite)}|${esc(r.periode)}">Ouvrir le plan</button>`});
 }
 const nomCourt=u=>{const e=(fullData.Entites||[]).find(x=>x.UID===u);return e?e.Sigle||e.Libelle:H.entite(u);};
 function chefferie(){
  const P=S.pm.Projets,M=S.pm.Missions,uids=[...new Set([...P,...M].map(x=>x.EntitePiloteUID).filter(Boolean))];
  const rows=uids.map(u=>{const open=M.filter(m=>m.EntitePiloteUID===u&&!H.closed(m));return {u,np:P.filter(p=>p.EntitePiloteUID===u).length,open:open.length,late:open.filter(H.retard).length,none:open.filter(H.sansEch).length};}).sort((a,b)=>b.late-a.late||b.open-a.open);
  const lien=(u,t,vue,n,cls)=>n?`<button class="linklike num" data-svc="${esc(u)}|${t}|${vue}">${cls?H.tag(String(n),cls):n}</button>`:'<span class="muted">0</span>';
  return `<table class="rtable rows"><caption class="sr">Situation par service</caption><thead><tr><th>Service</th><th>Projets</th><th>Missions ouvertes</th><th>En retard</th><th>Sans échéance</th></tr></thead><tbody>${rows.map(x=>`<tr><td><strong>${esc(nomService(x.u))}</strong></td><td>${lien(x.u,'projets','',x.np)}</td><td>${lien(x.u,'missions','ouvertes',x.open)}</td><td>${lien(x.u,'missions','retard',x.late,'tag-late')}</td><td>${lien(x.u,'missions','sans',x.none)}</td></tr>`).join('')}</tbody></table>`;
 }
 const nomService=u=>{const e=(fullData.Entites||[]).find(x=>x.UID===u);return e?(e.Sigle&&e.Sigle!==e.Libelle?e.Sigle+' · ':'')+e.Libelle:H.entite(u);};
 const panel=(id,b)=>`<section class="panel" aria-labelledby="${id}"><h3 id="${id}">${b.titre}${b.n?` <small>${b.n}</small>`:''}</h3>${b.html}</section>`;
 function view(){
  if(!T.ensure())return;
  const p=perimetre(),P=S.pm.Projets.filter(dansP(p)),M=S.pm.Missions.filter(dansM(p)),open=M.filter(m=>!H.closed(m)),late=M.filter(H.retard),none=M.filter(H.sansEch),bientot=open.filter(proche).length;
  const pEnCours=P.filter(x=>x.Statut==='En cours');
  const nat=typeof isNational==='function'&&isNational(),anomalies=nat?(fullData.Entites||[]).filter(e=>e.Cycle||e.ControleOrganisation).length:0;
  const me=S.me,qui=me.options[0],who=me.options.length>1?`<label class="who">Voir en tant que<select id="me-select">${me.options.map(o=>`<option value="${esc(o.uid)}" ${o.uid===me.uid?'selected':''}>${esc(o.label)}${o.profil?' · '+esc(o.profil):''}</option>`).join('')}</select></label>`:'';
  $('#view').innerHTML=`<div class="page-head"><div><h2>Tableau de bord</h2><p>${H.today().toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',dateStyle:'full'})}${!who&&qui?' · '+esc(qui.label):''}</p></div>${who}${me.uid?'<button type="button" class="secondary push" data-situation>Point de situation</button>':''}${H.canCreate()?`<button type="button" class="${me.uid?'':'push'}" data-ed="new-mission">+ Nouvelle mission</button>`:''}</div>
  ${S.error?`<div class="notice" role="alert">${esc(S.error)}</div>`:''}${me.error?`<div class="notice" role="status">${esc(me.error)}</div>`:''}${anomalies?`<div class="notice" id="org-indicator"><strong>${anomalies}</strong> entité(s) présentent une anomalie d’organisation : consulter l’onglet Annuaire, rubrique Organisation.</div>`:''}
  <div class="accueil">
   <div class="kpis" role="group" aria-label="Indicateurs">${kpi(pEnCours.length,H.pl(pEnCours.length,'Projet en cours','Projets en cours').replace(/^\d+ /,''),P.length>pEnCours.length?'sur '+P.length:'','','projets')}${kpi(open.length,H.pl(open.length,'Mission ouverte','Missions ouvertes').replace(/^\d+ /,''),bientot?'dont '+bientot+' sous 7 jours':'','','ouvertes')}${kpi(late.length,'En retard','',late.length?'kpi-late':'kpi-none','retard')}${kpi(none.length,'Sans échéance','','kpi-none','sans')}</div>
   <div class="centre">${perimetres().length>1?`<div class="seg perimetre" role="group" aria-label="Périmètre affiché">${perimetres().map(([v,t])=>`<button type="button" data-perimetre="${v}" aria-pressed="${v===p}">${t}</button>`).join('')}</div>`:''}
    ${blocTravail(p)}${blocProjets(p)}</div>
   <div class="cote">${blocRealise(M)}${blocPlan(p)}</div>
  </div>
  <details class="panel repli"><summary>Annuaire</summary>${annuaireBlock()}<button type="button" class="linklike tout" data-dash="annuaire">Ouvrir l’annuaire</button></details>`;
  document.querySelectorAll('[data-perimetre]').forEach(b=>b.onclick=()=>{vue.perimetre=b.dataset.perimetre;render();document.querySelector(`[data-perimetre="${vue.perimetre}"]`)?.focus({preventScroll:true});});
  document.querySelectorAll('[data-plan]').forEach(b=>b.onclick=go(()=>{const [entite,periode]=b.dataset.plan.split('|');Object.assign(window.PortailPlan.api.view,{entite,periode});S.sel=null;tab='plan';}));
  document.querySelectorAll('[data-dash]').forEach(b=>b.onclick=go(()=>{const a=b.dataset.dash;S.sel=null;T.reset();
   if(a==='projets'){tab='projets';S.p.scope=p;S.p.statut='En cours';S.p.service='';}
   else if(a==='annuaire'){tab='directory';}
   else{tab='missions';S.m.scope=p;S.m.statut='';S.m.projet='';S.m.service='';S.m.vue=a;}}));
  document.querySelectorAll('[data-svc]').forEach(b=>b.onclick=go(()=>{const [u,t,vue]=b.dataset.svc.split('|');S.sel=null;T.reset();tab=t;S.m.service=S.p.service=u;S.m.vue=vue||'ouvertes';}));
  document.querySelectorAll('[data-pm-projet-travaux]').forEach(b=>b.onclick=go(()=>{const p=S.pm.Projets.find(x=>x.id===Number(b.dataset.pmProjetTravaux));S.sel={t:'P',id:p.id};tab='projets';}));
  document.querySelectorAll('[data-pm-open]').forEach(b=>b.onclick=go(()=>{S.sel={t:'M',id:Number(b.dataset.pmOpen)};tab='missions';}));
  document.querySelectorAll('[data-pm-fiche-projet]').forEach(b=>b.onclick=go(()=>{S.sel={t:'P',id:Number(b.dataset.pmFicheProjet)};tab='projets';}));
  const sel=$('#me-select');if(sel)sel.onchange=ev=>{S.me.uid=ev.target.value;render();};
 }
 window.PortailDashboard={perimetre,perimetres,dansM,dansP,view,aTraiter};
})();
