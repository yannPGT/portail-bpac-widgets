/* Portail BPAC · tableau de bord de l'accueil : indicateurs sur les missions et projets lisibles, remplissage de l'annuaire,
   missions en cours de la personne. Graphiques en HTML/SVG sans bibliothèque, palette DSFR exclusive. */
(function(){
 'use strict';
 const T=window.PortailTravaux,H=T.helpers,S=T.state;
 const BAR_ORDER=['À engager','En cours','En attente interne','En attente externe','Suspendue','Terminée','Annulée'];
 const pct=(a,b)=>b?Math.round(100*a/b):0;
 const go=(fn)=>()=>{fn();render();};
 const kpi=(n,l,s,cls,act)=>`<button type="button" class="kpi ${cls||''}" data-dash="${act}"><span class="n">${n}</span><span class="l">${esc(l)}</span><span class="s">${esc(s)}</span></button>`;
 const hbar=(label,n,max,cls)=>`<div class="hbar"><span>${esc(label)}</span><span class="track" aria-hidden="true"><span class="fill ${cls||''}" style="width:${max?Math.max(n?3:0,Math.round(100*n/max)):0}%"></span></span><b>${n}</b></div>`;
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
 function mesMissions(){
  const me=S.me;
  if(!me.uid)return empty(me.error||'Aucune personne associée à votre compte.');
  const ms=S.pm.Missions.filter(m=>!H.closed(m)&&H.isMineM(m)).sort(H.compact);
  if(!ms.length)return empty('Aucune mission en cours ne vous est confiée.');
  return `<ul class="mine">${ms.map(m=>{const p=H.byUid('Projets',m.ProjetUID);return `<li><span class="t">${openLink(m)}</span><span>${H.dFr(m.EcheanceCourante)}</span><span class="m">${esc(H.ref(m,'M'))}${p?' · '+esc(p.Titre):''} · ${H.etat(m)}</span></li>`;}).join('')}</ul>`;
 }
 function chefferie(){
  const P=S.pm.Projets,M=S.pm.Missions,uids=[...new Set([...P,...M].map(x=>x.EntitePiloteUID).filter(Boolean))];
  const rows=uids.map(u=>({u,np:P.filter(p=>p.EntitePiloteUID===u).length,open:M.filter(m=>m.EntitePiloteUID===u&&!H.closed(m)),})).map(x=>({...x,late:x.open.filter(H.retard).length,none:x.open.filter(H.sansEch).length})).sort((a,b)=>b.late-a.late||b.open.length-a.open.length);
  return `<div class="tablewrap"><table><thead><tr><th>Service</th><th>Projets</th><th>Missions ouvertes</th><th>En retard</th><th>Sans échéance</th><th>Accès</th></tr></thead><tbody>${rows.map(x=>`<tr><td><strong>${esc(H.entite(x.u))}</strong></td><td>${x.np}</td><td>${x.open.length}</td><td>${x.late?H.tag(String(x.late),'tag-late'):'0'}</td><td>${x.none}</td><td><button class="linklike" data-svc="${esc(x.u)}|missions">Missions →</button> · <button class="linklike" data-svc="${esc(x.u)}|projets">Projets →</button></td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin-top:22px">Tous les projets <small>service et responsable</small></h3><div class="tablewrap"><table><thead><tr><th>Projet</th><th>Service pilote</th><th>Responsable</th><th>Statut</th><th>Avancement</th></tr></thead><tbody>${P.map(p=>`<tr><td><button class="linklike" data-pm-open-projet="${p.id}">${esc(p.Titre)}</button></td><td>${esc(H.entite(p.EntitePiloteUID))}</td><td>${esc(H.personne(p.ResponsableUID))}</td><td>${H.statutTag(p.Statut)}</td><td>${mini(H.avancement(p))}</td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin-top:22px">Toutes les missions ouvertes <small>service et responsable</small></h3><div class="tablewrap"><table><thead><tr><th>Mission</th><th>Service</th><th>Responsable</th><th>État</th><th>Échéance</th></tr></thead><tbody>${M.filter(m=>!H.closed(m)).sort(H.compact).map(m=>`<tr><td>${openLink(m)}<br><small>${esc(H.ref(m,'M'))}</small></td><td>${esc(H.entite(m.EntitePiloteUID))}</td><td>${esc(H.personne(m.ResponsableUID))}</td><td>${H.etat(m)}</td><td>${H.dFr(m.EcheanceCourante)}</td></tr>`).join('')}</tbody></table></div>`;
 }
 const meUid=()=>S.me.uid;
 const noMe=()=>empty(S.me.error||'Aucune personne associée à votre compte.');
 const prog=p=>{const a=H.avancement(p);return `<div class="prog"><div class="t"><button class="linklike" data-pm-open-projet="${p.id}">${esc(p.Titre)}</button>${H.missionsDe(p).filter(H.retard).length?H.tag(H.missionsDe(p).filter(H.retard).length+' en retard','tag-late'):''}</div><span class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${a.pct}" aria-label="Avancement de ${esc(p.Titre)}"><span class="fill" style="width:${a.pct}%"></span></span><b>${a.pct}&nbsp;%</b><small>${a.done} mission(s) terminée(s) sur ${a.total} · Responsable : ${esc(H.personne(p.ResponsableUID))}</small></div>`;};
 function statutsPerso(){
  if(!meUid())return '';
  const mine=S.pm.Missions.filter(H.isMineM),max=Math.max(1,...BAR_ORDER.map(s=>mine.filter(m=>m.Statut===s).length));
  return `<div class="statuts" role="group" aria-label="Mes missions par statut">${BAR_ORDER.map(s=>{const n=mine.filter(m=>m.Statut===s).length;return `<div class="stat-chip${n?'':' zero'}"><b>${n}</b><span>${esc(s)}</span></div>`;}).join('')}</div>`;
 }
 function mesProjets(){
  if(!meUid())return noMe();
  const ps=S.pm.Projets.filter(p=>p.ResponsableUID===meUid()&&p.Statut==='En cours');
  return ps.length?ps.map(prog).join(''):empty('Vous ne pilotez aucun projet en cours.');
 }
 function projetsConcours(){
  if(!meUid())return noMe();
  const ps=S.pm.Projets.filter(p=>p.ResponsableUID!==meUid()&&H.missionsDe(p).some(H.isMineM));
  return ps.length?ps.map(p=>prog(p)+`<small class="muted">Vos missions : ${H.missionsDe(p).filter(H.isMineM).length}</small>`).join(''):empty('Aucun autre projet auquel vous concourez par une mission.');
 }
 function projetsService(){
  if(!meUid())return noMe();
  const ps=S.pm.Projets.filter(H.inService);
  if(!ps.length)return empty('Aucun projet piloté par votre service.');
  return `<div class="tablewrap"><table><thead><tr><th>Projet</th><th>Responsable</th><th>Statut</th><th>Avancement</th><th>Retards</th></tr></thead><tbody>${ps.map(p=>{const r=H.missionsDe(p).filter(H.retard).length;return `<tr><td><button class="linklike" data-pm-projet-travaux="${p.id}">${esc(p.Titre)}</button><br><small>${esc(H.ref(p,'P'))}</small></td><td><strong>${esc(H.personne(p.ResponsableUID))}</strong></td><td>${H.statutTag(p.Statut)}</td><td>${mini(H.avancement(p))}</td><td>${r?H.tag(String(r),'tag-late'):'0'}</td></tr>`;}).join('')}</tbody></table></div><p class="resume">Cliquer sur un projet ouvre l’onglet Travaux avec ses missions.</p>`;
 }
 /* « Mes attendus » : rendus en attente d'action de la personne. Sources actuelles : missions dont elle a la charge.
    Les actions, décisions et validations (lots 2 et 3) alimenteront ce bloc sans changer sa présentation. */
 function attendus(){
  if(!meUid())return noMe();
  const horizon=new Date(H.today().getTime()+7*86400000),items=[];
  S.pm.Missions.filter(m=>m.ResponsableUID===meUid()&&!H.closed(m)).forEach(m=>{
   const e=H.toDate(m.EcheanceCourante);
   if(H.retard(m))items.push({m,rang:0,motif:'Rendu en retard',cls:'tag-late'});
   else if(e&&e<=horizon)items.push({m,rang:1,motif:'À rendre sous 7 jours',cls:'tag-run'});
   else if(H.sansEch(m))items.push({m,rang:2,motif:'Échéance à fixer',cls:'tag-none'});
   else if(['En attente interne','En attente externe'].includes(m.Statut))items.push({m,rang:3,motif:m.Statut==='En attente interne'?'Relance interne à assurer':'Retour externe à relancer',cls:'tag-wait'});
   else if(m.Statut==='À engager')items.push({m,rang:4,motif:'À engager',cls:''});
  });
  items.sort((a,b)=>a.rang-b.rang||H.compact(a.m,b.m));
  if(!items.length)return empty('Aucun rendu en attente d’action de votre part.');
  return `<ul class="mine">${items.map(({m,motif,cls})=>`<li><span class="t">${openLink(m)}</span><span>${H.dFr(m.EcheanceCourante)}</span><span class="m">${H.tag(motif,cls)} ${esc(H.ref(m,'M'))}</span></li>`).join('')}</ul><p class="resume">Les actions, décisions et validations en attente s’ajouteront ici avec le lot 2.</p>`;
 }
 function view(){
  if(!T.ensure())return;
  const P=S.pm.Projets,M=S.pm.Missions,open=M.filter(m=>!H.closed(m)),late=M.filter(H.retard),none=M.filter(H.sansEch);
  const onTime=open.length-late.length-none.filter(m=>!H.retard(m)).length,chef=H.isChef();
  const pEnCours=P.filter(p=>p.Statut==='En cours');
  const max=Math.max(1,...BAR_ORDER.map(s=>M.filter(m=>m.Statut===s).length));
  const nat=typeof isNational==='function'&&isNational(),anomalies=nat?(fullData.Entites||[]).filter(e=>e.Cycle||e.ControleOrganisation).length:0;
  const me=S.me,who=me.options.length>1?`<label class="who">Compte affiché :<select id="me-select">${me.options.map(o=>`<option value="${esc(o.uid)}" ${o.uid===me.uid?'selected':''}>${esc(o.label)}${o.profil?' · '+esc(o.profil):''}</option>`).join('')}</select></label>`:(me.options[0]?`<span class="who">${esc(me.options[0].label)}${me.options[0].profil?' · '+esc(me.options[0].profil):''}</span>`:'');
  const scope=chef?'ensemble des projets et missions du BPAC':'projets et missions que votre profil peut lire';
  $('#view').innerHTML=`<div class="page-head"><div><h2>Tableau de bord</h2><p>${chef?'Vue de la chefferie : ':'Périmètre : '}${scope}, au ${H.today().toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long'})}.</p></div>${who}</div>
  ${S.error?`<div class="notice" role="alert">${esc(S.error)}</div>`:''}${anomalies?`<div class="notice" id="org-indicator"><strong>${anomalies}</strong> entité(s) présentent une anomalie d’organisation : consulter l’onglet Annuaire, rubrique Organisation.</div>`:''}
  <div class="kpis">${kpi(pEnCours.length,'Projets en cours',P.length+' projet(s) lisible(s)','', 'projets')}${kpi(open.length,'Missions ouvertes',M.length+' mission(s) lisible(s)','','ouvertes')}${kpi(late.length,'Missions en retard','Échéance dépassée','kpi-late','retard')}${kpi(none.length,'Sans échéance','À planifier','kpi-none','sans')}</div>
  <div class="dash">
   <section class="panel c12 attendus" aria-labelledby="h-att"><h3 id="h-att">Mes attendus <small>rendus en attente d’action</small></h3>${attendus()}</section>
   <section class="panel c12" aria-labelledby="h-mine"><h3 id="h-mine">Mes missions en cours <small>${me.uid?esc(H.personne(me.uid)):''}</small></h3>${statutsPerso()}${mesMissions()}</section>
   <section class="panel c6" aria-labelledby="h-mp"><h3 id="h-mp">Mes projets en cours <small>avancement</small></h3>${mesProjets()}</section>
   <section class="panel c6" aria-labelledby="h-cc"><h3 id="h-cc">Projets auxquels je concours <small>par une mission</small></h3>${projetsConcours()}</section>
   <section class="panel c12" aria-labelledby="h-ps"><h3 id="h-ps">Projets de mon service <small>avancement et responsables</small></h3>${projetsService()}</section>
   ${chef?`<section class="panel c12" aria-labelledby="h-chef"><h3 id="h-chef">Vue d’ensemble de la chefferie <small>tous services</small></h3>${chefferie()}</section>`:''}
   <section class="panel c12" aria-labelledby="h-ann"><h3 id="h-ann">Remplissage de l’annuaire <button type="button" class="linklike" data-dash="annuaire">Ouvrir l’annuaire →</button></h3>${annuaireBlock()}</section>
  </div>`;
  document.querySelectorAll('[data-dash]').forEach(b=>b.onclick=go(()=>{const a=b.dataset.dash;S.sel=null;
   if(a==='projets'){tab='projets';S.p.scope='tous';S.p.statut='En cours';S.p.service='';}
   else if(a==='annuaire'){tab='directory';}
   else{tab='missions';S.m.scope='tous';S.m.statut='';S.m.projet='';S.m.service='';S.m.vue=a;}}));
  document.querySelectorAll('[data-svc]').forEach(b=>b.onclick=go(()=>{const [u,t]=b.dataset.svc.split('|');S.sel=null;tab=t;S.m.service=S.p.service=u;S.m.scope=S.p.scope='tous';S.m.vue='';S.m.statut='';S.m.projet='';S.p.statut='';}));
  document.querySelectorAll('[data-pm-projet-travaux]').forEach(b=>b.onclick=go(()=>{const p=H.byUid('Projets',null)||S.pm.Projets.find(x=>x.id===Number(b.dataset.pmProjetTravaux));S.sel=null;tab='missions';S.m.projet=p.UID;S.m.scope='tous';S.m.vue='';S.m.statut='';S.m.service='';}));
  document.querySelectorAll('[data-pm-open]').forEach(b=>b.onclick=go(()=>{S.sel={t:'M',id:Number(b.dataset.pmOpen)};tab='missions';}));
  document.querySelectorAll('[data-pm-open-projet]').forEach(b=>b.onclick=go(()=>{S.sel={t:'P',id:Number(b.dataset.pmOpenProjet)};tab='projets';}));
  const sel=$('#me-select');if(sel)sel.onchange=ev=>{S.me.uid=ev.target.value;render();};
 }
 window.PortailDashboard={view};
})();
