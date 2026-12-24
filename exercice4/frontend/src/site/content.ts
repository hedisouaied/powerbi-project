// The public website's fixed content: the seven spaces and their 38 pages (same ids as the app's routes, so each
// module shows its own screenshot from /site/shots/<id>.webp), the solutions by role, the guide and the FAQs.
// Blog articles, clients and partners come from the API (managed in the back office).

export type Tone = "gold" | "blue" | "violet" | "coral" | "teal" | "green" | "slate";

export interface Module { id: string; label: string; icon: string; text: string; points: string[] }
export interface Space { slug: string; name: string; tone: Tone; icon: string; line: string; title: string; intro: string; modules: Module[] }

export const shot = (id: string): string => `/spa/site/shots/${id}.webp`;

export const SPACES: Space[] = [
    {
        slug: "pilotage", name: "Pilotage", tone: "gold", icon: "LayoutDashboard",
        line: "Les chiffres clés et la santé de l'entreprise",
        title: "Voir l'état de l'entreprise en un coup d'œil",
        intro: "Chiffre d'affaires, marge, commandes, alertes et incidents sur la période et le département choisis, toujours comparés à la période précédente.",
        modules: [
            { id: "command", label: "Centre de commande", icon: "LayoutDashboard", text: "La page d'accueil de la direction : les indicateurs clés, la santé de l'entreprise, le campus des départements, les ventes, les régions, les risques et l'assistant sur un seul écran.", points: ["CA, marge brute, commandes et panier moyen avec leur évolution", "Note de santé sur 100 et ce qui la fait baisser", "Campus 3D : les départements en difficulté ressortent"] },
            { id: "warroom", label: "Salle de crise de direction", icon: "Siren", text: "Quand quelque chose déraille, la salle de crise réunit incidents critiques, alertes ouvertes et actions en cours pour décider vite.", points: ["Incidents critiques et alertes classés par gravité", "Actions et responsables au même endroit", "Retour direct vers le département concerné"] },
            { id: "terminal", label: "Terminal financier", icon: "ChartCandlestick", text: "Les comptes de l'entreprise en continu : revenus, dépenses, encaissements et marge, mois par mois.", points: ["Revenus, coûts et marge sur la période", "Encaissements et retards de paiement", "Comparaison avec la période précédente"] },
            { id: "cash", label: "Trésorerie", icon: "Wallet", text: "Qui vous doit de l'argent, depuis combien de temps, et ce qui doit entrer et sortir les trois prochains mois.", points: ["Montant à encaisser et retards par client", "Ancienneté des créances : à échoir, 30, 60, 90 jours et plus", "Les trois prochains mois : encaissements et dépenses attendus"] },
            { id: "story", label: "Récit des données", icon: "BookOpen", text: "Les chiffres racontés en phrases : ce qui monte, ce qui baisse et pourquoi, prêt à lire en réunion.", points: ["Faits marquants rédigés automatiquement", "Chaque phrase renvoie à sa source", "Idéal pour la réunion du lundi"] },
            { id: "synthesis", label: "Synthèse de direction", icon: "FileText", text: "Une page de synthèse à imprimer ou à partager : indicateurs, risques, décisions et prochaines étapes.", points: ["Mise en page prête à imprimer", "Indicateurs, risques et décisions récentes", "Toujours à jour avec les données"] }
        ]
    },
    {
        slug: "operations", name: "Opérations", tone: "blue", icon: "SquareKanban",
        line: "Missions, tâches, projets, calendrier et décisions",
        title: "Faire avancer le travail de toute l'équipe",
        intro: "Missions, tâches, projets, approbations et décisions partagés par toute l'équipe, avec un journal qui garde la trace de chaque changement.",
        modules: [
            { id: "queue", label: "File des missions", icon: "ListChecks", text: "Les missions à traiter, triées par priorité et par échéance, pour savoir par quoi commencer ce matin.", points: ["Priorité, échéance et responsable", "Filtre par département et par personne", "Retards signalés tout de suite"] },
            { id: "missions", label: "Missions", icon: "Target", text: "Les grands objectifs de l'entreprise, avec leur avancement, leurs tâches et leurs responsables.", points: ["Avancement calculé à partir des tâches", "Objectifs reliés aux projets", "Création et suivi selon le rôle"] },
            { id: "tasks", label: "Gestionnaire de tâches", icon: "SquareKanban", text: "Un tableau kanban pour toutes les tâches : à faire, en cours, en revue, terminé. On glisse, c'est enregistré.", points: ["Kanban par glisser-déposer", "Échéances, priorités et responsables", "Chaque changement inscrit au journal"] },
            { id: "projects", label: "Projets", icon: "ChartGantt", text: "Le planning des projets en diagramme de Gantt, avec le budget, les dépenses réelles et l'avancement prévu et réel.", points: ["Gantt avec l'échéance initiale quand la date glisse", "Dépenses réelles et prévision du coût final", "Retard sur le plan, et un motif pour chaque projet à risque ou en pause"] },
            { id: "team", label: "Charge de l'équipe", icon: "Gauge", text: "Qui est surchargé, qui est disponible et qui est en congé avec des tâches à confier, personne par personne.", points: ["Tâches ouvertes, en retard et à rendre dans la semaine", "Surchargé, disponible ou à réassigner", "Un clic ouvre les tâches de la personne"] },
            { id: "approvals", label: "Approbations", icon: "CheckCheck", text: "Les demandes à valider (achats, dépenses, congés…) avec leur montant, leur demandeur et leur décision.", points: ["Approuver ou refuser en un clic", "Montant, motif et demandeur", "Historique des décisions"] },
            { id: "calendar", label: "Calendrier", icon: "CalendarDays", text: "Échéances, réunions et événements en vue mois, semaine ou par personne. Un clic sur un jour crée un événement.", points: ["Vues mois, semaine et chronologie", "Création au clic sur un jour ou une heure", "Échéances des tâches et des projets"] },
            { id: "decisions", label: "Registre des décisions", icon: "Scale", text: "Les décisions de la direction, avec leur contexte, leur auteur et leur effet, pour ne plus refaire le même débat.", points: ["Contexte, options et décision retenue", "Statut et responsable", "Lien avec les projets et les risques"] },
            { id: "notifications", label: "Notifications", icon: "Bell", text: "Tout ce qui vous concerne : tâches assignées, approbations à faire, alertes et commentaires.", points: ["Classées par importance", "Marquer comme lu", "Lien direct vers l'élément concerné"] },
            { id: "collab", label: "Collaboration", icon: "MessagesSquare", text: "Les commentaires de l'équipe sur les clients, projets et incidents, au même endroit que les chiffres.", points: ["Fil de commentaires par élément", "Chacun modifie ses propres messages", "Fini les décisions perdues dans WhatsApp"] },
            { id: "audit", label: "Journal d'audit", icon: "ScrollText", text: "Chaque création, modification ou suppression est inscrite avec son auteur et sa date.", points: ["Qui a changé quoi, et quand", "Filtre par table, par personne et par date", "Le journal ne peut pas être modifié"] }
        ]
    },
    {
        slug: "intelligence", name: "Intelligence", tone: "violet", icon: "Brain",
        line: "Assistant, causes, prévisions et risques",
        title: "Comprendre pourquoi les chiffres bougent",
        intro: "Posez une question en français, cherchez la cause d'une baisse, regardez les prévisions et le radar des risques, sans tableur ni formule.",
        modules: [
            { id: "assistant", label: "Assistant IA", icon: "Bot", text: "Posez votre question en langage courant (« qu'est-ce qui a changé ce mois-ci ? ») et obtenez une réponse chiffrée avec sa source.", points: ["Questions en français", "Chaque réponse cite sa source", "Suggestions de questions utiles"] },
            { id: "detective", label: "Détective métier", icon: "ScanSearch", text: "Il parcourt les données à la recherche d'anomalies : commandes étranges, dates incohérentes, montants hors norme.", points: ["Anomalies classées par gravité", "Explication de chaque anomalie", "Lien vers la ligne concernée"] },
            { id: "network", label: "Graphe de réseau", icon: "Network", text: "Les liens entre clients, produits, projets et équipes, dessinés en réseau pour voir qui dépend de qui.", points: ["Réseau interactif", "Les éléments les plus connectés ressortent", "Clic pour ouvrir le détail"] },
            { id: "risk", label: "Radar des risques", icon: "Radar", text: "Les risques par catégorie (projet, fournisseur, financier, opérationnel…) avec leur niveau et leur tendance.", points: ["Score par catégorie", "Registre des risques et responsables", "Matrice probabilité × impact"] },
            { id: "rootcause", label: "Cause racine", icon: "GitBranch", text: "Quand un indicateur baisse, l'arbre des causes montre ce qui l'explique : région, produit, client ou équipe.", points: ["Décomposition pas à pas", "Contribution de chaque cause", "Comparaison avec la période précédente"] },
            { id: "forecast", label: "Prévisions et graphe des KPI", icon: "Telescope", text: "Les prochains mois prévus à partir de l'historique, et le graphe qui relie les indicateurs entre eux.", points: ["Prévision avec sa marge d'incertitude", "Liens entre indicateurs", "Mise à jour avec chaque saisie"] },
            { id: "profiles", label: "Profils cibles", icon: "Users", text: "Les profils de vos meilleurs clients, pour savoir qui viser et quoi leur proposer.", points: ["Segments de clients", "Valeur et fréquence d'achat", "Clients à relancer"] }
        ]
    },
    {
        slug: "simulation", name: "Simulation", tone: "coral", icon: "SlidersHorizontal",
        line: "Scénarios, crises et comparaison",
        title: "Essayer une décision avant de la prendre",
        intro: "Changez un prix, un volume ou un délai et voyez l'effet sur le chiffre d'affaires et la marge. Les vraies données ne bougent pas.",
        modules: [
            { id: "whatif", label: "Simulation et laboratoire de scénarios", icon: "SlidersHorizontal", text: "Déplacez les curseurs (prix, volume, remise, coûts) et lisez tout de suite l'effet sur les résultats.", points: ["Curseurs sur les leviers principaux", "Résultat recalculé à chaque mouvement", "Scénarios enregistrés et comparés"] },
            { id: "crisis", label: "Simulateur de crise", icon: "Flame", text: "Que se passe-t-il si un gros client part, si un fournisseur s'arrête ou si les délais doublent ? Testez avant que ça arrive.", points: ["Crises prêtes à jouer", "Effet sur le CA, la marge et les projets", "Plan de réponse proposé"] },
            { id: "sandbox", label: "Bac à sable métier", icon: "FlaskConical", text: "Une copie des données où l'on peut tout modifier sans risque, pour préparer un budget ou une réorganisation.", points: ["Modifications sans toucher aux vraies données", "Effets visibles sur tous les indicateurs", "Remise à zéro en un clic"] },
            { id: "timemachine", label: "Machine à remonter le temps", icon: "Clock", text: "Rejouez l'année jour après jour pour voir comment les chiffres en sont arrivés là.", points: ["Lecture, pause et vitesse", "Indicateurs à n'importe quelle date", "Les moments clés repérés"] },
            { id: "compare", label: "Studio de comparaison", icon: "Columns2", text: "Deux périodes, deux départements ou deux scénarios côte à côte, avec les écarts mis en évidence.", points: ["Comparaison côte à côte", "Écarts en valeur et en pourcentage", "Périodes et départements au choix"] }
        ]
    },
    {
        slug: "monde", name: "Monde", tone: "teal", icon: "Globe",
        line: "Jumeau numérique et carte",
        title: "L'entreprise en 3D et sur la carte",
        intro: "Le campus de l'entreprise en jumeau numérique 2D/3D, et vos clients et ventes sur la carte de la Tunisie et du monde.",
        modules: [
            { id: "twin", label: "Jumeau numérique 2D/3D", icon: "Cuboid", text: "Chaque département est un bâtiment : sa couleur suit les incidents critiques, sa hauteur les incidents et les tâches en retard. Les entrepôts montrent l'état de leur stock.", points: ["Vue 3D et vue 2D", "Entrepôts colorés selon leur stock", "Clic pour ouvrir le détail"] },
            { id: "geo", label: "Intelligence géographique", icon: "Map", text: "Le chiffre d'affaires par région et par ville, pour voir où l'entreprise gagne et où elle recule.", points: ["Carte des ventes par région", "Part du CA par ville", "Évolution par rapport à la période précédente"] }
        ]
    },
    {
        slug: "donnees", name: "Données", tone: "green", icon: "Database",
        line: "Saisie, explorateur, qualité et sources",
        title: "Vos données, propres et à jour",
        intro: "Saisissez et corrigez vos données table par table, explorez-les, contrôlez leur qualité et exportez ce dont vous avez besoin.",
        modules: [
            { id: "explorer", label: "Explorateur de données", icon: "Table", text: "Toutes les tables de l'entreprise, filtrables et triables, avec export en un clic.", points: ["Filtres, tri et recherche", "Export CSV", "31 tables reliées entre elles"] },
            { id: "doctor", label: "Docteur des données", icon: "Stethoscope", text: "Un contrôle de qualité : champs vides, doublons, liens cassés et valeurs incohérentes, avec la marche à suivre.", points: ["Note de qualité par table", "Problèmes listés avec leur correction", "Suivi dans le temps"] },
            { id: "sources", label: "Sources de données", icon: "Database", text: "D'où viennent les données, quand elles ont été mises à jour et comment les tables se relient.", points: ["État de chaque source", "Dernière mise à jour", "Carte des relations entre tables"] },
            { id: "datamgmt", label: "Gestion des données", icon: "Pencil", text: "Ajoutez, modifiez ou supprimez clients, produits, commandes, employés… avec des contrôles à chaque saisie.", points: ["Formulaires avec listes de valeurs", "Liens vérifiés (pas de commande sans client)", "Droits selon le rôle"] },
            { id: "transfer", label: "Import et export", icon: "FileSpreadsheet", text: "Chargez un fichier Excel ou CSV entier (clients, produits, tâches…) : chaque ligne est vérifiée avant d'être enregistrée. Exportez n'importe quelle table.", points: ["Modèle Excel avec une feuille d'aide", "Dates, nombres, valeurs et liens vérifiés ligne par ligne", "Tout ou rien : rien n'est enregistré s'il reste une erreur"] }
        ]
    },
    {
        slug: "systeme", name: "Système", tone: "slate", icon: "Settings",
        line: "Paramètres, utilisateurs et rôles",
        title: "Une équipe, trois rôles, des droits clairs",
        intro: "Chacun règle son affichage ; l'administrateur crée les comptes de l'équipe et choisit le rôle de chacun.",
        modules: [
            { id: "settings", label: "Paramètres et aide", icon: "Settings", text: "Thème clair ou sombre, couleur d'accent, densité et taille du texte, plus l'aide de chaque page.", points: ["Thème clair ou sombre", "Taille du texte de 85 à 125 %", "Aide et raccourcis clavier"] },
            { id: "users", label: "Utilisateurs et rôles", icon: "Shield", text: "L'administrateur ajoute ses collègues, choisit leur rôle, les relie à un employé et peut limiter un compte à son département.", points: ["Trois rôles aux droits clairs", "Espace par département, vérifié par le serveur", "Rappels par e-mail des tâches et des validations"] }
        ]
    }
];

export const MODULE_COUNT = SPACES.reduce((n, s) => n + s.modules.length, 0);

export interface Solution { slug: string; name: string; icon: string; tone: Tone; line: string; title: string; intro: string; needs: Array<[string, string]>; modules: string[] }

export const SOLUTIONS: Solution[] = [
    {
        slug: "direction", name: "Direction générale", icon: "Briefcase", tone: "gold", line: "Piloter l'entreprise chaque semaine",
        title: "Pour le dirigeant qui veut savoir où en est l'entreprise",
        intro: "Un seul écran pour les chiffres, les risques et les décisions, au lieu de dix fichiers et autant de messages.",
        needs: [["Savoir où on en est", "Le centre de commande et la note de santé, à jour, sur la période choisie."], ["Réagir vite", "La salle de crise réunit incidents, alertes et actions."], ["Garder la trace", "Le registre des décisions dit qui a décidé quoi, et pourquoi."]],
        modules: ["command", "warroom", "synthesis", "decisions", "risk"]
    },
    {
        slug: "finance", name: "Finance et gestion", icon: "Landmark", tone: "green", line: "Revenus, marge et dépenses",
        title: "Pour le responsable financier et le contrôle de gestion",
        intro: "Revenus, marges, dépenses et encaissements suivis mois par mois, avec des scénarios pour préparer le budget.",
        needs: [["Suivre la marge", "Le terminal financier détaille revenus, coûts et marge."], ["Expliquer un écart", "La cause racine décompose chaque baisse par région, produit ou client."], ["Préparer le budget", "Le bac à sable et les scénarios testent les hypothèses sans risque."]],
        modules: ["terminal", "cash", "rootcause", "whatif", "sandbox", "approvals"]
    },
    {
        slug: "operations", name: "Opérations et projets", icon: "ChartGantt", tone: "blue", line: "Tâches, projets et échéances",
        title: "Pour les chefs de projet et responsables d'équipe",
        intro: "Tâches, projets, calendrier et approbations partagés par toute l'équipe, avec les retards signalés tout de suite.",
        needs: [["Organiser le travail", "Le kanban des tâches et la file des missions disent quoi faire en premier."], ["Tenir les délais", "Le Gantt des projets et le calendrier montrent les échéances."], ["Valider sans attendre", "Les approbations se décident en un clic, avec leur historique."]],
        modules: ["tasks", "projects", "team", "calendar", "queue", "approvals"]
    },
    {
        slug: "commercial", name: "Ventes et clients", icon: "Store", tone: "violet", line: "Clients, régions et prévisions",
        title: "Pour le directeur commercial et son équipe",
        intro: "Les ventes par région, les meilleurs clients, les prévisions et les clients à relancer, au même endroit.",
        needs: [["Voir où l'on vend", "La carte montre le chiffre d'affaires par région et par ville."], ["Cibler les bons clients", "Les profils cibles et le graphe de réseau révèlent les meilleurs comptes."], ["Anticiper", "Les prévisions annoncent les prochains mois à partir de l'historique."]],
        modules: ["geo", "profiles", "forecast", "network", "assistant"]
    }
];

export const findModule = (id: string): { m: Module; s: Space } | undefined => {
    for (const s of SPACES) { const m = s.modules.find(x => x.id === id); if (m) { return { m, s }; } }
    return undefined;
};

export interface GuideStep { title: string; text: string; shot?: string }
export interface GuideArticle { slug: string; title: string; icon: string; tone: Tone; minutes: number; summary: string; steps: GuideStep[] }

export const GUIDE: GuideArticle[] = [
    {
        slug: "creer-votre-espace", title: "Créer l'espace de votre entreprise", icon: "Rocket", tone: "gold", minutes: 3,
        summary: "Choisir une formule, remplir le formulaire, payer et entrer dans votre espace.",
        steps: [
            { title: "Choisissez une formule", text: "Sur la page Tarifs, comparez Essentiel, Standard et Pro, puis cliquez sur « Choisir ». Toutes les formules donnent accès aux 38 pages ; seul le nombre de comptes change." },
            { title: "Décrivez votre entreprise", text: "Nom de l'entreprise, secteur, taille et devise (le dinar tunisien par défaut). Puis votre nom, votre e-mail et un mot de passe : vous serez l'administrateur de l'espace." },
            { title: "Réglez par carte", text: "Le paiement est aujourd'hui en mode test : utilisez la carte 4242 4242 4242 4242, une date future et n'importe quel code. Aucune somme n'est prélevée." },
            { title: "Entrez dans votre espace", text: "Une fois le paiement accepté, votre espace est créé et vous êtes connecté. Il est vide : le guide « Démarrer » vous indique quoi saisir en premier.", shot: "command" }
        ]
    },
    {
        slug: "saisir-vos-donnees", title: "Saisir vos premières données", icon: "Pencil", tone: "green", minutes: 5,
        summary: "Départements, employés, clients, produits puis commandes : l'ordre qui évite les erreurs.",
        steps: [
            { title: "Commencez par les départements", text: "Dans Données › Gestion des données, ouvrez la table Départements et ajoutez-les. Les employés, projets et dépenses s'y rattachent ensuite.", shot: "datamgmt" },
            { title: "Ajoutez employés, clients et produits", text: "Les listes de valeurs (statut, catégorie, région…) sont proposées dans chaque formulaire. Un lien vers une ligne qui n'existe pas est refusé." },
            { title: "Enregistrez les commandes et paiements", text: "Une commande pointe vers un client et un produit déjà saisis. Les indicateurs du centre de commande se mettent à jour à chaque enregistrement." },
            { title: "Ou importez un fichier Excel", text: "Dans Données › Import et export, téléchargez le modèle de la table, remplissez-le puis déposez-le. Chaque ligne est vérifiée, et rien n'est enregistré tant qu'il reste une erreur.", shot: "transfer" },
            { title: "Contrôlez la qualité", text: "Le docteur des données signale champs vides, doublons et liens cassés, avec la correction à faire.", shot: "doctor" }
        ]
    },
    {
        slug: "inviter-votre-equipe", title: "Inviter votre équipe et choisir les rôles", icon: "Users", tone: "slate", minutes: 3,
        summary: "Créer les comptes de vos collègues et donner à chacun le bon rôle.",
        steps: [
            { title: "Ouvrez Utilisateurs et rôles", text: "Dans Système › Utilisateurs et rôles (réservé à l'administrateur), cliquez sur « Ajouter ».", shot: "users" },
            { title: "Choisissez le rôle", text: "Analyste : opérations (tâches, calendrier, approbations, décisions, commentaires, alertes). Responsable : en plus clients, fournisseurs, produits, projets, commandes, paiements, dépenses et risques. Administrateur : en plus employés, départements et comptes." },
            { title: "Reliez chaque compte à un employé", text: "Choisissez l'employé dans le formulaire : la personne reçoit chaque matin le rappel de ses tâches et de ses validations. Cochez « Ne voit que son département » pour lui ouvrir un espace limité à son service." },
            { title: "Transmettez l'accès", text: "Donnez à votre collègue son e-mail et son mot de passe. Le nombre de comptes dépend de la formule : 5, 15 ou illimité." }
        ]
    },
    {
        slug: "lire-le-centre-de-commande", title: "Lire le centre de commande", icon: "LayoutDashboard", tone: "gold", minutes: 4,
        summary: "Période, département, indicateurs clés et note de santé : ce que dit chaque bloc.",
        steps: [
            { title: "Choisissez la période et le département", text: "En haut à droite : 3 mois, 6 mois, 12 mois ou 2 ans, et un département ou toute l'entreprise. Toutes les pages suivent ce choix.", shot: "command" },
            { title: "Lisez les indicateurs clés", text: "CA, marge brute, commandes et panier moyen, chacun avec son évolution par rapport à la période précédente (en vert ou en rouge)." },
            { title: "Regardez la santé de l'entreprise", text: "La note sur 100 combine ventes, incidents, alertes, projets et qualité des données. Le détail s'ouvre d'un clic." },
            { title: "Rangez le tableau à votre goût", text: "« Personnaliser » permet de déplacer, agrandir ou masquer les blocs. Votre disposition est gardée sur votre compte." }
        ]
    },
    {
        slug: "suivre-taches-et-projets", title: "Suivre les tâches et les projets", icon: "SquareKanban", tone: "blue", minutes: 4,
        summary: "Le kanban, le Gantt et le calendrier pour faire avancer le travail.",
        steps: [
            { title: "Créez et déplacez les tâches", text: "Dans le gestionnaire de tâches, ajoutez une tâche puis glissez-la d'une colonne à l'autre. Chaque déplacement est enregistré et journalisé.", shot: "tasks" },
            { title: "Planifiez les projets", text: "La page Projets montre le Gantt, le budget et l'avancement. Les tâches en retard ressortent en rouge.", shot: "projects" },
            { title: "Utilisez le calendrier", text: "Un clic sur un jour (ou une heure en vue semaine) ouvre le formulaire de création à cette date.", shot: "calendar" }
        ]
    },
    {
        slug: "simuler-un-scenario", title: "Simuler un scénario", icon: "SlidersHorizontal", tone: "coral", minutes: 3,
        summary: "Tester une hausse de prix ou une crise sans toucher aux vraies données.",
        steps: [
            { title: "Ouvrez le laboratoire de scénarios", text: "Dans Simulation, déplacez les curseurs : prix, volume, remise, coûts. Le résultat est recalculé à chaque mouvement.", shot: "whatif" },
            { title: "Jouez une crise", text: "Le simulateur de crise montre l'effet du départ d'un gros client ou d'un retard fournisseur, avec un plan de réponse.", shot: "crisis" },
            { title: "Comparez", text: "Le studio de comparaison place deux scénarios ou deux périodes côte à côte, écarts en évidence." }
        ]
    }
];

export const HOME_FAQ: Array<[string, string]> = [
    ["Y a-t-il un essai gratuit ?", "Non. Les trois formules sont payantes, au mois. Pour voir l'application avant de payer, ouvrez l'espace de démonstration : il est rempli avec les données d'une entreprise fictive."],
    ["Mes données sont-elles visibles par d'autres entreprises ?", "Non. Chaque entreprise a son propre espace, et la base de données refuse toute ligne qui pointerait vers une autre entreprise. L'équipe Mission Control ne voit que des nombres de comptes, jamais votre contenu."],
    ["Toutes les fonctions sont-elles dans chaque formule ?", "Oui. Les 38 pages et les 7 espaces sont dans les trois formules. Ce qui change : le nombre de comptes et le niveau d'assistance."],
    ["L'application envoie-t-elle des e-mails ?", "Oui : un e-mail de bienvenue à chaque nouveau compte, un rappel le matin pour les tâches à rendre ou en retard et les validations en attente, un message au responsable du département après 3 jours de retard, et un résumé chaque lundi. Chacun peut couper ses rappels dans Paramètres."],
    ["Un employé peut-il voir seulement son département ?", "Oui. L'administrateur coche « Ne voit que son département » : le serveur ne lui envoie que les données de son service et refuse toute modification ailleurs. Un administrateur voit toujours toute l'entreprise."],
    ["Puis-je commencer avec un espace vide ?", "Oui, c'est le cas de toute nouvelle entreprise. Le guide « Démarrer » indique quoi saisir en premier, et chaque page s'affiche même sans données."],
    ["Le paiement est-il réel ?", "Pas encore : le paiement fonctionne en mode test. Utilisez la carte de test 4242 4242 4242 4242 ; aucune somme n'est prélevée."],
    ["Dans quelles devises puis-je travailler ?", "Le dinar tunisien par défaut, ou l'euro, le dollar, le dirham marocain et le dinar algérien, choisis à l'inscription."]
];

export const PRICING_FAQ: Array<[string, string]> = [
    ["Puis-je changer de formule ?", "Oui. Écrivez-nous depuis la page Contact : l'équipe change votre formule, et vos données restent en place."],
    ["Que se passe-t-il si j'ai besoin de plus de comptes ?", "Passez à la formule supérieure : Standard ouvre 15 comptes, Pro un nombre illimité."],
    ["Comment se passe le paiement ?", "Par carte, à l'inscription, pour un mois. Les prix sont affichés en dinars tunisiens."],
    ["Le paiement est-il réel ?", "Pas encore : il fonctionne en mode test avec la carte 4242 4242 4242 4242. Aucune somme n'est prélevée."]
];

/** Rows of the plan comparison table: label, then the value for Essentiel, Standard and Pro. */
export const COMPARE: Array<[string, string, string, string]> = [
    ["Comptes utilisateurs", "5", "15", "Illimités"],
    ["Les 38 pages et les 7 espaces", "✓", "✓", "✓"],
    ["Import et export Excel ou CSV", "✓", "✓", "✓"],
    ["Rappels par e-mail et résumé du lundi", "✓", "✓", "✓"],
    ["Espaces par département", "✓", "✓", "✓"],
    ["Rôles et droits (analyste, responsable, administrateur)", "✓", "✓", "✓"],
    ["Journal d'audit", "✓", "✓", "✓"],
    ["Thèmes clair et sombre", "✓", "✓", "✓"],
    ["Guide de démarrage", "✓", "✓", "✓"],
    ["Assistance", "E-mail", "E-mail", "Prioritaire"],
    ["Accompagnement au démarrage", "—", "—", "✓"]
];
