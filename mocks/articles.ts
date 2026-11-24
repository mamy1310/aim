export type MockArticle = {
  slug: string;
  feedUrl: string;
  title: string;
  content: string;
  answer: Record<string, unknown>;
};

export const ARTICLES: MockArticle[] = [
  {
    slug: 'offre-de-lancement',
    feedUrl: 'https://openai.com/news/rss.xml',
    title: 'Limited-time launch offer for new customers',
    content: 'Subscribe before Friday and get three months at half price on every paid plan.',
    answer: { skipReason: 'Contenu purement commercial' },
  },
  {
    slug: 'assistant-de-lecture',
    feedUrl: 'https://deepmind.google/blog/rss.xml',
    title: 'A reading assistant that cites the exact passage it relies on',
    content:
      '<p>We present a reading assistant that answers questions about a document and points to the passage supporting each answer. In our tests, readers spotted wrong answers twice as often.</p>',
    answer: {
      titleLocalized: 'Un assistant de lecture qui montre le passage dont il se sert',
      summary:
        'Une équipe de recherche présente un assistant qui répond à des questions sur un document en désignant le passage utilisé. Lors des essais, les lecteurs ont repéré deux fois plus souvent les réponses fausses.',
      whyItMatters:
        'Voir la source permet de contrôler une réponse au lieu de la croire sur parole, un réflexe utile avec tous les assistants.',
      category: 'PRODUCT',
      level: 1,
      skipReason: null,
    },
  },
  {
    slug: 'evaluer-un-modele',
    feedUrl: 'https://huggingface.co/blog/feed.xml',
    title: 'Evaluating a language model on your own data in ten minutes',
    content:
      '<p>This tutorial builds a small test set from your own documents and compares two models on it. Public benchmarks rarely reflect your real use.</p>',
    answer: {
      titleLocalized: 'Comparer deux modèles sur ses propres documents',
      summary:
        'Un tutoriel montre comment préparer un petit jeu de questions à partir de ses documents, puis comparer deux modèles dessus. Les classements publics reflètent rarement un usage réel.',
      whyItMatters:
        'Un modèle bien classé peut rater votre besoin : quelques questions bien choisies suffisent à le savoir.',
      category: 'TOOLING',
      level: 2,
      skipReason: null,
    },
  },
  {
    slug: 'attention-parcimonieuse',
    feedUrl: 'https://rss.arxiv.org/rss/cs.AI',
    title: 'Sparse attention for very long documents',
    content:
      '<p>We reduce the quadratic cost of self-attention to near-linear above 100k tokens, with a small drop on retrieval benchmarks.</p>',
    answer: {
      titleLocalized: 'Lire de très longs documents avec moins de calculs',
      summary:
        "Des chercheurs limitent les calculs nécessaires quand un modèle lit un texte très long. La vitesse gagnée coûte une légère perte de précision en recherche d'information.",
      whyItMatters:
        "Ces travaux déterminent si un assistant peut lire un rapport entier plutôt qu'un extrait.",
      category: 'RESEARCH_PAPER',
      level: 3,
      skipReason: null,
    },
  },
];

// The day is in the path, so each day brings new articles despite the deduplication by URL.
export const articlePath = (article: MockArticle, day: string): string =>
  `/articles/${day}/${article.slug}`;

export const findArticle = (path: string): MockArticle | undefined =>
  ARTICLES.find((article) => path.endsWith(`/${article.slug}`));
