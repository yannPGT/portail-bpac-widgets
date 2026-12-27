/* Portail BPAC · Travaux : cheminement d'une mission ou d'un projet (étapes en tête de fiche et suivi daté).
   Aucune saisie ni table nouvelle : le suivi est recomposé depuis le journal, les validations et les avis. */
(function(){
 'use strict';
 const DECISIONS={Soumission:'a soumis à validation',Validation:'a validé',Renvoi:'a renvoyé pour correction',Retrait:'a retiré la soumission ou la validation'};
 /* Ces actions sont décrites par leurs tables d'origine : les reprendre du journal les doublerait. */
 const REPRISES=['Avis demandé','Avis rendu','Demande d’avis annulée','Soumission','Validation','Renvoi','Retrait'];
 const CHAMPS={Intitule:'intitulé',Titre:'titre',Attendus:'attendus',Contexte:'contexte',Objectifs:'objectifs',Priorite:'priorité',Visibilite:'visibilité',ResponsableUID:'responsable',SuperviseurUID:'superviseur',ValideurUID:'valideur',EntitePiloteUID:'service pilote',DateDebut:'début',DateFin:'fin prévue',EcheanceCourante:'échéance',ProjetUID:'projet',ActionUID:'plan d’action',Resultat:'résultat',Avancement:'avancement',MotifAttente:'motif d’attente',Origine:'origine',Type:'type',Recurrence:'récurrence',RecurrenceFin:'fin de récurrence'};
 const TACHES={'Tâches ajoutées':'a ajouté des tâches','Tâche terminée':'a terminé la tâche','Tâche rouverte':'a rouvert la tâche','Tâche modifiée':'a modifié la tâche','Tâche retirée':'a retiré la tâche'};
 const VISIBLES=8;

 const isMission=o=>o.Titre===undefined;
 const iso=v=>v===null||v===undefined||v===''?'':typeof v==='number'?new Date(v*1000).toISOString():String(v);
 /* Jour civil à Paris d'un horodatage ; une date seule est inchangée. */
 const jour=v=>{const s=iso(v);if(!s.includes('T'))return s.slice(0,10);const d=new Date(s);return isNaN(d)?s.slice(0,10):new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(d);};
 const lire=t=>{try{return JSON.parse(t)||{};}catch(e){return {};}};

 /* ---------- Logique pure ---------- */
 function duJournal(l,h){
  const d=lire(l.Changements),a=l.Action,t=x=>({texte:x});
  if(a==='Création')return t('a créé '+(l.TableCible==='Missions'?'la mission':'le projet'));
  if(a==='Démarrage')return t('a démarré la mission');
  if(a==='Avancement'&&d.Avancement)return t('a porté l’avancement de '+d.Avancement[0]+' % à '+d.Avancement[1]+' %');
  if(a==='Modification'){
   const statut=d.Statut&&d.Statut[1];
   if(statut==='Terminée'||statut==='Terminé')return {texte:l.TableCible==='Missions'?'a terminé la mission':'a terminé le projet',detail:d.Resultat?d.Resultat[1]:''};
   if(statut)return {texte:'a passé le statut à « '+statut+' »',detail:d.MotifAttente?d.MotifAttente[1]:d.Statut[2]||''};
   const champs=Object.keys(d).filter(k=>CHAMPS[k]).map(k=>CHAMPS[k]);
   return t('a modifié'+(champs.length?' : '+champs.join(', '):' la fiche'));
  }
  if(a==='Collaborateur ajouté')return t('a désigné '+h.personne(d.PersonneUID)+' comme collaborateur');
  if(a==='Collaborateur retiré')return t('a retiré '+h.personne(d.PersonneUID)+' des collaborateurs');
  if(TACHES[a])return t(TACHES[a]+' : '+d.Objet);
  const sujet=d.Titre||d.Section||d.Objet;
  return t(a.charAt(0).toLowerCase()+a.slice(1)+(sujet?' : '+sujet:''));
 }
 /* h.personne traduit un identifiant en nom ; le résultat est trié du plus ancien au plus récent. */
 function evenements(o,sources,h){
  const cle=isMission(o)?'MissionUID':'ProjetUID',table=isMission(o)?'Missions':'Projets',siens=l=>(l||[]).filter(x=>x[cle]===o.UID),l=[];
  const ajoute=(le,qui,texte,detail)=>l.push({le:iso(le),qui,texte,detail:detail||''});
  const journal=(sources.historique||[]).filter(x=>x.UIDCible===o.UID&&x.TableCible===table);
  journal.filter(x=>!REPRISES.includes(x.Action)).forEach(x=>{const e=duJournal(x,h);ajoute(x.Date,x.AuteurDeclare||'',e.texte,e.detail);});
  if(o.CreeLe&&!journal.some(x=>x.Action==='Création'))ajoute(o.CreeLe,'',(isMission(o)?'Mission créée':'Projet créé'));
  siens(sources.validations).forEach(v=>ajoute(v.Le,h.personne(v.AuteurUID),DECISIONS[v.Decision]||v.Decision,v.Commentaire));
  /* Décisions, arbitrages et blocages : étapes du travail. Les simples messages restent dans les échanges. */
  siens(sources.messages).filter(m=>m.Nature!=='Message').forEach(m=>{
   ajoute(m.CreeLe,h.personne(m.AuteurUID),({'Décision':'a consigné une décision','Arbitrage':'a demandé l’arbitrage de '+h.personne(m.AttenduDe),'Blocage':'a signalé un blocage'})[m.Nature],m.Texte);
   if(m.ClosLe)ajoute(m.ClosLe,h.personne(m.ClosParUID),m.Nature==='Blocage'?'a levé le blocage':m.ClosParUID===m.AttenduDe?'a rendu son arbitrage':'a retiré la demande d’arbitrage',m.Reponse);
  });
  const demandes=new Map();
  siens(sources.avis).forEach(a=>{
   const k=iso(a.DemandeLe)+'|'+a.DemandeurUID+'|'+a.Objet,g=demandes.get(k)||{a,qui:[]};g.qui.push(h.personne(a.DestinataireUID));demandes.set(k,g);
   if(a.RenduLe)ajoute(a.RenduLe,h.personne(a.DestinataireUID),'a rendu un avis '+String(a.Reponse||'').toLocaleLowerCase('fr-FR')+' : '+a.Objet,a.Commentaire);
   if(a.AnnuleLe)ajoute(a.AnnuleLe,h.personne(a.DemandeurUID),'a annulé la demande d’avis adressée à '+h.personne(a.DestinataireUID));
  });
  demandes.forEach(g=>ajoute(g.a.DemandeLe,h.personne(g.a.DemandeurUID),'a demandé l’avis de '+g.qui.join(', ')+' : '+g.a.Objet,g.a.Consigne));
  return l.sort((a,b)=>a.le.localeCompare(b.le));
 }
 /* Jour de clôture : colonne DateCloture (remplie par Grist) ; à défaut, dernière clôture inscrite au journal. */
 function jourCloture(m,historique){
  if(m.Statut!=='Terminée')return '';
  if(m.DateCloture)return jour(m.DateCloture);
  const clos=(historique||[]).filter(x=>x.UIDCible===m.UID&&x.TableCible==='Missions'&&(['Clôture après validation','Validation'].includes(x.Action)||(lire(x.Changements).Statut||[])[1]==='Terminée')).map(x=>iso(x.Date)).sort();
  return jour(clos.pop()||'');
 }
 /* Bilan d'une année : missions à échéance dans l'année (et part terminée), missions closes dans l'année quelle que soit leur échéance. */
 function bilanAnnuel(missions,annee,historique){
  const dans=j=>j.slice(0,4)===String(annee),actives=missions.filter(m=>m.Statut!=='Annulée'),prevues=actives.filter(m=>dans(iso(m.EcheanceCourante)));
  return {prevues:prevues.length,faites:prevues.filter(m=>m.Statut==='Terminée').length,closes:actives.filter(m=>dans(jourCloture(m,historique))).length};
 }
 /* Étapes du circuit : seules celles qui concernent le travail sont affichées. */
 function etapes({mission,statut,cree,demarre,avisRendus,avisTotal,validation,clos,termine}){
  const engage=mission?statut!=='À engager':true,l=[{nom:mission?'Créée':'Créé',fait:true,note:cree},{nom:'En cours',fait:engage,note:engage?demarre:'À démarrer'}];
  if(avisTotal)l.push({nom:'Avis',fait:avisRendus===avisTotal,note:avisRendus+' sur '+avisTotal+' rendu'+(avisRendus>1?'s':'')});
  if(validation)l.push({nom:'Validation',fait:validation.etat==='Validée',note:validation.etat==='Soumise'?'En attente de '+validation.valideur:validation.etat==='Renvoyée'?'Correction demandée':validation.etat==='Validée'?validation.valideur:'À soumettre'});
  l.push({nom:mission?'Terminée':'Terminé',fait:clos,note:clos?termine:''});
  if(clos)l.forEach(e=>{e.fait=true;});
  const courante=l.findIndex(e=>!e.fait);
  return l.map((e,i)=>({...e,etat:e.fait?'fait':i===courante?'courant':'avenir'}));
 }

 /* ---------- Affichage ---------- */
 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state;
 const dFr=v=>v?H().dFr(v):'';
 const sources=()=>({historique:S().pm.Historique,validations:S().pm.Validations,avis:S().pm.Avis,messages:S().pm.Messages});
 const liste=o=>evenements(o,sources(),{personne:H().personne});
 function bandeau(o){
  const h=H(),mission=isMission(o),l=liste(o),avis=(S().pm.Avis||[]).filter(a=>a[mission?'MissionUID':'ProjetUID']===o.UID&&!a.AnnuleLe),c=window.PortailValidation.contexte(o);
  const date=motif=>dFr((l.filter(e=>motif.test(e.texte)).pop()||{}).le||'');
  const clos=mission?o.Statut==='Terminée':['Terminé','Archivé'].includes(o.Statut);
  if(o.Statut==='Annulée')return '';
  const e=etapes({mission,statut:o.Statut,cree:dFr(iso(o.CreeLe)),demarre:date(/a démarré/)||dFr(iso(o.DateDebut)),avisRendus:avis.filter(a=>a.RenduLe).length,avisTotal:avis.length,
   validation:c.needed?{etat:c.state,valideur:h.personne(c.validator)}:null,clos,termine:(mission&&dFr(jourCloture(o,S().pm.Historique)))||date(/a terminé/)});
  return `<ol class="etapes" aria-label="Cheminement">${e.map(x=>`<li class="${x.etat}" ${x.etat==='courant'?'aria-current="step"':''}><strong>${x.etat==='fait'?'<span aria-hidden="true">✓ </span><span class="sr">Fait : </span>':''}${x.nom}</strong><small>${esc(x.note||'')}</small></li>`).join('')}</ol>`;
 }
 function panel(o){
  const l=liste(o);if(!l.length)return '';
  const ligne=e=>`<li><span class="suivi-d">${dFr(e.le)}</span><div><p>${e.qui?`<strong>${esc(e.qui)}</strong> `:''}${esc(e.texte)}</p>${e.detail?`<p class="muted pre">${esc(e.detail)}</p>`:''}</div></li>`;
  const avant=l.slice(0,-VISIBLES),apres=l.slice(-VISIBLES);
  return `<section class="panel"><h3>${isMission(o)?'Suivi de la mission':'Suivi du projet'}</h3>${avant.length?`<details class="suivi-avant"><summary>${H().pl(avant.length,'étape antérieure','étapes antérieures')}</summary><ol class="suivi">${avant.map(ligne).join('')}</ol></details>`:''}<ol class="suivi">${apres.map(ligne).join('')}</ol></section>`;
 }
 window.PortailSuivi={jourCloture,bilanAnnuel,evenements,etapes,bandeau,panel};
})();
