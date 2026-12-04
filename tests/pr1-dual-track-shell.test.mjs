import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

test('PR1: legacy floating TrackNav is removed and layout loads shared tokens.css', () => {
  assert.equal(existsSync(join(ROOT, 'app/track-nav.tsx')), false, 'app/track-nav.tsx should be deleted');
  const layout = readFileSync(join(ROOT, 'app/layout.tsx'), 'utf8');
  assert.ok(layout.includes("import './tokens.css'"), 'layout imports shared tokens.css');
  assert.ok(!layout.includes('TrackNav'), 'layout no longer renders floating TrackNav');
});

test('PR1: TrackSwitcher & WorkplaceShell provide equal-weight dual-track navigation', () => {
  const switcher = readFileSync(join(ROOT, 'components/TrackSwitcher.tsx'), 'utf8');
  assert.ok(switcher.includes('data-testid="track-switcher"'), 'stable testid on TrackSwitcher');
  assert.ok(switcher.includes('href="/"') && switcher.includes('href="/workplace"'), 'links to both tracks');
  assert.ok(switcher.includes('IELTS') && switcher.includes('IT 商务'), 'equal-weight track labels');

  const wpLayout = readFileSync(join(ROOT, 'app/workplace/layout.tsx'), 'utf8');
  assert.ok(wpLayout.includes('WorkplaceShell'), 'workplace layout wraps routes in WorkplaceShell');

  const studio = readFileSync(join(ROOT, 'app/studio.tsx'), 'utf8');
  assert.ok(studio.includes('<TrackSwitcher active="ielts"'), 'IELTS studio mounts TrackSwitcher');
  assert.ok(!studio.includes('PERSONAL EDITION'), 'noisy PERSONAL EDITION badge removed');
  assert.ok(!studio.includes('IELTS STUDY STUDIO'), 'hardcoded single-track brand subtitle removed');
});

test('PR1: CSS tokens, 720px unified breakpoint, light-mode alignment, and sidebar email overflow fix', () => {
  const tokens = readFileSync(join(ROOT, 'app/tokens.css'), 'utf8');
  assert.ok(tokens.includes('--track-ielts:') && tokens.includes('--track-biz:'), 'dual-track color tokens defined');

  const globals = readFileSync(join(ROOT, 'app/globals.css'), 'utf8');
  assert.ok(globals.includes('.profile b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'), 'sidebar email ellipsis fix present');
  assert.ok(globals.includes('.track-switcher{'), 'TrackSwitcher styles defined');

  const wpCss = readFileSync(join(ROOT, 'app/workplace/workplace.css'), 'utf8');
  assert.ok(wpCss.includes('color-scheme:light'), 'workplace aligned to light color-scheme');
  assert.ok(!wpCss.includes('prefers-color-scheme:dark'), 'conflicting workplace-only dark mode removed');
  assert.ok(!wpCss.includes('680px'), 'legacy 680px breakpoint replaced with unified 720px');
  assert.ok(wpCss.includes('@media(max-width:720px)'), 'unified 720px breakpoint present');
  assert.ok(wpCss.includes('.app-shell .wp .wp-nav{display:none}'), 'duplicate workplace nav hidden inside unified shell');
});
