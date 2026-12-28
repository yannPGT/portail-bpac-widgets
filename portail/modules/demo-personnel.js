/* Données fictives de démonstration des dossiers du personnel, datées autour du jour courant (aucune donnée réelle). */
(function(){
 'use strict';
 const j=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10),le=j(-30)+'T09:00:00.000Z',s={ModifieLe:le,ModifieParUID:'P:0001'};
 const d=(id,n,Statut,x={})=>({id,PersonneUID:'P:00'+n,Statut,Corps:'',DateArrivee:j(-400-id*20),DateDebutContrat:null,DateFinContrat:null,Quotite:100,...s,...x}),T='Fonctionnaire titulaire';
 window.DEMO_PM.DossiersAgents=[d(1,'01',T,{Corps:'Attaché principal (fictif)'}),d(2,'02','Militaire',{Corps:'Commandant (fictif)'}),d(3,'07',T,{Corps:'Attaché (fictif)'}),d(4,'08','Contractuel',{DateDebutContrat:j(-1020),DateFinContrat:j(75)}),d(5,'09',T,{Quotite:80}),d(6,'13',T),d(7,'14','Contractuel',{DateDebutContrat:j(-300),DateFinContrat:j(795)}),d(8,'16','Alternant ou apprenti',{DateDebutContrat:j(-110),DateFinContrat:j(250)})];
 window.DEMO_PM.CoordonneesAgents=[{id:1,PersonneUID:'P:0008',Adresse:'1 rue de l’Exemple\n00000 Ville-Fictive',Telephone:'01 99 00 00 08',Courriel:'perso-8@example.org',UrgenceNom:'Personne Fictive',UrgenceLien:'Proche',UrgenceTelephone:'01 99 00 00 99',...s}];
 window.DEMO_PM.DocumentsAgents=[{id:1,UID:'DA:D1',PersonneUID:'P:0008',Type:'Contrat',Intitule:'Contrat initial (fictif)',DateDocument:j(-1025),Echeance:null,Url:'https://example.org/contrat',...s},{id:2,UID:'DA:D2',PersonneUID:'P:0008',Type:'Convention de télétravail',Intitule:'',DateDocument:j(-340),Echeance:j(25),Url:'',...s}];
})();
