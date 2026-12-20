/* Portail BPAC · coque : trois rubriques (Accueil, Travaux, Annuaire). Chaîne les rendus antérieurs :
   les onglets historiques (directory, organisation, updates) deviennent des sous-rubriques de l'Annuaire. */
(function(){
 'use strict';
 const SECTION={home:'home',projets:'travaux',missions:'travaux',apps:'apps',directory:'annuaire',organisation:'annuaire',updates:'annuaire'};
 const SUB=[['directory','Annuaire'],['organisation','Organisation'],['updates','Actualisation']];
 const previousRender=render;
 render=function(){
  const nat=typeof isNational==='function'&&isNational();
  if(tab==='organisation'&&!nat)tab='directory';
  const sec=SECTION[tab]||'home';
  document.querySelectorAll('[data-section]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.section===sec)));
  $('#my-territory').hidden=sec!=='annuaire';
  const notice=$('#notice');notice.hidden=sec!=='annuaire';
  $('#mode').textContent=live?'Grist · connecté':'Démonstration · données fictives';
  if(sec==='home'){window.PortailDashboard.view();return;}
  if(sec==='apps'){$('#view').innerHTML=`<div class="page-head"><div><h2>Applications du service</h2><p>Accès aux outils et applications du BPAC.</p></div></div><section class="panel"><p class="empty">Aucune application référencée pour l’instant. Cette rubrique sera construite avec le service.</p></section>`;return;}
  if(sec==='travaux'){window.PortailTravaux.travauxView();return;}
  previousRender();
  $('#mode').textContent=live?'Grist · connecté':'Démonstration · données fictives';
  $('#view').insertAdjacentHTML('afterbegin',`<nav class="sub" aria-label="Rubriques de l’annuaire">${SUB.filter(([k])=>k!=='organisation'||nat).map(([k,t])=>`<button type="button" role="tab" data-sub="${k}" aria-selected="${tab===k}">${t}</button>`).join('')}</nav>`);
  document.querySelectorAll('[data-sub]').forEach(b=>b.onclick=()=>{tab=b.dataset.sub;render();});
 };
 document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{const s=b.dataset.section;if(SECTION[tab]!==s){tab=s==='home'?'home':s==='travaux'?'projets':s==='apps'?'apps':'directory';}window.PortailTravaux.state.sel=null;render();});
 render();
})();
