import { useQuery } from '@tanstack/react-query';
import { getMyVerificationStatus } from '../../lib/verification';
import { VERIFICATION } from '../../lib/queryPolicies';
import type { VerificationStatusInfo } from '../../types';

export function useMyVerificationStatus(enabled = true) {
  return useQuery<VerificationStatusInfo | null>({
    queryKey: ['verification', 'me'],
    queryFn: () => getMyVerificationStatus(),
    enabled,
    ...VERIFICATION,
  });
}