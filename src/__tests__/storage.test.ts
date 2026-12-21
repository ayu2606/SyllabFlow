import { describe, expect, it } from 'vitest';
import { createEmptyState, serializeStateForExport, validateImportedState } from '@/lib/storage';

describe('storage & backup validation', () => {
  it('starts with an empty state and onboarding incomplete', () => {
    const state = createEmptyState();
    expect(state.subjects).toEqual([]);
    expect(state.studyLogs).toEqual([]);
    expect(state.onboardingCompleted).toBe(false);
    expect(state.profile.name).toBe('');
  });

  it('strips API keys when exporting and validates back cleanly including profile & onboarding', () => {
    const state = createEmptyState();
    state.onboardingCompleted = true;
    state.profile = {
      name: 'Test Student',
      institution: 'Test University',
      program: 'B.Tech CS',
      academicYear: '3rd Year',
    };
    state.llmConfig.apiKey = 'sk-secret-test-key-123';

    const exported = serializeStateForExport(state, true);
    expect(exported).not.toContain('sk-secret-test-key-123');

    const restored = validateImportedState(exported);
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.state.onboardingCompleted).toBe(true);
      expect(restored.state.profile.name).toBe('Test Student');
      expect(restored.state.llmConfig.apiKey).toBe('');
    }
  });

  it('rejects malformed or invalid JSON backups', () => {
    expect(validateImportedState('not-json').ok).toBe(false);
    expect(validateImportedState('{"foo":"bar"}').ok).toBe(false);
  });
});
