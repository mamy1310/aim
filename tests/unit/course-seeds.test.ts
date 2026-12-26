import { describe, expect, it } from 'vitest';

import { courseSchema, lessonSchema, quizSchema } from '@/lib/admin/schemas';
import { COURSES } from '@/prisma/courses';

describe.each(COURSES.map((course) => [course.data.slug, course] as const))(
  'cours de demo %s',
  (_slug, { data, lessons, questions }) => {
    it('respecte les regles du back office', () => {
      courseSchema.parse(data);
      for (const lesson of lessons) lessonSchema.parse({ aiAssisted: false, ...lesson });
      quizSchema.parse({ passScore: 70, questions });
    });

    it('compte 4 a 8 lecons, numerotees sans trou comme les questions', () => {
      expect(lessons.length).toBeGreaterThanOrEqual(4);
      expect(lessons.length).toBeLessThanOrEqual(8);
      expect(lessons.map(({ order }) => order)).toEqual(lessons.map((_, index) => index + 1));
      expect(questions.map(({ order }) => order)).toEqual(questions.map((_, index) => index + 1));
    });
  },
);
