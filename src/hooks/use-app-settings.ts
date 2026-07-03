import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface Currency {
  code: string;
  name: string;
  symbol: string;
}

export interface AppSettings {
  transaction_categories: string[];
  currencies: Currency[];
}

const FALLBACK: AppSettings = {
  transaction_categories: [
    'Alimentation', 'Transport', 'Santé', 'Éducation',
    'Logement', 'Loisirs', 'Services', 'Salaires',
    'Investissement', 'Remboursement', 'Cotisation', 'Autre',
  ],
  currencies: [
    { code: 'XOF', name: 'Franc CFA (UEMOA)', symbol: 'FCFA' },
    { code: 'XAF', name: 'Franc CFA (CEMAC)', symbol: 'FCFA' },
    { code: 'EUR', name: 'Euro',              symbol: '€' },
    { code: 'USD', name: 'Dollar américain',  symbol: '$' },
    { code: 'GBP', name: 'Livre sterling',    symbol: '£' },
  ],
};

export function useAppSettings() {
  return useQuery({
    queryKey: ['app-settings'],
    queryFn: async (): Promise<AppSettings> => {
      try {
        const { data } = await api.get('/v1/settings');
        return {
          transaction_categories: data.transaction_categories ?? FALLBACK.transaction_categories,
          currencies: data.currencies ?? FALLBACK.currencies,
        };
      } catch {
        return FALLBACK;
      }
    },
    staleTime: 1000 * 60 * 60, // 1 heure — les settings changent rarement
    placeholderData: FALLBACK,
  });
}
