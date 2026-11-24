import { findArticle } from './articles';
import { json, type Route } from './http';

type ChatRequest = { model: string; messages: { role: string; content: string }[] };

function genericAnswer(title: string) {
  return {
    titleLocalized: `Résumé simulé : ${title}`.slice(0, 80),
    summary:
      "Ce texte remplace la réponse du service d'IA pendant les essais en local. Il ne décrit pas le contenu réel de l'article.",
    whyItMatters: 'Il permet de suivre tout le parcours de la newsletter sans service payant.',
    category: 'OTHER',
    level: 1,
    skipReason: null,
  };
}

export const deepseekRoutes: Route[] = [
  {
    method: 'POST',
    pattern: /^\/deepseek\/chat\/completions$/,
    handle({ body }) {
      const { model, messages } = JSON.parse(body) as ChatRequest;
      const prompt = messages.at(-1)?.content ?? '';
      const url = /^URL : (.+)$/m.exec(prompt)?.[1] ?? '';
      const title = /^Titre original : (.+)$/m.exec(prompt)?.[1] ?? '';

      const answer = findArticle(url)?.answer ?? genericAnswer(title);
      console.info(`[deepseek] ${url}`);

      return json({
        id: 'chatcmpl-mock',
        object: 'chat.completion',
        model,
        choices: [
          {
            index: 0,
            finish_reason: 'stop',
            message: { role: 'assistant', content: JSON.stringify(answer) },
          },
        ],
        usage: {
          prompt_tokens: 1800,
          completion_tokens: 160,
          total_tokens: 1960,
          prompt_tokens_details: { cached_tokens: 1500 },
        },
      });
    },
  },
];
