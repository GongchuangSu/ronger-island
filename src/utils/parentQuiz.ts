// Use the same multiplication table at both parent entrances.
export function parentQuiz() {
  const a = Math.floor(Math.random() * 6) + 4;
  const b = Math.floor(Math.random() * 5) + 4;
  return { a, b, result: a * b };
}
