import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  approveBankAccount, confirmLegacyBankAccount, getBankReviewQueue, getBanks, getMyPayoutAccount, getSellerBankAccounts,
  recheckBankAccount, recheckLegacyBankAccounts, rejectBankAccount, saveBankAccount,
} from '../../lib/bankAccounts';
import { ADMIN_QUEUE, ORDERS, STATIC_LARGE } from '../../lib/queryPolicies';

export function useBanks(enabled = true) {
  // Bank list only changes when Flutterwave rotates its catalogue — treat as effectively static.
  return useQuery({ queryKey: ['banks'], queryFn: getBanks, enabled, ...STATIC_LARGE });
}

/** Signed-in user's payout account. ORDERS (60s) picked deliberately — the account can transition
 *  PENDING → APPROVED via an async backend recheck (or admin action) that the user cannot
 *  explicitly invalidate from the client. A re-mount within the minute still reuses the cache;
 *  anything longer than that refetches so the user sees their new status without a hard refresh. */
export function useMyPayoutAccount(enabled = true) {
  return useQuery({ queryKey: ['payout-account'], queryFn: getMyPayoutAccount, enabled, ...ORDERS });
}

export function useSaveBankAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ bankCode, accountNumber }: { bankCode: string; accountNumber: string }) => saveBankAccount(bankCode, accountNumber),
    onSuccess: (r) => { if (r) void qc.invalidateQueries({ queryKey: ['payout-account'] }); },
  });
}

export function useConfirmLegacyBankAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, bankCode }: { id: number; bankCode: string }) => confirmLegacyBankAccount(id, bankCode),
    onSuccess: (r) => { if (r) void qc.invalidateQueries({ queryKey: ['payout-account'] }); },
  });
}

export function useBankReviewQueue(enabled = true) {
  return useQuery({ queryKey: ['admin', 'bank-accounts', 'review'], queryFn: getBankReviewQueue, enabled, ...ADMIN_QUEUE });
}

export function useSellerBankAccounts(sellerId: number | null) {
  return useQuery({
    queryKey: ['admin', 'bank-accounts', 'seller', sellerId],
    queryFn: () => getSellerBankAccounts(sellerId!),
    enabled: sellerId != null,
    ...ADMIN_QUEUE,
  });
}

/** Admin decisions on an account; refreshes the review queue, seller panels and the payout queue. */
export function useBankAccountDecision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, note }: { id: number; action: 'approve' | 'reject' | 'recheck'; note?: string }) =>
      action === 'approve' ? approveBankAccount(id, note) : action === 'reject' ? rejectBankAccount(id, note ?? '') : recheckBankAccount(id),
    onSuccess: (r) => {
      if (!r) return;
      void qc.invalidateQueries({ queryKey: ['admin', 'bank-accounts'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'payouts'] });
    },
  });
}

export function useRecheckLegacyBankAccounts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: recheckLegacyBankAccounts,
    onSuccess: (r) => { if (r) void qc.invalidateQueries({ queryKey: ['admin', 'bank-accounts'] }); },
  });
}
