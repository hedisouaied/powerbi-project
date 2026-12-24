// Renders every UML diagram of the PFE report to PNG (pfe/build/img/d-*.png).
// Use-case diagrams come from usecase.js (SVG); the others are Mermaid, rendered in headless Chrome.
// Usage: node diagrams.js [onlyId]
"use strict";
const { spawn } = require("child_process");
const fs = require("fs"), path = require("path");
const { useCase } = require("./usecase");
const AR = process.env.AR === "1"; // Arabic labels (ar/diagrams.txt) into img/ar
const OUT = path.join(__dirname, "img", AR ? "ar" : ""); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const UC = {};
const M = {};

// ---------------------------------------------------------------- global
UC["uc-global"] = {
    system: "Mission Control — plateforme web",
    actors: [{ id: "v", label: "Visiteur" }, { id: "an", label: "Analyste" }, { id: "ma", label: "Responsable" }, { id: "ad", label: "Administrateur" }, { id: "pa", label: "Administrateur de la plateforme", side: "right" }],
    gen: [["ma", "an"], ["ad", "ma"]],
    uses: [
        { id: "auth", label: "S'authentifier" }, { id: "site", label: "Consulter le site public" }, { id: "reg", label: "S'abonner et payer une formule" },
        { id: "dash", label: "Consulter le tableau de bord" }, { id: "ops", label: "Gérer les opérations (tâches, calendrier, approbations, incidents)" },
        { id: "sim", label: "Simuler et comparer des scénarios" }, { id: "pref", label: "Personnaliser l'interface" },
        { id: "ref", label: "Gérer les données métier (clients, commandes, projets…)" }, { id: "org", label: "Gérer l'organisation (employés, départements)" },
        { id: "users", label: "Gérer les comptes et les rôles" },
        { id: "bo", label: "Gérer les entreprises et les inscriptions", col: 1 }, { id: "cms", label: "Gérer le contenu du site et les messages", col: 1 }
    ],
    links: [["v", "auth"], ["v", "site"], ["v", "reg"], ["pa", "bo"], ["pa", "cms"], ["an", "dash"], ["an", "ops"], ["an", "sim"], ["an", "pref"], ["ma", "ref"], ["ad", "org"], ["ad", "users"]],
    rels: []
};

M["class-global"] = `classDiagram
direction LR
class User { +id: bigint +name: string +email: string +role: Role +preferences: json +workspace: json }
class Department { +department_id +department_name +division +primary_location }
class Employee { +employee_id +employee_name +job_title +employment_status +hire_date }
class Customer { +customer_id +customer_name +customer_segment +region +customer_status }
class Product { +product_id +product_name +category +list_price_tnd +product_status }
class SalesOrder { +order_id +order_date +order_status +net_amount_tnd +gross_amount_tnd }
class SalesOrderItem { +order_line_id +quantity +unit_price_tnd +net_line_amount_tnd }
class Payment { +payment_id +payment_date +payment_method +amount_tnd +payment_status }
class Project { +project_id +project_name +project_status +approved_budget_tnd }
class Task { +task_id +task_title +task_status +priority +due_date }
class Mission { +mission_id +mission_title +mission_status +progress_pct }
class Incident { +incident_id +incident_type +severity +incident_status }
class ApprovalRequest { +approval_id +request_type +approval_status +requested_amount_tnd }
class CalendarEvent { +event_id +event_title +event_type +start_datetime +event_status }
class ActivityLog { +activity_id +activity_date +action_type +module_name +result }
Department "1" -- "*" Employee : emploie
Department "1" -- "*" Project : porte
Department "1" -- "*" Mission
Customer "1" -- "*" SalesOrder : passe
SalesOrder "1" *-- "1..*" SalesOrderItem
Product "1" -- "*" SalesOrderItem
SalesOrder "1" -- "*" Payment
Employee "1" -- "*" SalesOrder : vend
Project "1" -- "*" Task : contient
Employee "1" -- "*" Task : réalise
Department "1" -- "*" Incident
Employee "1" -- "*" ApprovalRequest : demande
Employee "1" -- "*" CalendarEvent : organise
Employee "1" -- "*" ActivityLog : trace`;

M["arch-physique"] = `flowchart LR
subgraph C["Poste client"]
  B["Navigateur web<br/>ordinateur, tablette, téléphone"]
end
subgraph R["Railway — cloud"]
  subgraph W["Service web — conteneur Docker"]
    S["Serveur PHP 8.5<br/>php artisan serve"]
    L["Application Laravel 13<br/>API REST + fichiers de l'interface"]
  end
  D[("Service MySQL 8<br/>32 tables métier")]
end
B -- "HTTPS : pages /app/…, fichiers /spa/…" --> S
B -- "HTTPS : JSON /api/… + jeton Bearer" --> S
S --> L
L -- "TCP 3306 : SQL" --> D`;

M["arch-logique"] = `flowchart TB
subgraph P["Couche présentation — React + TypeScript"]
  UI["Modules et écrans<br/>tableau de bord, formulaires"] --> ST["Store<br/>état, synchronisation, annulation"]
  ST --> AC["ApiClient<br/>fetch + jeton"]
end
subgraph M2["Couche métier — Laravel"]
  RT["Routes api.php<br/>middleware auth:sanctum, throttle"] --> CT["Contrôleurs<br/>Auth, Feed, Record, Schema, User, Preference"]
  CT --> RQ["Form Requests + Rule::enum<br/>validation"]
  CT --> PO["TableAccess + UserPolicy<br/>droits par rôle"]
  CT --> SV["MissionData<br/>flux, colonnes, cache"]
end
subgraph DA["Couche données"]
  DB[("MySQL 8<br/>clés étrangères, ENUM")]
  CA[("Cache<br/>flux versionnés")]
end
AC -- "JSON / HTTPS" --> RT
SV --> DB
SV --> CA`;


// ---------------------------------------------------------------- sprint 1
UC["uc-s1"] = {
    system: "Sprint 1 — Authentification et comptes",
    actors: [{ id: "v", label: "Visiteur" }, { id: "u", label: "Utilisateur connecté", side: "right" }],
    uses: [
        { id: "reg", label: "Créer un compte" }, { id: "log", label: "Se connecter" }, { id: "val", label: "Valider les champs", col: 1 },
        { id: "me", label: "Consulter son profil" }, { id: "pref", label: "Enregistrer ses préférences (thème, filtres)" }, { id: "out", label: "Se déconnecter" }
    ],
    links: [["v", "reg"], ["v", "log"], ["u", "me"], ["u", "pref"], ["u", "out"]],
    rels: [{ from: "reg", to: "val", type: "include" }, { from: "log", to: "val", type: "include" }]
};
M["class-s1"] = `classDiagram
direction LR
class User { +id: bigint +name: string +email: string +password: string_hache +role: Role +preferences: json +workspace: json +hasRole(Role) bool +isProtectedDemoAccount() bool }
class Role { <<enumeration>> analyst manager admin +label() string +rank() int +atLeast(Role) bool }
class PersonalAccessToken { +id: bigint +name: string +token: string_hache +abilities: json +last_used_at: datetime }
class AuthController { +register(RegisterRequest) +login(LoginRequest) +me() +logout() }
class PreferenceController { +show() +update(Request) }
User "1" --> "1" Role
User "1" -- "*" PersonalAccessToken : possède
AuthController ..> User
PreferenceController ..> User`;
M["seq-s1"] = `sequenceDiagram
autonumber
actor U as Utilisateur
participant UI as Interface React
participant API as API Laravel
participant DB as MySQL
U->>UI: Saisit e-mail et mot de passe
UI->>API: POST /api/auth/login
API->>API: Limite 10 tentatives / minute
API->>DB: SELECT user WHERE email
DB-->>API: Utilisateur
alt Mot de passe correct
  API->>DB: INSERT personal_access_tokens
  API-->>UI: 200 { token, user }
  UI->>UI: Stocke le jeton (localStorage)
  UI->>API: GET /api/me/preferences (Bearer)
  API-->>UI: Préférences et espace de travail
  UI-->>U: Affiche le tableau de bord
else Identifiants invalides
  API-->>UI: 422 « Identifiants incorrects »
  UI-->>U: Message d'erreur sous le formulaire
end`;
M["act-s1"] = `flowchart TD
A(["Début"]) --> B["Ouvrir /app/"]
B --> C{"Jeton enregistré ?"}
C -- "Oui" --> D["GET /api/auth/me"]
D --> E{"Jeton valide ?"}
E -- "Oui" --> K["Charger le tableau de bord"]
E -- "Non" --> F
C -- "Non" --> F["Afficher l'écran de connexion"]
F --> G{"A déjà un compte ?"}
G -- "Non" --> H["Remplir nom, e-mail, mot de passe"] --> I{"Champs valides ?"}
I -- "Non" --> H
I -- "Oui" --> J["Compte créé avec le rôle analyste"] --> K
G -- "Oui" --> L["Saisir e-mail et mot de passe"] --> M{"Identifiants corrects ?"}
M -- "Non" --> L
M -- "Oui" --> K
K --> Z(["Fin"])`;

// ---------------------------------------------------------------- sprint 2
UC["uc-s2"] = {
    system: "Sprint 2 — Base de données et API",
    actors: [{ id: "op", label: "Développeur" }, { id: "u", label: "Utilisateur connecté", side: "right" }],
    uses: [
        { id: "mig", label: "Créer le schéma (migrations)" }, { id: "imp", label: "Ajouter les données de démonstration" },
        { id: "chk", label: "Vérifier les valeurs de référence" }, { id: "feed", label: "Charger les flux de données", col: 1 }, { id: "cache", label: "Servir depuis le cache", col: 1 }
    ],
    links: [["op", "mig"], ["op", "imp"], ["op", "chk"], ["u", "feed"]],
    rels: [{ from: "feed", to: "cache", type: "include" }]
};
M["class-s2"] = `classDiagram
direction LR
class MissionData { +tables() array +feeds() array +version() int +bump() void +writableColumns(table) array +rules(table) array }
class FeedController { +index() JsonResponse }
class Table { +name +primaryKey +columns +rows +editable: bool }
class Relationship { +table +column +refTable +refColumn }
FeedController ..> MissionData : feeds()
MissionData "1" o-- "32" Table
MissionData "1" o-- "61" Relationship`;
M["seq-s2"] = `sequenceDiagram
autonumber
participant UI as Interface React
participant API as FeedController
participant MD as MissionData
participant C as Cache
participant DB as MySQL
UI->>API: GET /api/feeds (Bearer)
API->>MD: feeds()
MD->>C: get(mc.feeds.version)
alt Flux en cache
  C-->>MD: Flux de la version courante
else Première lecture ou données modifiées
  MD->>DB: SELECT colonnes publiées des 32 tables
  DB-->>MD: Lignes
  MD->>C: rememberForever(mc.feeds.N)
end
MD-->>API: { table: { colonnes, lignes } }
API-->>UI: 200 JSON compact
UI->>UI: Construit les index et calcule les indicateurs`;
M["act-s2"] = `flowchart TD
A(["Ouverture du tableau de bord"]) --> B["Demander les flux avec le jeton"]
B --> C{"Jeton valide ?"}
C -- "Non" --> Z1(["Écran de connexion"])
C -- "Oui" --> D["Lire la version courante du cache"]
D --> E{"Flux déjà en cache ?"}
E -- "Oui" --> H["Renvoyer les flux"]
E -- "Non" --> F["Lire les tables dans MySQL"]
F --> G["Mettre les flux en cache"] --> H
H --> I["Calculer les indicateurs dans l'interface"] --> Z2(["Tableau de bord affiché"])`;

// ---------------------------------------------------------------- sprint 3
UC["uc-s3"] = {
    system: "Sprint 3 — Tableau de bord et modules",
    actors: [{ id: "u", label: "Analyste" }],
    uses: [
        { id: "kpi", label: "Consulter les indicateurs clés" }, { id: "filt", label: "Filtrer par période et département" }, { id: "nav", label: "Naviguer entre les 35 modules" },
        { id: "srch", label: "Rechercher (palette Ctrl+K)" }, { id: "det", label: "Ouvrir le détail d'un élément" }, { id: "exp", label: "Exporter un tableau" },
        { id: "theme", label: "Changer de thème" }, { id: "save", label: "Mémoriser les préférences", col: 1 }
    ],
    links: [["u", "kpi"], ["u", "filt"], ["u", "nav"], ["u", "srch"], ["u", "det"], ["u", "exp"], ["u", "theme"]],
    rels: [{ from: "filt", to: "save", type: "include" }, { from: "theme", to: "save", type: "include" }]
};
M["class-s3"] = `classDiagram
direction TB
class App { +s: State +user: User +store: Store +api: ApiClient +render() +go(route) +back() +toast(text) +onRoute +onLogout }
class Store { +prefs: Prefs +ws: Workspace +add(table, row) +change(table, id, champs) +remove(table, id) +sync +revert(op, table, id) +savePrefs() }
class Index { +ref: date +first: date +byId(table, id) Row +rows(table) Row[] }
class Ctx { +ix: Index +d: Dataset +ec: Contexte +go(route) +rerender() +toast() }
class Module { <<interface>> +render(ctx, outlet) }
class Charts { +bar() +line() +donut() +dispose() +flush() }
App "1" *-- "1" Store
App "1" *-- "1" Index
App ..> Ctx : crée à chaque rendu
Module ..> Ctx : lit
Module ..> Charts : dessine
App "1" --> "35" Module : ROUTES`;
M["seq-s3"] = `sequenceDiagram
autonumber
actor U as Analyste
participant D as Dashboard.tsx
participant A as App
participant API as API Laravel
U->>D: Ouvre /app/terminal
D->>API: GET /api/auth/me
D->>API: GET /api/feeds
D->>API: GET /api/me/preferences
API-->>D: Utilisateur, flux, préférences
D->>A: initialRoute = "terminal", loadState(prefs)
A->>A: applyWorkspace + Index
A->>A: render() du module Terminal financier
A-->>U: Indicateurs et graphiques
U->>A: Change la période (12 derniers mois → trimestre)
A->>API: PUT /api/me/preferences
A->>A: render() avec le nouveau contexte
A-->>U: Chiffres recalculés`;
M["act-s3"] = `flowchart TD
A(["Tableau de bord affiché"]) --> B{"Action de l'utilisateur"}
B -- "Choisit un module" --> C["go(route) : URL /app/module, titre de l'onglet"] --> R
B -- "Change période ou département" --> D["Recalcul du contexte"] --> E["Enregistrer les préférences"] --> R
B -- "Ctrl+K" --> F["Palette de commandes"] --> G{"Résultat choisi ?"}
G -- "Module" --> C
G -- "Client, commande, projet…" --> H["Panneau de détail"] --> R
G -- "Échap" --> R
B -- "Bouton Précédent du navigateur" --> I["popstate : page précédente"] --> R
R["render() en gardant la position de défilement"] --> B`;

// ---------------------------------------------------------------- sprint 4
UC["uc-s4"] = {
    system: "Sprint 4 — Gestion des opérations",
    actors: [{ id: "an", label: "Analyste" }],
    uses: [
        { id: "task", label: "Gérer les tâches" }, { id: "cal", label: "Planifier des événements" }, { id: "appr", label: "Traiter une demande d'approbation" },
        { id: "inc", label: "Suivre un incident ou une alerte" }, { id: "dec", label: "Consigner une décision" }, { id: "com", label: "Commenter et notifier" },
        { id: "log", label: "Tracer l'action dans le journal", col: 1 }, { id: "sync", label: "Synchroniser avec le serveur", col: 1 }
    ],
    links: [["an", "task"], ["an", "cal"], ["an", "appr"], ["an", "inc"], ["an", "dec"], ["an", "com"]],
    rels: [{ from: "task", to: "sync", type: "include" }, { from: "appr", to: "log", type: "include" }, { from: "inc", to: "log", type: "include" }]
};
M["class-s4"] = `classDiagram
direction LR
class Task { +task_id +task_title +task_status +priority +task_type +created_date +due_date }
class Project { +project_id +project_name +project_status +completion_percent }
class Employee { +employee_id +employee_name +job_title }
class Department { +department_id +department_name }
class CalendarEvent { +event_id +event_title +event_type +start_datetime +end_datetime +event_status +recurrence_pattern }
class ApprovalRequest { +approval_id +request_type +priority +requested_amount_tnd +approval_status +request_date }
class Incident { +incident_id +incident_type +severity +incident_status +estimated_impact_tnd }
class Decision { +decision_id +decision_date +decision_type +decision_status +expected_impact_tnd }
class ActivityLog { +activity_id +activity_date +action_type +module_name +result +event_details }
Project "1" -- "*" Task
Employee "1" -- "*" Task : assignée à
Department "1" -- "*" Task
Employee "1" -- "*" CalendarEvent : propriétaire
Task "0..1" -- "*" CalendarEvent : échéance
Employee "1" -- "*" ApprovalRequest : demandeur
Employee "1" -- "*" ApprovalRequest : approbateur
Department "1" -- "*" Incident
Employee "1" -- "*" ActivityLog`;
M["state-s4"] = `stateDiagram-v2
direction LR
[*] --> AFaire : création
AFaire: À faire
APlanifier: À planifier
EnCours: En cours
Bloque: Bloqué
Termine: Terminé
AFaire --> APlanifier : planifier
APlanifier --> EnCours : démarrer
AFaire --> EnCours : démarrer
EnCours --> Bloque : obstacle
Bloque --> EnCours : obstacle levé
EnCours --> Termine : terminer
Termine --> [*]`;
M["seq-s4"] = `sequenceDiagram
autonumber
actor U as Analyste
participant UI as Module Tâches
participant S as Store
participant API as RecordController
participant DB as MySQL
U->>UI: Remplit le formulaire et clique « Créer »
UI->>S: add("tasks", ligne)
S->>S: Mise à jour immédiate de l'écran
S->>API: sync("add") : POST /api/tables/tasks
API->>API: editable(): rôle ≥ analyste ?
API->>API: Validation (dates, Rule::enum statut et priorité)
alt Données valides
  API->>DB: INSERT tasks
  API->>DB: INSERT activity_log « Créé »
  API->>API: MissionData::bump()
  API-->>S: 201 Créé
  S-->>U: Notification « Tâche créée »
else Erreur 403 / 422
  API-->>S: Erreur et message par champ
  S->>S: revert() : annule la mise à jour locale
  S-->>U: Message d'erreur
end`;
M["act-s4"] = `flowchart TD
A(["Demande d'approbation reçue"]) --> B["Ouvrir le module Approbations"]
B --> C["Lire le montant, la priorité et le demandeur"]
C --> D{"Informations suffisantes ?"}
D -- "Non" --> E["Statut : Informations requises"] --> F["Commenter et notifier le demandeur"] --> Z
D -- "Oui" --> G{"Décision"}
G -- "Approuver" --> H["Statut : Approuvé"]
G -- "Rejeter" --> I["Statut : Rejeté"]
H --> J["Enregistrer via l'API"]
I --> J
J --> K["Tracer dans le journal d'activité"] --> Z(["Fin"])`;

// ---------------------------------------------------------------- sprint 5
UC["uc-s5"] = {
    system: "Sprint 5 — Gestion des données et des rôles",
    actors: [{ id: "an", label: "Analyste" }, { id: "ma", label: "Responsable" }, { id: "ad", label: "Administrateur" }],
    gen: [["ma", "an"], ["ad", "ma"]],
    uses: [
        { id: "view", label: "Consulter une table (recherche, tri, pages)" }, { id: "ops", label: "Modifier les tables opérationnelles" },
        { id: "ref", label: "Créer, modifier, supprimer des données métier" }, { id: "org", label: "Gérer employés et départements" }, { id: "acc", label: "Gérer les comptes et les rôles" },
        { id: "enum", label: "Choisir une valeur dans une liste contrôlée", col: 1 }, { id: "chk", label: "Vérifier les droits du rôle", col: 1 }
    ],
    links: [["an", "view"], ["an", "ops"], ["ma", "ref"], ["ad", "org"], ["ad", "acc"]],
    rels: [{ from: "ref", to: "enum", type: "include" }, { from: "ref", to: "chk", type: "include" }, { from: "acc", to: "chk", type: "include" }]
};
M["class-s5"] = `classDiagram
direction TB
class Role { <<enumeration>> analyst manager admin +atLeast(Role) bool }
class TableAccess { +MINIMUM_ROLE: map +APPEND_ONLY: liste +DELETE_ROLE: map +OWN_ROWS: map +can(User, table, action) bool +canTouchRow(User, table, row) bool +abilities(User) map +denialMessage(table) string }
class ColumnEnums { +MAP: map +for(table, column) class +values(table, column) array }
class CustomerStatus { <<enumeration>> Actif ARisque Perdu }
class RecordController { +store(table) +update(table, id) +destroy(table, id) -editable(table, action) }
class SchemaController { +index() JsonResponse }
class UserController { +index() +store(StoreUserRequest) +update(UpdateUserRequest) +destroy(User) }
class UserPolicy { +viewAny(User) bool +create(User) bool +update(User, User) bool +delete(User, User) bool }
RecordController ..> TableAccess
RecordController ..> ColumnEnums : valide
SchemaController ..> TableAccess
SchemaController ..> ColumnEnums
UserController ..> UserPolicy
TableAccess ..> Role
ColumnEnums ..> CustomerStatus : 60 énumérations`;
M["seq-s5"] = `sequenceDiagram
autonumber
actor R as Responsable
participant UI as Gestion des données
participant API as RecordController
participant TA as TableAccess
participant DB as MySQL
R->>UI: Choisit Clients, ouvre C0026, statut « À risque »
UI->>API: PATCH /api/tables/customers/C0026
API->>TA: can(user, customers, update)
alt Rôle insuffisant
  TA-->>API: non
  API-->>UI: 403 « Rôle requis : Responsable »
else Autorisé
  API->>API: Validation Rule::enum(CustomerStatus)
  alt Valeur hors liste
    API-->>UI: 422 erreur sous le champ
  else Valeur valide
    API->>DB: UPDATE customers
    alt Clé étrangère violée (1451 / 1452)
      DB-->>API: Erreur SQL
      API-->>UI: 422 message clair
    else Succès
      API->>DB: INSERT activity_log « Mis à jour »
      API-->>UI: 200 ligne enregistrée
    end
  end
end`;
M["act-s5"] = `flowchart TD
A(["Administrateur : Utilisateurs et rôles"]) --> B{"Action"}
B -- "Nouvel utilisateur" --> C["Saisir nom, e-mail, rôle, mot de passe"] --> D{"E-mail unique et mot de passe valide ?"}
D -- "Non" --> C
D -- "Oui" --> E["Compte créé"] --> Z
B -- "Modifier" --> F{"Compte de démonstration ?"}
F -- "Oui" --> G["Refus : compte protégé"] --> Z
F -- "Non" --> H{"Se rétrograde lui-même ?"}
H -- "Oui" --> I["Refus : rôle conservé"] --> Z
H -- "Non" --> J["Enregistrer le nouveau rôle"] --> Z
B -- "Supprimer" --> K{"Compte protégé ou soi-même ?"}
K -- "Oui" --> G
K -- "Non" --> L["Confirmer la suppression"] --> M["Compte et jetons supprimés"] --> Z(["Fin"])`;

// ---------------------------------------------------------------- sprint 6
UC["uc-s6"] = {
    system: "Sprint 6 — Ergonomie, qualité et déploiement",
    actors: [{ id: "u", label: "Utilisateur" }, { id: "dev", label: "Développeur", side: "right" }],
    uses: [
        { id: "mob", label: "Utiliser l'application sur téléphone ou tablette" }, { id: "link", label: "Ouvrir une page par son lien" }, { id: "ref", label: "Actualiser sans perdre la page" },
        { id: "fr", label: "Lire l'interface en français" }, { id: "test", label: "Lancer les tests automatisés", col: 1 }, { id: "dep", label: "Déployer sur Railway", col: 1 }
    ],
    links: [["u", "mob"], ["u", "link"], ["u", "ref"], ["u", "fr"], ["dev", "test"], ["dev", "dep"]],
    rels: [{ from: "dep", to: "test", type: "include" }]
};
M["seq-s6"] = `sequenceDiagram
autonumber
actor U as Utilisateur
participant B as Navigateur
participant L as Laravel (routes/web.php)
participant A as Application React
U->>B: Actualise /app/datamgmt
B->>L: GET /app/datamgmt
L-->>B: public/spa/index.html (route catch-all)
B->>L: GET /spa/assets/index.js
L-->>B: Fichier statique
B->>A: Démarrage
A->>A: routeFromUrl() = "datamgmt"
A-->>U: Même page « Gestion des données »`;
M["act-s6"] = `flowchart TD
A(["Modification du code"]) --> B["Tests Laravel : php artisan test"]
B --> C{"32 tests verts ?"}
C -- "Non" --> A
C -- "Oui" --> D["Construire l'interface : vite build"]
D --> E["Tests de bout en bout dans Chrome sans interface"]
E --> F{"Tous réussis ?"}
F -- "Non" --> A
F -- "Oui" --> G["git commit et git push"]
G --> H["git archive du projet"] --> I["railway up : image Docker en deux étapes"]
I --> J["Démarrage : migrations"]
J --> K["Tests de bout en bout sur l'adresse en ligne"] --> Z(["Version livrée"])`;

// ---------------------------------------------------------------- sprint 7
UC["uc-s7"] = {
    system: "Sprint 7 — Plateforme multi-entreprises et site public",
    actors: [{ id: "v", label: "Visiteur" }, { id: "pa", label: "Administrateur de la plateforme", side: "right" }],
    uses: [
        { id: "site", label: "Consulter le site (fonctionnalités, tarifs, guide, blog)" }, { id: "demo", label: "Regarder la vidéo de démonstration" }, { id: "msg", label: "Envoyer un message de contact" },
        { id: "sub", label: "Choisir une formule et s'inscrire" }, { id: "pay", label: "Payer par carte" },
        { id: "co", label: "Gérer les entreprises", col: 1 }, { id: "ins", label: "Suivre les inscriptions et les paiements", col: 1 }, { id: "cms", label: "Gérer les articles, partenaires et clients", col: 1 },
        { id: "inbox", label: "Lire et traiter les messages", col: 1 }, { id: "adm", label: "Gérer les administrateurs", col: 1 }, { id: "jr", label: "Consulter le journal", col: 1 }
    ],
    links: [["v", "site"], ["v", "demo"], ["v", "msg"], ["v", "sub"], ["pa", "co"], ["pa", "ins"], ["pa", "cms"], ["pa", "inbox"], ["pa", "adm"], ["pa", "jr"]],
    rels: [{ from: "sub", to: "pay", type: "include" }]
};
M["class-s7"] = `classDiagram
direction LR
class Company { +id: bigint +name: string +slug: string +sector: string +currency: string +plan: string +status: string +subscription_ends_at: date +isDemo() bool }
class User { +id: bigint +company_id: bigint +name: string +email: string +role: Role }
class SubscriptionPayment { +reference: string +company_name: string +email: string +plan: string +amount: decimal +provider: string +status: string +card_last4: string +signup: texte_chiffre +paid_at: datetime +isPaid() bool }
class PlatformAdmin { +id: bigint +name: string +email: string +password: string_hache }
class PlatformAudit { +action: string +target: string +details: string +created_at: datetime }
class Tenant { +set(companyId) +table(table) Builder +stamp(table, row) array }
Company "1" -- "*" User : emploie
Company "0..1" -- "*" SubscriptionPayment : règle
PlatformAdmin "0..1" -- "*" PlatformAudit : trace
Tenant ..> Company`;
M["class-s7-site"] = `classDiagram
direction LR
class SitePost { +slug: string +title: string +category: string +excerpt: string +body: texte +status: string +published_at: datetime }
class SitePartner { +name: string +kind: string +description: string +is_sample: bool +visible: bool +position: int }
class SiteClient { +name: string +sector: string +city: string +story: string +is_sample: bool +visible: bool }
class SiteMedia { +name: string +mime: string +size: int +data: binaire }
class SiteMessage { +first_name: string +last_name: string +email: string +topic: string +message: texte +read_at: datetime }
SitePost "*" --> "0..1" SiteMedia : couverture
SitePartner "*" --> "0..1" SiteMedia : logo
SiteClient "*" --> "0..1" SiteMedia : logo`;
M["seq-s7"] = `sequenceDiagram
autonumber
actor V as Visiteur
participant UI as Site et inscription (React)
participant API as SignupController
participant G as Passerelle de paiement
participant O as Onboarding
participant DB as MySQL
V->>UI: Choisit la formule Standard, remplit le formulaire
UI->>API: POST /api/signup
API->>API: Validation (e-mail libre, mot de passe)
API->>DB: INSERT subscription_payments « en attente » (formulaire chiffré)
API-->>UI: Référence du paiement
UI-->>V: Page de paiement (149,00 TND)
V->>UI: Saisit la carte de test
UI->>API: POST /api/checkout/{référence}/pay
API->>G: charge(carte)
alt Carte refusée ou fonds insuffisants
  G-->>API: Motif du refus
  API->>DB: statut « échoué »
  API-->>UI: 422 message sous le champ
else Carte acceptée
  G-->>API: Paiement accepté
  API->>O: provision(paiement)
  O->>DB: INSERT companies, users (rôle admin)
  O->>DB: statut « payé », journal de la plateforme
  API-->>UI: Jeton de connexion
  UI-->>V: Espace vide de l'entreprise et guide « Démarrer »
end`;
M["state-s7"] = `stateDiagram-v2
direction LR
[*] --> EnAttente : formulaire validé
EnAttente: En attente
Paye: Payé
Echoue: Échoué
EnAttente --> Paye : carte acceptée
EnAttente --> Echoue : carte refusée
Echoue --> Paye : nouvelle carte acceptée
Paye --> [*] : entreprise créée`;
M["act-s7"] = `flowchart TD
A(["Requête de l'application avec un jeton"]) --> B{"Jeton valide ?"}
B -- "Non" --> X["401 : se reconnecter"] --> Z
B -- "Oui" --> C["Middleware company : entreprise de l'utilisateur"]
C --> D{"Entreprise suspendue ?"}
D -- "Oui" --> Y["Accès refusé, jetons révoqués"] --> Z
D -- "Non" --> E["Tenant::set(entreprise)"]
E --> F["Tenant::table() ajoute « company_id = entreprise »"]
F --> G{"Écriture ?"}
G -- "Oui" --> H["Tenant::stamp() ajoute company_id à la ligne"] --> I
G -- "Non" --> I["Réponse limitée aux lignes de l'entreprise"] --> Z(["Fin"])`;
// ---------------------------------------------------------------- sprint 8
UC["uc-s8"] = {
    system: "Sprint 8 — Pilotage fiable, finances, équipe, import et rappels",
    actors: [{ id: "an", label: "Analyste" }, { id: "ma", label: "Responsable" }, { id: "ad", label: "Administrateur" }, { id: "sy", label: "Planificateur (tâche planifiée)", side: "right" }, { id: "pa", label: "Administrateur de la plateforme", side: "right" }],
    gen: [["ma", "an"], ["ad", "ma"]],
    uses: [
        { id: "why", label: "Comprendre la note de santé" }, { id: "campus", label: "Repérer les problèmes sur le campus" }, { id: "prj", label: "Suivre le coût réel et l'avancement des projets" },
        { id: "cash", label: "Suivre la trésorerie et les créances" }, { id: "team", label: "Suivre la charge de l'équipe" }, { id: "imp", label: "Importer un fichier Excel ou CSV" },
        { id: "chk", label: "Vérifier chaque ligne" }, { id: "exp", label: "Exporter une table" }, { id: "link", label: "Lier un compte à un employé et à son département" },
        { id: "mail", label: "Envoyer les rappels et le résumé du lundi", col: 1 }, { id: "esc", label: "Prévenir le chef de département", col: 1 }, { id: "bo", label: "Voir si les e-mails partent", col: 1 }
    ],
    links: [["an", "why"], ["an", "campus"], ["an", "team"], ["an", "exp"], ["ma", "prj"], ["ma", "cash"], ["ma", "imp"], ["ad", "link"], ["sy", "mail"], ["pa", "bo"]],
    rels: [{ from: "imp", to: "chk", type: "include" }, { from: "esc", to: "mail", type: "extend" }]
};
M["class-s8"] = `classDiagram
direction LR
class User { +id: bigint +company_id: bigint +role: Role +employee_id: string +department_only: bool +email_reminders: bool }
class Employee { +employee_id: string +employee_name: string +department_id: string +job_title: string }
class Department { +department_id: string +department_name: string }
class SentReminder { +user_id: bigint +kind: string +ref: string +sent_on: date }
class Project { +project_id: string +approved_budget_tnd: decimal +completion_percent: decimal +planned_end_date: date +original_end_date: date +status_reason: string }
class Expense { +expense_id: string +amount_tnd: decimal +department_id: string +project_id: string }
class DepartmentScope { +for(user) string +filterFeeds(feeds) array +authorizeWrite(user, table, row) }
User "0..1" -- "0..1" Employee : est lié à
Employee "*" -- "1" Department : appartient à
User "1" -- "*" SentReminder : a reçu
Project "1" -- "*" Expense : dépenses réelles
DepartmentScope ..> User
DepartmentScope ..> Department`;
M["seq-s8"] = `sequenceDiagram
autonumber
actor R as Responsable
participant UI as Import et export (React)
participant API as ImportController
participant DB as MySQL
R->>UI: Choisit la table, le mode et dépose le fichier
UI->>UI: Lit le classeur Excel ou le CSV, fait correspondre les colonnes
UI->>UI: Convertit et vérifie chaque ligne (dates, nombres, valeurs permises, références)
alt Une ligne au moins est fausse
  UI-->>R: Lignes à corriger, bouton désactivé
else Toutes les lignes sont justes
  R->>UI: Importer
  UI->>API: POST /api/import/{table} (mode, lignes)
  API->>API: Mêmes règles qu'un enregistrement, droits et département
  alt Erreur sur une ligne
    API-->>UI: 422 et la liste des lignes fausses
  else Fichier correct
    API->>DB: Transaction : INSERT ou UPDATE de toutes les lignes
    API->>DB: Une ligne dans activity_log
    API-->>UI: N créées, M mises à jour
    UI->>API: GET /api/feeds (données à jour)
  end
end`;
M["state-s8"] = `stateDiagram-v2
direction LR
[*] --> Prevue : tâche ouverte
Prevue: Prévue
Demain: Échéance demain
Retard: En retard
Escalade: Signalée au chef de département
Prevue --> Demain : la veille, rappel au responsable de la tâche
Demain --> Retard : échéance dépassée, rappel
Retard --> Escalade : 3 jours de retard, e-mail au chef
Demain --> [*] : tâche terminée
Retard --> [*] : tâche terminée
Escalade --> [*] : tâche terminée`;
M["act-s8"] = `flowchart TD
A(["Requête d'un compte connecté"]) --> B{"Administrateur ?"}
B -- "Oui" --> W["Toutes les lignes de l'entreprise"] --> Z
B -- "Non" --> C{"Espace département et employé lié ?"}
C -- "Non" --> W
C -- "Oui" --> D["Département de l'employé lié"]
D --> E{"Lecture ou écriture ?"}
E -- "Lecture" --> F["Flux filtrés : seules les lignes de son département dans les tables qui ont un département"] --> Z
E -- "Écriture" --> G{"La ligne est-elle dans son département ?"}
G -- "Non" --> X["403 : votre compte ne peut modifier que les données de votre département"] --> Z
G -- "Oui" --> H["Enregistrement et journal d'activité"] --> Z(["Fin"])`;
M["deploy"] = `flowchart LR
subgraph G["GitHub"]
  RP["Dépôt Git<br/>branche du projet"]
end
subgraph DK["Image Docker — Dockerfile"]
  S1["Étape 1 : Node 22<br/>npm ci + vite build"] --> S2["Étape 2 : PHP 8.5<br/>composer install, public/spa"]
end
subgraph RW["Railway"]
  WEB["Service web<br/>migrations, puis serveur PHP"]
  DB[("Service MySQL")]
end
RP -- "git archive + railway up" --> S1
S2 --> WEB
WEB --> DB`;

// ---------------------------------------------------------------- render
// Class bodies are written on one line for readability; Mermaid needs one member per line.
const classLines = src => src.replace(/^class (\w+) \{ (.*) \}$/gm, (_, name, body) => {
    const lines = [];
    let rest = body;
    const en = rest.match(/^<<enumeration>>\s+(.*?)(?=\s\+|$)(.*)$/);
    if (en) { lines.push("<<enumeration>>"); en[1].split(/\s+/).filter(Boolean).forEach(v => lines.push(v)); rest = en[2].trim(); }
    rest.split(/\s(?=[+\-#~])/).map(s => s.trim()).filter(Boolean).forEach(m => lines.push(m));
    return `class ${name} {\n  ${lines.join("\n  ")}\n}`;
});
for (const k of Object.keys(M)) { if (M[k].startsWith("classDiagram")) { M[k] = classLines(M[k]); } }
// Arabic: every label goes through ar/diagrams.txt; embedding marks keep the reading order in SVG and HTML
if (AR) {
    const dict = new Map(fs.readFileSync(path.join(__dirname, "ar", "diagrams.txt"), "utf8").split(/\r?\n/).filter(Boolean).map(l => { const k = l.lastIndexOf("=>"); return [l.slice(0, k), l.slice(k + 2)]; }));
    const miss = new Set(), rle = t => t.split("<br/>").map(x => /[\u0600-\u06ff]/.test(x) ? "\u202b" + x + "\u202c" : x).join("<br/>");
    const raw = t => { const v = dict.get(t.trim()); if (v === undefined) { miss.add(t.trim()); return t; } return v === "=" ? t : v; }, tr = t => { const v = raw(t); return v === t ? t : rle(v); };
    for (const d of Object.values(UC)) { d.system = raw(d.system); for (const x of [...d.actors, ...d.uses]) { x.label = raw(x.label); } }
    for (const k of Object.keys(M)) {
        let s = M[k];
        if (s.startsWith("flowchart")) { s = s.replace(/"([^"]+)"/g, (_, t) => `"${tr(t)}"`); }
        else if (s.startsWith("classDiagram")) { s = s.replace(/^([A-Z]\w+ .*[-.>]+ .*\w) : (.+)$/gm, (_, a, t) => `${a} : ${tr(t)}`); }
        else if (s.startsWith("stateDiagram")) { s = s.replace(/^(.*-->.*?|\w+) ?: (.+)$/gm, (_, a, t) => a.includes("-->") ? `${a} : ${tr(t)}` : `${a}: ${tr(t)}`); }
        else { s = s.replace(/^(\s*\S+-?->>\S+?: |(?:participant|actor) \w+ as |\s*(?:alt|else) )(.+)$/gm, (_, a, t) => a + tr(t)); }
        M[k] = s;
    }
    console.log("sans traduction :", [...miss].join(" | "));
}
const page = body => `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#fff;font-family:'Segoe UI',Arial,sans-serif}#d{display:inline-block;padding:18px}${AR ? 'svg text{unicode-bidi:plaintext}' : ''}</style>
<script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script></head><body><div id="d">${body}</div></body></html>`;

(async () => {
    const only = process.argv[2];
    const PORT = 9361;
    const chrome = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, "--window-size=1800,1200", "--hide-scrollbars",
        `--user-data-dir=${path.join(__dirname, "chrome-diagrams")}`, "about:blank"], { stdio: "ignore" });
    let targets; for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (targets.length) { break; } } catch { } await sleep(200); }
    const ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
    let id = 0; const pending = new Map();
    ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); } });
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value;
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1800, height: 1200, deviceScaleFactor: 2, mobile: false });
    const tmp = path.join(__dirname, "diagram.html");
    const shoot = async (name) => {
        const box = await js("(() => { const r = document.getElementById('d').getBoundingClientRect(); return { x: r.left, y: r.top, width: Math.ceil(r.width), height: Math.ceil(r.height) }; })()");
        const r = await send("Page.captureScreenshot", { format: "png", clip: { ...box, scale: 1 }, captureBeyondViewport: true });
        fs.writeFileSync(path.join(OUT, `d-${name}.png`), Buffer.from(r.data, "base64")); console.log("ok", name, box.width, box.height);
    };
    for (const [name, d] of Object.entries(UC)) {
        if (only && only !== name) { continue; }
        fs.writeFileSync(tmp, page(useCase(d)));
        await send("Page.navigate", { url: "file:///" + tmp.replace(/\\/g, "/") }); for (let i = 0; i < 80 && !(await js("document.readyState === 'complete' && !!document.getElementById('d')")); i++) { await sleep(250); } await shoot(name);
    }
    for (const [name, src] of Object.entries(M)) {
        if (only && only !== name) { continue; }
        fs.writeFileSync(tmp, page(`<pre class="mermaid">${src.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>`));
        await send("Page.navigate", { url: "file:///" + tmp.replace(/\\/g, "/") });
        let ready = false;
        for (let i = 0; i < 60 && !ready; i++) { await sleep(250); ready = await js("typeof mermaid !== 'undefined'"); }
        if (name === "gantt") { await js("document.getElementById('d').style.width = '1300px'"); }
        const err = await js(`(async () => { try { mermaid.initialize({ startOnLoad: false, theme: 'default', fontFamily: 'Segoe UI, Arial, sans-serif', flowchart: { htmlLabels: true, curve: 'basis' }, sequence: { mirrorActors: false }, gantt: { useWidth: 1300, barHeight: 28, fontSize: 14, sectionFontSize: 14 }, themeVariables: { fontSize: '15px' } }); await mermaid.run({ querySelector: '.mermaid' }); return ''; } catch (e) { return String(e.message || e); } })()`);
        if (err) { console.log("ERR", name, err.slice(0, 300)); continue; }
        if (await js("document.body.innerText.includes('Syntax error')")) { console.log('ERR', name, 'syntax error'); continue; }
        await js("(() => { const s = document.querySelector('#d svg'); const vb = s.viewBox.baseVal; s.style.maxWidth = 'none'; s.setAttribute('width', vb.width); s.setAttribute('height', vb.height); })()");
        await sleep(300); await shoot(name);
    }
    ws.close(); chrome.kill(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
