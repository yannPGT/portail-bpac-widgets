/* Portail BPAC · aide par écran et visite guidée de première utilisation.
   Les réponses dépendent du profil : une action que le compte ne peut pas faire n'est pas décrite.
   La visite se lance depuis l'aide ; à la première venue, un encart de l'accueil la propose. Ce choix est mémorisé dans le navigateur. */
(function(){
 'use strict';

 /* ---------- Contenu ----------
    Rubrique : [titre, écrans concernés, questions]. Question : [intitulé, réponse HTML, condition de profil facultative]. */
 const RUBRIQUES=[
  ['Premiers pas',['home'],[
   ['Par où commencer ?','<p>L’accueil réunit ce qui vous concerne : <strong>décisions attendues</strong>, congés et absences, puis <strong>vos missions</strong>. Traitez d’abord les décisions, qui bloquent souvent le travail d’un collègue.</p><p>Les boutons « Mon travail », « Mon service » et « Mon bureau » changent le périmètre de toute la page.</p>'],
   ['Que signifie la pastille de la cloche ?','<p>Elle compte les éléments à voir : décisions à rendre, demandes d’absence à traiter, nouveautés et cartes agent à renouveler. « Marquer les nouveautés comme lues » efface les nouveautés, pas les décisions en attente.</p><p>Le portail n’envoie aucun courriel.</p>'],
   ['Comment retrouver une information ?','<p>La loupe, ou <kbd>Ctrl</kbd> + <kbd>K</kbd>, cherche dans les missions, projets, échanges, documents, plan d’action, annuaire et applications. Seuls apparaissent les éléments que vous avez le droit de consulter.</p>'],
   ['Mes données sont-elles à jour ?','<p>L’heure de lecture figure en bas de page. « Actualiser » relit les données ; le portail le fait aussi lorsque vous y revenez après plusieurs minutes.</p>'],
   ['Comment préparer un point de situation ?','<p>Depuis l’accueil, « Point de situation » compose un texte pour vous, votre service ou le bureau, sur la période choisie. Relisez-le, puis copiez-le ou imprimez-le : il n’est pas enregistré.</p>']]],
  ['Missions et projets',['missions','projets'],[
   ['Quelle différence entre une mission et un projet ?','<p>Une <strong>mission</strong> est un travail précis, avec un responsable et une échéance. Un <strong>projet</strong> regroupe plusieurs missions. Une mission sans projet est dite ponctuelle.</p>'],
   ['Comment créer une mission ?','<ol><li>Choisissez « + Nouvelle mission ».</li><li>Indiquez l’intitulé, le responsable et le service pilote. L’échéance est facultative, mais recommandée.</li><li>« Créer » l’enregistre ; « Créer et démarrer » l’engage aussitôt.</li></ol><p>Lors du choix du responsable, le portail signale ses absences prévues. Priorité, valideur, visibilité et récurrence se trouvent dans « Plus d’options ».</p>','cree'],
   ['Quelles sont les étapes d’une mission ?','<ol><li><strong>Démarrer</strong> : la mission passe en cours.</li><li><strong>Avancement</strong> : mettez à jour le pourcentage ou cochez les tâches.</li><li><strong>Soumettre à validation</strong>, si un valideur est désigné, en indiquant le résultat.</li><li><strong>Terminer</strong>, s’il n’y a pas de valideur ; le résultat est alors obligatoire.</li></ol><p>Le bouton plein, en tête de fiche, indique toujours la prochaine étape.</p><p>Le responsable ne peut pas changer le valideur désigné : le chef de service, le superviseur ou la chefferie s’en charge.</p>'],
   ['Comment demander un avis ?','<p>Sur la fiche, bloc « Avis », choisissez « Demander un avis ». La personne doit être collaboratrice de la mission ou du projet : ajoutez-la au besoin depuis le menu « ⋯ ». Un avis est consultatif et ne bloque pas la clôture.</p>','cree'],
   ['Comment rendre un avis ou valider ?','<p>Ouvrez le travail depuis « Décisions attendues ». « Rendre mon avis » se trouve sur la demande ; « Valider » et « Renvoyer pour correction » figurent en tête de fiche. Un avis rendu ne peut plus être modifié.</p>'],
   ['Que faire si le travail est bloqué ?','<p>Dans le bloc « Échanges », ouvrez le menu « ⋯ » :</p><ul><li><strong>Signaler un blocage</strong> affiche la mention « Bloquée » jusqu’à sa levée ;</li><li><strong>Demander un arbitrage</strong> sollicite une personne, qui tranche ;</li><li><strong>Consigner une décision</strong> en garde la trace.</li></ul>','cree'],
   ['Comment ajouter un document ?','<p>Bloc « Documents » de la fiche : indiquez un lien ou déposez un fichier de 10 Mo au plus. L’onglet « Documents » de Travaux réunit tous ceux que vous pouvez lire.</p>','cree'],
   ['Qui peut voir mon travail ?','<p>La fiche l’indique à la ligne « Visible par » :</p><ul><li><strong>Service</strong> : le service pilote, les personnes désignées et la chefferie ;</li><li><strong>Bureau</strong> : tout le bureau ;</li><li><strong>Restreint</strong> : les personnes désignées et la chefferie ;</li><li><strong>Chefferie</strong> : la chefferie.</li></ul>'],
   ['Comment filtrer ou exporter la liste ?','<p>Les boutons au-dessus de la liste limitent le périmètre et la situation. « Gantt » présente les travaux sur un calendrier. Le menu « ⋯ » exporte la liste vers un tableur ou les échéances vers un agenda.</p>']]],
  ['Charge, décisions et documents',['charge','decisions','documents'],[
   ['À quoi sert la vue « Charge » ?','<p>Elle présente, par personne, les missions ouvertes et leurs échéances. Ce sont des nombres bruts, sans note ni classement. La chefferie voit le bureau ; un chef de service et son adjoint voient leur service.</p>','valide'],
   ['Où retrouver les décisions prises ?','<p>« Décisions » réunit les décisions consignées et les arbitrages rendus, tous travaux confondus. Une décision s’enregistre sur la fiche du travail concerné.</p>'],
   ['Où retrouver les documents ?','<p>« Documents » liste ceux des missions et des projets que vous pouvez consulter. L’ajout et le retrait se font sur la fiche du travail.</p>']]],
  ['Plan d’action',['plan'],[
   ['Comment lire le plan ?','<p>Il va du général au particulier : <strong>ligne d’opération</strong>, <strong>condition décisive</strong>, <strong>effet concourant</strong>, puis missions et projets. La progression remonte en sens inverse.</p>'],
   ['Que signifient les couleurs ?','<p>La progression est comparée au temps écoulé : vert si elle le suit, orange en léger retard, rouge en retard marqué ou après l’échéance, gris si rien n’est renseigné ou si la période n’a pas commencé.</p>'],
   ['Comment construire un plan ?','<p>« Construire pas à pas » vous guide en six étapes. Chaque ajout est enregistré aussitôt : vous pouvez quitter et reprendre à tout moment.</p>','plan'],
   ['Comment faire avancer un effet ?','<p>Rattachez-lui une mission ou un projet : sa progression est alors calculée automatiquement. Sans travail rattaché, elle se saisit à la main.</p>']]],
  ['Congés et absences',['planning'],[
   ['Comment poser des congés de l’année précédente ?','<p>Choisissez le type « Congé reliquat A-1 ». La chefferie inscrit le nombre de jours dans vos droits annuels ; le solde figure dans « Mes demandes » et dans « Ma fiche ». Au planning, ces jours portent le code REL. Ils se prennent au plus tard le 31 mars ; au-delà, indiquez le motif de dérogation, soumis à la validation habituelle.</p>'],
   ['Comment poser un congé, un RTT ou un télétravail ?','<ol><li>Choisissez « + Nouvelle demande », ou touchez un jour de votre ligne dans le planning.</li><li>Indiquez le type et les dates.</li><li>Lisez le bilan affiché avant l’envoi : circuit de validation, points à justifier et échéances pendant l’absence.</li></ol>','agent'],
   ['Qui valide ma demande ?','<p>Un congé, un RTT ou une récupération est validé par le chef de service ou son adjoint, puis par la chefferie. La demande d’un chef de service ou d’un adjoint va directement à la chefferie.</p><p>Un télétravail conforme aux règles est enregistré sans validation.</p>'],
   ['Le portail remplace-t-il l’application officielle ?','<p><strong>Non.</strong> Le suivi du portail est indicatif. Après validation, saisissez le congé dans l’application officielle, puis choisissez « J’ai saisi dans l’application officielle ».</p>'],
   ['Comment modifier un télétravail régulier ?','<p>Dans « Mes demandes », modifiez une seule date, ou toute la récurrence à partir d’une date. Les dates passées sont conservées.</p>','agent'],
   ['Comment déclarer une indisponibilité pour raison de santé ?','<p>Choisissez « Absence exceptionnelle ». N’inscrivez <strong>aucune information médicale</strong> dans le portail.</p>'],
   ['Comment traiter les demandes ?','<p>« À valider » réunit les demandes : approuvez, refusez ou demandez une modification. Le portail signale les jours où la permanence passe sous le minimum ; passer outre exige une justification.</p>','valide'],
   ['Que signifie « ! » sur la ligne « Agents disponibles » ?','<p>Ce jour-là, le service est sous le nombre minimal d’agents, ou ni le chef ni son adjoint n’est disponible.</p>']]],
  ['Équipe et fiche individuelle',['equipe','mafiche'],[
   ['Que contient « Ma fiche » ?','<p>Votre affectation, votre situation administrative, vos droits annuels, votre carte agent, vos coordonnées personnelles et vos documents administratifs.</p>'],
   ['Qui peut lire ma fiche ?','<p>Vous, votre chef de service, son adjoint et la chefferie. Vos collègues ne voient que votre service et votre fonction, ainsi que vos coordonnées professionnelles dans l’annuaire.</p>'],
   ['Que puis-je modifier moi-même ?','<p>Vos téléphones professionnels (bureau et portable), vos coordonnées personnelles, la personne à prévenir, votre carte agent et vos documents. La situation administrative et les droits annuels sont tenus par la chefferie.</p><p>Informez la personne à prévenir de cet enregistrement et ne déposez <strong>aucune pièce médicale</strong>.</p>'],
   ['Quand ma carte agent est-elle signalée ?','<p>Trois mois avant sa date de validité, à vous-même, à votre chef de service, à son adjoint et à la chefferie. Cochez « Renouvellement en cours » dès que la demande est faite.</p>'],
   ['Comment suivre les échéances de mes agents ?','<p>« Équipe » affiche les fins de contrat, les échéances de documents et les cartes agent à trois mois. Touchez un nom pour ouvrir la fiche.</p>','valide'],
   ['Comment ajouter un agent ou un service ?','<p>Dans « Équipe » : « + Ajouter un agent », ou le menu « ⋯ » pour un service. Cet ajout n’ouvre aucun accès ; le compte est créé par le gestionnaire du portail.</p>','gere'],
   ['Comment préparer le départ d’un agent ?','<p>Dans « Équipe », menu « ⋯ », « Départ et accès » dresse la liste de ce qui dépend encore de l’agent.</p>','chefferie'],
   ['Comment fermer l’accès d’un agent ?','<ol><li>Ouvrez sa fiche depuis « Équipe », puis « Départ et accès ».</li><li>Choisissez une fermeture immédiate ou à la fin d’un jour donné.</li><li>Confirmez avec « Fermer l’accès ».</li></ol><p>L’agent ne consulte alors plus aucune donnée ; ses travaux et sa fiche sont conservés. « Rouvrir l’accès » annule la fermeture.</p>','chefferie']]],
  ['Annuaire et applications',['directory','organisation','updates','apps'],[
   ['Comment écrire à plusieurs services ?','<p>Dans l’annuaire, choisissez un territoire, puis « Courriel groupé ». Vérifiez les destinataires avant l’envoi depuis votre messagerie.</p>'],
   ['Comment repérer les territoires sans contact ?','<p>Dans l’annuaire, le bloc « Couverture » indique la part des territoires renseignés. Touchez un indicateur : la liste ne montre plus que les territoires à compléter. « Tout afficher » rétablit la liste.</p>'],
   ['Une coordonnée est inexacte : que faire ?','<p>Corrigez la fiche depuis l’annuaire. « Actualisation » liste les services dont les coordonnées restent à confirmer.</p>','gere'],
   ['Une coordonnée est inexacte : à qui le signaler ?','<p>Signalez-la au gestionnaire de l’annuaire du bureau : lui seul peut la corriger.</p>','sansGestion'],
   ['Que contient « Applications » ?','<p>Les liens utiles au bureau et les outils de LaSuite numérique. Chaque lien s’ouvre dans un nouvel onglet.</p>']]]];

 /* Étapes de la visite : [écran, élément montré, titre, texte, condition]. Une étape dont l'élément est absent est passée. */
 const ETAPES=[
  ['home','','Bienvenue sur le portail','Le portail réunit les travaux, le plan d’action, les absences et l’annuaire du bureau. Cette visite présente l’essentiel ; elle ne modifie aucune donnée.'],
  ['home','.perimetre','Votre accueil','Il présente les décisions attendues de vous, puis vos missions. Ces boutons élargissent la page à votre service ou au bureau.'],
  ['home','[data-ed="new-mission"]','Créer une mission','Un intitulé, un responsable et un service pilote suffisent. Le reste se complète ensuite.','cree'],
  ['missions','.page-head .seg','Travaux','Missions, projets, décisions et documents sont réunis ici. Ouvrez une ligne pour voir la fiche : le bouton plein indique la prochaine étape.'],
  ['plan','[data-section=plan]','Plan d’action','Il relie les objectifs du bureau et des services aux travaux qui les font avancer.'],
  ['planning','[data-conge=nouvelle]','Poser une absence','Demandez ici un congé, un RTT ou un télétravail. L’application officielle fait foi : le portail vous rappelle d’y saisir vos congés.','agent'],
  ['planning','[data-k=valider]','Valider les demandes','Les demandes de vos agents vous attendent ici, avec les jours où la permanence serait insuffisante.','valide'],
  ['mafiche','[data-perso=rubrique][data-r=mafiche]','Votre fiche','Tenez à jour vos coordonnées, la personne à prévenir et vos documents. Seuls vous, votre chef de service, son adjoint et la chefferie la consultez.'],
  ['home','#rechercher','Rechercher','La loupe cherche dans tout ce que vous pouvez consulter.'],
  ['home','#alertes','Alertes','La pastille compte ce qui attend votre attention. Le portail n’envoie pas de courriel : consultez-la régulièrement.'],
  ['home','#aide','Aide','Ce bouton ouvre l’aide de l’écran affiché. Vous pourrez aussi y relancer cette visite.']];

 /* ---------- Logique pure ---------- */
 const norm=s=>String(s||'').replace(/<[^>]*>/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,' ').toLowerCase();
 /* Rubriques lisibles par le profil ; celle de l'écran affiché vient en tête. */
 function rubriques(ecran,droits){
  const l=RUBRIQUES.map(([titre,ecrans,q])=>({titre,ici:ecrans.includes(ecran),questions:q.filter(x=>!x[2]||droits[x[2]]).map(([question,reponse])=>({question,reponse}))})).filter(r=>r.questions.length);
  return [...l.filter(r=>r.ici),...l.filter(r=>!r.ici)];
 }
 function filtrer(l,q){
  const mots=norm(q).split(/\s+/).filter(Boolean);if(!mots.length)return l;
  return l.map(r=>({...r,questions:r.questions.filter(x=>{const t=norm(r.titre+' '+x.question+' '+x.reponse);return mots.every(m=>t.includes(m));})})).filter(r=>r.questions.length);
 }
 /* Place de la carte : sous l'élément, sinon au-dessus, sinon en bas de l'écran ; toujours entière à l'écran. */
 function placer(cible,carte,ecran,marge=12){
  const x=Math.max(marge,Math.min(cible.left+cible.width/2-carte.width/2,ecran.width-carte.width-marge)),dessous=cible.top+cible.height+marge,dessus=cible.top-carte.height-marge;
  return {x,y:dessous+carte.height+marge<=ecran.height?dessous:dessus>=marge?dessus:Math.max(marge,ecran.height-carte.height-marge)};
 }

 /* ---------- Contexte ---------- */
 const T=()=>window.PortailTravaux,H=()=>T().helpers,S=()=>T().state;
 function droits(){
  const p=H().meOpt().profil,A=window.PortailPlan.api,abs=window.PortailConges.disponible();
  const chefferie=p==='Chefferie',gere=H().gereAnnuaire();
  return {chefferie,valide:chefferie||p==="Responsable d'entité",cree:H().canCreate(),gere,sansGestion:!gere,agent:abs&&!!p&&!['Lecteur','Invité'].includes(p),plan:[A.BUREAU,...A.services()].some(A.canEdit)};
 }

 /* ---------- Aide ---------- */
 const rendu=(l,ouvre)=>l.length?l.map(r=>`<section class="aide-r"><h3>${esc(r.titre)}${r.ici&&!ouvre?' <span class="tag tag-run">Écran affiché</span>':''}</h3>${r.questions.map(x=>`<details${ouvre?' open':''}><summary>${esc(x.question)}</summary><div>${x.reponse}</div></details>`).join('')}</section>`).join(''):'<p class="empty">Aucune réponse. Essayez un autre mot.</p>';
 function ouvrir(){
  const l=rubriques(tab,droits());
  openDialog('Aide',`<div class="aide"><div class="aide-t"><input type="search" id="aide-q" aria-label="Rechercher dans l’aide" placeholder="Rechercher dans l’aide…"><button type="button" class="secondary" data-aide="visite">Suivre la visite guidée</button></div><p class="sr" role="status" id="aide-n"></p><div id="aide-l">${rendu(l)}</div></div>`);
  $('#modal').scrollTop=0;
  $('#aide-q').oninput=ev=>{const q=ev.target.value.trim(),r=filtrer(l,q),n=r.reduce((t,x)=>t+x.questions.length,0);$('#aide-l').innerHTML=rendu(r,!!q&&n<=3);$('#aide-n').textContent=q?H().pl(n,'réponse','réponses'):'';};
 }

 /* ---------- Première utilisation ---------- */
 /* Le stockage peut être refusé par le navigateur : le choix ne vaut alors que jusqu'au rechargement de la page. */
 const vues=new Set(),cle=()=>'bpac-visite:'+(S().me.uid||'');
 const dejaVue=()=>{if(vues.has(cle()))return true;try{return !!localStorage.getItem(cle());}catch(e){return false;}};
 const retenir=()=>{vues.add(cle());try{localStorage.setItem(cle(),'1');}catch(e){/* choix gardé en mémoire */}};
 function encart(){
  if(tab!=='home'||!S().ready||visite.dlg||dejaVue()||$('#bienvenue'))return;
  const h=$('#view .page-head');if(!h)return;
  h.insertAdjacentHTML('afterend','<div class="notice bienvenue" id="bienvenue"><p><strong>Première visite ?</strong> Découvrez l’essentiel du portail en deux minutes.</p><div><button type="button" class="secondary btn-s" data-aide="visite">Commencer la visite</button><button type="button" class="linklike" data-aide="plus-tard">Ne plus afficher</button></div></div>');
 }

 /* ---------- Visite guidée ---------- */
 const visite={dlg:null,l:[],i:0,depart:null};
 const visible=e=>!!e&&!e.closest('[hidden]')&&e.getClientRects().length>0;
 const cibleDe=x=>x[1]?[...document.querySelectorAll(x[1])].find(visible):null;
 function aller(ecran){if(tab===ecran&&!S().sel)return;S().sel=null;window.PortailPersonnel.fermer();tab=ecran;render();}
 function disposer(){
  if(!visite.dlg)return;
  const x=visite.l[visite.i],e=cibleDe(x),carte=visite.dlg.querySelector('.visite-carte'),halo=visite.dlg.querySelector('.visite-halo'),W=visite.dlg.clientWidth,Hh=visite.dlg.clientHeight,c=carte.getBoundingClientRect();
  halo.classList.toggle('sans',!e);
  if(!e){halo.removeAttribute('style');carte.style.left=(W-c.width)/2+'px';carte.style.top=Math.max(12,(Hh-c.height)/2)+'px';return;}
  const r=e.getBoundingClientRect(),m=6,b={left:r.left-m,top:r.top-m,width:r.width+2*m,height:r.height+2*m},p=placer(b,c,{width:W,height:Hh});
  Object.assign(halo.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'});carte.style.left=p.x+'px';carte.style.top=p.y+'px';
 }
 /* Avance jusqu'à la prochaine étape dont l'élément existe pour ce profil. */
 function etape(i,sens=1){
  for(;i>=0&&i<visite.l.length;i+=sens){aller(visite.l[i][0]);if(!visite.l[i][1]||cibleDe(visite.l[i]))break;visite.l.splice(i,1);if(sens>0)i--;}
  if(i<0||i>=visite.l.length)return finir();
  visite.i=i;const x=visite.l[i],n=visite.l.length,fin=i===n-1,e=cibleDe(x);
  visite.dlg.querySelector('.visite-carte').innerHTML=`<p class="visite-n">Étape ${i+1} sur ${n}</p><h2 id="visite-t" tabindex="-1">${esc(x[2])}</h2><p id="visite-d">${esc(x[3])}</p><div class="actions"><button type="button" data-aide="suivant">${fin?'Terminer':'Suivant'}</button>${i?'<button type="button" class="secondary" data-aide="precedent">Précédent</button>':''}${fin?'':'<button type="button" class="linklike" data-aide="quitter">Quitter la visite</button>'}</div>`;
  if(e)e.scrollIntoView({block:'center',inline:'nearest'});
  disposer();$('#visite-t').focus({preventScroll:true});
 }
 function commencer(){
  if(visite.dlg)return;
  if($('#modal').open)$('#modal').close();
  const d=droits(),dlg=document.createElement('dialog');
  dlg.id='visite';dlg.setAttribute('aria-labelledby','visite-t');dlg.setAttribute('aria-describedby','visite-d');
  dlg.innerHTML='<div class="visite-halo" aria-hidden="true"></div><div class="visite-carte"></div>';
  dlg.addEventListener('cancel',ev=>{ev.preventDefault();finir();});
  document.body.append(dlg);
  Object.assign(visite,{dlg,l:ETAPES.filter(x=>!x[4]||d[x[4]]),depart:{tab,sel:S().sel}});
  const b=$('#bienvenue');if(b)b.remove();
  dlg.showModal();etape(0);
  window.addEventListener('resize',disposer);window.addEventListener('scroll',disposer,true);
 }
 /* Retour à l'écran d'où la visite est partie. */
 function finir(){
  const {dlg,depart}=visite;if(!dlg)return;
  window.removeEventListener('resize',disposer);window.removeEventListener('scroll',disposer,true);
  dlg.close();dlg.remove();visite.dlg=null;retenir();
  S().sel=depart.sel;tab=depart.tab;render();$('#aide').focus({preventScroll:true});
 }

 if(typeof document!=='undefined'){
  document.addEventListener('click',ev=>{
   const b=ev.target.closest('[data-aide]');if(!b)return;
   const k=b.dataset.aide;
   if(k==='ouvrir')return ouvrir();
   if(k==='visite')return commencer();
   if(k==='plus-tard'){retenir();$('#bienvenue').remove();say('La visite reste accessible depuis le bouton « Aide ».');return $('#aide').focus();}
   if(k==='suivant')return etape(visite.i+1);
   if(k==='precedent')return etape(visite.i-1,-1);
   if(k==='quitter')return finir();
  });
  const suivante=render;render=function(){suivante();$('#aide').hidden=!S().ready;encart();};
  render();
 }
 window.PortailAide={rubriques,filtrer,placer,RUBRIQUES,ETAPES};
})();
