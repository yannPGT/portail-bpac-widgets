/* Portail BPAC · Disponibilité des personnes lors de l'affectation d'un travail (CdC ABS-19 et ABS-20).
   Information seulement : l'affectation n'est jamais bloquée. Le motif d'une absence n'apparaît que si le compte peut le lire. */
(function(){
 'use strict';
 const R=window.PortailCongesRegles,HORIZON=30;
 const T=()=>window.PortailTravaux,H=()=>T().helpers,P=()=>window.PortailConges;
 const isoDay=v=>v===null||v===undefined||v===''?'':typeof v==='number'?new Date(v*1000).toISOString().slice(0,10):String(v).slice(0,10);
 const aujourdhui=()=>H().today().toLocaleDateString('fr-CA'),jours=n=>R.nb(n)+(n>1?' jours':' jour');
 const nature=a=>P().lisible(a)&&a.Type?a.Type:['Mission extérieure','Formation'].includes(a.Affichage)?a.Affichage:'Absence';
 const ligne=a=>`${esc(nature(a))} ${a.Debut===a.Fin?'le ':''}${esc(P().periode(a))}${R.enAttente(a)?' (en attente de validation)':''}`;
 /* Un compte extérieur au bureau ne lit que ses propres absences : ne rien affirmer pour les autres. */
 const lisibles=()=>{const o=H().meOpt();return P().disponible()&&(!o.perm||!!o.perm.circuit);};

 /* Période utile : de ce jour (ou du début prévu) à l'échéance ; à défaut d'échéance, les 30 prochains jours. */
 function periode(debut,fin,jour){
  const d=debut&&debut>jour?debut:jour;
  if(fin&&fin<d)return null;
  return {debut:d,fin:fin||R.plus(d,HORIZON),ouverte:!fin};
 }
 /* Une demande en attente n'est citée qu'à la personne concernée et à ses valideurs. */
 const calcule=(uid,p,l)=>R.disponibilite(uid,p.debut,p.fin,l.filter(a=>R.confirmee(a)||P().lisible(a)));

 function resume(uid,p,l){
  const d=calcule(uid,p,l);
  if(!d.ouvres)return '<p>Aucun jour ouvré sur cette période.</p>';
  const quand=p.ouverte?`du ${H().dFr(p.debut)} au ${H().dFr(p.fin)}, faute d’échéance`:`du ${H().dFr(p.debut)} au ${H().dFr(p.fin)}`;
  return `<p><strong>${d.dispo===d.ouvres?'Disponible sur toute la période':d.dispo?`Disponible ${R.nb(d.dispo)} jour${d.dispo>1?'s':''} sur ${R.nb(d.ouvres)}`:'Indisponible sur toute la période'}</strong>${d.absentFin&&!p.ouverte?' '+H().tag('Absence à l’échéance','tag-wait'):''}</p>
   <p class="muted">Jours ouvrés ${quand}${d.tt?` · dont ${jours(d.tt)} en télétravail`:''}</p>${d.absences.length?`<ul>${d.absences.map(a=>`<li>${ligne(a)}</li>`).join('')}</ul>`:''}`;
 }
 /* Collègues du service pilote, du plus au moins disponible, puis par nom. */
 function collegues(uid,service,p,l,choix){
  return P().membresActifs().filter(x=>x.ent===service&&x.uid!==uid&&choix.has(x.uid)).map(x=>({...x,d:calcule(x.uid,p,l)})).sort((a,b)=>b.d.dispo-a.d.dispo||a.nom.localeCompare(b.nom,'fr'));
 }
 /* o : noms des champs personne, debut, fin et service, ou periode et service fixes. */
 function formulaire(f,o){
  const s=f.elements[o.personne];if(!s||!lisibles())return;
  const zone=document.createElement('div');zone.className='dispo-p';zone.innerHTML='<div aria-live="polite"></div><details><summary>Comparer avec le service</summary><ul class="agents"></ul></details>';
  (s.closest('.ed-grid')||s.closest('label')).after(zone);
  const [bilan,plus]=zone.children,liste=plus.querySelector('ul'),v=n=>f.elements[n]?f.elements[n].value:'';
  const maj=()=>{
   const uid=s.value,p=o.periode?periode(o.periode[0],o.periode[1],aujourdhui()):periode(v(o.debut),v(o.fin),aujourdhui()),service=o.periode?o.service:v(o.service);
   zone.hidden=!p||(!uid&&!service);if(zone.hidden)return;
   const l=P().absences(),suivie=P().membresActifs().some(x=>x.uid===uid);
   const html=!uid?'<p class="muted">Choisissez une personne pour voir sa disponibilité.</p>':suivie?resume(uid,p,l):'<p class="muted">Disponibilité non suivie : cette personne n’appartient pas au bureau.</p>';
   if(bilan.innerHTML!==html)bilan.innerHTML=html;
   const c=s.disabled?[]:collegues(uid,service,p,l,new Set([...s.options].map(x=>x.value)));plus.hidden=!c.length;
   liste.innerHTML=c.map(x=>`<li><span>${esc(H().personne(x.uid))}<small>${x.d.ouvres?`${R.nb(x.d.dispo)} sur ${jours(x.d.ouvres)}`:'Aucun jour ouvré'}${x.d.absentFin&&!p.ouverte?' · absence à l’échéance':''}</small></span><button type="button" class="secondary btn-s" data-dispo="${esc(x.uid)}" aria-label="Choisir ${esc(H().personne(x.uid))}">Choisir</button></li>`).join('');
  };
  liste.addEventListener('click',ev=>{const b=ev.target.closest('[data-dispo]');if(!b)return;s.value=b.dataset.dispo;['input','change'].forEach(t=>s.dispatchEvent(new Event(t,{bubbles:true})));s.focus();});
  f.addEventListener('input',maj);maj();
 }
 /* Fiche d'une mission : absences à venir des personnes affectées, jusqu'à l'échéance. */
 function fiche(uids,debut,fin){
  const p=isoDay(fin)&&lisibles()&&periode(isoDay(debut),isoDay(fin),aujourdhui());if(!p)return '';
  const l=P().absences();
  return [...new Set(uids.filter(Boolean))].map(u=>({u,d:calcule(u,p,l)})).filter(x=>x.d.absences.length).map(({u,d})=>`${esc(H().personne(u))}${d.absentFin?' '+H().tag('Absence à l’échéance','tag-wait'):''}<small>${d.absences.map(ligne).join('<br>')}</small>`).join('');
 }
 window.PortailDisponibilite={formulaire,fiche,periode};
})();
