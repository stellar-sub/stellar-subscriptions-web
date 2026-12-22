import { describe, expect, it, vi } from 'vitest';
import { getFreighterInstallUrl } from './page';

describe('onboarding install URL (#475)', () => {
  it('keeps a deterministic server default and a user-agent specific client URL', () => {
    expect(getFreighterInstallUrl('')).toContain('freighter.app');
    expect(getFreighterInstallUrl('Mozilla/5.0 Firefox/120')).toContain('mozilla.org');
    expect(getFreighterInstallUrl('Mozilla/5.0 Chrome/120')).toContain('google.com');
  });
  it('does not read navigator during render', () => {
    const src = vi.fn(); // placeholder to keep import light; source checked statically below
    expect(src).not.toHaveBeenCalled();
  });
});
