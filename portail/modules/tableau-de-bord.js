/* Portail BPAC · tableau de bord de l'accueil : indicateurs sur les missions et projets lisibles, remplissage de l'annuaire,
   missions en cours de la personne. Graphiques en HTML/SVG sans bibliothèque, palette DSFR exclusive. */
(function(){
 'use strict';
 const T=window.PortailTravaux,H=T.helpers,S=T.state;
 const BAR_ORDER=['À engager','En cours','En attente interne','En attente externe','Suspendue','Terminée','Annulée'];
 const pct=(a,b)=>b?Math.round(100*a/b):0;
 const go=(fn)=>()=>{fn();render();};
 const kpi=(n,l,s,cls,act)=>`<button type="button" class="kpi ${cls||''}" data-dash="${act}"><span class="n">${n}</span><span class="l">${esc(l)}</span><span class="s">${esc(s)}</span></button>`;
 function annuaireBlock(){
  const c=C.coverage(data),ents=data.Entites.filter(e=>C.active(e)),fresh=ents.filter(e=>!C.stale(e.ConfirmeLe,days())).length;
  const ps=data.Personnes.filter(p=>C.active(p)),complete=ps.filter(p=>p.Nom&&p.Fonction&&C.addresses(p.Courriel).length).length;
  const a=pct(c.person,c.expected),R=52,L=2*Math.PI*R,meter=(t,n,d,alt)=>`<div class="meter"><div style="display:flex;justify-content:space-between"><span>${esc(t)}</span><b>${n} / ${d}</b></div><div class="track"><span class="fill ${alt||''}" style="width:${pct(n,d)}%"></span></div></div>`;
  return `<div class="donut"><svg viewBox="0 0 132 132" role="img" aria-label="${a} % des territoires attendus ont une personne active"><circle class="ring" cx="66" cy="66" r="${R}"/><circle class="arc" cx="66" cy="66" r="${R}" stroke-dasharray="${(L*a/100).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 66 66)"/><text x="66" y="64" text-anchor="middle" font-size="26" font-weight="700">${a}&nbsp;%</text><text x="66" y="84" text-anchor="middle" font-size="11">couverture</text></svg>
  <div class="meters">${meter('Territoires avec une personne active',c.person,c.expected)}${meter('Territoires avec un courriel utilisable',c.email,c.expected)}${meter('Services confirmés à jour',fresh,ents.length,'alt')}${meter('Fiches personnes complètes',complete,ps.length,'alt')}</div></div>`;
 }
 const mini=a=>`<div class="mini-prog" title="${a.done} sur ${a.total} mission(s) terminée(s)"><span class="track"><span class="fill" style="width:${a.pct}%"></span></span><b>${a.pct}&nbsp;%</b></div>`;
 const openLink=m=>`<button class="linklike" data-pm-open="${m.id}">${esc(m.Intitule)}</button>`;
 const empty=t=>`<p class="empty">${esc(t)}</p>`;
 const meUid=()=>S.me.uid;
 const noMe=()=>empty(S.me.error||'Aucune personne associée à votre compte.');
 const retardsDe=p=>H.missionsDe(p).filter(H.retard).length;
 /* Barre d'avancement d'un projet ; extra = ligne complémentaire (rôle, responsable…). */
 const prog=(p,extra)=>{const a=H.avancement(p),r=retardsDe(p);return `<div class="prog"><div class="t"><button class="linklike" data-pm-projet-travaux="${p.id}">${esc(p.Titre)}</button>${r?H.tag(r+' en retard','tag-late'):''}</div><span class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${a.pct}" aria-label="Avancement de ${esc(p.Titre)}"><span class="fill" style="width:${a.pct}%"></span></span><b>${a.pct}&nbsp;%</b><small>${a.done} mission(s) terminée(s) sur ${a.total} · ${extra}</small></div>`;};

 /* À traiter : rendus en attente d'action (retards, échéances proches, attentes) puis autres missions ouvertes de la personne.
    Les actions, décisions et validations (lots 2 et 3) s'ajouteront ici sans changer la présentation. */
 function aTraiter(){
  const horizon=new Date(H.today().getTime()+7*86400000),items=[];
  S.pm.Missions.filter(m=>!H.closed(m)&&H.isMineM(m)).forEach(m=>{
   const e=H.toDate(m.EcheanceCourante),resp=m.ResponsableUID===meUid();
   let o;
   if(H.retard(m))o={rang:0,motif:'Rendu en retard',cls:'tag-late'};
   else if(resp&&e&&e<=horizon)o={rang:1,motif:'À rendre sous 7 jours',cls:'tag-run'};
   else if(resp&&H.sansEch(m))o={rang:2,motif:'Échéance à fixer',cls:'tag-none'};
   else if(resp&&m.Statut==='En attente interne')o={rang:3,motif:'Relance interne à assurer',cls:'tag-wait'};
   else if(resp&&m.Statut==='En attente externe')o={rang:3,motif:'Retour externe à relancer',cls:'tag-wait'};
   else if(resp&&m.Statut==='À engager')o={rang:4,motif:'À engager',cls:''};
   else o={rang:5,motif:resp?'En cours':'Votre rôle : '+H.rolesDe(m,meUid()).join(', '),cls:''};
   const v=window.PortailValidation.pending(m);if(v)o={rang:0,...v};
   items.push({m,...o});
  });
  S.pm.Missions.filter(m=>m.ResponsableUID===meUid()&&window.PortailRecurrence.canLaunch(m)).forEach(m=>items.push({m,rang:0,motif:'Occurrence suivante à lancer',cls:'tag-run'}));
  return items.sort((a,b)=>a.rang-b.rang||H.compact(a.m,b.m));
 }
 function statutsPerso(items){
  const n=s=>items.filter(i=>i.m.Statut===s).length,list=BAR_ORDER.filter(s=>n(s)&&!['Terminée','Annulée'].includes(s));
  const done=S.pm.Missions.filter(m=>H.isMineM(m)&&m.Statut==='Terminée').length;
  return `<div class="statuts" role="group" aria-label="Répartition par statut">${list.map(s=>`<div class="stat-chip"><b>${n(s)}</b><span>${esc(s)}</span></div>`).join('')}${done?`<div class="stat-chip zero"><b>${done}</b><span>Terminée(s)</span></div>`:''}</div>`;
 }
 function blocATraiter(){
  if(!meUid())return {titre:'À traiter',html:noMe()};
  const items=aTraiter(),urg=items.filter(i=>i.rang<=4).length;
  const projets=S.pm.Projets.map(p=>({p,v:window.PortailValidation.pending(p)})).filter(x=>x.v);
  const listeProjets=projets.length?`<ul class="mine">${projets.map(({p,v})=>`<li><span class="t"><button class="linklike" data-pm-fiche-projet="${p.id}">${esc(p.Titre)}</button></span><span class="m">${H.tag(v.motif,v.cls)} Projet</span></li>`).join('')}</ul>`:'';
  if(!items.length)return {titre:'À traiter',html:listeProjets||empty('Aucune mission en cours ne vous est confiée.')};
  return {titre:`À traiter (${items.length})`,actions:H.canCreate()?'<button type="button" class="secondary" data-ed="new-mission">+ Nouvelle mission</button>':'',sous:urg?urg+' en attente d’action':'rien d’urgent',html:statutsPerso(items)+listeProjets+`<ul class="mine">${items.map(({m,motif,cls})=>{const p=H.byUid('Projets',m.ProjetUID);return `<li class="${cls==='tag-late'?'is-late':''}"><span class="t">${openLink(m)}</span><span>${H.dFr(m.EcheanceCourante)}</span><span class="m">${H.tag(motif,cls)} ${esc(H.ref(m,'M'))}${p?' · '+esc(p.Titre):''}</span></li>`;}).join('')}</ul>`};
 }
 function blocMesProjets(){
  if(!meUid())return {titre:'Mes projets',html:noMe()};
  const pilote=S.pm.Projets.filter(p=>p.ResponsableUID===meUid()&&p.Statut==='En cours');
  const concours=S.pm.Projets.filter(p=>p.ResponsableUID!==meUid()&&H.missionsDe(p).some(H.isMineM));
  const sec=(t,l,f)=>l.length?`<h4>${t} <small>${l.length}</small></h4>${l.map(f).join('')}`:'';
  const html=sec('Je pilote',pilote,p=>prog(p,'Responsable : vous'))+sec('Je concours par une mission',concours,p=>prog(p,`Responsable : ${esc(H.personne(p.ResponsableUID))} · vos missions : ${H.missionsDe(p).filter(H.isMineM).length}`));
  return {titre:`Mes projets (${pilote.length+concours.length})`,html:html||empty('Vous ne pilotez ni ne concourez à aucun projet en cours.')};
 }
 function blocService(){
  if(!meUid())return {titre:'Projets de mon service',html:noMe()};
  const ps=S.pm.Projets.filter(H.inService);
  return {titre:`Projets de mon service (${ps.length})`,sous:'avancement et responsables',html:(ps.length?ps.map(p=>prog(p,`Responsable : <strong>${esc(H.personne(p.ResponsableUID))}</strong>`)).join('')+'<p class="resume">Un clic sur un projet ouvre l’onglet Travaux avec ses missions.</p>':empty('Aucun projet piloté par votre service.'))};
 }
 function chefferie(){
  const P=S.pm.Projets,M=S.pm.Missions,uids=[...new Set([...P,...M].map(x=>x.EntitePiloteUID).filter(Boolean))];
  const rows=uids.map(u=>{const open=M.filter(m=>m.EntitePiloteUID===u&&!H.closed(m));return {u,np:P.filter(p=>p.EntitePiloteUID===u).length,open:open.length,late:open.filter(H.retard).length,none:open.filter(H.sansEch).length};}).sort((a,b)=>b.late-a.late||b.open-a.open);
  return `<table class="rtable"><caption class="sr">Situation par service</caption><thead><tr><th>Service</th><th>Projets</th><th>Missions ouvertes</th><th>En retard</th><th>Sans échéance</th><th>Détail</th></tr></thead><tbody>${rows.map(x=>`<tr><td><strong>${esc(H.entite(x.u))}</strong></td><td>${x.np}</td><td>${x.open}</td><td>${x.late?H.tag(String(x.late),'tag-late'):'0'}</td><td>${x.none}</td><td><button class="linklike" data-svc="${esc(x.u)}|missions">Missions →</button> · <button class="linklike" data-svc="${esc(x.u)}|projets">Projets →</button></td></tr>`).join('')}</tbody></table><p class="resume">La liste complète des projets et des missions, avec service et responsable, est dans l’onglet Travaux.</p>`;
 }
 const panel=(cls,id,b)=>`<section class="panel ${cls}" aria-labelledby="${id}"><h3 id="${id}"><span>${b.titre}${b.sous?` <small>${esc(b.sous)}</small>`:''}</span>${b.actions||''}</h3>${b.html}</section>`;
 function view(){
  if(!T.ensure())return;
  const P=S.pm.Projets,M=S.pm.Missions,open=M.filter(m=>!H.closed(m)),late=M.filter(H.retard),none=M.filter(H.sansEch),chef=H.isChef();
  const pEnCours=P.filter(p=>p.Statut==='En cours');
  const nat=typeof isNational==='function'&&isNational(),anomalies=nat?(fullData.Entites||[]).filter(e=>e.Cycle||e.ControleOrganisation).length:0;
  const me=S.me,who=me.options.length>1?`<label class="who">Compte simulé (propriétaire) :<select id="me-select">${me.options.map(o=>`<option value="${esc(o.uid)}" ${o.uid===me.uid?'selected':''}>${esc(o.label)}${o.profil?' · '+esc(o.profil):''}</option>`).join('')}</select></label>`:(me.options[0]?`<span class="who">${esc(me.options[0].label)}${me.options[0].profil?' · '+esc(me.options[0].profil):''}</span>`:'');
  const scope=chef?'ensemble des projets et missions du BPAC':'projets et missions que votre profil peut lire';
  $('#view').innerHTML=`<div class="page-head"><div><h2>Tableau de bord</h2><p>${chef?'Vue de la chefferie : ':'Périmètre : '}${scope}, au ${H.today().toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long'})}.</p></div>${who}</div>
  ${S.error?`<div class="notice" role="alert">${esc(S.error)}</div>`:''}${anomalies?`<div class="notice" id="org-indicator"><strong>${anomalies}</strong> entité(s) présentent une anomalie d’organisation : consulter l’onglet Annuaire, rubrique Organisation.</div>`:''}
  <div class="kpis">${kpi(pEnCours.length,'Projets en cours',P.length+' projet(s) lisible(s)','', 'projets')}${kpi(open.length,'Missions ouvertes',M.length+' mission(s) lisible(s)','','ouvertes')}${kpi(late.length,'Missions en retard','Échéance dépassée','kpi-late','retard')}${kpi(none.length,'Sans échéance','À planifier','kpi-none','sans')}</div>
  <div class="dash">
   ${panel('c12 attendus','h-att',blocATraiter())}
   ${panel('c6','h-mp',blocMesProjets())}
   ${panel('c6','h-ps',blocService())}
   ${chef?panel('c12','h-chef',{titre:'Vue d’ensemble de la chefferie',sous:'par service',html:chefferie()}):''}
   <section class="panel c12" aria-labelledby="h-ann"><h3 id="h-ann">Remplissage de l’annuaire <button type="button" class="linklike" data-dash="annuaire">Ouvrir l’annuaire →</button></h3>${annuaireBlock()}</section>
  </div>`;
  document.querySelectorAll('[data-dash]').forEach(b=>b.onclick=go(()=>{const a=b.dataset.dash;S.sel=null;
   if(a==='projets'){tab='projets';S.p.scope='tous';S.p.statut='En cours';S.p.service='';}
   else if(a==='annuaire'){tab='directory';}
   else{tab='missions';S.m.scope='tous';S.m.statut='';S.m.projet='';S.m.service='';S.m.vue=a;}}));
  document.querySelectorAll('[data-svc]').forEach(b=>b.onclick=go(()=>{const [u,t]=b.dataset.svc.split('|');S.sel=null;tab=t;S.m.service=S.p.service=u;S.m.scope=S.p.scope='tous';S.m.vue='';S.m.statut='';S.m.projet='';S.p.statut='';}));
  document.querySelectorAll('[data-pm-projet-travaux]').forEach(b=>b.onclick=go(()=>{const p=S.pm.Projets.find(x=>x.id===Number(b.dataset.pmProjetTravaux));S.sel=null;tab='missions';S.m.projet=p.UID;S.m.scope='tous';S.m.vue='';S.m.statut='';S.m.service='';}));
  document.querySelectorAll('[data-pm-open]').forEach(b=>b.onclick=go(()=>{S.sel={t:'M',id:Number(b.dataset.pmOpen)};tab='missions';}));
  document.querySelectorAll('[data-pm-fiche-projet]').forEach(b=>b.onclick=go(()=>{S.sel={t:'P',id:Number(b.dataset.pmFicheProjet)};tab='projets';}));
  const sel=$('#me-select');if(sel)sel.onchange=ev=>{S.me.uid=ev.target.value;render();};
 }
 window.PortailDashboard={view};
})();
