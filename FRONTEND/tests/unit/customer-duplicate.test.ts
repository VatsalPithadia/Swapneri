import { describe, it, expect, beforeEach } from 'vitest';
import {
  findDuplicateCustomer,
  normalizeCustomerName,
  normalizeCustomerPhone,
} from '@/lib/shared/validation/customer.schema';
import { demoStore } from '@/lib/services/demo-store';

describe('Customer Phone Sharing & Duplicate (Name + Mobile) Guard', () => {
  beforeEach(() => {
    // Clear existing customers in demo store before each test
    const state = demoStore.getState();
    state.customers = [];
  });

  it('normalizes customer name and phone consistently', () => {
    expect(normalizeCustomerName('  Pooja   Sharma  ')).toBe('pooja sharma');
    expect(normalizeCustomerPhone('+91 98223 34455')).toBe('9822334455');
    expect(normalizeCustomerPhone('09822334455')).toBe('9822334455');
  });

  it('allows multiple customers to share the same mobile number when their names differ', () => {
    const first = demoStore.saveCustomer({
      name: 'Pooja Sharma',
      phone: '9822334455',
    });
    const second = demoStore.saveCustomer({
      name: 'Neha Sharma',
      phone: '9822334455',
    });

    expect(first.phone).toBe('9822334455');
    expect(second.phone).toBe('9822334455');
    expect(demoStore.getCustomers()).toHaveLength(2);
  });

  it('allows the same customer name when mobile numbers are different', () => {
    demoStore.saveCustomer({
      name: 'Pooja Sharma',
      phone: '9822334455',
    });
    const second = demoStore.saveCustomer({
      name: 'Pooja Sharma',
      phone: '9811223344',
    });

    expect(second.name).toBe('Pooja Sharma');
    expect(demoStore.getCustomers()).toHaveLength(2);
  });

  it('blocks adding a customer with both the same name and mobile number (case/space/prefix insensitive)', () => {
    demoStore.saveCustomer({
      name: 'Pooja Sharma',
      phone: '9822334455',
    });

    expect(() =>
      demoStore.saveCustomer({
        name: '  pooja   sharma ',
        phone: '+91 9822334455',
      })
    ).toThrow(/already exists/i);
  });

  it('allows editing an existing customer without self-collision, while preventing collision with another customer', () => {
    const pooja = demoStore.saveCustomer({
      name: 'Pooja Sharma',
      phone: '9822334455',
    });
    const neha = demoStore.saveCustomer({
      name: 'Neha Sharma',
      phone: '9822334455',
    });

    // Updating Pooja's address with same name + phone should succeed
    const updatedPooja = demoStore.saveCustomer({
      id: pooja.id,
      name: 'Pooja Sharma',
      phone: '9822334455',
      address: 'Kothrud, Pune',
    });
    expect(updatedPooja.address).toBe('Kothrud, Pune');

    // Renaming Neha to Pooja Sharma while sharing the same phone should throw
    expect(() =>
      demoStore.saveCustomer({
        id: neha.id,
        name: 'Pooja Sharma',
        phone: '9822334455',
      })
    ).toThrow(/already exists/i);
  });

  it('ignores soft-deleted customers when checking duplicates', () => {
    const existing = [
      {
        id: 'cust-deleted',
        name: 'Pooja Sharma',
        phone: '9822334455',
        deleted_at: '2026-10-01T10:00:00.000Z',
      },
    ];

    expect(
      findDuplicateCustomer({ name: 'Pooja Sharma', phone: '9822334455' }, existing)
    ).toBeUndefined();
  });
});

