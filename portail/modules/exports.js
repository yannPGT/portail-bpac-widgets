/* Portail BPAC · exports : listes au format CSV (tableur français), échéances et absences au format iCalendar, planning imprimable. */
(function(){
 'use strict';
 /* ---------- Logique pure ---------- */
 /* Une valeur qui commence par =, +, - ou @ serait exécutée comme formule par un tableur : elle est neutralisée. */
 const cellule=v=>{let s=String(v??'').replace(/\r?\n/g,' ');if(/^[=+\-@\t]/.test(s)&&!/^-?\d+([.,]\d+)?$/.test(s))s="'"+s;return /[";]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
 const csv=(entetes,lignes)=>'\ufeff'+[entetes,...lignes].map(l=>l.map(cellule).join(';')).join('\r\n')+'\r\n';
 const texteIcs=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([,;])/g,'\\$1');
 /* Lignes limitées à 75 octets, suite introduite par une espace (RFC 5545). */
 function plie(l){const out=[];let c='',n=0;for(const x of l){const o=new TextEncoder().encode(x).length;if(n+o>74){out.push(c);c=' ';n=1;}c+=x;n+=o;}out.push(c);return out.join('\r\n');}
 const compact=j=>j.replace(/-/g,''),lendemain=j=>new Date(Date.parse(j+'T12:00:00Z')+86400000).toISOString().slice(0,10);
 function ics(evts,horodatage){
  const stamp=horodatage.replace(/[-:]/g,'').replace(/\.\d+/,'');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BPAC//Portail//FR','CALSCALE:GREGORIAN',...evts.flatMap(e=>['BEGIN:VEVENT','UID:'+texteIcs(e.uid)+'@portail-bpac','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+compact(e.debut),'DTEND;VALUE=DATE:'+compact(lendemain(e.fin||e.debut)),'SUMMARY:'+texteIcs(e.titre),...(e.detail?['DESCRIPTION:'+texteIcs(e.detail)]:[]),'TRANSP:'+(e.occupe?'OPAQUE':'TRANSPARENT'),'END:VEVENT']),'END:VCALENDAR'].map(plie).join('\r\n')+'\r\n';
 }

 /* ---------- Fichiers ---------- */
 const H=()=>window.PortailTravaux.helpers,S=()=>window.PortailTravaux.state;
 function enregistre(nom,type,contenu){
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([contenu],{type:type+';charset=utf-8'}));a.href=u;a.download=nom;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);say('Fichier « '+nom+' » préparé.');
 }
 const nom=(quoi,ext)=>`${quoi}-${H().jourCourant()}.${ext}`,jour=v=>{const j=H().jourDe(v);return j?H().dFr(j):'';},qui=u=>u?H().personne(u):'';
 const EXPORTS={
  missions(){const h=H();enregistre(nom('missions','csv'),'text/csv',csv(['Référence','Mission','Projet','Statut','Bloquée','Avancement (%)','Priorité','Début','Échéance initiale','Échéance','En retard','Responsable','Superviseur','Valideur','Collaborateurs','Service pilote','Visibilité','Résultat'],
   window.PortailTravaux.filtrees.missions().map(m=>[h.ref(m,'M'),m.Intitule,(h.byUid('Projets',m.ProjetUID)||{}).Titre||'',m.Statut,window.PortailEchanges.bloquee(m)?'Oui':'Non',h.avM(m),m.Priorite,jour(m.DateDebut),jour(m.EcheanceInitiale),jour(m.EcheanceCourante),h.retard(m)?'Oui':'Non',qui(m.ResponsableUID),qui(h.supUid(m)),qui(h.valUid(m)),h.collabs(m).map(qui).join(', '),h.entite(m.EntitePiloteUID),m.Visibilite,m.Resultat])));},
  projets(){const h=H();enregistre(nom('projets','csv'),'text/csv',csv(['Référence','Projet','Type','Statut','Avancement (%)','Missions terminées','Missions','Missions en retard','Priorité','Début','Fin prévue','Responsable','Service pilote','Visibilité'],
   window.PortailTravaux.filtrees.projets().map(p=>{const a=h.avancement(p);return [h.ref(p,'P'),p.Titre,p.Type,p.Statut,a.pct,a.done,a.total,h.missionsDe(p).filter(h.retard).length,p.Priorite,jour(p.DateDebut),jour(p.DateFin),qui(p.ResponsableUID),h.entite(p.EntitePiloteUID),p.Visibilite];})));},
  decisions(){const h=H();enregistre(nom('decisions','csv'),'text/csv',csv(['Date','Nature','Décision','Point tranché','Par','Référence','Travail','Service pilote','Visibilité'],
   window.PortailDecisions.filtrees().map(d=>[jour(d.jour),d.arbitrage?'Arbitrage rendu':'Décision consignée',d.texte,d.question,qui(d.par),h.ref(d.o,d.o.Titre===undefined?'M':'P'),d.o.Intitule||d.o.Titre,h.entite(d.o.EntitePiloteUID),d.o.Visibilite])));},
  'agenda-missions'(){const h=H(),l=window.PortailTravaux.filtrees.missions().filter(m=>!h.closed(m)&&h.jourDe(m.EcheanceCourante));if(!l.length)return say('Aucune échéance à exporter dans cette liste.');
   enregistre(nom('echeances','ics'),'text/calendar',ics(l.map(m=>({uid:m.UID,debut:h.jourDe(m.EcheanceCourante),titre:'Échéance : '+m.Intitule,detail:h.ref(m,'M')+' – '+qui(m.ResponsableUID)})),new Date().toISOString()));},
  'agenda-absences'(){const l=window.PortailConges.confirmees().filter(a=>a.PersonneUID===S().me.uid&&a.Fin>=H().jourCourant());if(!l.length)return say('Aucune absence validée à venir.');
   enregistre(nom('mes-absences','ics'),'text/calendar',ics(l.map(a=>({uid:a.UID,debut:a.Debut,fin:a.Fin,titre:'Absence',detail:window.PortailConges.periode(a),occupe:true})),new Date().toISOString()));},
  'suivi-conges'(){const {annee,lignes}=window.PortailConges.suiviDonnees();enregistre(nom('suivi-conges-'+annee,'csv'),'text/csv',csv(['Service','Personne','Congés validés','Congés en attente','Droits congés','RTT validés','RTT en attente','Droits RTT'],lignes));},
  'imprimer-planning'(){document.body.classList.add('print-planning');window.addEventListener('afterprint',()=>document.body.classList.remove('print-planning'),{once:true});window.print();}
 };
 const bouton=(k,t)=>`<button type="button" data-export="${k}">${t}</button>`;
 if(typeof document!=='undefined')document.addEventListener('click',ev=>{const b=ev.target.closest('[data-export]');if(b)EXPORTS[b.dataset.export]();});
 window.PortailExports={cellule,csv,ics,bouton};
})();
