import { describe, expect, it } from 'vitest';
import { computeOrderBalance, computeOrderTotals, computeServiceValues } from '../../src/lib/orderCalculations';

describe('orderCalculations', () => {
  it('computes totals and balance from services and payments', () => {
    expect(computeOrderTotals([{ amount: 1200 }, { amount: 300.5 }])).toBe(1500.5);
    expect(computeOrderBalance(1500.5, 500.25)).toBe(1000.25);
  });

  it('fills flat pricing amount from the default rate and quantity', () => {
    const result = computeServiceValues(
      {
        services_id: 11,
        quantity: 3,
        rate: 0,
        quantity_unit: 1,
        description: 'Front fascia',
        amount: 0,
        pricing_type: 1,
      },
      120
    );

    expect(result.rate).toBe(120);
    expect(result.amount).toBe(360);
  });

  it('derives service-based rate from the amount and quantity', () => {
    const result = computeServiceValues({
      services_id: 11,
      quantity: 4,
      rate: 0,
      quantity_unit: 1,
      description: 'Front fascia',
      amount: 1000,
      pricing_type: 2,
    });

    expect(result.rate).toBe(250);
    expect(result.amount).toBe(1000);
  });
});
