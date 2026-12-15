import { render, screen, within } from 'test/test-utils';

import { LabsPage, type LabsFeatureToggle } from './LabsPage';
import { FEATURE_TOGGLE_OVERRIDES_KEY } from './overrides';

const toggles: LabsFeatureToggle[] = [
  { name: 'alphaFeature', description: 'Alpha description', stage: 'experimental', enabled: false, frontendOnly: true },
  { name: 'betaFeature', description: 'Beta description', stage: 'GA', enabled: true, requiresRestart: true },
  { name: 'customFlag', enabled: true, unknown: true },
];

const mockGet = jest.fn();
jest.mock('@grafana/runtime', () => ({
  ...jest.requireActual('@grafana/runtime'),
  getBackendSrv: () => ({ get: mockGet }),
}));

const getRow = (name: string) => screen.getByText(name).closest('tr')!;

describe('LabsPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockGet.mockResolvedValue(toggles);
  });

  it('lists all feature toggles with their server state', async () => {
    render(<LabsPage />);

    expect(await screen.findByText('alphaFeature')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('/api/labs/featuretoggles');
    expect(screen.getByText('2 of 3 enabled')).toBeInTheDocument();

    const alpha = within(getRow('alphaFeature'));
    expect(alpha.getByText('Experimental')).toBeInTheDocument();
    expect(alpha.getByText('Frontend')).toBeInTheDocument();
    expect(alpha.getByText('Disabled')).toBeInTheDocument();
    expect(alpha.getByRole('switch')).not.toBeChecked();

    const beta = within(getRow('betaFeature'));
    expect(beta.getByText('GA')).toBeInTheDocument();
    expect(beta.getByText('Restart required')).toBeInTheDocument();
    expect(beta.getByText('Enabled')).toBeInTheDocument();
    expect(beta.getByRole('switch')).toBeChecked();

    expect(within(getRow('customFlag')).getByText('Unknown')).toBeInTheDocument();
  });

  it('stores a browser override when a toggle is switched and asks to reload', async () => {
    const { user } = render(<LabsPage />);

    await user.click(await screen.findByRole('switch', { name: 'Toggle alphaFeature' }));

    expect(window.localStorage.getItem(FEATURE_TOGGLE_OVERRIDES_KEY)).toBe('alphaFeature=true');
    expect(screen.getByRole('switch', { name: 'Toggle alphaFeature' })).toBeChecked();
    expect(within(getRow('alphaFeature')).getByText('Overridden')).toBeInTheDocument();
    expect(screen.getByText('Reload to apply your changes')).toBeInTheDocument();
    expect(screen.getByText('3 of 3 enabled')).toBeInTheDocument();

    await user.click(screen.getByRole('switch', { name: 'Toggle alphaFeature' }));
    expect(window.localStorage.getItem(FEATURE_TOGGLE_OVERRIDES_KEY)).toBeNull();
    expect(screen.queryByText('Reload to apply your changes')).not.toBeInTheDocument();
  });

  it('resets all overrides', async () => {
    window.localStorage.setItem(FEATURE_TOGGLE_OVERRIDES_KEY, 'betaFeature=false');
    const { user } = render(<LabsPage />);

    expect(await screen.findByRole('switch', { name: 'Toggle betaFeature' })).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Reset all overrides' }));

    expect(window.localStorage.getItem(FEATURE_TOGGLE_OVERRIDES_KEY)).toBeNull();
    expect(screen.getByRole('switch', { name: 'Toggle betaFeature' })).toBeChecked();
  });

  it('filters by name and state', async () => {
    const { user } = render(<LabsPage />);
    await screen.findByText('alphaFeature');

    await user.type(screen.getByPlaceholderText('Search by name or description'), 'beta');
    expect(screen.queryByText('alphaFeature')).not.toBeInTheDocument();
    expect(screen.getByText('betaFeature')).toBeInTheDocument();

    await user.clear(screen.getByPlaceholderText('Search by name or description'));
    await user.click(screen.getByLabelText('Disabled'));
    expect(screen.getByText('alphaFeature')).toBeInTheDocument();
    expect(screen.queryByText('betaFeature')).not.toBeInTheDocument();
  });
});
