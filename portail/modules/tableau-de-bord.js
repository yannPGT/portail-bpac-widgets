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
  const meter=(t,n,d)=>`<div class="meter"><span>${esc(t)}</span><b>${n} / ${d}</b><div class="track"><span class="fill" style="width:${pct(n,d)}%"></span></div></div>`;
  return `<div class="meters">${meter('Territoires avec un contact',c.person,c.expected)}${meter('Territoires avec un courriel',c.email,c.expected)}${meter('Services confirmés à jour',fresh,ents.length)}${meter('Fiches complètes',complete,ps.length)}</div>`;
 }
 const openLink=m=>`<button class="linklike" data-pm-open="${m.id}">${esc(m.Intitule)}</button>`;
 const empty=t=>`<p class="empty">${esc(t)}</p>`;
 const meUid=()=>S.me.uid;
 const noMe=()=>empty(S.me.error||'Aucune personne associée à votre compte.');
 const retardsDe=p=>H.missionsDe(p).filter(H.retard).length;
 /* Barre d'avancement d'un projet ; extra = ligne complémentaire (rôle, responsable…). */
 const prog=(p,extra)=>{const a=H.avancement(p),r=retardsDe(p);return `<div class="prog"><div class="t"><button class="linklike" data-pm-projet-travaux="${p.id}">${esc(p.Titre)}</button>${r?H.tag(r+' en retard','tag-late'):''}</div><span class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${a.pct}" aria-label="Avancement de ${esc(p.Titre)}"><span class="fill" style="width:${a.pct}%"></span></span><b>${a.pct}&nbsp;%</b><small>${a.done} sur ${H.pl(a.total,'mission terminée','missions terminées')} · ${extra}</small></div>`;};

 /* À traiter : rendus en attente d'action (retards, échéances proches, attentes) puis autres missions ouvertes de la personne.
    Les actions, décisions et validations (lots 2 et 3) s'ajouteront ici sans changer la présentation. */
 function aTraiter(){
  const horizon=new Date(H.today().getTime()+7*86400000),items=[];
  S.pm.Missions.filter(m=>!H.closed(m)&&(H.isMineM(m)||window.PortailAvis.pending(m))).forEach(m=>{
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
   const a=window.PortailAvis.pending(m);if(a&&(a.rang===0||o.rang>=a.rang))o=a;
   items.push({m,...o});
  });
  S.pm.Missions.filter(m=>m.ResponsableUID===meUid()&&window.PortailRecurrence.canLaunch(m)).forEach(m=>items.push({m,rang:0,motif:'Occurrence suivante à lancer',cls:'tag-run'}));
  return items.sort((a,b)=>a.rang-b.rang||H.compact(a.m,b.m));
 }
 function blocATraiter(){
  if(!meUid())return {titre:'À traiter',html:noMe()};
  const items=aTraiter(),urg=items.filter(i=>i.rang<=4).length;
  const projets=S.pm.Projets.map(p=>({p,v:window.PortailValidation.pending(p)||window.PortailAvis.pending(p)})).filter(x=>x.v);
  const listeProjets=projets.length?`<ul class="mine">${projets.map(({p,v})=>`<li><span class="t"><button class="linklike" data-pm-fiche-projet="${p.id}">${esc(p.Titre)}</button></span><span class="m">${H.tag(v.motif,v.cls)} Projet</span></li>`).join('')}</ul>`:'';
  if(!items.length)return {titre:'À traiter',html:listeProjets||empty('Aucune mission en cours ne vous est confiée.')};
  return {titre:`À traiter (${items.length})`,sous:urg?'':'rien d’urgent',html:listeProjets+`<ul class="mine">${items.map(({m,motif,cls,echeance})=>{const p=H.byUid('Projets',m.ProjetUID);return `<li class="${cls==='tag-late'?'is-late':''}"><span class="t">${openLink(m)}</span><span class="d">${H.dFr(echeance||m.EcheanceCourante)}</span><span class="m">${H.tag(motif,cls)} ${p?esc(p.Titre):'Mission ponctuelle'}</span></li>`;}).join('')}</ul>`};
 }
 function blocMesProjets(){
  if(!meUid())return {titre:'Mes projets',html:noMe()};
  const pilote=S.pm.Projets.filter(p=>p.ResponsableUID===meUid()&&p.Statut==='En cours');
  const concours=S.pm.Projets.filter(p=>p.ResponsableUID!==meUid()&&H.missionsDe(p).some(H.isMineM));
  const sec=(t,l,f)=>l.length?`${pilote.length&&concours.length?`<h4>${t}</h4>`:''}${l.map(f).join('')}`:'';
  const html=sec('Je pilote',pilote,p=>prog(p,'vous pilotez'))+sec('J’y contribue',concours,p=>prog(p,esc(H.personne(p.ResponsableUID))));
  return {titre:`Mes projets (${pilote.length+concours.length})`,html:html||empty('Vous ne pilotez ni ne concourez à aucun projet en cours.')};
 }
 function blocService(){
  if(!meUid())return {titre:'Projets de mon service',html:noMe()};
  const ps=S.pm.Projets.filter(p=>H.inService(p)&&!H.isMineP(p));
  return {vide:!ps.length,titre:`Autres projets de mon service (${ps.length})`,html:ps.map(p=>prog(p,esc(H.personne(p.ResponsableUID)))).join('')};
 }
 function chefferie(){
  const P=S.pm.Projets,M=S.pm.Missions,uids=[...new Set([...P,...M].map(x=>x.EntitePiloteUID).filter(Boolean))];
  const rows=uids.map(u=>{const open=M.filter(m=>m.EntitePiloteUID===u&&!H.closed(m));return {u,np:P.filter(p=>p.EntitePiloteUID===u).length,open:open.length,late:open.filter(H.retard).length,none:open.filter(H.sansEch).length};}).sort((a,b)=>b.late-a.late||b.open-a.open);
  const lien=(u,t,vue,n,cls)=>n?`<button class="linklike num" data-svc="${esc(u)}|${t}|${vue}">${cls?H.tag(String(n),cls):n}</button>`:'<span class="muted">0</span>';
  return `<table class="rtable rows"><caption class="sr">Situation par service</caption><thead><tr><th>Service</th><th>Projets</th><th>Missions ouvertes</th><th>En retard</th><th>Sans échéance</th></tr></thead><tbody>${rows.map(x=>`<tr><td><strong>${esc(nomService(x.u))}</strong></td><td>${lien(x.u,'projets','',x.np)}</td><td>${lien(x.u,'missions','ouvertes',x.open)}</td><td>${lien(x.u,'missions','retard',x.late,'tag-late')}</td><td>${lien(x.u,'missions','sans',x.none)}</td></tr>`).join('')}</tbody></table>`;
 }
 const nomService=u=>{const e=(fullData.Entites||[]).find(x=>x.UID===u);return e?(e.Sigle&&e.Sigle!==e.Libelle?e.Sigle+' · ':'')+e.Libelle:H.entite(u);};
 const panel=(cls,id,b)=>`<section class="panel ${cls}" aria-labelledby="${id}"><h3 id="${id}"><span>${b.titre}${b.sous?` <small>${esc(b.sous)}</small>`:''}</span>${b.actions||''}</h3>${b.html}</section>`;
 function view(){
  if(!T.ensure())return;
  const P=S.pm.Projets,M=S.pm.Missions,open=M.filter(m=>!H.closed(m)),late=M.filter(H.retard),none=M.filter(H.sansEch),chef=H.isChef();
  const pEnCours=P.filter(p=>p.Statut==='En cours');
  const nat=typeof isNational==='function'&&isNational(),anomalies=nat?(fullData.Entites||[]).filter(e=>e.Cycle||e.ControleOrganisation).length:0;
  const me=S.me,who=me.options.length>1?`<label class="who">Voir en tant que<select id="me-select">${me.options.map(o=>`<option value="${esc(o.uid)}" ${o.uid===me.uid?'selected':''}>${esc(o.label)}${o.profil?' · '+esc(o.profil):''}</option>`).join('')}</select></label>`:(me.options[0]?`<span class="who">${esc(me.options[0].label)}${me.options[0].profil?' · '+esc(me.options[0].profil):''}</span>`:'');
  const mp=blocMesProjets(),ps=blocService(),deux=!ps.vide;
  $('#view').innerHTML=`<div class="page-head"><div><h2>Tableau de bord</h2><p>${chef?'Ensemble du bureau':'Travaux visibles par votre profil'} · ${H.today().toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',dateStyle:'full'})}</p></div>${who}${H.canCreate()?'<button type="button" class="push" data-ed="new-mission">+ Nouvelle mission</button>':''}</div>
  ${S.error?`<div class="notice" role="alert">${esc(S.error)}</div>`:''}${anomalies?`<div class="notice" id="org-indicator"><strong>${anomalies}</strong> entité(s) présentent une anomalie d’organisation : consulter l’onglet Annuaire, rubrique Organisation.</div>`:''}
  <div class="kpis">${kpi(pEnCours.length,'Projets en cours',P.length>pEnCours.length?'sur '+P.length:'Voir les projets','', 'projets')}${kpi(open.length,H.pl(open.length,'mission ouverte','missions ouvertes').replace(/^\d+ /,'').replace(/^m/,'M'),'sur '+M.length+' au total','','ouvertes')}${kpi(late.length,late.length>1?'Missions en retard':'Mission en retard','Échéance dépassée',late.length?'kpi-late':'kpi-none','retard')}${kpi(none.length,'Sans échéance','À planifier','kpi-none','sans')}</div>
  <div class="dash">
   ${panel('c12 attendus','h-att',blocATraiter())}
   ${panel(deux?'c6':'c12','h-mp',mp)}
   ${deux?panel('c6','h-ps',ps):''}
   ${chef?panel('c12','h-chef',{titre:'Situation par service',html:chefferie()}):''}
   <section class="panel c12" aria-labelledby="h-ann"><h3 id="h-ann"><span>Annuaire</span><button type="button" class="linklike" data-dash="annuaire">Ouvrir →</button></h3>${annuaireBlock()}</section>
  </div>`;
  document.querySelectorAll('[data-dash]').forEach(b=>b.onclick=go(()=>{const a=b.dataset.dash;S.sel=null;T.reset();
   if(a==='projets'){tab='projets';S.p.scope='tous';S.p.statut='En cours';S.p.service='';}
   else if(a==='annuaire'){tab='directory';}
   else{tab='missions';S.m.scope='tous';S.m.statut='';S.m.projet='';S.m.service='';S.m.vue=a;}}));
  document.querySelectorAll('[data-svc]').forEach(b=>b.onclick=go(()=>{const [u,t,vue]=b.dataset.svc.split('|');S.sel=null;T.reset();tab=t;S.m.service=S.p.service=u;S.m.vue=vue||'ouvertes';}));
  document.querySelectorAll('[data-pm-projet-travaux]').forEach(b=>b.onclick=go(()=>{const p=S.pm.Projets.find(x=>x.id===Number(b.dataset.pmProjetTravaux));S.sel={t:'P',id:p.id};tab='projets';}));
  document.querySelectorAll('[data-pm-open]').forEach(b=>b.onclick=go(()=>{S.sel={t:'M',id:Number(b.dataset.pmOpen)};tab='missions';}));
  document.querySelectorAll('[data-pm-fiche-projet]').forEach(b=>b.onclick=go(()=>{S.sel={t:'P',id:Number(b.dataset.pmFicheProjet)};tab='projets';}));
  const sel=$('#me-select');if(sel)sel.onchange=ev=>{S.me.uid=ev.target.value;render();};
 }
 window.PortailDashboard={view};
})();
