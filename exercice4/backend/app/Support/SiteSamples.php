<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * The public site's first content, inserted once by the migration that creates its tables:
 * - partners and client references are EXAMPLES (is_sample = true, shown with an "Exemple" badge) until the team
 *   replaces them from the back office: Mission Control has no real clients or partners to show yet;
 * - five blog articles written by the team about the product and about steering a small company.
 * Logos and covers are drawn here as SVG and stored in site_media like any uploaded image.
 */
final class SiteSamples
{
    /** Brand inks, one per space (same order as the site's spaces). */
    private const INKS = ['#B07A06', '#2563EB', '#7C5CE0', '#E2583E', '#0E9F8E', '#16A34A', '#475569'];

    public static function seed(): void
    {
        if (DB::table('site_posts')->exists() || DB::table('site_partners')->exists() || DB::table('site_clients')->exists()) {
            return;
        }
        $now = now();

        $partners = [
            ['Atlas Intégration', 'Intégrateur', 'Installe Mission Control, reprend vos fichiers Excel et forme vos équipes sur place.', 'AI', 1],
            ['Cloud Carthage', 'Hébergement', 'Héberge votre espace en Tunisie, avec sauvegardes quotidiennes et supervision.', 'CC', 4],
            ['Cabinet Hannibal Conseil', 'Expert-comptable', 'Relie vos chiffres comptables aux tableaux de bord et prépare vos revues mensuelles.', 'HC', 0],
            ['Académie Pilotage', 'Formation', 'Ateliers d\'une journée pour les managers : lire les indicateurs, conduire une revue hebdomadaire.', 'AP', 2],
            ['PayMed', 'Paiement', 'Paiement par carte et virement pour les formules Mission Control.', 'PM', 3],
        ];
        foreach ($partners as $i => [$name, $kind, $description, $initials, $ink]) {
            DB::table('site_partners')->insert([
                'name' => $name, 'kind' => $kind, 'description' => $description, 'url' => null,
                'logo_id' => self::media("logo-{$initials}.svg", self::logo($initials, $name, self::INKS[$ink])),
                'is_sample' => true, 'visible' => true, 'position' => $i, 'created_at' => $now, 'updated_at' => $now,
            ]);
        }

        $clients = [
            ['Huilerie Ben Salem', 'Agroalimentaire', 'Sfax', 'Suit chaque semaine les commandes export, les stocks d\'huile et les incidents de production, par site.', 'Centre de commande, Terminal financier, Radar des risques', 'HB', 0],
            ['Clinique Les Oliviers', 'Santé', 'Sousse', 'Coordonne les projets d\'équipement, les approbations d\'achats et les incidents entre trois services.', 'Projets, Approbations, Journal d\'audit', 'CO', 4],
            ['Medina Textiles', 'Textile', 'Monastir', 'Compare les ateliers, simule l\'effet d\'une hausse des matières et prépare la revue de direction.', 'Simulation, Studio de comparaison, Synthèse', 'MT', 3],
            ['TransCap Logistique', 'Transport et logistique', 'Radès', 'Voit ses tournées et ses clients sur la carte et repère les retards avant les réclamations.', 'Intelligence géographique, Alertes, Missions', 'TL', 1],
            ['Carthage Bâtiment', 'Construction', 'Tunis', 'Pilote ses chantiers comme des projets, avec budget, avancement et décisions tracées.', 'Projets, Registre des décisions, Calendrier', 'CB', 6],
            ['Djerba Hôtels', 'Hôtellerie', 'Djerba', 'Rassemble ventes, dépenses et satisfaction des clients de deux hôtels dans un même espace.', 'Centre de commande, Assistant IA, Récit des données', 'DH', 2],
        ];
        foreach ($clients as $i => [$name, $sector, $city, $story, $modules, $initials, $ink]) {
            DB::table('site_clients')->insert([
                'name' => $name, 'sector' => $sector, 'city' => $city, 'story' => $story, 'modules' => $modules, 'url' => null,
                'logo_id' => self::media("logo-{$initials}.svg", self::logo($initials, $name, self::INKS[$ink])),
                'is_sample' => true, 'visible' => true, 'position' => $i, 'created_at' => $now, 'updated_at' => $now,
            ]);
        }

        foreach (self::posts() as $i => $post) {
            DB::table('site_posts')->insert($post + [
                'author' => 'Équipe Mission Control',
                'cover_id' => self::media("couverture-{$post['slug']}.svg", self::cover($i)),
                'status' => 'publié',
                'published_at' => $now->copy()->subDays(4 * (4 - $i))->setTime(9, 0),
                'created_at' => $now, 'updated_at' => $now,
            ]);
        }
    }

    private static function media(string $name, string $svg): int
    {
        return DB::table('site_media')->insertGetId([
            'name' => $name, 'mime' => 'image/svg+xml', 'size' => strlen($svg), 'data' => $svg,
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    /** A square monogram logo in one ink. */
    private static function logo(string $initials, string $name, string $ink): string
    {
        $label = htmlspecialchars($name, ENT_XML1);

        return <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="{$label}"><rect width="120" height="120" rx="26" fill="{$ink}"/><circle cx="92" cy="28" r="34" fill="#fff" fill-opacity=".14"/><circle cx="20" cy="104" r="30" fill="#000" fill-opacity=".10"/><text x="60" y="74" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="44" font-weight="700" fill="#fff" letter-spacing="1">{$initials}</text></svg>
SVG;
    }

    /** An abstract gradient cover (1200 x 630) in the site's colours, a different arrangement for each article. */
    private static function cover(int $i): string
    {
        $pairs = [['#F5B731', '#E2583E'], ['#2563EB', '#7C5CE0'], ['#0E9F8E', '#2563EB'], ['#7C5CE0', '#E2583E'], ['#B07A06', '#0E9F8E']];
        [$a, $b] = $pairs[$i % count($pairs)];
        $bars = '';
        foreach ([0.42, 0.62, 0.5, 0.78, 0.66, 0.9] as $k => $h) {
            $x = 640 + $k * 78;
            $height = (int) round(300 * $h);
            $y = 520 - $height;
            $bars .= "<rect x=\"{$x}\" y=\"{$y}\" width=\"52\" height=\"{$height}\" rx=\"10\" fill=\"#fff\" fill-opacity=\"".(0.55 + $k * 0.07).'"/>';
        }

        return <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{$a}"/><stop offset="1" stop-color="{$b}"/></linearGradient><radialGradient id="r" cx=".2" cy=".2" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="1200" height="630" fill="url(#g)"/><rect width="1200" height="630" fill="url(#r)"/><circle cx="250" cy="330" r="150" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="22"/><path d="M250 180 A150 150 0 0 1 400 330" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round"/><circle cx="400" cy="330" r="18" fill="#fff"/>{$bars}<rect x="620" y="530" width="500" height="6" rx="3" fill="#fff" fill-opacity=".6"/></svg>
SVG;
    }

    /**
     * @return list<array{slug: string, title: string, category: string, excerpt: string, body: string}>
     */
    private static function posts(): array
    {
        return [
            [
                'slug' => 'piloter-une-pme-avec-un-seul-tableau-de-bord',
                'title' => 'Piloter une PME avec un seul tableau de bord : par où commencer ?',
                'category' => 'Méthode',
                'excerpt' => 'Ventes dans un fichier, projets dans un autre, alertes sur WhatsApp : voici comment rassembler l\'essentiel en un seul endroit, sans tout changer d\'un coup.',
                'body' => <<<'TXT'
Dans beaucoup de PME, l'information existe mais elle est dispersée : les ventes dans un fichier Excel, les projets dans un autre, les incidents dans un groupe WhatsApp et les décisions dans la mémoire de chacun. Le dirigeant passe alors plus de temps à rassembler les chiffres qu'à décider.

## Commencer par trois questions

Avant de choisir un outil, écrivez les trois questions que vous vous posez chaque lundi matin. Par exemple :

- Où en sont nos ventes par rapport au mois dernier ?
- Quels projets ou quelles commandes sont en retard ?
- Quels risques ou incidents demandent une décision cette semaine ?

Ces trois questions deviennent la première page de votre tableau de bord. Tout le reste peut attendre.

## Saisir le minimum, mais proprement

Un tableau de bord ne vaut que par ses données. Commencez par les tables qui répondent à vos questions : départements, employés, clients, produits et commandes. Dans Mission Control, le guide « Démarrer » propose cet ordre, et chaque page fonctionne même vide.

## Installer un rituel

Le tableau de bord n'est utile que s'il est regardé. Fixez un rendez-vous hebdomadaire de trente minutes : on ouvre le centre de commande, on passe les alertes, on décide, et chaque décision est inscrite au registre avec son responsable.

## Élargir ensuite

Quand le rituel tient, ajoutez les projets, les risques puis les simulations. Vous construisez ainsi votre poste de pilotage pas à pas, sans projet informatique de six mois.
TXT,
            ],
            [
                'slug' => 'huit-indicateurs-a-suivre-chaque-semaine',
                'title' => 'Les 8 indicateurs qu\'un dirigeant de PME devrait suivre chaque semaine',
                'category' => 'Indicateurs',
                'excerpt' => 'Chiffre d\'affaires, marge, panier moyen, retards, incidents ouverts… Huit chiffres simples qui disent l\'essentiel sur la santé de l\'entreprise.',
                'body' => <<<'TXT'
Trop d'indicateurs tuent l'indicateur. Voici huit chiffres simples, à regarder chaque semaine, qui couvrent l'essentiel de la santé d'une PME.

## Les ventes

- **Chiffre d'affaires** de la période, comparé à la période précédente.
- **Marge brute** en pourcentage : vendre plus ne sert à rien si chaque vente rapporte moins.
- **Panier moyen** : il montre si vos clients achètent plus ou moins à chaque commande.

## L'exécution

- **Commandes en retard** : celles dont la livraison dépasse la date promise.
- **Tâches bloquées** dans vos projets, avec leur responsable.

## Les risques

- **Incidents ouverts**, et parmi eux les critiques.
- **Alertes non traitées** depuis plus de sept jours.

## L'argent qui rentre

- **Paiements en retard** de vos clients, en montant.

Dans Mission Control, ces chiffres sont calculés pour la période et le département choisis, et chacun s'ouvre sur le détail : la commande, le client ou le projet concerné.
TXT,
            ],
            [
                'slug' => 'roles-et-droits-qui-doit-voir-quoi',
                'title' => 'Rôles et droits : qui doit voir quoi dans votre entreprise ?',
                'category' => 'Organisation',
                'excerpt' => 'Tout le monde voit les mêmes chiffres, mais chacun ne modifie que ce qui le concerne. Trois rôles suffisent dans la plupart des PME.',
                'body' => <<<'TXT'
Un outil partagé pose vite la question des droits : qui peut modifier un client, valider une dépense ou supprimer un compte ? La réponse la plus simple est souvent la meilleure.

## Tout le monde voit, chacun modifie ce qui le concerne

Dans Mission Control, chaque compte voit les mêmes chiffres : c'est ce qui permet de parler de la même réalité en réunion. Les droits portent sur les modifications.

- **Analyste** : suit les opérations, crée et met à jour les tâches, les rendez-vous, les approbations, les commentaires et les incidents.
- **Responsable** : gère en plus les clients, les fournisseurs, les produits, les projets, les commandes, les paiements et les risques.
- **Administrateur** : gère en plus les employés, les départements et les comptes de l'équipe.

## Le serveur vérifie, pas seulement l'écran

Masquer un bouton ne suffit pas. Chaque action est vérifiée par le serveur, et toute création, modification ou suppression est inscrite au journal d'audit avec son auteur et sa date.

## Un espace par entreprise

Enfin, chaque entreprise a son propre espace. Aucune ligne ne peut pointer vers les données d'une autre entreprise : la base de données le refuse.
TXT,
            ],
            [
                'slug' => 'simuler-avant-de-decider',
                'title' => 'Simuler avant de décider : la méthode des scénarios « et si »',
                'category' => 'Décision',
                'excerpt' => 'Et si les prix des matières montaient de 10 % ? Et si un client important partait ? Tester un scénario prend quelques minutes et évite bien des surprises.',
                'body' => <<<'TXT'
Les décisions importantes se prennent souvent à l'instinct, faute de temps pour chiffrer les conséquences. Les scénarios « et si » permettent de tester une hypothèse sur vos vrais chiffres avant de vous engager.

## Une hypothèse à la fois

Changez un seul paramètre : une hausse de prix, une baisse de volume, un retard de livraison. Le laboratoire de scénarios recalcule le chiffre d'affaires, la marge et les indicateurs touchés, et montre l'écart avec la situation actuelle.

## Comparer côte à côte

Le studio de comparaison place deux périodes, deux départements ou deux scénarios l'un à côté de l'autre. On voit tout de suite ce qui change et de combien.

## Se préparer aux crises

Le simulateur de crise rejoue un choc (fournisseur défaillant, panne, pic de réclamations) et montre ce qu'il coûterait. Le bac à sable permet d'essayer librement, sans toucher aux vraies données.

## Garder la trace

Une fois la décision prise, inscrivez-la au registre des décisions avec son scénario. Dans six mois, vous saurez pourquoi elle a été prise.
TXT,
            ],
            [
                'slug' => 'nouveautes-inscription-en-ligne-et-trois-formules',
                'title' => 'Nouveautés : inscription en ligne, trois formules et un espace par entreprise',
                'category' => 'Produit',
                'excerpt' => 'Mission Control accueille désormais plusieurs entreprises : chacune crée son espace en ligne, choisit sa formule et invite son équipe.',
                'body' => <<<'TXT'
Mission Control était jusqu'ici l'outil d'une seule entreprise. Il accueille désormais autant d'entreprises que nécessaire, chacune dans son propre espace.

## Créer son espace en quelques minutes

Depuis la page des tarifs, choisissez une formule, indiquez le nom de votre entreprise, votre e-mail et votre mot de passe, puis payez par carte. Votre espace s'ouvre aussitôt, vide, avec un guide « Démarrer » qui indique quoi saisir en premier.

## Trois formules

- **Essentiel** : 79 TND par mois, 5 comptes.
- **Standard** : 149 TND par mois, 15 comptes.
- **Pro** : 390 TND par mois, comptes illimités et accompagnement.

Toutes les formules ouvrent les 35 pages de l'application. Le paiement fonctionne pour l'instant en mode test : aucune somme réelle n'est prélevée.

## Des données séparées

Chaque entreprise a ses propres données, ses comptes et ses droits. L'équipe Mission Control ne voit que le nombre de comptes et de lignes, jamais le contenu.
TXT,
            ],
        ];
    }
}
