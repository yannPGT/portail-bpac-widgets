/* Portail BPAC · Travaux : création et modification des missions et des projets (T1).
   Chaque écriture est un lot unique « enregistrement + ligne de Historique ». Les droits réels sont ceux des règles d'accès Grist ;
   les boutons affichés ne sont que des indications. Concurrence : refus si la version lue a changé (L7). */
(function(){
 'use strict';
 const T=window.PortailTravaux,H=T.helpers,S=T.state;
 const STATUTS_P=['En cours','Suspendu','Terminé','Archivé'],PRIORITES=['Basse','Normale','Haute','Urgente'],VISIBILITES=['Service','Bureau','Restreint','Chefferie'];
 const ORIGINES=['Chefferie','Coordination','Auto-saisie','Courriel','Réunion','Autre'],TYPES_P=['Projet ponctuel','Activité permanente','Projet annuel','Projet transverse','Dossier stratégique'];
 const ATTENTES=['En attente interne','En attente externe','Suspendue','Annulée'];
 let busy=false;
 const stamp=p=>{const a=new Uint16Array(1);crypto.getRandomValues(a);return p+H.jourCourant().replace(/-/g,'')+'-'+a[0].toString(16).padStart(4,'0');};
 const nowIso=()=>new Date().toISOString();
 const isoDay=v=>{if(v===null||v===undefined||v==='')return '';if(typeof v==='number')return new Date(v*1000).toISOString().slice(0,10);return String(v).slice(0,10);};
 const dateOut=s=>!s?null:(live?Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/1000:s);
 const options=(list0,cur,blank)=>{const list=cur&&!list0.some(v=>(Array.isArray(v)?v[0]:v)===cur)?[...list0,[cur,H.personne(cur)===cur?H.entite(cur):H.personne(cur)]]:list0;const opt=v=>{const [val,lab]=Array.isArray(v)?v:[v,v];return `<option value="${esc(val)}" ${val===cur?'selected':''}>${esc(lab)}</option>`;},groupe=v=>Array.isArray(v)&&v[2]||'',gs=[...new Set(list.map(groupe))];
  return (blank!==undefined?`<option value="">${esc(blank)}</option>`:'')+(gs.length<2?list.map(opt).join(''):gs.map(g=>{const l=list.filter(v=>groupe(v)===g).map(opt).join('');return g?`<optgroup label="${esc(g)}">${l}</optgroup>`:l;}).join(''));};
 /* Les membres du bureau d'abord : ce sont les personnes désignées le plus souvent. */
 const persons=()=>{const bureau=new Set((fullData.Entites||[]).filter(x=>String(x.UID||'').startsWith('E:DGSCGC:BPAC')).map(x=>x.id));
  return (fullData.Personnes||[]).filter(p=>C.active(p)&&p.UID).map(p=>[p.UID,[p.Prenom,p.Nom].filter(Boolean).join(' '),bureau.has(p.Entite)?'Bureau':'Autres personnes']).sort((a,b)=>(a[2]!=='Bureau')-(b[2]!=='Bureau')||a[1].localeCompare(b[1],'fr'));};
 const services=()=>{const e=(fullData.Entites||[]).filter(x=>C.active(x)&&x.UID&&String(x.UID).startsWith('E:DGSCGC:BPAC')).map(x=>[x.UID,x.Sigle||x.Libelle]);
  const extra=[...new Set([...S.pm.Missions,...S.pm.Projets].map(x=>x.EntitePiloteUID).filter(Boolean))].filter(u=>!e.some(x=>x[0]===u)).map(u=>[u,H.entite(u)]);
  return [...e,...extra].sort((a,b)=>a[1].localeCompare(b[1],'fr'));};
 const monService=()=>{const o=H.meOpt();if(o.perm&&o.perm.entUid)return o.perm.entUid;const p=(fullData.Personnes||[]).find(x=>x.UID===S.me.uid),e=p&&(fullData.Entites||[]).find(x=>x.id===p.Entite);return e?e.UID:'';};
 const val=(f,n)=>{const e=f.elements[n];return e?e.value.trim():'';};
 const err=(t)=>{const b=$('#ed-error');if(b){if(/récurrence|début|plan/i.test(t||''))document.querySelectorAll('#ed-form details').forEach(d=>{d.open=true;});b.textContent=t;b.hidden=!t;if(t)b.focus();}return false;};
 const journal=(table,uid,id,action,diff)=>['AddRecord','Historique',null,{UID:stamp('H:'),Date:nowIso(),AuteurDeclare:H.personne(S.me.uid)||'Compte non relié',AuteurAutomatique:true,TableCible:table,Ligne:id||0,Action:action,Changements:JSON.stringify(diff),UIDCible:uid}];
 async function fresh(table,id){if(!live)return S.pm[table].find(r=>r.id===id);const rows=C.rows(await grist.docApi.fetchTable(table));return rows.find(r=>r.id===id);}
 function demoApply(actions){actions.forEach(([op,t,id,f])=>{const tbl=S.pm[t];if(!tbl)return;if(op==='AddRecord')tbl.push({id:Math.max(0,...tbl.map(r=>r.id))+1,...f});else if(op==='UpdateRecord')Object.assign(tbl.find(r=>r.id===id),f);else if(op==='RemoveRecord')tbl.splice(tbl.findIndex(r=>r.id===id),1);});}
 /* En mode « Voir en tant que », le fichier est envoyé avec le compte du propriétaire et la ligne écrite avec le compte simulé : Grist refuse alors la pièce. */
 const motifRefus=t=>/Cannot access attachment/i.test(t)?'Grist n’accepte pas le dépôt d’un fichier en mode « Voir en tant que ». Quittez ce mode, puis recommencez':t;
 async function apply(actions,msg){
  if(busy)return false;busy=true;document.querySelectorAll('#modal button').forEach(b=>b.disabled=true);
  try{if(live){await grist.docApi.applyUserActions(actions);await H.relire(actions);}else demoApply(actions);
   $('#modal').close();say((live?'':'Simulation : ')+msg);render();return true;}
  catch(e){const refus='Enregistrement refusé : '+motifRefus(String(e.message||e))+'. Aucune modification n’a été enregistrée.';if($('#modal').open)err(refus);else say(refus);return false;}
  finally{busy=false;document.querySelectorAll('#modal button').forEach(b=>b.disabled=false);}
 }
 const field=(label,html,help)=>`<label>${esc(label)}${html}${help?`<small>${esc(help)}</small>`:''}</label>`;
 const text=(n,v,req)=>`<input name="${n}" value="${esc(v||'')}" ${req?'required':''}>`;
 const area=(n,v)=>`<textarea name="${n}" rows="3">${esc(v||'')}</textarea>`;
 const sel=(n,o,c,b,dis)=>`<select name="${n}" ${dis?'disabled':''}>${options(o,c,b)}</select>`;
 const date=(n,v)=>`<input type="date" name="${n}" value="${esc(isoDay(v))}">`;
 const quitter=()=>{const f=$('#ed-form');if(f&&f.dataset.dirty&&!confirm('Abandonner la saisie en cours ?'))return;$('#modal').close();};
 /* Fermeture protégée ; premier champ prêt à la saisie. */
 const dlg=(title,body,extra='')=>{
  openDialog(title,`<form id="ed-form" class="ed-form" novalidate>${body}<p id="ed-error" class="ed-error" role="alert" tabindex="-1" hidden></p><div class="actions ed-foot"><button type="submit">${/^Nouve/.test(title)?'Créer':/^Ajouter/.test(title)?'Ajouter':'Enregistrer'}</button>${extra}<button type="button" class="secondary" id="ed-cancel">Annuler</button></div></form>`);
  const f=$('#ed-form');f.addEventListener('input',()=>{f.dataset.dirty='1';});$('#ed-cancel').onclick=quitter;
  const first=f.querySelector('input:not([disabled]):not([type=file]),textarea,select:not([disabled])');if(first)first.focus();$('#modal').scrollTop=0;
 };
 $('#close').onclick=quitter;$('#modal').addEventListener('cancel',ev=>{ev.preventDefault();quitter();});
 const plusOptions=html=>`<details class="plus-options"><summary>Plus d’options</summary>${html}</details>`;
 const montre=(n,oui)=>{const el=$('#ed-form').elements[n];if(el)el.closest('label').hidden=!oui;};

 /* Travail créé depuis le plan : le service pilote est celui de l'effet, hors niveau bureau. */
 const deLEffet=a=>a&&a.EntiteUID!=='E:DGSCGC:BPAC'?a.EntiteUID:monService();

 /* Rappel en tête de formulaire lorsqu'une validation est acquise et que la cible reste ouverte. */
 const alerteValidee=o=>{if(!o)return '';const c=window.PortailValidation.contexte(o);return c.state==='Validée'&&!c.closed?`<p class="contexte">${c.mis?'Mission validée':'Projet validé'} : modifier ${c.mis?'l’intitulé, les attendus ou le résultat':'le titre, les objectifs ou les attendus'} annule la validation.</p>`:'';};

 /* ---------- Mission ---------- */
 const AIDE_VALIDEUR='Le responsable ne peut pas changer son valideur : adressez-vous au chef de service, au superviseur ou à la chefferie.';
 function missionForm(m,projetUid,effet){
  const protege=!!m&&H.valideurProtege(m);
  const edit=!!m,gest=edit?H.canMG(m):true,chef=['Chefferie','Coordination'].includes(H.meOpt().profil),own=H.meOpt().profil==='Collaborateur'&&!edit;
  const projets=S.pm.Projets.filter(p=>H.canP(p)&&(!edit||!['Terminé','Archivé'].includes(p.Statut))).map(p=>[p.UID,H.ref(p,'P')+' · '+p.Titre]);
  const pu=edit?m.ProjetUID:(projetUid||'');const pr=S.pm.Projets.find(p=>p.UID===pu);
  const x=m||{Statut:'À engager',Priorite:'Normale',Visibilite:'Service',Origine:chef?'Chefferie':'Auto-saisie',EntitePiloteUID:pr?pr.EntitePiloteUID:deLEffet(effet),ActionUID:effet?effet.UID:'',ResponsableUID:S.me.uid};
  const planSel=window.PortailPlan.linkable('Missions')?field('Plan d’action',`<select name="ActionUID">${window.PortailPlan.options(x.ActionUID)}</select>`,'Effet concourant que ce travail alimente.'):'';
  const rattachable=edit&&!pu&&gest&&projets.length>0;
  dlg(edit?'Modifier la mission':'Nouvelle mission',
   alerteValidee(m)+(effet?`<p class="contexte">Alimente l’effet : <strong>${esc(window.PortailPlan.nameOf(effet.UID))}</strong></p>`:'')+
   field('Intitulé *',text('Intitule',x.Intitule,true))+
   (edit?`<div class="ed-grid">${field('Statut',sel('Statut',T.STATUTS_MISSION,x.Statut))}${field('Avancement (%)',`<input type="number" name="Avancement" min="0" max="100" step="5" value="${H.avM(x)}">`)}</div>${field('Résultat *',area('Resultat',x.Resultat),'Obligatoire pour terminer la mission.')}`:'')+
   field('Attendus',area('Attendus',x.Attendus))+
   `<div class="ed-grid">${field('Responsable *',sel('ResponsableUID',persons(),x.ResponsableUID,'',!gest||own))}${field('Service pilote *',sel('EntitePiloteUID',services(),x.EntitePiloteUID,'— Choisir —',!gest))}
   ${field('Échéance',date('EcheanceCourante',x.EcheanceCourante))}${field('Projet',edit&&!rattachable?`<input value="${esc(pu?(pr?pr.Titre:pu):'Mission ponctuelle')}" disabled>`:sel('ProjetUID',projets,pu,'Mission ponctuelle (sans projet)'),rattachable?'Le rattachement est définitif. Les membres du projet accéderont à la mission, sauf visibilité « Restreint » ou « Chefferie ».':'')}</div>`+
   (edit?field('Motif du changement *',area('Motif',''),'Demandé pour un report d’échéance, une attente, une suspension, une annulation ou une réouverture.'):'')+
   plusOptions(field('Contexte',area('Contexte',x.Contexte))+planSel+
   `<div class="ed-grid">${field('Début',date('DateDebut',x.DateDebut))}${field('Priorité',sel('Priorite',PRIORITES,x.Priorite))}${field('Superviseur',sel('SuperviseurUID',persons(),x.SuperviseurUID,'Celui du projet',!gest))}${field('Valideur',sel('ValideurUID',persons(),x.ValideurUID,'Celui du projet',!gest||protege),protege?AIDE_VALIDEUR:'')}
   ${field('Visibilité',sel('Visibilite',VISIBILITES,x.Visibilite,undefined,!gest),gest?'':'Modifiable par le responsable ou le superviseur.')}${field('Origine',sel('Origine',ORIGINES,x.Origine))}
   ${window.PortailRecurrence.available()?field('Récurrence',sel('Recurrence',Object.keys(window.PortailRecurrence.PERIODS),x.Recurrence,'Aucune'),'La clôture lance l’occurrence suivante.')+field('Fin de la récurrence',date('RecurrenceFin',x.RecurrenceFin),'Vide : sans limite.'):''}</div>`),
   edit?'':'<button type="submit" name="demarrer" class="secondary">Créer et démarrer</button>'
  );
  window.PortailCharge.indice($('#ed-form').elements.ResponsableUID);
  window.PortailDisponibilite.formulaire($('#ed-form'),{personne:'ResponsableUID',debut:'DateDebut',fin:'EcheanceCourante',service:'EntitePiloteUID'});
  /* N'affiche que les champs utiles à la situation. */
  const accorde=()=>{const f=$('#ed-form'),v=n=>val(f,n);montre('RecurrenceFin',!!v('Recurrence'));if(!edit)return;
   const st=v('Statut'),old=isoDay(m.EcheanceCourante);
   montre('Motif',(old&&v('EcheanceCourante')!==old)||(st!==m.Statut&&(ATTENTES.includes(st)||H.closed(m))));montre('Resultat',st==='Terminée'||!!m.Resultat);};
  $('#ed-form').addEventListener('input',accorde);accorde();
  $('#ed-form').onsubmit=ev=>{ev.preventDefault();saveMission(m,ev.target,ev.submitter&&ev.submitter.name==='demarrer',!!effet);};
 }
 async function saveMission(m,f,demarrer,depuisPlan){
  const v=n=>val(f,n);err('');
  if(!v('Intitule'))return err('L’intitulé est obligatoire.');
  if(!v('EntitePiloteUID'))return err('Le service pilote est obligatoire.');
  const resp=f.elements.ResponsableUID.disabled?(m?m.ResponsableUID:S.me.uid):v('ResponsableUID');
  if(!resp)return err('Le responsable est obligatoire.');
  const deb=v('DateDebut'),ech=v('EcheanceCourante');
  if(deb&&ech&&ech<deb)return err('L’échéance ne peut pas précéder le début.');
  const rec=f.elements.Recurrence?v('Recurrence'):'',recFin=f.elements.RecurrenceFin?v('RecurrenceFin'):'';
  if(rec&&!ech)return err('Une mission récurrente doit avoir une échéance.');
  if(rec&&recFin&&recFin<ech)return err('La fin de la récurrence ne peut pas précéder l’échéance.');
  const now=nowIso();
  if(!m){
   const today=H.jourCourant();
   if(demarrer&&deb>today)return err('Le début prévu est postérieur à aujourd’hui : corrigez la date ou choisissez « Enregistrer ».');
   const debut=deb||(demarrer&&(!ech||ech>=today)?today:'');
   const uid=stamp('MIS:'),fields={UID:uid,ProjetUID:v('ProjetUID'),Intitule:v('Intitule'),ResponsableUID:resp,EntitePiloteUID:v('EntitePiloteUID'),Statut:demarrer?'En cours':'À engager',Priorite:v('Priorite'),Visibilite:v('Visibilite'),
    EcheanceInitiale:dateOut(ech),EcheanceCourante:dateOut(ech),MotifAttente:'',Resultat:'',CreeLe:now,ModifieLe:now,Version:1,Contexte:v('Contexte'),Attendus:v('Attendus'),Origine:v('Origine'),DateDebut:dateOut(debut),Avancement:0,
    SuperviseurUID:f.elements.SuperviseurUID.disabled?'':v('SuperviseurUID'),ValideurUID:f.elements.ValideurUID.disabled?'':v('ValideurUID')};
   if(f.elements.ActionUID&&v('ActionUID'))fields.ActionUID=v('ActionUID');
   if(rec)Object.assign(fields,{Recurrence:rec,RecurrenceFin:dateOut(recFin),SerieUID:stamp('SER:'),SerieAncre:dateOut(ech)});
   if(await apply([['AddRecord','Missions',null,fields],journal('Missions',uid,0,'Création',{Intitule:fields.Intitule,ProjetUID:fields.ProjetUID,ResponsableUID:resp,Statut:fields.Statut})],demarrer?'Mission créée et démarrée.':'Mission créée.')){const n=S.pm.Missions.find(x=>x.UID===uid);if(n&&!depuisPlan){S.sel={t:'M',id:n.id};tab='missions';render();}}
   return;
  }
  const cur=await fresh('Missions',m.id);
  if(!cur||String(cur.Version||1)!==String(m.Version||1))return err('Cette mission a été modifiée entre-temps. Fermez, actualisez les données puis recommencez.');
  const statut=v('Statut'),motif=v('Motif'),diff={},upd={},gest=H.canMG(m),rouvre=H.closed(m)&&!H.closed({Statut:statut});
  const set=(k,nv,ov)=>{if(String(nv??'')!==String(ov??'')){upd[k]=nv;diff[k]=[ov??'',nv??''];}};
  set('Intitule',v('Intitule'),m.Intitule);set('Contexte',v('Contexte'),m.Contexte);set('Attendus',v('Attendus'),m.Attendus);set('Origine',v('Origine'),m.Origine);set('Priorite',v('Priorite'),m.Priorite);set('Visibilite',v('Visibilite'),m.Visibilite);
  set('EntitePiloteUID',v('EntitePiloteUID'),m.EntitePiloteUID);
  if(!m.ProjetUID&&f.elements.ProjetUID)set('ProjetUID',v('ProjetUID'),'');
  if(!f.elements.ResponsableUID.disabled)set('ResponsableUID',resp,m.ResponsableUID);
  if(!f.elements.SuperviseurUID.disabled)set('SuperviseurUID',v('SuperviseurUID'),m.SuperviseurUID);
  if(!f.elements.ValideurUID.disabled)set('ValideurUID',v('ValideurUID'),m.ValideurUID);
  if(deb!==isoDay(m.DateDebut)){upd.DateDebut=dateOut(deb);diff.DateDebut=[isoDay(m.DateDebut),deb];}
  const echOld=isoDay(m.EcheanceCourante);
  if(ech!==echOld){if(echOld&&!motif)return err('Un motif est obligatoire pour modifier une échéance existante.');upd.EcheanceCourante=dateOut(ech);diff.EcheanceCourante=[echOld,ech,motif];if(!isoDay(m.EcheanceInitiale)&&ech)upd.EcheanceInitiale=dateOut(ech);}
  if(statut==='Terminée'&&m.Statut!=='Terminée'){
   const c=window.PortailValidation.contexte({...m,ValideurUID:f.elements.ValideurUID.disabled?m.ValideurUID:v('ValideurUID'),ResponsableUID:resp});
   if(c.needed&&c.state!=='Validée')return err('Cette mission a un valideur : soumettez-la à validation avant de la terminer.');
  }
  if(statut!==m.Statut){
   if((ATTENTES.includes(statut)||H.closed(m))&&!motif)return err('Un motif est obligatoire pour ce changement de statut.');
   if(statut==='Terminée'&&!v('Resultat'))return err('Le résultat est obligatoire pour terminer une mission.');
   upd.Statut=statut;diff.Statut=[m.Statut,statut,motif];upd.MotifAttente=ATTENTES.includes(statut)?motif:'';
   if(statut==='Terminée'){upd.Avancement=100;diff.Avancement=[H.avM(m),100];}
  }
  set('Resultat',v('Resultat'),m.Resultat);
  if(f.elements.ActionUID)set('ActionUID',v('ActionUID'),m.ActionUID);
  if(f.elements.Recurrence){
   set('Recurrence',rec,m.Recurrence);
   if(recFin!==isoDay(m.RecurrenceFin)){upd.RecurrenceFin=dateOut(recFin);diff.RecurrenceFin=[isoDay(m.RecurrenceFin),recFin];}
   /* Nouvelle série, ou nouvelle périodicité : le calendrier repart de l'échéance courante. */
   if(rec&&(!m.SerieUID||rec!==m.Recurrence)){upd.SerieUID=m.SerieUID||stamp('SER:');upd.SerieAncre=dateOut(ech);}
  }
  const av=Math.min(100,Math.max(0,Math.round(Number(v('Avancement'))||0)));
  if(rouvre&&m.Statut==='Terminée'&&av===100)return err('Indiquez le nouvel avancement : une mission rouverte n’est plus réalisée à 100 %.');
  if(!('Avancement' in upd)&&av!==H.avM(m)){upd.Avancement=av;diff.Avancement=[H.avM(m),av];}
  if(!Object.keys(upd).length)return err('Aucune modification à enregistrer.');
  const c=window.PortailValidation.contexte(m),annule=window.PortailValidation.retrait({table:'Missions',state:c.state,closed:c.closed,rouvre,champs:Object.keys(upd),motif:motif});
  if(annule&&!gest)return err('Cette mission est validée : seuls son responsable et son superviseur peuvent la rouvrir ou en modifier le contenu.');
  if(annule&&statut==='Terminée')return err('Le contenu a changé depuis la validation : enregistrez-le sans clore, puis soumettez-le de nouveau.');
  upd.ModifieLe=now;upd.Version=Number(m.Version||1)+1;
  if(await apply([['UpdateRecord','Missions',m.id,upd],...(annule?[window.PortailValidation.event(m,'Retrait',annule)]:[]),journal('Missions',m.UID,m.id,'Modification',diff)],'Mission enregistrée.'+(annule?' La validation est annulée : soumettez-la de nouveau.':'')))await window.PortailRecurrence.afterClose(m.id);
 }
 function avancementForm(m){
  dlg('Avancement de la mission',`<p><strong>${esc(m.Intitule)}</strong></p>${field('Réalisation (%)',`<input type="range" name="Avancement" min="0" max="100" step="5" value="${H.avM(m)}" oninput="this.nextElementSibling.textContent=this.value+' %'"><output>${H.avM(m)} %</output>`,'À 100 %, la mission reste ouverte : utilisez « Terminer » ou la validation pour la clore.')}`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const av=Number(ev.target.elements.Avancement.value);if(av===H.avM(m))return err('Aucun changement.');
   const cur=await fresh('Missions',m.id);if(!cur||String(cur.Version||1)!==String(m.Version||1))return err('Mission modifiée entre-temps. Actualisez les données.');
   const upd={Avancement:av,ModifieLe:nowIso(),Version:Number(m.Version||1)+1};if(av>0&&m.Statut==='À engager')upd.Statut='En cours';
   await apply([['UpdateRecord','Missions',m.id,upd],journal('Missions',m.UID,m.id,'Avancement',{Avancement:[H.avM(m),av]})],'Avancement enregistré.');};
 }
 /* Changements de statut courants, sans passer par le formulaire complet. */
 const perimee=async m=>{const cur=await fresh('Missions',m.id);return !cur||String(cur.Version||1)!==String(m.Version||1);};
 async function demarrer(m){
  if(await perimee(m))return say('Mission modifiée entre-temps : actualisez les données.');
  const now=nowIso(),jour=H.jourCourant(),ech=isoDay(m.EcheanceCourante),upd={Statut:'En cours',ModifieLe:now,Version:Number(m.Version||1)+1};
  if(!isoDay(m.DateDebut)&&(!ech||ech>=jour))upd.DateDebut=dateOut(jour);
  await apply([['UpdateRecord','Missions',m.id,upd],journal('Missions',m.UID,m.id,'Démarrage',{Statut:[m.Statut,'En cours']})],'Mission démarrée.');
 }
 function terminerForm(m){
  const restantes=window.PortailTaches.nombreOuvertes(m);
  dlg('Terminer la mission',`<p><strong>${esc(m.Intitule)}</strong></p>${field('Résultat obtenu *',area('Resultat',m.Resultat),m.Recurrence?'La clôture lancera l’occurrence suivante.':'')}${restantes?`<p class="muted">${H.pl(restantes,'tâche reste ouverte','tâches restent ouvertes')} : cela n’empêche pas la clôture.</p>`:''}`);
  $('#ed-form button[type=submit]').textContent='Terminer';
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const r=val(ev.target,'Resultat');err('');if(!r)return err('Le résultat est obligatoire pour terminer une mission.');
   const c=window.PortailValidation.contexte(m);if(c.needed&&c.state!=='Validée')return err('Cette mission a un valideur : soumettez-la à validation avant de la terminer.');
   if(await perimee(m))return err('Mission modifiée entre-temps. Actualisez les données.');
   const upd={Statut:'Terminée',Avancement:100,Resultat:r,MotifAttente:'',ModifieLe:nowIso(),Version:Number(m.Version||1)+1};
   if(await apply([['UpdateRecord','Missions',m.id,upd],journal('Missions',m.UID,m.id,'Modification',{Statut:[m.Statut,'Terminée'],Resultat:[m.Resultat||'',r]})],'Mission terminée.'))await window.PortailRecurrence.afterClose(m.id);};
 }
 /* Collaborateur d'une mission ou d'un projet : accès nominatif « Édition ». */
 const ACCES={Missions:{table:'MissionsAcces',cle:'MissionUID',uid:'MA:',liste:H.collabs,aide:'La personne reçoit la mission dans « À traiter » avec le droit Édition.',de:'de cette mission'},
  Projets:{table:'ProjetsAcces',cle:'ProjetUID',uid:'PA:',liste:H.collabsP,aide:'La personne peut modifier le projet et ses missions, hors missions restreintes.',de:'de ce projet'}};
 function collabForm(o,t){
  const x=ACCES[t],deja=new Set([o.ResponsableUID,...x.liste(o)]);
  dlg('Ajouter un collaborateur',`<p><strong>${esc(o.Intitule||o.Titre)}</strong></p>${field('Personne',sel('PersonneUID',persons().filter(p=>!deja.has(p[0])),'','— Choisir —'),x.aide)}`);
  window.PortailDisponibilite.formulaire($('#ed-form'),{personne:'PersonneUID',periode:[isoDay(o.DateDebut),isoDay(t==='Missions'?o.EcheanceCourante:o.DateFin)],service:o.EntitePiloteUID});
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const u=val(ev.target,'PersonneUID');if(!u)return err('Choisissez une personne.');
   await apply([['AddRecord',x.table,null,{UID:stamp(x.uid),[x.cle]:o.UID,EntiteUID:'',PersonneUID:u,CourrielInvite:'',Droit:'Édition',DateFin:null,AjouteLe:nowIso()}],journal(t,o.UID,o.id,'Collaborateur ajouté',{PersonneUID:u})],'Collaborateur ajouté.');};
 }
 async function retirerCollab(o,t,uid){
  const x=ACCES[t],a=S.pm[x.table].find(r=>r[x.cle]===o.UID&&r.PersonneUID===uid&&r.Droit==='Édition');if(!a)return;
  if(!confirm('Retirer '+H.personne(uid)+' '+x.de+' ?'))return;
  await apply([['RemoveRecord',x.table,a.id],journal(t,o.UID,o.id,'Collaborateur retiré',{PersonneUID:uid})],'Collaborateur retiré.');
 }

 /* ---------- Projet ---------- */
 function projetForm(p,effet){
  const edit=!!p,gest=edit?H.canPG(p):true,chef=['Chefferie','Coordination'].includes(H.meOpt().profil);
  const x=p||{Type:'Projet annuel',Statut:'En cours',Priorite:'Normale',Visibilite:'Service',EntitePiloteUID:deLEffet(effet),ActionUID:effet?effet.UID:'',ResponsableUID:S.me.uid};
  const fixedResp=!edit&&!chef,protege=edit&&H.valideurProtege(p);
  const planSel=window.PortailPlan.linkable('Projets')?field('Plan d’action',`<select name="ActionUID">${window.PortailPlan.options(x.ActionUID)}</select>`,'Effet concourant que ce travail alimente.'):'';
  dlg(edit?'Modifier le projet':'Nouveau projet',
   alerteValidee(p)+(effet?`<p class="contexte">Alimente l’effet : <strong>${esc(window.PortailPlan.nameOf(effet.UID))}</strong></p>`:'')+
   field('Titre *',text('Titre',x.Titre,true))+
   (edit?field('Statut',sel('Statut',STATUTS_P,x.Statut))+field('Motif du changement *',area('Motif','')):'')+
   field('Objectifs',area('Objectifs',x.Objectifs))+field('Attendus (livrables et résultats)',area('Attendus',x.Attendus))+
   `<div class="ed-grid">${field('Responsable *',sel('ResponsableUID',persons(),x.ResponsableUID,'',!gest||fixedResp))}${field('Service pilote *',sel('EntitePiloteUID',services(),x.EntitePiloteUID,'— Choisir —',!gest))}
   ${field('Début',date('DateDebut',x.DateDebut))}${field('Fin prévue',date('DateFin',x.DateFin),'Vide pour une activité permanente.')}</div>`+
   plusOptions(field('Contexte',area('Contexte',x.Contexte))+planSel+
   `<div class="ed-grid">${field('Type',sel('Type',TYPES_P,x.Type))}${field('Priorité',sel('Priorite',PRIORITES,x.Priorite))}${field('Superviseur',sel('SuperviseurUID',persons(),x.SuperviseurUID,'Le responsable',!gest))}${field('Valideur',sel('ValideurUID',persons(),x.ValideurUID,'Aucun',!gest||protege),protege?AIDE_VALIDEUR:'')}${field('Visibilité',sel('Visibilite',VISIBILITES,x.Visibilite,undefined,!gest),gest?'':'Modifiable par le responsable ou le superviseur.')}</div>`)
  );
  window.PortailDisponibilite.formulaire($('#ed-form'),{personne:'ResponsableUID',debut:'DateDebut',fin:'DateFin',service:'EntitePiloteUID'});
  if(edit){const accorde=()=>montre('Motif',val($('#ed-form'),'Statut')!==p.Statut);$('#ed-form').addEventListener('input',accorde);accorde();}
  $('#ed-form').onsubmit=ev=>{ev.preventDefault();saveProjet(p,ev.target,!!effet);};
 }
 async function saveProjet(p,f,depuisPlan){
  const v=n=>val(f,n);err('');
  if(!v('Titre'))return err('Le titre est obligatoire.');
  if(!v('EntitePiloteUID'))return err('Le service pilote est obligatoire.');
  const resp=f.elements.ResponsableUID.disabled?(p?p.ResponsableUID:S.me.uid):v('ResponsableUID');
  if(!resp)return err('Le responsable est obligatoire.');
  const deb=v('DateDebut'),fin=v('DateFin');if(deb&&fin&&fin<deb)return err('La fin ne peut pas précéder le début.');
  const now=nowIso();
  if(!p){
   const uid=stamp('PRJ:'),fields={UID:uid,Titre:v('Titre'),Type:v('Type'),Contexte:v('Contexte'),Objectifs:v('Objectifs'),Attendus:v('Attendus'),EntitePiloteUID:v('EntitePiloteUID'),ResponsableUID:resp,Statut:'En cours',Priorite:v('Priorite'),Visibilite:v('Visibilite'),DateDebut:dateOut(deb),DateFin:dateOut(fin),CreeLe:now,ModifieLe:now,Version:1,
    SuperviseurUID:f.elements.SuperviseurUID.disabled?'':v('SuperviseurUID'),ValideurUID:f.elements.ValideurUID.disabled?'':v('ValideurUID')};
   if(f.elements.ActionUID&&v('ActionUID'))fields.ActionUID=v('ActionUID');
   if(await apply([['AddRecord','Projets',null,fields],journal('Projets',uid,0,'Création',{Titre:fields.Titre,ResponsableUID:resp})],'Projet créé.')){const n=S.pm.Projets.find(x=>x.UID===uid);if(n&&!depuisPlan){S.sel={t:'P',id:n.id};tab='projets';render();}}
   return;
  }
  const cur=await fresh('Projets',p.id);
  if(!cur||String(cur.Version||1)!==String(p.Version||1))return err('Ce projet a été modifié entre-temps. Fermez, actualisez les données puis recommencez.');
  const diff={},upd={},set=(k,nv,ov)=>{if(String(nv??'')!==String(ov??'')){upd[k]=nv;diff[k]=[ov??'',nv??''];}};
  ['Titre','Type','Contexte','Objectifs','Attendus','Priorite','Visibilite','EntitePiloteUID'].forEach(k=>set(k,v(k),p[k]));
  if(f.elements.ActionUID)set('ActionUID',v('ActionUID'),p.ActionUID);
  ['ResponsableUID','SuperviseurUID','ValideurUID'].forEach(k=>{if(!f.elements[k].disabled)set(k,k==='ResponsableUID'?resp:v(k),p[k]);});
  if(deb!==isoDay(p.DateDebut)){upd.DateDebut=dateOut(deb);diff.DateDebut=[isoDay(p.DateDebut),deb];}
  if(fin!==isoDay(p.DateFin)){upd.DateFin=dateOut(fin);diff.DateFin=[isoDay(p.DateFin),fin];}
  const st=v('Statut');
  if(st!==p.Statut){
   if(!v('Motif'))return err('Un motif est obligatoire pour changer le statut du projet.');
   if(['Terminé','Archivé'].includes(st)&&H.missionsDe(p).some(m=>!H.closed(m)))return err('Le projet ne peut pas être clos tant que des missions restent ouvertes.');
   if(st==='Terminé'){const c=window.PortailValidation.contexte(p);if(c.needed&&c.state!=='Validée')return err('Ce projet a un valideur : soumettez-le à validation avant de le terminer.');}
   upd.Statut=st;diff.Statut=[p.Statut,st,v('Motif')];
  }
  if(!Object.keys(upd).length)return err('Aucune modification à enregistrer.');
  const statut=st,gest=H.canPG(p),clos=['Terminé','Archivé'],rouvre=clos.includes(p.Statut)&&!clos.includes(st);
  const c=window.PortailValidation.contexte(p),annule=window.PortailValidation.retrait({table:'Projets',state:c.state,closed:c.closed,rouvre,champs:Object.keys(upd),motif:v('Motif')});
  if(annule&&!gest)return err('Ce projet est validé : seuls son responsable et son superviseur peuvent le rouvrir ou en modifier le contenu.');
  if(annule&&statut==='Terminé')return err('Le contenu a changé depuis la validation : enregistrez-le sans clore, puis soumettez-le de nouveau.');
  upd.ModifieLe=now;upd.Version=Number(p.Version||1)+1;
  await apply([['UpdateRecord','Projets',p.id,upd],...(annule?[window.PortailValidation.event(p,'Retrait',annule)]:[]),journal('Projets',p.UID,p.id,'Modification',diff)],'Projet enregistré.'+(annule?' La validation est annulée : soumettez-le de nouveau.':''));
 }


 /* ---------- Documents et liens (références vers les sources ; aucun fichier n'est stocké dans Grist) ---------- */
 const SOURCES=['Réseau interne','Resana','Fichiers','Site web','Dépôt Grist','Autre'],MAX_FICHIER=10*1024*1024,TYPES_DOC=['Espace documentaire','Document','Compte rendu','Note','Support de réunion','Autre'];
 const urlOk=u=>/^https?:\/\/\S+$/i.test(u)||/^file:\/\/\S+$/i.test(u)||/^\\\\[^\\\s]+\\\S+/.test(u);
 function docForm(missionUid,projetUid,defType='Document'){
  const service=H.espaceService(),dossier=defType==='Espace documentaire';
  const cible=missionUid?(S.pm.Missions.find(m=>m.UID===missionUid)||{}).Intitule:(S.pm.Projets.find(p=>p.UID===projetUid)||{}).Titre;
  const sources=dossier?SOURCES.filter(x=>x!=='Dépôt Grist'):SOURCES;
  dlg(dossier?'Dossier partagé':'Document ou lien',`<p>Rattaché à : <strong>${esc(cible||'')}</strong></p>${field('Source',sel('Source',sources,'Fichiers'))}
   <div data-si="Fichiers"><p><a class="ouvrir-fichiers" href="${esc(service||'https://fichiers.numerique.gouv.fr/')}" target="_blank" rel="noopener noreferrer">${service?'Ouvrir l’espace « Fichiers » du BPAC':'Ouvrir « Fichiers »'} ↗</a><br><small>Ouvrez le ${dossier?'dossier':'dossier ou le document'} voulu, copiez son adresse, puis collez-la ci-dessous.</small></p></div>
   <div data-si="adresse">${field('Adresse ou chemin *',text('Url','',false),'https://… ou chemin réseau \\\\serveur\\dossier\\fichier')}</div>
   ${dossier?'':`<div data-si="Dépôt Grist">${field('Fichier à déposer *','<input type="file" name="FichierDepose">','Stocké dans le document Grist (10 Mo maximum).')}</div>`}
   ${field('Titre *',text('Titre',dossier?cible||'':'',true))}${field('Type',sel('Type',TYPES_DOC,defType),dossier?'':'« Espace documentaire » désigne le dossier partagé du travail.')}${field('Description',area('Description',''))}`);
  const form=$('#ed-form'),depot=()=>form.elements.Source.value==='Dépôt Grist';
  const adapter=()=>form.querySelectorAll('[data-si]').forEach(z=>{const k=z.dataset.si;z.hidden=k==='adresse'?depot():k!==form.elements.Source.value;});
  form.elements.Source.onchange=adapter;adapter();
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,v=n=>val(f,n);err('');
   if(!v('Titre'))return err('Le titre est obligatoire.');
   const fic=depot()&&f.elements.FichierDepose.files[0],url=depot()?'':v('Url');
   if(depot()&&!fic)return err('Choisissez le fichier à déposer.');
   if(!depot()&&!url)return err('Indiquez l’adresse du document.');
   if(url&&!urlOk(url))return err('Adresse non reconnue : utilisez https://, file:// ou un chemin réseau \\\\serveur\\dossier.');
   if(fic&&fic.size>MAX_FICHIER)return err('Fichier trop volumineux (10 Mo maximum).');
   const uid=stamp('DOC:');
   let fichier;if(fic){try{fichier=await deposer(fic);}catch(e){return err('Dépôt du fichier impossible : '+(e.message||e)+'. Aucune modification n’a été enregistrée.');}}
   await apply([['AddRecord','Documents',null,{UID:uid,MissionUID:missionUid||'',ProjetUID:missionUid?'':projetUid,Titre:v('Titre'),Url:url,...(fichier?{Fichier:fichier}:{}),Source:v('Source'),Type:v('Type'),Description:v('Description'),AjouteParUID:S.me.uid||'',AjouteLe:nowIso()}],
    journal(missionUid?'Missions':'Projets',missionUid||projetUid,0,'Document ajouté',{Titre:v('Titre'),Source:v('Source')})],'Document ajouté.');};
 }

 /* Dépôt d'un fichier dans le document Grist (pièce jointe) : API REST du document avec jeton d'accès du widget. */
 async function deposer(file,nom=file.name){
  if(!live)return ['L',9999];
  const t=await grist.docApi.getAccessToken({readOnly:false}),fd=new FormData();fd.append('upload',file,nom);
  /* Sans cet en-tête, Grist rejette les envois de formulaire venant d'un autre site et le navigateur ne montre que « Failed to fetch ». */
  const envoi={method:'POST',body:fd,headers:{'X-Requested-With':'XMLHttpRequest'}};
  const r=await fetch(`${t.baseUrl}/attachments?auth=${encodeURIComponent(t.token)}`,envoi).catch(()=>{throw new Error('le serveur Grist n’a pas accepté l’envoi');});
  if(!r.ok)throw new Error('HTTP '+r.status);const ids=await r.json();if(!ids.length)throw new Error('aucun identifiant reçu');
  return ['L',...ids];
 }
 async function telecharger(d){
  const ids=(Array.isArray(d.Fichier)?d.Fichier.slice(1):[]);if(!ids.length)return;
  if(!live)return say('Simulation : téléchargement indisponible en démonstration.');
  try{const t=await grist.docApi.getAccessToken({readOnly:true});window.open(`${t.baseUrl}/attachments/${ids[0]}/download?auth=${encodeURIComponent(t.token)}`,'_blank','noopener');}
  catch(e){say('Téléchargement impossible : '+(e.message||e));}
 }
 async function retirerDoc(d){
  if(!confirm('Retirer « '+(d.Titre||d.Url)+' » ? Le fichier source n’est pas supprimé.'))return;
  if(busy)return;busy=true;try{const acts=[['RemoveRecord','Documents',d.id],journal(d.MissionUID?'Missions':'Projets',d.MissionUID||d.ProjetUID,0,'Document retiré',{Titre:d.Titre})];
   if(live){await grist.docApi.applyUserActions(acts);await H.relire(acts);}else demoApply(acts);say('Document retiré.');render();}
  catch(e){say('Retrait refusé : '+(e.message||e));}finally{busy=false;}
 }

 /* ---------- Note de filage : sections thématiques, points d'étape figés, format note DGSCGC ---------- */
 const today=H.jourCourant;
 const cibleDe=(mu,pu)=>mu?S.pm.Missions.find(m=>m.UID===mu):S.pm.Projets.find(p=>p.UID===pu);
 const nomCible=c=>c?(c.Intitule||c.Titre||''):'';
 const jourFr=iso=>new Date((iso||today())+'T12:00:00').toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long'});
 const sectionsOf=(mu,pu)=>(S.pm.NoteSections||[]).filter(s=>mu?s.MissionUID===mu:s.ProjetUID===pu).sort((a,b)=>(Number(a.Ordre)||0)-(Number(b.Ordre)||0)||String(a.UID).localeCompare(String(b.UID)));
 const tiret=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean);
 function sectionForm(missionUid,projetUid,s){
  const c=cibleDe(missionUid,projetUid),list=sectionsOf(missionUid,projetUid),suivant=s?s.Ordre:(Math.max(0,...list.map(x=>Number(x.Ordre)||0))+1);
  dlg(s?'Modifier la section':'Ajouter une section',`<p>Note de : <strong>${esc(nomCible(c))}</strong></p>
   ${field('Titre de la section *',text('Titre',s&&s.Titre,true),'Ex. : Historique et enjeux ; Échelon national ; Points ouverts.')}
   ${field('Contenu *',area('Contenu',s&&s.Contenu).replace('rows="3"','rows="7"'),'Texte de la section, une idée par paragraphe.')}
   ${field('Prochaines étapes',area('ProchainesEtapes',s&&s.ProchainesEtapes),'Une étape par ligne (facultatif).')}
   ${field('Rang dans la note',`<input type="number" name="Ordre" min="1" step="1" value="${esc(suivant)}">`,'1 = première section.')}
   ${s?'<p><button type="button" class="linklike" id="sec-del">Supprimer cette section</button></p>':''}`);
  if(s)$('#sec-del').onclick=()=>retirerSection(s);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,v=n=>val(f,n);err('');
   if(!v('Titre'))return err('Le titre est obligatoire.');
   if(!v('Contenu'))return err('Le contenu est obligatoire.');
   const ordre=Math.max(1,Math.round(Number(v('Ordre'))||1)),now=nowIso(),me=S.me.uid||'';
   if(!s){const uid=stamp('NSE:');
    return void await apply([['AddRecord','NoteSections',null,{UID:uid,MissionUID:missionUid||'',ProjetUID:missionUid?'':projetUid,Ordre:ordre,Titre:v('Titre'),Contenu:v('Contenu'),ProchainesEtapes:v('ProchainesEtapes'),ModifieLe:now,ModifieParUID:me,Version:1}],
     journal(missionUid?'Missions':'Projets',missionUid||projetUid,0,'Section de note ajoutée',{Titre:v('Titre')})],'Section ajoutée.');}
   const cur=await fresh('NoteSections',s.id);if(!cur||String(cur.Version||1)!==String(s.Version||1))return err('Section modifiée entre-temps. Actualisez les données puis recommencez.');
   const upd={},diff={};
   ['Titre','Contenu','ProchainesEtapes'].forEach(k=>{if(v(k)!==String(s[k]||'')){upd[k]=v(k);diff[k]=[s[k]||'',v(k)];}});
   if(ordre!==(Number(s.Ordre)||0)){upd.Ordre=ordre;diff.Ordre=[s.Ordre,ordre];}
   if(!Object.keys(upd).length)return err('Aucune modification à enregistrer.');
   upd.ModifieLe=now;upd.ModifieParUID=me;upd.Version=Number(s.Version||1)+1;
   await apply([['UpdateRecord','NoteSections',s.id,upd],journal(s.MissionUID?'Missions':'Projets',s.MissionUID||s.ProjetUID,0,'Section de note modifiée',{Section:s.Titre,...diff})],'Section enregistrée.');};
 }
 async function retirerSection(s){
  if(!confirm('Supprimer la section « '+(s.Titre||'')+' » ? Les points d’étape déjà figés ne sont pas modifiés.'))return;
  if(busy)return;busy=true;try{const acts=[['RemoveRecord','NoteSections',s.id],journal(s.MissionUID?'Missions':'Projets',s.MissionUID||s.ProjetUID,0,'Section de note supprimée',{Titre:s.Titre})];
   if(live){await grist.docApi.applyUserActions(acts);await H.relire(acts);}else demoApply(acts);$('#modal').close();say('Section supprimée.');render();}
  catch(e){say('Suppression refusée : '+(e.message||e));}finally{busy=false;}
 }
 /* Rendu au format note de la charte DGSCGC (noir sur blanc). Le même rendu sert à la note courante et aux points figés. */
 function noteHtml(c,secs,iso,objet,titre){
  const corps=secs.map((s,i)=>`<h4>${i+1}. ${esc(String(s.Titre||'').toLocaleUpperCase('fr-FR'))}</h4>${String(s.Contenu||'').split('\n').filter(x=>x.trim()).map(x=>`<p>${esc(x)}</p>`).join('')}${tiret(s.ProchainesEtapes).length?`<p><strong>Prochaines étapes :</strong></p><ul>${tiret(s.ProchainesEtapes).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}`).join('');
  return `<article id="note-print" class="note-doc"><div class="nd-head"><p class="fr-logo fr-logo--sm">MINISTÈRE<br>DE L’INTÉRIEUR</p><p class="nd-dir">Direction générale<br>de la Sécurité civile<br>et de la gestion des crises</p></div>
   <p class="nd-date">Paris, le ${esc(jourFr(iso))}</p><h3 class="nd-titre">${esc(titre||'POINT D’ÉTAPE')}</h3><p class="nd-sous">${esc(nomCible(c))}</p>
   ${objet?`<p><strong>Objet :</strong> ${esc(objet)}</p>`:''}${corps||'<p class="empty">Aucune section.</p>'}<footer class="nd-foot"><span>DGSCGC – SDPAGC – BPAC</span></footer></article>`;
 }
 function noteTexte(c,secs,iso,objet,titre){
  const entete=[titre||'POINT D’ÉTAPE',nomCible(c),'Paris, le '+jourFr(iso)].concat(objet?['Objet : '+objet]:[]).join('\n');
  return entete+'\n\n'+secs.map((s,i)=>`${i+1}. ${String(s.Titre||'').toLocaleUpperCase('fr-FR')}\n${s.Contenu||''}${tiret(s.ProchainesEtapes).length?'\nProchaines étapes :\n'+tiret(s.ProchainesEtapes).map(x=>'– '+x).join('\n'):''}`).join('\n\n');
 }
 function afficheNote(c,secs,iso,objet,titre,intitule){
  openDialog(intitule,`${noteHtml(c,secs,iso,objet,titre)}<div class="actions"><button type="button" id="note-copy">Copier le texte</button><button type="button" class="secondary" id="note-print-btn">Imprimer ou enregistrer en PDF</button></div>`);
  $('#note-copy').onclick=()=>navigator.clipboard?navigator.clipboard.writeText(noteTexte(c,secs,iso,objet,titre)).then(()=>say('Note copiée.'),()=>say('Copie impossible.')):say('Copie impossible.');
  $('#note-print-btn').onclick=()=>{document.body.classList.add('print-note');window.print();};
  window.addEventListener('afterprint',()=>document.body.classList.remove('print-note'),{once:true});
 }
 const noteCompilee=(mu,pu)=>afficheNote(cibleDe(mu,pu)||{},sectionsOf(mu,pu),today(),'','NOTE DE SUIVI','Note de filage · '+nomCible(cibleDe(mu,pu)));
 function pointForm(missionUid,projetUid){
  const c=cibleDe(missionUid,projetUid),secs=sectionsOf(missionUid,projetUid);
  dlg('Figer un point d’étape',`<p>Note de : <strong>${esc(nomCible(c))}</strong> · ${secs.length} section(s)</p>
   <div class="ed-grid">${field('Date du point *',`<input type="date" name="DateNote" value="${today()}">`)}${field('Objet *',text('Objet','',true),'Ex. : faire le point à date sur l’organisation de l’exercice.')}</div>
   <p class="muted">L’état actuel des sections est enregistré tel quel et ne pourra plus être modifié. La note courante reste modifiable.</p>`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,v=n=>val(f,n);err('');
   if(!v('Objet'))return err('L’objet est obligatoire.');if(!v('DateNote'))return err('La date est obligatoire.');
   const uid=stamp('NPT:'),snap=JSON.stringify(secs.map(s=>({Titre:s.Titre,Contenu:s.Contenu,ProchainesEtapes:s.ProchainesEtapes||''})));
   await apply([['AddRecord','NotePoints',null,{UID:uid,MissionUID:missionUid||'',ProjetUID:missionUid?'':projetUid,DateNote:dateOut(v('DateNote')),Objet:v('Objet'),Contenu:snap,AuteurUID:S.me.uid||'',CreeLe:nowIso()}],
    journal(missionUid?'Missions':'Projets',missionUid||projetUid,0,'Point d’étape figé',{Objet:v('Objet'),Date:v('DateNote'),Sections:secs.length})],'Point d’étape enregistré.');};
 }
 function voirPoint(n){
  let secs=[];try{secs=JSON.parse(n.Contenu||'[]');}catch(e){}
  const c=cibleDe(n.MissionUID,n.ProjetUID)||{};
  afficheNote(c,secs,isoDay(n.DateNote),n.Objet,'POINT D’ÉTAPE','Point d’étape du '+jourFr(isoDay(n.DateNote)));
 }
 /* Services d'écriture partagés avec le circuit de validation (T4). */
 async function freshAll(t){return live?C.rows(await grist.docApi.fetchTable(t)):S.pm[t];}
 async function write(actions){if(live){await grist.docApi.applyUserActions(actions);await H.relire(actions);}else demoApply(actions);}
 window.PortailEdition={options,persons,missionForm,projetForm,dlg,apply,write,journal,field,area,val,err,stamp,nowIso,freshAll,dateOut,afficheNote,deposer,telecharger,MAX_FICHIER};
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-ed]');if(!b)return;
  const id=Number(b.dataset.id),m=id&&S.pm.Missions.find(x=>x.id===id),p=id&&S.pm.Projets.find(x=>x.id===id);
  switch(b.dataset.ed){
   case 'new-mission':return missionForm(null,b.dataset.projet||'');
   case 'new-projet':return projetForm(null);
   case 'edit-mission':return m&&missionForm(m);
   case 'start':return m&&demarrer(m);
   case 'finish':return m&&terminerForm(m);
   case 'avancement':return m&&avancementForm(m);
   case 'add-collab':return m&&collabForm(m,'Missions');
   case 'add-collab-projet':return p&&collabForm(p,'Projets');
   case 'rm-collab':return m&&retirerCollab(m,'Missions',b.dataset.uid);
   case 'rm-collab-projet':return p&&retirerCollab(p,'Projets',b.dataset.uid);
   case 'edit-projet':return p&&projetForm(p);
   case 'add-doc':return docForm(b.dataset.mission||'',b.dataset.projet||'',b.dataset.type||'Document');
   case 'add-section':return sectionForm(b.dataset.mission||'',b.dataset.projet||'');
   case 'edit-section':{const s=S.pm.NoteSections.find(x=>x.id===id);return s&&sectionForm(s.MissionUID||'',s.ProjetUID||'',s);}
   case 'add-point':return pointForm(b.dataset.mission||'',b.dataset.projet||'');
   case 'view-point':{const n=S.pm.NotePoints.find(x=>x.id===id);return n&&voirPoint(n);}
   case 'view-note':return noteCompilee(b.dataset.mission||'',b.dataset.projet||'');
   case 'dl-doc':{const d=S.pm.Documents.find(x=>x.id===id);return d&&telecharger(d);}
   case 'rm-doc':{const d=S.pm.Documents.find(x=>x.id===id);return d&&retirerDoc(d);}
   case 'copy-url':return navigator.clipboard&&navigator.clipboard.writeText(b.dataset.url).then(()=>say('Chemin copié.'),()=>say('Copie impossible : sélectionnez le chemin manuellement.'));
  }
 });
})();
