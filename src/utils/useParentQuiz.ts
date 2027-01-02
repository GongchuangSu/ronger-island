import { useLayoutEffect, useState } from 'react';
import { parentQuiz } from './parentQuiz';

export const answerSeconds = 10;

function newQuestion(previous?: number) {
  const quiz = parentQuiz();
  // A fresh attempt must not accept the answer to the previous question.
  if (quiz.result === previous) {
    quiz.b = quiz.b === 8 ? 4 : quiz.b + 1;
    quiz.result = quiz.a * quiz.b;
  }
  return {
    ...quiz,
    deadline: performance.now() + answerSeconds * 1000,
    wallDeadline: Date.now() + answerSeconds * 1000,
  };
}

function remaining(quiz: ReturnType<typeof newQuestion>) {
  return Math.min(quiz.deadline - performance.now(), quiz.wallDeadline - Date.now());
}

export function useParentQuiz(startImmediately: boolean) {
  const [quiz, setQuiz] = useState(() => startImmediately ? newQuestion() : null);
  const [seconds, setSeconds] = useState(startImmediately ? answerSeconds : 0);
  const [notice, setNotice] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState(false);
  const active = seconds > 0;

  function start() {
    setQuiz(newQuestion(quiz?.result));
    setSeconds(answerSeconds);
    setAnswer('');
    setError(false);
    setNotice('');
  }

  function close(message = '') {
    setSeconds(0);
    setAnswer('');
    setError(false);
    setNotice(message);
  }

  useLayoutEffect(() => {
    if (!active || !quiz) return;
    let timer: number;
    function invalidate() { close('验证已中断'); }
    function tick() {
      if (document.hidden) return invalidate();
      const ms = remaining(quiz!);
      if (ms <= 0) return close('验证超时');
      const left = Math.ceil(ms / 1000);
      setSeconds(left);
      timer = window.setTimeout(tick, Math.ceil(ms - (left - 1) * 1000));
    }
    tick();
    document.addEventListener('visibilitychange', invalidate);
    window.addEventListener('pagehide', invalidate);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', invalidate);
      window.removeEventListener('pagehide', invalidate);
    };
  }, [active, quiz]);

  function verify() {
    // Background throttling or a busy main thread can delay the last tick.
    if (!active || !quiz || document.hidden || remaining(quiz) <= 0) {
      close('验证超时');
      return false;
    }
    if (answer !== String(quiz.result)) {
      setAnswer('');
      setError(true);
      return false;
    }
    close();
    return true;
  }

  function edit(value: string) {
    setAnswer(value);
    setError(false);
  }

  return { quiz:active ? quiz : null, seconds, notice, answer, error, edit, start, close, verify };
}
