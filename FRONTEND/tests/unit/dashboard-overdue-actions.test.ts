import { describe, it, expect, beforeEach } from 'vitest';
import { demoStore } from '@/lib/services/demo-store';

describe('Dashboard Overdue Actions (Mark Delivered & Record Payment)', () => {
  beforeEach(() => {
    const state = demoStore.getState();
    state.customers = [];
    state.orders = [];
    state.order_items = [];
    state.payments = [];
    state.order_status_history = [];
  });

  it('marks an overdue order as delivered and settles its full balance', () => {
    const customer = demoStore.saveCustomer({
      name: 'Meera Joshi',
      phone: '9822334455',
    });

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 2);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    const order = demoStore.createOrder({
      customer_id: customer.id,
      order_date: yesterdayStr,
      delivery_date: yesterdayStr,
      priority: 'normal',
      items: [
        {
          garment_type: 'blouse',
          quantity: 1,
          unit_price: 850,
          total_price: 850,
          fabric_source: 'customer',
          reference_photos: [],
        },
      ],
      discount_amount: 0,
      advance_amount: 200,
      advance_payment_mode: 'cash',
    });

    // Initially overdue with ₹650 balance
    let stats = demoStore.getDashboardStats();
    expect(stats.overdueOrders).toHaveLength(1);
    expect(stats.overdueOrders[0].balance_amount).toBe(650);
    expect(stats.pendingPaymentsTotal).toBe(650);

    // 1st button: Mark Delivered
    const deliveredOrder = demoStore.updateOrderStatus(
      order.id,
      'delivered',
      'Marked as delivered from dashboard'
    );
    expect(deliveredOrder.status).toBe('delivered');

    // No longer in overdue list, still has ₹650 pending balance
    stats = demoStore.getDashboardStats();
    expect(stats.overdueOrders).toHaveLength(0);
    expect(stats.pendingPaymentsTotal).toBe(650);

    // 2nd button: Record Payment for remaining ₹650 balance
    const todayStr = new Date().toISOString().split('T')[0];
    demoStore.recordPayment({
      order_id: order.id,
      customer_id: customer.id,
      amount: deliveredOrder.balance_amount,
      payment_date: todayStr,
      payment_mode: 'cash',
      notes: 'Full balance recorded from dashboard',
    });

    const updatedOrder = demoStore.getOrderById(order.id)!;
    expect(updatedOrder.balance_amount).toBe(0);
    expect(updatedOrder.paid_amount).toBe(850);
    expect(updatedOrder.payment_status).toBe('paid');

    stats = demoStore.getDashboardStats();
    expect(stats.pendingDuesOrders).toHaveLength(0);
    expect(stats.pendingPaymentsTotal).toBe(0);
  });
});

