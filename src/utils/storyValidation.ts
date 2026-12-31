import type { StoryBook } from '../types';

function text(value: unknown, max: number): value is string {
  return typeof value === 'string' && !!value.trim() && value.length <= max;
}

function localCover(path: string) {
  return text(path, 100) && /^\/images\/story-[a-z0-9-]+\.jpg$/.test(path);
}

// A page either ends the story, goes forward, or offers choices. Every path must end.
export function validStory(book: StoryBook): boolean {
  if (!book || !text(book.id, 80) || !text(book.title, 40) || !text(book.subtitle, 120) ||
      !localCover(book.coverImage) || !Array.isArray(book.targetChars) || book.targetChars.length > 32 ||
      !book.targetChars.every(c => text(c, 4)) || !Array.isArray(book.pages) ||
      book.pages.length < 2 || book.pages.length > 16 || !Array.isArray(book.quiz) ||
      !book.quiz.length || book.quiz.length > 6) return false;

  const edges = new Map<string, string[]>();
  for (const page of book.pages) {
    if (!page || !text(page.id, 40) || edges.has(page.id) || !text(page.text, 300) ||
        !localCover(page.illustration)) return false;
    const targets: string[] = [];
    if (page.choices !== undefined) {
      if (page.nextPageId !== undefined || !Array.isArray(page.choices) ||
          page.choices.length < 2 || page.choices.length > 4) return false;
      for (const c of page.choices) {
        if (!c || !text(c.label, 60) || !text(c.emoji, 16) || !text(c.feedback, 160) ||
            !text(c.nextPageId, 40)) return false;
        targets.push(c.nextPageId);
      }
    } else if (page.nextPageId !== undefined) {
      if (!text(page.nextPageId, 40)) return false;
      targets.push(page.nextPageId);
    }
    edges.set(page.id, targets);
  }
  const visiting = new Set<string>();
  const finished = new Set<string>();
  function visit(id: string): boolean {
    if (finished.has(id)) return true;
    const next = edges.get(id);
    if (!next || visiting.has(id)) return false;
    visiting.add(id);
    if (!next.every(visit)) return false;
    visiting.delete(id);
    finished.add(id);
    return true;
  }
  return visit(book.pages[0].id) && finished.size === edges.size && book.quiz.every(q =>
    q && text(q.question, 160) && text(q.encouragement, 160) && Array.isArray(q.options) &&
    q.options.length >= 2 && q.options.length <= 5 &&
    q.options.every(o => o && text(o.label, 80) && text(o.emoji, 16) && typeof o.isCorrect === 'boolean') &&
    new Set(q.options.map(o => o.label.trim())).size === q.options.length &&
    q.options.filter(o => o.isCorrect).length === 1);
}
