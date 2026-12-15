import { css } from '@emotion/css';
import { useCallback, useMemo, useState } from 'react';
import { useAsync } from 'react-use';

import { type GrafanaTheme2 } from '@grafana/data';
import { Trans, t } from '@grafana/i18n';
import { getBackendSrv } from '@grafana/runtime';
import {
  Alert,
  Badge,
  type BadgeColor,
  Button,
  type CellProps,
  EmptyState,
  FilterInput,
  IconButton,
  InteractiveTable,
  RadioButtonGroup,
  Stack,
  Switch,
  Text,
  Tooltip,
  useStyles2,
} from '@grafana/ui';
import { Page } from 'app/core/components/Page/Page';

import { type FeatureToggleOverrides, readOverrides, setOverride, writeOverrides } from './overrides';

export interface LabsFeatureToggle {
  name: string;
  description?: string;
  stage?: string;
  enabled: boolean;
  frontendOnly?: boolean;
  requiresRestart?: boolean;
  requiresDevMode?: boolean;
  unknown?: boolean;
}

type StateFilter = 'all' | 'enabled' | 'disabled' | 'overridden';

interface Row extends LabsFeatureToggle {
  effective: boolean;
  overridden: boolean;
}

export function getLabsFeatureToggles() {
  return getBackendSrv().get<LabsFeatureToggle[]>('/api/labs/featuretoggles');
}

export function LabsPage() {
  const styles = useStyles2(getStyles);
  const { loading, error, value: toggles = [] } = useAsync(getLabsFeatureToggles, []);
  const [overrides, setOverrides] = useState<FeatureToggleOverrides>(readOverrides);
  const [appliedOverrides] = useState<FeatureToggleOverrides>(readOverrides);
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<StateFilter>('all');

  const updateOverrides = useCallback((next: FeatureToggleOverrides) => {
    writeOverrides(next);
    setOverrides(next);
  }, []);

  const rows: Row[] = useMemo(
    () =>
      toggles.map((toggle) => {
        const overridden = toggle.name in overrides;
        return { ...toggle, overridden, effective: overridden ? overrides[toggle.name] : toggle.enabled };
      }),
    [toggles, overrides]
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (q && !row.name.toLowerCase().includes(q) && !row.description?.toLowerCase().includes(q)) {
        return false;
      }
      switch (stateFilter) {
        case 'enabled':
          return row.effective;
        case 'disabled':
          return !row.effective;
        case 'overridden':
          return row.overridden;
        default:
          return true;
      }
    });
  }, [rows, query, stateFilter]);

  const enabledCount = rows.filter((row) => row.effective).length;
  const overrideCount = Object.keys(overrides).length;
  const needsReload = !isSameOverrides(overrides, appliedOverrides);

  const columns = useMemo(
    () => [
      {
        id: 'name',
        header: t('labs.table.header-name', 'Feature toggle'),
        sortType: 'alphanumeric' as const,
        cell: ({ row: { original } }: CellProps<Row>) => (
          <Stack direction="column" gap={0.5}>
            <Stack alignItems="center" gap={1} wrap="wrap">
              <code className={styles.name}>{original.name}</code>
              {original.frontendOnly && (
                <Tooltip content={t('labs.table.tooltip-frontend', 'Fully applied by a browser override')}>
                  <span>
                    <Badge color="blue" text={t('labs.table.badge-frontend', 'Frontend')} />
                  </span>
                </Tooltip>
              )}
              {original.requiresRestart && (
                <Tooltip content={t('labs.table.tooltip-restart', 'The server reads this toggle at startup only')}>
                  <span>
                    <Badge color="darkgrey" text={t('labs.table.badge-restart', 'Restart required')} />
                  </span>
                </Tooltip>
              )}
              {original.requiresDevMode && (
                <Badge color="darkgrey" text={t('labs.table.badge-dev-mode', 'Dev mode only')} />
              )}
              {original.unknown && (
                <Tooltip
                  content={t(
                    'labs.table.tooltip-unknown',
                    'Enabled in the server configuration but not defined by this version of Grafana'
                  )}
                >
                  <span>
                    <Badge color="orange" text={t('labs.table.badge-unknown', 'Unknown')} />
                  </span>
                </Tooltip>
              )}
            </Stack>
            {original.description && (
              <Text variant="bodySmall" color="secondary">
                {original.description}
              </Text>
            )}
          </Stack>
        ),
      },
      {
        id: 'stage',
        header: t('labs.table.header-stage', 'Stage'),
        disableGrow: true,
        sortType: 'alphanumeric' as const,
        cell: ({ row: { original } }: CellProps<Row>) => <StageBadge stage={original.stage} />,
      },
      {
        id: 'enabled',
        header: t('labs.table.header-server', 'Server'),
        disableGrow: true,
        cell: ({ row: { original } }: CellProps<Row>) =>
          original.enabled ? (
            <Badge color="green" icon="check" text={t('labs.table.server-enabled', 'Enabled')} />
          ) : (
            <Text color="secondary">{t('labs.table.server-disabled', 'Disabled')}</Text>
          ),
      },
      {
        id: 'effective',
        header: t('labs.table.header-browser', 'In this browser'),
        disableGrow: true,
        cell: ({ row: { original } }: CellProps<Row>) => (
          <Stack alignItems="center" gap={1}>
            <Switch
              value={original.effective}
              aria-label={t('labs.table.aria-label-toggle', 'Toggle {{name}}', { name: original.name })}
              onChange={(e) =>
                updateOverrides(setOverride(overrides, original.name, e.currentTarget.checked, original.enabled))
              }
            />
            {original.overridden && (
              <>
                <Badge color="purple" text={t('labs.table.badge-overridden', 'Overridden')} />
                <IconButton
                  name="history"
                  size="sm"
                  tooltip={t('labs.table.tooltip-reset', 'Reset to server value')}
                  onClick={() =>
                    updateOverrides(setOverride(overrides, original.name, original.enabled, original.enabled))
                  }
                />
              </>
            )}
          </Stack>
        ),
      },
    ],
    [overrides, styles, updateOverrides]
  );

  return (
    <Page navId="labs">
      <Page.Contents>
        <Stack direction="column" gap={2}>
          <Alert severity="info" title={t('labs.info.title', 'How Labs works')}>
            <Stack direction="column" gap={1}>
              <div>
                <Trans i18nKey="labs.info.server">
                  The Server column shows toggles set in the <code>[feature_toggles]</code> configuration section.
                  Changing them requires editing the configuration and restarting Grafana.
                </Trans>
              </div>
              <div>
                <Trans i18nKey="labs.info.browser">
                  Use the switches to override a toggle for the Grafana frontend in this browser only. Overrides apply
                  after a page reload and don&apos;t change server-side behavior or affect other users.
                </Trans>
              </div>
            </Stack>
          </Alert>

          {needsReload && (
            <Alert severity="warning" title={t('labs.reload.title', 'Reload to apply your changes')}>
              <Stack justifyContent="space-between" alignItems="center" gap={2}>
                <Trans i18nKey="labs.reload.body">Grafana reads feature toggle overrides when the page loads.</Trans>
                <Button variant="secondary" size="sm" icon="sync" onClick={() => window.location.reload()}>
                  {t('labs.reload.button', 'Reload now')}
                </Button>
              </Stack>
            </Alert>
          )}

          <Stack justifyContent="space-between" alignItems="center" wrap="wrap" gap={2}>
            <Stack alignItems="center" gap={2} wrap="wrap">
              <div className={styles.search}>
                <FilterInput
                  placeholder={t('labs.filter.placeholder', 'Search by name or description')}
                  value={query}
                  onChange={setQuery}
                />
              </div>
              <RadioButtonGroup<StateFilter>
                value={stateFilter}
                onChange={setStateFilter}
                options={[
                  { label: t('labs.filter.all', 'All'), value: 'all' },
                  { label: t('labs.filter.enabled', 'Enabled'), value: 'enabled' },
                  { label: t('labs.filter.disabled', 'Disabled'), value: 'disabled' },
                  { label: t('labs.filter.overridden', 'Overridden'), value: 'overridden' },
                ]}
              />
            </Stack>
            <Stack alignItems="center" gap={2}>
              {!loading && (
                <Text color="secondary">
                  {t('labs.summary', '{{enabled}} of {{total}} enabled', {
                    enabled: enabledCount,
                    total: rows.length,
                  })}
                </Text>
              )}
              <Button
                variant="secondary"
                icon="history"
                disabled={overrideCount === 0}
                onClick={() => updateOverrides({})}
              >
                {t('labs.reset-all', 'Reset all overrides')}
              </Button>
            </Stack>
          </Stack>

          {error && (
            <Alert severity="error" title={t('labs.error.title', 'Failed to load feature toggles')}>
              {error.message}
            </Alert>
          )}

          {loading && <Text color="secondary">{t('labs.loading', 'Loading feature toggles...')}</Text>}

          {!loading && !error && filteredRows.length === 0 && (
            <EmptyState variant="not-found" message={t('labs.empty', 'No feature toggles match your filters')} />
          )}

          {!loading && filteredRows.length > 0 && (
            <InteractiveTable columns={columns} data={filteredRows} getRowId={(row) => row.name} />
          )}
        </Stack>
      </Page.Contents>
    </Page>
  );
}

function StageBadge({ stage }: { stage?: string }) {
  const stages: Record<string, { text: string; color: BadgeColor }> = {
    experimental: { text: t('labs.stage.experimental', 'Experimental'), color: 'orange' },
    privatePreview: { text: t('labs.stage.private-preview', 'Private preview'), color: 'purple' },
    preview: { text: t('labs.stage.public-preview', 'Public preview'), color: 'blue' },
    GA: { text: t('labs.stage.ga', 'GA'), color: 'green' },
    deprecated: { text: t('labs.stage.deprecated', 'Deprecated'), color: 'red' },
  };
  const match = stage ? stages[stage] : undefined;
  if (!match) {
    return <Text color="secondary">-</Text>;
  }
  return <Badge color={match.color} text={match.text} />;
}

function isSameOverrides(a: FeatureToggleOverrides, b: FeatureToggleOverrides) {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && a[key] === b[key]);
}

const getStyles = (theme: GrafanaTheme2) => ({
  name: css({
    fontSize: theme.typography.bodySmall.fontSize,
  }),
  search: css({
    width: theme.spacing(40),
  }),
});

export default LabsPage;
