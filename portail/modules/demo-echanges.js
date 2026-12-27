/* Données fictives de démonstration des échanges, datées autour du jour courant (aucune donnée réelle). */
(function(){
 'use strict';
 const il=j=>new Date(Date.now()-j*86400000).toISOString();let n=0;
 const m=(MissionUID,Nature,AuteurUID,jours,Texte,x={})=>({id:++n,UID:'MSG:D'+n,MissionUID,ProjetUID:'',Nature,Texte,AuteurUID,CreeLe:il(jours),Mentions:'',AttenduDe:'',ClosLe:'',ClosParUID:'',Reponse:'',...x});
 window.DEMO_PM.Messages=[
  m('MIS:0002','Arbitrage','P:0013',9,'Ouvrir ou non le module « cartographie » aux partenaires extérieurs (fictif). Recommandation : oui, dans la limite de quatre places.',{AttenduDe:'P:0001',ClosLe:il(7),ClosParUID:'P:0001',Reponse:'Oui, quatre places au plus (fictif).'}),
  m('MIS:0002','Message','P:0014',2,'La fiche du module « gestion de crise » est complétée (fictif).',{Mentions:'P:0013'}),
  m('MIS:0003','Blocage','P:0014',4,'Aucune réponse d’un partenaire sur les dates de juin (fictif).',{AttenduDe:'P:0013'}),
  m('MIS:0004','Décision','P:0007',5,'L’exercice se tiendra sur une journée, sans phase nocturne (fictif).'),
  m('MIS:0011','Arbitrage','P:0008',1,'Répondre par une note ou par une réunion (fictif). Recommandation : une réunion d’une heure.',{AttenduDe:'P:0001'})];
 window.DEMO_PM.AlertesLues=[{id:1,PersonneUID:'P:0013',LueLe:il(3)}];
 Object.assign(window.DEMO_PM.Missions.find(x=>x.UID==='MIS:0009'),{CreeLe:il(60),ModifieLe:il(41)});
})();
