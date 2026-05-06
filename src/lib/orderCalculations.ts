type BillableAmount = {
  amount?: number | null;
};

type ServiceDraftValues = {
  services_id: number;
  quantity: number;
  rate: number;
  quantity_unit: number;
  description: string;
  amount: number;
  pricing_type: number;
};

const roundCurrency = (value: number) => Math.round(value * 100) / 100;

export function computeOrderTotals(items: BillableAmount[]): number {
  return items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
}

export function computeOrderBalance(totalServices: number, totalPayments: number): number {
  return roundCurrency(totalServices - totalPayments);
}

export function computeServiceValues(
  draft: ServiceDraftValues,
  defaultRate?: number
): ServiceDraftValues {
  const qty = Number(draft.quantity || 0);
  const hasRate = draft.rate !== undefined && draft.rate !== null && Number(draft.rate) !== 0;
  const hasAmount = draft.amount !== undefined && draft.amount !== null && Number(draft.amount) !== 0;
  let rate = hasRate ? Number(draft.rate) : undefined;
  let amount = hasAmount ? Number(draft.amount) : undefined;

  if (draft.pricing_type === 1) {
    if ((rate === undefined || rate === null) && defaultRate !== undefined) {
      rate = Number(defaultRate);
    }
    if ((amount === undefined || amount === null) && rate !== undefined && !Number.isNaN(rate)) {
      amount = roundCurrency(rate * qty);
    }
  } else {
    if ((rate === undefined || rate === null || rate === 0) && amount !== undefined && qty !== 0) {
      rate = roundCurrency(amount / qty);
    }
    if ((amount === undefined || amount === null) && rate !== undefined && !Number.isNaN(rate)) {
      amount = roundCurrency(rate * qty);
    }
  }

  return {
    ...draft,
    rate: Math.max(0, Number(rate ?? 0)),
    amount: Math.max(0, Number(amount ?? 0))
  };
}
