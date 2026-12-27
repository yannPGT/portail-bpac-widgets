/* Portail BPAC · point de situation d'une personne, d'un service ou du bureau sur une période (par défaut, sept jours).
   Le texte est composé à partir des données lisibles, puis relu, complété, copié ou imprimé ; il n'est pas enregistré. */
(function(){
 'use strict';
 const JOURS=7,RESERVEES=['Restreint','Chefferie'];
 const plus=(j,n)=>new Date(Date.parse(j+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 /* ---------- Logique pure ----------
    s : missions {titre, qui, jour (échéance), cloture, cree, retard, clos, reservee}, projets et jalons {titre, jour, atteint}, messages {nature, titre, texte, jour, attendu, ouvert, reponse, closJour}, absences {qui, texte, debut, fin}. */
 function sections(s,du,au){
  const dans=(j,a,b)=>!!j&&j>=a&&j<=b,suite=plus(au,1),fin=plus(au,JOURS),f=j=>j.split('-').reverse().slice(0,2).join('/'),par=(a,b)=>String(a.jour||'9').localeCompare(String(b.jour||'9')),avec=x=>x.titre+(x.qui?' ('+x.qui+')':'');
  const ouvertes=s.missions.filter(m=>!m.clos),bloc=(titre,l)=>({titre,l});
  return [
   bloc('Réalisé',[...s.missions.filter(m=>dans(m.cloture,du,au)).map(m=>avec(m)+(m.resultat?' : '+m.resultat:'')),...s.jalons.filter(j=>j.atteint&&dans(j.jour,du,au)).map(j=>'Jalon atteint : '+j.titre)]),
   bloc('Travaux engagés',s.missions.filter(m=>!m.clos&&dans(m.cree,du,au)).map(m=>avec(m)+(m.jour?', échéance le '+f(m.jour):''))),
   bloc('En retard',ouvertes.filter(m=>m.retard).sort(par).map(m=>avec(m)+', attendu le '+f(m.jour))),
   bloc('À venir',[...ouvertes.filter(m=>!m.retard&&dans(m.jour,au,fin)),...s.projets.filter(p=>dans(p.jour,au,fin)),...s.jalons.filter(j=>!j.atteint&&dans(j.jour,au,fin)).map(j=>({...j,titre:'Jalon : '+j.titre}))].sort(par).map(x=>f(x.jour)+' : '+avec(x))),
   bloc('Blocages et arbitrages attendus',s.messages.filter(m=>m.ouvert).map(m=>`${m.titre} : ${m.texte}${m.attendu?' (attendu de '+m.attendu+')':''}`)),
   bloc('Décisions',s.messages.filter(m=>(m.nature==='Décision'&&dans(m.jour,du,au))||(m.nature==='Arbitrage'&&m.reponse&&dans(m.closJour,du,au))).map(m=>m.titre+' : '+(m.reponse||m.texte))),
   bloc('Absences prévues',s.absences.filter(a=>a.debut<=fin&&a.fin>=suite).sort((a,b)=>a.debut.localeCompare(b.debut)).map(a=>a.qui+' : '+a.texte))
  ].filter(x=>x.l.length);
 }

 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state,E=()=>window.PortailEdition,BUREAU='E:DGSCGC:BPAC';
 function sources(p,reservees){
  const h=H(),pm=S().pm,j=h.jourDe,D=window.PortailDashboard,dM=D.dansM(p),dP=D.dansP(p),permis=o=>reservees||!RESERVEES.includes(o.Visibilite);
  const tousM=pm.Missions.filter(dM),tousP=pm.Projets.filter(dP),ms=tousM.filter(permis),ps=tousP.filter(permis),mu=new Map(ms.map(m=>[m.UID,m])),pu=new Map(ps.map(x=>[x.UID,x])),cible=x=>x.MissionUID?mu.get(x.MissionUID):pu.get(x.ProjetUID),ligne=x=>String(x||'').replace(/\s+/g,' ').trim();
  const services=p==='tous'?null:h.myEntites();
  return {ecartes:tousM.length+tousP.length-ms.length-ps.length,
   missions:ms.filter(m=>m.Statut!=='Annulée').map(m=>({titre:m.Intitule,qui:p==='moi'&&m.ResponsableUID===S().me.uid?'':h.personne(m.ResponsableUID),jour:j(m.EcheanceCourante),cloture:window.PortailSuivi.jourCloture(m,pm.Historique),cree:j(m.CreeLe),retard:h.retard(m),clos:h.closed(m),resultat:ligne(m.Resultat)})),
   projets:ps.filter(x=>x.Statut==='En cours').map(x=>({titre:'Fin du projet '+x.Titre,qui:h.personne(x.ResponsableUID),jour:j(x.DateFin)})),
   jalons:pm.Jalons.filter(x=>cible(x)&&x.Etat!=='Abandonné').map(x=>({titre:x.Titre,jour:j(x.Echeance),atteint:x.Etat==='Atteint'})),
   messages:(pm.Messages||[]).filter(cible).map(m=>({nature:m.Nature,titre:cible(m).Intitule||cible(m).Titre,texte:ligne(m.Texte),jour:j(m.CreeLe),attendu:m.AttenduDe?h.personne(m.AttenduDe):'',ouvert:window.PortailEchanges.ouverts(cible(m)).some(x=>x.id===m.id),reponse:m.ClosParUID===m.AttenduDe?ligne(m.Reponse):'',closJour:j(m.ClosLe)})),
   absences:p==='moi'?[]:window.PortailConges.confirmees().filter(a=>!services||services.has(a.ent)).map(a=>({qui:h.personne(a.PersonneUID),texte:window.PortailConges.periode(a),debut:a.Debut,fin:a.Fin}))};
 }
 function preparer(){
  const e=E(),D=window.PortailDashboard,au=H().jourCourant(),l=D.perimetres();
  e.dlg('Point de situation',`<div class="ed-grid">${e.field('Périmètre',`<select name="P">${e.options(l,D.perimetre())}</select>`)}<span></span>${e.field('Du',`<input type="date" name="Du" value="${plus(au,1-JOURS)}">`)}${e.field('Au',`<input type="date" name="Au" value="${au}">`)}</div>
   <label class="coche"><input type="checkbox" name="R"><span>Inclure les travaux à accès restreint</span></label><p class="muted" id="sit-n" role="status"></p>
   ${e.field('Points d’attention à ajouter',e.area('Note',''))}<p class="muted">Le texte reprend les travaux que vous pouvez lire. Vérifiez-le avant diffusion.</p>`);
  const f=$('#ed-form');f.querySelector('[type=submit]').textContent='Afficher le point';
  const maj=()=>{const n=sources(f.elements.P.value,f.elements.R.checked).ecartes;$('#sit-n').textContent=n?H().pl(n,'travail à accès restreint est écarté.','travaux à accès restreint sont écartés.'):'';};
  f.addEventListener('change',maj);maj();
  f.onsubmit=ev=>{ev.preventDefault();const du=e.val(f,'Du'),fin=e.val(f,'Au'),p=e.val(f,'P');e.err('');
   if(!du||!fin||fin<du)return e.err('Indiquez une période valide.');
   const s=sections(sources(p,f.elements.R.checked),du,fin).map(x=>({Titre:x.titre,Contenu:x.l.map(y=>'– '+y).join('\n')})),note=e.val(f,'Note');if(note)s.push({Titre:'Points d’attention',Contenu:note});
   if(!s.length)s.push({Titre:'Situation',Contenu:'Aucun élément à signaler sur la période.'});
   const ent=p==='service'?[...H().myEntites()][0]:'',nom=p==='moi'?H().personne(S().me.uid):p==='tous'?'Bureau':((fullData.Entites||[]).find(x=>x.UID===ent)||{}).Libelle||'Service';
   $('#modal').close();e.afficheNote({Titre:`${nom} – du ${H().dFr(du)} au ${H().dFr(fin)}`},s,H().jourCourant(),'','POINT DE SITUATION','Point de situation');};
 }
 if(typeof document!=='undefined')document.addEventListener('click',ev=>{if(ev.target.closest('[data-situation]'))preparer();});
 window.PortailSituation={sections,plus};
})();
