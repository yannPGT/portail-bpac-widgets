/* Portail BPAC · Personnel : équipe du bureau (services, fonctions, affectations) et fiche individuelle.
   Trois tables distinctes, pour des droits de lecture distincts : DossiersAgents, CoordonneesAgents, DocumentsAgents.
   Les droits réels sont ceux des règles d'accès Grist ; les boutons affichés ne sont que des indications.
   Aucune écriture de ces tables n'est portée au journal, que d'autres agents peuvent lire : la fiche garde sa date et son auteur. */
(function(){
 'use strict';
 const BUREAU='E:DGSCGC:BPAC',TITULAIRE='Fonctionnaire titulaire',HORIZON_MOIS=3;
 const STATUTS=[TITULAIRE,'Contractuel','Militaire','Mis à disposition','Réserviste','Alternant ou apprenti','Stagiaire'];
 const TYPES_DOC=['Contrat','Avenant','Arrêté','Fiche de poste','Convention de télétravail','Entretien professionnel','Autre'];
 const TYPES_CARTE=['Provisoire','Définitive'],CHAMPS_CARTE=['CarteNumero','CarteType','CarteValidite','CarteDemandeLe','CarteRestauration'],CHAMPS_COORD=['Adresse','Telephone','Courriel','UrgenceNom','UrgenceLien','UrgenceTelephone'];
 const FONCTIONS=['Chef de service','Adjoint au chef de service','Chargé de mission','Secrétaire','Alternant','Stagiaire'];

 /* ---------- Logique pure ---------- */
 const isoDay=v=>v===null||v===undefined||v===''?'':typeof v==='number'?new Date(v*1000).toISOString().slice(0,10):String(v).slice(0,10);
 /* Mois calendaires ; le 30 novembre plus trois mois donne le dernier jour de février. */
 function plusMois(j,n){const [a,m,d]=j.split('-').map(Number),fin=new Date(Date.UTC(a,m+n,0)).getUTCDate();return new Date(Date.UTC(a,m-1+n,Math.min(d,fin))).toISOString().slice(0,10);}
 /* Termes de contrat, échéances de documents et validités de carte, dépassés ou à venir dans l'horizon, du plus proche au plus lointain. */
 function echeances(dossiers,documents,cartes,jour){
  const max=plusMois(jour,HORIZON_MOIS);
  return [...dossiers.filter(d=>d.Statut!==TITULAIRE).map(d=>({uid:d.PersonneUID,quoi:'Fin de contrat',date:isoDay(d.DateFinContrat)})),
   ...documents.map(d=>({uid:d.PersonneUID,quoi:d.Intitule||d.Type,date:isoDay(d.Echeance)})),
   ...cartes.map(c=>({uid:c.PersonneUID,quoi:'Carte agent',date:isoDay(c.CarteValidite),demande:isoDay(c.CarteDemandeLe)}))]
   .filter(x=>x.date&&x.date<=max).map(x=>({...x,echu:x.date<jour})).sort((a,b)=>a.date.localeCompare(b.date));
 }
 /* Regroupement par service, services vides compris ; l'encadrement figure en tête. */
 const rang=p=>!p.encadrant?2:/^adjoint/i.test(p.fonction||'')?1:0;
 function equipe(services,membres){
  return services.map(s=>({...s,l:membres.filter(p=>p.ent===s.uid).sort((a,b)=>rang(a)-rang(b)||a.nom.localeCompare(b.nom,'fr'))}))
   .filter(s=>s.l.length||s.uid!==BUREAU).map(s=>({...s,sansChef:s.l.length>1&&!s.l.some(p=>p.encadrant)}));
 }
 /* Nom de dépôt neutre : le nom d'origine peut contenir l'identité de l'agent. */
 const nomDepot=(uid,nom)=>uid.replace(/[^A-Za-z0-9-]/g,'-')+((/\.[A-Za-z0-9]{1,8}$/.exec(nom||'')||[''])[0].toLowerCase());
 function erreurCarte(c,jour){
  /* La carte de restauration peut être renseignée seule. */
  if(c.CarteRestauration&&!c.CarteNumero&&!c.CarteType&&!c.CarteValidite&&!c.enCours)return '';
  if(!c.CarteType)return 'Choisissez le type de carte.';
  if(!c.CarteValidite)return 'Indiquez la date de validité.';
  if(c.enCours&&!c.CarteDemandeLe)return 'Indiquez la date de la demande de renouvellement.';
  if(c.enCours&&c.CarteDemandeLe>jour)return 'La date de la demande ne peut pas être postérieure à aujourd’hui.';
  return '';
 }
 /* Numéros complets ou postes internes courts : seul le format est contrôlé. */
 function erreurTelephone(x){
  return !x||(/^\+?[\d ().-]{4,20}$/.test(x)&&x.replace(/\D/g,'').length>=4)?'':'Saisissez un seul numéro de téléphone, sans texte.';
 }
 function erreurSituation(d){
  if(!d.Statut)return 'Choisissez un statut.';
  if(d.DateDebutContrat&&d.DateFinContrat&&d.DateFinContrat<d.DateDebutContrat)return 'La fin du contrat ne peut pas précéder son début.';
  if(d.Quotite!==null&&!(d.Quotite>=10&&d.Quotite<=100))return 'La quotité de travail est comprise entre 10 et 100 %.';
  return '';
 }

 /* ---------- Contexte et droits d'affichage ---------- */
 const T=()=>window.PortailTravaux,H=()=>T().helpers,S=()=>T().state,E=()=>window.PortailEdition,K=()=>window.PortailConges;
 const vue={fiche:''};
 const me=()=>S().me.uid,demo=()=>!H().meOpt().perm,table=t=>S().pm[t]||[],presente=t=>!S().missing.has(t);
 const membres=()=>K().membresActifs(),membre=uid=>membres().find(p=>p.uid===uid);
 const personne=uid=>(fullData.Personnes||[]).find(p=>p.UID===uid);
 /* La consultation découle du rôle : la chefferie lit et tient tous les dossiers, le chef de service et son adjoint lisent ceux de leur service.
    En démonstration, la règle est reproduite ; dans Grist, la liste vient de la colonne DossiersLisibles du compte. */
 const chefferie=()=>H().meOpt().profil==='Chefferie';
 function lisibles(){
  if(!demo())return H().meOpt().perm.dossiers;
  const moi=membre(me()),chef=H().meOpt().profil==="Responsable d'entité"&&moi;
  return new Set(membres().filter(x=>chefferie()||(chef&&x.ent===moi.ent)).map(x=>x.uid));
 }
 /* Pièces administratives : tenues par l'agent, la chefferie et, si la case GestionDocuments de son compte est cochée, le secrétariat.
    Cette option n'ouvre que les documents : ni situation, ni coordonnées. */
 const geres=()=>demo()?(chefferie()?lisibles():new Set()):H().meOpt().perm.documents;
 const litDossier=uid=>uid===me()||lisibles().has(uid),gereDocs=uid=>geres().has(uid),peutLire=uid=>litDossier(uid)||gereDocs(uid),tient=uid=>chefferie()&&lisibles().has(uid);
 const gere=()=>H().gereAnnuaire()&&(!demo()||chefferie());
 const de=(t,uid)=>table(t).find(r=>r.PersonneUID===uid)||null;
 const services=()=>(fullData.Entites||[]).filter(e=>C.active(e)&&(e.UID===BUREAU||String(e.UID).startsWith(BUREAU+':'))).map(e=>({id:e.id,uid:e.UID,titre:e.UID===BUREAU?'Rattachés au bureau':e.Libelle||e.Sigle,sigle:e.Sigle||''})).sort((a,b)=>(b.uid===BUREAU)-(a.uid===BUREAU)||a.titre.localeCompare(b.titre,'fr'));
 const disponible=()=>S().ready&&(K().disponible()||presente('DossiersAgents'));

 /* La carte agent est portée par CoordonneesAgents, que l'agent tient et que sa hiérarchie lit : mêmes droits, sans règle nouvelle.
    La rubrique n'apparaît qu'une fois ses cinq colonnes créées dans Grist. */
 const avecCarte=()=>presente('CoordonneesAgents')&&(demo()||CHAMPS_CARTE.every(k=>(S().colonnes.CoordonneesAgents||[]).includes(k)));
 const cartes=()=>avecCarte()?table('CoordonneesAgents').filter(c=>litDossier(c.PersonneUID)):[];
 /* Centre d'alertes : cartes à renouveler, pour l'agent et sa hiérarchie. Une demande en cours reste affichée, sans être comptée, jusqu'à l'expiration. */
 function alertesCartes(){
  if(!disponible())return [];
  return echeances([],[],cartes(),H().jourCourant()).filter(x=>membre(x.uid)).map(x=>({...x,moi:x.uid===me(),aTraiter:x.echu||!x.demande}));
 }

 /* ---------- Navigation ---------- */
 const nav=()=>`<nav class="sousnav" aria-label="Rubriques du personnel">${[['planning','Planning et congés',K().disponible()],['equipe','Équipe',true],['mafiche','Ma fiche',!!membre(me())]].filter(x=>x[2]).map(([k,t])=>`<button type="button" data-perso="rubrique" data-r="${k}"${tab===k?' aria-current="page"':''}>${t}</button>`).join('')}</nav>`;
 function view(){
  if(!T().ensure())return;
  if(tab==='planning'&&!K().disponible())tab='equipe';
  if(tab==='mafiche'&&!membre(me()))tab='equipe';
  if(tab==='planning')K().view();
  else if(tab==='mafiche')$('#view').innerHTML=fiche(me());
  else{if(vue.fiche&&(!membre(vue.fiche)||!peutLire(vue.fiche)))vue.fiche='';$('#view').innerHTML=vue.fiche?fiche(vue.fiche):ecranEquipe();}
  $('#view').insertAdjacentHTML('afterbegin',nav());
 }

 /* ---------- Équipe ---------- */
 const vide='<span class="muted">—</span>',jour=v=>v?H().dFr(v):vide;
 const bouton=(k,t,attr='',cls='secondary btn-s')=>`<button type="button" class="${cls}" data-perso="${k}" ${attr}>${t}</button>`;
 const enJours=n=>K().nb(n)+(n>1?' jours':' jour');
 function ligne(p,suivi){
  const d=suivi&&litDossier(p.uid)?de('DossiersAgents',p.uid):null,lit=litDossier(p.uid),dr=lit?K().maxTeletravail(p.uid):null;
  return `<tr><td>${peutLire(p.uid)?`<button type="button" class="linklike strong" data-perso="fiche" data-uid="${esc(p.uid)}">${esc(p.nom)}</button>`:`<span class="strong">${esc(p.nom)}</span>`}</td><td>${esc(p.fonction)||vide}</td>${suivi?`<td>${d&&d.Statut?esc(d.Statut):lit?'<span class="muted">À renseigner</span>':vide}</td><td>${d&&d.Statut!==TITULAIRE?jour(isoDay(d.DateFinContrat)):vide}</td><td>${dr===null?vide:enJours(dr)}</td>`:''}</tr>`;
 }
 function panneauEcheances(){
  const l=echeances(table('DossiersAgents').filter(d=>lisibles().has(d.PersonneUID)),table('DocumentsAgents').filter(d=>lisibles().has(d.PersonneUID)||gereDocs(d.PersonneUID)),cartes().filter(c=>lisibles().has(c.PersonneUID)),H().jourCourant()).filter(x=>membre(x.uid));
  return l.length?`<section class="panel"><h3><span>Échéances à trois mois <small>${l.length}</small></span></h3><ul class="plist">${l.map(x=>`<li><button type="button" class="linklike" data-perso="fiche" data-uid="${esc(x.uid)}">${esc(H().personne(x.uid))}</button> ${esc(x.quoi)}, ${H().dFr(x.date)}${x.echu?' '+H().tag('Échu','tag-late'):''}${x.demande?' '+H().tag('Renouvellement en cours','tag-run'):''}</li>`).join('')}</ul></section>`:'';
 }
 function ecranEquipe(){
  const g=gere(),suivi=lisibles().size>0&&presente('DossiersAgents'),gs=equipe(services(),membres()),n=membres().length;
  const autres=[...(g?[`<button type="button" data-perso="service">Ajouter un service</button>`]:[]),...(window.PortailDepart.bouton()?[`<button type="button" data-depart="ouvrir">${window.PortailDepart.nom()}</button>`]:[])];
  return `<div class="page-head"><h2>Équipe</h2><p class="muted">${H().pl(n,'agent','agents')}</p>${g||autres.length?`<div class="h3-actions push">${H().menu(autres,'Autres actions sur l’équipe')}${g?bouton('agent','+ Ajouter un agent','',''):''}</div>`:''}</div>
  ${lisibles().size||geres().size?panneauEcheances():''}
  ${gs.map(s=>`<section class="panel"><h3><span>${esc(s.titre)} <small>${s.l.length}</small>${s.sansChef&&s.uid!==BUREAU?' '+H().tag('Ni chef ni adjoint','tag-wait'):''}</span>${g&&s.uid!==BUREAU?bouton('service','Modifier',`data-id="${s.id}" aria-label="Modifier le service : ${esc(s.titre)}"`):''}</h3>
   ${s.l.length?`<div class="tablewrap"><table class="rtable rows equipe${suivi?' suivi':''}" aria-label="${esc(s.titre)}"><thead><tr><th>Agent</th><th>Fonction</th>${suivi?'<th>Statut</th><th>Fin de contrat</th><th>Télétravail par semaine</th>':''}</tr></thead><tbody>${s.l.map(p=>ligne(p,suivi)).join('')}</tbody></table></div>`:'<p class="empty">Aucun agent affecté.</p>'}</section>`).join('')}`;
 }

 /* ---------- Fiche individuelle ---------- */
 const donnees=l=>`<dl class="donnees">${l.map(([t,v])=>`<div><dt>${t}</dt><dd>${v||vide}</dd></div>`).join('')}</dl>`;
 const rubrique=(titre,action,corps)=>`<section class="panel"><h3><span>${titre}</span>${action}</h3>${corps}</section>`;
 const suiviModif=(r,objet='Mise à jour')=>r&&r.ModifieLe?`<p class="muted maj">${objet} le ${H().dFr(r.ModifieLe)}${r.ModifieParUID?' par '+esc(H().personne(r.ModifieParUID)):''}</p>`:'';
 /* La ligne est commune aux coordonnées et à la carte : la mention de mise à jour nomme les deux. */
 const suiviCommun=c=>suiviModif(c,avecCarte()?'Coordonnées ou carte mises à jour':undefined);
 function etatCarte(c){
  const val=isoDay(c.CarteValidite),j=H().jourCourant();
  return !val?'':val<j?' '+H().tag('Expirée','tag-late'):val<=plusMois(j,HORIZON_MOIS)&&!isoDay(c.CarteDemandeLe)?' '+H().tag('À renouveler','tag-wait'):'';
 }
 const carteRenseignee=c=>c&&(isoDay(c.CarteValidite)||c.CarteRestauration);
 const corpsCarte=(c,moi)=>carteRenseignee(c)?donnees([['Numéro',esc(c.CarteNumero)],['Type',esc(c.CarteType)],['Date de validité',jour(isoDay(c.CarteValidite))+etatCarte(c)],['Renouvellement',isoDay(c.CarteDemandeLe)?'En cours, demande réalisée le '+H().dFr(isoDay(c.CarteDemandeLe)):'<span class="muted">Aucune demande en cours</span>']])+'<h4>Carte de restauration</h4>'+donnees([['Numéro',esc(c.CarteRestauration)]])+suiviCommun(c):`<p class="empty">${moi?'Renseignez le numéro, le type et la date de validité de votre carte.':'Non renseignée.'}</p>`;
 const aFichier=x=>Array.isArray(x.Fichier)&&x.Fichier.length>1;
 function fiche(uid){
  const p=membre(uid),r=personne(uid),t=tient(uid),moi=uid===me(),dos=litDossier(uid),gd=gereDocs(uid),d=de('DossiersAgents',uid),c=de('CoordonneesAgents',uid),docs=table('DocumentsAgents').filter(x=>x.PersonneUID===uid).sort((a,b)=>isoDay(b.DateDocument).localeCompare(isoDay(a.DateDocument)));
  const at=`data-uid="${esc(uid)}"`,mod=(k,nom,oui)=>oui?bouton(k,'Modifier',`${at} aria-label="Modifier : ${nom}"`):'';
  const parts=[rubrique('Affectation',mod('affectation','affectation',gere()),donnees([['Service',esc(p.service)],['Fonction',esc(p.fonction)],['Courriel professionnel',esc(r.Courriel)]]))];
  parts.push(rubrique('Téléphones professionnels',mod('telephones','téléphones professionnels',moi||gere()),donnees([['Bureau',esc(r.Telephone)],['Portable professionnel',esc(r.TelephonePortable)]])));
  if(dos&&presente('DossiersAgents'))parts.push(rubrique('Situation administrative',mod('situation','situation administrative',t),d?donnees([['Statut',esc(d.Statut)],['Corps ou grade',esc(d.Corps)],['Arrivée au bureau',jour(isoDay(d.DateArrivee))],...(d.Statut===TITULAIRE?[]:[['Début du contrat',jour(isoDay(d.DateDebutContrat))],['Fin du contrat',jour(isoDay(d.DateFinContrat))]]),['Quotité de travail',d.Quotite?esc(d.Quotite)+' %':'']])+suiviModif(d):'<p class="empty">À renseigner par la chefferie.</p>'));
  if(K().disponible()&&K().lisible({PersonneUID:uid}))parts.push(rubrique('Droits '+K().annee(),K().tientDroits()?bouton('droits','Modifier',`${at} aria-label="Modifier : droits annuels"`):'',donnees([...K().solde(uid).map(s=>[s.titre,s.q===null?'<span class="muted">Non renseigné</span>':`${enJours(s.q)}, dont ${K().nb(s.reste)} à poser`]),['Télétravail',enJours(K().maxTeletravail(uid))+' par semaine au plus']])+'<p class="muted maj">Suivi indicatif : l’application officielle fait foi.</p>'));
  if(dos&&avecCarte())parts.push(rubrique(moi?'Ma carte agent':'Carte agent',mod('carte','carte agent',t||moi),corpsCarte(c,moi)));
  if(dos&&presente('CoordonneesAgents'))parts.push(rubrique('Coordonnées personnelles',mod('coordonnees','coordonnées personnelles',t||moi),c&&CHAMPS_COORD.some(k=>c[k])?donnees([['Adresse',`<span class="pre">${esc(c.Adresse)}</span>`],['Téléphone',esc(c.Telephone)],['Courriel',esc(c.Courriel)]].map(([k,v])=>[k,/^<span class="pre"><\/span>$/.test(v)?'':v]))+`<h4>Personne à prévenir</h4>`+donnees([['Nom',esc(c.UrgenceNom)],['Lien',esc(c.UrgenceLien)],['Téléphone',esc(c.UrgenceTelephone)]])+suiviCommun(c):`<p class="empty">${moi?'Renseignez vos coordonnées et la personne à prévenir.':'Non renseignées.'}</p>`));
  if(presente('DocumentsAgents'))parts.push(rubrique('Documents administratifs',gd||moi?bouton('document','Ajouter',`${at} aria-label="Ajouter un document"`):'',docs.length?`<ul class="docs-agent">${docs.map(x=>`<li><div>${aFichier(x)?`<button type="button" class="linklike" data-perso="telecharger" data-id="${x.id}" aria-label="Télécharger : ${esc(x.Intitule||x.Type)}">${esc(x.Intitule||x.Type)}</button>`:`<strong>${esc(x.Intitule||x.Type)}</strong>`}<small>${[x.Intitule?esc(x.Type):'',isoDay(x.DateDocument)&&'du '+H().dFr(isoDay(x.DateDocument)),isoDay(x.Echeance)&&'échéance le '+H().dFr(isoDay(x.Echeance)),x.ModifieParUID===uid&&(moi?'mis à jour par vous':'mis à jour par l’agent')].filter(Boolean).join(' · ')}</small></div>${gd||moi?H().menu([`<button type="button" data-perso="document" ${at} data-id="${x.id}">Modifier</button>`,`<button type="button" data-perso="retirer" data-id="${x.id}">Supprimer</button>`],'Autres actions : '+(x.Intitule||x.Type)):''}</li>`).join('')}</ul>`:'<p class="empty">Aucun document.</p>'));
  return `${tab==='equipe'?'<button type="button" class="linklike retour" data-perso="retour">‹ Équipe</button>':''}<div class="page-head"><h2>${tab==='mafiche'?'Ma fiche':esc(p.nom)}</h2><p class="muted">${tab==='mafiche'?'Consultable par vous, votre chef de service, son adjoint et la chefferie.':esc([p.fonction,p.service].filter(Boolean).join(' · '))+window.PortailDepart.mention(uid)}</p>${window.PortailDepart.boutonFiche(uid)}</div><div class="fiche-agent">${parts.join('')}</div>`;
 }

 /* ---------- Saisie ---------- */
 const signe=()=>({ModifieLe:E().nowIso(),ModifieParUID:me()});
 const v=(f,n)=>E().val(f,n);
 /* Une ligne par agent et par table : relue avant écriture, pour ne pas écraser une saisie concurrente ni créer de doublon. */
 async function enregistrer(t,uid,lu,champs,message){
  let cur;try{cur=(await E().freshAll(t)).find(r=>r.PersonneUID===uid);}catch(x){return E().err('Lecture impossible : '+(x.message||x));}
  if((cur&&!lu)||(cur&&lu&&cur.ModifieLe!==lu.ModifieLe)||(!cur&&lu))return E().err('Cette fiche a changé entre-temps. Fermez, puis actualisez les données.');
  return E().apply([cur?['UpdateRecord',t,cur.id,{...champs,...signe()}]:['AddRecord',t,null,{PersonneUID:uid,...champs,...signe()}]],message);
 }
 const nomme=uid=>`<p><strong>${esc(H().personne(uid))}</strong></p>`;
 function situation(uid){
  const e=E(),d=de('DossiersAgents',uid),x=d||{Quotite:100};
  e.dlg('Situation administrative',nomme(uid)+`<div class="ed-grid">${e.field('Statut *',`<select name="Statut">${e.options(STATUTS,x.Statut||'','— Choisir —')}</select>`)}${e.field('Corps ou grade',`<input name="Corps" maxlength="120" value="${esc(x.Corps||'')}">`)}
   ${e.field('Arrivée au bureau',`<input type="date" name="DateArrivee" value="${isoDay(x.DateArrivee)}">`)}${e.field('Quotité de travail (%)',`<input type="number" name="Quotite" min="10" max="100" step="5" value="${x.Quotite||''}">`)}
   ${e.field('Début du contrat',`<input type="date" name="DateDebutContrat" value="${isoDay(x.DateDebutContrat)}">`)}${e.field('Fin du contrat',`<input type="date" name="DateFinContrat" value="${isoDay(x.DateFinContrat)}">`,'Rappelée trois mois avant le terme.')}</div>`);
  const f=$('#ed-form'),maj=()=>['DateDebutContrat','DateFinContrat'].forEach(n=>{f.elements[n].closest('label').hidden=f.elements.Statut.value===TITULAIRE;});
  f.elements.Statut.addEventListener('change',maj);maj();
  f.onsubmit=async ev=>{ev.preventDefault();e.err('');const tit=v(f,'Statut')===TITULAIRE,b={Statut:v(f,'Statut'),Corps:v(f,'Corps'),DateArrivee:v(f,'DateArrivee'),DateDebutContrat:tit?'':v(f,'DateDebutContrat'),DateFinContrat:tit?'':v(f,'DateFinContrat'),Quotite:v(f,'Quotite')===''?null:Number(v(f,'Quotite'))},faux=erreurSituation(b);
   if(faux)return e.err(faux);
   await enregistrer('DossiersAgents',uid,d,{...b,...Object.fromEntries(['DateArrivee','DateDebutContrat','DateFinContrat'].map(k=>[k,e.dateOut(b[k])]))},'Situation enregistrée.');};
 }
 function coordonnees(uid){
  const e=E(),c=de('CoordonneesAgents',uid),x=c||{},ch=(n,t,a='')=>e.field(t,`<input name="${n}" maxlength="200" value="${esc(x[n]||'')}" ${a}>`);
  e.dlg('Coordonnées personnelles',nomme(uid)+e.field('Adresse',e.area('Adresse',x.Adresse||''))+`<div class="ed-grid">${ch('Telephone','Téléphone','type="tel"')}${ch('Courriel','Courriel','type="email"')}</div><fieldset class="groupe"><legend>Personne à prévenir</legend><div class="ed-grid">${ch('UrgenceNom','Nom et prénom')}${ch('UrgenceLien','Lien avec l’agent')}${ch('UrgenceTelephone','Téléphone','type="tel"')}</div></fieldset><p class="muted">Données facultatives, consultables par l’agent, son chef de service, l’adjoint de celui-ci et la chefferie. La personne à prévenir doit être informée de cet enregistrement.</p>`);
  const f=$('#ed-form');
  f.onsubmit=async ev=>{ev.preventDefault();e.err('');const b=Object.fromEntries(CHAMPS_COORD.map(k=>[k,v(f,k)]));
   if(b.Courriel&&!C.valid(b.Courriel))return e.err('Cette adresse électronique n’est pas valide.');
   if(b.UrgenceNom&&!b.UrgenceTelephone)return e.err('Indiquez le téléphone de la personne à prévenir.');
   await enregistrer('CoordonneesAgents',uid,c,b,'Coordonnées enregistrées.');};
 }
 function carteForm(uid){
  const e=E(),c=de('CoordonneesAgents',uid),x=c||{},avant=isoDay(x.CarteValidite),dem=isoDay(x.CarteDemandeLe),num=(n,t)=>e.field(t,`<input name="${n}" maxlength="40" autocomplete="off" value="${esc(x[n]||'')}">`);
  e.dlg(uid===me()?'Ma carte agent':'Carte agent',nomme(uid)+`${num('CarteNumero','Numéro de carte agent')}<div class="ed-grid">${e.field('Type *',`<select name="CarteType">${e.options(TYPES_CARTE,x.CarteType||'','— Choisir —')}</select>`)}${e.field('Date de validité *',`<input type="date" name="CarteValidite" value="${avant}">`,'Le chef de service et la chefferie sont alertés trois mois avant.')}</div>
   <label class="case"><input type="checkbox" name="EnCours" ${dem?'checked':''}> Renouvellement en cours</label>${e.field('Demande réalisée le *',`<input type="date" name="CarteDemandeLe" max="${H().jourCourant()}" value="${dem}">`)}<p class="muted">À réception de la nouvelle carte, saisissez sa date de validité : le renouvellement est alors clos.</p>${num('CarteRestauration','Numéro de carte de restauration')}`);
  const f=$('#ed-form'),maj=()=>{f.elements.CarteDemandeLe.closest('label').hidden=!f.elements.EnCours.checked;};
  f.elements.EnCours.addEventListener('change',maj);maj();
  /* Une validité prolongée signifie que la nouvelle carte est reçue : la demande enregistrée n'a plus d'objet. */
  f.elements.CarteValidite.addEventListener('change',()=>{if(dem&&avant&&v(f,'CarteValidite')>avant){f.elements.EnCours.checked=false;maj();}});
  f.onsubmit=async ev=>{ev.preventDefault();e.err('');const enCours=f.elements.EnCours.checked,b={CarteNumero:v(f,'CarteNumero'),CarteRestauration:v(f,'CarteRestauration'),CarteType:v(f,'CarteType'),CarteValidite:v(f,'CarteValidite'),CarteDemandeLe:enCours?v(f,'CarteDemandeLe'):''},faux=erreurCarte({...b,enCours},H().jourCourant());
   if(faux)return e.err(faux);
   await enregistrer('CoordonneesAgents',uid,c,{...b,CarteValidite:e.dateOut(b.CarteValidite),CarteDemandeLe:e.dateOut(b.CarteDemandeLe)},'Carte agent enregistrée.');};
 }
 function documentForm(uid,id){
  const e=E(),x=id?table('DocumentsAgents').find(r=>r.id===id):{};if(!x||!(gereDocs(uid)||uid===me()))return;
  e.dlg(id?'Modifier le document':'Ajouter un document',nomme(uid)+`<div class="ed-grid">${e.field('Type *',`<select name="Type">${e.options(TYPES_DOC,x.Type||'','— Choisir —')}</select>`)}${e.field('Intitulé',`<input name="Intitule" maxlength="200" value="${esc(x.Intitule||'')}">`)}
   ${e.field('Date du document',`<input type="date" name="DateDocument" value="${isoDay(x.DateDocument)}">`)}${e.field('Échéance',`<input type="date" name="Echeance" value="${isoDay(x.Echeance)}">`,'Facultatif. Rappelée trois mois avant.')}</div>${e.field(aFichier(x)?'Remplacer le fichier':'Fichier *','<input type="file" name="Depot">',(aFichier(x)?'Facultatif. ':'')+'10 Mo au plus. Consultable par l’agent, son chef de service, l’adjoint de celui-ci et la chefferie.')}<p class="muted">Aucune pièce médicale.</p>`);
  const f=$('#ed-form');
  f.onsubmit=async ev=>{ev.preventDefault();e.err('');const b={Type:v(f,'Type'),Intitule:v(f,'Intitule'),DateDocument:e.dateOut(v(f,'DateDocument')),Echeance:e.dateOut(v(f,'Echeance')),...signe()},fic=f.elements.Depot.files[0],doc=id?x.UID:e.stamp('DA:');
   if(!b.Type)return e.err('Choisissez un type de document.');if(!fic&&!aFichier(x))return e.err('Choisissez le fichier à déposer.');if(fic&&fic.size>e.MAX_FICHIER)return e.err('Fichier trop volumineux (10 Mo maximum).');
   const envoi=f.querySelector('[type=submit]');if(envoi.disabled)return;envoi.disabled=true;
   try{if(fic)b.Fichier=await e.deposer(fic,nomDepot(doc,fic.name));}catch(z){return e.err('Dépôt du fichier impossible : '+(z.message||z)+'. Aucune modification n’a été enregistrée.');}finally{envoi.disabled=false;}
   await e.apply([id?['UpdateRecord','DocumentsAgents',id,b]:['AddRecord','DocumentsAgents',null,{UID:doc,PersonneUID:uid,...b}]],id?'Document modifié.':'Document ajouté.');};
 }

 /* ---------- Organisation : écritures de l'annuaire, journalisées comme les autres ---------- */
 async function ecrireAnnuaire(t,id,champs,action,message){
  if(await write([[id?'UpdateRecord':'AddRecord',t,id||null,champs],history(t,id||0,action,C.changes((id&&fullData[t].find(r=>r.id===id))||{},champs),H().personne(me()))],message)){$('#modal').close();return true;}
  return E().err($('#message').textContent||'Enregistrement impossible.');
 }
 const selService=id=>`<select name="Entite">${E().options(services().map(s=>[String(s.id),s.titre]),id?String(id):'','— Choisir —')}</select>`;
 const champFonction=x=>E().field('Fonction *',`<input name="Fonction" list="fonctions" maxlength="120" value="${esc(x||'')}"><datalist id="fonctions">${[...new Set([...FONCTIONS,...membres().map(p=>p.fonction).filter(Boolean)])].map(o=>`<option value="${esc(o)}"></option>`).join('')}</datalist>`,'« Chef… » et « Adjoint… » assurent l’encadrement ; « Alternant » et « Stagiaire » ne comptent pas dans la permanence.');
 function affectation(uid){
  const e=E(),p=personne(uid),nouveau=!p,ch=(n,t,req)=>e.field(t+(req?' *':''),`<input name="${n}" maxlength="200" value="${esc((p||{})[n]||'')}">`);
  e.dlg(nouveau?'Ajouter un agent':'Modifier l’affectation',`<div class="ed-grid">${ch('Prenom','Prénom',true)}${ch('Nom','Nom',true)}${e.field('Service *',selService(p&&p.Entite))}${champFonction(p&&p.Fonction)}${ch('Courriel','Courriel professionnel')}${nouveau?ch('Telephone','Téléphone de bureau')+ch('TelephonePortable','Portable professionnel'):''}</div><p class="muted">${nouveau?'Cet ajout n’ouvre aucun accès : le compte se crée dans la table Habilitations.':'Pour un chef de service ou un adjoint, le profil et le service du compte sont à mettre à jour dans la table Habilitations.'}</p>`);
  const f=$('#ed-form');
  f.onsubmit=async ev=>{ev.preventDefault();e.err('');const b=Object.fromEntries(['Prenom','Nom','Fonction','Courriel',...(nouveau?['Telephone','TelephonePortable']:[])].map(k=>[k,v(f,k)]));b.Entite=Number(v(f,'Entite'));
   if(!b.Prenom||!b.Nom||!b.Entite||!b.Fonction)return e.err('Prénom, nom, service et fonction sont obligatoires.');
   if(C.emails(b.Courriel).some(a=>!C.valid(a)))return e.err('Cette adresse électronique n’est pas valide.');
   if(nouveau&&membres().some(m=>C.norm(m.nom)===C.norm(b.Nom+' '+b.Prenom)))return e.err('Un agent du bureau porte déjà ce nom.');
   if(!nouveau){for(const k of Object.keys(b))if((p[k]||'')===(b[k]||''))delete b[k];if(!Object.keys(b).length){$('#modal').close();return say('Aucune modification.');}}
   await ecrireAnnuaire('Personnes',p?p.id:0,nouveau?{...b,UID:'P:'+crypto.randomUUID(),Actif:true,Source:'Saisie BPAC'}:b,nouveau?'Ajout d’un agent':'Modification de l’affectation',nouveau?'Agent ajouté.':'Affectation enregistrée.');};
 }
 /* L'agent tient ses deux numéros : seules les colonnes modifiées sont écrites, pour que la règle Grist puisse se limiter à elles. */
 function telephones(uid){
  const e=E(),p=personne(uid);if(!p||!(uid===me()||gere()))return;
  const ch=(n,t)=>e.field(t,`<input name="${n}" type="tel" maxlength="40" autocomplete="off" value="${esc(p[n]||'')}">`);
  e.dlg('Téléphones professionnels',nomme(uid)+`<div class="ed-grid">${ch('Telephone','Bureau')}${ch('TelephonePortable','Portable professionnel')}</div><p class="muted">Numéros professionnels, visibles dans l’annuaire. Un numéro personnel se saisit dans « Coordonnées personnelles ».</p>`);
  const f=$('#ed-form');
  f.onsubmit=async ev=>{ev.preventDefault();e.err('');const b={};
   for(const k of ['Telephone','TelephonePortable']){const x=v(f,k).trim();if(x===(p[k]||''))continue;const faux=erreurTelephone(x);if(faux)return e.err(faux);b[k]=x;}
   if(!Object.keys(b).length){$('#modal').close();return say('Aucune modification.');}
   await ecrireAnnuaire('Personnes',p.id,b,'Modification des téléphones professionnels','Téléphones enregistrés.');};
 }
 function serviceForm(id){
  const e=E(),s=id?fullData.Entites.find(x=>x.id===id):{},n=id?membres().filter(p=>p.ent===s.UID).length:0;
  e.dlg(id?'Modifier le service':'Ajouter un service',`<div class="ed-grid">${e.field('Intitulé *',`<input name="Libelle" maxlength="200" value="${esc(s.Libelle||'')}">`)}${e.field('Sigle *',`<input name="Sigle" maxlength="12" value="${esc(s.Sigle||'')}">`)}</div>${id?`<label class="case"><input type="checkbox" name="Actif" checked ${n?'disabled':''}> Service en activité</label>${n?`<p class="muted">Pour le supprimer de l’organisation, réaffectez d’abord ${n>1?'ses '+n+' agents':'son agent'}.</p>`:''}`:''}`);
  const f=$('#ed-form');
  f.onsubmit=async ev=>{ev.preventDefault();e.err('');const Libelle=v(f,'Libelle'),Sigle=v(f,'Sigle').toUpperCase();
   if(!Libelle||!/^[A-Z0-9-]{2,12}$/.test(Sigle))return e.err('Indiquez l’intitulé et un sigle de 2 à 12 lettres ou chiffres.');
   if(services().some(x=>x.id!==id&&(C.norm(x.sigle)===C.norm(Sigle)||C.norm(x.titre)===C.norm(Libelle))))return e.err('Un service du bureau porte déjà ce sigle ou cet intitulé.');
   const UID=BUREAU+':'+Sigle;if(!id&&fullData.Entites.some(x=>x.UID===UID))return e.err('Ce sigle a déjà été utilisé par un ancien service.');
   const bureau=fullData.Entites.find(x=>x.UID===BUREAU);
   await ecrireAnnuaire('Entites',id,id?{Libelle,Sigle,...(f.elements.Actif.checked?{}:{Actif:false})}:{UID,Libelle,Sigle,Type:'DGSCGC',Actif:true,OrganisationParent:bureau?bureau.id:0,Source:'Saisie BPAC'},id?'Modification du service':'Ajout d’un service',id?'Service enregistré.':'Service ajouté.');};
 }

 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-perso]');if(!b)return;
  const k=b.dataset.perso,uid=b.dataset.uid,id=Number(b.dataset.id)||0;
  if(k==='rubrique'){tab=b.dataset.r;vue.fiche='';S().sel=null;return render();}
  if(k==='fiche'){tab='equipe';vue.fiche=uid;render();return window.scrollTo(0,0);}
  if(k==='retour'){const u=vue.fiche;vue.fiche='';render();const l=[...document.querySelectorAll('.equipe [data-perso=fiche]')].find(x=>x.dataset.uid===u);if(l)l.focus();return;}
  if(k==='situation')return situation(uid);
  if(k==='coordonnees')return coordonnees(uid);
  if(k==='carte')return carteForm(uid);
  if(k==='telephones')return telephones(uid);
  if(k==='droits')return K().droitsForm(uid);
  if(k==='document')return documentForm(uid,id);
  if(k==='telecharger'){const d=table('DocumentsAgents').find(x=>x.id===id);return d&&E().telecharger(d);}
  if(k==='retirer'){const d=table('DocumentsAgents').find(x=>x.id===id);if(d&&(gereDocs(d.PersonneUID)||d.PersonneUID===me())&&confirm('Supprimer « '+(d.Intitule||d.Type)+' » ? Le fichier ne sera plus consultable dans le portail.'))E().apply([['RemoveRecord','DocumentsAgents',id]],'Document supprimé.');return;}
  if(k==='agent')return affectation('');
  if(k==='affectation')return affectation(uid);
  if(k==='service')return serviceForm(id);
 });
 window.PortailPersonnel={view,disponible,echeances,plusMois,equipe,erreurSituation,erreurCarte,erreurTelephone,alertesCartes,nomDepot,fermer(){vue.fiche='';}};
})();
