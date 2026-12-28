/* Portail BPAC · Travaux : charge par personne, réservée à la chefferie (tout le bureau) et aux responsables d'entité (leur service).
   Chiffres bruts tirés des missions lisibles : ni score, ni seuil, ni classement (ordre alphabétique). */
(function(){
 'use strict';
 const BUREAU='E:DGSCGC:BPAC',HORIZON_JOURS=30,JOUR=86400000;

 /* ---------- Logique pure ---------- */
 const relevant=(uid,racine)=>uid===racine||String(uid||'').startsWith(racine+':');
 /* Rôles comptés : responsable, ou collaborateur désigné. Superviser ou valider n'est pas compté. */
 const joue=(m,uid,role,collabs)=>{const resp=m.ResponsableUID===uid,col=!resp&&collabs(m).includes(uid);return role==='resp'?resp:role==='collab'?col:resp||col;};
 function compter(uid,missions,h){
  const l=missions.filter(m=>!h.closed(m)&&joue(m,uid,'',h.collabs)),resp=l.filter(m=>m.ResponsableUID===uid).length;
  return {total:l.length,resp,collab:l.length-resp,retard:l.filter(h.retard).length,proche:l.filter(h.proche).length};
 }
 /* Services triés par libellé, personnes par nom ; hors du bureau, seules les personnes chargées d'une mission figurent. */
 function groupes(personnes,entites,missions,racine,h){
  const par=new Map(),ajoute=(cle,titre,p)=>{if(!par.has(cle))par.set(cle,{titre,lignes:[]});par.get(cle).lignes.push(p);};
  personnes.forEach(p=>{
   const e=entites.find(x=>x.id===p.Entite),c=compter(p.UID,missions,h),ligne={uid:p.UID,nom:[p.Nom,p.Prenom].filter(Boolean).join(' '),fonction:p.Fonction||'',...c};
   if(e&&relevant(e.UID,racine))ajoute(e.UID,e.Libelle||e.Sigle,ligne);
   else if(racine===BUREAU&&c.total)ajoute('',"Autres services",ligne);
  });
  const fr=(a,b)=>a.localeCompare(b,'fr');
  return [...par].sort((a,b)=>(a[0]==='')-(b[0]==='')||fr(a[1].titre,b[1].titre)).map(([,g])=>({...g,lignes:g.lignes.sort((a,b)=>fr(a.nom,b.nom))}));
 }

 /* ---------- Contexte ---------- */
 const T=()=>window.PortailTravaux,H=()=>T().helpers,S=()=>T().state;
 const proche=m=>{const h=H(),e=h.toDate(m.EcheanceCourante);return !!e&&!h.closed(m)&&!h.retard(m)&&e<=new Date(h.today().getTime()+HORIZON_JOURS*JOUR);};
 const outils=()=>({closed:H().closed,retard:H().retard,collabs:H().collabs,proche});
 /* Périmètre visible : bureau entier, service du compte, ou rien. */
 function racine(){
  const o=H().meOpt();
  if(o.profil==='Chefferie')return BUREAU;
  if(o.profil!=="Responsable d'entité")return '';
  return (o.perm&&o.perm.entUid)||[...H().myEntites()][0]||'';
 }
 const visible=()=>!!racine();
 const aLeRole=(m,uid,role)=>joue(m,uid,role,H().collabs);
 const presentes=()=>(fullData.Personnes||[]).filter(p=>p.UID&&C.active(p));

 /* ---------- Affichage ---------- */
 const nombre=(l,cle,role,vue,quoi)=>l[cle]?`<button type="button" class="linklike num" data-charge="${esc(l.uid)}|${role}|${vue}" aria-label="${l[cle]} ${quoi} : ${esc(l.nom)}">${cle==='retard'?H().tag(String(l[cle]),'tag-late'):l[cle]}</button>`:'<span class="muted">0</span>';
 const ligne=l=>`<tr><td>${l.total?`<button type="button" class="linklike strong" data-charge="${esc(l.uid)}|charge|ouvertes">${esc(l.nom)}</button>`:`<span class="strong">${esc(l.nom)}</span>`}<small>${esc(l.fonction)}</small></td><td>${nombre(l,'resp','resp','ouvertes','en responsabilité')}</td><td>${nombre(l,'collab','collab','ouvertes','en collaboration')}</td><td>${nombre(l,'retard','charge','retard','en retard')}</td><td>${nombre(l,'proche','charge','proche','à échéance sous 30 jours')}</td></tr>`;
 const corps=g=>`<tbody><tr class="groupe"><th scope="rowgroup" colspan="5">${esc(g.titre)}</th></tr>${g.lignes.map(ligne).join('')}</tbody>`;
 const tableau=l=>`<section class="panel"><div class="tablewrap"><table class="rtable rows charge" aria-label="Charge par personne"><thead><tr><th>Personne</th><th>Responsable de</th><th>Collabore à</th><th>En retard</th><th>Sous 30 jours</th></tr></thead>${l.map(corps).join('')}</table></div></section>`;
 function view(){
  const r=racine(),l=groupes(presentes(),fullData.Entites||[],S().pm.Missions,r,outils());
  const portee=r===BUREAU?'':' Seules les missions que vous pouvez consulter sont comptées : celles d’autres services et les missions restreintes peuvent manquer.';
  return `<div class="charge-bar"><p class="muted charge-note">Missions ouvertes par personne. Un nombre de missions n’est pas un temps de travail.${portee}</p><div class="h3-actions"><button type="button" class="secondary" data-jalon="reattribuer">Réattribuer des travaux</button>${window.PortailDepart.bouton()}</div></div>${l.length?tableau(l):'<section class="panel"><p class="empty">Aucune personne active dans ce service.</p></section>'}`;
 }
 /* Formulaire de mission : rappel de la charge du responsable choisi, si elle est visible pour le compte. */
 function indice(select){
  if(!select||select.disabled||!visible())return;
  const s=document.createElement('small'),r=racine();s.setAttribute('aria-live','polite');select.after(s);
  const maj=()=>{const p=presentes().find(x=>x.UID===select.value),e=p&&(fullData.Entites||[]).find(x=>x.id===p.Entite),vu=p&&(r===BUREAU||(e&&relevant(e.UID,r)));
   const c=vu&&compter(p.UID,S().pm.Missions,outils());s.textContent=!c?'':c.total?H().pl(c.total,'mission ouverte','missions ouvertes')+(c.retard?', dont '+c.retard+' en retard':''):'Aucune mission ouverte';};
  select.addEventListener('change',maj);maj();
 }
 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-charge]');if(!b)return;
  const [personne,role,vue]=b.dataset.charge.split('|');
  T().reset();Object.assign(S().m,{personne,role,vue,pres:'liste'});S().sel=null;tab='missions';render();
 });

 window.PortailCharge={compter,groupes,joue,visible,aLeRole,proche,view,indice};
})();
