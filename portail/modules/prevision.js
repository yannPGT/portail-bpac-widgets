/* Portail BPAC · Planning : absences prévues à 7 ou 30 jours et jours de permanence à surveiller.
   Réservé aux valideurs : la chefferie pour le bureau, un chef de service ou son adjoint pour son service. Le type des absences n'est pas repris. */
(function(){
 'use strict';
 const R=window.PortailCongesRegles,HORIZONS=[7,30];

 /* ---------- Logique pure ---------- */
 const jours=(du,n)=>Array.from({length:n},(_,i)=>R.plus(du,i));
 /* Demi-journée la plus défavorable du jour ; null si la permanence est sans objet ou respectée. */
 function manque(l,j,sit,seuil){
  const p=[0,1].map(k=>R.permanence(l,j+'|'+k,sit,seuil));if(!p[0])return null;
  const d=Math.min(p[0].d,p[1].d),sans=p.some(x=>!x.encadrement);
  return d>=p[0].min&&!sans?null:{d,n:p[0].n,min:p[0].min,sans};
 }
 /* Pour un service : personnes absentes, puis jours sous le minimum. « attente » distingue un manque qui n'apparaîtrait
    que si les demandes en attente étaient acceptées. Les jours ouvrés consécutifs de même situation sont réunis. */
 function prevoir({membres,absences,du,n,seuil}){
  const l=jours(du,n).filter(R.ouvre),au=R.plus(du,n-1),uids=new Set(membres.map(p=>p.uid)),utiles=absences.filter(a=>uids.has(a.PersonneUID)&&(R.confirmee(a)||R.enAttente(a))&&a.Debut<=au&&a.Fin>=du);
  const conf=utiles.filter(R.confirmee),sitConf=R.situation(conf),sitTout=R.situation(utiles),tensions=[];
  l.forEach((j,i)=>{
   const sur=manque(membres,j,sitConf,seuil),m=sur||manque(membres,j,sitTout,seuil);if(!m)return;
   const x={du:j,au:j,...m,attente:!sur},prec=tensions[tensions.length-1];
   if(prec&&prec.au===l[i-1]&&['d','sans','attente'].every(k=>prec[k]===x[k]))prec.au=j;else tensions.push(x);
  });
  const absents=membres.map(p=>({...p,l:utiles.filter(a=>a.PersonneUID===p.uid&&!R.estTT(a)&&R.creneaux(a).some(c=>c.slice(0,10)>=du&&c.slice(0,10)<=au)).sort((a,b)=>a.Debut.localeCompare(b.Debut))})).filter(p=>p.l.length);
  return {absents,tensions};
 }

 /* ---------- Affichage ---------- */
 const H=()=>window.PortailTravaux.helpers;
 let horizon=HORIZONS[0];
 const dates=t=>t.du===t.au?H().dFr(t.du):`du ${H().dFr(t.du)} au ${H().dFr(t.au)}`;
 const cause=t=>[t.d<t.min?`${H().pl(t.d,'agent disponible','agents disponibles')} sur ${t.n}, minimum ${t.min}`:'',t.sans?'ni chef ni adjoint disponible':''].filter(Boolean).join(' ; ');
 const service=g=>`<section class="prev-s"><h4>${esc(g.titre)}</h4>
  ${g.tensions.length?`<ul class="alertes">${g.tensions.map(t=>`<li><strong>${dates(t)}</strong> : ${cause(t)}${t.attente?', si les demandes en attente sont acceptées':''}</li>`).join('')}</ul>`:''}
  ${g.absents.length?`<ul class="plist">${g.absents.map(p=>`<li><strong>${esc(p.nom)}</strong> ${p.l.map(a=>esc(window.PortailConges.periode(a))+(R.enAttente(a)?' (en attente)':'')).join(', ')}</li>`).join('')}</ul>`:''}</section>`;
 /* groupes : [{titre, l : membres}] déjà limités au périmètre du compte. */
 function panel(groupes,absences,seuil,aujourdhui){
  const r=groupes.map(g=>({titre:g.titre,...prevoir({membres:g.l,absences,du:aujourdhui,n:horizon,seuil})})),utiles=r.filter(g=>g.absents.length||g.tensions.length),na=r.reduce((n,g)=>n+g.absents.length,0),nt=r.filter(g=>g.tensions.length).length;
  return `<section class="panel prevision"><h3><span>Absences prévues</span><span class="seg seg-vue" role="group" aria-label="Horizon">${HORIZONS.map(n=>`<button type="button" data-prevision="${n}" aria-pressed="${n===horizon}">${n} jours</button>`).join('')}</span></h3>
   <p class="resume" role="status">Jusqu’au ${H().dFr(R.plus(aujourdhui,horizon-1))} : ${na?H().pl(na,'personne absente','personnes absentes'):'aucune absence'}${nt?` · permanence à surveiller dans ${H().pl(nt,'service','services')}`:''}</p>
   ${utiles.length?`<div class="prev-l">${utiles.map(service).join('')}</div>`:''}</section>`;
 }
 if(typeof document!=='undefined')document.addEventListener('click',ev=>{const b=ev.target.closest('[data-prevision]');if(!b)return;horizon=Number(b.dataset.prevision);render();const n=document.querySelector(`[data-prevision="${horizon}"]`);if(n)n.focus({preventScroll:true});});
 window.PortailPrevision={prevoir,panel};
})();
