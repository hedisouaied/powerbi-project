// Builds pfe/build/report.html (the full PFE report in French). Word turns it into .docx and .pdf (to-word.ps1).
"use strict";
const fs = require("fs"), path = require("path");
const IMG = path.join(__dirname, "img");

// ------------------------------------------------------------------ helpers
let chap = 0, figN = 0, tabN = 0;
const out = []; const toc = []; const PAGES = fs.existsSync(path.join(__dirname, "pages.json")) ? JSON.parse(fs.readFileSync(path.join(__dirname, "pages.json"), "utf8")) : {};
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const add = s => out.push(s);
const P = (...ps) => ps.forEach(p => add(`<p>${p}</p>`));
const UL = items => add(`<ul>${items.map(i => `<li>${i}</li>`).join("")}</ul>`);
const OL = items => add(`<ol>${items.map(i => `<li>${i}</li>`).join("")}</ol>`);
const FOR_WORD = process.env.FOR_WORD === "1";
const BR = () => add(FOR_WORD ? `<br clear="all" style="page-break-before:always">` : `<div class="pb"></div>`);
const H1 = t => { BR(); add(`<h1>${t}</h1>`); toc.push({ k: "toc", l: 1, t }); };
const CH = (title) => { chap++; figN = 0; tabN = 0; BR(); add(`<p class="chapnum">&nbsp;</p>`); add(`<h1>Chapitre ${chap} : ${title}</h1>`); toc.push({ k: "toc", l: 1, t: `Chapitre ${chap} : ${title}` }); };
const H2 = t => { add(`<h2>${t}</h2>`); toc.push({ k: "toc", l: 2, t }); };
const H3 = t => { add(`<h3>${t}</h3>`); toc.push({ k: "toc", l: 3, t }); };
const CODE = (lang, src) => add(`<p class="codetitle">${esc(lang)}</p><pre>${esc(src.trim())}</pre>`);
function size(file) { const b = fs.readFileSync(path.join(IMG, file)); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }
function FIG(file, caption, maxW = 600, maxH = 820) {
    const s = size(file); const dpr = file.startsWith("d-") ? 2 : 1;
    const cw = s.w / dpr, chh = s.h / dpr; const k = Math.min(1, maxW / cw, maxH / chh);
    figN++;
    add(`<p class="fig"><img src="img/${file}" width="${Math.round(cw * k)}" height="${Math.round(chh * k)}"></p>`);
    add(`<p class="cap">Figure ${chap}.${figN} : ${caption}</p>`); toc.push({ k: "lof", l: 1, t: `Figure ${chap}.${figN} : ${caption}` });
    return `${chap}.${figN}`;
}
function nextFig() { return `${chap}.${figN + 1}`; }
function nextTab() { return `${chap}.${tabN + 1}`; }
function TAB(caption, head, rows, widths) {
    tabN++;
    add(`<p class="tcap">Tableau ${chap}.${tabN} : ${caption}</p>`); toc.push({ k: "lot", l: 1, t: `Tableau ${chap}.${tabN} : ${caption}` });
    const col = widths ? `<colgroup>${widths.map(w => `<col width="${w}%">`).join("")}</colgroup>` : "";
    add(`<table class="t"${rows.length <= 9 ? " style=\"break-inside:avoid\"" : ""}>${col}<tr>${head.map(h => `<th>${h}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`);
    return `${chap}.${tabN}`;
}
function UCDESC(title, rows) { TAB(`Description textuelle du cas « ${title} »`, ["Rubrique", "Description"], rows, [24, 76]); }

// ------------------------------------------------------------------ front matter
add(`<div class="cover">
<p class="c-top">République Tunisienne<br>Ministère de l'Enseignement Supérieur et de la Recherche Scientifique<br>Direction Générale des Études Technologiques</p>
<p class="c-inst">Institut Supérieur des Études Technologiques de Sousse</p>
<p class="c-dept">Département Technologies de l'Informatique</p>
<p class="c-kind">RAPPORT DE PROJET DE FIN D'ÉTUDES</p>
<p class="c-deg">En vue de l'obtention du diplôme de<br><b>Licence Appliquée en Technologies de l'Informatique</b><br>Parcours : Développement des Systèmes d'Information (DSI)</p>
<p class="c-sub">Sujet</p>
<p class="c-title">Conception et réalisation de « Mission Control » :<br>plateforme web de pilotage et de gestion d'entreprise</p>
<p class="c-tech">Laravel · React · TypeScript · MySQL</p>
<table class="c-who"><tr><td>Réalisé par :</td><td><b>Hedi Souaied</b></td></tr>
<tr><td>Encadrant universitaire :</td><td>[Nom et prénom], ISET de Sousse</td></tr>
<tr><td>Encadrant professionnel :</td><td>[Nom et prénom], [Entreprise d'accueil]</td></tr>
<tr><td>Organisme d'accueil :</td><td>[Nom de l'entreprise]</td></tr></table>
<p class="c-year">Année universitaire 2026 – 2027</p>
</div>`);

H1("Dédicace");
P(`<i>À mes chers parents,</i> pour leur amour, leurs sacrifices et leur soutien sans limite tout au long de mes études. Ce travail est le fruit de vos encouragements.`,
  `<i>À ma famille,</i> pour sa présence et sa confiance.`,
  `<i>À mes amis et à mes camarades de l'ISET de Sousse,</i> pour les années partagées, l'entraide et les bons moments.`,
  `<i>À tous ceux qui m'ont aidé, de près ou de loin,</i> à mener ce projet à son terme.`,
  `<p class="sign">Hedi</p>`);

H1("Remerciements");
P(`Au terme de ce projet de fin d'études, je tiens à exprimer ma profonde gratitude à toutes les personnes qui ont contribué à sa réussite.`,
  `Je remercie tout particulièrement mon encadrant universitaire, <b>[Nom de l'encadrant]</b>, pour son suivi, ses conseils méthodologiques et sa disponibilité tout au long de ce travail.`,
  `J'adresse également mes sincères remerciements à mon encadrant professionnel, <b>[Nom de l'encadrant]</b>, ainsi qu'à toute l'équipe de <b>[Nom de l'entreprise]</b>, pour leur accueil, leur confiance et les échanges qui ont orienté les choix techniques du projet.`,
  `Mes remerciements vont aussi à l'ensemble des enseignants du département Technologies de l'Informatique de l'ISET de Sousse pour la qualité de la formation reçue pendant ces trois années.`,
  `Enfin, je remercie les membres du jury qui ont accepté d'évaluer ce travail.`);

H1("Résumé");
P(`Ce rapport présente la conception et la réalisation de <b>Mission Control</b>, une plateforme web de pilotage et de gestion d'entreprise. L'application réunit, dans une seule interface en français, un tableau de bord de 38 pages calculées à partir de 32 tables métier, la gestion des opérations quotidiennes (tâches, calendrier, approbations, incidents), la trésorerie, la charge de l'équipe, l'import et l'export de fichiers Excel, des rappels par e-mail et des écrans de gestion des données protégés par trois rôles : analyste, responsable et administrateur, avec des comptes qui peuvent être limités à un département. La plateforme accueille plusieurs entreprises, chacune dans un espace dont les données sont séparées des autres ; un site public présente le produit et permet de s'abonner en ligne à l'une des trois formules payantes, et un back office permet à l'équipe de la plateforme de gérer les entreprises, les inscriptions et le contenu du site.`,
  `La solution repose sur une API REST développée avec <b>Laravel 13</b> (PHP 8.5) et sécurisée par <b>Laravel Sanctum</b>, une base de données <b>MySQL 8</b> dont 67 colonnes catégorielles sont contrôlées par des types ENUM, et une interface monopage <b>React</b> et <b>TypeScript</b> construite avec Vite et adaptée au téléphone et à la tablette. Le projet a été mené selon la méthode agile <b>Scrum</b> en huit sprints, modélisé avec <b>UML</b>, validé par des tests automatisés (tests fonctionnels PHPUnit et tests de bout en bout dans un navigateur) puis déployé sur la plateforme cloud <b>Railway</b> à l'aide de Docker.`);
P(`<b>Mots-clés :</b> application web, tableau de bord, API REST, Laravel, React, TypeScript, MySQL, gestion des rôles, plateforme multi-entreprises, paiement en ligne, Scrum, UML, Docker, Railway.`);
add(`<h1 class="nonum">Abstract</h1>`);
P(`This report presents the design and development of <b>Mission Control</b>, a web platform for business monitoring and management. In a single French-language interface, the application brings together a dashboard of 35 analysis modules computed from 32 business tables, the management of day-to-day operations (tasks, calendar, approvals, incidents) and data management screens protected by three roles: analyst, manager and administrator. The platform hosts several companies, each in a space whose data is kept apart from the others; a public website presents the product and lets a company subscribe online to one of three paid plans, and a back office lets the platform team manage companies, sign-ups and the website content.`,
  `The solution relies on a REST API built with <b>Laravel 13</b> (PHP 8.5) and secured with <b>Laravel Sanctum</b>, a <b>MySQL 8</b> database whose 67 categorical columns are constrained by ENUM types, and a single-page <b>React</b> and <b>TypeScript</b> interface built with Vite and adapted to phones and tablets. The project followed the agile <b>Scrum</b> method over seven sprints, was modelled with <b>UML</b>, validated by automated tests (PHPUnit feature tests and end-to-end browser tests) and deployed on the <b>Railway</b> cloud platform with Docker.`);
P(`<b>Keywords:</b> web application, dashboard, REST API, Laravel, React, TypeScript, MySQL, role management, multi-tenant platform, online payment, Scrum, UML, Docker, Railway.`);

BR(); add(`<p class="fronth">Table des matières</p>`); add(`<p class="toc">[[TOC]]</p>`);
BR(); add(`<p class="fronth">Liste des figures</p>`); add(`<p class="toc">[[LOF]]</p>`);
BR(); add(`<p class="fronth">Liste des tableaux</p>`); add(`<p class="toc">[[LOT]]</p>`);

H1("Liste des abréviations");
add(`<table class="t abbr"><colgroup><col width="22%"><col width="78%"></colgroup>${[
    ["API", "Application Programming Interface (interface de programmation)"], ["CRUD", "Create, Read, Update, Delete (créer, lire, modifier, supprimer)"],
    ["DSI", "Développement des Systèmes d'Information"],
    ["ENUM", "Type énuméré MySQL (liste fermée de valeurs)"], ["ERP", "Enterprise Resource Planning (progiciel de gestion intégré)"],
    ["FK", "Foreign Key (clé étrangère)"], ["HTTP(S)", "HyperText Transfer Protocol (Secure)"], ["ISET", "Institut Supérieur des Études Technologiques"],
    ["JSON", "JavaScript Object Notation"], ["KPI", "Key Performance Indicator (indicateur clé de performance)"], ["MVC", "Modèle – Vue – Contrôleur"],
    ["ORM", "Object-Relational Mapping"], ["PFE", "Projet de Fin d'Études"], ["PHP", "PHP: Hypertext Preprocessor"], ["REST", "Representational State Transfer"], ["SaaS", "Software as a Service (logiciel en ligne, vendu par abonnement)"],
    ["SPA", "Single Page Application (application monopage)"], ["SQL", "Structured Query Language"], ["TND", "Dinar tunisien"],
    ["UI / UX", "User Interface / User Experience"], ["UML", "Unified Modeling Language"], ["URL", "Uniform Resource Locator (adresse web)"], ["US", "User Story (récit utilisateur)"]
].map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td></tr>`).join("")}</table>`);

H1("Introduction générale");
P(`La transformation numérique a profondément changé la manière dont les entreprises pilotent leur activité. Chaque jour, les services commerciaux, financiers, opérationnels et des ressources humaines produisent des données : commandes, paiements, dépenses, tâches, incidents, risques, décisions. Bien exploitées, ces données permettent de détecter tôt un retard, un risque ou une baisse du chiffre d'affaires et d'agir avant qu'il ne soit trop tard.`,
  `Dans beaucoup d'entreprises, pourtant, ces données restent dispersées dans des fichiers et des outils séparés. Les responsables passent un temps considérable à consolider des chiffres, chaque service dispose de sa propre version de la vérité, et personne ne sait exactement qui a le droit de modifier quoi. Les outils de reporting classiques améliorent la visualisation mais restent en lecture seule : on observe un problème sans pouvoir le traiter au même endroit.`,
  `C'est dans ce contexte que s'inscrit notre projet de fin d'études, réalisé au sein de <b>[Nom de l'entreprise]</b> en vue de l'obtention de la Licence Appliquée en Technologies de l'Informatique, parcours Développement des Systèmes d'Information, à l'ISET de Sousse. Il consiste à concevoir et à réaliser <b>Mission Control</b>, une plateforme web qui réunit en un seul endroit le suivi des indicateurs clés, la gestion des opérations quotidiennes et la gestion sécurisée des données de l'entreprise, accessible depuis un ordinateur, une tablette ou un téléphone.`,
  `Le présent rapport retrace les étapes de ce travail. Il s'articule autour de neuf chapitres :`);
UL([`le <b>premier chapitre</b> présente le cadre général du projet : l'organisme d'accueil, la problématique, l'étude de l'existant, la solution proposée et la méthodologie de travail ;`,
    `le <b>deuxième chapitre</b> est consacré à l'analyse et à la spécification des besoins, à l'architecture de la solution, au backlog du produit et à l'environnement de travail ;`,
    `les <b>chapitres trois à dix</b> détaillent les huit sprints de réalisation : authentification et comptes ; base de données et API ; tableau de bord et modules d'analyse ; gestion des opérations ; gestion des données et des rôles ; ergonomie, qualité et déploiement ; plateforme multi-entreprises, inscription payante et site public ; pilotage fiable, trésorerie, charge de l'équipe, import Excel, espaces de département et rappels par e-mail. Chaque sprint présente son backlog, ses diagrammes UML, son dictionnaire de données, sa réalisation et sa revue.`]);
P(`Nous terminons par une conclusion générale qui dresse le bilan du travail réalisé et ouvre des perspectives d'évolution.`);

// ================================================================== CHAPTER 1
CH("Contexte général du projet");
H2("1.1 Introduction");
P(`Ce premier chapitre situe le projet dans son environnement. Nous présentons d'abord l'organisme d'accueil, puis nous décrivons la problématique, étudions les solutions existantes et leurs limites, avant de présenter la solution proposée. Nous terminons par le choix de la méthodologie de développement, du langage de modélisation et par la planification du travail.`);
H2("1.2 Présentation de l'organisme d'accueil");
H3("1.2.1 Présentation générale");
P(`[À compléter : présentation de l'entreprise d'accueil — nom, date de création, siège, domaine d'activité, clients, effectif. Ajouter le logo de l'entreprise (Figure) et sa fiche signalétique ci-dessous.]`);
TAB("Fiche signalétique de l'organisme d'accueil", ["Rubrique", "Détail"], [["Raison sociale", "[…]"], ["Date de création", "[…]"], ["Siège", "[…], Tunisie"], ["Secteur d'activité", "[…]"], ["Effectif", "[…]"], ["Site web", "[…]"], ["Services", "[Développement web, mobile, …]"]], [30, 70]);
H3("1.2.2 Organisation et services");
P(`[À compléter : organigramme de l'entreprise, services ou cellules (développement, design, commercial…), et service dans lequel le stage s'est déroulé.]`);
H2("1.3 Cadre du projet");
H3("1.3.1 Contexte");
P(`Mission Control couvre toute l'organisation d'une entreprise. Pour le développement et la démonstration, la base contient 75 clients, 450 commandes et leurs 872 lignes, les paiements, les dépenses et les fournisseurs pour l'activité commerciale et financière ; 8 départements et 20 employés pour l'organisation ; 8 projets, 15 missions, 100 tâches, 60 événements de calendrier, 25 demandes d'approbation et 25 décisions pour les opérations ; 55 incidents, 75 alertes, un registre de 45 risques, 25 dossiers d'enquête et un journal de 250 activités pour le contrôle. Les montants sont exprimés en dinars tunisiens (TND) et les régions sont tunisiennes (Tunis, Sfax, Sousse, Nabeul, Bizerte, Monastir, Gabès…).`,
  `Au total, l'activité est décrite par <b>32 tables</b> reliées entre elles par <b>61 relations</b> (un client passe des commandes, une commande contient des lignes, une tâche appartient à un projet et à un employé, etc.). Ces données de démonstration sont fictives : elles décrivent une société tunisienne fictive qui vend du matériel informatique, des logiciels et des services. Les projets, les clients et les tâches portent des noms parlants (« Nouveau site de vente en ligne », « Certification qualité ISO 9001 »…) afin que chaque écran se lise sans explication.`);
H3("1.3.2 Problématique");
P(`Dans beaucoup d'entreprises, le suivi de l'activité est réparti entre plusieurs outils et documents, tenus séparément par chaque service. Cette organisation pose plusieurs problèmes :`);
UL([`<b>Dispersion des données :</b> chaque service tient ses propres documents ; les mêmes informations existent en plusieurs versions, ce qui produit des chiffres différents selon la source consultée.`,
    `<b>Absence de contrôle d'accès :</b> un document partagé est soit modifiable par tous, soit par personne ; il est impossible de dire qu'un analyste peut mettre à jour une tâche mais pas un client.`,
    `<b>Saisie non contrôlée :</b> les colonnes de statut, de priorité ou de gravité sont du texte libre ; des valeurs comme « en cours », « En Cours » ou « encours » coexistent et faussent les calculs.`,
    `<b>Indicateurs calculés à la main :</b> le chiffre d'affaires, le nombre d'incidents ouverts ou le taux d'avancement des projets sont recalculés manuellement, avec retard et avec un risque d'erreur.`,
    `<b>Pas de traçabilité :</b> on ne sait pas qui a modifié une donnée, ni quand.`,
    `<b>Mobilité limitée :</b> rien n'est consultable confortablement depuis un téléphone ou une tablette.`]);
P(`La question centrale de ce projet est donc : <b>comment offrir aux équipes un outil unique, accessible partout, qui calcule automatiquement les indicateurs de l'entreprise et permet de gérer ses données en toute sécurité, avec des droits adaptés au rôle de chacun ?</b>`);
H3("1.3.3 Étude de l'existant");
P(`Avant de concevoir notre solution, nous avons étudié les outils couramment utilisés pour répondre à ce besoin. Le Tableau ${nextTab()} les compare selon les critères importants pour notre contexte.`);
TAB("Comparaison des solutions existantes", ["Solution", "Points forts", "Limites pour notre besoin"], [
    ["Tableurs partagés (Excel, Google Sheets)", "Simples, connus de tous, gratuits ou peu coûteux", "Pas de rôles par donnée, versions multiples, aucune validation des valeurs, pas d'historique fiable"],
    ["Outils de reporting en lecture seule", "Graphiques riches, calculs avancés", "On observe sans pouvoir agir ; licences souvent payantes par utilisateur ; peu adaptés au téléphone"],
    ["ERP du marché (Odoo, SAP Business One)", "Couverture fonctionnelle très large", "Coût de licence et d'intégration, complexité, personnalisation lourde pour un besoin de pilotage ciblé"],
    ["Outils de gestion de projets (Trello, Jira)", "Suivi des tâches efficace", "Ne couvrent qu'une partie de l'activité (pas de ventes, finances, risques), pas d'indicateurs transverses"]], [24, 34, 42]);
H3("1.3.4 Critique de l'existant");
P(`Aucune des solutions étudiées ne réunit, à un coût raisonnable, les quatre capacités dont l'entreprise a besoin : <b>des indicateurs calculés automatiquement</b> sur l'ensemble de l'activité, <b>la possibilité d'agir</b> sur les données au même endroit, <b>des droits par rôle et par table</b>, et <b>une interface utilisable sur tous les écrans</b>. Les tableurs manquent de contrôle, les outils de reporting manquent d'action, les ERP sont surdimensionnés et les outils de projets sont trop spécialisés.`);
H3("1.3.5 Solution proposée");
P(`Nous proposons de développer <b>Mission Control</b>, une application web monopage (SPA) adossée à une API REST. Ses principales caractéristiques sont :`);
UL([`un <b>tableau de bord</b> de 38 pages, regroupées en Pilotage, Opérations, Intelligence, Simulation, Monde, Données et Système, calculés automatiquement à partir de la base de données ;`,
    `la <b>gestion des opérations</b> au quotidien : tâches, calendrier, approbations, décisions, incidents, alertes, commentaires et notifications ;`,
    `des écrans de <b>gestion des données</b> (CRUD) générés automatiquement à partir de la description des tables ;`,
    `<b>trois rôles</b> hiérarchisés (analyste, responsable, administrateur) et la gestion des comptes utilisateurs ;`,
    `des <b>listes de valeurs contrôlées</b> (type ENUM) pour 67 colonnes catégorielles, sans modifier les données existantes ;`,
    `la <b>traçabilité</b> de chaque modification dans un journal d'activité en ajout seul ;`,
    `une interface entièrement <b>en français</b>, adaptée au <b>téléphone</b> et à la <b>tablette</b>, avec une adresse web propre à chaque page ;`,
    `une <b>plateforme multi-entreprises</b> : chaque entreprise cliente dispose de son propre espace, et ses données sont strictement séparées de celles des autres ;`,
    `un <b>site public</b> qui présente le produit (fonctionnalités, solutions, tarifs, guide, blog, contact) et permet de <b>s'abonner en ligne</b> à l'une des trois formules payantes ;`,
    `un <b>back office</b> réservé à l'équipe de la plateforme : inscriptions et paiements, entreprises, contenu du site, messages, administrateurs et journal ;`,
    `un <b>déploiement en ligne</b> sur la plateforme cloud Railway.`]);
H3("1.3.6 Périmètre de ma contribution");
P(`J'ai réalisé l'ensemble du projet : l'analyse des besoins, la conception de la base de données et de l'architecture, le développement de l'API Laravel et de l'interface React, la traduction, les tests automatisés et le déploiement. [À adapter si une partie du travail a été réalisée en équipe.]`);
H2("1.4 Méthodologie de développement");
H3("1.4.1 Méthodes classiques et méthodes agiles");
P(`Les <b>méthodes classiques</b> (cycle en cascade, cycle en V) enchaînent les phases de manière séquentielle : spécification complète, conception, réalisation, tests, livraison. Elles conviennent aux projets dont le besoin est stable et entièrement connu au départ, mais elles livrent tard et s'adaptent mal au changement.`,
  `Les <b>méthodes agiles</b> découpent le projet en itérations courtes qui livrent chacune une version utilisable du produit. Elles favorisent la collaboration avec le client, l'adaptation au changement et la validation continue. Le Tableau ${nextTab()} résume cette comparaison.`);
TAB("Comparaison entre méthodes classiques et méthodes agiles", ["Critère", "Méthodes classiques", "Méthodes agiles"], [
    ["Cycle de vie", "Séquentiel (cascade, V)", "Itératif et incrémental"], ["Livraison", "Une seule livraison en fin de projet", "Une version utilisable à chaque itération"],
    ["Gestion du changement", "Coûteuse, demande une nouvelle spécification", "Intégrée : le backlog évolue à chaque sprint"], ["Implication du client", "Surtout au début et à la fin", "Continue, revue à chaque itération"],
    ["Documentation", "Très détaillée avant de développer", "Suffisante et produite au fil de l'eau"], ["Gestion des risques", "Risques découverts tard", "Risques identifiés et traités tôt"]], [26, 37, 37]);
H3("1.4.2 Méthodes agiles les plus utilisées");
TAB("Comparaison de quelques méthodes agiles", ["Méthode", "Principe", "Points forts", "Limites"], [
    ["Scrum", "Sprints de durée fixe, rôles et cérémonies définis (planification, mêlée quotidienne, revue, rétrospective)", "Cadre clair, visibilité de l'avancement, livraisons régulières", "Demande de la rigueur sur les cérémonies"],
    ["Kanban", "Flux continu visualisé sur un tableau, limitation du travail en cours", "Simple, souple, adapté à la maintenance", "Pas d'itérations ni d'engagement par période"],
    ["XP (eXtreme Programming)", "Pratiques d'ingénierie : tests d'abord, binômes, intégration continue", "Haute qualité du code", "Exigeant, difficile à appliquer seul"]], [16, 36, 26, 22]);
H3("1.4.3 Méthodologie adoptée : Scrum");
P(`Nous avons choisi <b>Scrum</b>, la méthode agile la plus répandue, car elle convient à un projet dont les besoins se précisent au fil des démonstrations, et parce qu'elle permet de livrer une application testée et déployée à la fin de chaque sprint. Scrum définit trois rôles :`);
UL([`le <b>Product Owner</b>, qui porte la vision du produit et priorise le backlog ;`, `le <b>Scrum Master</b>, qui veille au respect de la méthode et lève les obstacles ;`, `l'<b>équipe de développement</b>, qui réalise les fonctionnalités.`]);
P(`Le travail est organisé en <b>sprints</b> de une à deux semaines. Chaque sprint commence par une réunion de planification, comporte un point quotidien et se termine par une revue (démonstration de l'incrément) et une rétrospective (amélioration de la façon de travailler). Nous avons complété Scrum par des pratiques issues de XP : des tests automatisés écrits avec le code et un déploiement continu après chaque sprint.`);
H2("1.5 Langage de modélisation : UML");
P(`Pour la conception, nous avons utilisé <b>UML</b> (Unified Modeling Language), langage de modélisation graphique normalisé par l'OMG. UML ne dépend d'aucune méthode ni d'aucun langage de programmation ; il offre des diagrammes complémentaires pour décrire un système sous plusieurs angles. Nous avons retenu les diagrammes suivants :`);
UL([`le <b>diagramme de cas d'utilisation</b>, qui décrit les fonctionnalités du système du point de vue des acteurs ;`, `le <b>diagramme de classes</b>, qui décrit la structure statique des données et leurs relations ;`,
    `le <b>diagramme de séquence</b>, qui décrit les échanges de messages entre les objets dans le temps ;`, `le <b>diagramme d'activité</b>, qui décrit l'enchaînement des actions et des décisions d'un traitement ;`,
    `le <b>diagramme d'états-transitions</b>, qui décrit le cycle de vie d'un objet.`]);
H2("1.6 Planification du projet");
P(`Le projet a été planifié en une phase de lancement, huit sprints de réalisation et une phase de clôture consacrée à la rédaction du rapport. Le Tableau ${nextTab()} présente le planning prévisionnel sous forme de diagramme de Gantt (une colonne par semaine). [Adapter les semaines aux dates réelles du stage.]`);
{
    const W = 20, rows = [["Étude du besoin et de l'existant", 1, 1], ["Analyse et conception globale", 2, 2], ["Sprint 1 — Authentification et comptes", 3, 4], ["Sprint 2 — Base de données et API", 5, 6],
        ["Sprint 3 — Tableau de bord et modules", 7, 8], ["Sprint 4 — Gestion des opérations", 9, 10], ["Sprint 5 — Gestion des données et rôles", 11, 12], ["Sprint 6 — Ergonomie, qualité et déploiement", 13, 14], ["Sprint 7 — Plateforme multi-entreprises et site public", 15, 16], ["Sprint 8 — Pilotage, finances, équipe, import et rappels", 17, 18], ["Rédaction du rapport", 18, 20]];
    tabN++;
    add(`<p class="tcap">Tableau ${chap}.${tabN} : Diagramme de Gantt prévisionnel</p>`); toc.push({ k: "lot", l: 1, t: `Tableau ${chap}.${tabN} : Diagramme de Gantt prévisionnel` });
    add(`<table class="t gantt"><tr><th class="gl">Tâche</th>${Array.from({ length: W }, (_, i) => `<th>S${i + 1}</th>`).join("")}</tr>${rows.map(([t, a, b], ri) => `<tr><td class="gl">${t}</td>${Array.from({ length: W }, (_, i) => `<td${i + 1 >= a && i + 1 <= b ? ` class="${ri < 2 ? "g1" : ri === rows.length - 1 ? "g3" : "g2"}"` : ""}>&nbsp;</td>`).join("")}</tr>`).join("")}</table>`);
}
H2("1.7 Conclusion");
P(`Dans ce chapitre, nous avons présenté l'organisme d'accueil et le cadre du projet, mis en évidence les limites des solutions existantes et décrit la plateforme proposée. Nous avons également justifié le choix de Scrum et d'UML et présenté la planification du travail. Le chapitre suivant détaille l'analyse et la spécification des besoins.`);

// ================================================================== CHAPTER 2
CH("Analyse et spécification des besoins");
H2("2.1 Introduction");
P(`L'analyse des besoins est une étape essentielle : elle fixe ce que le système doit faire et dans quelles conditions. Dans ce chapitre, nous identifions les acteurs, puis nous détaillons les besoins fonctionnels et non fonctionnels. Nous présentons ensuite les diagrammes globaux de cas d'utilisation et de classes, l'architecture de la solution, l'application de Scrum au projet (rôles, backlog, sprints) et enfin l'environnement de travail.`);
H2("2.2 Identification des acteurs");
P(`Un acteur est une entité externe qui interagit avec le système. Mission Control distingue cinq acteurs : le visiteur, les trois rôles d'un compte d'entreprise, hiérarchisés (chacun hérite des droits du rôle inférieur), et l'administrateur de la plateforme, qui gère la plateforme elle-même sans jamais voir les données des entreprises.`);
TAB("Acteurs du système", ["Acteur", "Description", "Tables modifiables"], [
    ["Visiteur", "Personne non connectée, par exemple le dirigeant d'une PME qui découvre le produit", "Aucune ; il consulte le site public, envoie un message, s'abonne à une formule ou se connecte"],
    ["Analyste", "Employé qui suit l'activité quotidienne", "Tâches, événements du calendrier, demandes d'approbation, décisions, commentaires, notifications, dossiers d'enquête, alertes, incidents ; ajout au journal d'activité"],
    ["Responsable", "Manager qui gère les données métier (hérite de l'analyste)", "En plus : clients, interactions clients, fournisseurs, produits, projets, missions, objectifs stratégiques, commandes, paiements, dépenses, risques, qualité des données, preuves d'enquête"],
    ["Administrateur", "Gère l'organisation et les accès de son entreprise (hérite du responsable)", "En plus : employés, départements et comptes utilisateurs de son entreprise"],
    ["Administrateur de la plateforme", "Membre de l'équipe Mission Control, connecté au back office", "Entreprises, inscriptions, articles du blog, partenaires, clients, messages et administrateurs ; il voit seulement les nombres de comptes et de lignes d'une entreprise"]], [16, 30, 54]);
H2("2.3 Besoins fonctionnels");
P(`Les besoins fonctionnels décrivent les services que le système doit rendre à chaque acteur.`);
H3("2.3.1 Visiteur");
UL([`<b>Découvrir le produit</b> sur le site public : une page par espace et par fonctionnalité, des pages par métier, les tarifs, un guide, un blog, les clients et les partenaires, et une vidéo de démonstration.`,
    `<b>S'abonner</b> : choisir une formule, saisir son entreprise, son nom, son e-mail et un mot de passe, puis payer par carte ; son espace est créé dès que le paiement est accepté.`,
    `<b>Envoyer un message</b> à l'équipe depuis le formulaire de contact.`, `<b>Se connecter</b> avec son e-mail et son mot de passe.`]);
H3("2.3.2 Analyste");
UL([`<b>Consulter le tableau de bord</b> : bandeau d'indicateurs clés (santé de l'entreprise, alertes ouvertes, incidents actifs, pouls du chiffre d'affaires, fraîcheur des données) et 35 modules d'analyse.`,
    `<b>Filtrer</b> toutes les analyses par période (par exemple les 12 derniers mois) et par département.`,
    `<b>Rechercher</b> un module, un client, une commande ou un projet depuis une palette de commandes (Ctrl+K) et ouvrir sa fiche détaillée.`,
    `<b>Gérer les opérations</b> : créer, modifier et supprimer des tâches et des événements du calendrier ; enregistrer des décisions ; publier des commentaires et corriger les siens ; soumettre et traiter les demandes d'approbation ; suivre les incidents et les alertes.`,
    `<b>Simuler et comparer</b> : simulateur de crise, bac à sable métier, studio de comparaison de départements, produits, clients ou périodes.`,
    `<b>Consulter</b> en lecture seule les tables qu'il ne peut pas modifier.`, `<b>Personnaliser</b> l'interface (thème clair ou sombre, densité, page d'accueil) ; ses préférences sont enregistrées sur son compte.`,
    `<b>Exporter</b> un tableau et <b>partager</b> l'adresse d'une page.`, `<b>Recevoir par e-mail</b> ses échéances du lendemain, ses tâches en retard, les approbations qui l'attendent et un résumé le lundi ; il peut couper ces e-mails.`]);
H3("2.3.3 Responsable");
UL([`Toutes les fonctionnalités de l'analyste.`, `<b>Gérer les données métier</b> (création, modification, suppression) : clients, produits, fournisseurs, commandes, paiements, dépenses, projets, missions, objectifs, risques.`, `<b>Supprimer</b> une décision ou une demande d'approbation, ce qu'un analyste ne peut pas faire.`, `<b>Suivre</b> la trésorerie, le coût réel des projets et la charge de l'équipe.`, `<b>Importer et exporter</b> les données en fichiers Excel ou CSV, chaque ligne étant vérifiée avant l'enregistrement.`]);
H3("2.3.4 Administrateur");
UL([`Toutes les fonctionnalités du responsable.`, `<b>Gérer l'organisation</b> : employés et départements.`, `<b>Gérer les comptes</b> : créer un utilisateur, changer son rôle, le supprimer ; le compte de démonstration est protégé et un administrateur ne peut pas se retirer ses propres droits. Le nombre de comptes est limité par la formule de l'entreprise.`, `<b>Lier un compte à un employé</b> et le limiter, si besoin, à son département : il ne voit et ne modifie alors que les données de ce département.`]);
H3("2.3.5 Administrateur de la plateforme");
UL([`<b>Suivre les inscriptions</b> et les paiements des abonnements (en attente, payé, échoué).`,
    `<b>Gérer les entreprises</b> : en créer une avec son premier administrateur, qui reçoit un lien d'activation ; changer la formule ; suspendre, réactiver ou supprimer une entreprise suspendue. L'entreprise de démonstration est protégée.`,
    `<b>Gérer le contenu du site</b> : articles du blog, partenaires et clients, avec leurs images, sans modifier le code.`,
    `<b>Traiter les messages</b> reçus par le formulaire de contact.`, `<b>Gérer les administrateurs</b> de la plateforme et consulter le <b>journal</b> de leurs actions.`]);
H2("2.4 Besoins non fonctionnels");
TAB("Besoins non fonctionnels", ["Besoin", "Description"], [
    ["Exactitude", "Les indicateurs sont recalculés à partir des données sources et vérifiés par des valeurs de référence : chiffre d'affaires net 13 936 612,92 TND, chiffre d'affaires brut 16 628 482,55 TND, 27 incidents ouverts, 56 alertes ouvertes."],
    ["Sécurité", "Authentification par jeton, mots de passe hachés, contrôle des droits côté serveur (réponse 403), limitation des tentatives de connexion, secrets hors du code source."],
    ["Intégrité des données", "Clés étrangères, listes de valeurs ENUM, validation de chaque champ (réponse 422 avec un message par champ), journal d'activité non modifiable."],
    ["Ergonomie", "Interface entièrement en français, formats tunisiens (6,70 M TND ; 37,8 % ; 22 nov. 2026), thèmes clair et sombre, retour visuel après chaque action."],
    ["Adaptabilité", "Affichage adapté au bureau, à la tablette (≤ 1 024 px) et au téléphone (≤ 640 px)."],
    ["Performance", "Données du tableau de bord mises en cache côté serveur et invalidées seulement après une modification."],
    ["Maintenabilité", "Code typé (PHP 8.5, TypeScript), schéma et énumérations générés depuis une source unique, tests automatisés."],
    ["Disponibilité", "Application hébergée dans le cloud, accessible à tout moment par une simple adresse web."],
    ["Isolation des entreprises", "Chaque requête est limitée à l'entreprise du compte connecté ; les clés composites empêchent une ligne de désigner une ligne d'une autre entreprise."],
    ["Confidentialité du paiement", "Le mot de passe saisi à l'inscription est haché et le formulaire chiffré jusqu'au paiement ; seuls les quatre derniers chiffres de la carte sont conservés."]], [22, 78]);
H2("2.5 Diagramme de cas d'utilisation global");
P(`La Figure ${nextFig()} présente le diagramme de cas d'utilisation global. Il montre la hiérarchie des rôles par la relation de généralisation entre acteurs : le responsable hérite des cas de l'analyste et l'administrateur de ceux du responsable. L'administrateur de la plateforme, à droite, n'hérite d'aucun rôle d'entreprise.`);
FIG("d-uc-global.png", "Diagramme de cas d'utilisation global", 520, 760);
H2("2.6 Diagramme de classes global");
P(`La Figure ${nextFig()} présente les principales classes du domaine et leurs associations. Pour la lisibilité, seuls les attributs les plus importants sont affichés ; les dictionnaires de données des sprints les détaillent.`);
FIG("d-class-global.png", "Diagramme de classes global (principales entités)", 600, 800);
H2("2.7 Architecture de la solution");
H3("2.7.1 Architecture physique");
P(`L'application suit une architecture <b>trois tiers</b>. Le navigateur de l'utilisateur (client) dialogue en HTTPS avec un serveur applicatif Laravel, seul autorisé à accéder au serveur de base de données MySQL. En production, le serveur applicatif et la base sont deux services de la plateforme Railway (Figure ${nextFig()}).`);
FIG("d-arch-physique.png", "Architecture physique (déploiement)");
H3("2.7.2 Architecture logique");
P(`Côté serveur, Laravel applique le patron <b>MVC</b> adapté à une API : les routes dirigent chaque requête vers un contrôleur, qui s'appuie sur des requêtes de formulaire pour la validation, sur des politiques pour les droits et sur des classes de service pour l'accès aux données ; la « vue » est la réponse JSON. Côté client, l'interface React est organisée en modules d'écran, un magasin d'état (Store) qui synchronise les modifications avec l'API, et un client HTTP. La Figure ${nextFig()} résume cette organisation.`);
FIG("d-arch-logique.png", "Architecture logique en couches", 560, 760);
H2("2.8 Application de Scrum au projet");
H3("2.8.1 Rôles Scrum");
TAB("Répartition des rôles Scrum", ["Rôle", "Personne"], [["Product Owner", "[Encadrant professionnel]"], ["Scrum Master", "[Encadrant universitaire ou professionnel]"], ["Équipe de développement", "Hedi Souaied"]], [40, 60]);
H3("2.8.2 Backlog du produit");
P(`Le backlog du produit regroupe l'ensemble des fonctionnalités sous forme de récits utilisateur (user stories), priorisées et estimées en points de complexité. Le Tableau ${nextTab()} le présente.`);
const BL = [
    ["US-01", "En tant que visiteur, je veux créer un compte afin d'accéder à la plateforme.", "Haute", 3, 1], ["US-02", "En tant qu'utilisateur, je veux me connecter avec mon e-mail et mon mot de passe afin d'accéder à mon espace.", "Haute", 3, 1],
    ["US-03", "En tant qu'utilisateur, je veux me déconnecter afin de protéger mon compte.", "Haute", 1, 1], ["US-04", "En tant qu'utilisateur, je veux que mes préférences (thème, page d'accueil…) soient conservées sur mon compte.", "Moyenne", 2, 1],
    ["US-05", "En tant qu'administrateur technique, je veux un schéma de 32 tables reliées par des clés étrangères afin de garantir la cohérence des données.", "Haute", 8, 2], ["US-06", "En tant que développeur, je veux remplir une base vide avec des données de démonstration afin de tester l'application.", "Haute", 5, 2],
    ["US-07", "En tant que développeur, je veux vérifier automatiquement que les indicateurs calculés sont exacts.", "Moyenne", 2, 2], ["US-08", "En tant qu'utilisateur, je veux que les données du tableau de bord se chargent rapidement.", "Moyenne", 3, 2],
    ["US-09", "En tant qu'analyste, je veux consulter les indicateurs clés de l'entreprise.", "Haute", 5, 3], ["US-10", "En tant qu'analyste, je veux filtrer les analyses par période et par département.", "Haute", 3, 3],
    ["US-11", "En tant qu'analyste, je veux naviguer entre les 35 modules d'analyse.", "Haute", 8, 3], ["US-12", "En tant qu'analyste, je veux rechercher un élément depuis une palette de commandes.", "Moyenne", 3, 3],
    ["US-13", "En tant qu'analyste, je veux exporter un tableau.", "Basse", 2, 3], ["US-14", "En tant qu'utilisateur, je veux choisir un thème clair ou sombre.", "Basse", 1, 3],
    ["US-15", "En tant qu'analyste, je veux créer, modifier et supprimer des tâches.", "Haute", 5, 4], ["US-16", "En tant qu'analyste, je veux planifier des événements dans un calendrier.", "Moyenne", 5, 4],
    ["US-17", "En tant qu'analyste, je veux traiter les demandes d'approbation.", "Haute", 3, 4], ["US-18", "En tant qu'analyste, je veux suivre les incidents et les alertes.", "Haute", 3, 4],
    ["US-19", "En tant qu'utilisateur, je veux que chaque modification soit tracée dans un journal d'activité.", "Moyenne", 3, 4], ["US-20", "En tant que responsable, je veux gérer les données métier depuis un écran unique.", "Haute", 8, 5],
    ["US-21", "En tant que responsable, je veux choisir les statuts et priorités dans des listes contrôlées.", "Haute", 5, 5], ["US-22", "En tant qu'administrateur, je veux que chaque rôle n'accède qu'aux tables autorisées.", "Haute", 5, 5],
    ["US-23", "En tant qu'administrateur, je veux gérer les comptes et leurs rôles.", "Haute", 5, 5], ["US-24", "En tant qu'administrateur, je veux que le compte de démonstration soit protégé.", "Basse", 1, 5],
    ["US-25", "En tant qu'utilisateur, je veux utiliser l'application sur téléphone et tablette.", "Haute", 5, 6], ["US-26", "En tant qu'utilisateur, je veux que chaque page ait sa propre adresse.", "Moyenne", 3, 6],
    ["US-27", "En tant qu'utilisateur, je veux une interface entièrement en français.", "Haute", 5, 6], ["US-28", "En tant que développeur, je veux des tests automatisés qui valident chaque livraison.", "Haute", 5, 6],
    ["US-29", "En tant que client, je veux que l'application soit déployée en ligne.", "Haute", 3, 6],
    ["US-30", "En tant qu'entreprise cliente, je veux que mes données soient séparées de celles des autres entreprises.", "Haute", 8, 7], ["US-31", "En tant que visiteur, je veux découvrir le produit sur un site public (fonctionnalités, tarifs, guide, blog).", "Haute", 8, 7],
    ["US-32", "En tant que visiteur, je veux choisir une formule, payer en ligne et obtenir mon espace aussitôt.", "Haute", 8, 7], ["US-33", "En tant qu'administrateur de la plateforme, je veux gérer les entreprises et suivre les inscriptions.", "Haute", 5, 7],
    ["US-34", "En tant qu'administrateur de la plateforme, je veux publier des articles et gérer les partenaires et les clients sans modifier le code.", "Moyenne", 5, 7],
    ["US-35", "En tant que visiteur, je veux envoyer un message à l'équipe, qui le traite dans le back office.", "Moyenne", 3, 7], ["US-36", "En tant que visiteur, je veux regarder une vidéo de démonstration avant de m'abonner.", "Basse", 1, 7],
    ["US-37", "En tant que visiteur de la démonstration, je veux des données datées d'aujourd'hui afin que les retards et les échéances restent parlants.", "Moyenne", 2, 8], ["US-38", "En tant que dirigeant, je veux savoir pourquoi la note de santé n'est pas à 100.", "Haute", 3, 8],
    ["US-39", "En tant que dirigeant, je veux voir sur le campus où sont les problèmes et quels entrepôts vont mal.", "Haute", 3, 8], ["US-40", "En tant que responsable, je veux suivre le coût réel et l'avancement de chaque projet par rapport au plan.", "Haute", 5, 8],
    ["US-41", "En tant que responsable financier, je veux voir qui doit de l'argent, depuis quand, et les trois prochains mois.", "Haute", 5, 8], ["US-42", "En tant que responsable, je veux voir qui est surchargé et qui est disponible.", "Moyenne", 3, 8],
    ["US-43", "En tant que responsable, je veux importer et exporter mes données en fichiers Excel ou CSV.", "Haute", 8, 8], ["US-44", "En tant qu'administrateur, je veux lier un compte à un employé et le limiter à son département.", "Haute", 5, 8],
    ["US-45", "En tant qu'utilisateur, je veux recevoir par e-mail mes échéances, mes retards et mes approbations en attente.", "Haute", 5, 8], ["US-46", "En tant que visiteur et administrateur de la plateforme, je veux voir ces nouveautés sur le site et l'état des e-mails dans le back office.", "Basse", 2, 8]];
TAB("Backlog du produit", ["ID", "Récit utilisateur", "Priorité", "Points", "Sprint"], BL.map(r => [r[0], r[1], r[2], r[3], r[4]]), [9, 61, 12, 9, 9]);
H3("2.8.3 Planification des sprints");
TAB("Découpage en sprints", ["Sprint", "Objectif", "Récits", "Durée"], [
    ["Sprint 1", "Authentification et comptes", "US-01 à US-04", "2 semaines"], ["Sprint 2", "Base de données et API", "US-05 à US-08", "2 semaines"],
    ["Sprint 3", "Tableau de bord et modules d'analyse", "US-09 à US-14", "2 semaines"], ["Sprint 4", "Gestion des opérations", "US-15 à US-19", "2 semaines"],
    ["Sprint 5", "Gestion des données et des rôles", "US-20 à US-24", "2 semaines"], ["Sprint 6", "Ergonomie, qualité et déploiement", "US-25 à US-29", "2 semaines"], ["Sprint 7", "Plateforme multi-entreprises, inscription payante et site public", "US-30 à US-36", "2 semaines"], ["Sprint 8", "Pilotage fiable, trésorerie, charge de l'équipe, import Excel, espaces de département et rappels", "US-37 à US-46", "2 semaines"]], [14, 46, 22, 18]);
H2("2.9 Environnement de travail");
H3("2.9.1 Environnement matériel");
TAB("Environnement matériel", ["Élément", "Caractéristique"], [["Ordinateur", "[Marque et modèle]"], ["Processeur", "[…]"], ["Mémoire vive", "[…] Go"], ["Système d'exploitation", "Windows 11 Pro avec WSL 2 (Ubuntu)"]], [35, 65]);
H3("2.9.2 Environnement logiciel et technologies");
TAB("Technologies et outils utilisés", ["Technologie / outil", "Rôle dans le projet"], [
    ["PHP 8.5 et Laravel 13", "Langage et framework du serveur : routes, contrôleurs, validation, politiques, migrations, commandes Artisan"],
    ["Laravel Sanctum", "Authentification de l'API par jetons d'accès personnels"], ["MySQL 8", "Système de gestion de base de données relationnelle"],
    ["React", "Bibliothèque d'interface utilisateur (composants, rendu)"], ["TypeScript", "JavaScript typé pour fiabiliser le code de l'interface"],
    ["Vite", "Serveur de développement et construction optimisée de l'interface"], ["Less", "Feuilles de style : thèmes, mise en page responsive"],
    ["Node.js 22", "Environnement d'exécution des outils de construction et des scripts de test"], ["PHPUnit", "Tests fonctionnels de l'API"],
    ["Google Chrome sans interface", "Tests de bout en bout pilotés par le protocole DevTools"], ["Docker", "Image de production reproductible"],
    ["Railway", "Hébergement cloud de l'application et de la base MySQL"], ["Git et GitHub", "Gestion des versions du code source"],
    ["Stripe Checkout (mode test)", "Passerelle de paiement prévue pour la production ; une passerelle de test intégrée sert à la démonstration"], ["Visual Studio Code", "Éditeur de code"], ["WSL 2 (Ubuntu)", "Environnement Linux sous Windows pour PHP et MySQL"]], [32, 68]);
H2("2.10 Conclusion");
P(`Ce chapitre a permis de fixer les besoins du système, de présenter sa vue d'ensemble à travers les diagrammes globaux et son architecture, et d'organiser le travail en huit sprints à partir du backlog du produit. Les chapitres suivants détaillent la réalisation de chaque sprint, en commençant par l'authentification et la gestion des comptes.`);

// ================================================================== SPRINT 1
CH("Sprint 1 : Authentification et comptes");
H2(`${chap}.1 Introduction`);
P(`Ce premier sprint pose les fondations de la sécurité : la création de compte, la connexion par jeton, la déconnexion et l'enregistrement des préférences de chaque utilisateur. Il comprend aussi la mise en place de l'environnement de développement (WSL, PHP 8.5, MySQL 8, Node.js) et du squelette des deux applications.`);
H2(`${chap}.2 Backlog du sprint`);
TAB("Backlog du sprint 1", ["ID", "Récit utilisateur", "Tâches", "Priorité"], [
    ["US-01", BL[0][1], "Route POST /api/auth/register ; règles de validation ; rôle analyste par défaut ; écran d'inscription", "Haute"],
    ["US-02", BL[1][1], "Route POST /api/auth/login limitée à 10 essais par minute ; jeton Sanctum ; écran de connexion ; conservation du jeton", "Haute"],
    ["US-03", BL[2][1], "Route POST /api/auth/logout qui révoque le jeton ; bouton de déconnexion", "Haute"],
    ["US-04", BL[3][1], "Colonnes JSON preferences et workspace ; routes GET et PUT /api/me/preferences", "Moyenne"]], [9, 36, 43, 12]);
H2(`${chap}.3 Diagramme de cas d'utilisation`);
P(`La Figure ${nextFig()} présente les cas d'utilisation du sprint. La création de compte et la connexion incluent toutes deux la validation des champs.`);
FIG("d-uc-s1.png", "Diagramme de cas d'utilisation du sprint 1", 600);
UCDESC("Se connecter", [["Acteur", "Visiteur"], ["Pré-condition", "Le visiteur possède un compte"], ["Post-condition", "Un jeton d'accès est créé ; le tableau de bord s'affiche"],
    ["Scénario nominal", "1. Le visiteur ouvre l'application.<br>2. Il saisit son e-mail et son mot de passe.<br>3. Le système vérifie les identifiants.<br>4. Le système crée un jeton et renvoie le profil.<br>5. L'interface charge les données et affiche le tableau de bord."],
    ["Scénario alternatif", "3a. Identifiants incorrects : le message « Ces identifiants ne correspondent à aucun compte » s'affiche sous le champ e-mail.<br>3b. Plus de 10 tentatives en une minute : la requête est refusée (429) et l'utilisateur doit patienter."]]);
H2(`${chap}.4 Diagramme de classes`);
P(`La Figure ${nextFig()} présente les classes du sprint. Un utilisateur possède un rôle (énumération ordonnée) et peut détenir plusieurs jetons d'accès, un par session.`);
FIG("d-class-s1.png", "Diagramme de classes du sprint 1");
H2(`${chap}.5 Dictionnaire de données`);
TAB("Dictionnaire de données de la table users", ["Attribut", "Type", "Contrainte", "Description"], [
    ["id", "BIGINT", "Clé primaire, auto-incrément", "Identifiant de l'utilisateur"], ["name", "VARCHAR(255)", "Obligatoire, 80 caractères maximum", "Nom complet"],
    ["email", "VARCHAR(255)", "Obligatoire, unique, format e-mail", "Adresse de connexion"], ["password", "VARCHAR(255)", "Obligatoire, haché (bcrypt)", "Mot de passe : 8 caractères minimum, lettres et chiffres"],
    ["role", "VARCHAR(20)", "analyst par défaut", "Rôle : analyst, manager ou admin"], ["preferences", "JSON", "Facultatif", "Thème, couleur d'accent, densité, taille du texte, menu replié, animations, page d'accueil"],
    ["workspace", "JSON", "Facultatif", "Espace de travail : éléments acquittés, contrôles revus"], ["created_at / updated_at", "TIMESTAMP", "Automatique", "Dates de création et de modification"]], [20, 16, 26, 38]);
H2(`${chap}.6 Diagramme de séquence`);
P(`La Figure ${nextFig()} détaille la connexion : l'interface envoie les identifiants, l'API les vérifie, crée un jeton et le renvoie ; l'interface le conserve et l'ajoute à toutes les requêtes suivantes dans l'en-tête <i>Authorization: Bearer</i>.`);
FIG("d-seq-s1.png", "Diagramme de séquence « Se connecter »");
H2(`${chap}.7 Diagramme d'activité`);
P(`La Figure ${nextFig()} montre le parcours d'entrée dans l'application : si un jeton valide est déjà enregistré, l'utilisateur arrive directement sur le tableau de bord ; sinon il se connecte ou crée un compte.`);
FIG("d-act-s1.png", "Diagramme d'activité de l'authentification", 420, 760);
H2(`${chap}.8 Réalisation`);
P(`L'authentification utilise <b>Laravel Sanctum</b> en mode jetons d'accès personnels, bien adapté à une application monopage qui appelle une API. Le contrôleur valide les entrées avec les règles de Laravel ; le mot de passe exige au moins huit caractères avec des lettres et des chiffres. L'inscription crée toujours un analyste : un rôle supérieur ne peut être attribué que par un administrateur.`);
CODE("backend/app/Http/Controllers/Api/AuthController.php (extrait)", `public function register(Request $request): JsonResponse
{
    $data = $request->validate([
        'name' => ['required', 'string', 'max:80'],
        'email' => ['required', 'string', 'email', 'max:190', 'unique:users,email'],
        'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
    ]);
    $user = User::create($data);

    return response()->json(['user' => $this->profile($user),
        'token' => $user->createToken('dashboard')->plainTextToken], 201);
}`);
P(`Les routes de connexion et d'inscription sont limitées à dix requêtes par minute pour freiner les attaques par force brute ; toutes les autres routes exigent un jeton valide (middleware <i>auth:sanctum</i>).`);
CODE("backend/routes/api.php (extrait)", `Route::middleware('throttle:10,1')->group(function () {
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);
});
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/me/preferences', [PreferenceController::class, 'show']);
    Route::put('/me/preferences', [PreferenceController::class, 'update']);
    // … données, schéma, utilisateurs
});`);
P(`Les Figures ${nextFig()} et ${chap}.${figN + 2} présentent les écrans de connexion et de création de compte.`);
FIG("01-connexion.png", "Écran de connexion");
FIG("02-inscription.png", "Écran de création de compte");
H2(`${chap}.9 Revue du sprint`);
TAB("Revue du sprint 1", ["ID", "Récit", "État", "Validation"], [["US-01", "Créer un compte", "Terminé", "Test « a user can register and receives a token » ; règles de validation testées"], ["US-02", "Se connecter", "Terminé", "Test « login with correct and wrong password »"],
    ["US-03", "Se déconnecter", "Terminé", "Test « protected routes require a token and logout revokes it »"], ["US-04", "Préférences", "Terminé", "Test « preferences are saved per user »"]], [10, 24, 14, 52]);
P(`À la fin du sprint, un utilisateur peut créer un compte, se connecter, retrouver ses préférences et se déconnecter. Les messages d'erreur sont en français (test « messages are in French »).`);
H2(`${chap}.10 Conclusion`);
P(`Ce sprint a mis en place une authentification sécurisée et réutilisée par toutes les fonctionnalités suivantes. Le sprint 2 construit la base de données et l'API qui alimentent le tableau de bord.`);

// ================================================================== SPRINT 2
CH("Sprint 2 : Base de données et API");
H2(`${chap}.1 Introduction`);
P(`Ce sprint construit le cœur des données : le schéma de 32 tables, ses 61 relations et l'API qui fournit au tableau de bord toutes les données dont il a besoin, mises en cache pour la rapidité.`);
H2(`${chap}.2 Backlog du sprint`);
TAB("Backlog du sprint 2", ["ID", "Récit utilisateur", "Tâches", "Priorité"], [
    ["US-05", BL[4][1], "Description unique des tables et relations ; génération de la configuration ; migration des 32 tables ; clés étrangères", "Haute"],
    ["US-06", BL[5][1], "Commande de remplissage exécutée seulement si la base est vide", "Haute"],
    ["US-07", BL[6][1], "Comparaison à des valeurs de référence : chiffre d'affaires net et brut, incidents et alertes ouverts", "Moyenne"],
    ["US-08", BL[7][1], "Route GET /api/feeds ; format compact en colonnes ; cache versionné invalidé après chaque écriture", "Moyenne"]], [9, 36, 43, 12]);
H2(`${chap}.3 Diagramme de cas d'utilisation`);
FIG("d-uc-s2.png", "Diagramme de cas d'utilisation du sprint 2", 600);
UCDESC("Charger les flux de données", [["Acteur", "Utilisateur connecté"], ["Pré-condition", "L'utilisateur possède un jeton d'accès valide"], ["Post-condition", "Le tableau de bord dispose des données à jour"],
    ["Scénario nominal", "1. L'interface demande les flux avec le jeton de l'utilisateur.<br>2. L'API vérifie le jeton.<br>3. Elle lit la version courante du cache.<br>4. Les flux en cache sont renvoyés.<br>5. L'interface affiche le tableau de bord."],
    ["Scénario alternatif", "2a. Jeton absent ou expiré : réponse 401 et retour à l'écran de connexion.<br>4a. Les données ont changé depuis la dernière lecture : les tables sont relues dans MySQL et le cache est renouvelé."]]);
H2(`${chap}.4 Diagramme de classes`);
P(`La Figure ${nextFig()} présente les classes de ce sprint. <i>MissionData</i> centralise la description des 32 tables et des 61 relations ; elle fournit les flux de données et les règles de validation, et gère la version du cache.`);
FIG("d-class-s2.png", "Diagramme de classes du sprint 2");
H2(`${chap}.5 Dictionnaire de données`);
P(`Les tableaux suivants détaillent deux tables représentatives du domaine commercial.`);
TAB("Dictionnaire de données de la table customers (75 lignes)", ["Attribut", "Type", "Contrainte", "Description"], [
    ["customer_id", "VARCHAR", "Clé primaire, format C0001", "Identifiant du client"], ["customer_name", "VARCHAR", "Obligatoire", "Nom du client"], ["customer_segment", "ENUM", "PME, Secteur public, Grand compte, ETI", "Segment commercial"],
    ["industry", "VARCHAR", "—", "Secteur d'activité (Santé, Télécoms, Logistique…)"], ["region", "VARCHAR", "—", "Région tunisienne"], ["acquisition_date", "DATE", "—", "Date d'acquisition du client"],
    ["customer_status", "ENUM", "Actif, À risque, Perdu", "Statut du client"], ["annual_contract_value_tnd", "DECIMAL", "≥ 0", "Valeur annuelle du contrat en TND"]], [26, 13, 27, 34]);
TAB("Dictionnaire de données de la table sales_orders (450 lignes)", ["Attribut", "Type", "Contrainte", "Description"], [
    ["order_id", "VARCHAR", "Clé primaire", "Identifiant de la commande"], ["customer_id", "VARCHAR", "Clé étrangère → customers", "Client"], ["order_date", "DATE", "Indexée → dim_date", "Date de la commande"],
    ["sales_owner_id", "VARCHAR", "Clé étrangère → employees", "Commercial responsable"], ["sales_channel", "ENUM", "Liste contrôlée", "Canal de vente"], ["order_status", "ENUM", "Liste contrôlée", "Statut de la commande"],
    ["net_amount_tnd", "DECIMAL", "≥ 0", "Montant hors taxes"], ["tax_amount_tnd", "DECIMAL", "≥ 0", "Montant des taxes"], ["gross_amount_tnd", "DECIMAL", "≥ 0", "Montant toutes taxes comprises"], ["promised_delivery_date", "DATE", "—", "Date de livraison promise"]], [26, 13, 27, 34]);
H2(`${chap}.6 Diagramme de séquence`);
P(`La Figure ${nextFig()} montre le chargement des flux de données. Si les données n'ont pas changé depuis la dernière lecture, elles sont servies directement depuis le cache ; sinon elles sont relues dans MySQL et mises en cache sous une nouvelle version.`);
FIG("d-seq-s2.png", "Diagramme de séquence « Charger les flux de données »");
H2(`${chap}.7 Diagramme d'activité`);
FIG("d-act-s2.png", "Diagramme d'activité du chargement des flux de données", 400, 760);
H2(`${chap}.8 Réalisation`);
H3(`${chap}.8.1 Schéma généré depuis une source unique`);
P(`Plutôt que d'écrire à la main 32 migrations et leurs règles de validation, nous avons décrit une seule fois les tables (colonnes, types, clé primaire) et les relations. Un script Node.js génère à partir de cette description le fichier de configuration <i>config/mission_control.php</i>, utilisé à la fois par la migration, par la validation de l'API et par l'interface. Ainsi, les trois parties restent toujours cohérentes.`);
P(`Les relations deviennent de vraies <b>clés étrangères</b> MySQL. Seules les relations secondaires vers le calendrier (dim_date) sont indexées sans être imposées, car une commande du jeu de données porte volontairement une date hors du calendrier, pour éprouver les contrôles de qualité.`);
H3(`${chap}.8.2 Données de démonstration et contrôle des calculs`);
P(`Une commande remplit une base vide avec un petit jeu de données fictives, utile pour développer, tester et présenter l'application. Les principaux indicateurs obtenus sont comparés à des valeurs de référence, ce qui permet de vérifier que les calculs restent exacts. Deux anomalies y sont placées volontairement, un montant brut de 99 999 TND et une livraison antérieure à la commande, afin de vérifier que le Docteur des données les détecte.`);
H3(`${chap}.8.3 API des flux et cache`);
P(`La route <i>GET /api/feeds</i> renvoie les colonnes publiées de chaque table dans un format compact (la liste des colonnes une seule fois, puis les lignes sous forme de tableaux), ce qui réduit fortement la taille de la réponse. Le salaire des employés n'est jamais publié. Les flux sont mis en cache avec un numéro de version ; chaque écriture incrémente ce numéro, ce qui invalide le cache sans avoir à le vider.`);
CODE("backend/app/Support/MissionData.php (extrait)", `public static function version(): int
{
    return (int) Cache::get('mc.feeds.version', 1);
}

public static function bump(): void
{
    Cache::forever('mc.feeds.version', self::version() + 1);
}`);
H2(`${chap}.9 Revue du sprint`);
TAB("Revue du sprint 2", ["ID", "Récit", "État", "Validation"], [["US-05", "Schéma et relations", "Terminé", "Test « foreign keys are enforced and read-only tables are protected »"], ["US-06", "Données de démonstration", "Terminé", "Base remplie au premier démarrage, inchangée aux suivants"],
    ["US-07", "Valeurs de référence", "Terminé", "Test « import gives the expected totals »"], ["US-08", "Flux et cache", "Terminé", "Tests « feeds return 31 tables in columnar format without salary » et « feeds reflect writes »"]], [10, 24, 14, 52]);
H2(`${chap}.10 Conclusion`);
P(`À l'issue de ce sprint, la base de données est complète et cohérente, et l'API fournit rapidement toutes les données nécessaires. Le sprint 3 exploite ces données dans le tableau de bord.`);

// ================================================================== SPRINT 3
CH("Sprint 3 : Tableau de bord et modules d'analyse");
H2(`${chap}.1 Introduction`);
P(`Ce sprint réalise la partie visible la plus riche de l'application : le cadre de l'interface (en-tête, bandeau d'indicateurs, menu latéral, fil d'Ariane), les filtres globaux, la palette de recherche et les 35 modules d'analyse répartis en sept groupes.`);
H2(`${chap}.2 Backlog du sprint`);
TAB("Backlog du sprint 3", ["ID", "Récit utilisateur", "Tâches", "Priorité"], [
    ["US-09", BL[8][1], "Bandeau d'indicateurs : santé de l'entreprise, alertes, incidents, pouls du CA, fraîcheur des données", "Haute"], ["US-10", BL[9][1], "Sélecteurs de période et de département ; contexte de calcul commun à tous les modules", "Haute"],
    ["US-11", BL[10][1], "Menu latéral groupé ; 35 modules ; fil d'Ariane et bouton Retour", "Haute"], ["US-12", BL[11][1], "Palette Ctrl+K : modules, clients, commandes, projets ; panneau de détail", "Moyenne"],
    ["US-13", BL[12][1], "Export d'un tableau en fichier téléchargé par le navigateur", "Basse"], ["US-14", BL[13][1], "Thèmes clair et sombre ; préférence enregistrée", "Basse"]], [9, 36, 43, 12]);
H2(`${chap}.3 Diagramme de cas d'utilisation`);
FIG("d-uc-s3.png", "Diagramme de cas d'utilisation du sprint 3", 560);
UCDESC("Filtrer par période et département", [["Acteur", "Analyste"], ["Pré-condition", "L'utilisateur est connecté et le tableau de bord est chargé"], ["Post-condition", "Tous les indicateurs et modules sont recalculés ; le choix est mémorisé"],
    ["Scénario nominal", "1. L'analyste choisit une période (par exemple « 12 derniers mois ») et/ou un département.<br>2. Le système calcule le nouveau contexte (dates de début et de fin, période précédente pour les comparaisons).<br>3. Le module affiché est recalculé.<br>4. Les préférences sont enregistrées sur le compte."],
    ["Scénario alternatif", "3a. Aucune donnée pour le filtre choisi : le module affiche un message « Aucune donnée » au lieu d'un graphique vide."]]);
H2(`${chap}.4 Diagramme de classes`);
P(`La Figure ${nextFig()} présente les classes principales de l'interface. <i>App</i> orchestre l'affichage ; à chaque rendu, elle crée un contexte (<i>Ctx</i>) transmis au module courant, qui y trouve les données indexées, le contexte de filtre et les services (navigation, notifications, graphiques).`);
FIG("d-class-s3.png", "Diagramme de classes de l'interface (sprint 3)", 560);
H2(`${chap}.5 Dictionnaire de données`);
TAB("Modules d'analyse par groupe", ["Groupe", "Modules"], [
    ["Pilotage (5)", "Centre de commande, Salle de crise de direction, Terminal financier, Récit des données, Synthèse de direction"],
    ["Opérations (10)", "File des missions, Missions, Gestionnaire de tâches, Projets, Approbations, Calendrier, Registre des décisions, Notifications, Collaboration, Journal d'audit"],
    ["Intelligence (7)", "Assistant IA, Détective métier, Graphe de réseau, Radar des risques, Cause racine, Prévisions et graphe des KPI, Profils cibles"],
    ["Simulation (5)", "Simulation et laboratoire de scénarios, Simulateur de crise, Bac à sable métier, Machine à remonter le temps, Studio de comparaison"],
    ["Monde (2)", "Jumeau numérique 2D/3D, Intelligence géographique"], ["Données (4)", "Explorateur de données, Docteur des données, Sources de données, Gestion des données"], ["Système (2)", "Paramètres et aide, Utilisateurs et rôles"]], [20, 80]);
TAB("Indicateurs du bandeau supérieur", ["Indicateur", "Calcul", "Exemple affiché"], [
    ["Santé de l'entreprise", "Score sur 100 combinant chiffre d'affaires, incidents, alertes, retards et risques", "92/100"], ["Alertes ouvertes", "Nombre d'alertes non résolues", "56"],
    ["Incidents actifs", "Incidents non résolus, dont incidents critiques", "27 · 7 critiques"], ["Pouls du CA", "Chiffre d'affaires net de la période filtrée", "6,70 M TND"], ["Fraîcheur des données", "Date de la donnée la plus récente (dans le bandeau sur grand écran, sous le titre du Centre de commande sinon)", "au 22 nov. 2026"]], [24, 52, 24]);
H2(`${chap}.6 Diagramme de séquence`);
FIG("d-seq-s3.png", "Diagramme de séquence « Ouvrir un module et changer de période »");
H2(`${chap}.7 Diagramme d'activité`);
FIG("d-act-s3.png", "Diagramme d'activité de la navigation dans le tableau de bord", 600);
H2(`${chap}.8 Réalisation`);
P(`Au démarrage, l'interface charge en parallèle le profil, les flux de données et les préférences, puis construit des <b>index</b> en mémoire (par identifiant et par relation) qui rendent les calculs des modules instantanés. Chaque changement d'état (filtre, navigation, thème) relance le rendu du module courant. Les nombres et les dates sont mis en forme selon les conventions françaises et tunisiennes : <i>6,70 M TND</i>, <i>37,8 %</i>, <i>22 nov. 2026</i>.`);
P(`Les figures suivantes présentent une sélection des modules réalisés.`);
FIG("p-command.png", "Centre de commande");
FIG("p-warroom.png", "Salle de crise de direction");
FIG("p-terminal.png", "Terminal financier");
FIG("p-synthesis.png", "Synthèse de direction");
FIG("p-risk.png", "Radar des risques");
FIG("p-forecast.png", "Prévisions et graphe des KPI");
FIG("p-network.png", "Graphe de réseau");
FIG("p-geo.png", "Intelligence géographique");
FIG("p-explorer.png", "Explorateur de données");
FIG("p-doctor.png", "Docteur des données");
FIG("f-palette.png", "Palette de recherche (Ctrl+K)");
FIG("f-theme-sombre.png", "Thème sombre");
H2(`${chap}.9 Revue du sprint`);
TAB("Revue du sprint 3", ["ID", "Récit", "État", "Validation"], [["US-09", "Indicateurs clés", "Terminé", "Test de bout en bout : valeurs du bandeau vérifiées"], ["US-10", "Filtres", "Terminé", "Contrôle manuel des recalculs ; préférences enregistrées"],
    ["US-11", "35 modules", "Terminé", "Test de bout en bout : ouverture de chaque module sans erreur JavaScript"], ["US-12", "Palette", "Terminé", "Contrôle manuel"], ["US-13", "Export", "Terminé", "Contrôle manuel"], ["US-14", "Thèmes", "Terminé", "Test de bout en bout : thème conservé après rechargement"]], [10, 24, 14, 52]);
H2(`${chap}.10 Conclusion`);
P(`Le tableau de bord est désormais complet et réactif. Le sprint 4 permet aux analystes d'agir sur les opérations depuis ces mêmes écrans.`);

// ================================================================== SPRINT 4
CH("Sprint 4 : Gestion des opérations");
H2(`${chap}.1 Introduction`);
P(`Ce sprint rend la plateforme actionnable : les analystes peuvent créer et mettre à jour des tâches, planifier des événements, traiter les demandes d'approbation, suivre les incidents et les alertes, consigner des décisions et commenter. Chaque action est enregistrée dans MySQL et tracée dans le journal d'activité.`);
H2(`${chap}.2 Backlog du sprint`);
TAB("Backlog du sprint 4", ["ID", "Récit utilisateur", "Tâches", "Priorité"], [
    ["US-15", BL[14][1], "Routes POST, PATCH et DELETE /api/tables/{table} ; formulaire de tâche ; synchronisation avec annulation en cas d'erreur", "Haute"],
    ["US-16", BL[15][1], "Vue calendrier ; événements récurrents ; lien avec les tâches et projets", "Moyenne"], ["US-17", BL[16][1], "Écran des approbations ; changement de statut ; commentaire", "Haute"],
    ["US-18", BL[17][1], "Suivi des incidents et alertes ; changement de statut", "Haute"], ["US-19", BL[18][1], "Écriture automatique dans activity_log (Créé, Mis à jour, Supprimé) ; journal d'audit", "Moyenne"]], [9, 36, 43, 12]);
H2(`${chap}.3 Diagramme de cas d'utilisation`);
FIG("d-uc-s4.png", "Diagramme de cas d'utilisation du sprint 4", 560);
UCDESC("Gérer les tâches", [["Acteur", "Analyste (et rôles supérieurs)"], ["Pré-condition", "L'utilisateur est connecté avec un rôle au moins analyste"], ["Post-condition", "La tâche est enregistrée dans MySQL ; l'action figure dans le journal d'activité ; les indicateurs sont recalculés"],
    ["Scénario nominal", "1. L'analyste ouvre le Gestionnaire de tâches et clique sur « Nouvelle tâche ».<br>2. Il saisit le titre, le projet, le responsable, la priorité, le statut et les dates.<br>3. L'interface affiche immédiatement la tâche et envoie la requête à l'API.<br>4. L'API vérifie les droits et valide les champs, puis enregistre la tâche et trace l'action.<br>5. Une notification confirme la création."],
    ["Scénario alternatif", "4a. Champ invalide (date, valeur hors liste) : l'API répond 422 ; l'interface annule l'affichage provisoire et montre le message sous le champ concerné.<br>4b. Référence inexistante (projet ou employé supprimé) : message clair, la tâche n'est pas créée."]]);
H2(`${chap}.4 Diagramme de classes`);
FIG("d-class-s4.png", "Diagramme de classes du sprint 4", 560);
H2(`${chap}.5 Diagramme d'états-transitions`);
P(`Le cycle de vie d'une tâche est décrit par la Figure ${nextFig()}. Les statuts correspondent exactement aux valeurs de la liste contrôlée de la colonne <i>task_status</i>.`);
FIG("d-state-s4.png", "Diagramme d'états-transitions d'une tâche");
H2(`${chap}.6 Dictionnaire de données`);
TAB("Dictionnaire de données de la table tasks (100 lignes)", ["Attribut", "Type", "Contrainte", "Description"], [
    ["task_id", "VARCHAR", "Clé primaire", "Identifiant de la tâche"], ["project_id", "VARCHAR", "Clé étrangère → projects", "Projet"], ["department_id", "VARCHAR", "Clé étrangère → departments", "Département"],
    ["assignee_employee_id", "VARCHAR", "Clé étrangère → employees", "Employé chargé de la tâche"], ["task_title", "VARCHAR", "Obligatoire", "Titre"], ["task_status", "ENUM", "À faire, À planifier, En cours, Bloqué, Terminé", "Statut"],
    ["priority", "ENUM", "Critique, Élevée, Moyenne, Faible", "Priorité"], ["created_date", "DATE", "—", "Date de création"], ["due_date", "DATE", "—", "Échéance"], ["task_type", "ENUM", "Liste contrôlée", "Type de tâche"]], [26, 13, 31, 30]);
TAB("Dictionnaire de données de la table approval_requests (25 lignes)", ["Attribut", "Type", "Contrainte", "Description"], [
    ["approval_id", "VARCHAR", "Clé primaire", "Identifiant de la demande"], ["request_type", "ENUM", "Liste contrôlée", "Type de demande"], ["priority", "ENUM", "Critique, Élevée, Moyenne, Faible", "Priorité"],
    ["requested_amount_tnd", "DECIMAL", "≥ 0", "Montant demandé"], ["requester_employee_id", "VARCHAR", "Clé étrangère → employees", "Demandeur"], ["approver_employee_id", "VARCHAR", "Clé étrangère → employees", "Approbateur"],
    ["approval_status", "ENUM", "En attente, Approuvé, Rejeté, Informations requises", "Statut"], ["request_date", "DATE", "—", "Date de la demande"], ["request_description", "VARCHAR", "—", "Description"]], [26, 13, 31, 30]);
H2(`${chap}.7 Diagramme de séquence`);
P(`La Figure ${nextFig()} montre la création d'une tâche. L'interface applique une <b>mise à jour optimiste</b> : la tâche apparaît immédiatement, puis la modification est envoyée à l'API ; en cas de refus, la modification locale est annulée (<i>revert</i>).`);
FIG("d-seq-s4.png", "Diagramme de séquence « Créer une tâche »");
H2(`${chap}.8 Diagramme d'activité`);
FIG("d-act-s4.png", "Diagramme d'activité « Traiter une demande d'approbation »", 460, 700);
H2(`${chap}.9 Réalisation`);
P(`Un contrôleur unique, <i>RecordController</i>, gère la création, la modification et la suppression pour toutes les tables modifiables. Il vérifie d'abord que la table est modifiable (sinon 404) et que le rôle le permet (sinon 403), valide les données avec les règles générées, puis enregistre l'opération et la trace dans le journal d'activité avec l'utilisateur connecté.`);
CODE("backend/app/Http/Controllers/Api/RecordController.php (extrait)", `public function store(Request $request, string $table): JsonResponse
{
    $meta = $this->editable($request, $table, 'create');
    $data = MissionData::toDb($table, $request->validate(MissionData::rules($table, true)));
    if (DB::table($table)->where($meta['primaryKey'], $data[$meta['primaryKey']])->exists()) {
        return response()->json(['message' => "{$data[$meta['primaryKey']]} existe déjà."], 409);
    }

    return $this->write($request, $table, 'Créé', (string) $data[$meta['primaryKey']],
        fn () => DB::table($table)->insert($data));
}`);
P(`Côté interface, le magasin d'état expose trois opérations (<i>add</i>, <i>change</i>, <i>remove</i>) qui mettent à jour l'affichage, tracent l'action et déclenchent la synchronisation avec l'API.`);
CODE("frontend/src/mc/core/state.ts (extrait)", `public add(t: TableName, row: Row, module: string, detail: string): void {
    this.patch(t).added.push(row);
    this.audit(module, "Créé", detail);
    this.saveWs();
    this.sync?.("add", t, String(row[KEYS[t]]), row);
}`);
P(`Les projets, les missions, les décisions, les demandes d'approbation et les commentaires se gèrent directement depuis leur propre page. Un bouton n'apparaît que si le rôle de l'utilisateur permet l'action, et l'API vérifie de nouveau ce droit. Les projets et les missions demandent le rôle responsable ; un analyste enregistre des décisions et traite des approbations, mais seul un responsable peut les supprimer. Un commentaire appartient à son auteur : lui seul peut le modifier ou le supprimer, ainsi que l'administrateur.`);
FIG("p-tasks.png", "Gestionnaire de tâches");
FIG("p-calendar.png", "Calendrier");
FIG("p-approvals.png", "Approbations");
FIG("p-projects.png", "Projets");
FIG("f-projects-edit.png", "Création d'un projet depuis sa page");
FIG("p-missions.png", "Missions");
FIG("p-decisions.png", "Registre des décisions");
FIG("p-collab.png", "Collaboration : discussions regroupées par type d'élément");
FIG("p-audit.png", "Journal d'audit");
H2(`${chap}.10 Revue du sprint`);
TAB("Revue du sprint 4", ["ID", "Récit", "État", "Validation"], [["US-15", "Tâches", "Terminé", "Test « a task can be created, updated and deleted and is audited » ; test de bout en bout jusqu'à MySQL"], ["US-16", "Calendrier", "Terminé", "Contrôle manuel ; occurrences récurrentes"],
    ["US-17", "Approbations", "Terminé", "Test « an analyst works on decisions and approvals but only a manager deletes them »"], ["US-18", "Incidents et alertes", "Terminé", "Contrôle manuel"], ["US-19", "Journal d'activité", "Terminé", "Entrées Créé / Mis à jour / Supprimé vérifiées par les tests"]], [10, 24, 14, 52]);
H2(`${chap}.11 Conclusion`);
P(`Les analystes peuvent désormais agir sur les opérations directement depuis le tableau de bord, avec une traçabilité complète. Le sprint 5 étend cette capacité aux données métier et introduit une gestion fine des rôles.`);

// ================================================================== SPRINT 5
CH("Sprint 5 : Gestion des données et des rôles");
H2(`${chap}.1 Introduction`);
P(`Ce sprint ajoute un écran générique de gestion des données pour toutes les tables modifiables, transforme les colonnes catégorielles en listes contrôlées (ENUM) sans modifier les données existantes, et met en place les trois rôles ainsi que la gestion des comptes par l'administrateur.`);
H2(`${chap}.2 Backlog du sprint`);
TAB("Backlog du sprint 5", ["ID", "Récit utilisateur", "Tâches", "Priorité"], [
    ["US-20", BL[19][1], "Route GET /api/schema ; écran « Gestion des données » : choix de la table, recherche, tri, pagination, formulaire généré ; identifiant proposé", "Haute"],
    ["US-21", BL[20][1], "60 énumérations PHP générées pour 67 colonnes ; migration de conversion sûre ; validation Rule::enum ; listes déroulantes", "Haute"],
    ["US-22", BL[21][1], "Énumération Role ; classe TableAccess ; réponses 403 ; boutons désactivés selon les droits", "Haute"],
    ["US-23", BL[22][1], "Ressource /api/users ; UserPolicy ; requêtes de formulaire ; écran « Utilisateurs et rôles »", "Haute"], ["US-24", BL[23][1], "Compte de démonstration administrateur, non modifiable et non supprimable", "Basse"]], [9, 36, 43, 12]);
H2(`${chap}.3 Diagramme de cas d'utilisation`);
FIG("d-uc-s5.png", "Diagramme de cas d'utilisation du sprint 5", 560);
UCDESC("Modifier une donnée métier", [["Acteur", "Responsable (ou administrateur)"], ["Pré-condition", "L'utilisateur est connecté avec un rôle au moins responsable"], ["Post-condition", "La ligne est modifiée dans MySQL ; l'action est tracée ; le tableau de bord est recalculé"],
    ["Scénario nominal", "1. Le responsable ouvre « Gestion des données » et choisit la table Clients.<br>2. Il recherche le client et clique sur sa ligne.<br>3. Le formulaire s'ouvre ; les statuts et segments sont proposés dans des listes.<br>4. Il modifie le statut et enregistre.<br>5. L'API vérifie le rôle, valide la valeur, enregistre et trace la modification."],
    ["Scénarios alternatifs", "5a. Rôle insuffisant : réponse 403 ; l'interface avait déjà désactivé les boutons.<br>5b. Valeur hors liste : réponse 422 et message sous le champ.<br>5c. Suppression d'un client qui a des commandes : refus avec le message « Impossible de supprimer : d'autres enregistrements y font référence »."]]);
H2(`${chap}.4 Diagramme de classes`);
FIG("d-class-s5.png", "Diagramme de classes du sprint 5", 600);
H2(`${chap}.5 Dictionnaire de données`);
TAB("Droits d'écriture par rôle (classe TableAccess)", ["Rôle minimum", "Tables modifiables"], [
    ["Analyste", "tasks, calendar_events, approval_requests, decisions, collaboration_comments, notifications, investigation_cases, alerts, incidents, activity_log (ajout seul)"],
    ["Responsable", "customers, customer_interactions, suppliers, products, projects, missions, strategic_goals, sales_orders, payments, expenses, risk_register, data_quality_issues, investigation_evidence"],
    ["Administrateur", "employees, departments, comptes utilisateurs"], ["Règles particulières", "Suppression d'une décision ou d'une demande d'approbation : responsable au minimum. Commentaires : seuls leur auteur et l'administrateur peuvent les modifier ou les supprimer."], ["Personne (lecture seule)", "dim_date, inventory_snapshots, entity_relationships, data_sources, scenarios, sales_order_items, kpi_targets"]], [24, 76]);
TAB("Exemples de listes contrôlées (colonnes ENUM)", ["Table.colonne", "Valeurs autorisées"], [
    ["customers.customer_status", "Actif, À risque, Perdu"], ["customers.customer_segment", "PME, Secteur public, Grand compte, ETI"], ["tasks.task_status", "À faire, À planifier, En cours, Bloqué, Terminé"],
    ["tasks.priority", "Critique, Élevée, Moyenne, Faible"], ["incidents.severity", "Critique, Élevée, Moyenne, Faible"], ["incidents.incident_status", "Ouvert, En investigation, Atténué, Résolu"],
    ["approval_requests.approval_status", "En attente, Approuvé, Rejeté, Informations requises"], ["calendar_events.event_type", "Réunion, Revue, Formation, Rappel, Maintenance, Jalon de projet, Appel client, Échéance de tâche"],
    ["projects.project_status", "Non démarré, En cours, En pause, À risque, Terminé"], ["missions.mission_status", "Non démarré, Actif, Bloqué, Terminé"]], [36, 64]);
H2(`${chap}.6 Diagramme de séquence`);
P(`La Figure ${nextFig()} détaille la modification d'un client et les trois contrôles successifs : le rôle (403), la valeur ENUM (422) et l'intégrité référentielle (422 avec un message clair).`);
FIG("d-seq-s5.png", "Diagramme de séquence « Modifier une donnée métier »");
H2(`${chap}.7 Diagramme d'activité`);
FIG("d-act-s5.png", "Diagramme d'activité de la gestion des comptes", 600);
H2(`${chap}.8 Réalisation`);
H3(`${chap}.8.1 Rôles et droits`);
P(`Les rôles sont une énumération PHP ordonnée ; la méthode <i>atLeast</i> permet d'exprimer simplement « au moins responsable ». La classe <i>TableAccess</i> associe à chaque table le rôle minimum pour la modifier, un rôle plus élevé pour certaines suppressions (<i>DELETE_ROLE</i>) et les tables dont chaque ligne appartient à son auteur (<i>OWN_ROWS</i>).`);
CODE("backend/app/Enums/Role.php (extrait)", `enum Role: string
{
    case Analyst = 'analyst';
    case Manager = 'manager';
    case Admin = 'admin';

    public function rank(): int
    {
        return match ($this) { self::Analyst => 1, self::Manager => 2, self::Admin => 3 };
    }

    public function atLeast(self $role): bool
    {
        return $this->rank() >= $role->rank();
    }
}`);
H3(`${chap}.8.2 Listes contrôlées sans modifier les données`);
P(`Les 60 énumérations PHP sont générées automatiquement à partir d'un fichier JSON qui liste les valeurs autorisées de 67 colonnes (certaines colonnes partagent la même liste). La migration de conversion vérifie d'abord les valeurs déjà présentes : une colonne n'est convertie en ENUM que si toutes ses valeurs figurent dans la liste. Aucune donnée existante n'est donc modifiée ; nous l'avons vérifié en comparant une empreinte des 32 tables avant et après la migration.`);
CODE("database/migrations/…_convert_categorical_columns_to_enums.php (extrait)", `foreach (ColumnEnums::MAP as $key => $enum) {
    [$table, $column] = explode('.', $key);
    $allowed = array_column($enum::cases(), 'value');
    $existing = DB::table($table)->whereNotNull($column)->distinct()->pluck($column)->all();
    if (array_diff($existing, $allowed) !== []) {
        Log::warning("{$key} n'est pas converti en ENUM : valeurs hors liste");
        continue;                                   // la colonne et ses données restent inchangées
    }
    $list = implode(', ', array_map(fn ($v) => DB::getPdo()->quote($v), $allowed));
    DB::statement("ALTER TABLE \`{$table}\` MODIFY \`{$column}\` ENUM({$list}) NULL");
}`);
H3(`${chap}.8.3 Écran générique de gestion des données`);
P(`L'écran « Gestion des données » ne contient aucune connaissance propre à une table : il lit la description publiée par <i>GET /api/schema</i> (colonnes, types, valeurs ENUM, références vers d'autres tables, droits de l'utilisateur) et construit dynamiquement le tableau et le formulaire. Les références sont proposées dans des listes, les valeurs ENUM dans des listes déroulantes, et un nouvel identifiant est proposé selon le format de la table (par exemple C0076 pour un nouveau client).`);
FIG("p-datamgmt.png", "Gestion des données : table des clients");
FIG("f-datamgmt-new.png", "Formulaire de création généré automatiquement");
FIG("f-datamgmt-edit.png", "Modification d'un enregistrement");
FIG("f-datamgmt-journal.png", "Journal d'activité en ajout seul");
FIG("p-users.png", "Utilisateurs et rôles : matrice des droits et liste des comptes");
FIG("f-users-new.png", "Création d'un compte utilisateur");
H2(`${chap}.9 Revue du sprint`);
TAB("Revue du sprint 5", ["ID", "Récit", "État", "Validation"], [["US-20", "Gestion des données", "Terminé", "Test « the schema lists columns, enums, references and the user's rights » ; test de bout en bout CRUD d'un client"],
    ["US-21", "Listes contrôlées", "Terminé", "Tests « categorical columns are MySQL enums holding every imported value » et « an unknown enum value is rejected »"],
    ["US-22", "Rôles et droits", "Terminé", "Tests « an analyst cannot write business data but a manager can » et « the activity log is append-only »"], ["US-23", "Gestion des comptes", "Terminé", "Tests de gestion des utilisateurs ; test de bout en bout création et suppression d'un analyste"],
    ["US-24", "Compte protégé", "Terminé", "Test de bout en bout « the demo account is protected »"]], [10, 22, 14, 54]);
H2(`${chap}.10 Conclusion`);
P(`La plateforme gère maintenant toutes ses données de façon sécurisée et cohérente. Le sprint suivant améliore l'ergonomie, consolide la qualité et met l'application en ligne.`);

// ================================================================== SPRINT 6
CH("Sprint 6 : Ergonomie, qualité et déploiement");
H2(`${chap}.1 Introduction`);
P(`Ce sixième sprint rend l'application agréable sur tous les écrans et entièrement en français, donne une adresse à chaque page, automatise les tests et déploie la plateforme sur le cloud.`);
H2(`${chap}.2 Backlog du sprint`);
TAB("Backlog du sprint 6", ["ID", "Récit utilisateur", "Tâches", "Priorité"], [
    ["US-25", BL[24][1], "Points de rupture 1 024 px et 640 px ; menu en tiroir ; tableaux défilants ; test sur téléphone et tablette", "Haute"],
    ["US-26", BL[25][1], "Adresse /app/&lt;page&gt; ; historique du navigateur ; actualisation ; conservation de la position de défilement", "Moyenne"],
    ["US-27", BL[26][1], "Traduction de l'interface, des messages de l'API et des données ; formats français", "Haute"], ["US-28", BL[27][1], "Tests PHPUnit ; tests de bout en bout dans Chrome sans interface", "Haute"],
    ["US-29", BL[28][1], "Dockerfile en deux étapes ; services Railway ; script de démarrage ; tests après déploiement", "Haute"]], [9, 36, 43, 12]);
H2(`${chap}.3 Diagramme de cas d'utilisation`);
FIG("d-uc-s6.png", "Diagramme de cas d'utilisation du sprint 6", 600);
H2(`${chap}.4 Diagramme de séquence`);
P(`La Figure ${nextFig()} montre l'actualisation d'une page : le serveur renvoie toujours la même page d'application pour toute adresse <i>/app/…</i>, puis l'application lit l'adresse et réaffiche la bonne page. Les fichiers de l'application sont servis séparément sous <i>/spa/</i>, afin qu'aucun dossier physique ne porte le même nom que les pages.`);
FIG("d-seq-s6.png", "Diagramme de séquence « Actualiser une page »");
H2(`${chap}.5 Diagramme d'activité`);
FIG("d-act-s6.png", "Diagramme d'activité de la livraison continue", 380, 760);
H2(`${chap}.6 Réalisation`);
H3(`${chap}.6.1 Interface adaptée à tous les écrans`);
P(`Au-delà de 1 024 px, l'affichage est celui du bureau. En dessous, le menu latéral devient un tiroir ouvert par le bouton ☰ et les grilles passent sur deux colonnes ; en dessous de 640 px, tout passe sur une colonne. Les contenus larges (tableaux, graphiques) défilent à l'intérieur de leur carte au lieu d'élargir la page ; un test automatique échoue si un module déborde, en nommant l'élément fautif.`);
FIG("tablet-01-dashboard.png", "Affichage sur tablette", 560);
{ // phone screenshots side by side
    const files = ["phone-01-dashboard.png", "phone-02-menu.png", "phone-03-tasks.png"];
    figN++;
    add(`<p class="fig">${files.map(f => { const s = size(f); const k = 190 / s.w; return `<img src="img/${f}" width="190" height="${Math.round(s.h * k)}">&nbsp;&nbsp;`; }).join("")}</p>`);
    toc.push({ k: "lof", l: 1, t: `Figure ${chap}.${figN} : Affichage sur téléphone : tableau de bord, menu en tiroir et tâches` }); add(`<p class="cap">Figure ${chap}.${figN} : Affichage sur téléphone : tableau de bord, menu en tiroir et tâches</p>`);
}
H3(`${chap}.6.2 Charte graphique`);
P(`L'interface suit une charte volontairement sobre : surfaces planes séparées par des filets fins, une seule famille de caractères (Archivo) et une couleur d'accent réservée à l'élément sélectionné et à l'action principale. Les statuts sont toujours écrits en toutes lettres à côté d'un repère coloré, et la palette des graphiques a été contrôlée pour les personnes daltoniennes en thème clair comme en thème sombre. Chaque utilisateur peut choisir le thème, une des quatre couleurs d'accent, la densité et la taille du texte (de 85 à 125 %) ; la mise en page s'adapte à la place réellement disponible.`);
H3(`${chap}.6.3 Une adresse par page`);
P(`Chaque page possède sa propre adresse (<i>/app/tasks</i>, <i>/app/datamgmt</i>…) : l'actualisation, les boutons Précédent et Suivant du navigateur et les liens partagés ouvrent la bonne page, et le titre de l'onglet suit la page affichée. Une adresse inconnue renvoie vers le Centre de commande. Nous avons aussi fait en sorte que le rendu conserve la position de défilement lorsqu'on change de page dans un tableau, trie ou filtre.`);
CODE("frontend/src/Dashboard.tsx (extrait)", `const BASE = "/app/";
function routeFromUrl(): string | null {
    const path = window.location.pathname.startsWith(BASE)
        ? window.location.pathname.slice(BASE.length).replace(/\\/+$/, "") : "";
    return path && ROUTES.some(r => r.id === path) ? path : null;
}
app.initialRoute = routeFromUrl();
app.onRoute = route => {
    const url = BASE + (route === "command" ? "" : route);
    if (window.location.pathname !== url) { window.history.pushState({ route }, "", url); }
};`);
H3(`${chap}.6.4 Interface en français`);
P(`Toute l'application est en français : les textes de l'interface, les messages de validation de l'API (<i>APP_LOCALE=fr</i>), les actions du journal (Créé, Mis à jour, Supprimé) et les valeurs des listes (statuts, priorités, catégories). Les dates, les nombres et les montants suivent les formats français.`);
H3(`${chap}.6.5 Tests automatisés`);
TAB("Suites de tests automatisés", ["Suite", "Outil", "Ce qu'elle vérifie", "Résultat"], [
    ["Tests fonctionnels de l'API", "PHPUnit", "Authentification, valeurs de référence, flux, CRUD, clés étrangères, ENUM, rôles, journal, gestion des comptes", "32 tests, 237 assertions réussis"],
    ["Parcours principal", "Chrome sans interface", "Connexion, indicateurs, ouverture des 35 modules, création d'une tâche jusqu'en base, thème, déconnexion", "17 vérifications réussies"],
    ["Gestion des données et rôles", "Chrome sans interface", "Adresses par page, CRUD d'un client, refus d'une valeur ENUM, création d'un analyste, refus 403, compte protégé, défilement conservé", "28 vérifications réussies"],
    ["Pages métier et droits", "Chrome sans interface", "Projets, missions, décisions, approbations et commentaires gérés depuis leur page, pour chacun des trois rôles", "40 vérifications réussies"],
    ["Téléphone et tablette", "Chrome sans interface", "Chaque module tient dans la largeur de l'écran, menu en tiroir, formulaires", "18 vérifications réussies"]], [22, 16, 44, 18]);
P(`Les tests de l'API utilisent une base dédiée (<i>mission_control_test</i>) et les tests dans le navigateur suppriment les données qu'ils créent ; ils peuvent viser l'environnement local ou l'adresse en ligne.`);
H3(`${chap}.6.6 Déploiement`);
P(`L'application est empaquetée dans une image <b>Docker</b> construite en deux étapes : une image Node.js 22 construit l'interface, puis une image PHP 8.5 installe les dépendances de Laravel et récupère l'interface construite. Au démarrage, le conteneur applique les migrations puis ajoute les données de démonstration seulement si la base est vide : une nouvelle version n'écrase donc pas les modifications des utilisateurs.`);
CODE("Dockerfile (extrait)", `FROM node:22-bookworm-slim AS web
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN mkdir -p ../backend/public && node node_modules/vite/bin/vite.js build

FROM php:8.5-cli-bookworm
RUN install-php-extensions pdo_mysql intl zip opcache pcntl
WORKDIR /app
COPY backend/ ./
COPY --from=web /build/backend/public/spa ./public/spa
CMD ["sh", "docker/start.sh"]`);
P(`Sur <b>Railway</b>, le projet comporte deux services : <i>web</i> (l'image Docker) et <i>MySQL</i>. Les secrets (clé de l'application, accès à la base) sont des variables du service et ne figurent jamais dans le dépôt Git. Après chaque déploiement, les tests de bout en bout sont relancés contre l'adresse publique : <i>https://web-production-7ed674ac.up.railway.app</i>.`);
FIG("d-deploy.png", "Chaîne de construction et de déploiement");
FIG("p-settings.png", "Paramètres et aide");
H2(`${chap}.7 Revue du sprint`);
TAB("Revue du sprint 6", ["ID", "Récit", "État", "Validation"], [["US-25", "Téléphone et tablette", "Terminé", "18 vérifications du test mobile"], ["US-26", "Adresse par page", "Terminé", "6 vérifications : adresse, titre, actualisation, Précédent, lien direct, page inconnue"],
    ["US-27", "Interface en français", "Terminé", "Test « messages are in French »"], ["US-28", "Tests automatisés", "Terminé", "Cinq suites exécutées avant chaque livraison"], ["US-29", "Déploiement", "Terminé", "Tests de bout en bout réussis sur l'adresse en ligne"]], [10, 24, 14, 52]);
H2(`${chap}.8 Conclusion`);
P(`Ce sprint a livré une application soignée, entièrement en français, utilisable sur tous les écrans, couverte par des tests automatisés et disponible en ligne. Le dernier sprint l'ouvre à plusieurs entreprises et lui ajoute un site public.`);

// ================================================================== SPRINT 7
CH("Sprint 7 : Plateforme SaaS et site public");
H2(`${chap}.1 Introduction`);
P(`Jusqu'ici, Mission Control servait une seule entreprise. Ce dernier sprint en fait une plateforme en ligne vendue par abonnement (SaaS) : plusieurs entreprises y travaillent, chacune dans un espace séparé ; un site public présente le produit et permet de s'abonner en payant en ligne ; un back office permet à l'équipe de la plateforme de suivre les inscriptions, de gérer les entreprises et de publier le contenu du site.`,
  `L'inscription libre du sprint 1, qui créait un compte analyste sans entreprise, est remplacée par cette inscription payante : la personne qui s'abonne devient l'administrateur de sa propre entreprise et invite ensuite ses collègues.`);
H2(`${chap}.2 Backlog du sprint`);
TAB("Backlog du sprint 7", ["ID", "Récit utilisateur", "Tâches", "Priorité"], [
    ["US-30", BL[29][1], "Table companies ; colonne company_id et clés composites sur les tables métier ; classe Tenant ; middleware company ; cache des données par entreprise", "Haute"],
    ["US-31", BL[30][1], "Site React avec méga-menu ; 7 pages d'espace (35 fonctionnalités), 4 pages de solutions, tarifs, guide, blog, clients, partenaires, contact ; captures d'écran", "Haute"],
    ["US-32", BL[31][1], "Trois formules ; routes /api/signup et /api/checkout ; passerelle de test ; création de l'entreprise et de son administrateur après paiement ; guide « Démarrer »", "Haute"],
    ["US-33", BL[32][1], "Garde platform et table platform_admins ; onglets Inscriptions, Entreprises, Administrateurs et Journal ; lien d'activation ; suspension et suppression", "Haute"],
    ["US-34", BL[33][1], "Tables site_posts, site_partners, site_clients, site_media ; API publique /api/site ; éditeur et envoi d'images dans le back office", "Moyenne"],
    ["US-35", BL[34][1], "Table site_messages ; champ piège contre les robots ; limite de 5 envois par 10 minutes ; onglet Messages", "Moyenne"],
    ["US-36", BL[35][1], "Fenêtre de dialogue avec le lecteur vidéo intégré, ouverte par chaque bouton « Voir la démo »", "Basse"]], [9, 36, 43, 12]);
H2(`${chap}.3 Diagramme de cas d'utilisation`);
P(`La Figure ${nextFig()} présente les cas d'utilisation du sprint. Le visiteur découvre le produit et s'abonne ; le paiement par carte fait partie de l'inscription. L'administrateur de la plateforme gère tout le reste depuis le back office.`);
FIG("d-uc-s7.png", "Diagramme de cas d'utilisation du sprint 7", 600);
UCDESC("Choisir une formule et s'inscrire", [["Acteur", "Visiteur"], ["Pré-condition", "Aucun compte n'existe avec l'e-mail saisi"], ["Post-condition", "L'entreprise et son administrateur sont créés ; le visiteur est connecté à son espace vide"],
    ["Scénario nominal", "1. Le visiteur choisit une formule sur la page des tarifs.<br>2. Il saisit son entreprise, son nom, son e-mail et un mot de passe.<br>3. Le système valide le formulaire et enregistre un paiement « en attente ».<br>4. Le visiteur saisit une carte et paie.<br>5. Le système crée l'entreprise et son administrateur, marque le paiement « payé » et ouvre l'espace avec le guide « Démarrer »."],
    ["Scénario alternatif", "3a. E-mail déjà utilisé ou mot de passe trop faible : un message s'affiche sous le champ.<br>4a. Carte refusée ou fonds insuffisants : le paiement passe à « échoué », le motif s'affiche et le visiteur peut essayer une autre carte."]]);
H2(`${chap}.4 Diagrammes de classes`);
P(`La Figure ${nextFig()} présente les classes de la plateforme. Une entreprise emploie des utilisateurs et règle des paiements d'abonnement ; la classe Tenant limite chaque requête à l'entreprise courante. La Figure ${chap}.${figN + 2} présente les classes du contenu du site.`);
FIG("d-class-s7.png", "Diagramme de classes de la plateforme");
FIG("d-class-s7-site.png", "Diagramme de classes du contenu du site", 420);
H2(`${chap}.5 Dictionnaire de données`);
P(`Le sprint ajoute neuf tables : companies, platform_admins, subscription_payments et platform_audit pour la plateforme ; site_posts, site_partners, site_clients, site_media et site_messages pour le site. Les deux tableaux suivants détaillent les plus importantes.`);
TAB("Dictionnaire de données de la table companies", ["Attribut", "Type", "Contrainte", "Description"], [
    ["id", "BIGINT", "Clé primaire, auto-incrément", "Identifiant ; l'entreprise n° 1 est l'entreprise de démonstration, protégée"], ["name", "VARCHAR(120)", "Obligatoire", "Raison sociale"],
    ["slug", "VARCHAR(140)", "Obligatoire, unique", "Nom court, sans espace ni accent"], ["sector / size", "VARCHAR", "Facultatif", "Secteur d'activité et taille de l'entreprise"],
    ["currency", "CHAR(3)", "TND par défaut", "Devise des montants"], ["plan", "VARCHAR(20)", "Essentiel, Standard ou Pro", "Formule souscrite, qui fixe le nombre de comptes"],
    ["status", "VARCHAR(20)", "active par défaut", "active ou suspendue ; une entreprise suspendue ne peut plus se connecter"], ["subscription_ends_at", "DATE", "Facultatif", "Fin de la période payée"]], [22, 16, 24, 38]);
TAB("Dictionnaire de données de la table subscription_payments", ["Attribut", "Type", "Contrainte", "Description"], [
    ["reference", "VARCHAR(40)", "Obligatoire, unique", "Référence du paiement, présente dans l'adresse de la page de paiement"], ["company_id", "BIGINT", "Clé étrangère, facultative", "Entreprise créée une fois le paiement accepté"],
    ["company_name / email", "VARCHAR", "Obligatoire", "Entreprise et e-mail saisis à l'inscription"], ["plan / amount / currency", "VARCHAR, DECIMAL(10,2)", "Obligatoire", "Formule, montant et devise"],
    ["provider / provider_ref", "VARCHAR", "Obligatoire / facultatif", "Passerelle utilisée (test ou Stripe) et sa référence"], ["status", "VARCHAR(20)", "en_attente par défaut", "en_attente, payé ou échoué"],
    ["card_last4 / failure", "VARCHAR", "Facultatif", "Quatre derniers chiffres de la carte ; motif d'un refus"], ["signup", "TEXT", "Chiffré, effacé après paiement", "Formulaire d'inscription, mot de passe déjà haché"],
    ["paid_at", "TIMESTAMP", "Facultatif", "Date du paiement accepté"]], [22, 16, 24, 38]);
P(`Toutes les tables métier reçoivent une colonne <i>company_id</i>. Leur clé primaire devient le couple (company_id, code) et chaque clé étrangère le couple (company_id, colonne) : une ligne ne peut donc désigner qu'une ligne de la même entreprise, et les mêmes codes (EV0001…) peuvent exister dans chaque entreprise. Seule la table calendrier <i>dim_date</i> est partagée.`);
H2(`${chap}.6 Diagramme de séquence`);
P(`La Figure ${nextFig()} détaille l'inscription et le paiement. Le formulaire est conservé chiffré dans le paiement en attente ; l'entreprise et son administrateur ne sont créés qu'une fois la carte acceptée, dans une transaction qui verrouille le paiement, afin qu'une double confirmation ne crée jamais deux entreprises.`);
FIG("d-seq-s7.png", "Diagramme de séquence « S'inscrire et payer »");
H2(`${chap}.7 Diagramme d'états-transitions`);
P(`La Figure ${nextFig()} présente le cycle de vie d'un paiement d'abonnement.`);
FIG("d-state-s7.png", "Diagramme d'états-transitions d'un paiement d'abonnement", 560);
H2(`${chap}.8 Diagramme d'activité`);
P(`La Figure ${nextFig()} montre comment chaque requête de l'application est limitée à l'entreprise du compte connecté. L'entreprise vient toujours du compte, jamais de la requête : un utilisateur ne peut pas demander les données d'une autre entreprise.`);
FIG("d-act-s7.png", "Diagramme d'activité de l'isolation des entreprises", 420, 760);
H2(`${chap}.9 Réalisation`);
H3(`${chap}.9.1 Isolation des entreprises`);
P(`Les contrôleurs de l'API lisent et écrivent les tables métier avec le constructeur de requêtes de Laravel. Ils passent tous par la classe <b>Tenant</b>, qui ajoute la condition sur l'entreprise courante à chaque lecture et la colonne <i>company_id</i> à chaque insertion. Un test automatique échoue si un contrôleur de l'API lit une table sans passer par elle.`);
CODE("backend/app/Support/Tenant.php (extrait)", `/** A query on one table, limited to the current company's rows (shared tables are not limited). */
public static function table(string $table, ?string $alias = null): Builder
{
    $query = DB::table($alias ? "{$table} as {$alias}" : $table);

    return self::isShared($table) ? $query : $query->where(($alias ?? $table).'.company_id', self::id());
}

/** Adds the current company to rows about to be inserted into a company table. */
public static function stamp(string $table, array $row): array
{
    return self::isShared($table) ? $row : ['company_id' => self::id()] + $row;
}`);
P(`Les données de démonstration appartiennent à l'entreprise n° 1, qui ne peut être ni suspendue ni supprimée. Une nouvelle entreprise commence vide : toutes les pages s'affichent sans données, et un guide « Démarrer » propose d'ajouter dans l'ordre les départements, les employés, les collègues, les clients, les produits et les projets (Figure ${nextFig()}).`);
FIG("s-app-start.png", "Espace d'une nouvelle entreprise, avec le guide « Démarrer »");
H3(`${chap}.9.2 Formules, inscription et paiement`);
TAB("Formules d'abonnement", ["Formule", "Prix mensuel", "Comptes", "Pour qui"], [["Essentiel", "79 TND", "5", "Une petite équipe qui veut piloter au même endroit"], ["Standard", "149 TND", "15", "Une entreprise qui pilote au quotidien"], ["Pro", "390 TND", "Illimités", "Plusieurs sites et une direction exigeante"]], [18, 18, 16, 48]);
P(`Il n'y a pas d'essai gratuit : le bouton « Choisir » d'une formule ouvre le formulaire d'inscription (Figure ${nextFig()}), puis la page de paiement. La limite de comptes de la formule est vérifiée chaque fois qu'un administrateur ajoute un utilisateur.`);
FIG("s-signup.png", "Formulaire d'inscription");
P(`Le paiement passe par une interface commune à deux passerelles. En démonstration, une <b>passerelle de test</b> intégrée accepte seulement des cartes de test : 4242 4242 4242 4242 (paiement accepté), 4000 0000 0000 0002 (carte refusée) et 4000 0000 0000 9995 (fonds insuffisants). Aucune somme n'est prélevée et la page l'indique clairement (Figures ${nextFig()} et ${chap}.${figN + 2}). Un second pilote, <b>Stripe Checkout</b> en mode test, est prêt pour la production ; Stripe n'acceptant pas le dinar, il facture l'équivalent en euros de la formule.`);
FIG("s-payment.png", "Page de paiement en mode test");
FIG("s-payment-declined.png", "Carte refusée : le motif s'affiche sous le champ");
H3(`${chap}.9.3 Back office`);
P(`Le back office, à l'adresse <i>/admin</i>, a ses propres comptes (table <i>platform_admins</i>) et son propre jeton : un compte d'entreprise ne peut pas y entrer, et un administrateur de la plateforme ne voit jamais les données d'une entreprise, seulement ses nombres de comptes et de lignes. Il s'affiche en thème clair par défaut, avec un thème sombre au choix. Il comporte six onglets :`);
UL([`<b>Inscriptions</b> : chaque paiement d'abonnement avec son statut (Figure ${nextFig()}) ;`,
    `<b>Entreprises</b> : créer une entreprise et son premier administrateur, qui reçoit un lien d'activation valable 48 heures ; changer la formule ; suspendre puis supprimer une entreprise (Figure ${chap}.${figN + 2}) ;`,
    `<b>Contenu du site</b> : articles du blog, partenaires et clients, avec leurs images (Figure ${chap}.${figN + 3}) ;`,
    `<b>Messages</b> : les messages du formulaire de contact, à marquer lus ou à supprimer ;`,
    `<b>Administrateurs</b> : ajouter un administrateur, dont le mot de passe provisoire n'est affiché qu'une fois, ou le retirer ;`,
    `<b>Journal</b> : toutes les actions des administrateurs et les inscriptions payées.`]);
FIG("s-bo-signups.png", "Back office : inscriptions et paiements");
FIG("s-bo-companies.png", "Back office : entreprises");
FIG("s-bo-content.png", "Back office : contenu du site");
P(`Les e-mails (bienvenue, lien d'activation, nouvelle inscription) sont des notifications Laravel. Tant qu'aucun service d'envoi n'est configuré, le back office affiche les liens à transmettre à la main.`);
H3(`${chap}.9.4 Site public`);
P(`Le site public est servi par la même application React que le tableau de bord, en thème clair, avec un dégradé animé, une couleur par espace et des animations qui respectent le réglage « réduire les animations » du système. Son menu principal est un méga-menu (Figure ${chap}.${figN + 2}) qui mène à :`);
UL([`une page par <b>espace</b> (Pilotage, Opérations, Intelligence, Simulation, Monde, Données, Système), qui présente chacune de ses fonctionnalités avec une capture d'écran de l'application ;`,
    `quatre pages de <b>solutions</b> par métier (direction, finance, opérations, commercial) ;`,
    `les <b>tarifs</b>, avec un tableau comparatif et une foire aux questions ;`,
    `un <b>guide</b> de démarrage en six articles, le <b>blog</b>, les pages <b>clients</b> et <b>partenaires</b>, la page <b>contact</b> et la page « À propos ».`]);
FIG("s-site-home.png", "Page d'accueil du site public");
FIG("s-site-mega.png", "Méga-menu « Produit »");
FIG("s-site-space.png", "Page de l'espace Opérations");
FIG("s-site-pricing.png", "Page des tarifs : les trois formules");
P(`Les articles, les partenaires et les clients viennent de la base de données et se gèrent dans le back office. Les images envoyées sont enregistrées dans la base (table <i>site_media</i>), car le disque du serveur Railway n'est pas conservé d'un déploiement à l'autre ; elles sont servies avec une politique de sécurité stricte et les fichiers SVG sont refusés. Au lancement, les partenaires et les clients affichés sont des exemples fictifs, signalés par un badge « Exemple » : le site n'affiche aucun témoignage ni aucun chiffre inventé.`);
FIG("s-site-blog.png", "Blog");
P(`Le formulaire de contact (Figure ${nextFig()}) enregistre les messages dans la table <i>site_messages</i>. Un champ invisible piège les robots, et une même adresse ne peut pas envoyer plus de cinq messages en dix minutes. Enfin, chaque bouton « Voir la démo » ouvre une fenêtre avec la vidéo de démonstration du produit (Figure ${chap}.${figN + 2}).`);
FIG("s-site-contact.png", "Formulaire de contact");
FIG("s-site-demo.png", "Vidéo de démonstration dans une fenêtre de dialogue");
H3(`${chap}.9.5 Tests`);
TAB("Tests ajoutés au sprint 7", ["Suite", "Outil", "Ce qu'elle vérifie", "Résultat"], [
    ["Tests fonctionnels de l'API", "PHPUnit", "Séparation des entreprises, inscription et paiement de test, limite de comptes, back office, contenu du site, formulaire de contact, page introuvable", "61 tests, 471 assertions réussis"],
    ["Plateforme et site public", "Chrome sans interface", "Toutes les pages du site et le méga-menu, blog, contact, tarifs, inscription, carte refusée puis acceptée, espace vide de la nouvelle entreprise, back office complet", "55 vérifications réussies"]], [22, 16, 44, 18]);
P(`Le test de la plateforme crée de vraies entreprises puis les supprime à la fin, de sorte qu'il ne laisse aucune donnée derrière lui.`);
H2(`${chap}.10 Revue du sprint`);
TAB("Revue du sprint 7", ["ID", "Récit", "État", "Validation"], [["US-30", "Données séparées par entreprise", "Terminé", "Tests d'isolation ; test qui refuse un accès direct aux tables"], ["US-31", "Site public", "Terminé", "Les pages du site s'ouvrent sans erreur ni débordement"],
    ["US-32", "Formule, paiement et espace", "Terminé", "Carte refusée puis acceptée ; nouvelle entreprise vide"], ["US-33", "Entreprises et inscriptions", "Terminé", "Création avec lien d'activation, suspension, suppression"],
    ["US-34", "Contenu du site", "Terminé", "Création, modification et suppression d'articles, partenaires et clients"], ["US-35", "Messages", "Terminé", "Message envoyé, lu puis supprimé dans le back office"], ["US-36", "Vidéo de démonstration", "Terminé", "La fenêtre s'ouvre et se ferme avec Échap"]], [10, 24, 14, 52]);
H2(`${chap}.11 Conclusion`);
P(`Ce dernier sprint a transformé l'application en une plateforme commerciale : plusieurs entreprises y travaillent sans jamais voir les données des autres, un site public présente le produit et permet de s'abonner en payant en ligne, et un back office donne à l'équipe de la plateforme les outils pour la faire fonctionner au quotidien.`);

// ================================================================== SPRINT 8
CH("Sprint 8 : Pilotage fiable, finances, équipe, import et rappels");
H2(`${chap}.1 Introduction`);
P(`Après la démonstration de la plateforme, l'encadrant a relu chaque page avec un regard de dirigeant de PME et proposé une liste d'améliorations. Nous en avons retenu onze, réunies dans ce dernier sprint. Elles poursuivent deux buts : rendre chaque chiffre explicable (une note de santé qui dit pourquoi elle n'est pas à 100, un campus qui montre où sont les problèmes, des projets suivis par leurs dépenses réelles), et ajouter ce qu'une entreprise utilise chaque jour : la trésorerie, la charge de l'équipe, l'import et l'export de fichiers Excel, des espaces limités à un département et des rappels par e-mail.`,
  `Trois pages s'ajoutent au tableau de bord, qui en compte désormais 38 : <b>Trésorerie</b> (espace Pilotage), <b>Charge de l'équipe</b> (Opérations) et <b>Import et export</b> (Données). Le site public et le back office présentent ces nouveautés.`);
H2(`${chap}.2 Backlog du sprint`);
TAB("Backlog du sprint 8", ["ID", "Récit utilisateur", "Tâches", "Priorité"], [
    ["US-37", BL[36][1], "Classe DemoClock : décale toutes les dates de l'entreprise de démonstration pour que sa dernière commande soit datée du jour ; commande mc:demo-roll au démarrage", "Moyenne"],
    ["US-38", BL[37][1], "Fonction healthReasons : pénalités par cause et par département ; 2 points par tâche en retard (20 au plus) ; bloc « Pourquoi pas 100 % » sur le centre de commande", "Haute"],
    ["US-39", BL[38][1], "Étiquettes lisibles sur le campus 3D ; couleur = incidents critiques (rouge dès 3) ; hauteur = critiques + tâches en retard ; entrepôts colorés par la santé du stock", "Haute"],
    ["US-40", BL[39][1], "Colonnes expenses.project_id, projects.original_end_date et status_reason ; dépensé, avancement prévu, prévision à la fin, alerte de coût ; raison obligatoire « À risque » ou « En pause »", "Haute"],
    ["US-41", BL[40][1], "Page Trésorerie : reste à encaisser, retards, ancienneté des créances, débiteurs, trois prochains mois", "Haute"],
    ["US-42", BL[41][1], "Page Charge de l'équipe : tâches ouvertes et en retard par personne ; surchargé, disponible, à réassigner", "Moyenne"],
    ["US-43", BL[42][1], "Lecture des classeurs .xlsx et des CSV dans le navigateur ; vérification ligne par ligne ; route POST /api/import/{table} « tout ou rien » ; modèles avec feuille « Aide » ; export Excel et CSV", "Haute"],
    ["US-44", BL[43][1], "Colonnes users.employee_id et department_only ; classe DepartmentScope (lecture filtrée, écriture refusée hors du département) ; bandeau « Espace … »", "Haute"],
    ["US-45", BL[44][1], "Commande mc:reminders planifiée ; table sent_reminders ; e-mail de bienvenue ; résumé du lundi ; envoi par l'API HTTPS de Brevo ; choix dans les paramètres", "Haute"],
    ["US-46", BL[45][1], "Trois nouvelles pages et questions fréquentes sur le site ; bandeau d'état des e-mails, comptes liés et rappels envoyés dans le back office", "Basse"]], [9, 36, 43, 12]);
H2(`${chap}.3 Diagramme de cas d'utilisation`);
P(`La Figure ${nextFig()} présente les cas d'utilisation du sprint. Un nouvel acteur apparaît : le <b>planificateur</b>, la tâche planifiée du serveur qui envoie les rappels chaque matin sans intervention humaine.`);
FIG("d-uc-s8.png", "Diagramme de cas d'utilisation du sprint 8", 600);
UCDESC("Importer un fichier Excel ou CSV", [["Acteur", "Responsable (ou tout rôle qui peut écrire dans la table choisie)"], ["Pré-condition", "L'utilisateur est connecté et a le droit d'écrire dans la table"], ["Post-condition", "Toutes les lignes du fichier sont enregistrées, ou aucune ; une ligne est ajoutée au journal d'activité"],
    ["Scénario nominal", "1. L'utilisateur choisit la table et le mode (ajouter, mettre à jour, ou les deux).<br>2. Il télécharge au besoin le modèle Excel, puis dépose son fichier.<br>3. Le système reconnaît les colonnes par leur nom et convertit chaque valeur (dates, nombres à la française, Oui/Non, valeurs permises).<br>4. Le système affiche chaque ligne avec son résultat : nouvelle, mise à jour ou erreur.<br>5. L'utilisateur clique sur « Importer » ; le serveur vérifie de nouveau et enregistre tout dans une transaction.<br>6. Les pages se rechargent avec les nouvelles données."],
    ["Scénario alternatif", "4a. Une ligne au moins est fausse : le bouton est désactivé et chaque erreur est écrite en clair sur sa ligne.<br>5a. Le serveur refuse une ligne (référence inconnue, autre département) : rien n'est enregistré et la liste des lignes à corriger s'affiche."]]);
H2(`${chap}.4 Diagramme de classes`);
P(`La Figure ${nextFig()} présente les classes du sprint. Un compte peut être lié à un employé, donc à un département ; la classe <i>DepartmentScope</i> s'en sert pour limiter un espace de département. Chaque rappel envoyé est noté une fois dans <i>SentReminder</i>, et chaque dépense peut être rattachée à un projet.`);
FIG("d-class-s8.png", "Diagramme de classes du sprint 8");
H2(`${chap}.5 Dictionnaire de données`);
P(`Le sprint ajoute la table <i>sent_reminders</i>, trois colonnes à la table <i>users</i> et trois colonnes aux tables métier : <i>expenses.project_id</i> (clé étrangère vers le projet), <i>projects.original_end_date</i> et <i>projects.status_reason</i>. Ces colonnes métier ne servent qu'à l'application web.`);
TAB("Nouvelles colonnes de la table users", ["Attribut", "Type", "Contrainte", "Description"], [
    ["employee_id", "VARCHAR(20)", "Facultatif ; un seul compte par employé", "Employé de l'entreprise derrière le compte : ses tâches et ses validations lui sont rappelées"],
    ["department_only", "BOOLEAN", "Faux par défaut ; jamais pour un administrateur", "Espace de département : le compte ne voit et ne modifie que les lignes du département de son employé"],
    ["email_reminders", "BOOLEAN", "Vrai par défaut", "Rappels par e-mail et résumé du lundi ; chacun peut les couper dans ses paramètres"]], [22, 16, 24, 38]);
TAB("Dictionnaire de données de la table sent_reminders", ["Attribut", "Type", "Contrainte", "Description"], [
    ["company_id", "BIGINT", "Obligatoire", "Entreprise du destinataire"], ["user_id", "BIGINT", "Clé étrangère, suppression en cascade", "Compte qui a reçu le rappel"],
    ["kind", "VARCHAR", "Obligatoire", "Type : échéance demain, retard, approbation en attente, signalement au chef, résumé de la semaine"],
    ["ref", "VARCHAR", "Obligatoire", "Tâche, demande ou semaine concernée"], ["sent_on", "DATE", "Obligatoire", "Jour de l'envoi"],
    ["(user_id, kind, ref)", "—", "Unique", "Un même rappel n'est jamais envoyé deux fois"]], [22, 16, 24, 38]);
TAB("Nouvelles colonnes des tables projects et expenses", ["Attribut", "Type", "Contrainte", "Description"], [
    ["expenses.project_id", "VARCHAR(20)", "Clé étrangère vers projects, facultative", "Projet auquel la dépense est imputée : c'est le coût réel du projet"],
    ["projects.original_end_date", "DATE", "Facultatif", "Première échéance, conservée par le formulaire quand la fin prévue est repoussée"],
    ["projects.status_reason", "VARCHAR(191)", "Obligatoire si « À risque » ou « En pause »", "Raison du statut, affichée sur la fiche du projet"]], [26, 14, 24, 36]);
H2(`${chap}.6 Diagramme de séquence`);
P(`La Figure ${nextFig()} détaille l'import d'un fichier. Les lignes sont vérifiées deux fois : dans le navigateur, pour que l'utilisateur voie tout de suite ce qu'il faut corriger, puis par le serveur avec les mêmes règles qu'un enregistrement fait à la main. Le serveur enregistre tout le fichier dans une seule transaction ou rien.`);
FIG("d-seq-s8.png", "Diagramme de séquence « Importer un fichier »");
H2(`${chap}.7 Diagramme d'états-transitions`);
P(`La Figure ${nextFig()} présente les rappels envoyés pour une tâche ouverte. Chaque passage d'un état à l'autre produit un seul e-mail, grâce à la table <i>sent_reminders</i>.`);
FIG("d-state-s8.png", "Diagramme d'états-transitions des rappels d'une tâche", 600);
H2(`${chap}.8 Diagramme d'activité`);
P(`La Figure ${nextFig()} montre comment le serveur applique un espace de département, en lecture comme en écriture. Le département vient de l'employé lié au compte, jamais de la requête.`);
FIG("d-act-s8.png", "Diagramme d'activité d'un espace de département", 420, 760);
H2(`${chap}.9 Réalisation`);
H3(`${chap}.9.1 Des indicateurs qu'on peut expliquer`);
P(`La note de santé de l'entreprise est la moyenne des notes des départements. Chaque département perd des points pour ses incidents critiques, ses tâches en retard (2 points chacune, 20 au plus), ses projets à risque, son volume d'incidents ouverts et son exposition aux risques. Le centre de commande affiche ces pénalités sous le titre « Pourquoi pas 100 % » : la cause, le nombre de points et les départements concernés (Figure ${nextFig()}).`);
FIG("p-command.png", "Centre de commande et explication de la note de santé");
P(`Le campus 3D du jumeau numérique suit une règle simple, écrite sur la page : la <b>couleur</b> d'un bâtiment dépend des incidents critiques ouverts (rouge dès 3, orange dès 1, vert sinon) et sa <b>hauteur</b> est la somme des incidents critiques et des tâches en retard. Chaque bâtiment porte une étiquette lisible avec son nom et ses chiffres. Les entrepôts sont colorés selon la santé du stock : rouge si un produit est sous son seuil de réapprovisionnement, orange si le stock est sous 80 % ou au-dessus de 150 % de la cible, ou si un inventaire date de plus de 60 jours (Figure ${nextFig()}).`);
FIG("f-twin-3d.png", "Campus 3D : couleur, hauteur et étiquettes de chaque bâtiment");
P(`Enfin, les dates de l'entreprise de démonstration avancent chaque jour (classe <i>DemoClock</i>) : sa dernière commande est toujours datée du jour, si bien que les retards, les échéances et les filtres « 12 derniers mois » restent parlants à chaque démonstration.`);
H3(`${chap}.9.2 Coût réel et avancement des projets`);
P(`Une dépense peut désormais être imputée à un projet. Pour chaque projet, la fonction <i>projectView</i> calcule le montant dépensé (dépenses non rejetées), l'avancement prévu à ce jour d'après les dates de début et de fin, et une prévision du coût à la fin (dépensé divisé par l'avancement). Une alerte de coût apparaît dès 90 % du budget consommé ou quand la prévision dépasse le budget de plus de 5 %. Quand la fin prévue est repoussée, la première échéance est conservée et le retard s'affiche ; un projet « À risque » ou « En pause » doit porter une raison (Figure ${nextFig()}).`);
FIG("f-projects-detail.png", "Fiche d'un projet : coûts, plan, raison du statut et signaux");
H3(`${chap}.9.3 Trésorerie`);
P(`La page Trésorerie (Figure ${nextFig()}) répond à trois questions : qui doit de l'argent, depuis combien de temps, et que va-t-il se passer dans les trois prochains mois. Une facture est due 30 jours après la commande. La page présente le reste à encaisser, la part en retard, le retard moyen pondéré par les montants, l'ancienneté des créances par tranche, la liste des clients débiteurs et une projection sur trois mois : les échéances réelles, puis une estimation au rythme des trois derniers mois complets.`);
FIG("p-cash.png", "Trésorerie : créances, ancienneté et trois prochains mois");
H3(`${chap}.9.4 Charge de l'équipe`);
P(`La page Charge de l'équipe (Figure ${nextFig()}) montre, pour chaque employé, ses tâches ouvertes, en retard et à venir, et ses approbations en attente. Une personne est <b>surchargée</b> à partir de 8 tâches ouvertes ou de 3 tâches en retard, <b>disponible</b> avec 2 tâches ouvertes au plus et aucun retard, et <b>à réassigner</b> quand elle est en congé avec des tâches ouvertes. Un clic sur une personne ouvre ses tâches.`);
FIG("p-team.png", "Charge de l'équipe");
H3(`${chap}.9.5 Import et export`);
P(`La page Import et export lit les classeurs Excel (.xlsx) et les fichiers CSV directement dans le navigateur, sans bibliothèque externe : un fichier .xlsx est une archive ZIP de fichiers XML, décompressée avec l'API <i>DecompressionStream</i>. Les colonnes sont reconnues par leur nom ; les dates Excel, les dates JJ/MM/AAAA, les nombres écrits à la française (12 500,50) et les valeurs permises sans accent ni majuscule sont convertis. Chaque ligne est vérifiée avant l'envoi (Figure ${nextFig()}).`);
FIG("f-import-preview.png", "Import : chaque ligne vérifiée avant l'envoi, erreurs écrites en clair");
P(`Le serveur (<i>ImportController</i>) applique les mêmes règles de validation, les mêmes droits et le même espace de département qu'un enregistrement fait à la main, vérifie les références vers les autres tables et enregistre tout le fichier dans une transaction : si une seule ligne est fausse, rien n'est enregistré. Un import compte au plus 2 000 lignes et laisse une seule ligne dans le journal d'activité. Une cellule vide ne remplace jamais une valeur existante. Les modèles et les exports sont des classeurs Excel écrits par l'application, avec une feuille « Aide » qui liste pour chaque colonne son type, les valeurs permises et la table de référence.`);
H3(`${chap}.9.6 Comptes liés et espaces de département`);
P(`Dans Utilisateurs et rôles, l'administrateur peut lier un compte à un employé de l'entreprise (un seul compte par employé) et en faire un <b>espace de département</b> (Figure ${nextFig()}). Le serveur filtre alors les données servies à ce compte : dans chaque table qui possède un département (tâches, projets, incidents, dépenses…), il ne reçoit que les lignes de son département ; les autres tables restent entières. Toute écriture hors de son département est refusée (403), à la main comme par un import.`);
FIG("f-users-new.png", "Nouveau compte : employé lié, espace de département et rappels");
CODE("backend/app/Support/DepartmentScope.php (extrait)", `/** The department the user is limited to, or null when they see everything. */
public static function for(User $user): ?string
{
    if (! $user->department_only || $user->employee_id === null || ($user->role ?? Role::Analyst)->atLeast(Role::Admin)) {
        return null;
    }

    return self::$memo[$user->id] ??= Tenant::table('employees')->where('employee_id', $user->employee_id)->value('department_id');
}`);
P(`Le bandeau de l'application remplace alors le filtre des départements par la mention « Espace Ventes », avec un cadenas (Figure ${nextFig()}).`);
FIG("f-dept-space.png", "Compte limité au département Ventes");
H3(`${chap}.9.7 Rappels par e-mail`);
P(`La commande <i>php artisan mc:reminders</i> s'exécute chaque matin à 7 h (heure de Tunis) grâce au planificateur de Laravel, lancé à côté du serveur dans le conteneur. Elle envoie à chaque compte lié à un employé :`);
UL([`ses tâches dont l'échéance est demain ;`, `ses tâches qui viennent de passer en retard ;`, `les demandes d'approbation qui l'attendent depuis 3 jours ou plus ;`,
    `au chef du département (son « Responsable », sinon le directeur) : les tâches en retard de 3 jours ou plus et les approbations en attente depuis 3 jours ;`,
    `le lundi à 7 h 30, un résumé de sa semaine, avec les chiffres de l'entreprise pour les administrateurs.`]);
P(`La table <i>sent_reminders</i> garantit qu'un même rappel ne part qu'une fois, et chaque utilisateur peut couper ses e-mails dans ses paramètres. Un e-mail de bienvenue est aussi envoyé quand un administrateur crée un compte ; il ne contient jamais le mot de passe. Railway bloque les ports SMTP : l'envoi passe donc par l'API HTTPS du service Brevo, branchée comme un transport de messagerie Laravel (<i>BrevoTransport</i>). Tant que la clé du service n'est pas configurée, les e-mails sont seulement écrits dans le journal du serveur, et le back office l'indique.`);
H3(`${chap}.9.8 Site public et back office`);
P(`Le site public présente les trois nouvelles pages dans leurs espaces, avec leurs captures d'écran ; le tableau comparatif des formules et la foire aux questions parlent de l'import Excel, des rappels et des espaces de département. Dans le back office, la liste des entreprises indique si les e-mails partent vraiment, combien de comptes sont liés à un employé et combien de rappels ont été envoyés sur les sept derniers jours (Figure ${nextFig()}).`);
FIG("s-bo-companies.png", "Back office : état des e-mails, comptes liés et rappels envoyés");
H3(`${chap}.9.9 Tests`);
TAB("Tests ajoutés au sprint 8", ["Suite", "Outil", "Ce qu'elle vérifie", "Résultat"], [
    ["Tests fonctionnels de l'API", "PHPUnit", "Import tout ou rien, modes et références ; espaces de département en lecture et en écriture ; rappels, signalement au chef, résumé du lundi, un seul envoi ; transport Brevo ; état des e-mails dans le back office", "16 tests ajoutés ; 84 tests, 568 assertions réussis au total"],
    ["Parcours, pages et téléphone", "Chrome sans interface", "Ouverture des 38 pages sans erreur ni débordement, sur ordinateur, tablette et téléphone", "17, 28 et 18 vérifications réussies"],
    ["Plateforme et site public", "Chrome sans interface", "Les 38 pages présentées sur le site, inscription et paiement de test, back office avec l'état des e-mails", "55 vérifications réussies"],
    ["Pages métier et droits", "Chrome sans interface", "Création, modification et suppression sur les pages, pour chacun des trois rôles", "45 vérifications réussies"],
    ["Import réel", "Chrome sans interface", "Classeur Excel compressé, date Excel, nombre à la française, valeur sans majuscule, mise à jour partielle", "Contrôlé à chaque livraison"]], [22, 16, 44, 18]);
H2(`${chap}.10 Revue du sprint`);
TAB("Revue du sprint 8", ["ID", "Récit", "État", "Validation"], [
    ["US-37", "Dates de démonstration à jour", "Terminé", "La dernière commande est datée du jour"], ["US-38", "Note de santé expliquée", "Terminé", "La somme des pénalités explique l'écart à 100"],
    ["US-39", "Campus et entrepôts", "Terminé", "Couleur, hauteur et étiquette conformes à la règle affichée"], ["US-40", "Coût réel des projets", "Terminé", "Dépensé, prévision et raison obligatoire contrôlés"],
    ["US-41", "Trésorerie", "Terminé", "Page ouverte sans erreur ; montants contrôlés sur les données de démonstration"], ["US-42", "Charge de l'équipe", "Terminé", "Page ouverte sans erreur ; seuils contrôlés sur les employés de démonstration"],
    ["US-43", "Import et export", "Terminé", "Fichier faux refusé en entier ; fichier juste enregistré"], ["US-44", "Espaces de département", "Terminé", "Lecture filtrée ; écriture hors département refusée (403)"],
    ["US-45", "Rappels par e-mail", "Terminé", "Tests avec envoi simulé ; un seul envoi par rappel"], ["US-46", "Site et back office", "Terminé", "Pages du site et onglet Entreprises vérifiés"]], [10, 24, 14, 52]);
H2(`${chap}.11 Conclusion`);
P(`Ce sprint a rendu la plateforme plus sûre à lire et plus utile au quotidien : chaque indicateur important s'explique sur la page même, les projets sont suivis par leurs dépenses réelles, la trésorerie et la charge de l'équipe ont leur page, les données entrent et sortent en fichiers Excel avec des contrôles ligne par ligne, chaque compte peut être limité à son département, et les rappels par e-mail font avancer le travail sans que personne ait à ouvrir l'application.`);

// ================================================================== CONCLUSION
H1("Conclusion générale");
P(`Ce projet de fin d'études avait pour objectif de concevoir et de réaliser une plateforme web permettant à une entreprise de piloter son activité et de gérer ses données en un seul endroit, avec des droits adaptés au rôle de chacun.`,
  `Pour y parvenir, nous avons d'abord étudié le contexte et les solutions existantes, puis spécifié les besoins et conçu l'architecture de la solution. La réalisation a suivi la méthode Scrum en huit sprints : authentification et comptes ; base de données et API ; tableau de bord et modules d'analyse ; gestion des opérations ; gestion des données et des rôles ; ergonomie, qualité et déploiement ; plateforme multi-entreprises, inscription payante et site public ; puis, après la revue de l'encadrant, des indicateurs expliqués, la trésorerie, la charge de l'équipe, l'import Excel, les espaces de département et les rappels par e-mail.`,
  `Le résultat est une application complète et déployée : 32 tables métier reliées par des clés étrangères, 38 pages, des écrans de gestion des données générés automatiquement, trois rôles, 67 colonnes contrôlées par des listes de valeurs, une traçabilité de chaque modification, une interface en français adaptée à tous les écrans, une plateforme qui accueille plusieurs entreprises avec inscription et paiement en ligne, un back office et un site public, l'import et l'export de fichiers Excel, des espaces limités à un département, des rappels par e-mail, et une qualité vérifiée par 84 tests d'API et cinq suites de tests de bout en bout.`,
  `Sur le plan personnel, ce projet m'a permis de mettre en pratique et d'approfondir les compétences acquises pendant la Licence DSI : modélisation UML, conception d'une base de données relationnelle, développement d'une API REST sécurisée avec Laravel, développement d'une interface moderne avec React et TypeScript, tests automatisés, conteneurisation avec Docker et déploiement dans le cloud. Il m'a aussi appris à faire évoluer une base de données en production sans perdre de données et à toujours contrôler la sécurité côté serveur.`);
P(`Plusieurs perspectives d'évolution sont envisageables :`);
UL([`activer le <b>paiement réel</b> (Stripe ou une passerelle tunisienne), le <b>renouvellement automatique</b> de l'abonnement et l'émission des <b>factures</b> ;`,
    `activer l'<b>envoi réel des e-mails</b> en ligne avec un compte Brevo et un nom de domaine vérifié, puis ajouter une alerte immédiate pour chaque incident critique ;`, `importer directement depuis un <b>logiciel de comptabilité</b> ou une feuille Google Sheets partagée ;`,
    `conserver l'<b>historique des versions</b> de chaque ligne avec la possibilité de revenir en arrière ;`, `ajouter l'<b>authentification à deux facteurs</b> pour les administrateurs ;`,
    `proposer une <b>application installable</b> (PWA) avec consultation hors ligne ;`, `ajouter des <b>prévisions</b> fondées sur l'apprentissage automatique pour le chiffre d'affaires et les risques.`]);

H1("Webographie");
OL([`Laravel — Documentation officielle : https://laravel.com/docs`, `Laravel Sanctum — Authentification des API : https://laravel.com/docs/sanctum`, `PHP — Énumérations : https://www.php.net/manual/fr/language.enumerations.php`,
    `React — Documentation officielle : https://react.dev`, `TypeScript — Documentation : https://www.typescriptlang.org/docs/`, `Vite — Guide : https://vite.dev/guide/`,
    `MySQL 8.0 — Type ENUM : https://dev.mysql.com/doc/refman/8.0/en/enum.html`, `MySQL 8.0 — Clés étrangères : https://dev.mysql.com/doc/refman/8.0/en/create-table-foreign-keys.html`,
    `PHPUnit — Documentation : https://docs.phpunit.de`, `Chrome DevTools Protocol : https://chromedevtools.github.io/devtools-protocol/`, `Docker — Documentation : https://docs.docker.com`,
    `Railway — Documentation : https://docs.railway.com`, `Stripe Checkout — Documentation : https://docs.stripe.com/payments/checkout`, `Scrum Guide : https://scrumguides.org`, `UML — Spécification de l'OMG : https://www.omg.org/spec/UML/`, `Mermaid — Diagrammes : https://mermaid.js.org`]);

H1("Annexe : autres écrans de l'application");
FIG("p-queue.png", "File des missions");
FIG("p-notifications.png", "Notifications");
FIG("p-assistant.png", "Assistant IA");
FIG("p-detective.png", "Détective métier");
FIG("p-rootcause.png", "Cause racine");
FIG("p-whatif.png", "Simulation et laboratoire de scénarios");
FIG("p-crisis.png", "Simulateur de crise");
FIG("p-sandbox.png", "Bac à sable métier");
FIG("p-compare.png", "Studio de comparaison");

// ------------------------------------------------------------------ lists
const stripTags = x => x.replace(/<[^>]+>/g, "");
const list = k => `<table class="tocl">${toc.filter(e => e.k === k).map(e => `<tr class="${k === "toc" ? "tl" + e.l : "tlf"}"><td>${e.t}</td><td class="pn">${PAGES[k + "|" + stripTags(e.t)] ?? "00"}</td></tr>`).join("")}</table>`;
for (const k of ["toc", "lof", "lot"]) { const i = out.indexOf(`<p class="toc">[[${k.toUpperCase()}]]</p>`); if (i >= 0) { out[i] = list(k); } }
fs.writeFileSync(path.join(__dirname, "entries.json"), JSON.stringify(toc.map(e => ({ k: e.k, t: stripTags(e.t) }))));
// ------------------------------------------------------------------ page
const css = `
@page { size: 21cm 29.7cm; margin: 2.5cm 2.2cm 2.5cm 2.5cm; }
body { font-family: 'Times New Roman', serif; font-size: 12pt; line-height: 150%; text-align: justify; }
p { margin: 0 0 8pt 0; }
h1 { font-family: 'Cambria', serif; font-size: 22pt; color: #1F3864; margin: 0 0 18pt 0; page-break-after: avoid; text-align: left; }
h2 { font-family: 'Cambria', serif; font-size: 15pt; color: #2E5597; margin: 16pt 0 8pt 0; page-break-after: avoid; text-align: left; }
h3 { font-family: 'Cambria', serif; font-size: 13pt; color: #2E5597; margin: 12pt 0 6pt 0; page-break-after: avoid; text-align: left; }
p.fronth { font-family: 'Cambria', serif; font-size: 22pt; color: #1F3864; margin: 0 0 18pt 0; text-align: left; }
p.chapnum { font-family: 'Cambria', serif; font-size: 16pt; color: #7F7F7F; margin: 120pt 0 6pt 0; text-align: left; }
p.fig { text-align: center; margin: 10pt 0 4pt 0; page-break-after: avoid; }
p.cap, p.tcap { text-align: center; font-size: 10.5pt; font-style: italic; color: #404040; margin: 2pt 0 12pt 0; }
p.tcap { margin: 10pt 0 4pt 0; page-break-after: avoid; }
table.t { border-collapse: collapse; width: 100%; margin: 0 0 12pt 0; font-size: 10.5pt; line-height: 120%; }
table.t th { background: #1F3864; color: #ffffff; border: 1px solid #1F3864; padding: 4pt 5pt; text-align: left; }
table.t td { border: 1px solid #A6A6A6; padding: 4pt 5pt; vertical-align: top; text-align: left; }
table.gantt th, table.gantt td { font-size: 8.5pt; padding: 2pt 2pt; text-align: center; }
table.gantt td.gl, table.gantt th.gl { text-align: left; width: 34%; }
td.g1 { background: #8EAADB; } td.g2 { background: #2E5597; } td.g3 { background: #A8D08D; }
pre { font-family: Consolas, 'Courier New', monospace; font-size: 8.5pt; line-height: 115%; background: #F2F2F2; border: 1px solid #D9D9D9; padding: 6pt; margin: 0 0 12pt 0; text-align: left; white-space: pre-wrap; }
p.codetitle { font-family: Consolas, monospace; font-size: 9pt; color: #2E5597; margin: 8pt 0 2pt 0; text-align: left; }
table.tocl { width: 100%; border-collapse: collapse; font-size: 11pt; line-height: 135%; }
table.tocl td { padding: 1pt 0; vertical-align: bottom; text-align: left; }
table.tocl td.pn { text-align: right; width: 8%; }
tr.tl1 td { font-weight: bold; padding-top: 5pt; } tr.tl2 td:first-child { padding-left: 18pt; } tr.tl3 td:first-child { padding-left: 36pt; font-size: 10.5pt; }
@media print { br[style*="page-break"] { display: block; break-before: page; } .cover { padding-top: 10pt; } }
div.pb { break-before: page; page-break-before: always; height: 0; }
ul, ol { margin: 0 0 8pt 0; }
li { margin: 0 0 4pt 0; }
p.sign { text-align: right; font-style: italic; }
.cover p { text-align: center; }
p.c-top { font-size: 12pt; line-height: 140%; }
p.c-inst { font-size: 16pt; font-weight: bold; color: #1F3864; margin-top: 14pt; }
p.c-dept { font-size: 12pt; }
p.c-kind { font-size: 20pt; font-weight: bold; color: #1F3864; margin-top: 36pt; letter-spacing: 1pt; }
p.c-deg { font-size: 12pt; line-height: 150%; }
p.c-sub { font-size: 13pt; font-style: italic; margin-top: 24pt; }
p.c-title { font-size: 19pt; font-weight: bold; color: #2E5597; line-height: 140%; border-top: 2px solid #1F3864; border-bottom: 2px solid #1F3864; padding: 10pt 0; }
p.c-tech { font-size: 12pt; color: #595959; }
table.c-who { margin: 30pt auto 0 auto; font-size: 12pt; }
table.c-who td { padding: 3pt 10pt; text-align: left; }
p.c-year { font-size: 13pt; font-weight: bold; margin-top: 40pt; }
`;
const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Rapport de PFE — Mission Control</title><style>${css}</style></head><body>${out.join("\n")}</body></html>`;
fs.writeFileSync(path.join(__dirname, FOR_WORD ? "rapport-docx.html" : "rapport.html"), html);
console.log("rapport.html", html.length, "chars,", (html.match(/class="cap"/g) || []).length, "figures,", (html.match(/class="tcap"/g) || []).length, "tables");
