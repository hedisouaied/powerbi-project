# Réponses du formulaire Prélabel (brouillon du 15/12/2026)

Texte saisi dans le portail https://portail.startup.gov.tn pour Mission Control. Les intitulés des champs sont résumés : ils ne reprennent pas mot pour mot ceux du portail.

Les chiffres sont des estimations : voir [README.md](README.md).

## Étape 1 : Critères

| Champ | Réponse |
|---|---|
| Nom du projet | Mission Control |
| Description courte | Plateforme web SaaS de pilotage de projets et de missions : tableaux de bord, Kanban, Gantt, collaboration, validations et indicateurs en temps réel. |
| Site web | https://web-production-7ed674ac.up.railway.app |
| Catégories | Business, Productivity, Autres |
| Technologie | Application web SaaS : Laravel, React, TypeScript, MySQL, Docker, cloud |
| Gouvernorat | Sousse |
| Fondateur | Hedi Souaied, seul fondateur |
| Temps consacré au projet | Je travaille sur le projet depuis environ 3 mois, à mi-temps. |
| Associés | Non applicable : je suis le seul fondateur du projet. |
| Clients / utilisateurs aujourd'hui | 0 |
| Marché visé | PME, B2B, Tunisie d'abord (puis tout pays) |
| Année de lancement prévue | 2027 |
| Capital | Hedi Souaied, 100 % (le numéro de CIN reste à saisir par le fondateur) |

## Étape 2 : Innovation & Scalabilité

### Description du produit

Mission Control est une plateforme web de pilotage et de gestion d'entreprise, entièrement en français et conçue pour les PME tunisiennes. Elle réunit dans une seule interface un tableau de bord de 35 modules d'analyse (ventes, finances, projets, ressources humaines, risques, incidents...) calculés automatiquement à partir des données de l'entreprise, la gestion des opérations quotidiennes (tâches, calendrier, approbations, décisions, incidents, alertes, commentaires et notifications) et des écrans de gestion des données protégés par trois rôles : analyste, responsable et administrateur. Chaque modification est tracée dans un journal d'activité. L'application fonctionne sur ordinateur, tablette et téléphone. Techniquement, elle repose sur une API REST Laravel sécurisée, une base MySQL et une interface React/TypeScript, déployée dans le cloud avec Docker. Une version fonctionnelle est en ligne avec un compte de démonstration.

### Problème

Dans beaucoup de PME, le suivi de l'activité est dispersé entre plusieurs tableurs, documents et outils tenus séparément par chaque service. Cela crée plusieurs problèmes : les mêmes données existent en plusieurs versions et donnent des chiffres différents selon la source ; il n'y a pas de contrôle d'accès fin (un fichier partagé est modifiable par tous ou par personne) ; la saisie n'est pas contrôlée (« en cours », « En Cours », « encours » coexistent et faussent les calculs) ; les indicateurs clés (chiffre d'affaires, incidents ouverts, avancement des projets) sont recalculés à la main, avec retard et erreurs ; on ne sait pas qui a modifié une donnée ni quand ; et rien n'est consultable confortablement sur téléphone. Les dirigeants pilotent donc avec des chiffres en retard et peu fiables.

### Solution

Mission Control offre un outil unique, accessible partout, qui calcule automatiquement les indicateurs de l'entreprise et permet d'agir sur ses données en toute sécurité. Concrètement : un tableau de bord de 35 modules (pilotage, opérations, intelligence, simulation, données, système) alimenté directement par la base de données ; la gestion des opérations quotidiennes (tâches en Kanban, calendrier, approbations, décisions, incidents, alertes, commentaires avec mentions et notifications) ; des écrans de gestion des données générés automatiquement à partir de la description des tables ; trois rôles hiérarchisés avec des droits par table ; des listes de valeurs contrôlées pour toutes les colonnes de statut, priorité ou gravité ; un journal d'activité qui trace chaque modification avec le nom de l'utilisateur ; et une interface responsive en français, utilisable sur ordinateur, tablette et téléphone.

### Innovation

L'innovation est de réunir, dans un seul produit léger et abordable, ce qui est aujourd'hui réparti entre un outil de reporting, un tableur et un outil de gestion de projets : on voit les indicateurs et on agit sur les données au même endroit, avec les mêmes règles de droits. Les écrans de gestion sont générés automatiquement à partir de la description des tables, ce qui permet d'ajouter un nouveau domaine métier rapidement, sans développement spécifique. Le même moteur de calcul TypeScript alimente le tableau de bord web et un visuel Power BI, ce qui garantit des chiffres identiques sur les deux supports. Enfin, la solution est pensée pour le contexte tunisien : interface en français, montants en dinars, régions tunisiennes et usage mobile.

### Concurrents

Nos concurrents se répartissent en quatre familles : les tableurs partagés (Excel, Google Sheets), simples et peu coûteux mais sans contrôle des droits, des valeurs ni de l'historique ; les outils de reporting (Power BI, Tableau, Looker Studio), riches en graphiques mais en lecture seule et facturés par utilisateur ; les ERP (Odoo, SAP Business One, éditeurs tunisiens), très complets mais coûteux et lourds à intégrer pour un besoin de pilotage ; et les outils de gestion de projets (Trello, Jira, Monday, Notion), efficaces pour les tâches mais sans ventes, finances ni risques. Le concurrent que nous craignons le plus est Odoo, déjà bien implanté en Tunisie avec un réseau d'intégrateurs, qui pourrait renforcer ses tableaux de bord. Les outils no-code (Airtable, Notion) pourraient aussi devenir des concurrents.

### Avantages concurrentiels

Indicateurs calculés automatiquement sur toute l'activité, et pas seulement sur les projets. Action et visualisation au même endroit : on corrige une donnée et le tableau de bord se met à jour. Droits par rôle et par table, et traçabilité complète des modifications. Valeurs contrôlées qui évitent les erreurs de saisie. Interface entièrement en français, responsive, avec une adresse propre à chaque page. Mise en place rapide en SaaS, sans intégration lourde, à un coût adapté aux PME. Ajout rapide de nouveaux domaines grâce aux écrans générés automatiquement.

### Modèle économique

Modèle SaaS par abonnement mensuel ou annuel, facturé par entreprise selon le nombre d'utilisateurs et de modules activés, avec une offre d'essai gratuite. Revenus complémentaires : frais de mise en place (import des données existantes, paramétrage des rôles), formation des équipes et développement de modules spécifiques sur demande. Une offre hébergée chez le client pourra être proposée aux organisations qui l'exigent.

### Scalabilité

Le marché visé est large : la grande majorité des entreprises tunisiennes sont des PME qui pilotent encore leur activité avec des tableurs. La solution est en SaaS, donc chaque nouveau client coûte peu à servir, et l'architecture (API, écrans générés automatiquement) permet d'ajouter des domaines métier sans tout redévelopper. Après la Tunisie, les marchés francophones du Maghreb et d'Afrique de l'Ouest sont une suite naturelle, l'interface étant déjà en français. Indicateurs clés suivis : nombre d'entreprises clientes, utilisateurs actifs par mois, revenu mensuel récurrent, taux de conversion de l'essai gratuit et taux de résiliation. Facteurs clés de succès : une mise en place rapide, un accompagnement de proximité, des premiers clients de référence et des partenariats avec des cabinets comptables et des intégrateurs.

### Clients cibles

Les PME tunisiennes de 10 à 250 salariés, de tous secteurs (commerce, services, industrie légère, distribution, sociétés de services informatiques), qui ont plusieurs services à coordonner et qui suivent aujourd'hui leur activité avec des tableurs. Les utilisateurs sont le dirigeant et les responsables de service (commercial, finance, projets, qualité) ; le client payeur est la direction. Dans un second temps : les cabinets de conseil et d'expertise comptable qui accompagnent plusieurs PME, puis les marchés francophones du Maghreb et d'Afrique de l'Ouest.

### Avancement

Produit : une version fonctionnelle complète est développée et en ligne. Elle comprend l'authentification et la gestion des comptes, trois rôles, le tableau de bord de 35 modules, la gestion des projets, missions, tâches, calendrier, approbations, décisions, incidents et commentaires, les écrans de gestion des données et le journal d'activité. Elle est testée automatiquement (tests fonctionnels et tests de bout en bout dans un navigateur) et déployée dans le cloud avec Docker, avec un compte de démonstration. Le projet a été mené en six sprints Scrum dans le cadre d'un projet de fin d'études à l'ISET de Sousse. Marché : prochaine étape, des démonstrations et des tests pilotes avec des premières PME.

### Marché

Notre marché principal est celui des PME tunisiennes qui ont plusieurs services à coordonner. La Tunisie compte plusieurs milliers d'entreprises de 10 salariés et plus, dont une grande partie ne dispose pas d'outil de pilotage intégré et suit son activité avec des tableurs. À moyen terme, le marché s'élargit aux PME francophones du Maghreb et d'Afrique de l'Ouest. Le marché des logiciels de gestion en mode SaaS est en croissance, porté par la transformation digitale des entreprises.

### Part de marché visée et stratégie

Objectif : environ 60 PME clientes en Tunisie d'ici trois ans, une part encore modeste du marché, pour valider le produit et construire des références. Pour y arriver : démonstrations directes auprès des PME de la région de Sousse, puis du Sahel et du Grand Tunis ; une offre d'essai gratuite ; des tests pilotes avec les premières entreprises ; des partenariats avec des cabinets d'expertise comptable et des intégrateurs qui accompagnent plusieurs PME ; et une présence sur LinkedIn et dans les événements de l'écosystème startup.

### Projections

2027 : finaliser le produit avec 5 PME pilotes dans la région de Sousse et signer les premiers abonnements (environ 10 000 DT de chiffre d'affaires). 2028 : 20 entreprises clientes, recrutement d'un développeur et d'un commercial (environ 50 000 DT). 2029 : 60 entreprises clientes en Tunisie et premiers tests à l'international (environ 150 000 DT). Abonnement moyen visé : 150 à 250 DT par mois et par entreprise, plus les frais de mise en place.

### Utilisateurs

Aujourd'hui : 0 utilisateur client ; la plateforme est en ligne avec un compte de démonstration. Projection (environ 10 utilisateurs par entreprise) : 2027 : 50 utilisateurs (5 PME) ; 2028 : 200 utilisateurs (20 PME) ; 2029 : 600 utilisateurs (60 PME).

### Équipe

Je suis le fondateur unique du projet : Hedi Souaied, étudiant en Licence Appliquée en Technologies de l'Informatique, parcours Développement des Systèmes d'Information, à l'ISET de Sousse. J'ai réalisé seul l'ensemble de Mission Control : analyse des besoins, conception de la base de données et de l'architecture, développement de l'API Laravel et de l'interface React/TypeScript, tests automatisés et déploiement dans le cloud avec Docker. Je maîtrise aussi Power BI et l'analyse de données. Pour la suite, je prévois de m'entourer d'un profil commercial et d'un second développeur dès les premiers revenus.

### Pourquoi l'équipe peut réussir

J'ai déjà conçu, développé, testé et mis en ligne seul une version complète du produit, ce qui montre ma capacité à exécuter. Je maîtrise toute la chaîne technique (base de données, API, interface web et mobile, déploiement cloud) ainsi que l'analyse de données et Power BI, au cœur de la proposition de valeur. Je connais le terrain des PME de la région de Sousse. Pour la partie commerciale, je prévois de renforcer l'équipe dès les premiers revenus.

### Motivation pour le Label Startup

Le Label Startup me permettrait de transformer ce projet de fin d'études en entreprise. Les avantages qui comptent le plus pour moi : la bourse Startup, qui me permettrait de me consacrer au projet à plein temps ; la prise en charge des charges sociales et l'exonération d'impôt pendant les premières années, essentielles tant que les revenus sont faibles ; et l'accès aux instruments de financement comme AIR, pour financer les tests pilotes avec les premières PME et les premiers recrutements. Le label apporte aussi de la crédibilité auprès des premiers clients et des partenaires.

### Besoins de financement

Environ 150 000 DT sur 3 ans : 2027 : 50 000 DT (subvention ou prêt d'honneur pour les tests pilotes) ; 2028 : 100 000 DT (levée d'amorçage pour le recrutement et la commercialisation) ; 2029 : 0 DT.

### Chiffre d'affaires prévu

2027 : 10 000 DT ; 2028 : 50 000 DT ; 2029 : 150 000 DT.

### Pièces et liens

| Champ | Valeur |
|---|---|
| Pitch deck | `Pitch_Deck_Mission_Control.pdf` (source : `pfe/pitch/`) |
| Vidéo de démonstration | « Mission Control – Démonstration du produit (front office et back office) » : https://www.youtube.com/watch?v=KxuqbdrALBg |
| Vidéo de pitch | « Mission Control - Pitch startup » : https://www.youtube.com/watch?v=TRe6roj9z0o |
| Accès démo | Lien https://web-production-7ed674ac.up.railway.app/app/ ; rôle Administrateur ; login `demo@missioncontrol.local` ; mot de passe saisi par le fondateur |

Description de la vidéo de démonstration sur YouTube :

> Démonstration de Mission Control, plateforme web de pilotage et de gestion d'entreprise pour les PME tunisiennes : centre de commande, tâches en Kanban, projets, approbations, calendrier, collaboration, assistant métier, puis back-office (gestion des données, journal d'audit, utilisateurs et rôles, paramètres). Hedi Souaied, Sousse.
