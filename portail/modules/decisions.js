/* Portail BPAC · Travaux : relevé des décisions consignées et des arbitrages rendus, toutes missions et tous projets confondus.
   Lecture seule : chaque décision s'enregistre sur la fiche du travail concerné. La liste se limite aux échanges que Grist laisse lire au compte. */
(function(){
 'use strict';
 const FILTRES={q:'',service:'',du:'',au:''};

 /* ---------- Logique pure ---------- */
 /* Un arbitrage sans réponse est en attente ou retiré : il ne constitue pas une décision. */
 function releve(messages,cible,jour){
  return messages.filter(m=>m.Nature==='Décision'||(m.Nature==='Arbitrage'&&m.ClosLe&&m.Reponse)).map(m=>{
   const arbitrage=m.Nature==='Arbitrage',le=arbitrage?m.ClosLe:m.CreeLe;
   return {id:m.id,arbitrage,le,jour:jour(le),texte:arbitrage?m.Reponse:m.Texte,question:arbitrage?m.Texte:'',par:arbitrage?m.ClosParUID:m.AuteurUID,o:cible(m)};
  }).filter(d=>d.o).sort((a,b)=>String(b.le).localeCompare(String(a.le))||b.id-a.id);
 }
 const filtrer=(l,f,norme,texte)=>{const mots=norme(f.q||'').split(/\s+/).filter(Boolean);
  return l.filter(d=>(!f.service||d.o.EntitePiloteUID===f.service)&&(!f.du||d.jour>=f.du)&&(!f.au||d.jour<=f.au)&&(!mots.length||(t=>mots.every(x=>t.includes(x)))(norme(texte(d)))));};

 /* ---------- Contexte ---------- */
 const H=()=>window.PortailTravaux.helpers,X=()=>window.PortailEchanges;
 const f={...FILTRES};
 const visible=()=>X().active();
 const toutes=()=>visible()?releve(X().messages(),X().cible,v=>H().jourDe(v)):[];
 const titre=o=>o.Intitule||o.Titre;
 const filtrees=()=>filtrer(toutes(),f,C.norm,d=>[d.texte,d.question,titre(d.o),H().personne(d.par),H().entite(d.o.EntitePiloteUID)].join(' '));

 /* ---------- Affichage ---------- */
 const lien=o=>`<button type="button" class="linklike" data-pm-${o.Titre===undefined?'mission':'projet'}="${o.id}">${esc(titre(o))}</button>`;
 const ligne=d=>`<tr><td><p class="pre">${esc(d.texte)}</p>${d.question?`<small class="pre">Point tranché : ${esc(d.question)}</small>`:''}</td><td>${lien(d.o)}<small>${esc(H().entite(d.o.EntitePiloteUID))}</small></td><td>${H().dFr(d.jour)}</td><td>${esc(H().personne(d.par))}<small>${d.arbitrage?'Arbitrage rendu':'Décision consignée'}</small></td></tr>`;
 function view(){
  const l=toutes(),r=filtrees(),actif=Object.keys(FILTRES).some(k=>f[k]),services=[...new Set(l.map(d=>d.o.EntitePiloteUID).filter(Boolean))].map(u=>[u,H().entite(u)]).sort((a,b)=>a[1].localeCompare(b[1],'fr'));
  const effacer=c=>`<button type="button" class="${c}" data-decision-reset>Réinitialiser les filtres</button>`;
  return `<div class="bar"><input id="df-q" type="search" aria-label="Rechercher une décision" placeholder="Rechercher une décision…" value="${esc(f.q)}">${r.length?H().menu([window.PortailExports.bouton('decisions','Exporter le relevé (tableur)')],'Exporter le relevé'):''}</div>
  <div class="filters"><select id="df-service" aria-label="Service pilote"><option value="">Tous les services</option>${services.map(([u,n])=>`<option value="${esc(u)}" ${u===f.service?'selected':''}>${esc(n)}</option>`).join('')}</select><span class="plus"><label class="periode">Du <input type="date" id="df-du" value="${esc(f.du)}"></label> <label class="periode">au <input type="date" id="df-au" value="${esc(f.au)}"></label></span></div>
  <p class="resume" role="status">${r.length?H().pl(r.length,'décision','décisions')+(actif?' · '+effacer('linklike'):''):''}</p>
  <section class="panel">${r.length?`<div class="tablewrap"><table class="rtable decisions"><thead><tr><th>Décision</th><th>Travail</th><th>Date</th><th>Par</th></tr></thead><tbody>${r.map(ligne).join('')}</tbody></table></div>`:`<div class="vide"><p>${actif?'Aucun résultat pour ces filtres.':'Aucune décision pour l’instant. Une décision se consigne depuis la fiche d’une mission ou d’un projet, menu « ⋯ » du bloc « Échanges ».'}</p>${actif?effacer('secondary'):''}</div>`}</section>`;
 }
 function reset(){Object.assign(f,FILTRES);}
 function bind(){
  const q=$('#df-q');if(!q)return;
  q.oninput=()=>{f.q=q.value;render();const n=$('#df-q');n.focus();n.setSelectionRange(n.value.length,n.value.length);};
  ['service','du','au'].forEach(k=>{const e=$('#df-'+k);e.onchange=()=>{f[k]=e.value;render();$('#df-'+k).focus({preventScroll:true});};});
  document.querySelectorAll('[data-decision-reset]').forEach(b=>b.onclick=()=>{reset();render();$('#df-q').focus();});
 }
 window.PortailDecisions={releve,filtrer,visible,nombre:()=>toutes().length,filtrees,view,bind,reset};
})();
