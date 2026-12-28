/* Portail BPAC · centre d'alertes : ce qui attend la personne, ce qui a changé depuis sa dernière lecture, ses échéances proches.
   Rien n'est envoyé par courriel : les alertes sont recomposées à chaque lecture des données.
   La date de dernière lecture est conservée dans la table AlertesLues, une ligne par personne. */
(function(){
 'use strict';
 const JOUR=86400000,RECUL_JOURS=14,ECHEANCE_JOURS=7,MAX_LIGNES=15;

 /* ---------- Logique pure ---------- */
 const isMission=o=>o.Titre===undefined;
 const lire=t=>{try{return JSON.parse(t)||{};}catch(e){return {};}};
 const horodate=v=>v===null||v===undefined||v===''?'':typeof v==='number'?new Date(v*1000).toISOString():String(v);
 /* Faits survenus depuis « seuil », dus à une autre personne et qui concernent « moi ».
    s : messages, avis, validations, historique, absences ; mien(o) : la personne participe au travail ; cible(x) : mission ou projet visé. */
 function nouveautes(s,{moi,seuil,cible,mien}){
  const l=[],ajoute=(le,qui,texte,o,detail)=>{if(horodate(le)>seuil&&qui!==moi)l.push({le:horodate(le),qui,texte,o,detail:detail||''});};
  s.messages.forEach(m=>{
   const o=cible(m);if(!o)return;
   const vise=String(m.Mentions||'').split(/\s+/).includes(moi);
   if(vise||mien(o))ajoute(m.CreeLe,m.AuteurUID,({'Décision':'a consigné une décision','Arbitrage':'a demandé un arbitrage','Blocage':'a signalé un blocage'})[m.Nature]||(vise?'vous a adressé un message':'a écrit un message'),o,m.Texte);
   if(m.ClosLe&&(m.AuteurUID===moi||mien(o)))ajoute(m.ClosLe,m.ClosParUID,m.Nature==='Blocage'?'a levé le blocage':m.ClosParUID===m.AttenduDe?'a rendu son arbitrage':'a retiré la demande d’arbitrage',o,m.Reponse);
  });
  s.avis.forEach(a=>{const o=cible(a);if(o&&a.DemandeurUID===moi&&!a.AnnuleLe)ajoute(a.RenduLe,a.DestinataireUID,'a rendu un avis '+String(a.Reponse||'').toLowerCase(),o,a.Commentaire);});
  s.validations.forEach(v=>{const o=cible(v);if(o&&o.ResponsableUID===moi&&['Validation','Renvoi'].includes(v.Decision))ajoute(v.Le,v.AuteurUID,v.Decision==='Validation'?'a validé':'a demandé une correction',o,v.Commentaire);});
  s.historique.forEach(x=>{
   const d=lire(x.Changements),o=cible({[x.TableCible==='Missions'?'MissionUID':'ProjetUID']:x.UIDCible});if(!o||!['Missions','Projets'].includes(x.TableCible))return;
   if(x.Action==='Collaborateur ajouté'&&d.PersonneUID===moi)l.push({le:horodate(x.Date),nom:x.AuteurDeclare,texte:'vous a désigné comme collaborateur',o,detail:''});
   else if((Array.isArray(d.ResponsableUID)?d.ResponsableUID[1]:x.Action==='Création'&&d.ResponsableUID)===moi)l.push({le:horodate(x.Date),nom:x.AuteurDeclare,texte:'vous a confié ce travail',o,detail:''});
  });
  s.absences.forEach(a=>{if(a.PersonneUID===moi&&['Validée','Refusée','À modifier'].includes(a.Statut))ajoute(a.DecisionLe||a.AvisServiceLe,a.DecisionLe?a.DecisionParUID:a.AvisServiceParUID,({'Validée':'a validé votre demande','Refusée':'a refusé votre demande','À modifier':'demande une modification'})[a.Statut],null,a.Decision||a.AvisService);});
  return l.filter(x=>x.le>seuil).sort((a,b)=>b.le.localeCompare(a.le));
 }

 /* ---------- Contexte ---------- */
 const T=()=>window.PortailTravaux,H=()=>T().helpers,S=()=>T().state,X=()=>window.PortailEchanges;
 const me=()=>S().me.uid;
 const memorise=()=>!S().missing.has('AlertesLues');
 const lecture=()=>(S().pm.AlertesLues||[]).filter(r=>r.PersonneUID===me()).sort((a,b)=>String(b.LueLe).localeCompare(String(a.LueLe)))[0];
 /* Première visite ou table absente : les deux dernières semaines, sans jamais remonter plus loin que la dernière lecture. */
 const seuil=()=>String((lecture()||{}).LueLe||new Date(Date.now()-RECUL_JOURS*JOUR).toISOString());
 const chaine=v=>typeof v==='string'?v:'';
 function recentes(){
  const pm=S().pm,h=H(),nom=h.personne(me());
  return nouveautes({messages:pm.Messages||[],avis:pm.Avis,validations:pm.Validations,historique:pm.Historique,absences:(pm.Absences||[]).map(a=>({...a,Decision:chaine(a.Decision),AvisService:chaine(a.AvisService),DecisionParUID:chaine(a.DecisionParUID),AvisServiceParUID:chaine(a.AvisServiceParUID)}))},
   {moi:me(),seuil:seuil(),cible:x=>h.byUid(x.MissionUID?'Missions':'Projets',x.MissionUID||x.ProjetUID),mien:o=>isMission(o)?h.isMineM(o):[o.ResponsableUID,o.SuperviseurUID,o.ValideurUID,...h.collabsP(o)].includes(me())}).filter(x=>!(x.nom&&x.nom===nom));
 }
 function echeances(){
  const h=H(),limite=new Date(h.today().getTime()+X().parametre('AlerteEcheanceJours',ECHEANCE_JOURS)*JOUR);
  return S().pm.Missions.filter(m=>!h.closed(m)&&(m.ResponsableUID===me()||h.collabs(m).includes(me()))).filter(m=>{const e=h.toDate(m.EcheanceCourante);return e&&e<=limite;}).sort(h.compact);
 }
 function compose(){
  if(!S().ready||!me())return null;
  const a=window.PortailDashboard.aTraiter().decisions,abs=window.PortailConges.attentes();
  return {decisions:a.filter(x=>x.motif!=='Avis reçu'),absences:abs,nouveautes:recentes(),echeances:echeances(),cartes:window.PortailPersonnel.alertesCartes()};
 }
 const total=c=>c.decisions.length+c.absences.length+c.nouveautes.length+c.cartes.filter(x=>x.aTraiter).length;

 /* ---------- Affichage ---------- */
 const ouvre=o=>`data-alerte="ouvrir" data-t="${isMission(o)?'M':'P'}" data-id="${o.id}"`;
 const titre=o=>`<button type="button" class="linklike" ${ouvre(o)}>${esc(o.Intitule||o.Titre)}</button>`;
 const groupe=(t,l,rendu)=>l.length?`<section class="al-g"><h3>${t} <small>${l.length}</small></h3><ul class="plist">${l.slice(0,MAX_LIGNES).map(x=>`<li>${rendu(x)}</li>`).join('')}</ul>${l.length>MAX_LIGNES?`<p class="muted">Les ${MAX_LIGNES} premières sur ${l.length} sont affichées.</p>`:''}</section>`:'';
 const extrait=t=>{const s=String(t||'').replace(/\s+/g,' ').trim();return s.length>140?s.slice(0,139)+'…':s;};
 function contenu(c){
  const h=H(),n=total(c)+c.echeances.length+c.cartes.length;
  return `${n?'':'<p class="empty">Rien n’attend votre attention.</p>'}
   ${groupe('À traiter',[...c.decisions,...c.absences],x=>x.o?`${titre(x.o)} ${h.tag(x.motif,x.cls)}`:`<button type="button" class="linklike" data-conge="ouvrir" data-k="${x.k}">${esc(x.t)}</button> ${h.tag(x.motif,'tag-run')}`)}
   ${groupe('Cartes agent à renouveler',c.cartes,x=>`<button type="button" class="linklike" ${x.moi?'data-perso="rubrique" data-r="mafiche"':`data-perso="fiche" data-uid="${esc(x.uid)}"`}>${x.moi?'Ma carte agent':esc(h.personne(x.uid))}</button> ${x.echu?h.tag('Expirée','tag-late'):''} ${x.demande?h.tag('Renouvellement en cours','tag-run'):''} <small>${x.echu?'depuis le':'expire le'} ${h.dFr(x.date)}${x.demande?', demande du '+h.dFr(x.demande):''}</small>`)}
   ${groupe('Nouveautés',c.nouveautes,x=>`<p><strong>${esc(x.nom||h.personne(x.qui))}</strong> ${esc(x.texte)} <small>${h.dFr(x.le)}</small></p>${x.o?titre(x.o):'<button type="button" class="linklike" data-conge="ouvrir" data-k="mes">Mes demandes</button>'}${x.detail?`<p class="muted">${esc(extrait(x.detail))}</p>`:''}`)}
   ${groupe('Échéances proches ou dépassées',c.echeances,m=>`${titre(m)} ${h.retard(m)?h.tag('En retard','tag-late'):''} <small>${h.dFr(m.EcheanceCourante)}</small>`)}
   ${c.nouveautes.length&&memorise()?'<div class="actions"><button type="button" class="secondary" data-alerte="lu">Marquer les nouveautés comme lues</button></div>':''}`;
 }
 function maj(){
  const b=$('#alertes');if(!b)return;
  const c=compose();b.hidden=!c;if(!c)return;
  const n=total(c);b.querySelector('.nb').textContent=n?(n>99?'99+':n):'';b.setAttribute('aria-label',n?'Alertes : '+H().pl(n,'élément à voir','éléments à voir'):'Alertes : aucune');
 }
 const ouvrir=()=>{const c=compose();if(c)openDialog('Alertes',`<div class="alertes-c">${contenu(c)}</div>`);};
 async function marquer(){
  const l=lecture(),LueLe=new Date().toISOString(),acts=[l?['UpdateRecord','AlertesLues',l.id,{LueLe}]:['AddRecord','AlertesLues',null,{PersonneUID:me(),LueLe}]];
  await window.PortailEdition.apply(acts,'Nouveautés marquées comme lues.');
 }
 if(typeof document!=='undefined'){
  document.addEventListener('click',ev=>{
   const b=ev.target.closest('[data-alerte]');
   if(!b){if(ev.target.closest('.alertes-c [data-conge],.alertes-c [data-perso]'))$('#modal').close();return;}
   if(b.dataset.alerte==='centre')return ouvrir();
   if(b.dataset.alerte==='lu')return marquer();
   $('#modal').close();S().sel={t:b.dataset.t,id:Number(b.dataset.id)};tab=b.dataset.t==='P'?'projets':'missions';render();
  });
 }
 window.PortailAlertes={nouveautes,maj};
})();
