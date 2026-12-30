/* Portail BPAC · Planning : règles de calcul des absences (logique pure, sans affichage ni réseau).
   Unité de compte : la demi-journée ouvrée, notée « AAAA-MM-JJ|0 » (matin) ou « AAAA-MM-JJ|1 » (après-midi). */
(function(){
 'use strict';
 const JOUR=86400000;
 /* circuit : soumis à validation ; quota : décompté des droits annuels ; officiel : à saisir dans l'application officielle. */
 const TYPES={
  'Congé annuel':{code:'CA',circuit:true,quota:'Conges',officiel:true},
  'Congé reliquat A-1':{code:'REL',circuit:true,quota:'Reliquat',officiel:true},
  'RTT':{code:'RTT',circuit:true,quota:'RTT',officiel:true},
  'Récupération':{code:'REC',circuit:true,officiel:true},
  'Télétravail':{code:'TT',disponible:true},
  'Mission extérieure':{code:'MIS'},
  'Formation':{code:'FOR'},
  'Absence exceptionnelle':{code:'ABS'}};
 const ATTENTE=['En attente service','En attente chefferie','À modifier'],CONFIRMES=['Validée','Annulation demandée'];
 const enAttente=a=>ATTENTE.includes(a.Statut),confirmee=a=>CONFIRMES.includes(a.Statut),active=a=>enAttente(a)||confirmee(a);

 /* ---------- Calendrier ---------- */
 const utc=j=>Date.parse(j+'T00:00:00Z'),iso=t=>new Date(t).toISOString().slice(0,10),plus=(j,n)=>iso(utc(j)+n*JOUR);
 /* Dimanche de Pâques (calendrier grégorien, algorithme de Meeus). */
 function paques(a){
  const g=a%19,s=Math.floor(a/100),h=(s-Math.floor(s/4)-Math.floor((8*s+13)/25)+19*g+15)%30,i=h-Math.floor(h/28)*(1-Math.floor(29/(h+1))*Math.floor((21-g)/11)),d=(a+Math.floor(a/4)+i+2-s+Math.floor(s/4))%7,l=i-d,m=3+Math.floor((l+40)/44);
  return iso(Date.UTC(a,m-1,l+28-31*Math.floor(m/4)));
 }
 const memo={};
 function feries(a){
  if(memo[a])return memo[a];
  const p=paques(a);
  return memo[a]=new Set([...['01-01','05-01','05-08','07-14','08-15','11-01','11-11','12-25'].map(x=>a+'-'+x),plus(p,1),plus(p,39),plus(p,50)]);
 }
 const weekend=j=>[0,6].includes(new Date(utc(j)).getUTCDay()),ferie=j=>feries(Number(j.slice(0,4))).has(j),ouvre=j=>!weekend(j)&&!ferie(j);
 const lundi=j=>plus(j,-((new Date(utc(j)).getUTCDay()+6)%7));
 const joursDuMois=mois=>{const n=new Date(Date.UTC(Number(mois.slice(0,4)),Number(mois.slice(5,7)),0)).getUTCDate();return Array.from({length:n},(_,i)=>mois+'-'+String(i+1).padStart(2,'0'));};

 /* ---------- Demi-journées ---------- */
 function creneaux(a){
  const l=[];if(!a.Debut||!a.Fin||a.Fin<a.Debut)return l;
  for(let j=a.Debut;j<=a.Fin;j=plus(j,1)){
   if(!ouvre(j))continue;
   if(!(j===a.Debut&&a.DebutPeriode==='Après-midi'))l.push(j+'|0');
   if(!(j===a.Fin&&a.FinPeriode==='Matin'))l.push(j+'|1');
  }
  return l;
 }
 const jours=a=>creneaux(a).length/2;
 /* Situation par personne et par demi-journée ; une absence l'emporte sur le télétravail prévu le même jour. */
 function situation(absences){
  const m=new Map();
  absences.forEach(a=>creneaux(a).forEach(c=>{const k=a.PersonneUID+'|'+c,x=m.get(k);if(!x||(estTT(x)&&!estTT(a)))m.set(k,a);}));
  return m;
 }
 const estTT=a=>(a.Type||a.Affichage)==='Télétravail';
 const disponible=(uid,c,sit)=>{const a=sit.get(uid+'|'+c);return !a||estTT(a);};

 /* ---------- Règles ---------- */
 /* Permanence d'un service : agents seuls (alternants et stagiaires exclus) ; sans objet pour un service d'un seul agent. */
 function permanence(membres,c,sit,seuil){
  const agents=membres.filter(p=>p.agent),n=agents.length;if(n<2)return null;
  const d=agents.filter(p=>disponible(p.uid,c,sit)).length,min=Math.ceil(n*seuil/100-1e-9),chefs=membres.filter(p=>p.encadrant);
  return {n,d,min,ok:d>=min,encadrement:!chefs.length||chefs.some(p=>disponible(p.uid,c,sit))};
 }
 const quand=c=>c.slice(8,10)+'/'+c.slice(5,7)+(c.endsWith('0')?' matin':' après-midi');
 const cite=l=>l.slice(0,2).map(quand).join(', ')+(l.length>2?` et ${l.length-2} autre${l.length>3?'s':''} demi-journée${l.length>3?'s':''}`:'');
 const nb=n=>String(n).replace('.',',');
 /* Total des demandes d'une personne pour une année, à raison des jours réellement situés dans l'année. */
 function consommation(uid,type,annee,absences){
  const somme=l=>l.reduce((s,a)=>s+creneaux(a).filter(c=>c.startsWith(annee+'-')).length/2,0),l=absences.filter(a=>a.PersonneUID===uid&&a.Type===type);
  return {valide:somme(l.filter(confirmee)),attente:somme(l.filter(enAttente))};
 }
 /* Anomalies créées par une demande. ctx : membres (tous services), absences, seuil, ttMax, droits(uid, année). */
 function anomalies(d,ctx){
  const out=[],autres=ctx.absences.filter(a=>a.UID!==d.UID),conf=autres.filter(confirmee),moi=ctx.membres.find(p=>p.uid===d.PersonneUID),type=TYPES[d.Type]||{},cs=creneaux(d);
  if(type.disponible){
   const avant=situation(conf.concat(autres.filter(a=>a.PersonneUID===d.PersonneUID&&enAttente(a)))),semaines=new Map();
   cs.forEach(c=>{const s=lundi(c.slice(0,10));if(!semaines.has(s))semaines.set(s,0);if(!avant.has(d.PersonneUID+'|'+c))semaines.set(s,semaines.get(s)+0.5);});
   semaines.forEach((n,s)=>{let t=n;for(let i=0;i<7;i++)[0,1].forEach(k=>{const a=avant.get(d.PersonneUID+'|'+plus(s,i)+'|'+k);if(a&&estTT(a))t+=0.5;});
    const max=ctx.ttMaxDe?ctx.ttMaxDe(d.PersonneUID,Number(s.slice(0,4))):ctx.ttMax;if(t>max)out.push({regle:'Télétravail',texte:`Télétravail : ${nb(t)} jour${t>1?'s':''} la semaine du ${quand(s+'|0').slice(0,5)}, pour ${nb(max)} au plus.`});});
   return out;
  }
  if(!type.circuit||!moi)return out;
  const avant=situation(conf),apres=situation(conf.concat({...d,Statut:'Validée'})),service=ctx.membres.filter(p=>p.ent===moi.ent);
  if(moi.agent){
   const l=cs.map(c=>({c,p:permanence(service,c,apres,ctx.seuil)})).filter(x=>x.p&&!x.p.ok&&disponible(moi.uid,x.c,avant));
   if(l.length){const bas=l.reduce((a,b)=>b.p.d<a.p.d?b:a);out.push({regle:'Permanence',texte:`Disponibilité du service : ${bas.p.d} agent${bas.p.d>1?'s':''} sur ${bas.p.n}, pour ${bas.p.min} au moins (${cite(l.map(x=>x.c))}).`});}
  }
  if(moi.encadrant){
   const chefs=service.filter(p=>p.encadrant),l=cs.filter(c=>!chefs.some(p=>disponible(p.uid,c,apres)));
   if(l.length)out.push({regle:'Encadrement',texte:`Ni chef de service ni adjoint disponible (${cite(l)}).`});
  }
  /* Le reliquat se prend jusqu'au 31 mars ; au-delà, la demande passe avec un motif de dérogation. */
  if(type.quota==='Reliquat'){const an=String(d.Debut).slice(0,4);if(String(d.Fin||d.Debut)>`${an}-03-31`)out.push({regle:'Échéance',texte:`${d.Type} : à prendre au plus tard le 31/03/${an}, sauf dérogation.`});}
  if(type.quota)[...new Set(cs.map(c=>c.slice(0,4)))].forEach(annee=>{
   const dr=ctx.droits(d.PersonneUID,Number(annee));
   /* Sans reliquat ouvert, tout jour posé à ce titre est une exception ; les autres droits non renseignés ne sont pas contrôlés. */
   const q=type.quota==='Reliquat'?Number(dr&&dr.Reliquat)||0:dr&&dr[type.quota];if(typeof q!=='number')return;
   const u=consommation(d.PersonneUID,d.Type,annee,autres),t=u.valide+u.attente+cs.filter(c=>c.startsWith(annee)).length/2;
   if(t>q)out.push({regle:'Quota',texte:`${d.Type} : ${nb(t)} jours posés en ${annee}, pour ${nb(q)} ouverts.`});
  });
  return out;
 }
 /* Chevauchement bloquant : même personne, demande active. Une absence peut recouvrir un télétravail, qu'elle neutralise. */
 function chevauche(d,absences){
  const cs=new Set(creneaux(d)),tt=estTT(d);
  return absences.find(a=>a.UID!==d.UID&&a.PersonneUID===d.PersonneUID&&active(a)&&(tt||!estTT(a))&&creneaux(a).some(c=>cs.has(c)))||null;
 }
 /* Une récurrence de télétravail se poursuit sous un congé, qui la neutralise ; seules les dates déjà en télétravail sont écartées. */
 const libres=(l,absences)=>l.filter(d=>!absences.some(a=>a.PersonneUID===d.PersonneUID&&active(a)&&estTT(a)&&creneaux(a).some(c=>creneaux(d).includes(c))));
 /* Résumé d'une récurrence : jour le plus fréquent (0 = dimanche), bornes et dates à venir. */
 function serie(l,aujourdhui){
  const t=l.filter(active).sort((a,b)=>a.Debut.localeCompare(b.Debut)),n=Array(7).fill(0);t.forEach(a=>n[new Date(utc(a.Debut)).getUTCDay()]++);
  return {dates:t,avenir:t.filter(a=>a.Fin>=aujourdhui),jour:n.indexOf(Math.max(...n)),debut:t.length?t[0].Debut:'',fin:t.length?t[t.length-1].Fin:''};
 }
 /* Disponibilité d'une personne sur une période, en jours ouvrés. Seules les absences confirmées sont décomptées ; les demandes en attente sont citées. */
 function disponibilite(uid,debut,fin,absences){
  const cs=creneaux({Debut:debut,Fin:fin}),set=new Set(cs),l=absences.filter(a=>a.PersonneUID===uid&&active(a)&&creneaux(a).some(c=>set.has(c))),sit=situation(l.filter(confirmee));
  const libre=cs.filter(c=>disponible(uid,c,sit)),dernier=cs.length?cs[cs.length-1].slice(0,10):'';
  return {ouvres:cs.length/2,dispo:libre.length/2,tt:libre.filter(c=>sit.has(uid+'|'+c)).length/2,absences:l.filter(a=>!estTT(a)).sort((a,b)=>a.Debut.localeCompare(b.Debut)),
   absentFin:!!dernier&&[0,1].every(k=>!disponible(uid,dernier+'|'+k,sit))};
 }
 /* Occurrences hebdomadaires d'une même demande, jusqu'à une date incluse. */
 function repetitions(d,jusqu){
  const l=[d];if(!jusqu)return l;
  for(let n=7;plus(d.Debut,n)<=jusqu;n+=7)l.push({...d,Debut:plus(d.Debut,n),Fin:plus(d.Fin,n)});
  return l.filter(x=>creneaux(x).length);
 }

 window.PortailCongesRegles={TYPES,enAttente,confirmee,active,estTT,paques,feries,weekend,ferie,ouvre,plus,lundi,joursDuMois,creneaux,jours,situation,disponible,permanence,consommation,anomalies,chevauche,repetitions,libres,serie,disponibilite,nb};
})();
