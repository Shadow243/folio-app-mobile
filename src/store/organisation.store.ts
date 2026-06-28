import { create } from 'zustand';

interface OrgState {
  selectedOrgId: string | null;
  setSelectedOrgId: (id: string) => void;
  clearSelectedOrg: () => void;
}

export const useOrgStore = create<OrgState>((set) => ({
  selectedOrgId: null,
  setSelectedOrgId: (id) => set({ selectedOrgId: id }),
  clearSelectedOrg: () => set({ selectedOrgId: null }),
}));
