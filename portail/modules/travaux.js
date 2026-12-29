/* Portail BPAC · module « Travaux » (projets et missions réunis) : lecture seule.
   Les droits sont portés par les règles d'accès Grist : le widget n'affiche que les lignes que Grist renvoie. */
(function(){
 'use strict';
 const PM_TABLES=['Projets','ProjetsAcces','Missions','MissionsAcces','MissionsLiens','Jalons','MissionsPartenaires','Documents','NoteSections','NotePoints','Validations','PlanActions','Avis','Historique','Parametres','Applications','Absences','DroitsConges','Messages','AlertesLues','DossiersAgents','CoordonneesAgents','DocumentsAgents','FermeturesAcces'];
 const TZ='Europe/Paris',CLOSED=['Terminée','Annulée'],STATUTS_MISSION=['À engager','En cours','En attente interne','En attente externe','Suspendue','Terminée','Annulée'];
 const state={missing:new Set(),colonnes:{},pm:Object.fromEntries(PM_TABLES.map(t=>[t,[]])),ready:false,error:'',sel:null,
  me:{options:[],uid:'',error:'',loaded:false},
  m:{q:'',statut:'',scope:'tous',vue:'ouvertes',projet:'',service:'',personne:'',role:'',priorite:'',du:'',au:'',pres:'liste'},p:{q:'',statut:'',scope:'tous',service:'',priorite:'',pres:'liste'}};
 const fmtDay=new Intl.DateTimeFormat('fr-CA',{timeZone:TZ});
 const toDate=v=>{if(v===null||v===undefined||v==='')return null;if(typeof v==='number')return new Date(v*1000);const d=new Date(String(v).slice(0,10)+'T00:00:00');return isNaN(d)?null:d;};
 /* Jour civil à Paris : une date seule est rendue telle quelle, un horodatage (UTC) est ramené au fuseau de Paris. */
 const jourDe=v=>{if(v===null||v===undefined||v==='')return '';if(typeof v==='number')return fmtDay.format(new Date(v*1000));const s=String(v);if(!s.includes('T'))return s.slice(0,10);const d=new Date(s);return isNaN(d)?s.slice(0,10):fmtDay.format(d);};
 const dFr=v=>{const j=jourDe(v);return /^\d{4}-\d{2}-\d{2}$/.test(j)?j.split('-').reverse().join('/'):'—';};
 const jourCourant=()=>fmtDay.format(new Date());
 const today=()=>new Date(jourCourant()+'T00:00:00');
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
 const pl=(n,un,plusieurs)=>n+' '+(n>1?plusieurs:un);
 /* Menu des actions secondaires : garde une seule action visible par ligne ou par fiche. */
 const menu=(items,label)=>items.length?`<details class="menu"><summary aria-label="${esc(label||'Autres actions')}" title="${esc(label||'Autres actions')}">⋯</summary><div>${items.join('')}</div></details>`:'';
 const statutTag=s=>tag(s,STATUT_CLS[s]||'');
 const etat=m=>statutTag(m.Statut)+(window.PortailValidation?window.PortailValidation.tag(m):'')+(window.PortailEchanges?window.PortailEchanges.tag(m):'')+(window.PortailRecurrence?window.PortailRecurrence.tag(m):'')+(retard(m)?' '+tag('En retard','tag-late'):'')+(sansEch(m)?' '+tag('Sans échéance','tag-none'):'');

 /* Identité : le widget ne lit pas le courriel du compte ; la ligne Habilitations renvoyée par Grist désigne la personne. */
 const listIds=l=>(Array.isArray(l)?l:[]).filter(x=>typeof x==='number');
 async function loadMe(){
  const me=state.me;me.error='';
  if(!live){const ids=[...new Set(state.pm.Missions.map(m=>m.ResponsableUID).filter(Boolean))];const fonction=u=>((fullData.Personnes||[]).find(p=>p.UID===u)||{}).Fonction||'';
   me.options=ids.map((u,i)=>({uid:u,label:personne(u),profil:i===0||/chef de bureau/i.test(fonction(u))?'Chefferie':/^Chef /.test(fonction(u))?"Responsable d'entité":'Collaborateur',perm:null}));}
  else{
   try{const rows=C.rows(await grist.docApi.fetchTable('Habilitations'));me.lignes=rows;me.options=rows.filter(r=>r.PersonneUID).map(r=>({uid:r.PersonneUID,label:r.CourrielCompte||personne(r.PersonneUID),profil:r.ProfilPortail||'',perm:{ME:new Set(listIds(r.MissionsEdition)),MG:new Set(listIds(r.MissionsGestion)),PE:new Set(listIds(r.ProjetsEdition)),PG:new Set(listIds(r.ProjetsGestion)),PC:new Set(listIds(r.ProjetsComplet)),entUid:r.EntiteUIDCompte||'',circuit:r.CircuitAbsence||'',agents:new Set((Array.isArray(r.AgentsService)?r.AgentsService:[]).slice(1)),dossiers:new Set((Array.isArray(r.DossiersLisibles)?r.DossiersLisibles:[]).slice(1)),documents:new Set((Array.isArray(r.DocumentsGeres)?r.DocumentsGeres:[]).slice(1))}}));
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
 /* Partage d'une cible restreinte : réservé à ceux qui la gèrent. */
 const RESTREINTES=['Restreint','Chefferie'];
 const canShare=o=>o.Titre===undefined?canMG(o)||(canM(o)&&!RESTREINTES.includes(o.Visibilite)):canPG(o)||(canP(o)&&!RESTREINTES.includes(o.Visibilite));
 /* Gestion de l'annuaire : case « GestionAnnuaire » du compte. Tant que la colonne n'existe pas dans Grist, l'affichage reste inchangé. */
 function gereAnnuaire(){
  const l=state.me.lignes||[];if(!live||!l.some(r=>'GestionAnnuaire' in r))return true;
  const r=l.length===1?l[0]:l.find(x=>x.PersonneUID===state.me.uid);return !!(r&&r.GestionAnnuaire);
 }
 const canCreate=()=>['Chefferie','Coordination',"Responsable d'entité",'Collaborateur'].includes(meOpt().profil);
 const supUid=m=>m.SuperviseurUID||(byUid('Projets',m.ProjetUID)||{}).SuperviseurUID||(byUid('Projets',m.ProjetUID)||{}).ResponsableUID||'';
 const valUid=m=>m.ValideurUID||(byUid('Projets',m.ProjetUID)||{}).ValideurUID||'';
 /* Le responsable ne peut écarter le valideur désigné, propre ou hérité du projet ; la chefferie le peut. Même condition que la règle Grist. */
 const valideurProtege=o=>!!state.me.uid&&o.ResponsableUID===state.me.uid&&!!valUid(o)&&meOpt().profil!=='Chefferie';
 const collabs=m=>state.pm.MissionsAcces.filter(a=>a.MissionUID===m.UID&&a.PersonneUID&&a.Droit==='Édition').map(a=>a.PersonneUID);
 const collabsP=p=>state.pm.ProjetsAcces.filter(a=>a.ProjetUID===p.UID&&a.PersonneUID&&a.Droit==='Édition').map(a=>a.PersonneUID);
 /* Rôles d'une personne sur une mission (responsable, superviseur, valideur, collaborateur, partenaire). */
 const rolesDe=(m,uid)=>{const o=[];if(!uid)return o;if(m.ResponsableUID===uid)o.push('Responsable');if(supUid(m)===uid)o.push('Superviseur');if(valUid(m)===uid)o.push('Valideur');if(collabs(m).includes(uid))o.push('Collaborateur');if(partenaires(m).includes(uid))o.push('Partenaire');return o;};
 const concernes=m=>[...new Set([m.ResponsableUID,supUid(m),valUid(m),...collabs(m),...partenaires(m)].filter(Boolean))];
 const partenaires=m=>state.pm.MissionsPartenaires.filter(x=>x.MissionUID===m.UID).map(x=>x.PersonneUID);
 const isMineM=m=>rolesDe(m,state.me.uid).length>0;
 const isMineP=p=>!!state.me.uid&&([p.ResponsableUID,p.SuperviseurUID,p.ValideurUID].includes(state.me.uid)||missionsDe(p).some(isMineM));
 const inService=r=>myEntites().has(r.EntitePiloteUID);

 /* Démonstration : personnes et services fictifs auxquels renvoient les missions. */
 function seedDemo(){
  const d=window.DEMO_BPAC;if(!d)return;
  d.Entites.forEach(e=>{if(!fullData.Entites.some(x=>x.UID===e.UID))fullData.Entites.push({...e});});
  d.Personnes.forEach(p=>{if(!fullData.Personnes.some(x=>x.UID===p.UID))fullData.Personnes.push({...p});});
 }
 /* tables : relecture limitée après une écriture (voir relire) ; sans argument, tout est relu. */
 async function loadPM(tables){
  const cibles=tables||PM_TABLES;if(!tables){state.error='';state.missing=new Set();}
  if(!live){seedDemo();state.pm=Object.fromEntries(PM_TABLES.map(t=>[t,structuredClone((window.DEMO_PM||{})[t]||[])]));}
  else{
   const next={};
   await Promise.all(cibles.map(async t=>{try{const lu=await grist.docApi.fetchTable(t);state.colonnes[t]=Object.keys(lu);next[t]=C.rows(lu);}catch(e){next[t]=[];state.missing.add(t);if(t==='Projets'||t==='Missions')state.error='Table '+t+' inaccessible : '+(e.message||e);}}));
   state.pm={...state.pm,...next};if(!tables)state.luLe=new Date();
  }
  await loadMe();state.ready=true;
 }
 /* Une écriture courante ne change qu'un petit nombre de tables. Dès qu'elle peut modifier des droits de lecture
    (partage, visibilité, responsable, création, suppression), tout est relu. */
 const DERIVEES={Missions:['Projets','PlanActions'],Projets:['Missions','PlanActions'],Validations:['Missions','Projets']},SIMPLES=['Documents','NoteSections','NotePoints','Validations','Avis','Historique','Messages','AlertesLues','Jalons','MissionsPartenaires','Absences','DroitsConges','DossiersAgents','CoordonneesAgents','DocumentsAgents','FermeturesAcces'],DROITS=['ResponsableUID','SuperviseurUID','ValideurUID','Visibilite','EntitePiloteUID','ProjetUID'];
 function aRelire(actions){
  const l=new Set();
  for(const [op,t,,f] of actions){
   const fiche=['Missions','Projets'].includes(t)&&op==='UpdateRecord'&&!Object.keys(f||{}).some(k=>DROITS.includes(k));
   if(!fiche&&!SIMPLES.includes(t))return null;
   [t,...(DERIVEES[t]||[])].forEach(x=>l.add(x));
  }
  return [...l];
 }
 const relire=actions=>loadPM(aRelire(actions)||undefined);
 function ensure(){
  if(!live)seedDemo();
  if(state.ready)return true;
  $('#view').innerHTML='<p class="empty" role="status">Chargement des projets et des missions…</p>';
  loadPM().catch(e=>{state.error='Lecture impossible : '+(e.message||e);state.ready=true;}).then(()=>render());
  return false;
 }

 /* ---------- Vues ---------- */
 const chips=(label,name,opts,cur)=>`<div class="chips" role="group" aria-label="${esc(label)}">${opts.map(([v,t])=>`<button type="button" class="chip" data-f="${name}" data-v="${esc(v)}" aria-pressed="${cur===v}">${esc(t)}</button>`).join('')}</div>`;
 const miniProg=a=>`<div class="mini-prog" title="${a.done} sur ${pl(a.total,'mission terminée','missions terminées')}"><span class="track"><span class="fill" style="width:${a.pct}%"></span></span><b>${a.pct}&nbsp;%</b></div>`;
 const avM=m=>typeof m.AvancementEffectif==='number'?m.AvancementEffectif:(m.Statut==='Terminée'?100:Math.min(100,Math.max(0,Number(m.Avancement)||0)));
 const miniM=m=>{const n=avM(m);return `<div class="mini-prog"><span class="track"><span class="fill" style="width:${n}%"></span></span><b>${n}&nbsp;%</b></div>`;};
 const SOURCES_LIEN=['Réseau interne','Resana','Fichiers','Site web','Autre'];
 const isWeb=u=>/^https?:\/\//i.test(u||'');
 const docsDe=o=>state.pm.Documents.filter(d=>o.Statut!==undefined&&o.ProjetUID!==undefined&&o.Intitule!==undefined?d.MissionUID===o.UID:(d.ProjetUID===o.UID&&!d.MissionUID)).sort((a,b)=>String(b.AjouteLe||'').localeCompare(String(a.AjouteLe||'')));
 const docsProjet=p=>state.pm.Documents.filter(d=>d.ProjetUID===p.UID||missionsDe(p).some(m=>m.UID===d.MissionUID)).sort((a,b)=>String(b.AjouteLe||'').localeCompare(String(a.AjouteLe||'')));
 const hasFile=d=>Array.isArray(d.Fichier)&&d.Fichier.length>1;
 const docLink=d=>{const dl=hasFile(d)?`<button type="button" class="linklike" data-ed="dl-doc" data-id="${d.id}">Télécharger le fichier</button>`:'';
  if(!d.Url)return `<span>${esc(d.Titre||'Fichier')}</span> ${dl}`;
  return (isWeb(d.Url)?`<a href="${esc(d.Url)}" target="_blank" rel="noopener noreferrer">${esc(d.Titre||d.Url)}</a>`:`<span>${esc(d.Titre||d.Url)}</span> <button type="button" class="linklike" data-ed="copy-url" data-url="${esc(d.Url)}">Copier le chemin</button>`)+' '+dl;};
 const espaceDe=o=>state.pm.Documents.find(d=>d.Type==='Espace documentaire'&&(o.Titre!==undefined?(d.ProjetUID===o.UID&&!d.MissionUID):d.MissionUID===o.UID));
 /* L'adresse de l'espace du service est lue dans Grist : elle n'est pas publiée avec le code. */
 const espaceService=()=>{const u=String((state.pm.Parametres.find(r=>r.Cle==='UrlEspaceFichiers')||{}).Valeur||'').trim();return /^https:\/\//.test(u)?u:'';};
 function docsPanel(o,ds,can,canDel,attr,withCible){
  const e=espaceDe(o),l=ds.filter(d=>d.Type!=='Espace documentaire'),service=espaceService();
  return `<section class="panel"><h3><span>Documents <small>${l.length||''}</small></span>${can?`<span class="h3-actions"><button type="button" class="secondary btn-s" data-ed="add-doc" ${attr}>+ Document ou lien</button>${e?'':menu([`<button type="button" data-ed="add-doc" ${attr} data-type="Espace documentaire">Lier le dossier partagé</button>`])}</span>`:''}</h3>${e?`<div class="espace"><div><small>Dossier partagé</small>${docLink(e)}${e.Description?`<small>${esc(e.Description)}</small>`:''}</div></div>`:service?`<div class="espace"><div><small>Dossier partagé non lié</small><a href="${esc(service)}" target="_blank" rel="noopener noreferrer">Ouvrir « Fichiers » du service</a></div></div>`:''}${l.length||!e?docsTable(l,canDel,withCible):''}</section>`;
 }
 function docsTable(ds,canDel,withCible){
  if(!ds.length)return '<p class="empty">Aucun document pour l’instant.</p>';
  return `<div class="tablewrap"><table class="rtable"><thead><tr><th>Document</th><th>Type</th><th>Source</th>${withCible?'<th>Rattaché à</th>':''}<th>Ajouté</th><th><span class="sr">Action</span></th></tr></thead><tbody>${ds.map(d=>{const m=d.MissionUID&&byUid('Missions',d.MissionUID);return `<tr><td>${docLink(d)}${d.Description?`<br><small>${esc(d.Description)}</small>`:''}</td><td>${esc(d.Type||'')}</td><td>${tag(d.Source||'Autre','tag-none')}</td>${withCible?`<td>${m?esc(m.Intitule):'Projet'}</td>`:''}<td>${dFr(d.AjouteLe)}<br><small>${esc(personne(d.AjouteParUID))}</small></td><td>${canDel(d)?`<button type="button" class="linklike" data-ed="rm-doc" data-id="${d.id}">Retirer</button>`:''}</td></tr>`;}).join('')}</tbody></table></div>`;
 }
 const isoD=v=>{if(v===null||v===undefined||v==='')return '';if(typeof v==='number')return new Date(v*1000).toISOString().slice(0,10);return String(v).slice(0,10);};
 const cibleKey=o=>o.Titre!==undefined?'ProjetUID':'MissionUID';
 const byOrdre=(a,b)=>(Number(a.Ordre)||0)-(Number(b.Ordre)||0)||String(a.UID).localeCompare(String(b.UID));
 const sectionsDe=o=>(state.pm.NoteSections||[]).filter(s=>s[cibleKey(o)]===o.UID).sort(byOrdre);
 const pointsDe=o=>(state.pm.NotePoints||[]).filter(n=>n[cibleKey(o)]===o.UID).sort((a,b)=>String(isoD(b.DateNote)).localeCompare(String(isoD(a.DateNote)))||String(b.CreeLe||'').localeCompare(String(a.CreeLe||'')));
 function notePanel(o){
  const mis=o.Titre===undefined,ed=mis?canM(o):canP(o),k=mis?'mission':'projet',ss=sectionsDe(o),ps=pointsDe(o);
  const sec=ss.length?ss.map((s,i)=>`<article class="nsec"><h4>${i+1}. ${esc(String(s.Titre||'').toLocaleUpperCase('fr-FR'))}</h4><p>${esc(s.Contenu||'').replace(/\n/g,'<br>')}</p>${s.ProchainesEtapes?`<p><strong>Prochaines étapes :</strong><br>${esc(s.ProchainesEtapes).replace(/\n/g,'<br>')}</p>`:''}<small>Mise à jour le ${dFr(s.ModifieLe)} par ${esc(personne(s.ModifieParUID))}</small>${ed?` <button type="button" class="linklike" data-ed="edit-section" data-id="${s.id}">Modifier</button>`:''}</article>`).join(''):'<p class="empty">Aucune section. Ajoutez un thème : enjeux, avancement, points ouverts…</p>';
  const pts=ps.length?`<h4>Points d’étape figés</h4><ul class="plist">${ps.map(n=>`<li><strong>${dFr(isoD(n.DateNote))}</strong> · ${esc(n.Objet||'Point d’étape')} <small>${esc(personne(n.AuteurUID))}</small> <button type="button" class="linklike" data-ed="view-point" data-id="${n.id}">Ouvrir</button></li>`).join('')}</ul>`:'';
  const b=(a,l,c)=>`<button type="button" class="${c||'secondary btn-s'}" data-ed="${a}" data-${k}="${esc(o.UID)}">${l}</button>`;
  return `<section class="panel"><h3><span>Note de filage <small>${ps.length?pl(ps.length,'point d’étape','points d’étape'):''}</small></span><span class="h3-actions">${ss.length?b('view-note','Voir la note'):''}${ed?b('add-section','+ Section'):''}${ed&&ss.length?menu([b('add-point','Figer un point d’étape',' ')]):''}</span></h3>${sec}${pts}</section>`;
 }
 const lienM=(uid,role)=>{const m=byUid('Missions',uid);return `<small>${esc(role)}</small> ${m?`<button type="button" class="linklike" data-pm-mission="${m.id}">${esc(m.Intitule)}</button>`:'mission non accessible'}`;};
 function missionTable(ms,withProject){
  return `<div class="tablewrap"><table class="rtable rows travaux"><thead><tr><th>Mission</th><th>État</th><th>Avancement</th><th>Échéance</th><th>Responsable</th></tr></thead><tbody>${ms.map(m=>{const p=byUid('Projets',m.ProjetUID);return `<tr><td><button class="linklike strong" data-pm-mission="${m.id}">${esc(m.Intitule)}</button><small>${esc(ref(m,'M'))}${withProject?' · '+(p?esc(p.Titre):'Mission ponctuelle'):''}</small></td><td>${etat(m)}</td><td>${miniM(m)}</td><td>${dFr(m.EcheanceCourante)}</td><td>${esc(personne(m.ResponsableUID))}<small>${esc(entite(m.EntitePiloteUID))}</small></td></tr>`;}).join('')}</tbody></table></div>`;
 }
 function head(){
  const nP=state.pm.Projets.length,nM=state.pm.Missions.length,charge=tab==='charge',decisions=tab==='decisions',documents=tab==='documents',mis=tab!=='projets',peutCharge=window.PortailCharge.visible();
  return `<div class="page-head"><h2>Travaux</h2><div class="seg" role="group" aria-label="Affichage"><button type="button" data-pm-view="missions" aria-pressed="${mis&&!charge&&!decisions&&!documents}">Missions <small>${nM}</small></button><button type="button" data-pm-view="projets" aria-pressed="${!mis}">Projets <small>${nP}</small></button>${peutCharge?`<button type="button" data-pm-view="charge" aria-pressed="${charge}">Charge</button>`:''}${window.PortailDecisions.visible()?`<button type="button" data-pm-view="decisions" aria-pressed="${decisions}">Décisions <small>${window.PortailDecisions.nombre()}</small></button>`:''}${window.PortailDocuments.visible()?`<button type="button" data-pm-view="documents" aria-pressed="${documents}">Documents <small>${window.PortailDocuments.nombre()}</small></button>`:''}</div>${canCreate()?`<button type="button" class="push" data-ed="${mis?'new-mission':'new-projet'}">${mis?'+ Nouvelle mission':'+ Nouveau projet'}</button>`:''}</div>${state.error?`<div class="notice" role="alert">${esc(state.error)}</div>`:''}`;
 }
 const FILTRES_M={q:'',statut:'',scope:'tous',vue:'ouvertes',projet:'',service:'',personne:'',role:'',priorite:'',du:'',au:''},FILTRES_P={q:'',statut:'',scope:'tous',service:'',priorite:''};
 const filtre=(f,base)=>Object.keys(base).some(k=>f[k]!==base[k]);
 const bilan=(n,un,plusieurs,actif)=>`<p class="resume" role="status">${n?pl(n,un,plusieurs):''}${actif&&n?` · <button type="button" class="linklike" data-pm-reset>Réinitialiser les filtres</button>`:''}</p>`;
 const vide=(quoi,actif)=>`<div class="vide"><p>${actif?'Aucun résultat pour ces filtres.':quoi}</p>${actif?'<button type="button" class="secondary" data-pm-reset>Réinitialiser les filtres</button>':''}</div>`;
 const scopeOpts=what=>[['tous','Tout le bureau'],['service','Mon service'],['moi','Mes '+what]];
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
 const jalonsDe=p=>state.pm.Jalons.filter(j=>j.Etat!=='Abandonné'&&(j.ProjetUID===p.UID||missionsDe(p).some(m=>m.UID===j.MissionUID))).map(j=>ligneJalon(j,1));
 function lignesProjet(p){return [...lignesMissions(missionsDe(p),1),...jalonsDe(p)].sort(parDebut);}
 function enteteProjet(p){
  const a=avancement(p),ms=missionsDe(p),fin=toDate(p.DateFin);
  return {kind:'projet',level:0,id:p.id,label:p.Titre,sub:personne(p.ResponsableUID),start:toDate(p.DateDebut),end:fin,pct:a.pct,state:p.Statut==='Terminé'?'done':ms.some(retard)||(fin&&fin<today()&&p.Statut==='En cours')?'late':p.Statut==='Suspendu'?'wait':'run'};
 }
 const ganttHtml=(rows,label,empty)=>window.PortailGantt.html(rows,{today:today(),label,empty,labelAttr:r=>r.kind==='mission'?`data-pm-mission="${r.id}"`:r.kind==='projet'?`data-pm-projet="${r.id}"`:''});
 const vueSeg=(cur,attr)=>`<div class="seg seg-vue" role="group" aria-label="Présentation"><button type="button" ${attr}="liste" aria-pressed="${cur==='liste'}">Liste</button><button type="button" ${attr}="gantt" aria-pressed="${cur==='gantt'}">Gantt</button></div>`;
 /* Filtres communs : priorité, service pilote et, pour les missions, échéance comprise entre deux dates. */
 const PRIORITES=['Urgente','Haute','Normale','Basse'];
 const choixPriorite=(id,v)=>`<select id="${id}" aria-label="Priorité"><option value="">Toutes les priorités</option>${PRIORITES.map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('')}</select>`;
 const choixService=(id,v,l)=>{const u=[...new Set(l.map(x=>x.EntitePiloteUID).filter(Boolean))].sort((a,b)=>entite(a).localeCompare(entite(b),'fr'));return `<select id="${id}" aria-label="Service pilote"><option value="">Tous les services</option>${u.map(x=>`<option value="${esc(x)}" ${x===v?'selected':''}>${esc(entite(x))}</option>`).join('')}</select>`;};
 const exporter=(k,l)=>menu(l.map(([c,t])=>window.PortailExports.bouton(c,t)),'Exporter la liste');
 function projetsFiltres(){
  const f=state.p,q=C.norm(f.q||'');
  return state.pm.Projets.filter(p=>(!f.priorite||(p.Priorite||'Normale')===f.priorite)&&(!f.statut||p.Statut===f.statut)&&(!f.service||p.EntitePiloteUID===f.service)&&(f.scope==='tous'||(f.scope==='moi'?isMineP(p):inService(p)))&&(!q||C.norm([p.Titre,ref(p,'P'),personne(p.ResponsableUID),entite(p.EntitePiloteUID)].join(' ')).includes(q)));
 }
 function projetsView(){
  const f=state.p,rows=projetsFiltres();
  const statuts=[...new Set(state.pm.Projets.map(p=>p.Statut).filter(Boolean))];
  const actif=filtre(f,FILTRES_P);
  return head()+meNote()+`<div class="bar"><input id="pf-q" type="search" aria-label="Rechercher un projet" placeholder="Rechercher un projet…" value="${esc(f.q)}">${vueSeg(f.pres,'data-pm-pres-p')}${exporter('p',[['projets','Exporter la liste (tableur)']])}</div>
  <div class="filters">${chips('Périmètre','p-scope',scopeOpts('projets'),f.scope)}${statuts.length>1?`<select id="pf-s" aria-label="Statut du projet"><option value="">Tous les statuts</option>${statuts.map(s=>`<option ${s===f.statut?'selected':''}>${esc(s)}</option>`).join('')}</select>`:''}${choixService('pf-e',f.service,state.pm.Projets)}${choixPriorite('pf-pr',f.priorite)}</div>
  ${bilan(rows.length,'projet','projets',actif)}
  <section class="panel">${!rows.length?vide('Aucun projet pour l’instant.',actif):f.pres==='gantt'?ganttHtml(rows.flatMap(p=>[enteteProjet(p),...lignesProjet(p)]),'Gantt des projets','Aucun projet ne correspond à ces critères.'):`<div class="tablewrap"><table class="rtable rows travaux"><thead><tr><th>Projet</th><th>Statut</th><th>Avancement</th><th>Missions</th><th>Responsable</th></tr></thead><tbody>${rows.map(p=>{const ms=missionsDe(p),r=ms.filter(retard).length;return `<tr><td><button class="linklike strong" data-pm-projet="${p.id}">${esc(p.Titre)}</button><small>${esc(ref(p,'P'))} · ${esc(p.Type||'')}</small></td><td>${statutTag(p.Statut)}${r?' '+tag(r+' en retard','tag-late'):''}</td><td>${miniProg(avancement(p))}</td><td><button class="linklike" data-pm-drill="${esc(p.UID)}">${pl(ms.length,'mission','missions')}</button></td><td>${esc(personne(p.ResponsableUID))}<small>${esc(entite(p.EntitePiloteUID))}</small></td></tr>`;}).join('')}</tbody></table></div>`}</section>`;
 }
 function personneSelect(){
  const uids=[...new Set(state.pm.Missions.flatMap(concernes))].sort((a,b)=>personne(a).localeCompare(personne(b),'fr'));
  return `<select id="mf-p" aria-label="Personne désignée"><option value="">Toutes les personnes</option>${uids.map(u=>`<option value="${esc(u)}" ${u===state.m.personne?'selected':''}>${esc(personne(u))}</option>`).join('')}</select>`;
 }
 function missionsFiltrees(){
  const f=state.m,q=C.norm(f.q||''),j=m=>jourDe(m.EcheanceCourante);
  return state.pm.Missions.filter(m=>(!f.priorite||(m.Priorite||'Normale')===f.priorite)&&(!f.du||(j(m)&&j(m)>=f.du))&&(!f.au||(j(m)&&j(m)<=f.au))&&(!f.statut||m.Statut===f.statut)&&(!f.projet||m.ProjetUID===f.projet)&&(!f.service||m.EntitePiloteUID===f.service)&&(!f.personne||(f.role?window.PortailCharge.aLeRole(m,f.personne,f.role):concernes(m).includes(f.personne)))&&(f.scope==='tous'||(f.scope==='moi'?isMineM(m):inService(m)))&&(!q||C.norm([m.Intitule,ref(m,'M'),personne(m.ResponsableUID)].join(' ')).includes(q))&&(f.vue===''||(f.vue==='retard'&&retard(m))||(f.vue==='sans'&&sansEch(m))||(f.vue==='proche'&&window.PortailCharge.proche(m))||(f.vue==='bloquees'&&window.PortailEchanges.bloquee(m))||(f.vue==='inactives'&&window.PortailEchanges.inactive(m))||(f.vue==='ouvertes'&&!closed(m)))).sort(compact);
 }
 function missionsView(){
  const f=state.m,proj=f.projet&&byUid('Projets',f.projet),rows=missionsFiltrees();
  const actif=filtre(f,FILTRES_M);
  return head()+meNote()+`<div class="bar"><input id="mf-q" type="search" aria-label="Rechercher une mission" placeholder="Rechercher une mission…" value="${esc(f.q)}">${vueSeg(f.pres,'data-pm-pres-m')}${exporter('m',[['missions','Exporter la liste (tableur)'],['agenda-missions','Exporter les échéances (agenda)']])}</div>
  <div class="filters">${chips('Périmètre','m-scope',scopeOpts('missions'),f.scope)}<span class="sepv" aria-hidden="true"></span>${chips('Situation','m-vue',[['ouvertes','Ouvertes'],['retard','En retard'],['sans','Sans échéance'],...(f.vue==='proche'?[['proche','Sous 30 jours']]:[]),...(f.vue==='bloquees'||state.pm.Missions.some(window.PortailEchanges.bloquee)?[['bloquees','Bloquées']]:[]),...(f.vue==='inactives'||state.pm.Missions.some(window.PortailEchanges.inactive)?[['inactives','Sans activité récente']]:[]),['','Toutes']],f.vue)}<details class="plus" ${f.statut||f.service||f.priorite||f.du||f.au||(f.personne&&!f.role)||state.plus?'open':''}><summary>Plus de filtres</summary><div><select id="mf-s" aria-label="Statut de la mission"><option value="">Tous les statuts</option>${STATUTS_MISSION.map(s=>`<option ${s===f.statut?'selected':''}>${esc(s)}</option>`).join('')}</select>${personneSelect()}${choixService('mf-e',f.service,state.pm.Missions)}${choixPriorite('mf-pr',f.priorite)}<label class="periode">Échéance du <input type="date" id="mf-du" value="${esc(f.du)}"></label><label class="periode">au <input type="date" id="mf-au" value="${esc(f.au)}"></label></div></details>${f.role?`<button type="button" class="chip" data-pm-role>${{resp:'Responsable',collab:'Collaborateur',charge:'Responsable ou collaborateur'}[f.role]} : ${esc(personne(f.personne))} <span aria-hidden="true">✕</span><span class="sr">, retirer le filtre</span></button>`:''}${proj?`<button type="button" class="chip" data-pm-drill="">Projet : ${esc(proj.Titre)} <span aria-hidden="true">✕</span><span class="sr">, retirer le filtre</span></button>`:''}</div>
  ${bilan(rows.length,'mission','missions',actif)}${f.vue==='inactives'?'<p class="muted">Aucune mise à jour dans le portail depuis '+window.PortailEchanges.parametre('DossierDormantJours',30)+' jours. Cela ne préjuge pas du travail accompli.</p>':''}
  <section class="panel">${!rows.length?vide('Aucune mission ouverte.',actif):f.pres==='gantt'?ganttHtml(lignesMissions(rows,0),'Gantt des missions','Aucune mission ne correspond à ces critères.'):missionTable(rows,!proj)}</section>`;
 }
 /* ---------- Fiches : contenu à gauche, repères à droite, prochaine action en tête ---------- */
 const fil=()=>`<button type="button" class="linklike crumb" id="pm-back">← ${esc(window.PortailNav?window.PortailNav.label():'Retour')}</button>`;
 const repere=(t,v)=>v?`<div><dt>${t}</dt><dd>${v}</dd></div>`:'';
 const nomOu=u=>u?esc(personne(u)):'';
 const liste=(t,l)=>l.length?`<section class="panel"><h3>${t}</h3><ul class="plist">${l.map(x=>`<li>${x}</li>`).join('')}</ul></section>`:'';
 const accesTxt=a=>`${esc(a.EntiteUID?entite(a.EntiteUID):a.PersonneUID?personne(a.PersonneUID):'Invité : '+a.CourrielInvite)} · ${esc(a.Droit||'')}${a.DateFin?' · jusqu’au '+dFr(a.DateFin):''}`;
 const plan=o=>o.ActionUID&&window.PortailPlan.nameOf(o.ActionUID)?esc(window.PortailPlan.nameOf(o.ActionUID)):'';
 const para=(t,v)=>v?`<h4>${t}</h4><p class="pre">${esc(v)}</p>`:'';
 /* La première action est la prochaine étape attendue ; les autres restent secondaires. */
 function barre(primaires,autres,rares){
  const all=[...primaires,...autres].map(([attr,l],i)=>`<button type="button" class="${i===0&&primaires.length?'':'secondary'}" ${attr}>${l}</button>`);
  const m=menu(rares.map(([attr,l])=>`<button type="button" ${attr}>${l}</button>`));
  return all.length||m?`<div class="actions fiche-actions">${all.join('')}${m}</div>`:'';
 }
 const listeCollab=(uids,ed,act,id)=>uids.map(u=>esc(personne(u))+(ed?` <button type="button" class="linklike rm" data-ed="${act}" data-id="${id}" data-uid="${esc(u)}" aria-label="Retirer ${esc(personne(u))}">✕</button>`:'')).join('<br>');
 function projetFiche(p){
  const ms=missionsDe(p).sort(compact),jal=state.pm.Jalons.filter(j=>j.ProjetUID===p.UID&&!j.MissionUID),acc=state.pm.ProjetsAcces.filter(a=>a.ProjetUID===p.UID&&!(a.PersonneUID&&a.Droit==='Édition')),col=listeCollab(collabsP(p),canShare(p),'rm-collab-projet',p.id),a=avancement(p),v=window.PortailValidation.buttons(p);
  const ouvert=!['Terminé','Archivé'].includes(p.Statut),soumettre=v.main.filter(b=>b[2]==='submit'),decider=v.main.filter(b=>b[2]!=='submit');
  return `${fil()}<div class="page-head"><div><h2>${esc(p.Titre)}</h2><p>${esc(ref(p,'P'))} · ${esc(p.Type||'')}</p></div><div class="tags">${statutTag(p.Statut)}${window.PortailValidation.tag(p)}${window.PortailEchanges.tag(p).replace('Bloquée','Bloqué')}</div></div>
  ${barre([...decider,...(canP(p)&&ouvert?[[`data-ed="new-mission" data-projet="${esc(p.UID)}"`,'+ Mission']]:[])],[...(canP(p)?[[`data-ed="edit-projet" data-id="${p.id}"`,'Modifier']]:[]),...soumettre],[...(canShare(p)?[[`data-ed="add-collab-projet" data-id="${p.id}"`,'Ajouter un collaborateur']]:[]),...window.PortailEchanges.rares(p),...v.rare])}
  ${window.PortailSuivi.bandeau(p)}
  ${window.PortailEchanges.bandeau(p)}
  <div class="fiche"><div>
  <section class="panel"><h3><span>Missions <small>${ms.length||''}</small></span></h3>${ms.length?missionTable(ms,false):'<p class="empty">Aucune mission pour l’instant.</p>'}</section>
  ${ms.length||jal.length?`<section class="panel"><h3>Calendrier</h3>${ganttHtml(lignesProjet(p),'Gantt du projet '+p.Titre,'Aucune mission ni jalon à représenter.')}</section>`:''}
  <section class="panel"><h3>Cadre du projet</h3>${p.Contexte===undefined||p.Contexte===null?'<p class="empty">Réservé aux membres du projet.</p>':para('Contexte',p.Contexte)+para('Objectifs',p.Objectifs)+para('Attendus',p.Attendus)||'<p class="empty">À compléter avec « Modifier ».</p>'}</section>
  ${window.PortailEchanges.panel(p)}
  ${window.PortailAvis.panel(p)}
  ${window.PortailSuivi.panel(p)}
  ${notePanel(p)}
  ${docsPanel(p,docsProjet(p),canP(p),d=>canPG(p)||d.AjouteParUID===state.me.uid,`data-projet="${esc(p.UID)}"`,true)}
  </div><aside>
  <section class="panel"><h3>Repères</h3><dl class="reperes">${repere('Avancement',miniProg(a)+`<small>${a.done} sur ${pl(a.total,'mission terminée','missions terminées')}</small>`)}${repere('Période',`${dFr(p.DateDebut)} → ${toDate(p.DateFin)?dFr(p.DateFin):'sans date de fin'}`)}${repere('Responsable',nomOu(p.ResponsableUID))}${repere('Service pilote',esc(entite(p.EntitePiloteUID)))}${repere('Collaborateurs',col)}${p.SuperviseurUID!==p.ResponsableUID?repere('Superviseur',nomOu(p.SuperviseurUID)):''}${repere('Valideur',nomOu(p.ValideurUID))}${repere('Plan d’action',plan(p))}${p.Priorite&&p.Priorite!=='Normale'?repere('Priorité',esc(p.Priorite)):''}${repere('Visible par',esc(p.Visibilite||''))}</dl></section>
  ${window.PortailValidation.panel(p)}
  ${window.PortailJalons.panel(p)}${liste('Accès ajoutés',acc.map(accesTxt))}
  </aside></div>`;
 }
 function missionFiche(m){
  const p=byUid('Projets',m.ProjetUID),liens=state.pm.MissionsLiens.filter(l=>l.MissionSourceUID===m.UID||l.MissionCibleUID===m.UID),acc=state.pm.MissionsAcces.filter(a=>a.MissionUID===m.UID&&!(a.PersonneUID&&a.Droit==='Édition'));
  const nom=uid=>{const x=byUid('Missions',uid);return x?x.Intitule:'mission non accessible';},ed=canM(m),ouverte=!closed(m),v=window.PortailValidation.buttons(m);
  const id=`data-id="${m.id}"`,prim=[];
  if(ed&&m.Statut==='À engager')prim.push([`data-ed="start" ${id}`,'Démarrer']);
  prim.push(...v.main);
  if(ed&&ouverte&&!v.needed&&m.Statut!=='À engager')prim.push([`data-ed="finish" ${id}`,'Terminer']);
  const ech=dFr(m.EcheanceCourante),init=toDate(m.EcheanceInitiale)?dFr(m.EcheanceInitiale):'';
  const col=listeCollab(collabs(m),canShare(m),'rm-collab',m.id);
  return `${fil()}<div class="page-head"><div><h2>${esc(m.Intitule)}</h2><p>${esc(ref(m,'M'))} · ${p?`<button type="button" class="linklike" data-pm-projet="${p.id}">${esc(p.Titre)}</button>`:'Mission ponctuelle'}</p></div><div class="tags">${etat(m)}</div></div>
  ${barre(prim,ed?[...(ouverte?[[`data-ed="avancement" ${id}`,'Avancement']]:[]),[`data-ed="edit-mission" ${id}`,'Modifier']]:[],[...(window.PortailTaches.proposable(m)?[[`data-tache="ajouter" ${id}`,'Ajouter des tâches']]:[]),...(canShare(m)?[[`data-ed="add-collab" ${id}`,'Ajouter un collaborateur']]:[]),...window.PortailJalons.rares(m),...window.PortailEchanges.rares(m),...v.rare])}
  ${window.PortailSuivi.bandeau(m)}
  ${window.PortailEchanges.bandeau(m)}
  <div class="fiche"><div>
  <section class="panel"><h3>Contenu</h3>${para('Attendus',m.Attendus)+para('Contexte',m.Contexte)+para('Motif d’attente',m.MotifAttente)+para('Résultat',m.Resultat)||'<p class="empty">À compléter avec « Modifier ».</p>'}</section>
  ${window.PortailTaches.panel(m)}
  ${window.PortailRecurrence.panel(m)}
  ${window.PortailEchanges.panel(m)}
  ${window.PortailAvis.panel(m)}
  ${window.PortailSuivi.panel(m)}
  ${notePanel(m)}
  ${docsPanel(m,docsDe(m),ed,d=>canMG(m)||d.AjouteParUID===state.me.uid,`data-mission="${esc(m.UID)}"`,false)}
  </div><aside>
  <section class="panel"><h3>Repères</h3><dl class="reperes">${repere('Avancement',miniM(m))}${repere('Échéance',ech+(init&&init!==ech?`<small>Initialement le ${init}</small>`:''))}${toDate(m.DateDebut)?repere('Début',dFr(m.DateDebut)):''}${repere('Responsable',nomOu(m.ResponsableUID))}${repere('Service pilote',esc(entite(m.EntitePiloteUID)))}${repere('Collaborateurs',col)}${repere('Absences prévues',closed(m)?'':window.PortailDisponibilite.fiche([m.ResponsableUID,...collabs(m)],m.DateDebut,m.EcheanceCourante))}${repere('Superviseur',nomOu(supUid(m)))}${repere('Valideur',nomOu(valUid(m)))}${repere('Plan d’action',plan(m))}${m.Priorite&&m.Priorite!=='Normale'?repere('Priorité',esc(m.Priorite)):''}${repere('Visible par',esc(m.Visibilite||''))}${repere('Origine',esc(m.Origine||''))}</dl></section>
  ${window.PortailValidation.panel(m)}
  ${liste('Missions liées',liens.map(l=>l.MissionSourceUID===m.UID?lienM(l.MissionCibleUID,l.Type==='Dépendance'?'Conditionne':l.Type):lienM(l.MissionSourceUID,l.Type==='Dépendance'?'Dépend de':l.Type)))}${window.PortailJalons.panel(m)}${window.PortailJalons.partenaires(m)}${liste('Accès ajoutés',acc.map(accesTxt))}
  </aside></div>`;
 }
 function reset(){Object.assign(state.m,FILTRES_M);Object.assign(state.p,FILTRES_P);state.plus=false;window.PortailDecisions.reset();window.PortailDocuments.reset();}
 function refocus(id){const e=$(id);if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length);}}
 function bind(){
  const go=fn=>()=>{fn();render();};
  document.querySelectorAll('[data-pm-pres-p]').forEach(b=>b.onclick=go(()=>{state.p.pres=b.dataset.pmPresP;}));
  document.querySelectorAll('[data-pm-pres-m]').forEach(b=>b.onclick=go(()=>{state.m.pres=b.dataset.pmPresM;}));
  document.querySelectorAll('[data-pm-view]').forEach(b=>b.onclick=go(()=>{tab=b.dataset.pmView;state.sel=null;}));
  document.querySelectorAll('[data-pm-projet]').forEach(b=>b.onclick=go(()=>{state.sel={t:'P',id:Number(b.dataset.pmProjet)};tab='projets';}));
  document.querySelectorAll('[data-pm-mission]').forEach(b=>b.onclick=go(()=>{state.sel={t:'M',id:Number(b.dataset.pmMission)};tab='missions';}));
  document.querySelectorAll('[data-pm-service]').forEach(b=>b.onclick=go(()=>{state.m.service=state.p.service=b.dataset.pmService;}));
  document.querySelectorAll('[data-pm-drill]').forEach(b=>b.onclick=go(()=>{state.m.projet=b.dataset.pmDrill;state.m.vue=b.dataset.pmDrill?'':'ouvertes';state.sel=null;tab='missions';}));
  document.querySelectorAll('[data-f]').forEach(b=>b.onclick=go(()=>{const [k,w]=b.dataset.f.split('-');(k==='p'?state.p:state.m)[w]=b.dataset.v;}));
  document.querySelectorAll('[data-pm-role]').forEach(b=>b.onclick=go(()=>{state.m.personne=state.m.role='';}));
  document.querySelectorAll('[data-pm-reset]').forEach(b=>b.onclick=go(reset));
  document.querySelectorAll('details.plus').forEach(d=>d.ontoggle=()=>{state.plus=d.open;});
  const back=$('#pm-back');if(back)back.onclick=()=>window.PortailNav.back();
  [['#pf-q',state.p,'q'],['#mf-q',state.m,'q']].forEach(([id,o,k])=>{const e=$(id);if(e)e.oninput=ev=>{o[k]=ev.target.value;render();refocus(id);};});
  const ps=$('#pf-s');if(ps)ps.onchange=ev=>{state.p.statut=ev.target.value;render();};
  const mp=$('#mf-p');if(mp)mp.onchange=ev=>{state.m.personne=ev.target.value;state.m.role='';render();};
  [['#pf-e',state.p,'service'],['#pf-pr',state.p,'priorite'],['#mf-e',state.m,'service'],['#mf-pr',state.m,'priorite'],['#mf-du',state.m,'du'],['#mf-au',state.m,'au']].forEach(([id,o,k])=>{const e=$(id);if(e)e.onchange=()=>{o[k]=e.value;render();const n=$(id);if(n)n.focus({preventScroll:true});};});
  const ms=$('#mf-s');if(ms)ms.onchange=ev=>{state.m.statut=ev.target.value;render();};
 }
 function travauxView(){
  if(!ensure())return;
  let html;
  if(state.sel&&state.sel.t==='P'&&byId('Projets',state.sel.id))html=projetFiche(byId('Projets',state.sel.id));
  else if(state.sel&&state.sel.t==='M'&&byId('Missions',state.sel.id))html=missionFiche(byId('Missions',state.sel.id));
  else{if((tab==='charge'&&!window.PortailCharge.visible())||(tab==='decisions'&&!window.PortailDecisions.visible())||(tab==='documents'&&!window.PortailDocuments.visible()))tab='missions';html=tab==='projets'?projetsView():tab==='charge'?head()+window.PortailCharge.view():tab==='decisions'?head()+window.PortailDecisions.view():tab==='documents'?head()+window.PortailDocuments.view():missionsView();}
  $('#view').innerHTML=html;bind();window.PortailDecisions.bind();window.PortailDocuments.bind();window.PortailGantt.scrollToToday($('#view'));
 }
 const baseLoad=load;
 load=async function(){await baseLoad();try{await loadPM();}catch(e){state.error='Lecture des projets et missions impossible : '+(e.message||e);state.ready=true;}};
 window.PortailTravaux={filtrees:{missions:missionsFiltrees,projets:projetsFiltres},state,ensure,travauxView,reset,helpers:{valideurProtege,aRelire,relire,pl,menu,sectionsDe,pointsDe,rolesDe,canM,canMG,canP,canPG,canShare,canCreate,gereAnnuaire,supUid,valUid,collabs,concernes,avM,meOpt,loadPM,retard,sansEch,closed,avancement,isMineM,isMineP,inService,isChef,myEntites,personne,entite,ref,dFr,jourDe,jourCourant,toDate,tag,statutTag,etat,missionsDe,byUid,compact,today,docsDe,docsProjet,docLink,collabsP,espaceService},STATUTS_MISSION};
})();
