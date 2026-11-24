import type { Prisma } from '@/lib/generated/prisma/client';

type QuestionSeed = Omit<Prisma.QuestionCreateWithoutQuizInput, 'options'> & {
  options: { label: string; isCorrect: boolean }[];
};

export type CourseSeed = {
  data: Prisma.CourseCreateInput;
  lessons: Prisma.LessonCreateWithoutCourseInput[];
  questions: QuestionSeed[];
};

export const COURSES: CourseSeed[] = [
  {
    data: {
      slug: 'comprendre-l-ia-generative',
      title: "Comprendre l'IA générative",
      description:
        "Les notions de base pour comprendre ce qu'est un modèle de langage, ce qu'il sait faire et où sont ses limites.",
      level: 1,
      order: 1,
      published: true,
      aiAssisted: false,
    },
    lessons: [
      {
        title: "Ce qu'est un modèle de langage",
        order: 1,
        contentMd:
          "## Un modèle de langage prédit du texte\n\nUn modèle de langage apprend à prédire le mot suivant à partir de milliards d'exemples. Il ne consulte pas une base de connaissances : il produit la suite la plus vraisemblable.\n",
        estimatedMinutes: 8,
      },
      {
        title: 'Ce que le modèle ne sait pas faire',
        order: 2,
        contentMd:
          "## Les limites à connaître\n\nUn modèle peut affirmer une chose fausse avec assurance. Il n'a pas de notion de vérité, seulement de vraisemblance. La vérification reste à votre charge.\n",
        estimatedMinutes: 7,
      },
      {
        title: 'Formuler une demande utile',
        order: 3,
        contentMd:
          '## Donner du contexte\n\nUne demande précise produit une réponse précise : indiquez le rôle attendu, le format de sortie et les contraintes.\n',
        estimatedMinutes: 6,
      },
      {
        title: 'Vérifier une réponse',
        order: 4,
        contentMd:
          '## Recouper les sources\n\nDemandez les sources, vérifiez-les, et confrontez la réponse à une source primaire avant de la réutiliser.\n',
        estimatedMinutes: 6,
      },
    ],
    questions: [
      {
        order: 1,
        text: "Que fait un modèle de langage lorsqu'il répond ?",
        options: [
          { label: 'Il prédit la suite de texte la plus vraisemblable', isCorrect: true },
          { label: 'Il consulte une base de données de faits vérifiés', isCorrect: false },
          { label: 'Il recopie une réponse écrite par un humain', isCorrect: false },
        ],
        explanation: 'Le modèle produit une suite probable, pas une vérité vérifiée.',
      },
      {
        order: 2,
        text: 'Une réponse assurée du modèle est-elle forcément exacte ?',
        options: [
          { label: 'Non, le ton assuré ne garantit rien', isCorrect: true },
          { label: 'Oui, le modèle signale toujours ses doutes', isCorrect: false },
        ],
        explanation: "L'assurance du style est indépendante de l'exactitude du contenu.",
      },
      {
        order: 3,
        text: "Qu'est-ce qui améliore le plus la qualité d'une réponse ?",
        options: [
          { label: 'Préciser le rôle, le format et les contraintes', isCorrect: true },
          { label: 'Écrire la demande en majuscules', isCorrect: false },
          { label: 'Répéter la question plusieurs fois', isCorrect: false },
        ],
        explanation: "Le contexte explicite réduit la marge d'interprétation.",
      },
    ],
  },
  {
    data: {
      slug: 'rediger-des-consignes-efficaces',
      title: 'Rédiger des consignes efficaces',
      description:
        'Structurer une demande, donner des exemples et corriger une réponse pour obtenir un résultat utilisable.',
      level: 2,
      order: 1,
      published: true,
      aiAssisted: true,
    },
    lessons: [
      {
        title: "Les quatre parties d'une bonne consigne",
        order: 1,
        estimatedMinutes: 8,
        aiAssisted: true,
        contentMd: `## Dire qui, quoi, comment et pour qui

Une consigne complète répond à quatre questions :

- **Le rôle** : qui doit répondre ? Par exemple, un conseiller bancaire.
- **La tâche** : que faut-il produire ?
- **Le format** : une liste, un tableau, un e-mail de cinq lignes ?
- **Le public** : un débutant ou un spécialiste ?

Comparez ces deux demandes :

| Demande vague | Demande complète |
| --- | --- |
| Parle-moi du crédit | Explique le taux fixe à un premier acheteur, en cinq phrases simples |
`,
      },
      {
        title: 'Montrer un exemple du résultat attendu',
        order: 2,
        estimatedMinutes: 7,
        aiAssisted: true,
        contentMd: `## Un exemple vaut mieux qu'une longue description

Quand le format compte, montrez-le. Le modèle reproduit la forme des exemples fournis :

\`\`\`text
Avis : « Livraison rapide, produit abîmé. »
Résultat : livraison = positif, produit = négatif

Avis : « Le vendeur a répondu tout de suite. »
Résultat :
\`\`\`

Deux ou trois exemples suffisent. Choisissez-les variés : le modèle imite aussi leurs défauts.
`,
      },
      {
        title: 'Découper une tâche difficile',
        order: 3,
        estimatedMinutes: 8,
        aiAssisted: true,
        contentMd: `## Une étape à la fois

Une demande qui mélange lecture, tri et rédaction donne souvent un résultat moyen. Découpez :

1. Demandez d'abord les informations importantes du document.
2. Vérifiez cette liste et complétez-la.
3. Demandez ensuite le texte final à partir de la liste validée.

> Chaque étape vérifiée évite de propager une erreur dans la suivante.
`,
      },
      {
        title: 'Corriger une réponse décevante',
        order: 4,
        estimatedMinutes: 6,
        aiAssisted: true,
        contentMd: `## Dire ce qui ne va pas

Relancer la même demande change peu le résultat. Précisez plutôt l'écart :

- « Trop long : garde trois phrases. »
- « Le ton est trop commercial, reste neutre. »
- « Le deuxième point est faux, la loi date de 2016. »

Si la réponse reste mauvaise après deux corrections, repartez d'une nouvelle conversation avec une consigne réécrite.
`,
      },
    ],
    questions: [
      {
        order: 1,
        text: 'Quelle demande est la plus complète ?',
        options: [
          {
            label: 'Explique le taux fixe à un premier acheteur, en cinq phrases',
            isCorrect: true,
          },
          { label: 'Parle-moi du crédit immobilier', isCorrect: false },
          { label: 'Fais un texte intéressant sur les taux', isCorrect: false },
        ],
        explanation: 'Elle donne la tâche, le public et le format.',
      },
      {
        order: 2,
        text: 'Pourquoi varier les exemples donnés dans une consigne ?',
        options: [
          { label: 'Le modèle imite aussi les défauts des exemples', isCorrect: true },
          { label: 'Le modèle refuse les exemples qui se ressemblent', isCorrect: false },
          { label: 'Les exemples variés raccourcissent la réponse', isCorrect: false },
        ],
        explanation: 'Des exemples trop semblables enferment le modèle dans un seul cas.',
      },
      {
        order: 3,
        text: 'Que faire devant une tâche qui mélange lecture, tri et rédaction ?',
        options: [
          { label: 'La découper et vérifier chaque étape', isCorrect: true },
          { label: 'La demander en une seule fois, plusieurs fois', isCorrect: false },
          { label: 'Allonger la consigne sans la découper', isCorrect: false },
        ],
        explanation: 'Une étape vérifiée évite de propager une erreur.',
      },
      {
        order: 4,
        text: 'Une réponse est trop longue. Quelle est la meilleure suite ?',
        options: [
          { label: 'Écrire « trop long : garde trois phrases »', isCorrect: true },
          { label: 'Renvoyer la même demande', isCorrect: false },
          { label: 'Répondre « pas bien »', isCorrect: false },
        ],
        explanation: "Décrire l'écart donne au modèle de quoi corriger.",
      },
    ],
  },
  {
    data: {
      slug: 'choisir-une-approche-technique',
      title: 'Consigne, recherche ou réentraînement',
      description:
        "Comprendre trois façons d'adapter un modèle à un besoin, leurs coûts et la manière de comparer leurs résultats.",
      level: 3,
      order: 1,
      published: true,
      aiAssisted: true,
    },
    lessons: [
      {
        title: "Trois façons d'adapter un modèle",
        order: 1,
        estimatedMinutes: 9,
        aiAssisted: true,
        contentMd: `## Du plus simple au plus coûteux

1. **La consigne** : décrire le besoin dans la demande. Aucun coût de mise en place.
2. **La recherche documentaire** : retrouver les passages utiles et les joindre à la demande.
3. **Le réentraînement** : poursuivre l'apprentissage du modèle sur vos exemples.

Commencez toujours par la consigne. Passez à la suivante seulement si un test montre que la précédente ne suffit pas.
`,
      },
      {
        title: 'La recherche documentaire',
        order: 2,
        estimatedMinutes: 10,
        aiAssisted: true,
        contentMd: `## Répondre à partir de vos documents

Le modèle ne connaît pas vos documents internes. La recherche documentaire (souvent appelée **RAG**) procède ainsi :

1. Les documents sont découpés en passages.
2. Chaque passage est transformé en vecteur, une suite de nombres qui représente son sens.
3. La question est transformée de la même manière, puis comparée aux passages.
4. Les passages les plus proches sont joints à la demande.

La qualité dépend surtout de l'étape 3 : si le bon passage n'est pas retrouvé, la réponse sera fausse.
`,
      },
      {
        title: 'Le réentraînement',
        order: 3,
        estimatedMinutes: 9,
        aiAssisted: true,
        contentMd: `## Changer le comportement, pas les connaissances

Le réentraînement apprend une **forme** : un ton, un format, une façon de classer. Il retient mal des faits précis.

Il demande des centaines d'exemples relus, un budget de calcul et un nouveau passage à chaque évolution du besoin.

> Pour ajouter des connaissances qui changent souvent, préférez la recherche documentaire.
`,
      },
      {
        title: 'Comparer deux approches',
        order: 4,
        estimatedMinutes: 10,
        aiAssisted: true,
        contentMd: `## Un petit jeu de test avant de choisir

Écrivez une trentaine de questions réelles avec la réponse attendue. Puis mesurez, pour chaque approche :

| Mesure | Question posée |
| --- | --- |
| Exactitude | La réponse est-elle juste ? |
| Coût | Combien coûte une réponse ? |
| Délai | Combien de temps attend l'utilisateur ? |

Gardez une partie des questions de côté, sans les regarder pendant les réglages : elles serviront à la vérification finale.
`,
      },
    ],
    questions: [
      {
        order: 1,
        text: 'Par quelle approche commencer ?',
        options: [
          { label: 'La consigne', isCorrect: true },
          { label: 'Le réentraînement', isCorrect: false },
          { label: 'La recherche documentaire', isCorrect: false },
        ],
        explanation: "C'est la moins coûteuse, et elle suffit souvent.",
      },
      {
        order: 2,
        text: 'Quelle étape conditionne le plus la qualité de la recherche documentaire ?',
        options: [
          { label: 'Retrouver le bon passage', isCorrect: true },
          { label: 'Allonger la réponse', isCorrect: false },
          { label: 'Traduire les documents', isCorrect: false },
        ],
        explanation: 'Sans le bon passage, le modèle répond à côté.',
      },
      {
        order: 3,
        text: 'À quoi sert surtout le réentraînement ?',
        options: [
          { label: 'Apprendre un format ou un ton', isCorrect: true },
          { label: 'Mémoriser des faits qui changent souvent', isCorrect: false },
          { label: 'Supprimer le coût de chaque réponse', isCorrect: false },
        ],
        explanation: 'Il apprend une forme, il retient mal des faits précis.',
      },
      {
        order: 4,
        text: 'Pourquoi garder des questions de test de côté ?',
        options: [
          { label: 'Pour vérifier le résultat sur des cas jamais vus', isCorrect: true },
          { label: 'Pour réduire le coût du test', isCorrect: false },
          { label: 'Pour accélérer les réponses', isCorrect: false },
        ],
        explanation: 'Des cas déjà vus pendant les réglages donnent une note trop optimiste.',
      },
    ],
  },
];
