/* Portail BPAC · Travaux T4 : circuit de validation des missions et des projets.
   Chaque décision est une ligne ajoutée à la table Validations, jamais modifiée : l'état se déduit de la dernière ligne.
   Les droits réels sont ceux des règles d'accès Grist ; les boutons affichés ne sont que des indications. */
(function(){
 'use strict';
 const DECISIONS={Soumission:'Soumise',Validation:'Validée',Renvoi:'Renvoyée',Retrait:''};
 const BUTTONS={submit:'Soumettre à validation',approve:'Valider',return:'Renvoyer pour correction',withdraw:'Retirer la soumission',cancel:'Annuler la validation',close:'Clôturer'};

 /* ---------- Logique pure ---------- */
 const history=(events,key,uid)=>(events||[]).filter(e=>uid&&e[key]===uid).sort((a,b)=>a.id-b.id);
 const stateOf=list=>list.length?(DECISIONS[list[list.length-1].Decision]||''):'';
 /* Sans valideur, ou si le valideur est le responsable lui-même, il n'y a pas de circuit (pas d'autovalidation). */
 const required=(validator,responsible)=>!!validator&&validator!==responsible;
 function actions({state,needed,canSubmit,isValidator,closed}){
  if(!needed)return [];
  if(state==='Soumise')return [...(isValidator?['approve','return']:[]),...(canSubmit?['withdraw']:[])];
  if(state==='Validée')return canSubmit&&!closed?['close','cancel']:[];
  return canSubmit&&!closed?['submit']:[];
 }

 /* Une validation porte sur un contenu : elle tombe si la cible est rouverte ou si ce contenu change ensuite.
    Une soumission en attente tombe seulement à la réouverture : le valideur se prononce sur le texte à jour. */
 const CONTENU={Missions:['Intitule','Attendus','Resultat'],Projets:['Titre','Objectifs','Attendus']};
 const NOMS={Intitule:'intitulé',Titre:'titre',Objectifs:'objectifs',Attendus:'attendus',Resultat:'résultat'};
 function retrait({table,state,closed,rouvre,champs,motif}){
  if(!['Validée','Soumise'].includes(state))return '';
  if(rouvre)return 'Réouverture'+(motif?' : '+motif:'');
  const touches=CONTENU[table].filter(k=>champs.includes(k));
  return state==='Validée'&&!closed&&touches.length?'Contenu modifié après validation : '+touches.map(k=>NOMS[k]).join(', '):'';
 }

 /* ---------- Contexte d'une cible (mission ou projet) ---------- */
 const T=()=>window.PortailTravaux,H=()=>T().helpers,S=()=>T().state,E=()=>window.PortailEdition;
 const isMission=o=>o.Titre===undefined;
 const active=()=>!S().missing.has('Validations');
 function contexte(o){
  const mis=isMission(o),key=mis?'MissionUID':'ProjetUID',h=H(),me=S().me.uid;
  const validator=mis?h.valUid(o):(o.ValideurUID||''),needed=active()&&required(validator,o.ResponsableUID);
  const list=history(S().pm.Validations,key,o.UID),state=stateOf(list);
  const closed=mis?h.closed(o):['Terminé','Archivé'].includes(o.Statut);
  return {mis,key,validator,needed,list,state,closed,canSubmit:mis?h.canMG(o):h.canPG(o),isValidator:!!me&&validator===me};
 }
 const TAGS={'Soumise':['À valider','tag-run'],'Validée':['Validée','tag-done'],'Renvoyée':['Correction demandée','tag-wait']};
 function tagHtml(o){const c=contexte(o),t=c.needed&&!c.closed&&TAGS[c.state];return t?' '+H().tag(t[0],t[1]):'';}
 /* Motif d'apparition dans « À traiter » pour la personne courante, ou null. */
 function pending(o){
  const c=contexte(o);if(!c.needed||c.closed)return null;
  if(c.state==='Soumise'&&c.isValidator)return {motif:'À valider',cls:'tag-run'};
  if(o.ResponsableUID!==S().me.uid)return null;
  if(c.state==='Renvoyée')return {motif:'Correction demandée',cls:'tag-late'};
  if(c.state==='Validée')return {motif:'Validée, à clôturer',cls:'tag-run'};
  return null;
 }
 /* Boutons de la fiche : étapes attendues d'un côté, retours en arrière de l'autre. */
 function buttons(o){
  const c=contexte(o),kind=c.mis?'mission':'project',b=a=>[`data-val="${a}" data-kind="${kind}" data-id="${o.id}"`,BUTTONS[a],a],rare=['withdraw','cancel'],l=active()?actions(c):[];
  return {needed:c.needed,main:l.filter(a=>!rare.includes(a)).map(b),rare:l.filter(a=>rare.includes(a)).map(b)};
 }
 function panel(o){
  if(!active())return '';
  const c=contexte(o),h=H();
  const intro=!c.validator?'Aucun valideur désigné : la clôture ne requiert pas de validation.':!c.needed?'Le valideur est le responsable : aucune validation distincte n’est requise.':esc(c.state||(c.mis?'Pas encore soumise':'Pas encore soumis'));
  if(!c.needed&&!c.list.length)return '';
  const log=c.list.length?`<ul class="plist">${c.list.slice().reverse().map(e=>`<li><strong>${esc(e.Decision)}</strong> · ${h.dFr(e.Le)} · ${esc(h.personne(e.AuteurUID))}${e.Commentaire?`<br><small>${esc(e.Commentaire)}</small>`:''}</li>`).join('')}</ul>`:'';
  return `<section class="panel"><h3>Validation</h3><p>${intro}</p>${log}</section>`;
 }

 /* ---------- Écriture ---------- */
 const event=(o,decision,comment)=>['AddRecord','Validations',null,{UID:E().stamp('VAL:'),MissionUID:isMission(o)?o.UID:'',ProjetUID:isMission(o)?'':o.UID,Decision:decision,Commentaire:comment,AuteurUID:S().me.uid||'',Le:E().nowIso()}];
 const table=o=>isMission(o)?'Missions':'Projets';
 const update=(o,fields)=>['UpdateRecord',table(o),o.id,{...fields,ModifieLe:E().nowIso(),Version:Number(o.Version||1)+1}];
 /* Clôture : seulement si la personne peut modifier la cible et, pour un projet, si toutes ses missions sont closes. */
 function closure(o){
  if(isMission(o))return H().canM(o)?update(o,{Statut:'Terminée',Avancement:100,MotifAttente:''}):null;
  return H().canP(o)&&H().missionsDe(o).every(H().closed)?update(o,{Statut:'Terminé'}):null;
 }
 async function stale(o){
  const rows=await E().freshAll('Validations'),key=isMission(o)?'MissionUID':'ProjetUID';
  return history(rows,key,o.UID).length!==history(S().pm.Validations,key,o.UID).length;
 }
 async function record(o,decision,comment,extra,message){
  if(await stale(o))return E().err('Le circuit a évolué entre-temps. Fermez, actualisez les données puis recommencez.');
  const done=await E().apply([event(o,decision,comment),...extra,E().journal(table(o),o.UID,o.id,decision,{Commentaire:comment})],message);
  if(done&&isMission(o))await window.PortailRecurrence.afterClose(o.id);
 }

 const FORMS={
  submit:{title:'Soumettre à validation',decision:'Soumission',done:'Soumission enregistrée.',bouton:'Soumettre'},
  approve:{title:'Valider',decision:'Validation',done:'Validation enregistrée.',bouton:'Valider'},
  return:{title:'Renvoyer pour correction',decision:'Renvoi',done:'Renvoi enregistré.',bouton:'Renvoyer',required:'Motif du renvoi'},
  withdraw:{title:'Retirer la soumission',decision:'Retrait',done:'Soumission retirée.',bouton:'Retirer'},
  cancel:{title:'Annuler la validation',decision:'Retrait',done:'Validation annulée.',bouton:'Annuler la validation',required:'Motif de l’annulation'}
 };
 function form(o,action){
  const f=FORMS[action],mis=isMission(o),askResult=action==='submit'&&mis;
  E().dlg(f.title,`<p><strong>${esc(o.Intitule||o.Titre)}</strong></p>${askResult?E().field('Résultat ou livrable soumis *',E().area('Resultat',o.Resultat),'Indiquez ce qui est soumis, avec la version du document le cas échéant.'):''}${E().field(f.required?f.required+' *':'Commentaire',E().area('Commentaire',''))}`);
  $('#ed-form button[type=submit]').textContent=f.bouton;
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const el=ev.target,comment=E().val(el,'Commentaire');E().err('');
   if(f.required&&!comment)return E().err(f.required+' : champ obligatoire.');
   const extra=[];
   if(askResult){const r=E().val(el,'Resultat');if(!r)return E().err('Le résultat ou livrable soumis est obligatoire.');if(r!==(o.Resultat||''))extra.push(update(o,{Resultat:r}));}
   if(action==='approve'){const c=closure(o);if(c)extra.push(c);}
   await record(o,f.decision,comment,extra,f.done);};
 }
 async function close(o){
  const c=closure(o);if(!c)return say(isMission(o)?'Clôture non autorisée pour votre profil.':'Le projet ne peut pas être clos tant que des missions restent ouvertes.');
  if(!confirm('Clôturer « '+(o.Intitule||o.Titre)+' » ?'))return;
  try{if(await stale(o))return say('Le circuit a évolué : actualisez les données.');
   await E().write([c,E().journal(table(o),o.UID,o.id,'Clôture après validation',{})]);say('Clôture enregistrée.');render();if(isMission(o))await window.PortailRecurrence.afterClose(o.id);}
  catch(e){say('Clôture refusée : '+(e.message||e));}
 }

 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-val]');if(!b)return;
  const o=S().pm[b.dataset.kind==='mission'?'Missions':'Projets'].find(x=>x.id===Number(b.dataset.id));if(!o)return;
  return b.dataset.val==='close'?close(o):form(o,b.dataset.val);
 });

 window.PortailValidation={history,stateOf,required,actions,retrait,event,contexte,buttons,panel,tag:tagHtml,pending};
})();
