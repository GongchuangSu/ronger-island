import { lazy, type ComponentType } from 'react';
import { loadCourseAudio } from './speech';

// Load the lookup table in parallel with the page. Speech stays synchronous
// with the first user gesture, including on mobile browsers.
export function lazyCourse<T extends ComponentType<any>>(load: () => Promise<{default:T}>) {
  return lazy(async () => {
    const [page] = await Promise.all([load(), loadCourseAudio()]);
    return page;
  });
}
