/* Portail BPAC · module « Travaux » (projets et missions réunis) : lecture seule.
   Les droits sont portés par les règles d'accès Grist : le widget n'affiche que les lignes que Grist renvoie. */
(function(){
 'use strict';
 const PM_TABLES=['Projets','ProjetsAcces','Missions','MissionsAcces','MissionsLiens','Jalons','MissionsPartenaires','Documents','NoteSections','NotePoints','Validations','PlanActions'];
 const TZ='Europe/Paris',CLOSED=['Terminée','Annulée'],STATUTS_MISSION=['À engager','En cours','En attente interne','En attente externe','Suspendue','Terminée','Annulée'];
 const state={missing:new Set(),pm:Object.fromEntries(PM_TABLES.map(t=>[t,[]])),ready:false,error:'',sel:null,
  me:{options:[],uid:'',error:'',loaded:false},
  m:{q:'',statut:'',scope:'tous',vue:'',projet:'',service:'',personne:'',pres:'liste'},p:{q:'',statut:'',scope:'tous',service:'',pres:'liste'}};
 const fmtDay=new Intl.DateTimeFormat('fr-CA',{timeZone:TZ});
 const toDate=v=>{if(v===null||v===undefined||v==='')return null;if(typeof v==='number')return new Date(v*1000);const d=new Date(String(v).slice(0,10)+'T00:00:00');return isNaN(d)?null:d;};
 const dFr=v=>{const d=toDate(v);return d?d.toLocaleDateString('fr-FR',{timeZone:TZ}):'—';};
 const today=()=>new Date(fmtDay.format(new Date())+'T00:00:00');
 const closed=m=>CLOSED.includes(m.Statut);
 const retard=m=>{if(typeof m.EnRetard==='boolean')return m.EnRetard;const e=toDate(m.EcheanceCourante);return !!e&&!closed(m)&&e<today();};
 const sansEch=m=>typeof m.SansEcheance==='boolean'?m.SansEcheance:(!toDate(m.EcheanceCourante)&&!closed(m));
 const personne=uid=>{if(!uid)return '—';const p=(fullData.Personnes||[]).find(x=>x.UID===uid);return p?[p.Prenom,p.Nom].filter(Boolean).join(' '):uid;};
 const entite=uid=>{if(!uid)return '—';const e=(fullData.Entites||[]).find(x=>x.UID===uid);return e?(e.Sigle||e.Libelle):uid;};
 const ref=(r,t)=>r.Reference||((t==='P'?'PRJ-':'MIS-')+String(r.CreeLe||'').slice(0,4)+'-'+String(r.id).padStart(4,'0'));
 const byId=(t,id)=>state.pm[t].find(r=>r.id===id);
 const byUid=(t,uid)=>state.pm[t].find(r=>r.UID===uid);
 const missionsDe=p=>state.pm.Missions.filter(m=>m.ProjetUID===p.UID);
 const compact=(a,b)=>String(toDate(a.EcheanceCourante)?.getTime()??9e15).localeCompare(String(toDate(b.EcheanceCourante)?.getTime()??9e15),undefined,{numeric:true});
 /* Avancement (CdC PRJ-05) : missions terminées / missions non annulées, sur les missions lisibles. */
 function avancement(p){const ms=missionsDe(p).filter(m=>m.Statut!=='Annulée');const t=ms.filter(m=>m.Statut==='Terminée').length;const sum=ms.reduce((a,m)=>a+avM(m),0);return{done:t,total:ms.length,pct:ms.length?Math.round(sum/ms.length):0};}
 const STATUT_CLS={'En cours':'tag-run','Terminée':'tag-done','Terminé':'tag-done','Annulée':'tag','Suspendue':'tag-wait','Suspendu':'tag-wait','En attente interne':'tag-wait','En attente externe':'tag-wait'};
 const tag=(txt,cls)=>`<span class="tag ${cls||''}">${esc(txt)}</span>`;
 const statutTag=s=>tag(s,STATUT_CLS[s]||'');
 const etat=m=>statutTag(m.Statut)+(window.PortailValidation?window.PortailValidation.tag(m):'')+(window.PortailRecurrence?window.PortailRecurrence.tag(m):'')+(retard(m)?' '+tag('En retard','tag-late'):'')+(sansEch(m)?' '+tag('Sans échéance','tag-none'):'');

 /* Identité : le widget ne lit pas le courriel du compte ; la ligne Habilitations renvoyée par Grist désigne la personne. */
 const listIds=l=>(Array.isArray(l)?l:[]).filter(x=>typeof x==='number');
 async function loadMe(){
  const me=state.me;me.error='';
  if(!live){const ids=[...new Set(state.pm.Missions.map(m=>m.ResponsableUID).filter(Boolean))];me.options=ids.map((u,i)=>({uid:u,label:personne(u),profil:i===0?'Chefferie':'Collaborateur',perm:null}));}
  else{
   try{const rows=C.rows(await grist.docApi.fetchTable('Habilitations'));me.options=rows.filter(r=>r.PersonneUID).map(r=>({uid:r.PersonneUID,label:r.CourrielCompte||personne(r.PersonneUID),profil:r.ProfilPortail||'',perm:{ME:new Set(listIds(r.MissionsEdition)),MG:new Set(listIds(r.MissionsGestion)),PE:new Set(listIds(r.ProjetsEdition)),PG:new Set(listIds(r.ProjetsGestion)),entUid:r.EntiteUIDCompte||''}}));
    if(!me.options.length)me.error='Votre compte n’est relié à aucune personne de l’annuaire : « mes missions » est indisponible.';}
   catch(e){me.options=[];me.error='Identité non déterminée ('+(e.message||e)+') : « mes missions » est indisponible.';}
  }
  if(!me.options.some(o=>o.uid===me.uid))me.uid=me.options[0]?.uid||'';
  me.loaded=true;
 }
 function myEntites(){
  const uid=state.me.uid;if(!uid)return new Set();
  const out=new Set(),p=(fullData.Personnes||[]).find(x=>x.UID===uid),e=p&&(fullData.Entites||[]).find(x=>x.id===p.Entite);
  if(e&&e.UID)out.add(e.UID);
  if(!out.size)state.pm.Missions.filter(m=>m.ResponsableUID===uid&&m.EntitePiloteUID).forEach(m=>out.add(m.EntitePiloteUID));
  return out;
 }
 const isChef=()=>(state.me.options.find(o=>o.uid===state.me.uid)||{}).profil==='Chefferie';
 const meOpt=()=>state.me.options.find(o=>o.uid===state.me.uid)||{};
 /* Droits indicatifs d'affichage : Grist reste seul juge (règles d'accès). En démonstration, tout est permis. */
 const canM=m=>{const p=meOpt().perm;return !!state.me.uid&&(!p||p.ME.has(m.id));};
 const canMG=m=>{const p=meOpt().perm;return !!state.me.uid&&(!p||p.MG.has(m.id));};
 const canP=p=>{const x=meOpt().perm;return !!state.me.uid&&(!x||x.PE.has(p.id));};
 const canPG=p=>{const x=meOpt().perm;return !!state.me.uid&&(!x||x.PG.has(p.id));};
 const canCreate=()=>['Chefferie','Coordination',"Responsable d'entité",'Collaborateur'].includes(meOpt().profil);
 const supUid=m=>m.SuperviseurUID||(byUid('Projets',m.ProjetUID)||{}).SuperviseurUID||(byUid('Projets',m.ProjetUID)||{}).ResponsableUID||'';
 const valUid=m=>m.ValideurUID||(byUid('Projets',m.ProjetUID)||{}).ValideurUID||'';
 const collabs=m=>state.pm.MissionsAcces.filter(a=>a.MissionUID===m.UID&&a.PersonneUID&&a.Droit==='Édition').map(a=>a.PersonneUID);
 /* Rôles d'une personne sur une mission (responsable, superviseur, valideur, collaborateur, partenaire). */
 const rolesDe=(m,uid)=>{const o=[];if(!uid)return o;if(m.ResponsableUID===uid)o.push('Responsable');if(supUid(m)===uid)o.push('Superviseur');if(valUid(m)===uid)o.push('Valideur');if(collabs(m).includes(uid))o.push('Collaborateur');if(partenaires(m).includes(uid))o.push('Partenaire');return o;};
 const concernes=m=>[...new Set([m.ResponsableUID,supUid(m),valUid(m),...collabs(m),...partenaires(m)].filter(Boolean))];
 const partenaires=m=>state.pm.MissionsPartenaires.filter(x=>x.MissionUID===m.UID).map(x=>x.PersonneUID);
 const isMineM=m=>rolesDe(m,state.me.uid).length>0;
 const isMineP=p=>!!state.me.uid&&([p.ResponsableUID,p.SuperviseurUID,p.ValideurUID].includes(state.me.uid)||missionsDe(p).some(isMineM));
 const inService=r=>myEntites().has(r.EntitePiloteUID);

 async function loadPM(){
  state.error='';state.missing=new Set();
  if(!live){state.pm=Object.fromEntries(PM_TABLES.map(t=>[t,structuredClone((window.DEMO_PM||{})[t]||[])]));}
  else{
   const next={};
   await Promise.all(PM_TABLES.map(async t=>{try{next[t]=C.rows(await grist.docApi.fetchTable(t));}catch(e){next[t]=[];state.missing.add(t);if(t==='Projets'||t==='Missions')state.error='Table '+t+' inaccessible : '+(e.message||e);}}));
   state.pm=next;
  }
  await loadMe();state.ready=true;
 }
 function ensure(){
  if(state.ready)return true;
  $('#view').innerHTML='<p class="empty" role="status">Chargement des projets et des missions…</p>';
  loadPM().catch(e=>{state.error='Lecture impossible : '+(e.message||e);state.ready=true;}).then(()=>render());
  return false;
 }

 /* ---------- Vues ---------- */
 const chips=(label,name,opts,cur)=>`<div class="chips" role="group" aria-label="${esc(label)}"><span class="lab">${esc(label)}</span>${opts.map(([v,t])=>`<button type="button" class="chip" data-f="${name}" data-v="${esc(v)}" aria-pressed="${cur===v}">${esc(t)}</button>`).join('')}</div>`;
 const miniProg=a=>`<div class="mini-prog" title="${a.done} sur ${a.total} mission(s) terminée(s)"><span class="track"><span class="fill" style="width:${a.pct}%"></span></span><b>${a.pct}&nbsp;%</b></div>`;
 const avM=m=>typeof m.AvancementEffectif==='number'?m.AvancementEffectif:(m.Statut==='Terminée'?100:Math.min(100,Math.max(0,Number(m.Avancement)||0)));
 const miniM=m=>{const n=avM(m);return `<div class="mini-prog"><span class="track"><span class="fill" style="width:${n}%"></span></span><b>${n}&nbsp;%</b></div>`;};
 const SOURCES_LIEN=['Réseau interne','Resana','Fichier partagé','Site web','Autre'];
 const isWeb=u=>/^https?:\/\//i.test(u||'');
 const docsDe=o=>state.pm.Documents.filter(d=>o.Statut!==undefined&&o.ProjetUID!==undefined&&o.Intitule!==undefined?d.MissionUID===o.UID:(d.ProjetUID===o.UID&&!d.MissionUID)).sort((a,b)=>String(b.AjouteLe||'').localeCompare(String(a.AjouteLe||'')));
 const docsProjet=p=>state.pm.Documents.filter(d=>d.ProjetUID===p.UID||missionsDe(p).some(m=>m.UID===d.MissionUID)).sort((a,b)=>String(b.AjouteLe||'').localeCompare(String(a.AjouteLe||'')));
 const hasFile=d=>Array.isArray(d.Fichier)&&d.Fichier.length>1;
 const docLink=d=>{const dl=hasFile(d)?`<button type="button" class="linklike" data-ed="dl-doc" data-id="${d.id}">Télécharger le fichier</button>`:'';
  if(!d.Url)return `<span>${esc(d.Titre||'Fichier')}</span> ${dl}`;
  return (isWeb(d.Url)?`<a href="${esc(d.Url)}" target="_blank" rel="noopener noreferrer">${esc(d.Titre||d.Url)}</a>`:`<span>${esc(d.Titre||d.Url)}</span> <button type="button" class="linklike" data-ed="copy-url" data-url="${esc(d.Url)}">Copier le chemin</button>`)+' '+dl;};
 const espaceCard=(o,can,attr)=>{const e=state.pm.Documents.find(d=>d.Type==='Espace documentaire'&&(o.Titre!==undefined?(d.ProjetUID===o.UID&&!d.MissionUID):d.MissionUID===o.UID));return `<div class="espace"><div><small>Espace documentaire</small>${e?docLink(e):'<span class="muted">Aucun espace défini</span>'}${e&&e.Description?`<br><small>${esc(e.Description)}</small>`:''}</div>${!e&&can?`<button type="button" data-ed="add-doc" ${attr} data-type="Espace documentaire">Définir l’espace documentaire</button>`:''}</div>`;};
 function docsTable(ds,canDel,withCible){
  if(!ds.length)return '<p class="empty">Aucun document ni lien.</p>';
  return `<div class="tablewrap"><table><thead><tr><th>Document</th><th>Type</th><th>Source</th>${withCible?'<th>Rattaché à</th>':''}<th>Ajouté</th><th></th></tr></thead><tbody>${ds.map(d=>{const m=d.MissionUID&&byUid('Missions',d.MissionUID);return `<tr><td>${docLink(d)}${d.Description?`<br><small>${esc(d.Description)}</small>`:''}</td><td>${esc(d.Type||'')}</td><td>${tag(d.Source||'Autre','tag-none')}</td>${withCible?`<td>${m?esc(m.Intitule):'Projet'}</td>`:''}<td>${dFr(String(d.AjouteLe||'').slice(0,10))}<br><small>${esc(personne(d.AjouteParUID))}</small></td><td>${canDel(d)?`<button type="button" class="linklike" data-ed="rm-doc" data-id="${d.id}">Retirer</button>`:''}</td></tr>`;}).join('')}</tbody></table></div>`;
 }
 const isoD=v=>{if(v===null||v===undefined||v==='')return '';if(typeof v==='number')return new Date(v*1000).toISOString().slice(0,10);return String(v).slice(0,10);};
 const cibleKey=o=>o.Titre!==undefined?'ProjetUID':'MissionUID';
 const byOrdre=(a,b)=>(Number(a.Ordre)||0)-(Number(b.Ordre)||0)||String(a.UID).localeCompare(String(b.UID));
 const sectionsDe=o=>(state.pm.NoteSections||[]).filter(s=>s[cibleKey(o)]===o.UID).sort(byOrdre);
 const pointsDe=o=>(state.pm.NotePoints||[]).filter(n=>n[cibleKey(o)]===o.UID).sort((a,b)=>String(isoD(b.DateNote)).localeCompare(String(isoD(a.DateNote)))||String(b.CreeLe||'').localeCompare(String(a.CreeLe||'')));
 function notePanel(o){
  const mis=o.Titre===undefined,ed=mis?canM(o):canP(o),k=mis?'mission':'projet',ss=sectionsDe(o),ps=pointsDe(o);
  const sec=ss.length?ss.map((s,i)=>`<article class="nsec"><h4>${i+1}. ${esc(String(s.Titre||'').toLocaleUpperCase('fr-FR'))}</h4><p>${esc(s.Contenu||'').replace(/\n/g,'<br>')}</p>${s.ProchainesEtapes?`<p><strong>Prochaines étapes :</strong><br>${esc(s.ProchainesEtapes).replace(/\n/g,'<br>')}</p>`:''}<small>Mise à jour le ${dFr(String(s.ModifieLe||'').slice(0,10))} par ${esc(personne(s.ModifieParUID))}</small>${ed?` <button type="button" class="linklike" data-ed="edit-section" data-id="${s.id}">Modifier</button>`:''}</article>`).join(''):'<p class="empty">Aucune section. La note se construit par thèmes : historique et enjeux, avancement, points ouverts, besoins…</p>';
  const pts=ps.length?`<h4>Points d’étape figés</h4><ul class="plist">${ps.map(n=>`<li><strong>${dFr(isoD(n.DateNote))}</strong> · ${esc(n.Objet||'Point d’étape')} <small>${esc(personne(n.AuteurUID))}</small> <button type="button" class="linklike" data-ed="view-point" data-id="${n.id}">Ouvrir</button></li>`).join('')}</ul>`:'';
  return `<section class="panel"><h3>Note de filage <small>${ss.length} section(s) · ${ps.length} point(s) d’étape</small><span class="h3-actions">${ss.length?`<button type="button" class="secondary" data-ed="view-note" data-${k}="${esc(o.UID)}">Voir la note</button>`:''}${ed?`<button type="button" class="secondary" data-ed="add-section" data-${k}="${esc(o.UID)}">+ Section</button>`:''}${ed&&ss.length?`<button type="button" class="secondary" data-ed="add-point" data-${k}="${esc(o.UID)}">Figer un point d’étape</button>`:''}</span></h3>${sec}${pts}</section>`;
 }
 function missionTable(ms,withProject){
  return `<div class="tablewrap"><table><thead><tr><th>Référence</th><th>Mission</th>${withProject?'<th>Projet</th>':''}<th>État</th><th>Avancement</th><th>Échéance</th><th>Service</th><th>Responsable</th></tr></thead><tbody>${ms.map(m=>{const p=byUid('Projets',m.ProjetUID);return `<tr><td>${esc(ref(m,'M'))}</td><td><button class="linklike" data-pm-mission="${m.id}">${esc(m.Intitule)}</button></td>${withProject?`<td>${p?esc(p.Titre):'<em>Mission ponctuelle</em>'}</td>`:''}<td>${etat(m)}</td><td>${miniM(m)}</td><td>${dFr(m.EcheanceCourante)}</td><td>${esc(entite(m.EntitePiloteUID))}</td><td>${esc(personne(m.ResponsableUID))}</td></tr>`;}).join('')}</tbody></table></div>`;
 }
 function head(){
  const nP=state.pm.Projets.length,nM=state.pm.Missions.length;
  return `<div class="page-head"><div><h2>Travaux</h2><p>Projets et missions auxquels votre profil donne accès.</p></div><div class="seg" role="group" aria-label="Affichage"><button type="button" data-pm-view="projets" aria-pressed="${tab==='projets'}">Projets (${nP})</button><button type="button" data-pm-view="missions" aria-pressed="${tab==='missions'}">Missions (${nM})</button></div></div>${canCreate()?`<div class="actions create"><button type="button" data-ed="new-mission">+ Nouvelle mission</button><button type="button" class="secondary" data-ed="new-projet">+ Nouveau projet</button></div>`:''}${state.error?`<div class="notice" role="alert">${esc(state.error)}</div>`:''}`;
 }
 const scopeOpts=what=>[['tous','Tous'],['moi','Mes '+what],['service','Mon service']];
 const meNote=()=>state.me.error&&(state.m.scope!=='tous'||state.p.scope!=='tous')?`<div class="notice" role="status">${esc(state.me.error)}</div>`:'';
 /* ---------- Gantt (T3) : lignes construites depuis les missions et jalons lisibles ---------- */
 const etatGantt=m=>m.Statut==='Terminée'?'done':retard(m)?'late':['Suspendue','En attente interne','En attente externe'].includes(m.Statut)?'wait':m.Statut==='À engager'?'todo':'run';
 /* Dépendance (MIS-06) : la mission source précède la cible ; alerte si la cible est prévue avant la fin de sa source. */
 function alertesDe(m){
  return state.pm.MissionsLiens.filter(l=>l.Type==='Dépendance'&&l.MissionCibleUID===m.UID).map(l=>byUid('Missions',l.MissionSourceUID)).filter(s=>{if(!s||closed(s)||closed(m))return false;const fin=toDate(s.EcheanceCourante),debut=toDate(m.DateDebut)||toDate(m.EcheanceCourante);return retard(s)||(!!fin&&!!debut&&fin>debut);}).map(s=>'dépend de « '+s.Intitule+' », '+(retard(s)?'en retard':'qui se termine après son démarrage'));
 }
 const ligneMission=(m,level)=>({kind:'mission',level,id:m.id,label:m.Intitule,sub:personne(m.ResponsableUID),start:toDate(m.DateDebut),end:toDate(m.EcheanceCourante),initialEnd:toDate(m.EcheanceInitiale),pct:avM(m),state:etatGantt(m),warnings:alertesDe(m)});
 const ligneJalon=(j,level)=>({kind:'jalon',level,label:j.Titre,sub:'Jalon',end:toDate(j.Echeance),state:j.Etat==='Atteint'?'done':toDate(j.Echeance)<today()?'late':'run'});
 const parDebut=(a,b)=>((a.start||a.end)?.getTime()??9e15)-((b.start||b.end)?.getTime()??9e15);
 const lignesMissions=(ms,level)=>ms.filter(m=>m.Statut!=='Annulée').map(m=>ligneMission(m,level)).sort(parDebut);
 const jalonsDe=p=>state.pm.Jalons.filter(j=>j.ProjetUID===p.UID||missionsDe(p).some(m=>m.UID===j.MissionUID)).map(j=>ligneJalon(j,1));
 function lignesProjet(p){return [...lignesMissions(missionsDe(p),1),...jalonsDe(p)].sort(parDebut);}
 function enteteProjet(p){
  const a=avancement(p),ms=missionsDe(p),fin=toDate(p.DateFin);
  return {kind:'projet',level:0,id:p.id,label:p.Titre,sub:personne(p.ResponsableUID),start:toDate(p.DateDebut),end:fin,pct:a.pct,state:p.Statut==='Terminé'?'done':ms.some(retard)||(fin&&fin<today()&&p.Statut==='En cours')?'late':p.Statut==='Suspendu'?'wait':'run'};
 }
 const ganttHtml=(rows,label,empty)=>window.PortailGantt.html(rows,{today:today(),label,empty,labelAttr:r=>r.kind==='mission'?`data-pm-mission="${r.id}"`:r.kind==='projet'?`data-pm-projet="${r.id}"`:''});
 const vueSeg=(cur,attr)=>`<div class="seg seg-vue" role="group" aria-label="Présentation"><button type="button" ${attr}="liste" aria-pressed="${cur==='liste'}">Liste</button><button type="button" ${attr}="gantt" aria-pressed="${cur==='gantt'}">Gantt</button></div>`;
 function projetsView(){
  const f=state.p,q=C.norm(f.q||'');
  const rows=state.pm.Projets.filter(p=>(!f.statut||p.Statut===f.statut)&&(!f.service||p.EntitePiloteUID===f.service)&&(f.scope==='tous'||(f.scope==='moi'?isMineP(p):inService(p)))&&(!q||C.norm([p.Titre,ref(p,'P'),personne(p.ResponsableUID),entite(p.EntitePiloteUID)].join(' ')).includes(q)));
  const statuts=[...new Set(state.pm.Projets.map(p=>p.Statut).filter(Boolean))];
  return head()+meNote()+`<div class="filters">${chips('Afficher','p-scope',scopeOpts('projets'),f.scope)}<input id="pf-q" type="search" aria-label="Rechercher un projet" placeholder="Rechercher un projet…" value="${esc(f.q)}"><select id="pf-s" aria-label="Statut du projet"><option value="">Tous les statuts</option>${statuts.map(s=>`<option ${s===f.statut?'selected':''}>${esc(s)}</option>`).join('')}</select>${f.service?`<button type="button" class="chip" data-pm-service="" aria-label="Retirer le filtre sur le service">Service : ${esc(entite(f.service))} ✕</button>`:''}</div>
  <div class="resume-bar"><p class="resume">${rows.length} projet(s) affiché(s).</p>${vueSeg(f.pres,'data-pm-pres-p')}</div>
  <section class="panel">${f.pres==='gantt'?ganttHtml(rows.flatMap(p=>[enteteProjet(p),...lignesProjet(p)]),'Gantt des projets','Aucun projet ne correspond à ces critères.'):rows.length?`<div class="tablewrap"><table><thead><tr><th>Référence</th><th>Projet</th><th>Statut</th><th>Service pilote</th><th>Responsable</th><th>Avancement</th><th>Missions</th></tr></thead><tbody>${rows.map(p=>{const ms=missionsDe(p),r=ms.filter(retard).length;return `<tr><td>${esc(ref(p,'P'))}</td><td><button class="linklike" data-pm-projet="${p.id}">${esc(p.Titre)}</button><br><small>${esc(p.Type||'')}</small></td><td>${statutTag(p.Statut)}</td><td>${esc(entite(p.EntitePiloteUID))}</td><td>${esc(personne(p.ResponsableUID))}</td><td>${miniProg(avancement(p))}</td><td><button class="linklike" data-pm-drill="${esc(p.UID)}">${ms.length} mission(s) →</button>${r?'<br>'+tag(r+' en retard','tag-late'):''}</td></tr>`;}).join('')}</tbody></table></div>`:'<p class="empty">Aucun projet ne correspond à ces critères.</p>'}</section>
  <p class="resume">Les totaux et l’avancement ne portent que sur les missions que vous pouvez lire.</p>`;
 }
 function personneSelect(){
  const uids=[...new Set(state.pm.Missions.flatMap(concernes))].sort((a,b)=>personne(a).localeCompare(personne(b),'fr'));
  return `<select id="mf-p" aria-label="Personne désignée"><option value="">Toutes les personnes</option>${uids.map(u=>`<option value="${esc(u)}" ${u===state.m.personne?'selected':''}>${esc(personne(u))}</option>`).join('')}</select>`;
 }
 function missionsView(){
  const f=state.m,q=C.norm(f.q||''),proj=f.projet&&byUid('Projets',f.projet);
  const rows=state.pm.Missions.filter(m=>(!f.statut||m.Statut===f.statut)&&(!f.projet||m.ProjetUID===f.projet)&&(!f.service||m.EntitePiloteUID===f.service)&&(!f.personne||concernes(m).includes(f.personne))&&(f.scope==='tous'||(f.scope==='moi'?isMineM(m):inService(m)))&&(!q||C.norm([m.Intitule,ref(m,'M'),personne(m.ResponsableUID)].join(' ')).includes(q))&&(f.vue===''||(f.vue==='retard'&&retard(m))||(f.vue==='sans'&&sansEch(m))||(f.vue==='ouvertes'&&!closed(m)))).sort(compact);
  return head()+meNote()+`<div class="filters">${chips('Afficher','m-scope',scopeOpts('missions'),f.scope)}${chips('Situation','m-vue',[['','Toutes'],['ouvertes','Ouvertes'],['retard','En retard'],['sans','Sans échéance']],f.vue)}</div>
  <div class="filters"><input id="mf-q" type="search" aria-label="Rechercher une mission" placeholder="Rechercher une mission…" value="${esc(f.q)}"><select id="mf-s" aria-label="Statut de la mission"><option value="">Tous les statuts</option>${STATUTS_MISSION.map(s=>`<option ${s===f.statut?'selected':''}>${esc(s)}</option>`).join('')}</select>${personneSelect()}${f.service?`<button type="button" class="chip" data-pm-service="" aria-label="Retirer le filtre sur le service">Service : ${esc(entite(f.service))} ✕</button>`:''}${proj?`<button type="button" class="chip" data-pm-drill="" aria-label="Retirer le filtre sur le projet">Projet : ${esc(proj.Titre)} ✕</button>`:''}</div>
  <div class="resume-bar"><p class="resume">${rows.length} mission(s) affichée(s).</p>${vueSeg(f.pres,'data-pm-pres-m')}</div>
  <section class="panel">${f.pres==='gantt'?ganttHtml(lignesMissions(rows,0),'Gantt des missions','Aucune mission ne correspond à ces critères.'):rows.length?missionTable(rows,!proj):'<p class="empty">Aucune mission ne correspond à ces critères.</p>'}</section>`;
 }
 function projetFiche(p){
  const ms=missionsDe(p).sort(compact),jal=state.pm.Jalons.filter(j=>j.ProjetUID===p.UID&&!j.MissionUID),acc=state.pm.ProjetsAcces.filter(a=>a.ProjetUID===p.UID),a=avancement(p);
  return `<button class="secondary back" id="pm-back">← Retour aux projets</button><div class="page-head"><div><h2>${esc(p.Titre)}</h2><p>${esc(ref(p,'P'))} · ${esc(p.Type||'')}</p></div><div>${statutTag(p.Statut)}${window.PortailValidation.tag(p)}</div></div>
  ${canP(p)?`<div class="actions"><button type="button" data-ed="edit-projet" data-id="${p.id}">Modifier</button><button type="button" class="secondary" data-ed="new-mission" data-projet="${esc(p.UID)}">+ Mission dans ce projet</button></div>`:''}
  <div class="fiche-meta"><div><small>Service pilote</small>${esc(entite(p.EntitePiloteUID))}</div>${p.ActionUID&&window.PortailPlan.nameOf(p.ActionUID)?`<div><small>Plan d’action</small>${esc(window.PortailPlan.nameOf(p.ActionUID))}</div>`:''}<div><small>Responsable</small>${esc(personne(p.ResponsableUID))}</div><div><small>Superviseur</small>${esc(personne(p.SuperviseurUID||p.ResponsableUID))}</div><div><small>Valideur</small>${esc(personne(p.ValideurUID))}</div><div><small>Période</small>${dFr(p.DateDebut)} → ${toDate(p.DateFin)?dFr(p.DateFin):'sans date de fin'}</div><div><small>Priorité · visibilité</small>${esc(p.Priorite||'—')} · ${esc(p.Visibilite||'—')}</div><div><small>Avancement</small>${miniProg(a)}<small>${a.done} / ${a.total} mission(s)</small></div></div>
  <section class="panel"><h3>Contexte et objectifs</h3>${p.Contexte!==undefined&&p.Contexte!==null?`<p><strong>Contexte :</strong> ${esc(p.Contexte||'—')}</p><p><strong>Objectifs :</strong> ${esc(p.Objectifs||'—')}</p><p><strong>Attendus :</strong> ${esc(p.Attendus||'—')}</p>`:'<p class="empty">Réservés aux membres du projet.</p>'}</section>
  ${window.PortailValidation.panel(p)}
  <section class="panel"><h3>Missions du projet <small>${ms.length} lisible(s)</small></h3>${ms.length?missionTable(ms,false):'<p class="empty">Aucune mission lisible.</p>'}</section>
  <section class="panel"><h3>Gantt du projet</h3>${ganttHtml(lignesProjet(p),'Gantt du projet '+p.Titre,'Aucune mission ni jalon à représenter.')}</section>
  ${notePanel(p)}
  <section class="panel"><h3>Documents et liens du projet <small>${docsProjet(p).length}</small>${canP(p)?`<button type="button" class="secondary" data-ed="add-doc" data-projet="${esc(p.UID)}">+ Ajouter un document ou un lien</button>`:''}</h3>${espaceCard(p,canP(p),`data-projet="${esc(p.UID)}"`)}${docsTable(docsProjet(p).filter(d=>d.Type!=='Espace documentaire'),d=>canPG(p)||d.AjouteParUID===state.me.uid,true)}</section>
  <section class="panel"><h3>Jalons</h3>${jal.length?'<ul>'+jal.map(j=>`<li>${esc(j.Titre)} · ${dFr(j.Echeance)} · ${esc(j.Etat||'')}</li>`).join('')+'</ul>':'<p class="empty">Aucun jalon.</p>'}</section>
  ${acc.length?`<section class="panel"><h3>Accès ajoutés</h3><ul>${acc.map(x=>`<li>${esc(x.EntiteUID?entite(x.EntiteUID):x.PersonneUID?personne(x.PersonneUID):'Invité : '+x.CourrielInvite)} · ${esc(x.Droit||'')}${x.DateFin?' · jusqu’au '+dFr(x.DateFin):''}</li>`).join('')}</ul></section>`:''}`;
 }
 function missionFiche(m){
  const p=byUid('Projets',m.ProjetUID),jal=state.pm.Jalons.filter(j=>j.MissionUID===m.UID),liens=state.pm.MissionsLiens.filter(l=>l.MissionSourceUID===m.UID||l.MissionCibleUID===m.UID),part=state.pm.MissionsPartenaires.filter(x=>x.MissionUID===m.UID),acc=state.pm.MissionsAcces.filter(a=>a.MissionUID===m.UID);
  const nom=uid=>{const x=byUid('Missions',uid);return x?`${ref(x,'M')} · ${x.Intitule}`:'mission non accessible';};
  return `<button class="secondary back" id="pm-back">← Retour aux missions</button><div class="page-head"><div><h2>${esc(m.Intitule)}</h2><p>${esc(ref(m,'M'))} · Priorité ${esc(m.Priorite||'—')} · Visibilité ${esc(m.Visibilite||'—')}</p></div><div>${etat(m)}</div></div>
  <nav class="sub" aria-label="Fiche mission"><button role="tab" aria-selected="true">Synthèse</button><button role="tab" disabled title="Lot 2">Fil de suivi</button><button role="tab" disabled title="Lot 2">Actions</button><button role="tab" disabled title="Lot 3">Documents</button><button role="tab" disabled title="Lot 3">Workflows</button></nav>
  ${canM(m)?`<div class="actions"><button type="button" data-ed="edit-mission" data-id="${m.id}">Modifier</button><button type="button" class="secondary" data-ed="avancement" data-id="${m.id}">Mettre à jour l’avancement</button><button type="button" class="secondary" data-ed="add-collab" data-id="${m.id}">Ajouter un collaborateur</button></div>`:''}
  <div class="fiche-meta"><div><small>Projet</small>${p?esc(ref(p,'P')+' · '+p.Titre):'<em>Mission ponctuelle (sans projet)</em>'}</div><div><small>Service pilote</small>${esc(entite(m.EntitePiloteUID))}</div>${m.ActionUID&&window.PortailPlan.nameOf(m.ActionUID)?`<div><small>Plan d’action</small>${esc(window.PortailPlan.nameOf(m.ActionUID))}</div>`:''}<div><small>Responsable</small>${esc(personne(m.ResponsableUID))}</div><div><small>Superviseur</small>${esc(personne(supUid(m)))}</div><div><small>Valideur</small>${esc(personne(valUid(m)))}</div><div><small>Collaborateurs</small>${collabs(m).map(u=>esc(personne(u))+(canM(m)?` <button type="button" class="linklike" data-ed="rm-collab" data-id="${m.id}" data-uid="${esc(u)}" aria-label="Retirer ${esc(personne(u))}">✕</button>`:'')).join(', ')||'—'}</div><div><small>Début</small>${dFr(m.DateDebut)}</div><div><small>Échéance initiale</small>${dFr(m.EcheanceInitiale)}</div><div><small>Échéance courante</small>${dFr(m.EcheanceCourante)}</div><div><small>Avancement</small>${miniM(m)}</div><div><small>Origine</small>${esc(m.Origine||'—')}</div></div>
  ${m.Contexte||m.Attendus?`<section class="panel">${m.Contexte?`<p><strong>Contexte :</strong> ${esc(m.Contexte)}</p>`:''}${m.Attendus?`<p><strong>Attendus :</strong> ${esc(m.Attendus)}</p>`:''}</section>`:''}
  ${m.MotifAttente||m.Resultat?`<section class="panel">${m.MotifAttente?`<p><strong>Motif d’attente :</strong> ${esc(m.MotifAttente)}</p>`:''}${m.Resultat?`<p><strong>Résultat :</strong> ${esc(m.Resultat)}</p>`:''}</section>`:''}
  ${window.PortailValidation.panel(m)}
  ${window.PortailRecurrence.panel(m)}
  ${notePanel(m)}
  <section class="panel"><h3>Documents et liens <small>${docsDe(m).length}</small>${canM(m)?`<button type="button" class="secondary" data-ed="add-doc" data-mission="${esc(m.UID)}">+ Ajouter un document ou un lien</button>`:''}</h3>${espaceCard(m,canM(m),`data-mission="${esc(m.UID)}"`)}${docsTable(docsDe(m).filter(d=>d.Type!=='Espace documentaire'),d=>canMG(m)||d.AjouteParUID===state.me.uid,false)}</section>
  ${liens.length?`<section class="panel"><h3>Liens</h3><ul>${liens.map(l=>l.MissionSourceUID===m.UID?`<li>${esc(l.Type)} → ${esc(nom(l.MissionCibleUID))}</li>`:`<li>${esc(nom(l.MissionSourceUID))} → ${esc(l.Type)} (cette mission)</li>`).join('')}</ul></section>`:''}
  ${jal.length?`<section class="panel"><h3>Jalons</h3><ul>${jal.map(j=>`<li>${esc(j.Titre)} · ${dFr(j.Echeance)} · ${esc(j.Etat||'')}</li>`).join('')}</ul></section>`:''}
  ${part.length?`<section class="panel"><h3>Partenaires</h3><ul>${part.map(x=>`<li>${esc(personne(x.PersonneUID))}</li>`).join('')}</ul></section>`:''}
  ${acc.length?`<section class="panel"><h3>Accès ajoutés</h3><ul>${acc.map(a=>`<li>${esc(a.EntiteUID?entite(a.EntiteUID):a.PersonneUID?personne(a.PersonneUID):'Invité : '+a.CourrielInvite)} · ${esc(a.Droit||'')}${a.DateFin?' · jusqu’au '+dFr(a.DateFin):''}</li>`).join('')}</ul></section>`:''}`;
 }
 function refocus(id){const e=$(id);if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length);}}
 function bind(){
  const go=fn=>()=>{fn();render();};
  document.querySelectorAll('[data-pm-pres-p]').forEach(b=>b.onclick=go(()=>{state.p.pres=b.dataset.pmPresP;}));
  document.querySelectorAll('[data-pm-pres-m]').forEach(b=>b.onclick=go(()=>{state.m.pres=b.dataset.pmPresM;}));
  document.querySelectorAll('[data-pm-view]').forEach(b=>b.onclick=go(()=>{tab=b.dataset.pmView;state.sel=null;}));
  document.querySelectorAll('[data-pm-projet]').forEach(b=>b.onclick=go(()=>{state.sel={t:'P',id:Number(b.dataset.pmProjet)};}));
  document.querySelectorAll('[data-pm-mission]').forEach(b=>b.onclick=go(()=>{state.sel={t:'M',id:Number(b.dataset.pmMission)};tab='missions';}));
  document.querySelectorAll('[data-pm-service]').forEach(b=>b.onclick=go(()=>{state.m.service=state.p.service=b.dataset.pmService;}));
  document.querySelectorAll('[data-pm-drill]').forEach(b=>b.onclick=go(()=>{state.m.projet=b.dataset.pmDrill;state.sel=null;tab='missions';}));
  document.querySelectorAll('[data-f]').forEach(b=>b.onclick=go(()=>{const [k,w]=b.dataset.f.split('-');(k==='p'?state.p:state.m)[w]=b.dataset.v;}));
  const back=$('#pm-back');if(back)back.onclick=go(()=>{const t=state.sel&&state.sel.t;state.sel=null;tab=t==='P'?'projets':'missions';});
  [['#pf-q',state.p,'q'],['#mf-q',state.m,'q']].forEach(([id,o,k])=>{const e=$(id);if(e)e.oninput=ev=>{o[k]=ev.target.value;render();refocus(id);};});
  const ps=$('#pf-s');if(ps)ps.onchange=ev=>{state.p.statut=ev.target.value;render();};
  const mp=$('#mf-p');if(mp)mp.onchange=ev=>{state.m.personne=ev.target.value;render();};
  const ms=$('#mf-s');if(ms)ms.onchange=ev=>{state.m.statut=ev.target.value;render();};
 }
 function travauxView(){
  if(!ensure())return;
  let html;
  if(state.sel&&state.sel.t==='P'&&byId('Projets',state.sel.id))html=projetFiche(byId('Projets',state.sel.id));
  else if(state.sel&&state.sel.t==='M'&&byId('Missions',state.sel.id))html=missionFiche(byId('Missions',state.sel.id));
  else html=tab==='projets'?projetsView():missionsView();
  $('#view').innerHTML=html;bind();window.PortailGantt.scrollToToday($('#view'));
 }
 const baseLoad=load;
 load=async function(){await baseLoad();try{await loadPM();}catch(e){state.error='Lecture des projets et missions impossible : '+(e.message||e);state.ready=true;}};
 window.PortailTravaux={state,ensure,travauxView,helpers:{sectionsDe,pointsDe,rolesDe,canM,canMG,canP,canPG,canCreate,supUid,valUid,collabs,concernes,avM,meOpt,loadPM,retard,sansEch,closed,avancement,isMineM,isMineP,inService,isChef,myEntites,personne,entite,ref,dFr,toDate,tag,statutTag,etat,missionsDe,byUid,compact,today},STATUTS_MISSION};
})();
