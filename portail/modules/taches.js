/* Portail BPAC · Travaux : tâches facultatives d'une mission.
   La liste tient dans une seule colonne texte (Missions.Taches, JSON) : elle suit donc les droits de la mission.
   Elle n'a aucun effet sur l'avancement, la validation ou la clôture. */
(function(){
 'use strict';
 const PROCHE_JOURS=7,JOUR=86400000;

 /* ---------- Logique pure ---------- */
 /* Renvoie null si le contenu est illisible, afin de ne jamais l'écraser. */
 function lire(texte){
  if(!texte)return [];
  try{const l=JSON.parse(texte);return Array.isArray(l)?l.filter(t=>t&&t.id&&t.titre):null;}catch(e){return null;}
 }
 const ouvertes=l=>l.filter(t=>!t.faite);
 const enRetard=(t,jour)=>!t.faite&&!!t.echeance&&t.echeance<jour;
 const titres=saisie=>String(saisie||'').split('\n').map(x=>x.trim()).filter(Boolean);
 /* Une tâche non attribuée revient au responsable de la mission. */
 const pour=(l,uid,responsable)=>ouvertes(l).filter(t=>(t.personne||responsable)===uid);
 /* Rappel d'accueil : la tâche datée la plus proche, si elle est en retard ou due sous sept jours. */
 function rappelDe(l,jour,limite){
  const t=l.filter(x=>x.echeance&&x.echeance<=limite).sort((a,b)=>a.echeance.localeCompare(b.echeance))[0];
  if(!t)return null;
  return enRetard(t,jour)?{rang:0,motif:'Tâche en retard',cls:'tag-late',echeance:t.echeance}:{rang:1,motif:'Tâche sous 7 jours',cls:'tag-run',echeance:t.echeance};
 }
 /* Occurrence suivante d'une mission récurrente : mêmes tâches, à refaire, sans les anciennes dates. */
 const reconduites=texte=>{const l=lire(texte);return l&&l.length?JSON.stringify(l.map(t=>({...t,echeance:'',faite:''}))):'';};

 /* ---------- Contexte ---------- */
 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state,E=()=>window.PortailEdition;
 const jourLocal=d=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(d);
 const aujourdhui=()=>jourLocal(new Date());
 /* Masquées tant que la colonne n'existe pas dans Grist. */
 const active=()=>!live||S().pm.Missions.some(m=>'Taches' in m);
 const listeDe=m=>lire(m.Taches)||[];
 const modifiable=m=>H().canM(m)&&!H().closed(m);
 const nombreOuvertes=m=>active()?ouvertes(listeDe(m)).length:0;
 const proposable=m=>active()&&modifiable(m)&&lire(m.Taches)!==null&&!listeDe(m).length;

 /* Accueil : tâches ouvertes de la personne sur cette mission. */
 function rappel(m){
  if(!active()||H().closed(m))return null;
  const l=pour(listeDe(m),S().me.uid,m.ResponsableUID);if(!l.length)return null;
  return {note:H().pl(l.length,'tâche à faire','tâches à faire'),alerte:rappelDe(l,aujourdhui(),jourLocal(new Date(Date.now()+PROCHE_JOURS*JOUR)))};
 }

 /* ---------- Bloc de la fiche ---------- */
 function ligne(t,m,ed){
  const h=H(),info=[t.personne?h.personne(t.personne):'',t.echeance?h.dFr(t.echeance):''].filter(Boolean).map(esc).join(' · ');
  const attr=`data-id="${m.id}" data-tache-id="${esc(t.id)}"`;
  return `<li class="${t.faite?'faite':''}"><label><input type="checkbox" data-tache="cocher" ${attr} ${t.faite?'checked':''} ${ed?'':'disabled'}><span>${esc(t.titre)}</span></label>
   <span class="tache-i">${info}${enRetard(t,aujourdhui())?' '+h.tag('En retard','tag-late'):''}</span>${ed?h.menu([`<button type="button" data-tache="modifier" ${attr}>Modifier</button>`,`<button type="button" data-tache="retirer" ${attr}>Retirer</button>`],'Autres actions : '+t.titre):''}</li>`;
 }
 function panel(m){
  if(!active())return '';
  const l=lire(m.Taches);
  if(l===null)return '<section class="panel"><h3>Tâches</h3><p class="empty">Contenu illisible : vérifiez la colonne Taches dans Grist.</p></section>';
  if(!l.length)return '';
  const ed=modifiable(m),faites=l.length-ouvertes(l).length;
  return `<section class="panel"><h3><span>Tâches <small>${faites} sur ${l.length}</small></span>${ed?`<span class="h3-actions"><button type="button" class="secondary btn-s" data-tache="ajouter" data-id="${m.id}">+ Tâche</button></span>`:''}</h3><ul class="taches">${l.map(t=>ligne(t,m,ed)).join('')}</ul></section>`;
 }

 /* ---------- Écriture ---------- */
 /* La liste est relue juste avant l'écriture : une tâche cochée entre-temps par un collègue n'est pas perdue. */
 async function modifier(m,change,action,titre,message){
  const e=E(),cur=(await e.freshAll('Missions')).find(r=>r.id===m.id),l=cur&&lire(cur.Taches);
  if(!l){say('Tâches illisibles ou mission retirée : actualisez les données.');return false;}
  const suite=change(l);
  if(!suite){say('Cette tâche a été retirée entre-temps : actualisez les données.');return false;}
  return e.apply([['UpdateRecord','Missions',m.id,{Taches:suite.length?JSON.stringify(suite):'',ModifieLe:e.nowIso()}],e.journal('Missions',m.UID,m.id,action,{Objet:titre})],message);
 }
 const remplace=(id,champs)=>l=>l.some(t=>t.id===id)?l.map(t=>t.id===id?{...t,...champs}:t):null;
 function formulaire(m,t){
  const e=E(),h=H(),gens=[...new Set([m.ResponsableUID,...h.collabs(m)].filter(Boolean))].map(u=>[u,h.personne(u)]);
  e.dlg(t?'Modifier la tâche':'Ajouter des tâches',`<p><strong>${esc(m.Intitule)}</strong></p>
   ${t?e.field('Tâche *',`<input name="Titre" value="${esc(t.titre)}">`):e.field('Tâches *',e.area('Titre',''),'Une tâche par ligne.')}
   <div class="ed-grid">${e.field('Pour',`<select name="Personne">${e.options(gens,t?t.personne:'','Le responsable de la mission')}</select>`)}${e.field('Échéance',`<input type="date" name="Echeance" value="${esc(t?t.echeance:'')}">`,'Facultative.')}</div>`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,l=titres(e.val(f,'Titre')),commun={personne:e.val(f,'Personne'),echeance:e.val(f,'Echeance')};e.err('');
   if(!l.length)return e.err('Précisez au moins une tâche.');
   if(t)return modifier(m,remplace(t.id,{titre:l[0],...commun}),'Tâche modifiée',l[0],'Tâche enregistrée.');
   const neuves=l.map(titre=>({id:e.stamp('T:'),titre,...commun,faite:''}));
   return modifier(m,x=>[...x,...neuves],'Tâches ajoutées',l.join(', '),l.length>1?'Tâches ajoutées.':'Tâche ajoutée.');};
 }
 async function cocher(m,t,faite){
  if(!await modifier(m,remplace(t.id,{faite:faite?aujourdhui():''}),faite?'Tâche terminée':'Tâche rouverte',t.titre,faite?'Tâche terminée.':'Tâche rouverte.'))render();
  const c=document.querySelector(`[data-tache="cocher"][data-tache-id="${CSS.escape(t.id)}"]`);if(c)c.focus({preventScroll:true});
 }
 function retirer(m,t){
  if(!confirm('Retirer la tâche « '+t.titre+' » ?'))return;
  return modifier(m,l=>l.filter(x=>x.id!==t.id),'Tâche retirée',t.titre,'Tâche retirée.');
 }

 if(typeof document!=='undefined'){
  const cible=el=>{const m=S().pm.Missions.find(x=>x.id===Number(el.dataset.id));return {m,t:m&&listeDe(m).find(x=>x.id===el.dataset.tacheId)};};
  document.addEventListener('change',ev=>{const c=ev.target.closest('[data-tache="cocher"]');if(!c)return;const {m,t}=cible(c);if(t)cocher(m,t,c.checked);});
  document.addEventListener('click',ev=>{
   const b=ev.target.closest('button[data-tache]');if(!b)return;const {m,t}=cible(b);if(!m)return;
   if(b.dataset.tache==='ajouter')return formulaire(m);
   if(t)return b.dataset.tache==='modifier'?formulaire(m,t):retirer(m,t);
  });
 }

 const ouvertesDe=m=>active()?ouvertes(listeDe(m)):[];
 window.PortailTaches={ouvertesDe,lire,titres,pour,rappelDe,reconduites,enRetard,active,proposable,nombreOuvertes,rappel,panel};
})();
