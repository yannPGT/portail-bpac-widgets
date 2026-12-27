/* Portail BPAC · Travaux : fil d'échanges d'une mission ou d'un projet (messages, décisions, arbitrages, blocages).
   Une ligne de Messages par contribution. Un arbitrage ou un blocage reste ouvert tant que ClosLe est vide.
   Les droits réels sont ceux des règles d'accès Grist ; les boutons affichés ne sont que des indications. */
(function(){
 'use strict';
 const BUREAU='E:DGSCGC:BPAC',RESERVEES=['Restreint','Chefferie'],VISIBLES=5,LONGUEUR_MAX=4000,INACTIVITE_JOURS=30,JOUR=86400000;
 const SANS_SUITE=['Suspendue','Terminée','Annulée'];

 /* ---------- Logique pure ---------- */
 const isMission=o=>o.Titre===undefined;
 const cle=o=>isMission(o)?'MissionUID':'ProjetUID';
 const mentionnes=m=>String(m.Mentions||'').split(/\s+/).filter(Boolean);
 const ouvert=m=>['Arbitrage','Blocage'].includes(m.Nature)&&!m.ClosLe;
 /* Le blocage se lève par ceux qui font avancer le travail ; l'arbitrage n'est rendu que par la personne sollicitée. */
 function gestes(m,{moi,editeur,clos}){
  if(!moi||clos)return [];
  if(m.Nature==='Message')return m.AuteurUID===moi?['supprimer']:[];
  if(!ouvert(m))return [];
  if(m.Nature==='Blocage')return editeur||[m.AuteurUID,m.AttenduDe].includes(moi)?['lever']:[];
  return m.AttenduDe===moi?['arbitrer']:m.AuteurUID===moi?['retirer']:[];
 }
 /* Dernier signe d'activité : fiche, journal, échanges, avis et validations. */
 function derniereActivite(o,sources){
  const k=cle(o),siens=l=>(l||[]).filter(x=>x[k]===o.UID),t=v=>v===null||v===undefined||v===''?'':typeof v==='number'?new Date(v*1000).toISOString():String(v);
  return [o.CreeLe,o.ModifieLe,...(sources.historique||[]).filter(x=>x.UIDCible===o.UID).map(x=>x.Date),...siens(sources.messages).flatMap(m=>[m.CreeLe,m.ClosLe]),
   ...siens(sources.avis).flatMap(a=>[a.DemandeLe,a.RenduLe]),...siens(sources.validations).map(v=>v.Le)].map(t).filter(Boolean).sort().pop()||'';
 }
 /* Travail engagé, non suspendu et sans mise à jour depuis le délai fixé. Une date inconnue ne conclut à rien. */
 const estInactif=(o,derniere,maintenant,jours)=>!!derniere&&o.Statut!=='À engager'&&!SANS_SUITE.includes(o.Statut)&&maintenant-new Date(derniere).getTime()>=jours*JOUR;
 /* Personnes qui peuvent lire la cible, donc être prévenues. Une mention n'ouvre aucun accès. */
 function lecteurs({visibilite,service,concernes,membres}){
  const chefs=membres.filter(p=>p.ent===BUREAU&&p.encadrant),autres=visibilite==='Bureau'?membres:visibilite==='Service'?membres.filter(p=>p.ent===service):[];
  return [...new Set([...concernes,...chefs.map(p=>p.uid),...autres.map(p=>p.uid)].filter(Boolean))];
 }

 /* ---------- Contexte ---------- */
 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state,E=()=>window.PortailEdition;
 const me=()=>S().me.uid,active=()=>!S().missing.has('Messages');
 const messages=()=>S().pm.Messages||[];
 const messagesDe=o=>messages().filter(m=>m[cle(o)]===o.UID).sort((a,b)=>a.id-b.id);
 const cible=m=>H().byUid(m.MissionUID?'Missions':'Projets',m.MissionUID||m.ProjetUID);
 const clos=o=>isMission(o)?H().closed(o):['Terminé','Archivé'].includes(o.Statut);
 const editeur=o=>isMission(o)?H().canM(o):H().canP(o);
 /* Un projet peut n'être lisible qu'en partie, par une de ses missions : ses échanges restent alors fermés. */
 const participe=o=>{const x=H().meOpt();return !!me()&&x.profil!=='Lecteur'&&(isMission(o)||!x.perm||x.perm.PC.has(o.id));};
 const parametre=(k,defaut)=>{const n=Number((S().pm.Parametres.find(r=>r.Cle===k)||{}).Valeur);return n>0?n:defaut;};
 const jourLocal=d=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(d);
 const valide=a=>a.PersonneUID&&(!a.DateFin||H().jourDe(a.DateFin)>=jourLocal(new Date()));
 function destinataires(o){
  const h=H(),pm=S().pm,duProjet=p=>p?[p.ResponsableUID,p.SuperviseurUID,p.ValideurUID,...pm.ProjetsAcces.filter(a=>a.ProjetUID===p.UID&&valide(a)).map(a=>a.PersonneUID)]:[];
  const nominatifs=isMission(o)?[o.ResponsableUID,h.supUid(o),h.valUid(o),...pm.MissionsAcces.filter(a=>a.MissionUID===o.UID&&valide(a)).map(a=>a.PersonneUID),...(RESERVEES.includes(o.Visibilite)?[]:duProjet(h.byUid('Projets',o.ProjetUID)))]:duProjet(o);
  return lecteurs({visibilite:o.Visibilite,service:o.EntitePiloteUID,concernes:nominatifs,membres:window.PortailConges.membresActifs()}).filter(u=>u!==me()).map(u=>[u,h.personne(u)]).sort((a,b)=>a[1].localeCompare(b[1],'fr'));
 }
 const ouverts=o=>active()&&!clos(o)?messagesDe(o).filter(ouvert):[];
 const bloquee=o=>ouverts(o).some(m=>m.Nature==='Blocage');
 const tagHtml=o=>bloquee(o)?' '+H().tag('Bloquée','tag-wait'):'';
 const activite=o=>derniereActivite(o,{historique:S().pm.Historique,messages:messages(),avis:S().pm.Avis,validations:S().pm.Validations});
 const inactive=m=>estInactif(m,activite(m),Date.now(),parametre('DossierDormantJours',INACTIVITE_JOURS));
 /* Accueil et alertes : arbitrages à rendre et blocages dont la levée est attendue de la personne. */
 function pending(o){
  const m=me()&&ouverts(o).find(x=>x.AttenduDe===me());
  return m?{rang:0,motif:m.Nature==='Arbitrage'?'Arbitrage attendu':'Blocage à lever',cls:'tag-run'}:null;
 }

 /* ---------- Fiche ---------- */
 const GESTES={supprimer:'Supprimer',lever:'Lever le blocage',arbitrer:'Rendre l’arbitrage',retirer:'Retirer la demande'};
 const gestesDe=(m,o)=>gestes(m,{moi:me(),editeur:editeur(o),clos:clos(o)});
 const bouton=(k,m,cls)=>`<button type="button" class="${cls}" data-msg="${k}" data-id="${m.id}">${GESTES[k]}</button>`;
 const signature=m=>`${esc(H().personne(m.AuteurUID))}, le ${H().dFr(m.CreeLe)}`;
 /* Points ouverts en tête de fiche : ce qui empêche d'avancer se voit avant le contenu. */
 function bandeau(o){
  const l=ouverts(o);if(!l.length)return '';
  return `<div class="points">${l.map(m=>`<div class="notice point"><div><p><strong>${m.Nature==='Blocage'?'Blocage signalé':'Arbitrage demandé'}</strong>${m.AttenduDe?' · attendu de '+esc(H().personne(m.AttenduDe)):''}</p><p class="pre">${esc(m.Texte)}</p><small>${signature(m)}</small></div>${gestesDe(m,o).map(k=>bouton(k,m,'secondary btn-s')).join('')}</div>`).join('')}</div>`;
 }
 const TITRES={'Décision':'Décision','Arbitrage':'Arbitrage','Blocage':'Blocage'};
 const issue=m=>m.Nature==='Blocage'?'Levé':m.ClosParUID===m.AttenduDe?'Rendu':'Demande retirée';
 function ligne(m,o){
  const t=TITRES[m.Nature],p=mentionnes(m),fini=['Arbitrage','Blocage'].includes(m.Nature)&&m.ClosLe,g=gestesDe(m,o).filter(k=>k==='supprimer');
  return `<li><p><strong>${esc(H().personne(m.AuteurUID))}</strong> <small>${H().dFr(m.CreeLe)}</small>${t?' '+H().tag(t,m.Nature==='Décision'?'tag-done':fini?'':'tag-wait'):''}</p><p class="pre">${esc(m.Texte)}</p>${p.length?`<small>À l’attention de ${p.map(u=>esc(H().personne(u))).join(', ')}</small>`:''}
   ${fini?`<blockquote class="pre">${m.Reponse?esc(m.Reponse)+'\n':''}<small>${issue(m)} par ${esc(H().personne(m.ClosParUID))}, le ${H().dFr(m.ClosLe)}</small></blockquote>`:''}${g.map(k=>bouton(k,m,'linklike')).join('')}</li>`;
 }
 function panel(o){
  if(!active()||(!isMission(o)&&!participe(o)&&!messagesDe(o).length))return '';
  const l=messagesDe(o),ecrit=participe(o)&&!clos(o),ed=ecrit&&editeur(o),avant=l.slice(0,-VISIBLES),k=isMission(o)?'mission':'projet';
  const b=(n,t,c)=>`<button type="button" class="${c||''}" data-msg="ecrire" data-nature="${n}" data-kind="${k}" data-id="${o.id}">${t}</button>`;
  const act=ecrit?`<span class="h3-actions">${b('Message','Écrire','secondary btn-s')}${ed?H().menu([b('Décision','Consigner une décision'),b('Arbitrage','Demander un arbitrage'),b('Blocage','Signaler un blocage')],'Autres échanges'):''}</span>`:'';
  if(!l.length&&!ecrit)return '';
  return `<section class="panel"><h3><span>Échanges <small>${l.length||''}</small></span>${act}</h3>${avant.length?`<details class="suivi-avant"><summary>${H().pl(avant.length,'échange antérieur','échanges antérieurs')}</summary><ul class="plist fil">${avant.map(m=>ligne(m,o)).join('')}</ul></details>`:''}${l.length?`<ul class="plist fil">${l.slice(-VISIBLES).map(m=>ligne(m,o)).join('')}</ul>`:'<p class="empty">Aucun échange pour l’instant.</p>'}</section>`;
 }
 const rares=o=>active()&&editeur(o)&&participe(o)&&!clos(o)&&!bloquee(o)?[[`data-msg="ecrire" data-nature="Blocage" data-kind="${isMission(o)?'mission':'projet'}" data-id="${o.id}"`,'Signaler un blocage']]:[];

 /* ---------- Saisie ---------- */
 const FORMES={
  'Message':{titre:'Écrire un message',champ:'Message *',bouton:'Publier',fait:'Message publié.'},
  'Décision':{titre:'Consigner une décision',champ:'Décision prise *',aide:'Indiquez qui a décidé, dans quel cadre et ce qui en découle. Une décision consignée ne peut plus être modifiée.',bouton:'Consigner',fait:'Décision consignée.'},
  'Arbitrage':{titre:'Demander un arbitrage',champ:'Point à trancher *',aide:'Présentez les options et votre recommandation.',attendu:'Arbitrage attendu de *',bouton:'Demander',fait:'Arbitrage demandé.'},
  'Blocage':{titre:'Signaler un blocage',champ:'Ce qui empêche d’avancer *',attendu:'Déblocage attendu de',aide:'Le travail porte la mention « Bloquée » jusqu’à la levée du blocage. Son statut ne change pas.',bouton:'Signaler',fait:'Blocage signalé.'}
 };
 function ecrire(o,nature){
  const e=E(),h=H(),f=FORMES[nature],l=destinataires(o),defaut=nature==='Arbitrage'?[isMission(o)?h.supUid(o):o.SuperviseurUID,isMission(o)?h.valUid(o):o.ValideurUID].find(u=>l.some(x=>x[0]===u))||'':'';
  e.dlg(f.titre,`<p><strong>${esc(o.Intitule||o.Titre)}</strong></p>${e.field(f.champ,e.area('Texte','').replace('rows="3"','rows="5"'),f.aide)}
   ${f.attendu?e.field(f.attendu,`<select name="AttenduDe">${e.options(l,defaut,nature==='Arbitrage'?'— Choisir —':'Personne en particulier')}</select>`):''}
   ${l.length?`<details class="plus-options"><summary>Prévenir des personnes</summary><fieldset class="choix cols"><legend class="sr">Personnes à prévenir</legend>${l.map(([u,n])=>`<label><input type="checkbox" name="Mentions" value="${esc(u)}"><span>${esc(n)}</span></label>`).join('')}</fieldset><small>Seules les personnes qui ont déjà accès à ce travail sont proposées. Elles sont averties dans le portail, sans courriel.</small></details>`:''}`);
  $('#ed-form button[type=submit]').textContent=f.bouton;$('#ed-form').elements.Texte.focus();
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const el=ev.target,texte=e.val(el,'Texte'),attendu=e.val(el,'AttenduDe'),qui=[...el.querySelectorAll('[name=Mentions]:checked')].map(x=>x.value).filter(u=>u!==attendu);e.err('');
   if(!texte)return e.err('Le texte est obligatoire.');
   if(texte.length>LONGUEUR_MAX)return e.err('Le texte dépasse '+LONGUEUR_MAX+' caractères : joignez plutôt un document.');
   if(nature==='Arbitrage'&&!attendu)return e.err('Indiquez de qui l’arbitrage est attendu.');
   await e.apply([['AddRecord','Messages',null,{UID:e.stamp('MSG:'),MissionUID:'',ProjetUID:'',[cle(o)]:o.UID,Nature:nature,Texte:texte,AuteurUID:me(),CreeLe:e.nowIso(),Mentions:qui.join(' '),AttenduDe:attendu,ClosLe:'',ClosParUID:'',Reponse:''}]],f.fait);};
 }
 const depasse=async m=>{const x=(await E().freshAll('Messages')).find(r=>r.id===m.id);return !x||!ouvert(x);};
 const cloture=(m,reponse)=>['UpdateRecord','Messages',m.id,{ClosLe:E().nowIso(),ClosParUID:me(),Reponse:reponse}];
 function clore(m,k){
  const e=E(),arbitre=k==='arbitrer';
  e.dlg(GESTES[k],`<p class="contexte pre">${esc(m.Texte)}</p><p><small>${signature(m)}</small></p>${e.field(arbitre?'Arbitrage rendu *':'Solution retenue',e.area('Reponse',''),arbitre?'L’arbitrage rendu ne peut plus être modifié.':'')}`);
  $('#ed-form button[type=submit]').textContent=GESTES[k];
  $('#ed-form').onsubmit=async ev=>{ev.preventDefault();const r=e.val(ev.target,'Reponse');e.err('');
   if(arbitre&&!r)return e.err('Précisez votre arbitrage.');
   if(await depasse(m))return e.err('Ce point a été traité entre-temps. Fermez, puis actualisez les données.');
   await e.apply([cloture(m,r)],arbitre?'Arbitrage rendu.':'Blocage levé.');};
 }
 async function geste(m,k){
  if(k==='supprimer')return confirm('Supprimer ce message ?')&&E().apply([['RemoveRecord','Messages',m.id]],'Message supprimé.');
  if(k!=='retirer')return clore(m,k);
  if(!confirm('Retirer cette demande d’arbitrage ?'))return;
  if(await depasse(m))return say('Demande déjà traitée : actualisez les données.');
  return E().apply([cloture(m,'')],'Demande retirée.');
 }
 if(typeof document!=='undefined')document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-msg]');if(!b)return;const id=Number(b.dataset.id);
  if(b.dataset.msg==='ecrire'){const o=S().pm[b.dataset.kind==='mission'?'Missions':'Projets'].find(x=>x.id===id);return o&&ecrire(o,b.dataset.nature);}
  const m=messages().find(x=>x.id===id);if(m)return geste(m,b.dataset.msg);
 });
 window.PortailEchanges={mentionnes,ouvert,gestes,derniereActivite,estInactif,lecteurs,active,cible,messages,ouverts,bloquee,inactive,parametre,pending,tag:tagHtml,bandeau,panel,rares};
})();
