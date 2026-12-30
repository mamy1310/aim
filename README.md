# AIm

Plateforme d'apprentissage à l'IA : des cours gratuits par niveaux, et une newsletter quotidienne
payante qui résume l'actualité IA.

Stack : Next.js 16 (App Router) · React 19 · TypeScript strict · MUI v9 · Prisma + PostgreSQL ·
Auth.js v5 · Stripe · Resend · DeepSeek · next-intl · Vitest + Playwright.

## Prérequis

- Node 24 LTS (version fixée dans `package.json`, la même pour la CI et Vercel)
- pnpm 12.10 ou plus récent
- Docker et Docker Compose

## Démarrage local

```bash
cp .env.example .env
pnpm install
docker compose up -d db stripe-mock
pnpm db:deploy
pnpm db:seed
pnpm dev
```

L'application démarre sur http://localhost:3000 sans aucune clé d'API réelle. Comptes du seed :
`admin@aim.local` et `etudiant@aim.local` (déjà abonné à La Quotidienne), mot de passe `motdepasse1`.

### Services simulés

`pnpm dev` lance aussi un simulateur sur http://localhost:4010 (dossier `mocks/`). L'application
appelle les vrais SDK ; seules les adresses changent, dans `.env.development`, que Next.js ne lit
jamais pour un build de production.

| Service        | Simulation                                                                 |
| -------------- | -------------------------------------------------------------------------- |
| Stripe         | API validée par stripe-mock, pages de paiement et portail, webhooks signés |
| Resend         | boîte de réception : chaque e-mail envoyé se lit sur la page d'accueil     |
| DeepSeek       | réponse JSON préparée pour chaque article de démonstration                 |
| Flux RSS       | articles fictifs, renouvelés chaque jour                                   |
| GitHub Actions | un bouton par tâche planifiée                                              |
| Google OAuth   | désactivé tant que `GOOGLE_CLIENT_ID` est vide                             |

### Dérouler une démonstration

1. `pnpm db:reset` pour repartir d'une base propre (demande confirmation, efface la base locale).
2. Apprenant : créer un compte, ouvrir l'e-mail de confirmation dans le simulateur, suivre un cours,
   passer le quiz, afficher le badge.
3. Abonnement : page La Quotidienne, « M'abonner », « Payer 2,99 € ». L'abonnement est actif
   aussitôt et un e-mail de bienvenue arrive dans le simulateur. Le portail permet de faire échouer
   un prélèvement ou de résilier.
4. Newsletter : dans le simulateur, lancer `newsletter-fetch`, `newsletter-summarize` puis
   `newsletter-build`. Un e-mail « Brouillon de newsletter à valider » par niveau mène à l'éditeur :
   relire, « Valider et envoyer », puis lire l'édition dans la boîte de réception.
5. Envoi automatique : démarrer avec `AUTO_SEND_DELAY_HOURS=0 pnpm dev`, puis lancer
   `newsletter-autosend` après `newsletter-build`.

Un seul résumé par niveau est produit par jour (UTC) : pour rejouer l'étape 4 le même jour, relancer
`pnpm db:reset`.

### Tests

Les tests d'intégration utilisent une base jetable séparée, démarrée par `pnpm test:integration`.
Les tests de bout en bout tournent sur un build de production avec `stripe-mock`, sans simulateur,
et écrivent dans la base locale.

## Commandes

| Commande                              | Rôle                                                                   |
| ------------------------------------- | ---------------------------------------------------------------------- |
| `pnpm dev`                            | serveur de développement et services simulés                           |
| `pnpm mocks`                          | services simulés seuls                                                 |
| `pnpm build` / `pnpm start`           | build et serveur de production                                         |
| `pnpm lint` / `pnpm lint:fix`         | ESLint                                                                 |
| `pnpm typecheck`                      | `tsc --noEmit`                                                         |
| `pnpm format` / `pnpm format:check`   | Prettier                                                               |
| `pnpm test` / `pnpm test:watch`       | tests unitaires (Vitest)                                               |
| `pnpm test:integration`               | tests d'intégration (démarre la base de test, applique les migrations) |
| `pnpm test:coverage`                  | tests unitaires et d'intégration avec couverture (base de test lancée) |
| `pnpm test:e2e` / `pnpm test:e2e:ui`  | tests end to end (Playwright)                                          |
| `pnpm db:migrate` / `pnpm db:deploy`  | migrations Prisma                                                      |
| `pnpm db:generate` / `pnpm db:studio` | client Prisma et Prisma Studio                                         |
| `pnpm db:seed` / `pnpm db:test:seed`  | données de départ                                                      |
| `pnpm db:reset`                       | remet la base locale à zéro, avec confirmation                         |
| `pnpm verify`                         | lint + typecheck + tests unitaires + build                             |

## Structure

```
app/          routes App Router : (marketing), (auth), (app), (admin), api
lib/          logique métier testable : db, ai, courses, newsletter, auth, stripe
mocks/        simulateur local des services externes
prisma/       schéma, migrations, seed
messages/     traductions next-intl (fr)
tests/        unit, integration, e2e
.github/      CI et workflows cron
```

## Environnements

| Fichier                  | Versionné | Rôle                                                                 |
| ------------------------ | --------- | -------------------------------------------------------------------- |
| `.env.example`           | oui       | modèle local à copier vers `.env`, valeurs factices                  |
| `.env`                   | non       | socle local, lu aussi par Prisma, le seed et Playwright              |
| `.env.development`       | oui       | branche le simulateur, pour `pnpm dev` seulement, valeurs factices   |
| `.env.test`              | oui       | tests d'intégration, valeurs factices                                |
| `.env.development.local` | non       | vraies clés pour `pnpm dev` seulement, par exemple celle de DeepSeek |

Un fichier versionné ne contient jamais de vrai secret. En préproduction et en production, les
variables se renseignent dans Vercel.

## Déploiement

Le déploiement demande des comptes tiers ; le développement, lui, n'en demande aucun.

### 1. Bases de données Supabase

Créer deux projets, `aim-preview` et `aim-prod`, et noter le mot de passe généré à la création
(il n'est plus consultable ensuite). Pour chaque projet, relever les deux chaînes de connexion :

- `DATABASE_URL` : le pooler en mode transaction, port 6543, avec `?pgbouncer=true`
- `DIRECT_URL` : le même pooler en mode session, port 5432, utilisé par les migrations. Ne pas
  prendre la connexion directe `db.<ref>.supabase.co` : elle est en IPv6 par défaut, injoignable
  depuis un réseau IPv4 comme celui des builds Vercel

### 2. Stripe

Créer un compte, rester en mode test, puis créer le produit « Newsletter AIm » avec un prix
récurrent mensuel de 2,99 euros. Relever `STRIPE_SECRET_KEY`,
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` et `STRIPE_PRICE_ID`. Créer ensuite l'endpoint de webhook
vers `https://<domaine>/api/stripe/webhook` en s'abonnant à `checkout.session.completed`,
`customer.subscription.created`, `customer.subscription.updated`,
`customer.subscription.deleted`, `invoice.payment_failed` et `invoice.payment_succeeded`, puis
relever `STRIPE_WEBHOOK_SECRET`. Choisir le format Snapshot : l'application ne lit pas les événements
Thin. Enregistrer une fois les réglages du portail client. La renonciation au droit de rétractation se
coche sur le site, avant la redirection vers Stripe, et sa date est gardée dans les métadonnées de
l'abonnement. Activer Stripe Tax si la facturation avec TVA est souhaitée.
En production, ne pas définir `STRIPE_API_BASE` : cette variable ne sert qu'à viser stripe-mock.

### 3. Resend

Créer un compte, vérifier le domaine d'envoi, relever `RESEND_API_KEY`, puis définir `EMAIL_FROM`
et `ADMIN_NOTIFICATION_EMAIL`. Le domaine d'envoi ne reçoit rien : les réponses vont à `REPLY_TO`
(`lib/email/send.ts`), l'adresse de contact des mentions légales.

### 4. DeepSeek

Créer un compte, relever `DEEPSEEK_API_KEY` et créditer quelques dollars. Laisser
`AI_SUMMARIZATION_ENABLED=false` jusqu'à ce que le reste du pipeline soit validé en production.

### 5. Vercel

Créer le projet à partir du dépôt, plan Hobby suffisant. Renseigner toutes les variables de
`.env.example`, sauf `STRIPE_API_BASE`, `RESEND_BASE_URL`, `RSS_BASE_URL` et `MOCKS_URL`, réservées
au local, et avec de vraies valeurs à la place des factices. Vercel lance le script `vercel-build` :
il génère le client Prisma, applique les migrations à la base de `DIRECT_URL`, puis construit
l'application. Donner aux previews une autre base que celle de production.
Activer « Wait for Checks » pour que Vercel attende la CI. Brancher le domaine.

### 6. Crons GitHub Actions

Les cinq workflows `.github/workflows/cron-*.yml` appellent les endpoints `/api/cron/*`. Ajouter
les secrets de dépôt `APP_URL` (URL de production, sans barre oblique finale) et `CRON_SECRET`
(valeur identique à la variable d'environnement Vercel). Déclencher chaque workflow une fois à la
main via `workflow_dispatch` avant de compter sur les horaires.

| Workflow                    | Horaire UTC    | Endpoint                         |
| --------------------------- | -------------- | -------------------------------- |
| `cron-newsletter-fetch`     | 5 h            | `/api/cron/newsletter-fetch`     |
| `cron-newsletter-summarize` | 6 h, 8 h, 10 h | `/api/cron/newsletter-summarize` |
| `cron-newsletter-build`     | 11 h           | `/api/cron/newsletter-build`     |
| `cron-newsletter-autosend`  | 16 h           | `/api/cron/newsletter-autosend`  |
| `cron-cleanup-logs`         | dimanche 3 h   | `/api/cron/cleanup-logs`         |

`cleanup-logs` purge les traces IA de plus de 90 jours, les sessions et jetons expirés et les
comptes étudiants sans connexion depuis trois ans (durées annoncées dans la politique de
confidentialité).

Un sixième workflow, `keep-supabase-active`, appelle `/cours` toutes les six heures. Cette page
interroge la base à chaque appel, ce qui évite la mise en pause du projet Supabase gratuit après
sept jours sans activité. Il ne demande aucun secret, et son échec signale une production en panne.

GitHub désactive les workflows planifiés d'un dépôt public après 60 jours sans activité. Les
réactiver avec `gh workflow enable <fichier>`, ou depuis l'onglet Actions.

### 7. Google OAuth (facultatif)

Créer un projet Google Cloud, configurer l'écran de consentement, créer un identifiant OAuth et
déclarer la redirection `https://<domaine>/api/auth/callback/google`. Le bouton Google
ne s'affiche que si `GOOGLE_CLIENT_SECRET` est rempli et si `GOOGLE_CLIENT_ID` finit par
`.apps.googleusercontent.com`.

### 8. Contenu

Le contenu des cours se saisit depuis `/admin/courses`.
