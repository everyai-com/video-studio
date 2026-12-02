// Demo film: every ui-walkthrough feature on a tiny neutral app. Also the skill's smoke test:
//   FAST=1 node examples/demo/film.mjs   → must print "FAST: 0 misses"
//   node examples/demo/film.mjs          → examples/demo/out/Tasks-demo.mp4 (+ .srt, chapters, clips, transcript)
import { makeFilm } from '../../engine/walkthrough.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = p => fileURLToPath(new URL(p, import.meta.url));

await makeFilm({
  title: 'Tasks app — demo walkthrough',
  file: 'Tasks-demo.mp4', out: here('./out'),
  url: pathToFileURL(here('./app.html')).href,
  adapter: { navItems: 'nav a', view: (page, v) => page.evaluate(v => window.showView(v), v) },
  scenes: [
    // 1. cold open: the stakes, before any UI
    { card: { tone: 'alert', big: '1 task', k: 'Why this matters', t: 'One missed task cost a customer.', s: 'Two minutes from now you will never miss one again.' }, progress: false,
      vo: ['One missed task cost us a customer last month. In the next two minutes, you will learn how to never miss one again.'],
      run: async a => { await a.card(a.scene.card); await a.until(a.vd - 0.3); await a.uncard(); } },

    { chapter: '1 · Today', card: { k: 'Chapter 1', t: 'Your day at a glance' },
      vo: ['This is Today. The numbers at the top tell you what is open, and what is overdue.',
        { role: 'coach', text: 'Red tags are overdue. Do those first.' }],
      run: async a => {
        await a.card(a.scene.card, 2);
        await a.zoom('css=.stat >> nth=1', 1.7);
        await a.draw('circle', 'css=.stat >> nth=1', { label: 'do these first', side: 'right' });
        await a.atLine(1, 0); await a.unzoom(); await a.clear();
        await a.draw('box', 'css=.tag >> nth=0', { label: 'overdue', side: 'left', color: '#dc2626' });
      } },

    { chapter: '1 · Today', vo: ['To finish a task, tick its box. It moves to Done.'],
      run: async a => { await a.click('css=input[type=checkbox] >> nth=0'); await a.draw('underline', 'nav:Done', { label: 'it went here', side: 'right' }); } },

    // 2. a quick check: question, countdown, reveal
    { chapter: 'Quick check', progress: false,
      vo: [{ role: 'coach', text: 'Quick check. A task shows a red tag. What do you do?', pause: 4 }, 'Do it first. Red means it is already overdue.'],
      run: async a => a.quiz({ q: 'A task shows a red tag. What do you do?', options: ['Leave it for tomorrow', 'Do it first', 'Delete it'], answer: 1, why: 'Red means overdue. Clear those before anything else.' }) },

    { chapter: '2 · Settings', card: { k: 'Chapter 2', t: 'Get a daily reminder' },
      vo: ['In Settings, add your email to get a reminder every morning.'],
      run: async a => { await a.card(a.scene.card, 2); await a.click('nav:Settings'); await a.type('css=#mail', 'you@example.com', 45); await a.draw('check', 'css=#mail'); } },

    { card: { tone: 'success', k: 'You are ready', t: 'That is the whole routine.', list: ['Open Today', 'Red tags first', 'Tick to finish'] },
      vo: ['That is it. Open Today, clear the red tags first, and tick each task when it is done.'],
      run: async a => { await a.card(a.scene.card); await a.until(a.vd - 0.2); } },
  ],
});
