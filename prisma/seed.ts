import 'dotenv/config';

import { hash } from 'bcryptjs';

import { generateToken } from '@/lib/auth/tokens';
import { prisma } from '@/lib/db';
import { type SourceCategory } from '@/lib/generated/prisma/enums';

import { COURSES, type CourseSeed } from './courses';

const SOURCES: { name: string; rssUrl: string; category: SourceCategory }[] = [
  { name: 'OpenAI', rssUrl: 'https://openai.com/news/rss.xml', category: 'OFFICIAL' },
  { name: 'Google DeepMind', rssUrl: 'https://deepmind.google/blog/rss.xml', category: 'OFFICIAL' },
  { name: 'Hugging Face', rssUrl: 'https://huggingface.co/blog/feed.xml', category: 'OFFICIAL' },
  { name: 'Google AI', rssUrl: 'https://blog.google/technology/ai/rss/', category: 'OFFICIAL' },
  { name: 'arXiv cs.AI', rssUrl: 'https://rss.arxiv.org/rss/cs.AI', category: 'RESEARCH' },
  { name: 'arXiv cs.CL', rssUrl: 'https://rss.arxiv.org/rss/cs.CL', category: 'RESEARCH' },
  {
    name: 'MIT News AI',
    rssUrl: 'https://news.mit.edu/rss/topic/artificial-intelligence2',
    category: 'OFFICIAL',
  },
  {
    name: 'Anthropic News',
    rssUrl:
      'https://raw.githubusercontent.com/taobojlen/anthropic-rss-feed/main/anthropic_news_rss.xml',
    category: 'COMMUNITY',
  },
];

async function seedCourse({ data, lessons, questions }: CourseSeed) {
  const course = await prisma.course.upsert({
    where: { slug: data.slug },
    update: data,
    create: data,
  });

  for (const lesson of lessons) {
    const existing = await prisma.lesson.findFirst({
      where: { courseId: course.id, order: lesson.order },
    });
    if (existing) {
      await prisma.lesson.update({ where: { id: existing.id }, data: lesson });
    } else {
      await prisma.lesson.create({ data: { ...lesson, courseId: course.id } });
    }
  }

  const quiz = await prisma.quiz.upsert({
    where: { courseId: course.id },
    update: {},
    create: { courseId: course.id, passScore: 70 },
  });

  for (const question of questions) {
    const existing = await prisma.question.findFirst({
      where: { quizId: quiz.id, order: question.order },
    });
    if (existing) {
      await prisma.question.update({ where: { id: existing.id }, data: question });
    } else {
      await prisma.question.create({ data: { ...question, quizId: quiz.id } });
    }
  }
}

// Never updates an existing subscription, so a second run keeps a cancellation or an unsubscribe.
async function seedSubscription(user: { id: string; stripeCustomerId: string | null }) {
  const now = new Date();
  const stripeCustomerId = user.stripeCustomerId ?? `cus_seed_${user.id}`;
  // Same id as the simulated billing portal, so its buttons act on this subscription.
  const stripeSubscriptionId = `sub_mock_${stripeCustomerId}`;

  await prisma.user.update({
    where: { id: user.id },
    data: {
      stripeCustomerId,
      newsletterSubscription: {
        upsert: {
          update: {},
          create: { confirmed: true, confirmedAt: now, confirmToken: generateToken() },
        },
      },
      stripeSubscriptions: {
        upsert: {
          where: { stripeSubscriptionId },
          update: {},
          create: {
            stripeSubscriptionId,
            stripePriceId: process.env.STRIPE_PRICE_ID ?? '',
            status: 'active',
            currentPeriodStart: now,
            currentPeriodEnd: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
          },
        },
      },
    },
  });
}

async function main() {
  const passwordHash = await hash('motdepasse1', 12);

  await prisma.user.upsert({
    where: { email: 'admin@aim.local' },
    update: { role: 'ADMIN' },
    create: {
      email: 'admin@aim.local',
      name: 'Admin AIm',
      role: 'ADMIN',
      passwordHash,
      emailVerified: new Date(),
    },
  });

  const student = await prisma.user.upsert({
    where: { email: 'etudiant@aim.local' },
    update: {},
    create: {
      email: 'etudiant@aim.local',
      name: 'Étudiante de test',
      passwordHash,
      emailVerified: new Date(),
    },
  });
  await seedSubscription(student);

  for (const source of SOURCES) {
    await prisma.newsletterSource.upsert({
      where: { rssUrl: source.rssUrl },
      update: { name: source.name, category: source.category },
      create: source,
    });
  }

  for (const course of COURSES) await seedCourse(course);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
