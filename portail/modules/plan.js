/* Portail BPAC · Plan d'action à deux niveaux (bureau, service), structuré en lignes d'opération,
   conditions décisives et effets concourants. L'effet concourant est alimenté par ses missions et projets (à défaut, valeur déclarée), puis moyenné vers le haut.
   Un plan de service se construit seul ; son rattachement aux objectifs du bureau peut intervenir ensuite. */
(function(){
 'use strict';
 const BUREAU='E:DGSCGC:BPAC',TABLE='PlanActions',ABANDON='Abandonnée';
 const LO='Ligne d’opération',CD='Condition décisive',EC='Effet concourant';
 const CHILD={[LO]:CD,[CD]:EC},PREFIX={[LO]:'LO ',[CD]:'CD '};
 /* Écart toléré, en points, entre le temps écoulé et la progression (choix de Yannick, 28/12/2026). */
 const RETARD_TOLERE=20;

 /* ---------- Logique pure ---------- */
 const mean=l=>l.length?Math.round(l.reduce((a,b)=>a+b,0)/l.length):null;
 const declared=a=>a.Progression===null||a.Progression===undefined||a.Progression===''?null:Math.min(100,Math.max(0,Number(a.Progression)));
 const live_=a=>a.Statut!==ABANDON;
 /* Avancement tiré des missions et projets : colonne formule Grist, sinon calcul du widget ; null sans travaux. */
 const fed=a=>typeof a.ProgressionTravaux==='number'?a.ProgressionTravaux:null;
 /* Ligne d'opération et condition décisive : moyenne des éléments subordonnés, un élément non renseigné comptant pour 0.
    Effet concourant : avancement des travaux, sinon valeur déclarée. À défaut, un élément du bureau reprend la moyenne des contributions des services. */
 function value(node,all){
  const children=all.filter(a=>a.ParentUID===node.UID&&live_(a));
  if(children.length)return mean(children.map(c=>value(c,all)??0));
  if(node.Niveau===EC&&fed(node)!==null)return fed(node);
  if(node.Niveau===EC&&declared(node)!==null)return declared(node);
  return mean(all.filter(a=>a.RattachementUID===node.UID&&live_(a)).map(a=>value(a,all)??0));
 }
 const planValue=(roots,all)=>mean(roots.filter(live_).map(r=>value(r,all)??0));
 /* Voyant : progression comparée au temps écoulé. Une échéance dépassée est toujours en retard ; avant le début de la période, le voyant reste neutre. */
 function level(p,ecoule,{echu=false,avenir=false}={}){
  if(echu)return 'low';
  if(p===null)return 'none';
  if(p>=100)return 'high';
  if(avenir)return 'soon';
  return p>=ecoule?'high':ecoule-p<=RETARD_TOLERE?'mid':'low';
 }
 /* Un élément de service est rattaché s'il l'est lui-même ou par l'un de ses supérieurs. */
 function linkedToBureau(node,all){
  for(let n=node,i=0;n&&i<5;n=all.find(a=>a.UID===n.ParentUID),i++)if(n.RattachementUID)return true;
  return false;
 }

 /* Une période s'écrit « 2027-2029 », ou « 2027 » pour une seule année. */
 const periodLabel=(d,f)=>d===f?String(d):d+'-'+f;
 function periodYears(p){
  const m=String(p||'').match(/(\d{4})(?:\D+(\d{4}))?/),y=m?Number(m[1]):new Date().getFullYear();
  return [y,m?Number(m[2]||y):y+2];
 }
 /* Part de temps écoulée depuis le 1er janvier de la première année, jusqu'à l'échéance si elle est connue, sinon jusqu'à la fin de la période. */
 function elapsed(p,jour,echeance){
  const [d,f]=periodYears(p),a=Date.UTC(d,0,1),z=echeance?Date.parse(echeance+'T00:00:00Z')+86400000:Date.UTC(f+1,0,1),t=Date.parse(jour+'T00:00:00Z');
  if(z<=a)return t<a?0:100;
  return Math.round(100*Math.min(1,Math.max(0,(t-a)/(z-a))));
 }
 function periodRead(f){
  const d=Number(f.elements.Debut.value),fin=Number(f.elements.Fin.value);
  return Number.isInteger(d)&&Number.isInteger(fin)&&d>=2000&&fin<=2100&&fin>=d?periodLabel(d,fin):'';
 }
 const periodFields=p=>{const [d,f]=periodYears(p),input=(n,l,v)=>`<label>${l}<input type="number" name="${n}" min="2000" max="2100" step="1" required value="${v}"></label>`;return `<div class="ed-grid">${input('Debut','Année de début *',d)}${input('Fin','Année de fin *',f)}</div>`;};
 const PERIOD_ERR='L’année de fin ne peut pas précéder l’année de début.';

 /* ---------- Intégration ---------- */
 const T=()=>window.PortailTravaux,H=()=>T().helpers,S=()=>T().state,E=()=>window.PortailEdition;
 const view={periode:'',entite:BUREAU};
 const available=()=>!S().missing.has(TABLE);
 /* Le rattachement des travaux exige la colonne ActionUID ; il reste masqué tant qu'elle n'existe pas. */
 const linkable=t=>available()&&(!live||S().pm[t].some(r=>'ActionUID' in r));
 const actions=()=>(S().pm.PlanActions||[]).map(a=>a.Niveau!==EC||fed(a)!==null?a:{...a,ProgressionTravaux:travauxPct(a)});
 const find=uid=>actions().find(a=>a.UID===uid);
 const nom=uid=>uid===BUREAU?'Bureau':H().entite(uid)===uid?uid.split(':').pop():H().entite(uid);
 const label=a=>(a.Numero?a.Numero+' · ':'')+a.Titre;
 const me=()=>H().meOpt();
 const isPilot=()=>['Chefferie','Coordination'].includes(me().profil);
 const myService=()=>me().perm?me().perm.entUid:'';
 /* Droits indicatifs : les règles d'accès Grist restent seules juges. */
 const canEdit=ent=>isPilot()||(me().profil==="Responsable d'entité"&&ent!==BUREAU&&(!live||ent===myService()));
 const canProgress=a=>canEdit(a.EntiteUID)||(!!S().me.uid&&a.ResponsableUID===S().me.uid);
 const services=()=>[...new Set([...(fullData.Entites||[]).filter(e=>C.active(e)&&String(e.UID||'').startsWith(BUREAU+':')).map(e=>e.UID),...actions().map(a=>a.EntiteUID),...S().pm.Projets.map(p=>p.EntitePiloteUID)].filter(u=>u&&u!==BUREAU))].sort((a,b)=>nom(a).localeCompare(nom(b),'fr'));
 const byNumero=(a,b)=>String(a.Numero||'').localeCompare(String(b.Numero||''),'fr',{numeric:true})||a.id-b.id;
 const childrenOf=a=>actions().filter(x=>x.ParentUID===a.UID).sort(byNumero);
 const isoDay=v=>!v?'':typeof v==='number'?new Date(v*1000).toISOString().slice(0,10):String(v).slice(0,10);
 const late=a=>a.Niveau===EC&&live_(a)&&!!isoDay(a.Echeance)&&isoDay(a.Echeance)<H().today().toLocaleDateString('fr-CA')&&(value(a,actions())??0)<100;
 const projetsDe=a=>S().pm.Projets.filter(p=>p.ActionUID===a.UID);
 const missionsDe=a=>S().pm.Missions.filter(m=>m.ActionUID===a.UID&&m.Statut!=='Annulée');

 /* Une mission d'un projet déjà rattaché au même effet n'est pas comptée deux fois. */
 function travauxPct(a){
  const ps=projetsDe(a),uids=ps.map(p=>p.UID);
  return mean([...ps.map(p=>H().avancement(p).pct),...missionsDe(a).filter(m=>!uids.includes(m.ProjetUID)).map(m=>H().avM(m))]);
 }

 const LIGHT={none:'non renseignée',soon:'période à venir',low:'en retard',mid:'en léger retard',high:'conforme au temps écoulé'};
 function light(p,periode,cls,a){
  const jour=H().jourCourant(),e=elapsed(periode,jour,a&&a.Niveau===EC?isoDay(a.Echeance):''),l=level(p,e,{echu:!!a&&late(a),avenir:Number(jour.slice(0,4))<periodYears(periode)[0]});
  return `<span class="pa-light ${cls||''}" title="Progression ${LIGHT[l]} · temps écoulé : ${e} %"><i class="pa-${l==='soon'?'none':l}" aria-hidden="true"></i><b>${p===null?'—':p+'&nbsp;%'}</b><span class="sr">, ${LIGHT[l]}</span></span>`;
 }
 const btn=(act,a,t)=>`<button type="button" class="linklike" data-pa="${act}" data-id="${a.id}">${t}</button>`;
 function extras(a){
  const all=actions(),parts=[];
  if(a.EntiteUID===BUREAU){
   const contrib=all.filter(x=>x.RattachementUID===a.UID);
   if(contrib.length)parts.push(`<small>Contributions des services : ${contrib.map(x=>`<button type="button" class="linklike" data-pa-entite="${esc(x.EntiteUID)}">${esc(nom(x.EntiteUID)+' · '+label(x))}</button> (${value(x,all)??0}&nbsp;%)`).join(', ')}</small>`);
  }else if(a.RattachementUID){const b=find(a.RattachementUID);parts.push(`<small>↳ Objectif du bureau : ${esc(b?label(b):'non accessible')}</small>`);}
  const travaux=[...projetsDe(a).map(p=>`<button type="button" class="linklike" data-pa-projet="${p.id}">${esc(p.Titre)}</button> (${H().avancement(p).pct}&nbsp;%)`),
   ...missionsDe(a).map(m=>`<button type="button" class="linklike" data-pa-mission="${m.id}">${esc(m.Intitule)}</button> (${H().avM(m)}&nbsp;%${H().retard(m)?', en retard':''})`)];
  if(travaux.length)parts.push(`<small>Missions et projets : ${travaux.join(', ')}</small>`);
  return parts.length?'<br>'+parts.join('<br>'):'';
 }
 /* L'action qui fait avancer l'élément reste visible, les autres sont dans le menu. */
 function actionsCell(a){
  const l=[],m=[],fort=(act,t)=>`<button type="button" class="secondary btn-s" data-pa="${act}" data-id="${a.id}">${t}</button>`,item=(act,t)=>`<button type="button" data-pa="${act}" data-id="${a.id}">${t}</button>`;
  const lieM=linkable('Missions'),lieP=linkable('Projets');
  if(a.Niveau===EC&&canProgress(a)){
   if(lieM)l.push(fort('mission','+ Mission'));
   if(lieP)l.push(fort('projet','+ Projet'));
   m.push(item('progress',fed(a)===null?'Saisir la progression':'Commenter'));
  }
  if(CHILD[a.Niveau]&&canEdit(a.EntiteUID))l.push(fort('child','+ '+CHILD[a.Niveau]));
  if((lieM||lieP)&&a.Niveau===EC)m.push(item('link','Rattacher un travail existant'));
  if(canEdit(a.EntiteUID))m.push(item('edit','Modifier'));
  return l.join('')+H().menu(m,'Autres actions : '+a.Titre);
 }
 const etat=a=>(a.Statut===ABANDON?' '+H().tag('Abandonnée','tag-wait'):'')+(late(a)?' '+H().tag('En retard','tag-late'):'');
 const detail=(t,v)=>v?`<small>${t} : ${esc(v)}</small>`:'';
 function rowGroup(a){
  return `<tr class="pa-row-${a.Niveau===LO?'lo':'cd'}"><th scope="row" colspan="3"><small class="pa-niv">${esc(a.Niveau)}</small>${esc(label(a))}${etat(a)}${extras(a)}</th><td class="pa-p">${light(value(a,actions()),a.Periode,'',a)}</td><td class="pa-act">${actionsCell(a)}</td></tr>`;
 }
 function rowEffect(a){
  return `<tr class="pa-row-ec"><td class="pa-t"><span class="pa-n">${esc(a.Numero||'')}</span><div>${esc(a.Titre)}${etat(a)}${detail('Indicateur',a.Indicateurs)}${detail('Commentaire',a.Commentaires)}${extras(a).replace(/^<br>/,'')}</div></td><td>${esc(a.ResponsableUID?H().personne(a.ResponsableUID):'—')}${a.Contributeurs?`<small>avec ${esc(a.Contributeurs)}</small>`:''}</td><td>${H().dFr(a.Echeance)}</td><td class="pa-p">${light(value(a,actions()),a.Periode,'',a)}</td><td class="pa-act">${actionsCell(a)}</td></tr>`;
 }
 /* Les éléments dont le supérieur manque restent visibles à la racine. */
 function rows(a){return (a.Niveau===EC?rowEffect(a):rowGroup(a))+childrenOf(a).map(rows).join('');}
 function render_(){
  if(!T().ensure())return;
  const host=$('#view'),head=`<div class="page-head"><div><h2>Plan d’action</h2></div>${window.PortailPlanGuide&&available()&&[BUREAU,...services()].some(canEdit)?'<button type="button" class="push" data-guide="start">Construire pas à pas</button>':''}</div>`;
  if(!available()){host.innerHTML=head+'<div class="notice" role="status">La table PlanActions n’existe pas encore dans le document Grist.</div>';return;}
  const guide=window.PortailPlanGuide;
  if(guide&&guide.active())return guide.view(host);
  const periods=[...new Set(actions().map(a=>a.Periode).filter(Boolean))].sort().reverse();
  if(!periods.includes(view.periode))view.periode=periods[0]||'';
  const all=actions(),scope=all.filter(a=>a.EntiteUID===view.entite&&a.Periode===view.periode);
  const roots=scope.filter(a=>!a.ParentUID||!scope.some(x=>x.UID===a.ParentUID)).sort(byNumero);
  const bureau=view.entite===BUREAU,orphans=bureau?0:scope.filter(a=>a.Niveau===CD&&live_(a)&&!linkedToBureau(a,all)).length;
  const chip=u=>`<button type="button" class="chip" data-pa-entite="${esc(u)}" aria-pressed="${view.entite===u}">${esc(nom(u))}</button>`;
  host.innerHTML=head+`<div class="filters">${periods.length?`<label>Période <select id="pa-period">${periods.map(p=>`<option ${p===view.periode?'selected':''}>${esc(p)}</option>`).join('')}</select></label>`:''}<div class="chips" role="group" aria-label="Niveau">${[BUREAU,...services()].map(chip).join('')}</div></div>
      ${orphans?`<div class="notice" role="status">${H().pl(orphans,'condition décisive reste','conditions décisives restent')} à rattacher à un objectif du bureau.</div>`:''}
   ${roots.length?`<section class="panel"><div class="pa-head"><h3>Plan ${esc(nom(view.entite))} ${esc(view.periode)}</h3>${light(planValue(roots,all),view.periode,'pa-big')}<span class="pa-temps">Temps écoulé : ${elapsed(view.periode,H().jourCourant())}&nbsp;%</span>${canEdit(view.entite)?`<span class="push h3-actions"><button type="button" class="secondary btn-s" data-pa="new">+ Ligne d’opération</button>${H().menu(['<button type="button" data-pa="periode">Modifier la période</button>'])}</span>`:''}</div><div class="tablewrap"><table class="pa-table"><thead><tr><th>Intitulé</th><th>Responsable</th><th>Échéance</th><th>Progression</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${roots.map(rows).join('')}</tbody></table></div></section>`:`<div class="vide"><p>Aucun plan pour ce niveau${view.periode?' sur '+esc(view.periode):''}.</p>${canEdit(view.entite)?'<button type="button" class="secondary" data-guide="start">Construire pas à pas</button>':''}</div>`}
   ${guide?guide.help:''}<p class="resume">Voyants, par rapport au temps écoulé : vert si la progression le suit, orange jusqu’à ${RETARD_TOLERE} points de retard, rouge au-delà ou si l’échéance est dépassée. Gris avant le début de la période ou sans progression. Un effet daté est comparé à sa propre échéance.</p>`;
  const y=$('#pa-period');if(y)y.onchange=()=>{view.periode=y.value;render();};
 }

 /* Synthèse pour l'accueil : plan de l'entité ou, à défaut, du premier niveau supérieur qui en possède un.
    La période retenue contient l'année en cours ; sinon, la plus récente. */
 function resumePlan(entite,annee,all){
  for(let u=String(entite||BUREAU);u.startsWith(BUREAU);u=u.slice(0,u.lastIndexOf(':'))){
   const miens=all.filter(a=>a.EntiteUID===u&&live_(a)&&a.Periode);if(!miens.length)continue;
   const periodes=[...new Set(miens.map(a=>a.Periode))].sort().reverse(),couvre=p=>{const [d,f]=periodYears(p);return d<=annee&&annee<=f;};
   const periode=periodes.find(couvre)||periodes[0],scope=miens.filter(a=>a.Periode===periode);
   const roots=scope.filter(a=>!a.ParentUID||!scope.some(x=>x.UID===a.ParentUID)).sort(byNumero);
   return {entite:u,periode,pct:planValue(roots,all)??0,lignes:roots.map(r=>({titre:label(r),pct:value(r,all)??0}))};
  }
  return null;
 }

 /* ---------- Saisie ---------- */
 const opt=(l,c)=>l.map(([v,t])=>`<option value="${esc(v)}" ${v===c?'selected':''}>${esc(t)}</option>`).join('');
 function nextNumber(niveau,parent){
  const siblings=actions().filter(a=>a.EntiteUID===view.entite&&a.Periode===view.periode&&a.Niveau===niveau&&(!parent||a.ParentUID===parent.UID));
  if(niveau!==EC)return PREFIX[niveau]+(siblings.length+1);
  return (String(parent.Numero||'').replace(/\D/g,'')||'1')+'.'+(siblings.length+1);
 }
 const bureauTargets=()=>actions().filter(a=>a.EntiteUID===BUREAU&&a.Niveau!==LO&&live_(a)).sort(byNumero).map(a=>{const p=find(a.ParentUID);return [a.UID,a.Periode+' · '+(p&&a.Niveau===EC?p.Numero+' > ':'')+label(a)];});
 function form(a,parent){
  const niveau=a?a.Niveau:parent?CHILD[parent.Niveau]:LO,ent=a?a.EntiteUID:parent?parent.EntiteUID:view.entite;
  const x=a||{Periode:parent?parent.Periode:view.periode||periodLabel(...periodYears('')),Numero:nextNumber(niveau,parent),ResponsableUID:''};
  const e=E(),input=(n,v,type)=>`<input name="${n}" type="${type||'text'}" value="${esc(v??'')}">`;
  e.dlg(a?'Modifier : '+niveau.toLowerCase():'Ajouter : '+niveau.toLowerCase(),
   `${parent?`<p>Sous : <strong>${esc(label(parent))}</strong></p>`:''}${e.field('Intitulé *',input('Titre',x.Titre))}
    <div class="ed-grid">${e.field('Numéro',input('Numero',x.Numero))}
    ${niveau===EC?e.field('Responsable',`<select name="ResponsableUID">${e.options(e.persons(),x.ResponsableUID,'—')}</select>`)+e.field('Échéance',input('Echeance',isoDay(x.Echeance),'date'))+(fed(x)===null?e.field('Progression (%)',`<input name="Progression" type="number" min="0" max="100" step="5" value="${declared(x)??''}">`,'Valeur utilisée tant qu’aucune mission ni aucun projet n’est rattaché.'):''):''}
    ${a?e.field('Statut',`<select name="Statut">${opt([['Active','Active'],[ABANDON,ABANDON]],x.Statut||'Active')}</select>`):''}</div>
    ${!a&&!parent?periodFields(x.Periode):''}
    ${niveau===EC?e.field('Contributeurs',input('Contributeurs',x.Contributeurs))+e.field('Indicateurs',e.area('Indicateurs',x.Indicateurs))+e.field('Commentaires',e.area('Commentaires',x.Commentaires)):''}
    ${ent!==BUREAU?e.field('Objectif du bureau (facultatif)',`<select name="RattachementUID"><option value="">À rattacher plus tard</option>${opt(bureauTargets(),x.RattachementUID)}</select>`):''}`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,v=n=>e.val(f,n);e.err('');
   if(!v('Titre'))return e.err('L’intitulé est obligatoire.');
   const periode=f.elements.Debut?periodRead(f):x.Periode;
   if(!periode)return e.err(PERIOD_ERR);
   const fields={Titre:v('Titre'),Numero:v('Numero'),Periode:periode,Statut:a?v('Statut'):'Active'};
   if(niveau===EC)Object.assign(fields,{ResponsableUID:v('ResponsableUID'),Echeance:e.dateOut(v('Echeance')),Contributeurs:v('Contributeurs'),Indicateurs:v('Indicateurs'),Commentaires:v('Commentaires')});
   if(f.elements.Progression)fields.Progression=v('Progression')===''?null:Math.min(100,Math.max(0,Number(v('Progression'))));
   if(f.elements.RattachementUID)fields.RattachementUID=v('RattachementUID');
   const uid=a?a.UID:e.stamp('PA:');
   const write=a?['UpdateRecord',TABLE,a.id,fields]:['AddRecord',TABLE,null,{UID:uid,Niveau:niveau,ParentUID:parent?parent.UID:'',EntiteUID:ent,...fields}];
   if(await e.apply([write,e.journal(TABLE,uid,a?a.id:0,a?'Modification':'Création',{Titre:fields.Titre})],'Plan d’action enregistré.')){view.periode=fields.Periode;render();}};
 }
 function progressForm(a){
  const e=E(),auto=fed(a)!==null;
  e.dlg(auto?'Commentaires':'Progression',`<p><strong>${esc(label(a))}</strong></p>${auto?`<p>Progression calculée à partir des missions et projets : <strong>${fed(a)}&nbsp;%</strong>.</p>`:e.field('Progression (%)',`<input name="Progression" type="number" min="0" max="100" step="5" value="${declared(a)??''}">`)}${e.field('Commentaires',e.area('Commentaires',a.Commentaires))}`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,p=e.val(f,'Progression');e.err('');
   if(auto)return void await e.apply([['UpdateRecord',TABLE,a.id,{Commentaires:e.val(f,'Commentaires')}],e.journal(TABLE,a.UID,a.id,'Commentaire',{})],'Commentaires enregistrés.');
   if(p===''||Number(p)<0||Number(p)>100)return e.err('Indiquez une progression entre 0 et 100.');
   await e.apply([['UpdateRecord',TABLE,a.id,{Progression:Number(p),Commentaires:e.val(f,'Commentaires')}],e.journal(TABLE,a.UID,a.id,'Progression',{Progression:[declared(a),Number(p)]})],'Progression enregistrée.');};
 }
 /* Change la période de tout le plan affiché ; les rattachements, portés par les identifiants, sont conservés. */
 function periodForm(){
  const e=E(),ancienne=view.periode,ent=view.entite;
  const rows=actions().filter(a=>a.EntiteUID===ent&&a.Periode===ancienne);
  e.dlg('Période du plan',`<p><strong>Plan ${esc(nom(ent))} ${esc(ancienne)}</strong> : ${H().pl(rows.length,"élément concerné","éléments concernés")}.</p>${periodFields(ancienne)}`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();e.err('');const periode=periodRead(ev.target);
   if(!periode)return e.err(PERIOD_ERR);
   if(periode===ancienne)return e.err('Aucun changement.');
   if(actions().some(a=>a.EntiteUID===ent&&a.Periode===periode))return e.err('Un plan existe déjà pour ce niveau sur la période '+periode+'.');
   view.periode=periode;
   const ok=await e.apply([...rows.map(a=>['UpdateRecord',TABLE,a.id,{Periode:periode}]),e.journal(TABLE,rows[0].UID,rows[0].id,'Période du plan',{Periode:[ancienne,periode]})],'Période modifiée.');
   if(!ok)view.periode=ancienne;};
 }
 function linkForm(a){
  const free=(t,can)=>linkable(t)?S().pm[t].filter(r=>r.ActionUID!==a.UID&&can(r)):[];
  const ps=free('Projets',H().canP),ms=free('Missions',H().canM).filter(m=>!H().closed(m));
  const actuel=r=>r.ActionUID?' (actuellement : '+((find(r.ActionUID)||{}).Numero||'autre élément')+')':'';
  const group=(t,l,n)=>l.length?`<optgroup label="${t}">${l.map(r=>`<option value="${t}:${r.id}">${esc(n(r)+actuel(r))}</option>`).join('')}</optgroup>`:'';
  E().dlg('Rattacher des travaux',`<p><strong>${esc(label(a))}</strong></p>${E().field('Projet ou mission',`<select name="Cible"><option value="">— Choisir —</option>${group('Projets',ps,p=>p.Titre)}${group('Missions',ms,m=>m.Intitule)}</select>`,'Seuls les éléments que vous pouvez modifier sont proposés.')}`);
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const [t,id]=E().val(ev.target,'Cible').split(':');if(!id)return E().err('Choisissez un projet ou une mission.');
   const r=S().pm[t].find(x=>x.id===Number(id));
   await E().apply([['UpdateRecord',t,r.id,{ActionUID:a.UID,ModifieLe:E().nowIso(),Version:Number(r.Version||1)+1}],E().journal(t,r.UID,r.id,'Rattachement au plan d’action',{Action:label(a)})],'Rattachement enregistré.');};
 }

 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-pa],[data-pa-entite],[data-pa-projet],[data-pa-mission]');if(!b)return;
  const d=b.dataset,a=d.id&&actions().find(x=>x.id===Number(d.id));
  if(d.paEntite!==undefined){view.entite=d.paEntite;return render();}
  if(d.paProjet){S().sel={t:'P',id:Number(d.paProjet)};tab='projets';return render();}
  if(d.paMission){S().sel={t:'M',id:Number(d.paMission)};tab='missions';return render();}
  if(d.pa==='new')return form(null,null);
  if(d.pa==='periode')return periodForm();
  if(!a)return;
  if(d.pa==='edit')return form(a,find(a.ParentUID));
  if(d.pa==='child')return form(null,a);
  if(d.pa==='progress')return progressForm(a);
  if(d.pa==='link')return linkForm(a);
  if(d.pa==='mission')return E().missionForm(null,'',a);
  if(d.pa==='projet')return E().projetForm(null,a);
 });

 /* Champ « Plan d'action » des formulaires de mission et de projet. */
 function options(current){
  return '<option value="">Aucun</option>'+actions().filter(a=>a.UID===current||(a.Niveau===EC&&live_(a))).slice().sort((a,b)=>String(b.Periode).localeCompare(String(a.Periode))||nom(a.EntiteUID).localeCompare(nom(b.EntiteUID),'fr')||byNumero(a,b)).map(a=>`<option value="${esc(a.UID)}" ${a.UID===current?'selected':''}>${esc(nom(a.EntiteUID)+' · '+label(a))}</option>`).join('');
 }
 const nameOf=uid=>{const a=find(uid);return a?nom(a.EntiteUID)+' · '+label(a):'';};

 const api={periodFields,periodRead,PERIOD_ERR,BUREAU,view,actions,nom,label,byNumero,services,canEdit,nextNumber,bureauTargets,projetsDe,missionsDe};

 window.PortailPlan={api,effetsOuverts:()=>actions().filter(a=>a.Niveau===EC&&live_(a)&&(value(a,actions())??0)<100),resumePlan,resume:ent=>available()?resumePlan(ent,H().today().getFullYear(),actions()):null,periodLabel,periodYears,elapsed,LO,CD,EC,mean,value,planValue,level,linkedToBureau,view:render_,available,linkable,options,nameOf};
})();
