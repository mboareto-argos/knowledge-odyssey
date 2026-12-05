import { generateLedger, type LedgerConfig, type LedgerData } from './ledger';
import type { CurveData } from './models';
import { generateTablets, type TabletList, type TabletsConfig } from './reckoning';

/**
 * The Guardian's Gate data (ADR 0022): the config scripts/guardian-data.ts
 * draws from, kept here so the tests can regenerate the stored file and
 * compare.
 */
export interface GuardianConfig {
  readonly tablets: TabletsConfig;
  readonly ledger: LedgerConfig;
}
export interface GuardianData {
  readonly tablets: readonly TabletList[];
  readonly ledger: LedgerData;
}

export const GUARDIAN_CONFIG: GuardianConfig = {
  tablets: {
    seed: 22,
    lists: [
      { id: 'A', label: 'List A', hard: false },
      { id: 'B', label: 'List B', hard: false },
      { id: 'C', label: 'List C', hard: false },
      { id: 'H', label: 'The hard list', hard: true },
    ],
  },
  ledger: {
    seed: 22,
    clinic: { n: 400, prevalence: 0.3, train: 300, steps: 300, rate: 0.5 },
    copied: [2, 5, 8],
    fraud: { months: 12, perMonth: 500, merchants: 200, moveAfter: 9, ringSize: 5, ringShare: 0.022, ringFraud: 0.8, baseFraud: 0.002, minFrauds: 3, minRate: 0.1, trainShare: 0.75 },
  },
};

export const generateGuardian = (c: GuardianConfig, curve: CurveData): GuardianData => ({ tablets: generateTablets(c.tablets), ledger: generateLedger(c.ledger, curve) });
