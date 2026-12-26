import type { Prisma } from '@/lib/generated/prisma/client';

import { COURSE_LEVEL_2 } from './course-level-2';
import { COURSE_LEVEL_3 } from './course-level-3';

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
  COURSE_LEVEL_2,
  COURSE_LEVEL_3,
];
