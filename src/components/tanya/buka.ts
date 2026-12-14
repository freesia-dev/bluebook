import { useAuth } from '@/contexts/AuthContext';

/* Bagian kecil Tanya Bluebook yang dipakai di mana-mana (pencarian, dashboard)
   tanpa ikut memuat mesin Tanya yang besar. */

export const BUKA_TANYA = 'tanya-bluebook:buka';

/** Buka pop up Tanya Bluebook dari mana saja, opsional langsung dengan pertanyaan. */
export const bukaTanya = (teks?: string) => window.dispatchEvent(new CustomEvent(BUKA_TANYA, { detail: { teks } }));

/** Tanya Bluebook memakai data MLF, jadi hanya untuk peran yang boleh membuka Loan Monitoring. */
export const useBolehTanya = () => {
  const { permissions, isAuthenticated } = useAuth();
  return !!(isAuthenticated && (permissions.monitoring || permissions.executiveDashboard));
};
