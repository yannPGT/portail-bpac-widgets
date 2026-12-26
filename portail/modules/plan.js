/* Portail BPAC · Plan d'action : objectifs du bureau, déclinés en actions de service, auxquels se rattachent projets et missions.
   L'avancement se déduit des projets et missions rattachés et lisibles ; il n'est jamais saisi. */
(function(){
 'use strict';
 const BUREAU='E:DGSCGC:BPAC',TABLE='PlanActions',ABANDON='Abandonnée';

 /* ---------- Logique pure ---------- */
 const mean=l=>l.length?Math.round(l.reduce((a,b)=>a+b,0)/l.length):null;
 /* items = avancements (0 à 100) des projets et missions rattachés directement. Une sous-action sans rien compte pour 0 dans son objectif. */
 function progress(action,actions,itemsOf){
  const children=actions.filter(a=>a.ParentUID===action.UID&&a.Statut!==ABANDON);
  return mean([...children.map(c=>progress(c,actions,itemsOf)??0),...itemsOf(action)]);
 }

 /* ---------- Intégration ---------- */
 const T=()=>window.PortailTravaux,H=()=>T().helpers,S=()=>T().state,E=()=>window.PortailEdition;
 const view={annee:'',service:''};
 const available=()=>!S().missing.has(TABLE);
 /* Le rattachement exige la colonne ActionUID ; elle reste masquée tant qu'elle n'existe pas. */
 const linkable=t=>available()&&(!live||S().pm[t].some(r=>'ActionUID' in r));
 const actions=()=>S().pm.PlanActions||[];
 const nom=uid=>uid===BUREAU?'Bureau':H().entite(uid)===uid?uid.split(':').pop():H().entite(uid);
 const label=a=>(a.Code?a.Code+' · ':'')+a.Titre;
 const me=()=>H().meOpt();
 const isPilot=()=>['Chefferie','Coordination'].includes(me().profil);
 const myService=()=>me().perm?me().perm.entUid:'';
 /* Droits indicatifs : les règles d'accès Grist restent seules juges. */
 const canWrite=a=>isPilot()||(me().profil==="Responsable d'entité"&&a.EntiteUID!==BUREAU&&(!live||a.EntiteUID===myService()));
 const canAdd=()=>isPilot()||me().profil==="Responsable d'entité";
 const services=()=>[...new Set([...(fullData.Entites||[]).filter(e=>C.active(e)&&String(e.UID||'').startsWith(BUREAU+':')).map(e=>e.UID),...actions().map(a=>a.EntiteUID),...S().pm.Projets.map(p=>p.EntitePiloteUID),...S().pm.Missions.map(m=>m.EntitePiloteUID)].filter(u=>u&&u!==BUREAU))].sort((a,b)=>nom(a).localeCompare(nom(b),'fr'));
 const projetsDe=a=>S().pm.Projets.filter(p=>p.ActionUID===a.UID);
 /* Les missions d'un projet déjà rattaché à la même action ne sont pas comptées deux fois. */
 const missionsDe=a=>{const ps=new Set(projetsDe(a).map(p=>p.UID));return S().pm.Missions.filter(m=>m.ActionUID===a.UID&&m.Statut!=='Annulée'&&!ps.has(m.ProjetUID));};
 /* Les missions récurrentes (activité continue) sont listées mais n'entrent pas dans le pourcentage. */
 const itemsOf=a=>[...projetsDe(a).map(p=>H().avancement(p).pct),...missionsDe(a).filter(m=>!m.Recurrence).map(H().avM)];
 const retards=a=>missionsDe(a).filter(H().retard).length+projetsDe(a).reduce((n,p)=>n+H().missionsDe(p).filter(H().retard).length,0);
 const byCode=(a,b)=>String(a.Code||'').localeCompare(String(b.Code||''),'fr',{numeric:true});

 const bar=(pct,titre)=>pct===null?H().tag('Rien de rattaché','tag-none'):`<div class="mini-prog"><span class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Avancement de ${esc(titre)}"><span class="fill" style="width:${pct}%"></span></span><b>${pct}&nbsp;%</b></div>`;
 function meta(a){
  const r=retards(a);
  const infos=[a.PiloteUID&&'Pilote : '+esc(H().personne(a.PiloteUID)),a.Echeance&&'Échéance : '+H().dFr(a.Echeance),a.Indicateur&&'Indicateur : '+esc(a.Indicateur)].filter(Boolean).join(' · ');
  return `<p class="pa-meta">${infos} ${a.Statut===ABANDON?H().tag('Abandonnée','tag-wait'):''} ${r?H().tag(r+' mission(s) en retard','tag-late'):''}</p>${a.Description?`<p>${esc(a.Description)}</p>`:''}`;
 }
 function linked(a){
  const ps=projetsDe(a),ms=missionsDe(a);
  const li=[...ps.map(p=>`<li>${H().tag('Projet','tag-run')} <button type="button" class="linklike" data-pa-projet="${p.id}">${esc(p.Titre)}</button> · ${H().avancement(p).pct} %</li>`),
   ...ms.map(m=>`<li>${H().tag('Mission')} <button type="button" class="linklike" data-pa-mission="${m.id}">${esc(m.Intitule)}</button> · ${m.Recurrence?esc(m.Recurrence.toLowerCase())+', hors pourcentage':H().avM(m)+' %'} ${H().retard(m)?H().tag('En retard','tag-late'):''}</li>`)];
  return li.length?`<ul class="plist">${li.join('')}</ul>`:'';
 }
 const buttons=a=>`<div class="actions">${canWrite(a)?`<button type="button" class="linklike" data-pa="edit" data-id="${a.id}">Modifier</button>`:''}${linkable('Projets')||linkable('Missions')?`<button type="button" class="linklike" data-pa="link" data-id="${a.id}">Rattacher un projet ou une mission</button>`:''}${!a.ParentUID&&canAdd()?`<button type="button" class="linklike" data-pa="child" data-id="${a.id}">+ Action de service</button>`:''}</div>`;
 function sousAction(a){
  return `<article class="nsec pa-child"><div class="pa-head"><h4>${esc(label(a))} <small>${esc(nom(a.EntiteUID))}</small></h4>${bar(progress(a,actions(),itemsOf),a.Titre)}</div>${meta(a)}${linked(a)}${buttons(a)}</article>`;
 }
 function objectif(o){
  const all=actions().filter(a=>a.ParentUID===o.UID).sort(byCode),shown=view.service?all.filter(a=>a.EntiteUID===view.service):all;
  return `<section class="panel pa-card"><div class="pa-head"><h3>${esc(label(o))}</h3>${bar(progress(o,actions(),itemsOf),o.Titre)}</div>${meta(o)}${view.service?'':linked(o)}${buttons(o)}${shown.map(sousAction).join('')}</section>`;
 }
 function render_(){
  if(!T().ensure())return;
  const host=$('#view');
  const head=`<div class="page-head"><div><h2>Plan d’action</h2><p>Objectifs du bureau, déclinés en actions par service.</p></div></div>`;
  if(!available()){host.innerHTML=head+'<div class="notice" role="status">La table PlanActions n’existe pas encore dans le document Grist.</div>';return;}
  const years=[...new Set(actions().map(a=>Number(a.Annee)).filter(Boolean))].sort((a,b)=>b-a);
  if(!years.includes(Number(view.annee)))view.annee=years.includes(new Date().getFullYear()+1)?new Date().getFullYear()+1:(years[0]||'');
  const ofYear=actions().filter(a=>Number(a.Annee)===Number(view.annee));
  const objectifs=ofYear.filter(a=>!a.ParentUID&&(!view.service||ofYear.some(c=>c.ParentUID===a.UID&&c.EntiteUID===view.service))).sort(byCode);
  const actifs=ofYear.filter(a=>!a.ParentUID&&a.Statut!==ABANDON),global_=mean(actifs.map(o=>progress(o,actions(),itemsOf)??0));
  const chip=(v,t)=>`<button type="button" class="chip" data-pa-service="${esc(v)}" aria-pressed="${view.service===v}">${esc(t)}</button>`;
  host.innerHTML=head+`${canAdd()&&isPilot()?'<div class="actions create"><button type="button" data-pa="new">+ Objectif du bureau</button></div>':''}
   <div class="filters">${years.length?`<label>Année <select id="pa-year">${years.map(y=>`<option ${y===Number(view.annee)?'selected':''}>${y}</option>`).join('')}</select></label>`:''}<div class="chips" role="group" aria-label="Service">${chip('','Bureau')}${services().map(u=>chip(u,nom(u))).join('')}</div></div>
   ${!view.service&&global_!==null?`<section class="panel pa-card pa-head"><h3>Avancement du plan ${esc(view.annee)}</h3>${bar(global_,'plan du bureau')}</section>`:''}
   ${objectifs.length?objectifs.map(objectif).join(''):'<p class="empty">Aucune action pour ce périmètre.</p>'}
   <p class="resume">L’avancement ne porte que sur les projets et missions que vous pouvez lire.</p>`;
  const y=$('#pa-year');if(y)y.onchange=()=>{view.annee=Number(y.value);render();};
 }

 /* ---------- Saisie ---------- */
 function form(a,parent){
  const x=a||{Annee:view.annee||new Date().getFullYear()+1,EntiteUID:parent?(view.service||myService()||''):BUREAU,ParentUID:parent?parent.UID:''};
  const e=E(),isChild=!!x.ParentUID,opt=(l,c)=>l.map(([v,t])=>`<option value="${esc(v)}" ${v===c?'selected':''}>${esc(t)}</option>`).join('');
  const scope=isPilot()?services():services().filter(u=>!live||u===myService());
  const persons=(fullData.Personnes||[]).filter(p=>C.active(p)&&p.UID).map(p=>[p.UID,[p.Prenom,p.Nom].filter(Boolean).join(' ')]);
  if(x.PiloteUID&&!persons.some(p=>p[0]===x.PiloteUID))persons.push([x.PiloteUID,H().personne(x.PiloteUID)]);
  e.dlg(a?'Modifier':isChild?'Nouvelle action de service':'Nouvel objectif du bureau',
   `${parent?`<p>Objectif : <strong>${esc(label(parent))}</strong></p>`:''}${e.field('Intitulé *',`<input name="Titre" value="${esc(x.Titre||'')}">`)}
    <div class="ed-grid">${e.field('Numéro',`<input name="Code" value="${esc(x.Code||'')}" placeholder="${isChild?'1.1':'1'}">`)}${e.field('Année *',`<input name="Annee" type="number" min="2020" max="2100" value="${esc(x.Annee)}">`)}
    ${isChild?e.field('Service *',`<select name="EntiteUID"><option value="">— Choisir —</option>${opt(scope.map(u=>[u,nom(u)]),x.EntiteUID)}</select>`):''}
    ${e.field('Pilote',`<select name="PiloteUID"><option value="">—</option>${opt(persons,x.PiloteUID)}</select>`)}${e.field('Échéance',`<input type="date" name="Echeance" value="${esc(x.Echeance?(typeof x.Echeance==='number'?new Date(x.Echeance*1000).toISOString().slice(0,10):String(x.Echeance).slice(0,10)):'')}">`)}
    ${a?e.field('Statut',`<select name="Statut">${opt([['Active','Active'],[ABANDON,ABANDON]],x.Statut||'Active')}</select>`):''}</div>
    ${e.field('Indicateur de réussite',e.area('Indicateur',x.Indicateur))}${e.field('Description',e.area('Description',x.Description))}`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,v=n=>e.val(f,n);e.err('');
   if(!v('Titre'))return e.err('L’intitulé est obligatoire.');
   const annee=Number(v('Annee'));if(!annee)return e.err('L’année est obligatoire.');
   if(isChild&&!v('EntiteUID'))return e.err('Le service est obligatoire.');
   const fields={Titre:v('Titre'),Code:v('Code'),Annee:annee,EntiteUID:isChild?v('EntiteUID'):BUREAU,ParentUID:x.ParentUID||'',PiloteUID:v('PiloteUID'),Echeance:e.dateOut(v('Echeance')),Indicateur:v('Indicateur'),Description:v('Description'),Statut:a?v('Statut'):'Active'};
   const uid=a?a.UID:e.stamp('PA:');
   await e.apply([a?['UpdateRecord',TABLE,a.id,fields]:['AddRecord',TABLE,null,{UID:uid,...fields}],e.journal(TABLE,uid,a?a.id:0,a?'Modification':'Création',{Titre:fields.Titre})],'Plan d’action enregistré.');};
 }
 function linkForm(a){
  const free=(t,can)=>linkable(t)?S().pm[t].filter(r=>r.ActionUID!==a.UID&&can(r)):[];
  const ps=free('Projets',H().canP),ms=free('Missions',H().canM).filter(m=>!H().closed(m));
  const actuel=r=>r.ActionUID?' (actuellement : '+((actions().find(x=>x.UID===r.ActionUID)||{}).Code||'autre action')+')':'';
  const group=(t,l,n)=>l.length?`<optgroup label="${t}">${l.map(r=>`<option value="${t}:${r.id}">${esc(n(r)+actuel(r))}</option>`).join('')}</optgroup>`:'';
  E().dlg('Rattacher à l’action',`<p><strong>${esc(label(a))}</strong></p>${E().field('Projet ou mission',`<select name="Cible"><option value="">— Choisir —</option>${group('Projets',ps,p=>p.Titre)}${group('Missions',ms,m=>m.Intitule)}</select>`,'Seuls les éléments que vous pouvez modifier sont proposés. Un projet ou une mission relève d’une seule action.')}`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const [t,id]=E().val(ev.target,'Cible').split(':');if(!id)return E().err('Choisissez un projet ou une mission.');
   const r=S().pm[t].find(x=>x.id===Number(id));
   await E().apply([['UpdateRecord',t,r.id,{ActionUID:a.UID,ModifieLe:E().nowIso(),Version:Number(r.Version||1)+1}],E().journal(t,r.UID,r.id,'Rattachement au plan d’action',{Action:label(a)})],'Rattachement enregistré.');};
 }

 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-pa],[data-pa-service],[data-pa-projet],[data-pa-mission]');if(!b)return;
  const d=b.dataset,a=d.id&&actions().find(x=>x.id===Number(d.id));
  if(d.paService!==undefined){view.service=d.paService;return render();}
  if(d.paProjet){S().sel={t:'P',id:Number(d.paProjet)};tab='projets';return render();}
  if(d.paMission){S().sel={t:'M',id:Number(d.paMission)};tab='missions';return render();}
  if(d.pa==='new')return form(null,null);
  if(!a)return;
  if(d.pa==='edit')return form(a,actions().find(x=>x.UID===a.ParentUID));
  if(d.pa==='child')return form(null,a);
  if(d.pa==='link')return linkForm(a);
 });

 /* Champ « Action du plan » des formulaires de mission et de projet. */
 function options(current){
  return '<option value="">Aucune</option>'+actions().filter(a=>a.Statut!==ABANDON||a.UID===current).slice().sort((a,b)=>Number(b.Annee)-Number(a.Annee)||byCode(a,b)).map(a=>`<option value="${esc(a.UID)}" ${a.UID===current?'selected':''}>${esc(a.Annee+' · '+label(a)+' ('+nom(a.EntiteUID)+')')}</option>`).join('');
 }
 const nameOf=uid=>{const a=actions().find(x=>x.UID===uid);return a?label(a):'';};

 window.PortailPlan={mean,progress,view:render_,available,linkable,options,nameOf};
})();
