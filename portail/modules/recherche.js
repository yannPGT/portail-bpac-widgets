/* Portail BPAC · recherche dans tout le portail : missions, projets, échanges, documents, plan d'action, annuaire, applications.
   Elle porte sur les données déjà lues, donc sur ce que le compte peut consulter. */
(function(){
 'use strict';
 const PAR_GROUPE=6,MINIMUM=2,ORDRE=['Missions','Projets','Échanges','Documents','Plan d’action','Personnes','Services','Applications'];
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,' ').toLowerCase();
 /* Tous les mots doivent être présents ; un titre qui commence par la recherche passe devant, puis un titre qui la contient. */
 function chercher(q,elements){
  const mots=norm(q).split(/\s+/).filter(Boolean),phrase=mots.join(' ');if(phrase.length<MINIMUM)return [];
  const l=elements.map(e=>{const t=norm(e.titre),tout=t+' '+norm(e.texte);return {e,rang:!mots.every(m=>tout.includes(m))?-1:t.startsWith(phrase)?0:mots.every(m=>t.includes(m))?1:2};}).filter(x=>x.rang>=0);
  return ORDRE.map(groupe=>({groupe,l:l.filter(x=>x.e.groupe===groupe).sort((a,b)=>a.rang-b.rang||a.e.titre.localeCompare(b.e.titre,'fr')).map(x=>x.e)})).filter(g=>g.l.length);
 }

 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state;
 let elements=[],trouves=[];
 function index(){
  const h=H(),pm=S().pm,l=[],pose=(groupe,titre,detail,texte,va)=>{if(titre)l.push({groupe,titre:String(titre),detail,texte,va});};
  const fiche=(t,o)=>()=>{S().sel={t,id:o.id};tab=t==='M'?'missions':'projets';render();},cible=x=>h.byUid(x.MissionUID?'Missions':'Projets',x.MissionUID||x.ProjetUID),ouvre=o=>o?fiche(o.Titre===undefined?'M':'P',o):null;
  pm.Missions.forEach(m=>pose('Missions',m.Intitule,[h.ref(m,'M'),m.Statut,h.personne(m.ResponsableUID)].join(' · '),[h.ref(m,'M'),m.Attendus,m.Contexte,m.Resultat,h.personne(m.ResponsableUID)].join(' '),fiche('M',m)));
  pm.Projets.forEach(p=>pose('Projets',p.Titre,[h.ref(p,'P'),p.Statut,h.personne(p.ResponsableUID)].join(' · '),[h.ref(p,'P'),p.Objectifs,p.Attendus,h.personne(p.ResponsableUID)].join(' '),fiche('P',p)));
  (pm.Messages||[]).forEach(m=>{const o=cible(m);if(o)pose('Échanges',m.Texte,`${h.personne(m.AuteurUID)}, le ${h.dFr(m.CreeLe)} · ${o.Intitule||o.Titre}`,(m.Reponse||'')+' '+h.personne(m.AuteurUID),ouvre(o));});
  pm.Documents.forEach(d=>{const o=cible(d);if(o)pose('Documents',d.Titre,o.Intitule||o.Titre,d.Description,ouvre(o));});
  (pm.PlanActions||[]).forEach(a=>pose('Plan d’action',(a.Numero?a.Numero+' · ':'')+a.Titre,[a.Niveau,a.Periode].filter(Boolean).join(' · '),a.Commentaires,()=>{Object.assign(window.PortailPlan.api.view,{entite:a.EntiteUID,periode:a.Periode});S().sel=null;tab='plan';render();}));
  const ents=new Map((fullData.Entites||[]).map(e=>[e.id,e]));
  /* Même destination que les liens de contact de l'annuaire : le service, dans son territoire. */
  const annuaire=e=>e?()=>{S().sel=null;search=zone=kind='';selected=e.Territoire?fullData.Territoires.find(t=>t.id===e.Territoire)?.UID:e.Type==='Zonal'?'Z:'+e.Zone:'E:'+e.id;tab='directory';render();}:null;
  (fullData.Personnes||[]).filter(p=>C.active(p)).forEach(p=>{const e=ents.get(p.Entite),va=annuaire(e);if(va)pose('Personnes',[p.Prenom,p.Nom].filter(Boolean).join(' '),[p.Fonction,e.Sigle||e.Libelle].filter(Boolean).join(' · '),[p.Fonction,e.Libelle,e.Sigle].join(' '),va);});
  (fullData.Entites||[]).filter(e=>C.active(e)).forEach(e=>pose('Services',e.Libelle,[e.Sigle!==e.Libelle&&e.Sigle,e.Type].filter(Boolean).join(' · '),e.Sigle,annuaire(e)));
  (pm.Applications||[]).filter(a=>/^https:/i.test(a.Url||'')).forEach(a=>pose('Applications',a.Titre,a.Description,'',()=>window.open(a.Url,'_blank','noopener')));
  return l;
 }
 const court=t=>t.length>110?t.slice(0,109)+'…':t;
 function affiche(q){
  const gs=chercher(q,elements);trouves=[];
  const n=gs.reduce((s,g)=>s+g.l.length,0);
  $('#rech-n').textContent=norm(q).trim().length<MINIMUM?'':n?H().pl(n,'résultat','résultats'):'Aucun résultat';
  $('#rech-l').innerHTML=gs.map(g=>`<section><h3>${g.groupe} <small>${g.l.length>PAR_GROUPE?`${PAR_GROUPE} sur ${g.l.length}`:g.l.length}</small></h3><ul>${g.l.slice(0,PAR_GROUPE).map(e=>{trouves.push(e);return `<li><button type="button" class="res" data-rech="${trouves.length-1}"><strong>${esc(court(e.titre))}</strong><small>${esc(e.detail||'')}</small></button></li>`;}).join('')}</ul></section>`).join('');
 }
 function ouvrir(){
  if(!S().ready||$('#modal').open)return;
  elements=index();
  openDialog('Rechercher dans le portail','<div class="rech"><input id="rech-q" type="search" aria-label="Rechercher dans le portail" placeholder="Mission, personne, document, échange…" autocomplete="off"><p id="rech-n" class="muted" role="status"></p><div id="rech-l"></div></div>');
  const q=$('#rech-q');q.focus();q.oninput=()=>affiche(q.value);
  q.onkeydown=ev=>{if(ev.key==='Enter'&&trouves[0]&&q.value.trim())aller(0);};
 }
 function aller(i){const e=trouves[i];if(!e)return;$('#modal').close();e.va();}
 if(typeof document!=='undefined'){
  document.addEventListener('click',ev=>{const b=ev.target.closest('[data-rech]');if(b)return b.dataset.rech==='ouvrir'?ouvrir():aller(Number(b.dataset.rech));});
  document.addEventListener('keydown',ev=>{if((ev.ctrlKey||ev.metaKey)&&!ev.shiftKey&&!ev.altKey&&ev.key.toLowerCase()==='k'){ev.preventDefault();ouvrir();}});
 }
 window.PortailRecherche={chercher};
})();
