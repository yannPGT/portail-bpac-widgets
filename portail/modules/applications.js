/* Portail BPAC · onglet Applications : liens du bureau, tenus dans la table Grist « Applications », puis outils de LaSuite.
   Les adresses du bureau ne figurent pas dans ce code, qui est public. */
(function(){
 'use strict';
 const TEMPORAIRE='Liens temporaires',PAR_DEFAUT='Applications du BPAC';
 /* Adresses et icônes officielles relevées sur lasuite.numerique.gouv.fr le 27/12/2026. */
 const LASUITE=[
  ['tchap','Tchap','Messagerie instantanée','https://www.tchap.gouv.fr/'],
  ['visio','Visio','Réunions en ligne','https://visio.numerique.gouv.fr/'],
  ['messagerie','Messagerie','Courriel professionnel','https://messagerie.numerique.gouv.fr/'],
  ['fichiers','Fichiers','Stockage et partage','https://fichiers.numerique.gouv.fr/'],
  ['docs','Docs','Rédaction collaborative','https://docs.numerique.gouv.fr/'],
  ['grist','Grist','Tableurs et bases de données','https://grist.numerique.gouv.fr/'],
  ['francetransfert','FranceTransfert','Envoi de fichiers volumineux','https://francetransfert.numerique.gouv.fr/'],
  ['assistant','L’Assistant','Assistant conversationnel','https://assistant.numerique.gouv.fr/home'],
  ['transcripts','Transcripts','Transcription de réunions','https://transcripts.numerique.gouv.fr/']];
 /* Pictogrammes du BPAC, tracés sur une grille de 24. */
 const PICTOS={
  reseau:'<circle cx="12" cy="12" r="2.6"/><circle cx="5" cy="6" r="1.9"/><circle cx="19" cy="6" r="1.9"/><circle cx="5" cy="18" r="1.9"/><circle cx="19" cy="18" r="1.9"/><path d="M6.5 7.3l3.4 3M17.5 7.3l-3.4 3M6.5 16.7l3.4-3M17.5 16.7l-3.4-3"/>',
  statistiques:'<path d="M4 4v16h16"/><path d="M8.5 16v-4M12.5 16V8M16.5 16v-6"/>',
  retex:'<path d="M19.5 12a7.5 7.5 0 1 1-2.6-5.7"/><path d="M17.6 2.8v3.9h-3.9"/><path d="M8.8 12.2l2.3 2.3 4.2-4.6"/>',
  bibliotheque:'<path d="M4 5h4v15H4zM8 5h4v15H8z"/><path d="M13.6 6.2l3.8-1.1 3.8 13.8-3.8 1.1z"/><path d="M4 9h8"/>',
  actualites:'<path d="M4 10v4h3l8 4V6L7 10z"/><path d="M7.5 14.2l1.2 5h2.4l-1-4"/><path d="M18 9.5a3.6 3.6 0 0 1 0 5"/>',
  equipe:'<circle cx="12" cy="8" r="2.8"/><path d="M6.8 19c0-3.4 2.1-5.4 5.2-5.4s5.2 2 5.2 5.4z"/><circle cx="5" cy="10" r="1.9"/><circle cx="19" cy="10" r="1.9"/><path d="M2 17c0-2 1-3.4 2.8-3.7M22 17c0-2-1-3.4-2.8-3.7"/>',
  planification:'<path d="M6 5h12v16H6z"/><path d="M9.5 3h5v3.6h-5z"/><path d="M9 11l1 1 1.8-2M9 16l1 1 1.8-2M14 11.3h1.8M14 16.3h1.8"/>',
  protection:'<path d="M12 3l8 2.8v5.6c0 4.6-3.2 8-8 9.6-4.8-1.6-8-5-8-9.6V5.8z"/><path d="M8.2 12L12 8.6l3.8 3.4M9.6 11v4.6h4.8V11"/>',
  montagne:'<path d="M2.5 19L9 7l4 7.2L15.5 10l6 9z"/><path d="M7.2 10.4L9 11.8l1.7-1.6"/>',
  virus:'<circle cx="12" cy="12" r="4.6"/><path d="M12 7.4V3.5M12 20.5v-3.9M7.4 12H3.5M20.5 12h-3.9M8.7 8.7L6 6M18 18l-2.7-2.7M8.7 15.3L6 18M18 6l-2.7 2.7"/><path d="M10.4 11h.01M13.5 12.8h.01"/>',
  lien:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>'};

 /* ---------- Logique pure ---------- */
 const jourDe=v=>!v?'':typeof v==='number'?new Date(v*1000).toISOString().slice(0,10):String(v).slice(0,10);
 /* Regroupe les liens valides par rubrique, dans l'ordre de saisie ; un lien dont la date de fin est passée n'apparaît plus. */
 function rubriques(lignes,aujourdhui){
  const l=lignes.filter(x=>x.Titre&&/^https:\/\//i.test(String(x.Url||'').trim())&&(!jourDe(x.DateFin)||jourDe(x.DateFin)>=aujourdhui)).sort((a,b)=>(Number(a.Ordre)||999)-(Number(b.Ordre)||999)||String(a.Titre).localeCompare(String(b.Titre),'fr')),m=new Map();
  l.forEach(x=>{const r=x.Rubrique||PAR_DEFAUT;m.set(r,[...(m.get(r)||[]),x]);});
  return [...m];
 }

 /* ---------- Affichage ---------- */
 const picto=(cle,temporaire)=>`<svg class="picto${temporaire?' temp':''}" viewBox="0 0 24 24" aria-hidden="true">${PICTOS[cle]||PICTOS.lien}</svg>`;
 const tuile=(url,icone,titre,detail)=>`<li><a class="tuile" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icone}<span><strong>${esc(titre)}</strong>${detail?`<small>${esc(detail)}</small>`:''}</span><span class="sr"> (nouvel onglet)</span></a></li>`;
 const groupe=(titre,tuiles,i)=>`<section aria-labelledby="app-${i}"><h3 id="app-${i}" class="app-t">${esc(titre)}</h3><ul class="tuiles">${tuiles.join('')}</ul></section>`;
 function view(){
  if(!window.PortailTravaux.ensure())return;
  const S=window.PortailTravaux.state,H=window.PortailTravaux.helpers,absente=S.missing.has('Applications');
  const groupes=rubriques(S.pm.Applications||[],H.today().toLocaleDateString('fr-CA')).map(([r,l],i)=>groupe(r,l.map(x=>tuile(String(x.Url).trim(),picto(x.Icone,r===TEMPORAIRE),x.Titre,[x.Description,jourDe(x.DateFin)&&'jusqu’au '+H.dFr(jourDe(x.DateFin))].filter(Boolean).join(' · '))),i));
  $('#view').innerHTML=`<div class="page-head"><h2>Applications</h2></div>${absente?'<div class="notice" role="status">Les liens du bureau apparaîtront ici dès que la table Applications existera dans le document Grist.</div>':''}
   ${groupes.join('')}${groupe('LaSuite numérique',LASUITE.map(([f,t,d,u])=>tuile(u,`<img src="icones/${f}.svg" alt="" width="40" height="40">`,t,d)),'lasuite')}`;
 }
 window.PortailApplications={rubriques,view};
})();
