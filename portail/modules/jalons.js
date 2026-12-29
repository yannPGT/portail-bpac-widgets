/* Portail BPAC · Travaux : jalons d'un projet ou d'une mission, partenaires d'une mission, réattribution groupée des travaux d'une personne. */
(function(){
 'use strict';
 const ETATS=['À venir','Atteint','Abandonné'];
 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state,E=()=>window.PortailEdition;
 const isMission=o=>o.Titre===undefined,cle=o=>isMission(o)?'MissionUID':'ProjetUID',table=o=>isMission(o)?'Missions':'Projets';
 const clos=o=>isMission(o)?H().closed(o):['Terminé','Archivé'].includes(o.Statut),editable=o=>(isMission(o)?H().canM(o):H().canP(o))&&!clos(o);
 const jalonsDe=o=>S().pm.Jalons.filter(j=>isMission(o)?j.MissionUID===o.UID:j.ProjetUID===o.UID&&!j.MissionUID).sort((a,b)=>H().jourDe(a.Echeance).localeCompare(H().jourDe(b.Echeance)));
 const cibleDe=j=>H().byUid(j.MissionUID?'Missions':'Projets',j.MissionUID||j.ProjetUID);
 const depasse=j=>j.Etat==='À venir'&&!!H().jourDe(j.Echeance)&&H().jourDe(j.Echeance)<H().jourCourant();
 const attr=o=>`data-kind="${isMission(o)?'mission':'projet'}" data-id="${o.id}"`;

 /* ---------- Jalons ---------- */
 function panel(o){
  const l=jalonsDe(o),ed=editable(o);if(!l.length&&(isMission(o)||!ed))return '';
  const b=(k,j,t)=>`<button type="button" data-jalon="${k}" data-id="${j.id}">${t}</button>`;
  return `<section class="panel"><h3><span>Jalons <small>${l.length||''}</small></span>${ed?`<span class="h3-actions"><button type="button" class="secondary btn-s" data-jalon="nouveau" ${attr(o)}>+ Jalon</button></span>`:''}</h3>${l.length?`<ul class="plist jal">${l.map(j=>`<li><div><p>${esc(j.Titre)}</p><small>${H().dFr(j.Echeance)}</small> ${depasse(j)?H().tag('En retard','tag-late'):j.Etat==='À venir'?'':H().tag(j.Etat,j.Etat==='Atteint'?'tag-done':'')}</div>${ed?H().menu([...(j.Etat!=='Atteint'?[b('atteint',j,'Marquer comme atteint')]:[]),b('modifier',j,'Modifier'),b('retirer',j,'Retirer')],'Actions : jalon '+j.Titre):''}</li>`).join('')}</ul>`:'<p class="empty">Une date clé du projet, sans mission associée.</p>'}</section>`;
 }
 function formulaire(o,j){
  const e=E();
  e.dlg(j?'Modifier le jalon':'Ajouter un jalon',`<p><strong>${esc(o.Intitule||o.Titre)}</strong></p>${e.field('Intitulé *',`<input name="Titre" value="${esc(j?j.Titre:'')}">`)}<div class="ed-grid">${e.field('Date *',`<input type="date" name="Echeance" value="${j?H().jourDe(j.Echeance):''}">`)}${j?e.field('État',`<select name="Etat">${e.options(ETATS,j.Etat)}</select>`):''}</div>`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,titre=e.val(f,'Titre'),jour=e.val(f,'Echeance'),etat=j?e.val(f,'Etat'):ETATS[0];e.err('');
   if(!titre)return e.err('L’intitulé est obligatoire.');if(!jour)return e.err('La date est obligatoire.');
   const champs={Titre:titre,Echeance:e.dateOut(jour),Etat:etat};
   await e.apply([j?['UpdateRecord','Jalons',j.id,champs]:['AddRecord','Jalons',null,{UID:e.stamp('JAL:'),ProjetUID:'',MissionUID:'',[cle(o)]:o.UID,...champs}],e.journal(table(o),o.UID,o.id,j?'Jalon modifié':'Jalon ajouté',{Titre:titre,Echeance:jour,Etat:etat})],j?'Jalon enregistré.':'Jalon ajouté.');};
 }
 function gesteJalon(j,k){
  const o=cibleDe(j),e=E();if(!o)return;
  if(k==='modifier')return formulaire(o,j);
  if(k==='atteint')return e.apply([['UpdateRecord','Jalons',j.id,{Etat:'Atteint'}],e.journal(table(o),o.UID,o.id,'Jalon atteint',{Titre:j.Titre})],'Jalon atteint.');
  if(confirm('Retirer le jalon « '+j.Titre+' » ?'))return e.apply([['RemoveRecord','Jalons',j.id],e.journal(table(o),o.UID,o.id,'Jalon retiré',{Titre:j.Titre})],'Jalon retiré.');
 }

 /* ---------- Partenaires d'une mission ---------- */
 const liens=m=>S().pm.MissionsPartenaires.filter(x=>x.MissionUID===m.UID);
 function partenaires(m){
  const l=liens(m),ed=editable(m);if(!l.length)return '';
  return `<section class="panel"><h3>Partenaires</h3><ul class="plist">${l.map(x=>`<li>${esc(H().personne(x.PersonneUID))}${ed?` <button type="button" class="linklike rm" data-jalon="partenaire-retirer" data-id="${x.id}" aria-label="Retirer ${esc(H().personne(x.PersonneUID))}">✕</button>`:''}</li>`).join('')}</ul></section>`;
 }
 function ajoutePartenaire(m){
  const e=E(),deja=new Set([...H().concernes(m)]);
  e.dlg('Ajouter un partenaire',`<p><strong>${esc(m.Intitule)}</strong></p>${e.field('Personne *',`<select name="P">${e.options(e.persons().filter(p=>!deja.has(p[0])),'','— Choisir —')}</select>`,'Personne associée à la mission, choisie dans l’annuaire. Cette mention ne lui donne aucun accès au portail.')}`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const u=e.val(ev.target,'P');e.err('');if(!u)return e.err('Choisissez une personne.');
   await e.apply([['AddRecord','MissionsPartenaires',null,{UID:e.stamp('MP:'),MissionUID:m.UID,PersonneUID:u}],e.journal('Missions',m.UID,m.id,'Partenaire ajouté',{Objet:H().personne(u)})],'Partenaire ajouté.');};
 }
 const rares=o=>editable(o)?[...(isMission(o)?[[`data-jalon="nouveau" ${attr(o)}`,'Ajouter un jalon'],[`data-jalon="partenaire" ${attr(o)}`,'Ajouter un partenaire']]:[])]:[];

 /* ---------- Réattribution groupée ---------- */
 const ROLES={ResponsableUID:'Responsable',SuperviseurUID:'Superviseur',ValideurUID:'Valideur'};
 /* Travaux ouverts où la personne tient ce rôle à titre propre et que le compte peut réattribuer ; un rôle hérité du projet se change sur le projet. */
 const bloque=(role,o)=>role==='ValideurUID'&&H().valideurProtege(o);
 const aReattribuer=(uid,role='ResponsableUID')=>[...S().pm.Missions.filter(m=>m[role]===uid&&!H().closed(m)&&H().canMG(m)&&!bloque(role,m)),...S().pm.Projets.filter(p=>p[role]===uid&&!clos(p)&&H().canPG(p)&&!bloque(role,p))];
 const titulaires=role=>[...new Set([...S().pm.Missions,...S().pm.Projets].map(o=>o[role]).filter(Boolean))].filter(u=>aReattribuer(u,role).length).map(u=>[u,H().personne(u)]).sort((a,b)=>a[1].localeCompare(b[1],'fr'));
 /* Un valideur également responsable ne peut se valider lui-même : le circuit de validation disparaît, ce qui doit être su avant. */
 const sansCircuit=(l,role,a)=>role==='SuperviseurUID'||!a?0:l.filter(o=>(role==='ValideurUID'?o.ResponsableUID:isMission(o)?H().valUid(o):o.ValideurUID)===a).length;
 /* « choix » présélectionne une personne et un rôle ; « ensuite » s'exécute après l'enregistrement. */
 function reattribuer(choix={},ensuite){
  const e=E(),h=H(),role0=choix.role||Object.keys(ROLES).find(k=>titulaires(k).length);
  if(!role0||!titulaires(role0).length)return say('Aucun travail que vous puissiez réattribuer.');
  e.dlg('Réattribuer des travaux',`<p class="muted">Départ, absence longue ou nouvelle répartition : le rôle change de titulaire, le reste de la fiche est conservé.</p>${e.field('Rôle',`<select name="Role">${e.options(Object.entries(ROLES).filter(([k])=>titulaires(k).length),role0)}</select>`)}<div class="ed-grid">${e.field('De','<select name="De"></select>')}${e.field('À *',`<select name="A">${e.options(e.persons(),'','— Choisir —')}</select>`)}</div><fieldset class="choix"><legend>Travaux concernés</legend><div id="rea-l"></div></fieldset><p id="rea-n" class="muted" role="status"></p>${e.field('Motif *','<input name="Motif" placeholder="Ex. : départ de l’agent">')}`);
  const f=$('#ed-form');f.querySelector('[type=submit]').textContent='Réattribuer';
  const role=()=>f.elements.Role.value,cles=()=>[...f.querySelectorAll('[name=O]:checked')].map(x=>x.value),trouve=k=>{const [t,id]=k.split('|');return {t,o:S().pm[t].find(x=>x.id===Number(id))};};
  const personnes=voulu=>{const l=titulaires(role());f.elements.De.innerHTML=e.options(l,l.some(x=>x[0]===voulu)?voulu:l[0][0]);};
  const liste=()=>{$('#rea-l').innerHTML=aReattribuer(f.elements.De.value,role()).map(o=>`<label><input type="checkbox" name="O" value="${table(o)}|${o.id}" checked><span>${esc(o.Intitule||o.Titre)} <small>${isMission(o)?h.dFr(o.EcheanceCourante):'Projet'}</small></span></label>`).join('');};
  const bilan=()=>{const l=cles().map(k=>trouve(k).o),v=sansCircuit(l,role(),f.elements.A.value);$('#rea-n').textContent=h.pl(l.length,'travail sélectionné.','travaux sélectionnés.')+(v?` Attention : cette personne est aussi ${role()==='ValideurUID'?'responsable':'le valideur'} de ${h.pl(v,'travail, qui n’aura','travaux, qui n’auront')} plus de validation distincte.`:'');};
  f.elements.Role.addEventListener('change',()=>{personnes(f.elements.De.value);liste();});f.elements.De.addEventListener('change',liste);f.addEventListener('change',bilan);personnes(choix.de);liste();bilan();
  f.onsubmit=async ev=>{ev.preventDefault();const champ=role(),de0=f.elements.De.value,a=e.val(f,'A'),motif=e.val(f,'Motif'),l=cles().map(trouve);e.err('');
   if(!a)return e.err('Choisissez la personne qui reprend les travaux.');if(a===de0)return e.err('Choisissez une autre personne.');if(!l.length)return e.err('Sélectionnez au moins un travail.');if(!motif)return e.err('Précisez le motif.');
   for(const t of new Set(l.map(x=>x.t))){const frais=await e.freshAll(t);if(l.some(x=>{const c=x.t===t&&frais.find(r=>r.id===x.o.id);return x.t===t&&(!c||String(c.Version||1)!==String(x.o.Version||1));}))return e.err('Un de ces travaux a changé entre-temps. Fermez, puis actualisez les données.');}
   const now=e.nowIso();
   if(await e.apply(l.flatMap(({t,o})=>[['UpdateRecord',t,o.id,{[champ]:a,ModifieLe:now,Version:Number(o.Version||1)+1}],e.journal(t,o.UID,o.id,'Modification',{[champ]:[de0,a,motif]})]),h.pl(l.length,'travail réattribué.','travaux réattribués.'))&&ensuite)ensuite();};
 }
 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-jalon]');if(!b)return;const k=b.dataset.jalon,id=Number(b.dataset.id);
  if(k==='reattribuer')return reattribuer();
  if(k==='nouveau'||k==='partenaire'){const o=S().pm[b.dataset.kind==='mission'?'Missions':'Projets'].find(x=>x.id===id);return o&&(k==='nouveau'?formulaire(o):ajoutePartenaire(o));}
  if(k==='partenaire-retirer'){const x=S().pm.MissionsPartenaires.find(r=>r.id===id),m=x&&H().byUid('Missions',x.MissionUID);
   return m&&confirm('Retirer '+H().personne(x.PersonneUID)+' des partenaires ?')&&E().apply([['RemoveRecord','MissionsPartenaires',x.id],E().journal('Missions',m.UID,m.id,'Partenaire retiré',{Objet:H().personne(x.PersonneUID)})],'Partenaire retiré.');}
  const j=S().pm.Jalons.find(x=>x.id===id);if(j)return gesteJalon(j,k);
 });
 window.PortailJalons={panel,partenaires,rares,aReattribuer,reattribuer};
})();
