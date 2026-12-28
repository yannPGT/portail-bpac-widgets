/* Portail BPAC · coque : trois rubriques (Accueil, Travaux, Annuaire). Chaîne les rendus antérieurs :
   les onglets historiques (directory, organisation, updates) deviennent des sous-rubriques de l'Annuaire. */
(function(){
 'use strict';
 const SECTION={home:'home',projets:'travaux',missions:'travaux',charge:'travaux',decisions:'travaux',documents:'travaux',apps:'apps',plan:'plan',planning:'planning',equipe:'planning',mafiche:'planning',directory:'annuaire',organisation:'annuaire',updates:'annuaire'};
 const SUB=[['directory','Annuaire'],['organisation','Organisation'],['updates','Actualisation']];
 const gere=()=>window.PortailTravaux.helpers.gereAnnuaire();
 /* Écriture dans l'annuaire réservée à ses gestionnaires ; Grist applique la même règle. */
 const entiteBase=canEditEntity,ecritBase=canEdit;
 canEditEntity=function(e){return gere()&&entiteBase(e);};
 canEdit=function(table,id,fields){return (gere()||table==='Historique')&&ecritBase(table,id,fields);};
 const previousRender=render;
 render=function(){
  const nat=typeof isNational==='function'&&isNational();
  if((tab==='organisation'&&!nat)||(tab==='updates'&&!gere()))tab='directory';
  const sec=SECTION[tab]||'home';
  document.querySelectorAll('[data-section]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.section===sec)));
  $('#my-territory').hidden=sec!=='annuaire';$('#rechercher').hidden=!window.PortailTravaux.state.ready;
  $('#notice').hidden=true;
  $('#mode').textContent=live?'Connecté':'Démonstration';
  if(sec==='home'){window.PortailDashboard.view();return;}
  if(sec==='planning'){window.PortailPersonnel.view();return;}
  if(sec==='apps'){window.PortailApplications.view();return;}
  if(sec==='plan'){window.PortailPlan.view();return;}
  if(sec==='travaux'){window.PortailTravaux.travauxView();return;}
  previousRender();
  $('#mode').textContent=live?'Connecté':'Démonstration';
  annuaire();
 };
 /* Annuaire : même en-tête que Travaux (titre, rubriques, action). Rejoué à chaque recherche, car la liste se redessine. */
 function annuaire(){
  const v=$('#view'),nat=typeof isNational==='function'&&isNational();
  if(!gere())v.querySelectorAll('[data-confirm],[data-edit],[data-add],[data-orgedit],#review-phone-corrections').forEach(b=>b.remove());
  if(SECTION[tab]!=='annuaire'||v.querySelector('.annu-head'))return;
  const mail=$('#bulk-generic-mail'),tel=$('#review-phone-corrections'),h=v.querySelector('h2'),blocs=[mail,tel].filter(Boolean).map(b=>b.parentElement);
  if(h)h.remove();
  const bar=document.createElement('div');bar.className='page-head annu-head';
  bar.innerHTML=`<h2>Annuaire</h2><div class="seg" role="group" aria-label="Rubriques de l’annuaire">${SUB.filter(([k])=>k==='organisation'?nat:k!=='updates'||gere()).map(([k,t])=>`<button type="button" data-sub="${k}" aria-pressed="${tab===k}">${t}</button>`).join('')}</div>`;
  if(mail||tel){
   const d=document.createElement('div');d.className='h3-actions push';
   if(mail){mail.textContent='Courriel groupé';mail.className='secondary';d.append(mail);}
   if(tel){tel.textContent='Corriger les téléphones';tel.className='';const m=document.createElement('details');m.className='menu';m.innerHTML='<summary aria-label="Autres actions de l’annuaire">⋯</summary><div></div>';m.lastChild.append(tel);d.append(m);}
   bar.append(d);
  }
  blocs.forEach(x=>x.remove());v.prepend(bar);
  const scope=v.querySelector('.scopebar');if(scope){if(live)scope.remove();else v.append(scope);}
  if(tab==='updates')[...v.querySelectorAll('.panel button:not(.secondary):not(.linklike)')].slice(1).forEach(b=>b.classList.add('secondary'));
  /* Actualisation : réglages et historique, consultés rarement, sont repliés en bas de page. */
  if(tab==='updates')[...v.querySelectorAll('.panel>h3')].filter(t=>/^(Paramètres|Historique)/.test(t.textContent)).forEach(t=>{const pan=t.parentElement,d=document.createElement('details'),r=document.createElement('summary');d.className='panel repli';r.textContent=t.textContent;t.remove();d.append(r,...pan.childNodes);pan.remove();v.append(d);});
  bar.querySelectorAll('[data-sub]').forEach(b=>b.onclick=()=>{tab=b.dataset.sub;render();});
  const l=v.querySelector('.territories'),c=l&&l.querySelector('.current');if(c)l.scrollTop=c.offsetTop-l.offsetTop-l.clientHeight/2+c.offsetHeight/2;
 }
 const listeAnnuaire=directory;directory=function(){listeAnnuaire();annuaire();};
 /* Tableaux adaptatifs : sous 600 px, chaque ligne devient une carte ; étiquettes tirées des en-têtes. */
 function adaptTables(){document.querySelectorAll('#view .tablewrap table:not(.pa-table), #view table.rtable').forEach(t=>{t.classList.add('rtable');const h=[...t.querySelectorAll('thead th')].map(x=>x.textContent.trim());t.querySelectorAll('tbody tr').forEach(r=>[...r.children].forEach((c,i)=>{if(h[i]&&!c.dataset.label)c.dataset.label=h[i];}));if(!t.getAttribute('aria-label')&&!t.querySelector('caption')){const t3=t.closest('section')?.querySelector('h2,h3');if(t3)t.setAttribute('aria-label',t3.textContent.trim());}});}
 const finalRender=render;render=function(){finalRender();window.PortailAlertes.maj();if(tab!=='plan'&&tab!=='apps')adaptTables();$('[data-section=planning]').hidden=live&&!window.PortailPersonnel.disponible();};
 /* Navigation : retour à l'écran d'origine, à la même hauteur ; un nouvel écran s'ouvre en haut de page. */
 const nav={pile:[],vue:null,retour:null};
 const S=()=>window.PortailTravaux.state,cle=v=>v.tab+(v.sel?v.sel.t+v.sel.id:'');
 const NOMS={home:'Accueil',plan:'Plan d’action',planning:'Planning',equipe:'Équipe',mafiche:'Ma fiche',projets:'Projets',missions:'Missions',charge:'Charge',decisions:'Décisions',documents:'Documents'};
 window.PortailNav={
  label(){const v=nav.pile[nav.pile.length-1];if(!v)return tab==='projets'?'Projets':'Missions';if(!v.sel)return NOMS[v.tab]||'Retour';const l=S().pm[v.sel.t==='P'?'Projets':'Missions'].find(x=>x.id===v.sel.id);return l?(l.Titre||l.Intitule):'Retour';},
  back(){const v=nav.pile.pop();nav.retour=v?v.y:0;if(v){tab=v.tab;S().sel=v.sel;}else S().sel=null;render();}
 };
 const affiche=render;render=function(){
  const v={tab,sel:S().sel&&{...S().sel}},avant=nav.vue,change=!avant||cle(avant)!==cle(v);
  if(change&&nav.retour===null){if(!v.sel)nav.pile=[];else if(avant)nav.pile.push({...avant,y:window.scrollY});}
  nav.vue=v;affiche();
  if(change)window.scrollTo(0,nav.retour||0);nav.retour=null;
  document.querySelector('nav.main [aria-selected=true]')?.scrollIntoView({block:'nearest',inline:'center'});
 };
 /* Ligne de tableau entièrement cliquable ; menus refermés au clic extérieur ou par Échap. */
 document.addEventListener('click',ev=>{
  document.querySelectorAll('details.menu[open]').forEach(d=>{if(!d.contains(ev.target)||ev.target.closest('.menu>div'))d.open=false;});
  const ligne=ev.target.closest('table.rows tbody tr');
  if(ligne&&!ev.target.closest('button,a,summary')&&!String(getSelection())){const b=ligne.querySelector('td:first-child .linklike');if(b)b.click();}
 });
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape')document.querySelectorAll('details.menu[open]').forEach(d=>{d.open=false;d.querySelector('summary').focus();});});
 /* Message de confirmation : s'efface seul, plus lentement lorsqu'il signale un refus. */
 let minuteur;new MutationObserver(()=>{const m=$('#message');clearTimeout(minuteur);if(m.textContent)minuteur=setTimeout(()=>{m.textContent='';},/refus|impossible|erreur|non créée/i.test(m.textContent)?15000:5000);}).observe($('#message'),{childList:true});
 /* Annuaire, fenêtres et messages : « 2 adresse(s) » s'accorde avec le nombre qui précède. */
 const accorde=t=>t.replace(/(\d+)((?:[^\d.;,·()]*\(s\))+)/g,(_,n,mots)=>n+mots.replace(/\(s\)/g,Number(n)>1?'s':''));
 function accorder(racine){const w=document.createTreeWalker(racine,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode;if(n.data.includes('(s)')){const t=accorde(n.data);if(t!==n.data)n.data=t;}}}
 const obs=new MutationObserver(l=>l.forEach(m=>{if(m.target.id!=='view'||SECTION[tab]==='annuaire')accorder(m.target);}));
 ['view','dialog-title','dialog-body','message'].forEach(id=>{const el=document.getElementById(id);if(el)obs.observe(el,{childList:true,subtree:true});});
 /* Retour sur la page après une absence : les données sont relues, sauf pendant une saisie. L'heure de lecture reste consultable. */
 const PEREMPTION=5*60000;let relit=false;
 const heure=()=>{const l=S().luLe,p=$('#lu-le');if(p)p.textContent=l?'Données lues à '+l.toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}):'';};
 const occupe=()=>!!document.querySelector('dialog[open]')||relit||/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||'');
 async function rafraichir(){
  if(!live||document.hidden||occupe()||!S().luLe||Date.now()-S().luLe.getTime()<PEREMPTION)return;
  relit=true;try{await load();if(!$('#modal').open)render();}catch(e){say('Actualisation automatique impossible : '+(e.message||e));}finally{relit=false;}
 }
 document.addEventListener('visibilitychange',rafraichir);window.addEventListener('focus',rafraichir);
 const avecHeure=render;render=function(){avecHeure();heure();};
 document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{const s=b.dataset.section;window.PortailPersonnel.fermer();if(SECTION[tab]!==s){tab=s==='home'?'home':s==='travaux'?'missions':s==='plan'?'plan':s==='planning'?'planning':s==='apps'?'apps':'directory';}window.PortailTravaux.state.sel=null;render();});
 render();
})();
