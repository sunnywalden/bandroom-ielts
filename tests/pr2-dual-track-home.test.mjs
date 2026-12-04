import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

test('PR2: root /, /ielts, and /pronunciation routes are properly wired', () => {
  const home = readFileSync(join(ROOT, 'app/page.tsx'), 'utf8');
  assert.ok(home.includes('DualTrackHome'), 'root / renders DualTrackHome');

  assert.equal(existsSync(join(ROOT, 'app/ielts/page.tsx')), true, '/ielts route exists');
  const ieltsPage = readFileSync(join(ROOT, 'app/ielts/page.tsx'), 'utf8');
  assert.ok(ieltsPage.includes('Studio'), '/ielts renders IELTS Studio');

  assert.equal(existsSync(join(ROOT, 'app/pronunciation/page.tsx')), true, '/pronunciation route exists');
  const pronPage = readFileSync(join(ROOT, 'app/pronunciation/page.tsx'), 'utf8');
  assert.ok(pronPage.includes('PronunciationShell'), '/pronunciation renders PronunciationShell');
});

test('PR2: DualTrackHome adapts by entitlements and wraps AuthGate for all 6 auth states', () => {
  const dual = readFileSync(join(ROOT, 'components/DualTrackHome.tsx'), 'utf8');
  assert.ok(dual.includes('<AuthGate'), 'DualTrackHome is protected by AuthGate');
  assert.ok(dual.includes('!session.entitlements.workplace'), 'single-track IELTS users fall back directly to Studio');
  assert.ok(dual.includes('data-testid="dual-hero-grid"'), 'dual-track 50/50 Hero grid present');
  assert.ok(dual.includes('href="/ielts"') && dual.includes('href="/workplace"') && dual.includes('href="/pronunciation?from=home"'), 'links to IELTS, Workplace, and shared Pronunciation Lab');
});

test('PR2: 3-segment TrackSwitcher and NavigationGuard protect active recordings', () => {
  const switcher = readFileSync(join(ROOT, 'components/TrackSwitcher.tsx'), 'utf8');
  assert.ok(switcher.includes('data-testid="track-link-home"'), 'home segment present');
  assert.ok(switcher.includes('href="/ielts"'), 'IELTS segment links to /ielts');
  assert.ok(switcher.includes('href="/workplace"'), 'IT Business segment links to /workplace');
  assert.ok(switcher.includes('requestGuardedNavigation'), 'TrackSwitcher checks recording guard before navigating');

  const guard = readFileSync(join(ROOT, 'components/NavigationGuard.tsx'), 'utf8');
  assert.ok(guard.includes('bandroom:access-locked'), 'confirming navigation stops active recorders via bandroom:access-locked');
  assert.ok(guard.includes('data-testid="nav-guard-modal"'), 'guard modal exposes stable testid');

  const recorder = readFileSync(join(ROOT, 'app/speaking-recorder.tsx'), 'utf8');
  assert.ok(recorder.includes('setBandroomRecordingActive'), 'SessionRecorder reports active recording state to NavigationGuard');
});

test('PR2: PronunciationShell supports cross-track return (?from=) and mounts PronunciationWorkbench', () => {
  const pronShell = readFileSync(join(ROOT, 'components/PronunciationShell.tsx'), 'utf8');
  assert.ok(pronShell.includes('PronunciationWorkbench'), 'mounts standalone PronunciationWorkbench');
  assert.ok(pronShell.includes("fromTrack === 'workplace'"), 'supports returning to IT Business track');
  assert.ok(pronShell.includes("fromTrack === 'ielts'"), 'supports returning to IELTS track');
});
