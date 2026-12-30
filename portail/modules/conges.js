/* Portail BPAC · Planning : congés, RTT, télétravail et absences. Suivi indicatif : l'application officielle fait foi.
   Les droits réels sont ceux des règles d'accès Grist ; les boutons affichés ne sont que des indications.
   Les décisions sont conservées dans la demande elle-même et non au journal, que d'autres agents peuvent lire. */
(function(){
 'use strict';
 const R=window.PortailCongesRegles,BUREAU='E:DGSCGC:BPAC',CHEF="Responsable d'entité",EXCEPTIONNELLE='Absence exceptionnelle',MISSION='Mission extérieure';
 const T=()=>window.PortailTravaux,H=()=>T().helpers,S=()=>T().state,E=()=>window.PortailEdition;
 const X=(k,t)=>window.PortailExports.bouton(k,t);
 const vue={onglet:'planning',mois:'',service:'',annee:0};
 const isoDay=v=>v===null||v===undefined||v===''?'':typeof v==='number'?new Date(v*1000).toISOString().slice(0,10):String(v).slice(0,10);
 const aujourdhui=()=>H().today().toLocaleDateString('fr-CA');
 /* Une valeur masquée par Grist arrive sous forme de liste : elle est traitée comme absente. */
 const texte=v=>typeof v==='string'?v:'';

 /* ---------- Compte et droits d'affichage ---------- */
 const me=()=>S().me.uid,profil=()=>H().meOpt().profil||'';
 const membresActifs=()=>{const ents=new Map((fullData.Entites||[]).map(e=>[e.id,e]));return (fullData.Personnes||[]).filter(p=>p.UID&&C.active(p)).map(p=>({p,e:ents.get(p.Entite)})).filter(x=>x.e&&(x.e.UID===BUREAU||String(x.e.UID).startsWith(BUREAU+':'))).map(({p,e})=>({uid:p.UID,ent:e.UID,service:e.Libelle||e.Sigle,nom:[p.Nom,p.Prenom].filter(Boolean).join(' '),fonction:p.Fonction||'',agent:!/alternan|apprenti|stagiaire/i.test(p.Fonction||''),encadrant:/^(chef|adjoint|responsable)/i.test(p.Fonction||'')}));};
 const demo=()=>!H().meOpt().perm;
 function agents(){
  if(!demo())return H().meOpt().perm.agents;
  const l=membresActifs(),moi=l.find(x=>x.uid===me());
  return new Set(profil()==='Chefferie'?l.map(x=>x.uid):profil()===CHEF&&moi?l.filter(x=>x.ent===moi.ent).map(x=>x.uid):[]);
 }
 const circuit=()=>!demo()?H().meOpt().perm.circuit:profil()==='Chefferie'?'Validée':profil()===CHEF?'En attente chefferie':'En attente service';
 const chefferie=()=>profil()==='Chefferie',valideur=()=>chefferie()||profil()===CHEF;
 const disponible=()=>!S().missing.has('Absences');
 /* Destination et déclaration groupée : proposées une fois la colonne créée dans Grist, avec la règle qui l'accompagne. */
 /* Colonnes lues dans la table elle-même : une table encore vide les a aussi. */
 const colonne=(t,c)=>demo()||((S().colonnes||{})[t]||[]).includes(c)||(S().pm[t]||[]).some(l=>c in l);
 const missionsDetaillees=()=>colonne('Absences','Destination');
 const avecReliquat=()=>colonne('DroitsConges','Reliquat');
 const types=()=>Object.keys(R.TYPES).filter(t=>R.TYPES[t].quota!=='Reliquat'||avecReliquat());

 /* ---------- Données ---------- */
 const lire=l=>l.map(a=>({...a,Type:texte(a.Type),Debut:isoDay(a.Debut),Fin:isoDay(a.Fin),Motif:texte(a.MotifDerogation),Commentaire:texte(a.Commentaire),Destination:texte(a.Destination)}));
 const absences=()=>lire(S().pm.Absences||[]);
 const lisible=a=>a.PersonneUID===me()||agents().has(a.PersonneUID);
 const parametre=(cle,defaut)=>{const n=Number(((S().pm.Parametres||[]).find(r=>r.Cle===cle)||{}).Valeur);return n>0?n:defaut;};
 const droits=(uid,annee)=>(S().pm.DroitsConges||[]).find(d=>d.PersonneUID===uid&&Number(d.Annee)===Number(annee))||null;
 /* Droit au télétravail : celui de l'agent s'il est renseigné pour l'année, sinon la règle commune.
    Colonne de texte : Grist met 0 dans une colonne numérique vide, ce qui supprimerait le télétravail ; « 0 » écrit par la chefferie, lui, compte. */
 const maxTeletravail=(uid,an=Number(aujourdhui().slice(0,4)))=>{const d=droits(uid,an),v=d?String(d.Teletravail??'').replace(',','.').trim():'',n=Number(v);return v===''||!(n>=0)||d.Teletravail===0?parametre('TeletravailMax',2):n;};
 const droitTeletravail=()=>colonne('DroitsConges','Teletravail');
 const contexte=(l=absences())=>({membres:membresActifs(),absences:l,seuil:parametre('SeuilPermanence',50),ttMax:parametre('TeletravailMax',2),ttMaxDe:maxTeletravail,droits});
 const aConfirmer=a=>a.PersonneUID===me()&&!!(R.TYPES[a.Type]||{}).officiel&&((a.Statut==='Validée'&&!a.SaisieRHLe)||(a.Statut==='Annulée'&&!!a.SaisieRHLe));
 const aDecider=()=>absences().filter(a=>a.PersonneUID!==me()&&agents().has(a.PersonneUID)&&(chefferie()?['En attente chefferie','Annulation demandée'].includes(a.Statut):a.Statut==='En attente service')).sort((a,b)=>a.Debut.localeCompare(b.Debut));

 /* ---------- Mise en forme ---------- */
 const jourFr=(j,o)=>new Date(j+'T12:00:00').toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',...o});
 const periode=a=>{const d=H().dFr(a.Debut),f=H().dFr(a.Fin),dp=a.DebutPeriode==='Après-midi',fm=a.FinPeriode==='Matin';if(a.Debut===a.Fin)return d+(dp?' après-midi':fm?' matin':'');return `du ${d}${dp?' après-midi':''} au ${f}${fm?' matin':''}`;};
 const duree=a=>{const n=R.jours(a);return R.nb(n)+(n>1?' jours':' jour');};
 const TAGS={'Validée':'tag-done','Refusée':'','Annulée':'','À modifier':'tag-wait','Annulation demandée':'tag-wait','En attente service':'tag-run','En attente chefferie':'tag-run'};
 const LIBELLES={'En attente service':'Attend le chef de service','En attente chefferie':'Attend la chefferie'};
 const etat=a=>H().tag(LIBELLES[a.Statut]||a.Statut,TAGS[a.Statut])+(texte(a.Anomalies)?' '+H().tag('Exception','tag-wait'):'');
 const btn=(act,a,t,cls='secondary')=>`<button type="button" class="${cls} btn-s" data-conge="${act}" data-id="${a.id}">${t}</button>`;
 const alertes=l=>l.length?`<ul class="alertes">${l.map(x=>`<li>${esc(x.texte)}</li>`).join('')}</ul>`:'';

 /* ---------- Actions possibles sur une demande ---------- */
 function actions(a){
  const l=[],mien=a.PersonneUID===me(),t=R.TYPES[a.Type]||{},scope=!mien&&agents().has(a.PersonneUID);
  if(mien){
   if(aConfirmer(a))l.push(a.Statut==='Validée'?['officiel','J’ai saisi dans l’application officielle']:['corrige','Annulation saisie dans l’application officielle']);
   if(a.Statut==='À modifier')l.push(['modifier','Modifier et renvoyer']);
   if(R.enAttente(a))l.push(['annuler','Retirer la demande']);
   else if(a.Statut==='Validée')l.push(['annuler',t.circuit&&!chefferie()?'Demander l’annulation':a.SerieUID?'Annuler cette date':'Annuler']);
   if(a.Type==='Télétravail'&&R.active(a)&&a.Statut!=='À modifier'&&a.Fin>=aujourdhui()){
    l.unshift(['deplacer',a.SerieUID?'Modifier cette date':'Modifier']);
    if(a.SerieUID)l.push(['recurrence','Modifier cette date et les suivantes'],['serie','Annuler cette date et les suivantes']);
   }
   if(R.active(a)&&!R.estTT(a)&&a.Fin>=aujourdhui())l.push(['passation','Préparer la fiche de passation']);
  }else if(scope){
   const attend=chefferie()?['En attente service','En attente chefferie']:['En attente service'];
   if(attend.includes(a.Statut))l.push(['approuver','Approuver'],['refuser','Refuser'],['retour','Demander une modification']);
   if(chefferie()&&a.Statut==='Annulation demandée')l.push(['annulation-oui','Accepter l’annulation'],['annulation-non','Maintenir l’absence']);
   else if(R.confirmee(a)&&(chefferie()||a.Type===EXCEPTIONNELLE||(a.Type===MISSION&&missionsDetaillees())))l.push(['retirer','Annuler cette absence']);
  }
  return l;
 }

 /* ---------- Planning mensuel ---------- */
 const code=a=>lisible(a)&&R.TYPES[a.Type]?R.TYPES[a.Type].code:({'Télétravail':'TT','Mission extérieure':'MIS','Formation':'FOR'})[a.Affichage||(['Télétravail','Mission extérieure','Formation'].includes(a.Type)?a.Type:'')]||'ABS';
 const NOMS={CA:'Congé annuel',REL:'Congé reliquat A-1',RTT:'RTT',REC:'Récupération',TT:'Télétravail',MIS:'Mission extérieure',FOR:'Formation',ABS:'Absent'};
 const classe=(a,c)=>(c==='TT'?'tt':['MIS','FOR'].includes(c)?'mis':'abs')+(R.confirmee(a)?'':' att');
 function cellule(p,j,sit){
  if(!R.ouvre(j))return `<td class="${R.ferie(j)?'fer':'we'}"></td>`;
  const a=[0,1].map(k=>sit.get(p.uid+'|'+j+'|'+k)),auj=j===aujourdhui()?' auj':'';
  if(!a[0]&&!a[1])return `<td class="${auj}"${p.uid===me()?` data-jour="${j}"`:''}></td>`;
  const dire=x=>NOMS[code(x)]+(R.confirmee(x)?'':' (en attente)'),entier=a[0]&&a[1]&&code(a[0])===code(a[1])&&R.confirmee(a[0])===R.confirmee(a[1]);
  const t=entier?dire(a[0]):[a[0]&&dire(a[0])+' le matin',a[1]&&dire(a[1])+' l’après-midi'].filter(Boolean).join(', ');
  const bloc=(x,c)=>x?`<span class="${c} ${classe(x,code(x))}">${code(x)}</span>`:`<span class="${c}"></span>`,h=entier?bloc(a[0],'cj'):bloc(a[0],'dj')+bloc(a[1],'dj'),o=[a[0],a[1]].find(x=>x&&lisible(x)),dit=`${(entier?[a[0]]:a.filter(Boolean)).map(code).join(' ')} : ${p.nom}, ${jourFr(j,{day:'numeric',month:'long'})} : ${t}`;
  return `<td class="${auj}">${o?`<button type="button" class="cel" data-conge="detail" data-id="${o.id}" title="${esc(t)}" aria-label="${esc(dit)}">${h}</button>`:`<span class="cel" title="${esc(t)}"><span aria-hidden="true">${h}</span><span class="sr">${esc(t)}</span></span>`}</td>`;
 }
 function services(l){const m=new Map();l.forEach(p=>{if(!m.has(p.ent))m.set(p.ent,{ent:p.ent,titre:p.service,l:[]});m.get(p.ent).l.push(p);});return [...m.values()].sort((a,b)=>a.titre.localeCompare(b.titre,'fr')).map(g=>({...g,l:g.l.sort((a,b)=>a.nom.localeCompare(b.nom,'fr'))}));}
 function ligneDispo(g,jours,sit,seuil){
  if(g.l.filter(p=>p.agent).length<2)return '';
  return `<tr class="dispo"><th scope="row">Agents disponibles</th>${jours.map(j=>{
   if(!R.ouvre(j))return `<td class="${R.ferie(j)?'fer':'we'}"></td>`;
   const r=[0,1].map(k=>R.permanence(g.l,j+'|'+k,sit,seuil)).reduce((a,b)=>b.d<a.d||(!b.encadrement&&a.encadrement&&b.d===a.d)?b:a),bas=!r.ok,sans=[0,1].some(k=>!R.permanence(g.l,j+'|'+k,sit,seuil).encadrement);
   const t=`${r.d} sur ${r.n}, minimum ${r.min}${sans?' ; ni chef ni adjoint disponible':''}`;
   return `<td class="${bas||sans?'bas':''}" title="${esc(t)}">${bas||sans?'<span aria-hidden="true">!</span>':''}${r.d}<span class="sr"> : ${esc(t)}</span></td>`;}).join('')}</tr>`;
 }
 /* Prévision : services dont le compte valide les absences, dans la limite du filtre affiché. */
 const prevision=(gs,l,seuil)=>{const ag=agents(),ent=(membresActifs().find(p=>p.uid===me())||{}).ent,m=gs.filter(g=>chefferie()||(g.ent===ent&&g.l.some(p=>ag.has(p.uid))));return valideur()&&m.length?window.PortailPrevision.panel(m,l,seuil,aujourdhui()):'';};
 function planning(){
  const l=absences(),tous=membresActifs(),jours=R.joursDuMois(vue.mois),mois=jourFr(vue.mois+'-15',{month:'long',year:'numeric'});
  const visibles=l.filter(a=>R.confirmee(a)||(R.active(a)&&lisible(a))),toutes=R.situation([...visibles.filter(R.enAttente),...visibles.filter(R.confirmee)]),conf=R.situation(l.filter(R.confirmee)),gs=services(tous),seuil=parametre('SeuilPermanence',50);
  /* Une absence confirmée masque une demande en attente sur le même créneau. */
  conf.forEach((v,k)=>{if(!(R.estTT(v)&&toutes.get(k)&&!R.estTT(toutes.get(k))))toutes.set(k,v);});
  const montre=gs.filter(g=>!vue.service||g.ent===vue.service);
  return `<div class="bar mois"><div class="nav-mois"><button type="button" class="secondary" data-conge="mois" data-n="-1" aria-label="Mois précédent">‹</button><h3 aria-live="polite">${esc(mois.charAt(0).toUpperCase()+mois.slice(1))}</h3><button type="button" class="secondary" data-conge="mois" data-n="1" aria-label="Mois suivant">›</button>${vue.mois!==aujourdhui().slice(0,7)?'<button type="button" class="linklike" data-conge="mois" data-n="0">Aujourd’hui</button>':''}</div>
   <select id="cg-service" aria-label="Service affiché"><option value="">Tout le bureau</option>${gs.map(g=>`<option value="${esc(g.ent)}" ${g.ent===vue.service?'selected':''}>${esc(g.titre)}</option>`).join('')}</select></div>
  ${prevision(montre,l,seuil)}
  <section class="panel"><div class="plan-abs" tabindex="0" role="region" aria-label="Planning de ${esc(mois)}"><table class="planning"><thead><tr><th scope="col">Personne</th>${jours.map(j=>`<th scope="col" class="${R.ferie(j)?'fer':R.weekend(j)?'we':''}${j===aujourdhui()?' auj':''}"><small>${jourFr(j,{weekday:'narrow'})}</small>${Number(j.slice(8))}</th>`).join('')}</tr></thead>
   ${montre.map(g=>`<tbody><tr class="groupe"><th scope="rowgroup" colspan="${jours.length+1}"><span>${esc(g.titre)}</span></th></tr>${g.l.map(p=>`<tr${p.uid===me()?' class="moi"':''}><th scope="row">${esc(p.nom)}</th>${jours.map(j=>cellule(p,j,toutes)).join('')}</tr>`).join('')}${ligneDispo(g,jours,conf,seuil)}</tbody>`).join('')}</table></div>
   <ul class="legende"><li><span class="cj tt">TT</span> Télétravail</li><li><span class="cj abs">ABS</span> Absent</li>${avecReliquat()?'<li><span class="cj abs">REL</span> Reliquat A-1</li>':''}<li><span class="cj mis">MIS</span> Mission, formation (FOR)</li><li><span class="cj abs att">CA</span> En attente</li><li><b class="cle-bas">!2</b> Sous le minimum, ou ni chef ni adjoint</li></ul></section>`;
 }

 /* ---------- Mes demandes ---------- */
 const annees=()=>{const a=Number(aujourdhui().slice(0,4));return [a-1,a,a+1];};
 const choixAnnee=()=>`<select id="cg-annee" aria-label="Année">${annees().map(a=>`<option ${a===vue.annee?'selected':''}>${a}</option>`).join('')}</select>`;
 const dansAnnee=a=>a.Debut.slice(0,4)<=String(vue.annee)&&a.Fin.slice(0,4)>=String(vue.annee);
 function solde(uid,l){const d=droits(uid,vue.annee)||{};return [['Congé annuel','Congés annuels','Conges'],...(avecReliquat()?[['Congé reliquat A-1','Reliquat A-1','Reliquat']]:[]),['RTT','RTT','RTT']].map(([type,titre,cle])=>{const u=R.consommation(uid,type,vue.annee,l),q=typeof d[cle]==='number'?d[cle]:null;return {cle,titre,q,...u,reste:q===null?null:q-u.valide-u.attente};});}
 /* Pour un agent, le reliquat ne s'affiche que s'il en a un. */
 const sesSoldes=(uid,l)=>solde(uid,l).filter(s=>s.cle!=='Reliquat'||s.q||s.valide||s.attente);
 function mesDemandes(){
  const l=absences(),mes=l.filter(a=>a.PersonneUID===me()&&(dansAnnee(a)||(R.active(a)&&a.Fin>=aujourdhui())||aConfirmer(a))).sort((a,b)=>b.Debut.localeCompare(a.Debut));
  const series=new Map(),seules=[];mes.forEach(a=>{if(a.Type==='Télétravail'&&!R.active(a)&&a.Statut==='Annulée')return;if(a.SerieUID&&R.active(a))series.set(a.SerieUID,l.filter(x=>x.SerieUID===a.SerieUID&&x.PersonneUID===me()));else seules.push(a);});
  const lignes=[...[...series].map(([,x])=>ficheSerie(x)),...seules.map(a=>fiche(a,false))];
  const cartes=sesSoldes(me(),l).map(s=>`<div class="panel solde"><h3>${s.titre}</h3><p><strong>${s.reste===null?R.nb(s.valide):R.nb(s.reste)}</strong> ${s.reste===null?`jour${s.valide>1?'s':''} validé${s.valide>1?'s':''}`:`restant${s.reste>1?'s':''} sur ${R.nb(s.q)}`}</p><small>${s.reste===null?'Droits non renseignés par la chefferie':R.nb(s.valide)+' validé'+(s.valide>1?'s':'')}${s.attente?` · ${R.nb(s.attente)} en attente`:''}</small>${s.cle==='Reliquat'?`<small>${new Date().toISOString().slice(0,10)>vue.annee+'-03-31'?'Échéance du 31/03 dépassée : dérogation nécessaire':'À prendre au plus tard le 31/03/'+vue.annee}</small>`:''}</div>`).join('');
  return `<div class="bar mois"><p class="muted">Suivi indicatif : l’application officielle fait foi.</p>${choixAnnee()}</div><div class="soldes">${cartes}</div>
  <section class="panel"><h3><span>Mes demandes <small>${lignes.length||''}</small></span></h3>${lignes.length?`<ul class="demandes">${lignes.join('')}</ul>`:`<p class="empty">Aucune demande en ${vue.annee}.</p>`}</section>`;
 }
 /* Une récurrence tient sur une ligne ; ses dates à venir se déplient pour en modifier une seule. */
 const JOURS=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
 function ficheSerie(l){
  const s=R.serie(l,aujourdhui()),a=s.avenir[0],n=s.avenir.length,attente=s.dates.filter(R.enAttente).length;
  return `<li><div class="dem"><p><strong>Télétravail</strong> ${H().tag('Chaque '+JOURS[s.jour],'tag-none')}${attente?' '+H().tag(H().pl(attente,'date à valider','dates à valider'),'tag-run'):''}</p><p>du ${H().dFr(s.debut)} au ${H().dFr(s.fin)} · ${n?H().pl(n,'date à venir','dates à venir'):'terminé'}</p>
   ${n?`<details class="dates"><summary>Modifier une seule date</summary><ul>${s.avenir.map(x=>`<li><button type="button" class="linklike" data-conge="deplacer" data-id="${x.id}">${esc(jourFr(x.Debut,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}</button>${R.enAttente(x)?' '+etat(x):''}</li>`).join('')}</ul></details>`:''}</div>
   ${a?`<div class="dem-a">${btn('recurrence',a,'Modifier la récurrence')}${H().menu([`<button type="button" data-conge="serie" data-id="${a.id}">Arrêter la récurrence</button>`],'Autres actions : télétravail récurrent')}</div>`:''}</li>`;
 }
 /* Ligne d'une demande : la première action est visible, les suivantes dans le menu. */
 function fiche(a,nominatif,plein){
  const ac=actions(a),visibles=plein?2:aConfirmer(a)||a.Statut==='À modifier'?1:0,an=nominatif?R.anomalies({...a,Statut:'Validée'},contexte()):[],retour=texte(a.Decision)||texte(a.AvisService);
  return `<li><div class="dem"><p><strong>${nominatif?esc(H().personne(a.PersonneUID)):esc(a.Type)}</strong> ${etat(a)}</p><p>${nominatif?esc(a.Type)+' · ':''}${esc(periode(a))} · ${duree(a)}</p>
   ${a.Destination?`<p class="muted pre">${esc(a.Destination)}</p>`:''}${a.Commentaire?`<p class="muted pre">${esc(a.Commentaire)}</p>`:''}${an.length?alertes(an):!nominatif&&texte(a.Anomalies)&&R.active(a)?`<p class="muted pre">${esc(texte(a.Anomalies))}</p>`:''}${a.Motif?`<p class="muted pre">Motif de l’exception : ${esc(a.Motif)}</p>`:''}
   ${nominatif&&texte(a.AvisService)?`<p class="muted pre">Avis du service : ${esc(texte(a.AvisService))}</p>`:''}${!nominatif&&retour&&['À modifier','Refusée','Validée'].includes(a.Statut)?`<blockquote class="pre">${esc(retour)}</blockquote>`:''}</div>
   <div class="dem-a">${ac.slice(0,visibles).map(([k,t],i)=>btn(k,a,t,i||!plein?'secondary':'')).join('')}${ac.length>visibles?H().menu(ac.slice(visibles).map(([k,t])=>`<button type="button" data-conge="${k}" data-id="${a.id}">${t}</button>`),'Autres actions : '+a.Type+' '+periode(a)):''}</div></li>`;
 }

 /* ---------- À valider et suivi ---------- */
 function valider(){
  const l=aDecider(),autres=chefferie()?absences().filter(a=>a.Statut==='En attente service'&&a.PersonneUID!==me()):[];
  return `<section class="panel"><h3><span>À valider <small>${l.length||''}</small></span></h3>${l.length?`<ul class="demandes">${l.map(a=>fiche(a,true,true)).join('')}</ul>`:'<p class="empty">Aucune demande en attente de votre décision.</p>'}</section>
  ${autres.length?`<section class="panel"><h3><span>En attente du chef de service <small>${autres.length}</small></span></h3><p class="muted">En cas d’absence du chef de service et de son adjoint, la chefferie peut décider directement.</p><ul class="demandes">${autres.map(a=>fiche(a,true)).join('')}</ul></section>`:''}`;
 }
 function suivi(){
  const l=absences(),ag=agents(),gs=services(membresActifs().filter(p=>ag.has(p.uid)));
  const col=s=>`<td>${R.nb(s.valide)}${s.q===null?'':' / '+R.nb(s.q)}${s.attente?`<small>${R.nb(s.attente)} en attente</small>`:''}</td><td>${s.reste===null?'<span class="muted">—</span>':s.reste<0?`<strong>${R.nb(s.reste)}</strong>`:R.nb(s.reste)}</td>`;
  const reste=p=>l.filter(a=>a.PersonneUID===p.uid&&dansAnnee(a)&&(R.TYPES[a.Type]||{}).officiel&&a.Statut==='Validée'&&!a.SaisieRHLe).length;
  return `<div class="bar mois"><p class="muted">Jours validés sur les droits ouverts. Suivi indicatif : l’application officielle fait foi.</p>${choixAnnee()}</div>
  <section class="panel"><div class="tablewrap"><table class="rtable charge suivi-abs" aria-label="Suivi des congés et RTT ${vue.annee}"><thead><tr><th>Personne</th><th>Congés</th><th>Congés restants</th>${avecReliquat()?'<th>Reliquat A-1</th><th>Reliquat restant</th>':''}<th>RTT</th><th>RTT restants</th><th>Saisie officielle à faire</th></tr></thead>${gs.map(g=>`<tbody><tr class="groupe"><th scope="rowgroup" colspan="${avecReliquat()?8:6}">${esc(g.titre)}</th></tr>${g.l.map(p=>{const s=solde(p.uid,l),n=reste(p);return `<tr><td>${chefferie()?`<button type="button" class="linklike strong" data-conge="droits" data-uid="${esc(p.uid)}" aria-label="Droits ${vue.annee} : ${esc(p.nom)}">${esc(p.nom)}</button>`:`<span class="strong">${esc(p.nom)}</span>`}</td>${s.map(col).join('')}<td>${n||'<span class="muted">0</span>'}</td></tr>`;}).join('')}</tbody>`).join('')}</table></div>${chefferie()?'<p class="muted">Sélectionnez une personne pour saisir ses droits annuels.</p>':''}</section>`;
 }
 function view(){
  if(!T().ensure())return;
  const j=aujourdhui();vue.mois=vue.mois||j.slice(0,7);vue.annee=vue.annee||Number(j.slice(0,4));
  const n=valideur()?aDecider().length:0,moi=!!circuit(),onglets=[['planning','Planning'],...(moi?[['mes','Mes demandes']]:[]),...(valideur()?[['valider','À valider'+(n?` <small>${n}</small>`:'')],['suivi','Suivi']]:[])];
  if(!onglets.some(o=>o[0]===vue.onglet))vue.onglet='planning';
  $('#view').innerHTML=`<div class="page-head"><h2>Planning</h2><div class="seg" role="group" aria-label="Affichage">${onglets.map(([k,t])=>`<button type="button" data-conge="onglet" data-k="${k}" aria-pressed="${k===vue.onglet}">${t}</button>`).join('')}</div>${H().menu([...(vue.onglet==='planning'?[X('imprimer-planning','Imprimer le planning')]:[]),...(moi?[X('agenda-absences','Exporter mes absences (agenda)')]:[]),...(vue.onglet==='suivi'?[X('suivi-conges','Exporter le suivi (tableur)')]:[])],'Exporter ou imprimer')}${moi?'<button type="button" class="push" data-conge="nouvelle">+ Nouvelle demande</button>':''}</div>${S().me.error?`<div class="notice" role="status">${esc(S().me.error)}</div>`:''}
  ${({planning,mes:mesDemandes,valider,suivi})[vue.onglet]()}`;
  const sv=$('#cg-service'),an=$('#cg-annee');if(sv)sv.onchange=()=>{vue.service=sv.value;render();};if(an)an.onchange=()=>{vue.annee=Number(an.value);render();};
  const auj=document.querySelector('.planning thead .auj'),zone=$('.plan-abs');if(auj&&zone)zone.scrollLeft=Math.max(0,auj.offsetLeft-zone.clientWidth/2);
 }
 /* Accueil : décisions attendues de la personne et démarches qui lui restent. */
 function attentes(){
  if(!disponible()||!me())return [];
  return [...(valideur()?aDecider().map(a=>({t:`${H().personne(a.PersonneUID)} · ${a.Type}`,a,motif:a.Statut==='Annulation demandée'?'Annulation à examiner':'À valider',k:'valider'})):[]),...absences().filter(a=>a.PersonneUID===me()&&(aConfirmer(a)||a.Statut==='À modifier')).map(a=>({t:a.Type,a,motif:a.Statut==='À modifier'?'À modifier':a.Statut==='Annulée'?'Annulation à saisir dans l’application officielle':'À saisir dans l’application officielle',k:'mes'}))];
 }
 function accueil(){
  if(!disponible()||!me())return null;
  const l=attentes();
  return {n:l.length,html:`<ul class="mine">${l.map(x=>`<li><span class="t"><button type="button" class="linklike" data-conge="ouvrir" data-k="${x.k}">${esc(x.t)}</button></span><span class="d">${H().dFr(x.a.Debut)}</span><span class="m">${H().tag(x.motif,'tag-run')} ${esc(periode(x.a))}</span></li>`).join('')}</ul>`};
 }

 /* ---------- Saisie ---------- */
 const premierOuvre=j=>{let x=j>=aujourdhui()?j:aujourdhui();while(!R.ouvre(x))x=R.plus(x,1);return x;};
 /* modif : remplacement d'un télétravail enregistré ({a, l : demandes remplacées, suite : récurrence}). Les anciennes dates sont annulées, les nouvelles créées. */
 function formulaire(a,jour,modif){
  const e=E(),x=a||(modif&&modif.a)||{Type:'Congé annuel',Debut:jour||premierOuvre(vue.mois+'-01'),Fin:'',DebutPeriode:'Matin',FinPeriode:'Après-midi'},ag=[...agents()].filter(u=>u!==me()),sel=(n,l,c)=>`<select name="${n}">${e.options(l,c)}</select>`,groupe=!a&&!modif&&ag.length>0&&missionsDetaillees();
  e.dlg(modif?(modif.suite?'Modifier la récurrence':modif.a.SerieUID?'Modifier cette date':'Modifier le télétravail'):a?'Modifier la demande':'Nouvelle demande',`${modif?`<p class="contexte">${modif.suite?`Remplace ${H().pl(modif.l.length,'date','dates')} à partir du ${esc(jourFr(modif.a.Debut,{weekday:'long',day:'numeric',month:'long'}))}. Les dates passées sont conservées.`:`Remplace le ${esc(jourFr(modif.a.Debut,{weekday:'long',day:'numeric',month:'long'}))}.${modif.a.SerieUID?' Les autres dates ne changent pas.':''}`}</p>`:''}${a&&(texte(a.Decision)||texte(a.AvisService))?`<p class="contexte pre">${esc(texte(a.Decision)||texte(a.AvisService))}</p>`:''}
   ${e.field('Type *',a||modif?`<input value="${esc(x.Type)}" disabled>`:sel('Type',types(),x.Type))}
   ${!a&&!modif&&ag.length?e.field('Pour',`<select name="Pour">${e.options([[me(),'Moi-même'],...ag.map(u=>[u,H().personne(u)]).sort((p,q)=>p[1].localeCompare(q[1],'fr'))],me())}</select>`):''}
   ${missionsDetaillees()&&!modif?e.field('Destination et objet',`<input name="Destination" maxlength="250" value="${esc(x.Destination||'')}">`,'Facultatif. Visible de l’agent et de ses valideurs.'):''}
   ${groupe?`<fieldset class="choix cols" id="cg-qui"><legend>Participants</legend>${[[me(),'Moi-même'],...ag.map(u=>[u,H().personne(u)]).sort((p,q)=>p[1].localeCompare(q[1],'fr'))].map(([u,n],i)=>`<label><input type="checkbox" name="Participants" value="${esc(u)}" ${i?'':'checked'}><span>${esc(n)}</span></label>`).join('')}</fieldset>`:''}
   <div class="ed-grid">${e.field('Du *',`<input type="date" name="Debut" value="${x.Debut}">`)}${e.field('À partir du',sel('DebutPeriode',[['Matin','matin'],['Après-midi','début d’après-midi']],x.DebutPeriode))}
   ${e.field('Au *',`<input type="date" name="Fin" value="${x.Fin||x.Debut}">`)}${e.field('Jusqu’à',sel('FinPeriode',[['Après-midi','la fin de journée'],['Matin','la mi-journée']],x.FinPeriode))}</div>
   ${a||(modif&&!modif.suite&&modif.a.SerieUID)?'':e.field('Répéter chaque semaine jusqu’au',`<input type="date" name="Repeter" value="${modif&&modif.suite?modif.l.map(y=>y.Fin).sort().pop():''}">`,modif&&modif.suite?'':'Facultatif, pour un télétravail régulier.')}
   <div id="cg-bilan" aria-live="polite"></div>
   ${e.field('Motif de l’exception *',e.area('MotifDerogation',x.Motif||''),'Examiné par le chef de service, puis par la chefferie.')}
   ${e.field('Commentaire',e.area('Commentaire',x.Commentaire||''),'Visible de vos valideurs seulement.')}`);
  const f=$('#ed-form'),montre=(n,oui)=>{const el=f.elements[n];if(el)el.closest('label').hidden=!oui;};
  $('#ed-form button[type=submit]').textContent=modif?'Enregistrer':a?'Renvoyer':'Envoyer';
  let fin=f.elements.Fin.value;
  const maj=ev=>{
   if(ev&&ev.target.name==='Debut'&&(f.elements.Fin.value===fin||f.elements.Fin.value<f.elements.Debut.value)){f.elements.Fin.value=f.elements.Debut.value;}
   fin=f.elements.Debut.value;
   const type=typeDe(f,a,modif),exc=type===EXCEPTIONNELLE;montre('Pour',exc);montre('Repeter',type==='Télétravail');montre('Commentaire',!exc);montre('Destination',type===MISSION);if($('#cg-qui'))$('#cg-qui').hidden=type!==MISSION;
   const l=saisie(f,a,modif),d=l[0],an=l.flatMap(y=>y.an),gens=new Set(l.map(y=>y.d.PersonneUID)).size,n=l.reduce((s,y)=>s+R.jours(y.d),0)/(gens||1);
   montre('MotifDerogation',an.length>0&&!chefferie());
   $('#cg-bilan').innerHTML=type===MISSION&&!l.length&&!participants(f).length?'<p class="contexte">Choisissez au moins un participant.</p>':!d||!n?'<p class="contexte">Aucun jour ouvré sur cette période.</p>':`<p class="contexte"><strong>${R.nb(n)} jour${n>1?'s':''} ouvré${n>1?'s':''}${gens>1?' · '+gens+' participants':''}</strong> · ${suite(l)}</p>${exc?'<p class="muted">N’indiquez aucun motif médical : seule la mention « Absence exceptionnelle » est enregistrée.</p>':''}${alertes(an)}${d&&n&&gens===1&&type!=='Télétravail'?window.PortailPassation.rappel(d.d.PersonneUID,d.d.Debut,l[l.length-1].d.Fin):''}`;
  };
  f.addEventListener('input',maj);maj();
  f.onsubmit=ev=>{ev.preventDefault();envoyer(f,a,modif);};
 }
 /* Personnes concernées par une mission extérieure ; hors déclaration groupée, le compte lui-même. */
 const participants=f=>f.querySelector('#cg-qui')?[...f.querySelectorAll('[name=Participants]:checked')].map(x=>x.value):[me()];
 const typeDe=(f,a,modif)=>a?a.Type:modif?modif.a.Type:f.elements.Type.value;
 function deplacer(a,suite){
  const l=suite?absences().filter(x=>x.SerieUID===a.SerieUID&&x.PersonneUID===me()&&R.active(x)&&x.Debut>=a.Debut&&x.Fin>=aujourdhui()):[a];
  if($('#modal').open)$('#modal').close();
  formulaire(null,'',{a,l,suite});
 }
 const suite=l=>{const s=new Set(l.map(x=>x.statut));return s.has('En attente service')?'à valider par le chef de service, puis par la chefferie':s.has('En attente chefferie')?'à valider par la chefferie':'enregistré sans validation';};
 /* Lit le formulaire : une ligne par occurrence, avec ses anomalies et l'étape de départ. */
 function saisie(f,a,modif,tout=absences()){
  const retires=new Set(modif?modif.l.map(x=>x.id):[]),l=tout.filter(x=>!retires.has(x.id));
  const v=n=>{const el=f.elements[n];return el&&!el.closest('label').hidden?el.value:'';},Type=typeDe(f,a,modif),exc=Type===EXCEPTIONNELLE;
  const d={UID:a?a.UID:'',PersonneUID:(exc&&f.elements.Pour&&f.elements.Pour.value)||me(),Type,Debut:f.elements.Debut.value,Fin:f.elements.Fin.value,DebutPeriode:f.elements.DebutPeriode.value,FinPeriode:f.elements.FinPeriode.value};
  if(!d.Debut||!d.Fin||d.Fin<d.Debut)return [];
  const t=R.TYPES[Type],ctx=contexte(l);
  /* Une mission extérieure, déjà autorisée par ailleurs, est enregistrée sans circuit : une ligne par participant. */
  if(Type===MISSION&&!a)return participants(f).map(u=>({d:{...d,PersonneUID:u},an:[],statut:'Validée'}));
  const rep=Type==='Télétravail'?v('Repeter'):'',occ=R.repetitions(d,rep);
  return (occ.length>1?R.libres(occ,l):occ).map(x=>{const an=R.anomalies({...x,Statut:'En attente'},ctx);return {d:x,an,statut:(t.circuit||an.length)?circuit():'Validée'};});
 }
 async function envoyer(f,a,modif){
  const e=E();e.err('');
  if(!f.elements.Debut.value||!f.elements.Fin.value)return e.err('Indiquez les deux dates.');
  if(f.elements.Fin.value<f.elements.Debut.value)return e.err('La fin ne peut pas précéder le début.');
  const bouton=f.querySelector('[type=submit]');if(bouton.disabled)return;bouton.disabled=true;
  try{
   const frais=lire(await e.freshAll('Absences'));
   if(a){const cur=frais.find(x=>x.id===a.id);if(!cur||cur.Statut!=='À modifier')return e.err('Cette demande a changé entre-temps. Fermez, puis actualisez les données.');}
   if(modif&&modif.l.some(x=>{const c=frais.find(y=>y.id===x.id);return !c||c.Statut!==x.Statut;}))return e.err('Ces dates ont changé entre-temps. Fermez, puis actualisez les données.');
   if(modif&&f.elements.Debut.value<aujourdhui())return e.err('La nouvelle date est déjà passée.');
   const l=saisie(f,a,modif,frais),retires=new Set(modif?modif.l.map(x=>x.id):[]),gardes=frais.filter(x=>!retires.has(x.id)),mission=!a&&!modif&&f.elements.Type.value===MISSION;if(mission&&!participants(f).length)return e.err('Choisissez au moins un participant.');if(!l.length||!l.some(x=>R.jours(x.d)))return e.err('Aucun jour ouvré sur cette période.');
   if(!mission&&l.length>60)return e.err('Limitez la répétition à une année.');
   if(!mission&&R.jours(l[0].d)>5&&l.length>1)return e.err('Une demande répétée ne peut pas dépasser une semaine.');
   if(l.length===1||mission)for(const x of l){const c=R.chevauche(x.d,gardes);if(c)return e.err((x.d.PersonneUID===me()?'':H().personne(x.d.PersonneUID)+' : ')+(x.d.PersonneUID===me()?'Cette':'cette')+' période recouvre déjà une demande : '+c.Type+' '+periode(c)+'.');}
   if(!mission)for(let i=1;i<l.length;i++)if(l[i].d.Debut<=l[i-1].d.Fin)return e.err('Les occurrences se recouvrent : raccourcissez la période.');
   const an=l.some(x=>x.an.length),motif=e.val(f,'MotifDerogation');
   if(an&&!motif&&!chefferie()){f.elements.MotifDerogation.closest('label').hidden=false;return e.err('Précisez le motif de l’exception.');}
   const now=e.nowIso(),serie=modif&&modif.a.SerieUID?modif.a.SerieUID:l.length>1&&!mission?e.stamp('SA:'):'',exc=(a?a.Type:l[0].d.Type)===EXCEPTIONNELLE,commun=x=>({Debut:e.dateOut(x.d.Debut),DebutPeriode:x.d.DebutPeriode,Fin:e.dateOut(x.d.Fin),FinPeriode:x.d.FinPeriode,Statut:x.statut,Commentaire:exc?'':e.val(f,'Commentaire'),MotifDerogation:x.an.length?motif:'',Anomalies:x.an.map(y=>y.texte).join('\n'),...(f.elements.Destination&&(a?a.Type:l[0].d.Type)===MISSION?{Destination:e.val(f,'Destination')}:{})});
   bouton.disabled=false;
   await e.apply(a?[['UpdateRecord','Absences',a.id,commun(l[0])]]:[...(modif?modif.l.map(x=>['UpdateRecord','Absences',x.id,{Statut:'Annulée'}]):[]),...l.map((x,i)=>['AddRecord','Absences',null,{UID:e.stamp('ABS:')+'-'+x.d.Debut.slice(5)+(mission&&l.length>1?'-'+(i+1):''),PersonneUID:x.d.PersonneUID,CreeParUID:me(),CreeLe:now,SerieUID:serie,Type:x.d.Type,...commun(x)}])],modif?(l.every(x=>x.statut==='Validée')?'Télétravail modifié.':'Modification envoyée pour validation.'):mission&&l.length>1?'Mission enregistrée pour '+l.length+' participants.':l.every(x=>x.statut==='Validée')?'Absence enregistrée.':'Demande envoyée.');
  }catch(x){e.err('Envoi impossible : '+(x.message||x));}finally{bouton.disabled=false;}
 }

 /* ---------- Décisions ---------- */
 async function changer(a,champs,message){
  const cur=(await E().freshAll('Absences')).find(x=>x.id===a.id);
  if(!cur||cur.Statut!==a.Statut){const t='Cette demande a changé entre-temps : actualisez les données.';return $('#modal').open?E().err(t):say(t);}
  return E().apply([['UpdateRecord','Absences',a.id,champs]],message);
 }
 const signe=texteAvis=>chefferie()?{DecisionParUID:me(),DecisionLe:E().nowIso(),Decision:texteAvis}:{AvisServiceParUID:me(),AvisServiceLe:E().nowIso(),AvisService:texteAvis};
 const anomaliesDe=(a,l)=>R.anomalies({...a,Statut:'Validée'},contexte(l));
 function decider(a,choix){
  const e=E(),oui=choix==='approuver',an=oui?anomaliesDe(a,absences()):[],vues=new Set(an.map(x=>x.texte)),sans=an.length>0&&!a.Motif,moi=membresActifs().find(p=>p.uid===a.PersonneUID),cs=new Set(R.creneaux(a));
  const autres=oui&&moi?absences().filter(x=>x.id!==a.id&&R.enAttente(x)&&!R.estTT(x)&&(membresActifs().find(p=>p.uid===x.PersonneUID)||{}).ent===moi.ent&&R.creneaux(x).some(c=>cs.has(c))):[];
  const statut={approuver:chefferie()?'Validée':'En attente chefferie',refuser:'Refusée',retour:'À modifier'}[choix],obligatoire=!oui||(sans&&chefferie());
  e.dlg({approuver:'Approuver la demande',refuser:'Refuser la demande',retour:'Demander une modification'}[choix],`<p><strong>${esc(H().personne(a.PersonneUID))}</strong><br>${esc(a.Type)} · ${esc(periode(a))} · ${duree(a)}</p><div id="cg-alertes" role="status">${alertes(an)}</div>${a.Motif?`<p class="contexte pre">Motif de l’exception : ${esc(a.Motif)}</p>`:''}
   ${oui&&!R.estTT(a)?window.PortailPassation.rappel(a.PersonneUID,a.Debut,a.Fin):''}
   ${autres.length?`<p class="muted">${H().pl(autres.length,'autre demande du service est','autres demandes du service sont')} en attente sur cette période : ${autres.map(x=>esc(H().personne(x.PersonneUID))).join(', ')}.</p>`:''}
   ${e.field(oui?'Observations'+(obligatoire?' *':''):choix==='retour'?'Modification attendue *':'Motif du refus *',e.area('Avis',''),oui&&obligatoire?'Cette exception n’a pas été motivée lors de la demande : justifiez-la.':'')}`);
  $('#ed-form button[type=submit]').textContent={approuver:chefferie()?'Valider définitivement':'Transmettre à la chefferie',refuser:'Refuser',retour:'Renvoyer'}[choix];
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const t=e.val(ev.target,'Avis');e.err('');if(obligatoire&&!t)return e.err('Ce champ est obligatoire.');
   /* La situation a pu changer depuis l'ouverture : elle est relue, et toute alerte nouvelle est montrée avant de poursuivre. */
   if(oui){
    const l=anomaliesDe(a,lire(await e.freshAll('Absences')));
    if(l.some(x=>!vues.has(x.texte))){l.forEach(x=>vues.add(x.texte));$('#cg-alertes').innerHTML=alertes(l);return e.err('La situation du service a changé depuis l’ouverture de cette demande. Relisez les alertes ci-dessus, puis confirmez votre décision.');}
    if(l.length&&chefferie()&&!a.Motif&&!t)return e.err('Justifiez l’exception dans les observations.');
   }
   const fait=await changer(a,{Statut:statut,...signe(t)},{approuver:chefferie()?'Demande validée.':'Demande transmise à la chefferie.',refuser:'Demande refusée.',retour:'Demande renvoyée à l’agent.'}[choix]);
   /* Deux validations simultanées ne se voient pas l'une l'autre avant l'écriture : la situation enregistrée est contrôlée après coup. */
   if(fait&&oui&&chefferie()){const l=anomaliesDe(a,absences()).filter(x=>!vues.has(x.texte));if(l.length)openDialog('Permanence à revoir',`<p>Une autre validation a été enregistrée au même moment. La demande de <strong>${esc(H().personne(a.PersonneUID))}</strong> est validée, mais la situation du service n’est plus celle que vous avez examinée :</p>${alertes(l)}<p class="muted">Si nécessaire, annulez l’une des absences depuis le planning.</p>`);}};
 }
 async function annuler(a,serie){
  const direct=R.enAttente(a)||!(R.TYPES[a.Type]||{}).circuit||chefferie(),l=serie?absences().filter(x=>x.SerieUID===a.SerieUID&&x.PersonneUID===me()&&x.Debut>=a.Debut&&R.active(x)&&x.Statut!=='Annulation demandée'):[a];
  if(!confirm(serie?`Annuler ${l.length} occurrences à partir du ${H().dFr(a.Debut)} ?`:direct?'Annuler cette demande ?':'Demander l’annulation à la chefferie ? L’absence reste valable jusqu’à sa réponse.'))return;
  if(!serie)return changer(a,{Statut:direct?'Annulée':'Annulation demandée'},direct?'Demande annulée.':'Annulation demandée.');
  return E().apply(l.map(x=>['UpdateRecord','Absences',x.id,{Statut:'Annulée'}]),'Occurrences annulées.');
 }
 function detail(a){
  const ac=actions(a),qui=(u,le,t)=>u?`<p class="muted pre">${esc(H().personne(u))}, le ${H().dFr(le)}${t?' : '+esc(t):''}</p>`:'';
  openDialog(a.Type,`<p><strong>${esc(H().personne(a.PersonneUID))}</strong> ${etat(a)}</p><p>${esc(periode(a))} · ${duree(a)}</p>${a.Destination?`<p class="pre">${esc(a.Destination)}</p>`:''}${a.Commentaire?`<p class="pre">${esc(a.Commentaire)}</p>`:''}${texte(a.Anomalies)?`<p class="muted pre">${esc(texte(a.Anomalies))}</p>`:''}${a.Motif?`<p class="contexte pre">Motif de l’exception : ${esc(a.Motif)}</p>`:''}
   ${qui(texte(a.AvisServiceParUID),a.AvisServiceLe,texte(a.AvisService))}${qui(texte(a.DecisionParUID),a.DecisionLe,texte(a.Decision))}<div class="actions">${ac.map(([k,t],i)=>`<button type="button" class="${i?'secondary':''}" data-conge="${k}" data-id="${a.id}">${t}</button>`).join('')}</div>`);
 }
 function droitsForm(uid){
  vue.annee=vue.annee||Number(aujourdhui().slice(0,4));
  const e=E(),d=droits(uid,vue.annee),tt=droitTeletravail(),n=(k,t,max=80,aide='')=>e.field(t,`<input type="number" name="${k}" min="0" max="${max}" step="0.5" value="${d&&(typeof d[k]==='number'||(k==='Teletravail'&&typeof d[k]==='string'))?d[k]:''}">`,aide);
  e.dlg('Droits '+vue.annee,`<p><strong>${esc(H().personne(uid))}</strong></p><div class="ed-grid">${n('Conges','Congés annuels (jours)')}${avecReliquat()?n('Reliquat','Reliquat A-1 (jours)',80,'Congés de '+(vue.annee-1)+' non pris, à prendre au plus tard le 31/03/'+vue.annee+', sauf dérogation.'):''}${n('RTT','RTT (jours)')}${tt?n('Teletravail','Télétravail (jours par semaine)',5,'Sans indication, la règle commune s’applique : '+R.nb(parametre('TeletravailMax',2))+' par semaine.'):''}</div><p class="muted">Reportez les droits de l’application officielle${avecReliquat()?' : le reliquat se saisit à part, sans l’ajouter aux congés annuels':', reliquats compris'}.</p>`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const v=k=>{const t=ev.target.elements[k].value;return t===''?null:Number(t);},f={Conges:v('Conges'),...(avecReliquat()?{Reliquat:v('Reliquat')}:{}),RTT:v('RTT'),...(tt?{Teletravail:v('Teletravail')}:{})};e.err('');
   if(tt&&f.Teletravail!==null&&f.Teletravail>5)return e.err('Le télétravail ne peut pas dépasser 5 jours par semaine.');
   if(Object.values(f).some(x=>x!==null&&(!(x>=0)||x>80||x*2%1)))return e.err('Saisissez des jours ou demi-journées, de 0 à 80.');
   const ligne={...f,...(tt?{Teletravail:f.Teletravail===null?'':String(f.Teletravail)}:{})};
   await e.apply([d?['UpdateRecord','DroitsConges',d.id,ligne]:['AddRecord','DroitsConges',null,{PersonneUID:uid,Annee:vue.annee,...ligne}]],'Droits enregistrés.');};
 }

 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const c=ev.target.closest('[data-jour]');if(c&&circuit())return formulaire(null,c.dataset.jour);
  const b=ev.target.closest('[data-conge]');if(!b)return;
  const k=b.dataset.conge,a=b.dataset.id&&absences().find(x=>x.id===Number(b.dataset.id));
  if(k==='onglet'){vue.onglet=b.dataset.k;return render();}
  if(k==='ouvrir'){vue.onglet=b.dataset.k;S().sel=null;tab='planning';return render();}
  if(k==='mois'){const n=Number(b.dataset.n),d=new Date(Date.UTC(Number(vue.mois.slice(0,4)),Number(vue.mois.slice(5))-1+n,1));vue.mois=n?d.toISOString().slice(0,7):aujourdhui().slice(0,7);render();const s=document.querySelector(`[data-conge="mois"][data-n="${n||1}"]`);if(s)s.focus({preventScroll:true});return;}
  if(k==='nouvelle')return formulaire(null);
  if(k==='droits')return droitsForm(b.dataset.uid);
  if(!a)return;
  if(k==='detail')return detail(a);
  if(k==='modifier')return formulaire(a);
  if(k==='passation')return window.PortailPassation.preparer(a);
  if(['approuver','refuser','retour'].includes(k))return decider(a,k);
  if(k==='annuler')return annuler(a);
  if(k==='deplacer')return deplacer(a,false);
  if(k==='recurrence')return deplacer(a,true);
  if(k==='serie')return annuler(a,true);
  if(k==='officiel')return changer(a,{SaisieRHLe:E().nowIso()},'Saisie officielle confirmée.');
  if(k==='corrige')return changer(a,{SaisieRHLe:''},'Annulation officielle confirmée.');
  if(k==='annulation-oui')return changer(a,{Statut:'Annulée',...signe('')},'Annulation acceptée.');
  if(k==='annulation-non')return changer(a,{Statut:'Validée',...signe('Annulation non retenue')},'Absence maintenue.');
  if(k==='retirer'&&confirm('Annuler cette absence de '+H().personne(a.PersonneUID)+' ?'))return changer(a,{Statut:'Annulée'},'Absence annulée.');
 });

 /* Absences confirmées, hors télétravail, avec le service de la personne ; le type n'est pas transmis. */
 const confirmees=()=>{const m=new Map(membresActifs().map(p=>[p.uid,p.ent]));return absences().filter(a=>R.confirmee(a)&&!R.estTT(a)&&m.has(a.PersonneUID)).map(({UID,PersonneUID,Debut,Fin,DebutPeriode,FinPeriode})=>({UID,PersonneUID,Debut,Fin,DebutPeriode,FinPeriode,ent:m.get(PersonneUID)}));};
 const suiviDonnees=()=>{const l=absences(),ag=agents(),v=x=>x===null?'':String(x).replace('.',',');return {annee:vue.annee,titres:solde('',[]).map(s=>s.titre),lignes:services(membresActifs().filter(p=>ag.has(p.uid))).flatMap(g=>g.l.map(p=>[g.titre,p.nom,...solde(p.uid,l).flatMap(s=>[v(s.valide),v(s.attente),v(s.q)])]))};};
 window.PortailConges={maxTeletravail,droitsForm,nb:R.nb,tientDroits:chefferie,annee:()=>vue.annee||(vue.annee=Number(aujourdhui().slice(0,4))),solde:uid=>sesSoldes(uid,absences()),confirmees,suiviDonnees,view,accueil,attentes,disponible,absences,lisible,periode,membresActifs};
})();
