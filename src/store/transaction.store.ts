import { create } from 'zustand';

import { Transaction } from '@/lib/types';

interface TransactionState {
  selected: Transaction | null;
  setSelected: (tx: Transaction | null) => void;
}

export const useTransactionStore = create<TransactionState>((set) => ({
  selected: null,
  setSelected: (tx) => set({ selected: tx }),
}));
