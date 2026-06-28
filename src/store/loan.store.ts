import { create } from 'zustand';

import { Loan } from '@/lib/types';

interface LoanState {
  selected: Loan | null;
  setSelected: (loan: Loan | null) => void;
}

export const useLoanStore = create<LoanState>((set) => ({
  selected: null,
  setSelected: (loan) => set({ selected: loan }),
}));
