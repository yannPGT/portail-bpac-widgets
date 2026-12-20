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
 function missionsService(){
  if(!S.me.uid)return empty(S.me.error||'Service non déterminé.');
  const ms=S.pm.Missions.filter(m=>!H.closed(m)&&H.inService(m)&&!H.isMineM(m)).sort(H.compact);
  if(!ms.length)return empty('Aucune autre mission ouverte dans votre service.');
  return `<div class="tablewrap"><table><thead><tr><th>Mission</th><th>En charge</th><th>État</th><th>Échéance</th></tr></thead><tbody>${ms.map(m=>`<tr><td>${openLink(m)}<br><small>${esc(H.ref(m,'M'))}</small></td><td><strong>${esc(H.personne(m.ResponsableUID))}</strong></td><td>${H.etat(m)}</td><td>${H.dFr(m.EcheanceCourante)}</td></tr>`).join('')}</tbody></table></div>`;
 }
 function projetsMoiService(){
  if(!S.me.uid)return empty(S.me.error||'Aucune personne associée à votre compte.');
  const ps=S.pm.Projets.filter(p=>H.isMineP(p)||H.inService(p));
  if(!ps.length)return empty('Aucun projet ne vous concerne ni votre service.');
  const role=p=>p.ResponsableUID===S.me.uid?'Vous êtes responsable':H.isMineP(p)?'Vous participez':'Projet du service';
  return `<div class="tablewrap"><table><thead><tr><th>Projet</th><th>Votre rôle</th><th>Responsable</th><th>Statut</th><th>Avancement</th><th>Missions</th></tr></thead><tbody>${ps.map(p=>{const ms=H.missionsDe(p),r=ms.filter(H.retard).length;return `<tr><td><button class="linklike" data-pm-open-projet="${p.id}">${esc(p.Titre)}</button><br><small>${esc(H.ref(p,'P'))} · ${esc(H.entite(p.EntitePiloteUID))}</small></td><td>${esc(role(p))}</td><td>${esc(H.personne(p.ResponsableUID))}</td><td>${H.statutTag(p.Statut)}</td><td>${mini(H.avancement(p))}</td><td>${ms.length}${r?' '+H.tag(r+' en retard','tag-late'):''}</td></tr>`;}).join('')}</tbody></table></div>`;
 }
 function chefferie(){
  const P=S.pm.Projets,M=S.pm.Missions,uids=[...new Set([...P,...M].map(x=>x.EntitePiloteUID).filter(Boolean))];
  const rows=uids.map(u=>({u,np:P.filter(p=>p.EntitePiloteUID===u).length,open:M.filter(m=>m.EntitePiloteUID===u&&!H.closed(m)),})).map(x=>({...x,late:x.open.filter(H.retard).length,none:x.open.filter(H.sansEch).length})).sort((a,b)=>b.late-a.late||b.open.length-a.open.length);
  return `<div class="tablewrap"><table><thead><tr><th>Service</th><th>Projets</th><th>Missions ouvertes</th><th>En retard</th><th>Sans échéance</th><th>Accès</th></tr></thead><tbody>${rows.map(x=>`<tr><td><strong>${esc(H.entite(x.u))}</strong></td><td>${x.np}</td><td>${x.open.length}</td><td>${x.late?H.tag(String(x.late),'tag-late'):'0'}</td><td>${x.none}</td><td><button class="linklike" data-svc="${esc(x.u)}|missions">Missions →</button> · <button class="linklike" data-svc="${esc(x.u)}|projets">Projets →</button></td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin-top:22px">Tous les projets <small>service et responsable</small></h3><div class="tablewrap"><table><thead><tr><th>Projet</th><th>Service pilote</th><th>Responsable</th><th>Statut</th><th>Avancement</th></tr></thead><tbody>${P.map(p=>`<tr><td><button class="linklike" data-pm-open-projet="${p.id}">${esc(p.Titre)}</button></td><td>${esc(H.entite(p.EntitePiloteUID))}</td><td>${esc(H.personne(p.ResponsableUID))}</td><td>${H.statutTag(p.Statut)}</td><td>${mini(H.avancement(p))}</td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin-top:22px">Toutes les missions ouvertes <small>service et responsable</small></h3><div class="tablewrap"><table><thead><tr><th>Mission</th><th>Service</th><th>Responsable</th><th>État</th><th>Échéance</th></tr></thead><tbody>${M.filter(m=>!H.closed(m)).sort(H.compact).map(m=>`<tr><td>${openLink(m)}<br><small>${esc(H.ref(m,'M'))}</small></td><td>${esc(H.entite(m.EntitePiloteUID))}</td><td>${esc(H.personne(m.ResponsableUID))}</td><td>${H.etat(m)}</td><td>${H.dFr(m.EcheanceCourante)}</td></tr>`).join('')}</tbody></table></div>`;
 }
 function aSurveiller(){
  const ms=S.pm.Missions.filter(m=>H.retard(m)).sort(H.compact).slice(0,6);
  return ms.length?`<ul class="mine">${ms.map(m=>`<li><span class="t">${openLink(m)}</span><span>${H.dFr(m.EcheanceCourante)}</span><span class="m">${esc(H.ref(m,'M'))} · ${esc(H.entite(m.EntitePiloteUID))} · ${esc(H.personne(m.ResponsableUID))}</span></li>`).join('')}</ul>`:empty('Aucune mission en retard.');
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
   <section class="panel c6" aria-labelledby="h-mine"><h3 id="h-mine">Mes missions en cours <small>${me.uid?esc(H.personne(me.uid)):''}</small></h3>${mesMissions()}</section>
   <section class="panel c6" aria-labelledby="h-svc"><h3 id="h-svc">Missions ouvertes de mon service <small>collègues</small></h3>${missionsService()}</section>
   <section class="panel c12" aria-labelledby="h-proj"><h3 id="h-proj">Suivi de mes projets et de ceux de mon service</h3>${projetsMoiService()}</section>
   <section class="panel c6" aria-labelledby="h-sante"><h3 id="h-sante">Missions ouvertes : situation</h3>
    <div class="stack" role="img" aria-label="${onTime} dans les délais, ${late.length} en retard, ${none.length} sans échéance"><span class="seg-ok" style="width:${pct(onTime,open.length)}%"></span><span class="seg-late" style="width:${pct(late.length,open.length)}%"></span><span class="seg-none" style="width:${pct(none.length,open.length)}%"></span></div>
    <div class="legend2"><span><i class="seg-ok"></i>Dans les délais ${onTime}</span><span><i class="seg-late"></i>En retard ${late.length}</span><span><i class="seg-none"></i>Sans échéance ${none.length}</span></div>
    <h3 style="margin-top:20px">À surveiller <small>en retard</small></h3>${aSurveiller()}</section>
   <section class="panel c6" aria-labelledby="h-statut"><h3 id="h-statut">Missions par statut <small>${M.length} au total</small></h3>${BAR_ORDER.map(s=>hbar(s,M.filter(m=>m.Statut===s).length,max,s==='Annulée'?'grey':'')).join('')}</section>
   ${chef?`<section class="panel c12" aria-labelledby="h-chef"><h3 id="h-chef">Vue d’ensemble de la chefferie <small>tous services</small></h3>${chefferie()}</section>`:''}
   <section class="panel c12" aria-labelledby="h-ann"><h3 id="h-ann">Remplissage de l’annuaire <button type="button" class="linklike" data-dash="annuaire">Ouvrir l’annuaire →</button></h3>${annuaireBlock()}</section>
  </div>`;
  document.querySelectorAll('[data-dash]').forEach(b=>b.onclick=go(()=>{const a=b.dataset.dash;S.sel=null;
   if(a==='projets'){tab='projets';S.p.scope='tous';S.p.statut='En cours';S.p.service='';}
   else if(a==='annuaire'){tab='directory';}
   else{tab='missions';S.m.scope='tous';S.m.statut='';S.m.projet='';S.m.service='';S.m.vue=a;}}));
  document.querySelectorAll('[data-svc]').forEach(b=>b.onclick=go(()=>{const [u,t]=b.dataset.svc.split('|');S.sel=null;tab=t;S.m.service=S.p.service=u;S.m.scope=S.p.scope='tous';S.m.vue='';S.m.statut='';S.m.projet='';S.p.statut='';}));
  document.querySelectorAll('[data-pm-open]').forEach(b=>b.onclick=go(()=>{S.sel={t:'M',id:Number(b.dataset.pmOpen)};tab='missions';}));
  document.querySelectorAll('[data-pm-open-projet]').forEach(b=>b.onclick=go(()=>{S.sel={t:'P',id:Number(b.dataset.pmOpenProjet)};tab='projets';}));
  const sel=$('#me-select');if(sel)sel.onchange=ev=>{S.me.uid=ev.target.value;render();};
 }
 window.PortailDashboard={view};
})();
