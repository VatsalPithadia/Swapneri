// ==============================================================================
// lib/services/customers.service.ts
// Customer Data Access Layer (Supabase with Demo fallback)
// ==============================================================================

import { Customer } from '../shared/types/database';
import { CustomerFormData, findDuplicateCustomer } from '../shared/validation/customer.schema';
import { demoStore } from './demo-store';
import { supabase } from '../supabase/client';

function isLiveSupabase(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return Boolean(url && !url.includes('placeholder.supabase.co'));
}

export const customersService = {
  async getAll(): Promise<Customer[]> {
    if (isLiveSupabase()) {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    }
    return demoStore.getCustomers();
  },

  async getById(id: string): Promise<Customer | null> {
    if (isLiveSupabase()) {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;
      return data;
    }
    return demoStore.getCustomerById(id) || null;
  },

  async create(data: CustomerFormData): Promise<Customer> {
    const cleanName = data.name.trim().replace(/\s+/g, ' ');
    const cleanPhone = data.phone.trim();

    if (isLiveSupabase()) {
      const { data: existingCustomers, error: fetchError } = await supabase
        .from('customers')
        .select('id, name, phone, deleted_at')
        .is('deleted_at', null);

      if (fetchError) throw fetchError;

      const duplicate = findDuplicateCustomer(
        { name: cleanName, phone: cleanPhone },
        existingCustomers || []
      );
      if (duplicate) {
        throw new Error(
          `Customer "${cleanName}" with mobile number ${cleanPhone} already exists.`
        );
      }

      const { data: newCustomer, error } = await supabase
        .from('customers')
        .insert({
          name: cleanName,
          phone: cleanPhone,
          alternate_phone: data.alternate_phone || null,
          address: data.address || null,
          birthday: data.birthday || null,
          anniversary: data.anniversary || null,
          notes: data.notes || null,
        })
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          if (error.message?.includes('idx_customers_shop_phone_unique')) {
            throw new Error(
              'Phone number already exists due to an older database rule. Please run migration 004_customer_name_phone_unique.sql in Supabase SQL Editor.'
            );
          }
          throw new Error(
            `Customer "${cleanName}" with mobile number ${cleanPhone} already exists.`
          );
        }
        throw error;
      }
      return newCustomer;
    }
    return demoStore.saveCustomer({ ...data, name: cleanName, phone: cleanPhone });
  },

  async update(id: string, data: Partial<CustomerFormData>): Promise<Customer> {
    const cleanData: Partial<CustomerFormData> = {
      ...data,
      ...(data.name !== undefined ? { name: data.name.trim().replace(/\s+/g, ' ') } : {}),
      ...(data.phone !== undefined ? { phone: data.phone.trim() } : {}),
    };

    if (isLiveSupabase()) {
      if (cleanData.name !== undefined || cleanData.phone !== undefined) {
        const current = await this.getById(id);
        const nextName = cleanData.name ?? current?.name ?? '';
        const nextPhone = cleanData.phone ?? current?.phone ?? '';

        const { data: existingCustomers, error: fetchError } = await supabase
          .from('customers')
          .select('id, name, phone, deleted_at')
          .is('deleted_at', null);

        if (fetchError) throw fetchError;

        const duplicate = findDuplicateCustomer(
          { id, name: nextName, phone: nextPhone },
          existingCustomers || []
        );
        if (duplicate) {
          throw new Error(
            `Customer "${nextName}" with mobile number ${nextPhone} already exists.`
          );
        }
      }

      const { data: updated, error } = await supabase
        .from('customers')
        .update({
          ...cleanData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new Error('A customer with this name and mobile number already exists.');
        }
        throw error;
      }
      return updated;
    }
    return demoStore.saveCustomer({ id, ...cleanData });
  },

  async delete(id: string): Promise<void> {
    if (isLiveSupabase()) {
      // 1. Fetch any orders belonging to this customer
      const { data: customerOrders } = await supabase
        .from('orders')
        .select('id')
        .eq('customer_id', id);

      const orderIds = (customerOrders || []).map((o: any) => o.id);

      // 2. Delete payments first (satisfies RESTRICT foreign keys)
      if (orderIds.length > 0) {
        await supabase.from('payments').delete().in('order_id', orderIds);
      }
      await supabase.from('payments').delete().eq('customer_id', id);

      // 3. Delete orders
      await supabase.from('orders').delete().eq('customer_id', id);

      // 4. Delete measurement profiles
      await supabase.from('measurement_profiles').delete().eq('customer_id', id);

      // 5. Delete customer record
      const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return;
    }
    demoStore.deleteCustomer(id);
  },

  async softDelete(id: string): Promise<void> {
    return this.delete(id);
  },
};
