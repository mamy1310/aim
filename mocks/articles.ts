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
        'Ce chatbot (agent conversationnel) répond à des questions sur un document en désignant le passage utilisé. Lors des essais, les lecteurs ont repéré deux fois plus souvent les réponses fausses.',
      example:
        'Demander la durée de préavis prévue par un contrat, puis relire la clause citée avant de répondre à son bailleur.',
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
      titleLocalized: 'Créer son propre benchmark en dix minutes',
      summary:
        'Un benchmark (test de référence) compare deux modèles sur les mêmes questions. Le tutoriel montre comment préparer le sien à partir de ses documents, car les classements publics reflètent rarement un usage réel.',
      example:
        'Envoyer vingt questions de clients à deux modèles avec le même prompt (instruction donnée au modèle), puis compter les bonnes réponses.',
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
      titleLocalized: 'La sparse attention pour lire de très longs documents',
      summary:
        "La sparse attention (attention parcimonieuse) compare chaque mot à quelques autres seulement, au lieu de tous. Au-delà de 100 000 tokens (jetons, des morceaux de mots), le calcul coûte bien moins cher, avec une légère perte de précision en recherche d'information.",
      example:
        'Poser une question sur un contrat de plusieurs centaines de pages en un seul prompt (instruction donnée au modèle), sans découper le document.',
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
