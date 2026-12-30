/* Données fictives de démonstration du planning, datées autour du jour courant (aucune donnée réelle). */
(function(){
 'use strict';
 const J=86400000,d=new Date(),base=Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()),lundi=base-((new Date(base).getUTCDay()+6)%7)*J,jour=n=>new Date(lundi+n*J).toISOString().slice(0,10),ouvre=n=>{let x=n;while(!window.PortailCongesRegles.ouvre(jour(x)))x++;return x;},an=d.getFullYear();
 let n=0;const a=(PersonneUID,Type,du,au,Statut,x={})=>{const debut=ouvre(du),fin=Math.max(debut,au);return {id:++n,UID:'ABS:D'+n,PersonneUID,CreeParUID:PersonneUID,CreeLe:jour(-20)+'T09:00:00.000Z',SerieUID:'',Type,Debut:jour(debut),DebutPeriode:'Matin',Fin:jour(fin),FinPeriode:'Après-midi',Statut,Commentaire:'',MotifDerogation:'',Anomalies:'',SaisieRHLe:'',...x};};
 window.DEMO_PM.Absences=[
  a('P:0008','RTT',11,11,'En attente service'),...[8,15,22,29,36,43].map(k=>a('P:0008','Télétravail',k,k,'Validée',{SerieUID:'SA:D1'})),a('P:0008','Congé annuel',21,25,'Validée'),
  a('P:0009','Congé annuel',7,11,'Validée',{SaisieRHLe:jour(-5)+'T09:00:00.000Z'}),a('P:0016','Formation',9,10,'Validée'),a('P:0007','RTT',14,14,'En attente chefferie'),
  a('P:0014','RTT',9,9,'En attente chefferie',{FinPeriode:'Matin',AvisServiceParUID:'P:0013',AvisServiceLe:jour(-1)+'T09:00:00.000Z',AvisService:'Continuité assurée.'}),a('P:0015','Absence exceptionnelle',7,8,'Validée'),
  a('P:0013','Congé annuel',28,32,'Validée'),a('P:0010','Mission extérieure',15,17,'Validée',{Destination:'Préfecture de zone (fictif) – réunion de préparation'}),a('P:0011','Télétravail',10,10,'Validée'),a('P:0001','Congé annuel',35,39,'Validée')];
 window.DEMO_PM.DroitsConges=[];['P:0001','P:0007','P:0008','P:0009','P:0013','P:0014'].forEach((p,i)=>[an,an+1].forEach((y,k)=>window.DEMO_PM.DroitsConges.push({id:i*2+k+1,PersonneUID:p,Annee:y,Conges:25,Reliquat:p==='P:0008'?4:0,RTT:12})));
})();
