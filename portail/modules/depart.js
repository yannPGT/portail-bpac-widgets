/* Portail BPAC · Travaux : départ d'un agent, réservé à la chefferie.
   Inventaire de ce qui dépend encore de la personne, puis demande de fermeture d'accès à transmettre au gestionnaire du portail.
   Le portail ne ferme aucun accès : cette écriture relève du propriétaire du document Grist. */
(function(){
 'use strict';
 const LISTE_MAX=8;
 /* ---------- Logique pure ---------- */
 /* Rubriques non vides. « role » désigne une rubrique traitée par la réattribution groupée ; les autres se règlent sur la fiche.
    Les rôles hérités d'un projet n'apparaissent que sur le projet, seul endroit où les changer. */
 function inventaire(uid,s){
  const travaux=[...s.missions,...s.projets],tient=k=>travaux.filter(o=>o[k]===uid).map(o=>({o,titre:o.Intitule||o.Titre}));
  return [
   {titre:'Responsable',role:'ResponsableUID',l:tient('ResponsableUID')},
   {titre:'Valideur',role:'ValideurUID',l:tient('ValideurUID')},
   {titre:'Superviseur',role:'SuperviseurUID',l:tient('SuperviseurUID')},
   {titre:'Collaborateur',l:travaux.filter(o=>o.collabs.includes(uid)).map(o=>({o,titre:o.Intitule||o.Titre}))},
   {titre:'Tâches confiées',l:s.taches.filter(t=>t.personne===uid)},
   {titre:'Avis à rendre',l:s.avis.filter(a=>a.personne===uid)},
   {titre:'Arbitrages et blocages en attente de sa réponse',l:s.points.filter(p=>p.personne===uid)},
   {titre:'Effets du plan d’action',l:s.effets.filter(x=>x.personne===uid)}
  ].filter(g=>g.l.length);
 }
 const total=g=>g.reduce((n,x)=>n+x.l.length,0);
 /* Demande transmise au gestionnaire : seuls des nombres, car des travaux restreints peuvent figurer dans l'inventaire. */
 function demande(nom,jour,groupes){
  return [
   {Titre:'Accès à fermer',Contenu:`Agent : ${nom}\nDernier jour d’accès : ${jour}`},
   {Titre:'Opérations dans Grist',Contenu:'Table Habilitations, ligne de l’agent : saisir ce jour dans DateFinCompte.\nAprès cette date : décocher Actif, puis retirer le compte du partage du document.\nAnnuaire : rendre la fiche inactive une fois les travaux réattribués.\nTables DossiersAgents, CoordonneesAgents et DocumentsAgents : supprimer les lignes de l’agent au terme de la durée de conservation retenue.'},
   {Titre:'Travaux restant à réattribuer',Contenu:groupes.length?groupes.map(g=>`${g.titre} : ${g.l.length}`).join('\n'):'Aucun.'}
  ];
 }

 /* ---------- Contexte ---------- */
 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state,E=()=>window.PortailEdition;
 const visible=()=>H().meOpt().profil==='Chefferie';
 function sources(){
  const h=H(),pm=S().pm,X=window.PortailEchanges,Pl=window.PortailPlan;
  const missions=pm.Missions.filter(m=>!h.closed(m)).map(m=>({...m,collabs:h.collabs(m)})),projets=pm.Projets.filter(p=>!['Terminé','Archivé'].includes(p.Statut)).map(p=>({...p,collabs:h.collabsP(p)}));
  const ouvert=(mu,pu)=>mu?missions.find(m=>m.UID===mu):projets.find(p=>p.UID===pu);
  return {missions,projets,
   taches:missions.flatMap(m=>window.PortailTaches.ouvertesDe(m).filter(t=>t.personne).map(t=>({o:m,titre:t.titre,personne:t.personne}))),
   avis:(pm.Avis||[]).filter(window.PortailAvis.enAttente).map(a=>({o:ouvert(a.MissionUID,a.ProjetUID),titre:a.Objet||'Avis',personne:a.DestinataireUID})).filter(a=>a.o),
   points:[...missions,...projets].flatMap(o=>X.ouverts(o).map(m=>({o,titre:m.Nature+' : '+m.Texte,personne:m.AttenduDe}))),
   effets:Pl.available()?Pl.effetsOuverts().map(a=>({titre:a.Titre,personne:a.ResponsableUID})):[]};
 }

 /* ---------- Affichage ---------- */
 const lien=x=>x.o?`<button type="button" class="linklike" data-alerte="ouvrir" data-t="${x.o.Titre===undefined?'M':'P'}" data-id="${x.o.id}">${esc(x.titre)}</button>`:esc(x.titre);
 const rubrique=(g,uid)=>{const n=g.role?window.PortailJalons.aReattribuer(uid,g.role).length:0;
  return `<section class="al-g dep-g"><h3><span>${g.titre} <small>${g.l.length}</small></span>${n?`<button type="button" class="secondary btn-s" data-depart="reattribuer" data-role="${g.role}" aria-label="Réattribuer : ${g.titre.toLowerCase()}">Réattribuer</button>`:''}</h3><ul class="plist">${g.l.slice(0,LISTE_MAX).map(x=>`<li>${lien(x)}</li>`).join('')}</ul>${g.l.length>LISTE_MAX?`<p class="muted">et ${g.l.length-LISTE_MAX} de plus</p>`:''}</section>`;};
 function ouvrir(uid){
  if(!visible())return;
  const e=E(),s=sources();
  e.dlg('Préparer un départ',`<p class="muted">Ce qui dépend encore de l’agent, à réattribuer avant la fermeture de son accès.</p><div class="ed-grid">${e.field('Agent',`<select name="Agent">${e.options(e.persons(),uid||'','— Choisir —')}</select>`)}${e.field('Dernier jour d’accès',`<input type="date" name="Jour">`)}</div><div id="dep-l" class="alertes-c" aria-live="polite"></div>`);
  const f=$('#ed-form'),envoi=f.querySelector('[type=submit]'),liste=()=>inventaire(f.elements.Agent.value,s);envoi.textContent='Rédiger la demande de fermeture';
  const maj=()=>{const u=f.elements.Agent.value,g=liste();e.err('');$('#dep-l').innerHTML=!u?'':g.length?`<p role="status"><strong>${H().pl(total(g),'élément à reprendre','éléments à reprendre')}</strong></p>${g.map(x=>rubrique(x,u)).join('')}`:'<p class="empty" role="status">Plus rien ne dépend de cet agent.</p>';};
  f.elements.Agent.addEventListener('change',maj);maj();
  $('#dep-l').addEventListener('click',ev=>{const b=ev.target.closest('[data-depart=reattribuer]');if(!b)return;const u=f.elements.Agent.value;$('#modal').close();window.PortailJalons.reattribuer({de:u,role:b.dataset.role},()=>ouvrir(u));});
  f.onsubmit=ev=>{ev.preventDefault();const u=f.elements.Agent.value,jour=f.elements.Jour.value;e.err('');
   if(!u)return e.err('Choisissez un agent.');if(!jour)return e.err('Indiquez le dernier jour d’accès.');
   const nom=H().personne(u),secs=demande(nom,H().dFr(jour),liste());$('#modal').close();
   e.afficheNote({Titre:nom},secs,H().jourCourant(),'départ de l’agent','DEMANDE DE FERMETURE D’ACCÈS','Demande de fermeture d’accès');};
 }
 const bouton=()=>visible()?'<button type="button" class="secondary" data-depart="ouvrir">Préparer un départ</button>':'';
 if(typeof document!=='undefined')document.addEventListener('click',ev=>{if(ev.target.closest('[data-depart=ouvrir]'))ouvrir();});
 window.PortailDepart={inventaire,total,demande,bouton};
})();
