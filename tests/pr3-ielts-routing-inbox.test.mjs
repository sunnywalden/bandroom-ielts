import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

test('PR3: all 6 IELTS sub-routes exist and wire initialTab cleanly', () => {
  const routes = [
    ['app/ielts/page.tsx', 'home'],
    ['app/ielts/lesson/page.tsx', 'lesson'],
    ['app/ielts/archive/page.tsx', 'history'],
    ['app/ielts/notes/page.tsx', 'notes'],
    ['app/ielts/report/page.tsx', 'report'],
    ['app/ielts/settings/page.tsx', 'settings'],
  ];
  for (const [relPath, expectedTab] of routes) {
    assert.equal(existsSync(join(ROOT, relPath)), true, `${relPath} exists`);
    const src = readFileSync(join(ROOT, relPath), 'utf8');
    assert.ok(src.includes(`initialTab="${expectedTab}"`), `${relPath} passes initialTab="${expectedTab}"`);
  }
});

test('PR3: Studio supports URL sync under /ielts/* and restores tabs on browser popstate', () => {
  const studio = readFileSync(join(ROOT, 'app/studio.tsx'), 'utf8');
  assert.ok(studio.includes('IELTS_TAB_PATHS'), 'IELTS route map defined');
  assert.ok(studio.includes('ieltsTabFromPath'), 'pathname-to-tab parser defined');
  assert.ok(studio.includes("window.history.pushState({ieltsTab:page}"), 'navigating under /ielts syncs browser URL');
  assert.ok(studio.includes("window.addEventListener('popstate',onPop)"), 'browser Back/Forward restores tab without unmounting Studio');
});

test('PR3: CrossTrackInbox is lazy-loaded on open (no idle polling) and mounted in DualTrackHome & WorkplaceShell', () => {
  const inbox = readFileSync(join(ROOT, 'components/CrossTrackInbox.tsx'), 'utf8');
  assert.ok(inbox.includes('data-testid="cross-track-inbox"'), 'stable testid on CrossTrackInbox');
  assert.ok(inbox.includes('e.currentTarget.open && !loaded'), 'lazy-fetches only when user opens inbox');
  assert.ok(!inbox.includes('setInterval'), 'no background idle polling in CrossTrackInbox');
  assert.ok(inbox.includes('/api/workplace/review-status') && inbox.includes('/api/coach'), 'aggregates both IELTS and IT Business review statuses');

  const dual = readFileSync(join(ROOT, 'components/DualTrackHome.tsx'), 'utf8');
  assert.ok(dual.includes('<CrossTrackInbox'), 'DualTrackHome mounts CrossTrackInbox');

  const wpShell = readFileSync(join(ROOT, 'components/WorkplaceShell.tsx'), 'utf8');
  assert.ok(wpShell.includes('<CrossTrackInbox'), 'WorkplaceShell mounts CrossTrackInbox');
});

test('PR3: WeeklySpeakingCard folds uncalibrated/empty metrics into a clean disclosure', () => {
  const panel = readFileSync(join(ROOT, 'app/speaking-progress-panel.tsx'), 'utf8');
  assert.ok(panel.includes('className="sp-weekly-more"'), 'uncalibrated/empty metrics folded into collapsible disclosure');
  assert.ok(panel.includes('查看其余'), 'clear Chinese disclosure summary present');
});
