/* Portail BPAC · échéances d'une personne pendant une absence et fiche de passation (CdC ABS-19).
   Rappel seulement : l'absence n'est jamais bloquée. La fiche est composée à l'écran, puis copiée ou imprimée ; elle n'est pas enregistrée. */
(function(){
 'use strict';
 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state,E=()=>window.PortailEdition,P=()=>window.PortailConges;
 const LISTE_MAX=6;
 /* ---------- Logique pure ---------- */
 const pendant=(jour,debut,fin)=>!!jour&&jour>=debut&&jour<=fin;
 /* Charge d'une personne pour la période : travaux dus pendant l'absence d'abord, puis travaux en cours sans échéance dans la période. */
 function engagements(uid,debut,fin,s){
  const dus=[],encours=[];
  const pose=(jour,titre,nature,o)=>{if(pendant(jour,debut,fin))dus.push({jour,titre,nature,o});};
  s.missions.forEach(m=>{const role=m.ResponsableUID===uid?'Mission':m.collabs.includes(uid)?'Mission, en appui':'';if(!role)return;
   if(pendant(m.jour,debut,fin))dus.push({jour:m.jour,titre:m.Intitule,nature:role,o:m});else if(m.Statut!=='À engager'||(m.jour&&m.jour<debut))encours.push({jour:m.jour,titre:m.Intitule,nature:role,o:m});});
  s.projets.filter(p=>p.ResponsableUID===uid).forEach(p=>pose(p.jour,p.Titre,'Projet',p));
  s.jalons.filter(j=>j.ResponsableUID===uid).forEach(j=>pose(j.jour,j.Titre,'Jalon'));
  s.avis.filter(a=>a.DestinataireUID===uid).forEach(a=>pose(a.jour,a.Objet,'Avis à rendre'));
  s.taches.filter(t=>t.personne===uid).forEach(t=>pose(t.jour,t.titre,'Tâche'));
  const tri=(a,b)=>(a.jour||'9').localeCompare(b.jour||'9');
  return {dus:dus.sort(tri),encours:encours.sort(tri)};
 }

 /* ---------- Contexte ---------- */
 function sources(){
  const h=H(),pm=S().pm,j=v=>h.jourDe(v),ms=pm.Missions.filter(m=>!h.closed(m)),ps=pm.Projets.filter(p=>!['Terminé','Archivé'].includes(p.Statut));
  const respJalon=x=>{const o=x.MissionUID?ms.find(m=>m.UID===x.MissionUID):ps.find(p=>p.UID===x.ProjetUID);return o?o.ResponsableUID:'';};
  return {missions:ms.map(m=>({...m,jour:j(m.EcheanceCourante),collabs:h.collabs(m)})),projets:ps.map(p=>({...p,jour:j(p.DateFin)})),jalons:pm.Jalons.filter(x=>!['Atteint','Abandonné'].includes(x.Etat)).map(x=>({...x,jour:j(x.Echeance),ResponsableUID:respJalon(x)})),
   avis:(pm.Avis||[]).filter(window.PortailAvis.enAttente).map(a=>({...a,jour:j(a.Echeance)})),taches:ms.flatMap(m=>window.PortailTaches.ouvertesDe(m).map(t=>({titre:t.titre,personne:t.personne||m.ResponsableUID,jour:t.echeance||''})))};
 }
 const de=(uid,debut,fin)=>engagements(uid,debut,fin,sources());
 /* Rappel dans la demande de l'agent et dans la décision du valideur, qui ne voit que les travaux qu'il peut lire. */
 function rappel(uid,debut,fin){
  if(!debut||!fin||fin<debut)return '';
  const {dus}=de(uid,debut,fin),moi=uid===S().me.uid;if(!dus.length)return '';
  return `<details class="engagements"><summary>${H().pl(dus.length,'échéance','échéances')} pendant cette absence</summary><ul>${dus.slice(0,LISTE_MAX).map(x=>`<li>${H().dFr(x.jour)} · ${esc(x.titre)} <small>${esc(x.nature)}</small></li>`).join('')}</ul>${dus.length>LISTE_MAX?`<p class="muted">et ${dus.length-LISTE_MAX} de plus</p>`:''}<p class="muted">${moi?'La fiche de passation se prépare ensuite depuis votre demande.':'Seuls les travaux que vous pouvez lire sont comptés.'}</p></details>`;
 }
 const lignes=l=>l.map(x=>`${x.titre}${x.jour?' – échéance du '+H().dFr(x.jour):' – sans échéance'} (${x.nature.toLowerCase()})`).join('\n');
 function points(l){
  const X=window.PortailEchanges;
  return l.filter(x=>x.o).flatMap(x=>X.ouverts(x.o).map(m=>`${x.titre} : ${m.Nature.toLowerCase()} en cours${m.AttenduDe?', attendu de '+H().personne(m.AttenduDe):''} – ${m.Texte}`)).join('\n');
 }
 function preparer(a){
  const e=E(),uid=a.PersonneUID,{dus,encours}=de(uid,a.Debut,a.Fin),qui=P().membresActifs().filter(x=>x.uid!==uid).map(x=>[x.uid,H().personne(x.uid)]).sort((x,y)=>x[1].localeCompare(y[1],'fr')),bloc=points([...dus,...encours]);
  e.dlg('Fiche de passation',`<p><strong>${esc(H().personne(uid))}</strong> · absence ${esc(P().periode(a))}</p>
   ${e.field('Suivi assuré par',`<select name="Relais">${e.options(qui,'','— À préciser —')}</select>`)}
   ${e.field('À traiter pendant l’absence',e.area('Dus',lignes(dus)).replace('rows="3"','rows="4"'))}${e.field('Autres travaux en cours',e.area('EnCours',lignes(encours)).replace('rows="3"','rows="4"'))}${bloc?e.field('Points bloqués ou à arbitrer',e.area('Points',bloc)):''}
   ${e.field('Consignes et contacts utiles',e.area('Consignes',''))}<p class="muted">La fiche n’est pas enregistrée dans le portail et le motif de l’absence n’y figure pas : copiez-la ou imprimez-la.</p>`);
  $('#ed-form button[type=submit]').textContent='Afficher la fiche';
  $('#ed-form').onsubmit=ev=>{ev.preventDefault();const f=ev.target,v=n=>e.val(f,n),relais=v('Relais'),secs=[['À traiter pendant l’absence',v('Dus')||'Aucune échéance pendant cette période.'],['Autres travaux en cours',v('EnCours')],['Points bloqués ou à arbitrer',v('Points')],['Consignes et contacts utiles',v('Consignes')]].filter(x=>x[1]).map(([Titre,Contenu])=>({Titre,Contenu}));
   $('#modal').close();
   e.afficheNote({Titre:H().personne(uid)+' – absence '+P().periode(a)},secs,H().jourCourant(),relais?'suivi assuré par '+H().personne(relais):'','FICHE DE PASSATION','Fiche de passation');};
 }
 window.PortailPassation={engagements,rappel,preparer};
})();
