/* Portail BPAC · Travaux T6 : avis d'un collaborateur désigné sur un travail réalisé.
   Une ligne d'Avis par personne sollicitée ; l'avis est consultatif et ne bloque jamais la clôture.
   Les droits réels sont ceux des règles d'accès Grist ; les boutons affichés ne sont que des indications. */
(function(){
 'use strict';
 const REPONSES=['Favorable','Favorable avec réserves','Défavorable'],DELAI_JOURS=7,RECENT_JOURS=7,JOUR=86400000;
 const RESERVEES=['Restreint','Chefferie'];

 /* ---------- Logique pure ---------- */
 const isMission=o=>o.Titre===undefined;
 const cle=o=>isMission(o)?'MissionUID':'ProjetUID';
 const etatDe=(a,jour)=>a.AnnuleLe?'Annulé':a.RenduLe?'Rendu':a.Echeance&&a.Echeance<jour?'En retard':'Attendu';
 const enAttente=a=>!a.RenduLe&&!a.AnnuleLe;
 /* Collaborateurs : accès nominatif « Édition » encore valide, à la mission ou à son projet. Un collaborateur
    du projet n'est pas proposé sur une mission restreinte, qu'il ne peut pas lire. */
 function designes(o,acces,jour){
  const valide=a=>a.PersonneUID&&a.Droit==='Édition'&&(!a.fin||a.fin>=jour),l=[];
  const ajoute=(liste,origine)=>liste.filter(valide).forEach(a=>{if(!l.some(x=>x.uid===a.PersonneUID))l.push({uid:a.PersonneUID,origine});});
  if(isMission(o))ajoute(acces.missions.filter(a=>a.MissionUID===o.UID),'mission');
  const projet=isMission(o)?o.ProjetUID:o.UID;
  if(projet&&!(isMission(o)&&RESERVEES.includes(o.Visibilite)))ajoute(acces.projets.filter(a=>a.ProjetUID===projet),'projet');
  return l;
 }

 /* ---------- Contexte ---------- */
 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state,E=()=>window.PortailEdition;
 const isoDay=v=>{if(v===null||v===undefined||v==='')return '';if(typeof v==='number')return new Date(v*1000).toISOString().slice(0,10);return String(v).slice(0,10);};
 const jourLocal=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const aujourdhui=()=>jourLocal(new Date());
 const active=()=>!S().missing.has('Avis');
 const me=()=>S().me.uid;
 const etat=a=>etatDe({...a,Echeance:isoDay(a.Echeance)},aujourdhui());
 const avisDe=o=>(S().pm.Avis||[]).filter(a=>a[cle(o)]===o.UID).sort((a,b)=>b.id-a.id);
 const cible=a=>H().byUid(a.MissionUID?'Missions':'Projets',a.MissionUID||a.ProjetUID);
 const clos=o=>isMission(o)?H().closed(o):['Terminé','Archivé'].includes(o.Statut);
 const editable=o=>isMission(o)?H().canM(o):H().canP(o);
 const collaborateurs=o=>{const avec=l=>l.map(a=>({...a,fin:isoDay(a.DateFin)}));return designes(o,{missions:avec(S().pm.MissionsAcces),projets:avec(S().pm.ProjetsAcces)},aujourdhui()).filter(x=>x.uid!==me());};
 const demandePour=o=>avisDe(o).find(a=>enAttente(a)&&a.DestinataireUID===me());

 /* Accueil : avis à rendre par la personne, puis avis reçus récemment par la personne qui les a demandés. */
 function pending(o){
  if(!active()||!me()||clos(o))return null;
  const d=demandePour(o);
  if(d)return {rang:0,motif:'Avis demandé',cls:etat(d)==='En retard'?'tag-late':'tag-run',echeance:d.Echeance};
  const limite=new Date(Date.now()-RECENT_JOURS*JOUR).toISOString();
  return avisDe(o).some(a=>a.DemandeurUID===me()&&!a.AnnuleLe&&a.RenduLe&&String(a.RenduLe)>=limite)?{rang:2,motif:'Avis reçu',cls:'tag-run'}:null;
 }

 /* ---------- Bloc de la fiche ---------- */
 const TAGS={'Favorable':'tag-done','Favorable avec réserves':'tag-wait','Défavorable':'tag-wait','Attendu':'tag-run','En retard':'tag-late','Annulé':''};
 const docDe=a=>a.DocumentUID&&S().pm.Documents.find(d=>d.UID===a.DocumentUID);
 /* L'action se place sur la demande elle-même : on choisit ainsi l'avis à rendre quand il y en a plusieurs. */
 function ligne(a,o){
  const aRendre=enAttente(a)&&a.DestinataireUID===me()&&!clos(o),h=H(),e=etat(a),t=e==='Rendu'?a.Reponse:e,d=docDe(a),jour=v=>h.dFr(String(v||'').slice(0,10));
  return `<li><p class="avis-t"><strong>${esc(h.personne(a.DestinataireUID))}</strong> ${h.tag(t,TAGS[t]||'')}${aRendre?`<button type="button" class="btn-s avis-rendre" data-avis="rendre" data-id="${a.id}" aria-label="Rendre mon avis : ${esc(a.Objet)}">Rendre mon avis</button>`:''}</p>
   <p>${esc(a.Objet)}${d?` · ${h.docLink(d)}`:''}</p>${a.Consigne?`<p class="muted pre">${esc(a.Consigne)}</p>`:''}
   ${a.Commentaire?`<blockquote class="pre">${esc(a.Commentaire)}</blockquote>`:''}
   <small>Demandé par ${esc(h.personne(a.DemandeurUID))} le ${jour(a.DemandeLe)}${e==='Rendu'?` · rendu le ${jour(a.RenduLe)}`:enAttente(a)&&isoDay(a.Echeance)?` · attendu le ${h.dFr(a.Echeance)}`:''}</small>
   ${enAttente(a)&&a.DemandeurUID===me()?` <button type="button" class="linklike" data-avis="annuler" data-id="${a.id}">Annuler la demande</button>`:''}</li>`;
 }
 function panel(o){
  if(!active())return '';
  const l=avisDe(o),ed=editable(o)&&!clos(o),n=l.filter(enAttente).length,type=isMission(o)?'mission':'projet',dispo=ed&&collaborateurs(o).length>0;
  if(!l.length&&!ed)return '';
  const b=dispo?`<span class="h3-actions"><button type="button" class="secondary btn-s" data-avis="demander" data-kind="${type}" data-id="${o.id}">Demander un avis</button></span>`:'';
  const vide=dispo?'<p class="empty">Aucun avis demandé.</p>':ed?`<p class="empty">L’avis se demande à un collaborateur désigné. <button type="button" class="linklike" data-ed="${isMission(o)?'add-collab':'add-collab-projet'}" data-id="${o.id}">Ajouter un collaborateur</button></p>`:'';
  return `<section class="panel"><h3><span>Avis <small>${n?H().pl(n,'attendu','attendus'):''}</small></span>${b}</h3>${l.length?`<ul class="plist avis">${l.map(a=>ligne(a,o)).join('')}</ul>`:vide}</section>`;
 }

 /* ---------- Saisie ---------- */
 const table=o=>isMission(o)?'Missions':'Projets';
 function demander(o){
  const h=H(),e=E(),l=collaborateurs(o),attente=new Set(avisDe(o).filter(enAttente).map(a=>a.DestinataireUID)),docs=(isMission(o)?h.docsDe(o):h.docsProjet(o)).filter(d=>d.Type!=='Espace documentaire');
  const libres=l.filter(x=>!attente.has(x.uid)),seul=libres.length===1;
  e.dlg('Demander un avis',`<p><strong>${esc(o.Intitule||o.Titre)}</strong></p>
   <fieldset class="choix"><legend>À qui ? *</legend>${l.map(x=>`<label><input type="checkbox" name="Destinataires" value="${esc(x.uid)}" ${attente.has(x.uid)?'disabled':''} ${seul&&!attente.has(x.uid)?'checked':''}><span>${esc(h.personne(x.uid))} <small>${attente.has(x.uid)?'avis déjà attendu':'collaborateur '+(x.origine==='mission'?'de la mission':'du projet')}</small></span></label>`).join('')}</fieldset>
   ${e.field('Travail soumis à avis *','<input name="Objet" placeholder="Ex. : projet de catalogue, version 2">')}
   ${docs.length?e.field('Document concerné',`<select name="DocumentUID">${e.options(docs.map(d=>[d.UID,d.Titre||d.Url]),'','Aucun')}</select>`):''}
   ${e.field('Question ou points d’attention',e.area('Consigne',''))}
   ${e.field('Réponse attendue le',`<input type="date" name="Echeance" value="${jourLocal(new Date(Date.now()+DELAI_JOURS*JOUR))}">`)}`);
  $('#ed-form button[type=submit]').textContent='Transmettre';
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,qui=[...f.querySelectorAll('[name=Destinataires]:checked')].map(x=>x.value),objet=e.val(f,'Objet'),ech=e.val(f,'Echeance');e.err('');
   if(!qui.length)return e.err('Choisissez au moins une personne.');
   if(!objet)return e.err('Précisez le travail soumis à avis.');
   if(ech&&ech<aujourdhui())return e.err('La date de réponse est déjà passée.');
   const now=e.nowIso(),base={MissionUID:'',ProjetUID:'',[cle(o)]:o.UID,DemandeurUID:me(),Objet:objet,Consigne:e.val(f,'Consigne'),DocumentUID:e.val(f,'DocumentUID'),Echeance:e.dateOut(ech),DemandeLe:now};
   await e.apply([...qui.map(u=>['AddRecord','Avis',null,{UID:e.stamp('AV:'),...base,DestinataireUID:u}]),e.journal(table(o),o.UID,o.id,'Avis demandé',{Objet:objet,Destinataires:qui})],
    qui.length>1?'Demandes d’avis transmises.':'Demande d’avis transmise.');};
 }
 const depassee=async a=>{const x=(await E().freshAll('Avis')).find(r=>r.id===a.id);return !x||!enAttente(x);};
 function rendre(a){
  const h=H(),e=E(),o=cible(a),d=docDe(a);if(!o)return;
  e.dlg('Rendre mon avis',`<p><strong>${esc(a.Objet)}</strong><br><small>${esc(o.Intitule||o.Titre)} · demandé par ${esc(h.personne(a.DemandeurUID))}</small></p>${d?`<p>${h.docLink(d)}</p>`:''}${a.Consigne?`<p class="contexte pre">${esc(a.Consigne)}</p>`:''}
   <fieldset class="choix"><legend>Mon avis *</legend>${REPONSES.map(r=>`<label><input type="radio" name="Reponse" value="${r}"><span>${r}</span></label>`).join('')}</fieldset>
   ${e.field('Observations',e.area('Commentaire',''),'Obligatoires en cas de réserves ou d’avis défavorable. L’avis rendu ne peut plus être modifié.')}`);
  $('#ed-form button[type=submit]').textContent='Rendre l’avis';
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,r=(f.querySelector('[name=Reponse]:checked')||{}).value,c=e.val(f,'Commentaire');e.err('');
   if(!r)return e.err('Choisissez un avis.');
   if(r!==REPONSES[0]&&!c)return e.err('Précisez vos observations.');
   if(await depassee(a))return e.err('Cette demande a été annulée ou traitée entre-temps. Actualisez les données.');
   await e.apply([['UpdateRecord','Avis',a.id,{Reponse:r,Commentaire:c,RenduLe:e.nowIso()}],e.journal(table(o),o.UID,o.id,'Avis rendu',{Objet:a.Objet,Reponse:r})],'Avis rendu.');};
 }
 async function annuler(a){
  const o=cible(a);if(!o||!confirm('Annuler la demande d’avis adressée à '+H().personne(a.DestinataireUID)+' ?'))return;
  if(await depassee(a))return say('Demande déjà traitée : actualisez les données.');
  await E().apply([['UpdateRecord','Avis',a.id,{AnnuleLe:E().nowIso()}],E().journal(table(o),o.UID,o.id,'Demande d’avis annulée',{Objet:a.Objet,Destinataire:a.DestinataireUID})],'Demande annulée.');
 }

 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-avis]');if(!b)return;
  const id=Number(b.dataset.id),trouve=t=>S().pm[t].find(x=>x.id===id);
  if(b.dataset.avis==='demander'){const o=trouve(b.dataset.kind==='mission'?'Missions':'Projets');return o&&demander(o);}
  const a=trouve('Avis');if(a)return b.dataset.avis==='rendre'?rendre(a):annuler(a);
 });

 window.PortailAvis={designes,etatDe,enAttente,pending,panel};
})();
