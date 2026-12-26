/* Portail BPAC · Construction pas à pas du plan d'action et aide.
   Chaque ajout est enregistré aussitôt : il n'existe pas de brouillon, l'assistant se quitte et se reprend librement. */
(function(){
 'use strict';
 const STEPS=['Niveau et période','Lignes d’opération','Conditions décisives','Effets concourants','Missions et projets','Relecture'];

 /* ---------- Logique pure ---------- */
 /* Points à compléter d'un plan ; step désigne l'étape qui permet de les corriger. */
 function checks(scope,all,hasWork,linked,bureau){
  const P=window.PortailPlan,live=scope.filter(a=>a.Statut!=='Abandonnée'),out=[];
  const of=n=>live.filter(a=>a.Niveau===n),empty=a=>!live.some(x=>x.ParentUID===a.UID);
  const name=a=>(a.Numero?a.Numero+' · ':'')+a.Titre,add=(step,a,t)=>out.push({step,uid:a?a.UID:'',text:(a?name(a)+' : ':'')+t});
  if(!of(P.LO).length)add(1,null,'aucune ligne d’opération.');
  of(P.LO).filter(empty).forEach(a=>add(2,a,'aucune condition décisive.'));
  of(P.CD).filter(empty).forEach(a=>add(3,a,'aucun effet concourant.'));
  of(P.EC).forEach(a=>{
   const miss=[!a.ResponsableUID&&'responsable',!a.Echeance&&'échéance',!a.Indicateurs&&'indicateur'].filter(Boolean);
   if(miss.length)add(3,a,'à préciser : '+miss.join(', ')+'.');
   if(!hasWork(a))add(4,a,'aucune mission ni aucun projet.');
  });
  if(!bureau)of(P.CD).filter(a=>!linked(a,all)).forEach(a=>add(2,a,'à rattacher à un objectif du bureau (peut attendre).'));
  return out;
 }

 /* ---------- Aide ---------- */
 const HELP=`<details class="pa-help"><summary>Comprendre la construction d’un plan d’action</summary>
  <p>Le plan se construit <strong>du général au particulier</strong> et se mesure <strong>en sens inverse</strong> : les missions et projets font avancer les effets concourants, qui font avancer les conditions décisives, puis les lignes d’opération.</p>
  <ol class="pa-chain">
   <li><strong>Ligne d’opération</strong> : un grand domaine d’effort. <em>Question : sur quels axes agissons-nous ?</em><br><small>Exemple : Professionnalisation des acteurs.</small></li>
   <li><strong>Condition décisive</strong> : un résultat à obtenir pour réussir la ligne. <em>Question : qu’est-ce qui doit être vrai à la fin ?</em><br><small>Exemple : L’offre de formation est consolidée.</small></li>
   <li><strong>Effet concourant</strong> : un résultat intermédiaire, avec un responsable, une échéance et un indicateur. <em>Question : qu’est-ce qui contribue à la condition ?</em><br><small>Exemple : Un catalogue annuel est publié (indicateur : 1 catalogue par an).</small></li>
   <li><strong>Missions et projets</strong> : le travail à faire. <em>Question : que faisons-nous, et qui ?</em><br><small>Exemple : Recenser les besoins ; rédiger le catalogue.</small></li>
  </ol>
  <p><strong>Rédaction conseillée :</strong> décrivez une condition ou un effet comme un état atteint (« le catalogue est publié ») et une mission comme une action (« rédiger le catalogue »).</p>
  <p><strong>Bureau et services :</strong> chaque niveau a son plan. Un service peut construire le sien sans attendre celui du bureau, puis y rattacher ses objectifs.</p>
  <p><strong>Progression :</strong> celle d’un effet concourant vient de ses missions et projets (à défaut, d’une saisie manuelle). Au-dessus, c’est la moyenne des éléments subordonnés.</p>
 </details>`;

 /* ---------- Assistant ---------- */
 const G={on:false,step:0,focus:''};
 const P=()=>window.PortailPlan,A=()=>P().api,E=()=>window.PortailEdition;
 const scope=()=>A().actions().filter(a=>a.EntiteUID===A().view.entite&&a.Periode===A().view.periode);
 const ofLevel=n=>scope().filter(a=>a.Niveau===n&&a.Statut!=='Abandonnée').sort(A().byNumero);
 const hasWork=a=>A().projetsDe(a).length+A().missionsDe(a).length>0;
 const editable=()=>[A().BUREAU,...A().services()].filter(A().canEdit);
 const h=A_=>esc(A().label(A_));
 const edit=a=>`<button type="button" class="linklike" data-pa="edit" data-id="${a.id}">Modifier</button>`;
 const work=(t,a,l)=>`<button type="button" class="secondary" data-pa="${t}" data-id="${a.id}">${l}</button>`;

 function target(){
  const l=A().bureauTargets();
  return A().view.entite===A().BUREAU||!l.length?'':`<label>Objectif du bureau (facultatif)<select name="RattachementUID"><option value="">À rattacher plus tard</option>${l.map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>`;
 }
 function addForm(niveau,parent,placeholder){
  const uid=parent?parent.UID:'',ec=niveau===P().EC;
  return `<form class="pa-add" data-niveau="${esc(niveau)}" data-parent="${esc(uid)}">
   <label>Intitulé ${niveau===P().LO?'de la ligne d’opération':niveau===P().CD?'de la condition décisive':'de l’effet concourant'} *<input name="Titre" required placeholder="${esc(placeholder)}"></label>
   ${ec?`<div class="ed-grid"><label>Responsable<select name="ResponsableUID"><option value="">—</option>${A().persons().map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label><label>Échéance<input type="date" name="Echeance"></label></div><label>Indicateur de réussite<input name="Indicateurs" placeholder="Ex. : 1 catalogue publié par an"></label>`:''}
   ${niveau===P().CD?target():''}
   <button type="submit">Ajouter</button></form>`;
 }
 const items=l=>l.length?`<ul class="pa-list">${l.map(a=>`<li><span>${h(a)}</span> ${edit(a)}</li>`).join('')}</ul>`:'';
 function childStep(parentLevel,niveau,placeholder,none){
  const parents=ofLevel(parentLevel);
  if(!parents.length)return `<p class="empty">${none}</p>`;
  return parents.map(p=>{const kids=ofLevel(niveau).filter(k=>k.ParentUID===p.UID);
   return `<section class="panel pa-block"><h4><small>${esc(parentLevel)}</small> ${h(p)}</h4>${items(kids)}${addForm(niveau,p,placeholder)}</section>`;}).join('');
 }
 function stepBody(){
  const s=G.step,v=A().view;
  if(s===0){
   const l=editable();
   return `<p>Choisissez le plan à construire ou à compléter.</p><form class="pa-add" id="pa-start">
    <label>Niveau<select name="Entite">${l.map(u=>`<option value="${esc(u)}" ${u===v.entite?'selected':''}>${esc(A().nom(u))}</option>`).join('')}</select></label>
    ${A().periodFields(v.periode)}
    <button type="submit">Commencer</button></form>`;
  }
  if(s===1)return `<p>Nommez les grands axes d’effort. Deux à quatre lignes suffisent généralement.</p><section class="panel pa-block">${items(ofLevel(P().LO))}${addForm(P().LO,null,'Ex. : Professionnalisation des acteurs')}</section>`;
  if(s===2)return `<p>Pour chaque ligne, indiquez les résultats à obtenir, formulés comme des états atteints.</p>${childStep(P().LO,P().CD,'Ex. : L’offre de formation est consolidée','Ajoutez d’abord une ligne d’opération (étape 2).')}`;
  if(s===3)return `<p>Pour chaque condition, indiquez les effets qui y contribuent : responsable, échéance et indicateur.</p>${childStep(P().CD,P().EC,'Ex. : Un catalogue annuel est publié','Ajoutez d’abord une condition décisive (étape 3).')}`;
  if(s===4){
   const l=ofLevel(P().EC);
   if(!l.length)return '<p class="empty">Ajoutez d’abord un effet concourant (étape 4).</p>';
   if(!P().linkable('Missions'))return '<p class="notice">Le rattachement des missions et projets n’est pas activé dans le document Grist.</p>';
   return `<p>Définissez le contenu de chaque effet : les missions (actions ponctuelles) et les projets (ensembles de missions).</p>${l.map(a=>{const w=[...A().projetsDe(a).map(p=>'Projet : '+p.Titre),...A().missionsDe(a).map(m=>'Mission : '+m.Intitule)];
    return `<section class="panel pa-block"><h4><small>${esc(P().EC)}</small> ${h(a)}</h4>${w.length?`<ul class="pa-list">${w.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:'<p class="empty">Aucun contenu.</p>'}<div class="actions">${work('mission',a,'+ Mission')}${work('projet',a,'+ Projet')}${work('link',a,'Rattacher l’existant')}</div></section>`;}).join('')}`;
  }
  const c=checks(scope(),A().actions(),hasWork,P().linkedToBureau,v.entite===A().BUREAU);
  return `${c.length?`<p><strong>${c.length} point(s) à compléter.</strong> Aucun n’empêche d’utiliser le plan.</p><ul class="pa-list">${c.map(x=>{const a=x.uid&&A().actions().find(e=>e.UID===x.uid);
    return `<li><span>${esc(x.text)}</span> ${a&&a.Niveau===P().EC&&x.step===3?edit(a):`<button type="button" class="linklike" data-guide="${x.step}">Compléter</button>`}</li>`;}).join('')}</ul>`:'<p class="notice">Le plan est complet : chaque effet a un responsable, une échéance, un indicateur et un contenu.</p>'}<div class="actions"><button type="button" data-guide="quit">Voir le plan</button></div>`;
 }
 function html(){
  const s=G.step,v=A().view,need=[null,P().LO,P().CD,P().EC][s],blocked=need&&!ofLevel(need).length;
  return `<div class="page-head"><div><h2>Construire le plan d’action</h2><p>${s?`Plan ${esc(A().nom(v.entite))} ${esc(v.periode)} · `:''}Chaque ajout est enregistré aussitôt.</p></div></div>
   <div class="actions"><button type="button" class="secondary" data-guide="quit">Quitter l’assistant</button></div>${HELP}
   <ol class="pa-steps" aria-label="Étapes">${STEPS.map((t,i)=>`<li><button type="button" data-guide="${i}" ${i===s?'aria-current="step"':''} ${i&&!s?'disabled':''}><b>${i+1}</b><span>${t}</span></button></li>`).join('')}</ol>
   <h3>Étape ${s+1} sur ${STEPS.length} : ${STEPS[s]}</h3>${stepBody()}
   ${s>0&&s<STEPS.length-1?`<div class="actions pa-nav"><button type="button" class="secondary" data-guide="${s-1}">Précédent</button><button type="button" data-guide="${s+1}" ${blocked?'disabled':''}>Suivant</button></div>`:''}`;
 }
 function view(host){
  host.innerHTML=html();
  const start=$('#pa-start');
  if(start)start.onsubmit=ev=>{ev.preventDefault();const per=A().periodRead(ev.target),ent=ev.target.elements.Entite.value;if(!ent)return;
   if(!per)return say(A().PERIOD_ERR);
   A().view.entite=ent;A().view.periode=per;G.step=1;render();};
  host.querySelectorAll('form[data-niveau]').forEach(f=>f.onsubmit=add);
  if(G.focus!==null){const f=[...host.querySelectorAll('form[data-niveau]')].find(x=>x.dataset.parent===G.focus);if(f&&G.focused)f.elements.Titre.focus();G.focused=false;}
 }
 async function add(ev){
  ev.preventDefault();
  const f=ev.target,e=E(),v=n=>e.val(f,n),niveau=f.dataset.niveau,parent=A().actions().find(a=>a.UID===f.dataset.parent)||null;
  if(!v('Titre'))return say('L’intitulé est obligatoire.');
  const uid=e.stamp('PA:'),fields={UID:uid,Niveau:niveau,ParentUID:parent?parent.UID:'',EntiteUID:A().view.entite,Periode:A().view.periode,Numero:A().nextNumber(niveau,parent),Titre:v('Titre'),Statut:'Active'};
  if(niveau===P().EC)Object.assign(fields,{ResponsableUID:v('ResponsableUID'),Echeance:e.dateOut(v('Echeance')),Indicateurs:v('Indicateurs')});
  if(f.elements.RattachementUID)fields.RattachementUID=v('RattachementUID');
  G.focus=fields.ParentUID;G.focused=true;
  await e.apply([['AddRecord','PlanActions',null,fields],e.journal('PlanActions',uid,0,'Création',{Titre:fields.Titre})],'Ajouté au plan.');
 }
 function start(){G.on=true;G.step=0;render();}
 function quit(){G.on=false;render();}

 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-guide]');if(!b)return;
  const d=b.dataset.guide;
  if(d==='start')return start();
  if(d==='quit')return quit();
  G.step=Number(d);render();window.scrollTo(0,0);
 });

 window.PortailPlanGuide={checks,view,help:HELP,active:()=>G.on};
})();
