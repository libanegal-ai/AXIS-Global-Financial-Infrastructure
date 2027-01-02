import { ForbiddenException } from '@nestjs/common';
import { assertNearProviderEligibility } from './near-intents.service';

describe('NEAR provider eligibility gate', () => {
  it('defaults to Somalia and fails closed', () => {
    expect(() => assertNearProviderEligibility({ enabled: undefined, userEligibilityVerified: undefined, operatorJurisdiction: undefined }))
      .toThrow(ForbiddenException);
  });
  it('blocks Somalia even when feature flags are enabled', () => {
    expect(() => assertNearProviderEligibility({ enabled: 'true', userEligibilityVerified: 'true', operatorJurisdiction: 'SO' }))
      .toThrow('No provider request was sent');
  });
  it('blocks unknown jurisdiction', () => {
    expect(() => assertNearProviderEligibility({ enabled: 'true', userEligibilityVerified: 'true', operatorJurisdiction: '???' }))
      .toThrow(ForbiddenException);
  });
  it('requires both provider enablement and verified user eligibility', () => {
    expect(() => assertNearProviderEligibility({ enabled: 'true', userEligibilityVerified: 'false', operatorJurisdiction: 'GB' }))
      .toThrow(ForbiddenException);
  });
  it('allows only explicitly enabled and verified eligible deployments', () => {
    expect(() => assertNearProviderEligibility({ enabled: 'true', userEligibilityVerified: 'true', operatorJurisdiction: 'GB' })).not.toThrow();
  });
});
