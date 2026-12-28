/* Portail BPAC · Travaux : tous les documents joints aux missions et aux projets, réunis en une liste.
   Lecture seule : un document s'ajoute et se retire sur la fiche du travail. La liste se limite aux documents que Grist laisse lire au compte. */
(function(){
 'use strict';
 const FILTRES={q:'',type:'',service:''},DOSSIER='Espace documentaire';

 /* ---------- Logique pure ---------- */
 /* Du plus récent au plus ancien ; un document dont le travail n'est pas lisible est écarté. */
 const assembler=(documents,cible)=>documents.map(d=>({d,o:cible(d)})).filter(x=>x.o).sort((a,b)=>String(b.d.AjouteLe||'').localeCompare(String(a.d.AjouteLe||''))||b.d.id-a.d.id);
 const filtrer=(l,f,norme,texte)=>{const mots=norme(f.q||'').split(/\s+/).filter(Boolean);
  return l.filter(x=>(!f.type||(x.d.Type||'Autre')===f.type)&&(!f.service||x.o.EntitePiloteUID===f.service)&&(!mots.length||(t=>mots.every(m=>t.includes(m)))(norme(texte(x)))));};

 /* ---------- Contexte ---------- */
 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state;
 const f={...FILTRES};
 const visible=()=>!S().missing.has('Documents');
 const titre=o=>o.Intitule||o.Titre,nomType=t=>t===DOSSIER?'Dossier partagé':t;
 const tous=()=>visible()?assembler(S().pm.Documents,d=>H().byUid(d.MissionUID?'Missions':'Projets',d.MissionUID||d.ProjetUID)):[];
 const filtres=()=>filtrer(tous(),f,C.norm,({d,o})=>[d.Titre,d.Description,nomType(d.Type),d.Source,titre(o),H().personne(d.AjouteParUID)].join(' '));

 /* ---------- Affichage ---------- */
 const lien=o=>`<button type="button" class="linklike" data-pm-${o.Titre===undefined?'mission':'projet'}="${o.id}">${esc(titre(o))}</button>`;
 const ligne=({d,o})=>`<tr><td>${H().docLink(d)}${d.Description?`<small>${esc(d.Description)}</small>`:''}</td><td>${lien(o)}<small>${esc(H().entite(o.EntitePiloteUID))}</small></td><td>${esc(nomType(d.Type||'Autre'))}<small>${esc(d.Source||'')}</small></td><td>${H().dFr(d.AjouteLe)}<small>${esc(H().personne(d.AjouteParUID))}</small></td></tr>`;
 const choix=(k,nom,tout,l)=>`<select id="bf-${k}" aria-label="${nom}"><option value="">${tout}</option>${l.map(([v,t])=>`<option value="${esc(v)}" ${v===f[k]?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
 function view(){
  const l=tous(),r=filtres(),actif=Object.keys(FILTRES).some(k=>f[k]),uniques=(g,n)=>[...new Set(l.map(g).filter(Boolean))].map(v=>[v,n(v)]).sort((a,b)=>a[1].localeCompare(b[1],'fr')),espace=H().espaceService();
  const effacer=c=>`<button type="button" class="${c}" data-document-reset>Réinitialiser les filtres</button>`;
  return `<div class="bar"><input id="bf-q" type="search" aria-label="Rechercher un document" placeholder="Rechercher un document…" value="${esc(f.q)}"></div>
  <div class="filters">${choix('type','Type de document','Tous les types',uniques(x=>x.d.Type||'Autre',nomType))}${choix('service','Service pilote','Tous les services',uniques(x=>x.o.EntitePiloteUID,u=>H().entite(u)))}${espace?`<a class="bib-espace" href="${esc(espace)}" target="_blank" rel="noopener noreferrer">Ouvrir « Fichiers » du service</a>`:''}</div>
  <p class="resume" role="status">${r.length?H().pl(r.length,'document','documents')+(actif?' · '+effacer('linklike'):''):''}</p>
  <section class="panel">${r.length?`<div class="tablewrap"><table class="rtable bibliotheque"><thead><tr><th>Document</th><th>Travail</th><th>Type</th><th>Ajouté</th></tr></thead><tbody>${r.map(ligne).join('')}</tbody></table></div>`:`<div class="vide"><p>${actif?'Aucun résultat pour ces filtres.':'Aucun document pour l’instant. Un document s’ajoute depuis la fiche d’une mission ou d’un projet.'}</p>${actif?effacer('secondary'):''}</div>`}</section>`;
 }
 function reset(){Object.assign(f,FILTRES);}
 function bind(){
  const q=$('#bf-q');if(!q)return;
  q.oninput=()=>{f.q=q.value;render();const n=$('#bf-q');n.focus();n.setSelectionRange(n.value.length,n.value.length);};
  ['type','service'].forEach(k=>{const e=$('#bf-'+k);e.onchange=()=>{f[k]=e.value;render();$('#bf-'+k).focus({preventScroll:true});};});
  document.querySelectorAll('[data-document-reset]').forEach(b=>b.onclick=()=>{reset();render();$('#bf-q').focus();});
 }
 window.PortailDocuments={assembler,filtrer,visible,nombre:()=>tous().length,view,bind,reset};
})();
