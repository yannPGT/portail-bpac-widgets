/* Couverture des contacts, à gauche de la liste de l'annuaire : chaque indicateur filtre la liste sur les territoires à compléter.
   Mêmes calculs que l'ancien widget contacts (C.metrics, C.zoneStatus), sans cartographie. */
(()=>{
 const INDICATEURS=[['contact','Au moins un contact','sans contact'],['email','Courriel utilisable','sans courriel'],['person','Personne active','sans personne'],['generic','Adresse générique','sans adresse générique']];
 let filtre='';
 const enZone=l=>zone?l.filter(t=>String(t.Zone)===zone):l;
 const etatsMajors=()=>zoneListForMap().filter(z=>!zone||String(z.id)===zone).map(z=>({cle:'Z:'+z.id,...C.zoneStatus(fullData,z)}));
 function mesures(){
  const c=C.metrics({...data,Territoires:enZone(data.Territoires)},fullData),em=etatsMajors(),manque=(l,k,cle)=>l.filter(s=>!s[k]).map(cle);
  const l=INDICATEURS.map(([k,titre,absent])=>({k,titre,absent,total:c.expected,cles:manque(c.status,k,s=>s.territory.UID)}));
  if(em.length)l.push({k:'zonal',titre:'États-majors de zone',absent:'sans contact',total:em.length,cles:manque(em,'contact',s=>s.cle)});
  return l.filter(m=>m.total);
 }
 const actif=()=>filtre&&mesures().find(m=>m.k===filtre);
 function bloc(){
  const z=zone&&data.Zones.find(x=>String(x.id)===zone),l=mesures();
  return `<section class="couverture" aria-label="Couverture des contacts"><h3>Couverture</h3><p class="muted">${z?'Zone '+esc(z.Nom):'Tous les territoires attendus'}</p>${l.map(m=>{const n=m.cles.length,ok=m.total-n,p=Math.floor(100*ok/m.total);
   return `<button type="button" data-couverture="${m.k}" aria-pressed="${filtre===m.k}" ${n||filtre===m.k?'':'disabled'}><span>${m.titre}</span><strong>${ok}<small> / ${m.total}</small></strong><i class="jauge" aria-hidden="true"><b style="width:${p}%"></b></i><small>${n?n+' '+m.absent:'Complet'}</small></button>`;}).join('')}</section>`;
 }
 window.PortailCouverture={
  /* La fiche ouverte reste dans la liste filtrée : la compléter ne la fait pas disparaître sous les yeux de l'utilisateur. */
  filtrer(items){const m=actif();return m?items.filter(i=>m.cles.includes(i.key)||i.key===selected):items;},
  marques(){const s=new Set(mesures().filter(m=>['contact','zonal'].includes(m.k)).flatMap(m=>m.cles));return cle=>s.has(cle)?'<span class="sans-contact">Sans contact</span>':'';}
 };
 const liste=directory;directory=function(){
  liste();const d=$('#view .directory');if(!d)return;
  d.classList.add('avec-couverture');d.insertAdjacentHTML('afterbegin',bloc());
  const m=actif();if(m)d.querySelector('.territories').insertAdjacentHTML('afterbegin',`<p class="filtre-actif"><strong>${m.cles.length} ${m.absent}</strong><button type="button" class="linklike" data-couverture="">Tout afficher</button></p>`);
 };
 const aller=navigate;navigate=function(t){filtre='';aller(t);};
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-couverture]');if(!b)return;
  const k=b.dataset.couverture,avant=filtre;filtre=k===avant?'':k;search='';kind='';if(filtre)selected='';render();
  (document.querySelector(`.couverture [data-couverture="${k||avant}"]:not(:disabled)`)||$('#search')).focus();
 });
})();
