/* Portail BPAC · Travaux : départ d'un agent, réservé à la chefferie.
   Inventaire de ce qui dépend encore de la personne, puis demande de fermeture d'accès à transmettre au gestionnaire du portail.
   La fermeture s'inscrit dans la table FermeturesAcces, que la formule CompteValide consulte : la chefferie peut fermer un accès
   ou annuler cette fermeture, mais ne lit ni ne modifie les habilitations. Tant que cette table manque, le portail rédige une demande. */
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

 /* Fermeture : « DateFin » est le dernier jour d'accès ; elle est vide lorsque la fermeture a été annulée. */
 const iso=v=>v===null||v===undefined||v===''?'':typeof v==='number'?new Date(v*1000).toISOString().slice(0,10):String(v).slice(0,10);
 const veille=j=>new Date(Date.parse(j+'T00:00:00Z')-86400000).toISOString().slice(0,10);
 const etat=(ligne,jour)=>{const fin=ligne&&iso(ligne.DateFin);return fin?{fin,ferme:fin<jour}:null;};
 function dernierJour(quand,choisi,jour){
  if(quand==='maintenant')return {fin:veille(jour)};
  if(!choisi)return {erreur:'Indiquez le dernier jour d’accès.'};
  return choisi<jour?{erreur:'Choisissez un jour à venir, ou une fermeture immédiate.'}:{fin:choisi};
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
 const TABLE='FermeturesAcces',geree=()=>!S().missing.has(TABLE),ligneDe=uid=>(S().pm[TABLE]||[]).find(r=>r.PersonneUID===uid),etatDe=uid=>geree()?etat(ligneDe(uid),H().jourCourant()):null;
 const libelle=x=>x.ferme?'Accès fermé depuis le '+H().dFr(lendemain(x.fin)):'Accès ouvert jusqu’au '+H().dFr(x.fin)+' inclus',lendemain=j=>new Date(Date.parse(j+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 function panneauAcces(uid){
  const x=etatDe(uid);if(!x)return '';
  return `<section class="al-g dep-g"><h3><span>${libelle(x)}</span><button type="button" class="secondary btn-s" data-depart="rouvrir">${x.ferme?'Rouvrir l’accès':'Annuler la fermeture'}</button></h3><p class="muted">${ligneDe(uid).Etat==='Aucun compte'?'Cet agent n’a pas de compte dans le portail : aucun accès n’était ouvert.':'Reste à faire : rendre sa fiche inactive dans l’annuaire une fois les travaux réattribués. Le propriétaire du document retire ensuite le compte du partage Grist.'}</p></section>`;
 }
 function listeFermetures(){
  const l=(S().pm[TABLE]||[]).map(r=>({uid:r.PersonneUID,x:etat(r,H().jourCourant())})).filter(r=>r.x).sort((a,b)=>b.x.fin.localeCompare(a.x.fin));
  return geree()&&l.length?`<section class="al-g dep-g"><h3><span>Accès fermés ou à fermer <small>${l.length}</small></span></h3><ul class="plist">${l.map(r=>`<li><button type="button" class="linklike" data-depart="choisir" data-uid="${esc(r.uid)}">${esc(H().personne(r.uid))}</button> <span class="muted">${libelle(r.x)}</span></li>`).join('')}</ul></section>`:'';
 }
 /* Une ligne par agent, relue avant écriture. Rien au journal, que d'autres agents peuvent lire : la ligne garde sa date et son auteur. */
 async function ecrire(uid,fin,message){
  const e=E(),lu=ligneDe(uid);let cur;
  try{cur=(await e.freshAll(TABLE)).find(r=>r.PersonneUID===uid);}catch(x){return e.err('Lecture impossible : '+(x.message||x));}
  if((cur&&cur.DecideLe)!==(lu&&lu.DecideLe))return e.err('Cet accès a changé entre-temps. Fermez, puis actualisez les données.');
  const champs={DateFin:e.dateOut(fin),DecideParUID:S().me.uid,DecideLe:e.nowIso()};
  if(await e.apply([cur?['UpdateRecord',TABLE,cur.id,champs]:['AddRecord',TABLE,null,{UID:e.stamp('FA:'),PersonneUID:uid,...champs}]],message))ouvrir(uid);
 }
 function ouvrir(uid){
  if(!visible())return;
  const e=E(),s=sources(),acces=geree();
  e.dlg(nom(),`<p class="muted">Ce qui dépend encore de l’agent, à réattribuer avant la fermeture de son accès.</p><div class="ed-grid">${e.field('Agent',`<select name="Agent">${e.options(e.persons(),uid||'','— Choisir —')}</select>`)}${acces?e.field('Fermeture de l’accès',`<select name="Quand">${e.options([['jour','À la fin d’un jour donné'],['maintenant','Dès maintenant']],'jour')}</select>`):''}${e.field('Dernier jour d’accès',`<input type="date" name="Jour">`)}</div><div id="dep-l" class="alertes-c" aria-live="polite"></div>`);
  const f=$('#ed-form'),envoi=f.querySelector('[type=submit]'),liste=()=>inventaire(f.elements.Agent.value,s),immediat=()=>acces&&f.elements.Quand.value==='maintenant';envoi.textContent=acces?'Fermer l’accès':'Rédiger la demande de fermeture';
  const maj=()=>{const u=f.elements.Agent.value,g=liste(),x=u&&etatDe(u);e.err('');if(acces)envoi.textContent=x?'Modifier la fermeture':'Fermer l’accès';
   $('#dep-l').innerHTML=!u?listeFermetures():panneauAcces(u)+(g.length?`<p role="status"><strong>${H().pl(total(g),'élément à reprendre','éléments à reprendre')}</strong></p>${g.map(y=>rubrique(y,u)).join('')}`:'<p class="empty" role="status">Plus rien ne dépend de cet agent.</p>');};
  f.elements.Agent.addEventListener('change',maj);maj();
  if(acces)f.elements.Quand.addEventListener('change',()=>{f.elements.Jour.closest('label').hidden=immediat();});
  $('#dep-l').addEventListener('click',ev=>{const b=ev.target.closest('[data-depart]');if(!b)return;const u=f.elements.Agent.value,k=b.dataset.depart;
   if(k==='choisir'){f.elements.Agent.value=b.dataset.uid;maj();f.elements.Agent.focus();}
   if(k==='rouvrir'&&confirm(`Rétablir l’accès de ${H().personne(u)} ? Le compte retrouvera les droits accordés par le propriétaire du document.`))ecrire(u,'','Fermeture annulée.');
   if(k==='reattribuer'){$('#modal').close();window.PortailJalons.reattribuer({de:u,role:b.dataset.role},()=>ouvrir(u));}});
  f.onsubmit=ev=>{ev.preventDefault();const u=f.elements.Agent.value,jour=f.elements.Jour.value;e.err('');
   if(!u)return e.err('Choisissez un agent.');const agent=H().personne(u);
   if(acces){
    if(u===S().me.uid)return e.err('Vous ne pouvez pas fermer votre propre accès : adressez-vous à un autre membre de la chefferie.');
    const d=dernierJour(f.elements.Quand.value,jour,H().jourCourant());if(d.erreur)return e.err(d.erreur);
    if(immediat()&&!confirm(`Fermer dès maintenant l’accès de ${agent} ? Aucune donnée du portail ne lui sera plus accessible.`))return;
    return ecrire(u,d.fin,immediat()?'Accès fermé.':'Fermeture enregistrée.');
   }
   if(!jour)return e.err('Indiquez le dernier jour d’accès.');
   const secs=demande(agent,H().dFr(jour),liste());$('#modal').close();
   e.afficheNote({Titre:agent},secs,H().jourCourant(),'départ de l’agent','DEMANDE DE FERMETURE D’ACCÈS','Demande de fermeture d’accès');};
 }
 /* Fiche d'un agent : accès direct pour la chefferie, et mention d'une fermeture prévue ou effective. */
 const autre=uid=>visible()&&geree()&&uid!==S().me.uid;
 const boutonFiche=uid=>autre(uid)?`<div class="h3-actions push"><button type="button" class="secondary" data-depart="ouvrir" data-uid="${esc(uid)}">Départ et accès</button></div>`:'';
 const mention=uid=>{const x=autre(uid)&&etatDe(uid);return x?' '+H().tag(libelle(x),x.ferme?'tag-late':'tag-wait'):'';};
 const nom=()=>geree()?'Départ et accès':'Préparer un départ';
 const bouton=()=>visible()?'<button type="button" class="secondary" data-depart="ouvrir">'+nom()+'</button>':'';
 if(typeof document!=='undefined')document.addEventListener('click',ev=>{const b=ev.target.closest('[data-depart=ouvrir]');if(b)ouvrir(b.dataset.uid);});
 window.PortailDepart={inventaire,total,demande,etat,dernierJour,nom,bouton,boutonFiche,mention};
})();
