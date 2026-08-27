// Hand-written types matching supabase/migrations/0001_init.sql and 0002_functions.sql.
// Once your Supabase project is live, you can regenerate this automatically with:
//   npx supabase gen types typescript --project-id <your-project-ref> > src/types/database.ts

type Timestamps = { created_at: string };

export interface ProfileRow extends Timestamps {
  id: string;
  user_id: string;
  business_name: string;
  owner_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  country: string | null;
  currency: string;
  updated_at: string;
}

export interface CategoryRow extends Timestamps {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
}

export interface SupplierRow extends Timestamps {
  id: string;
  user_id: string;
  name: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
}

export interface CustomerRow extends Timestamps {
  id: string;
  user_id: string;
  name: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
}

export interface ProductRow extends Timestamps {
  id: string;
  user_id: string;
  category_id: string | null;
  supplier_id: string | null;
  name: string;
  sku: string;
  description: string | null;
  unit: string;
  cost_price: number;
  selling_price: number;
  minimum_stock: number;
  current_stock: number;
  status: "active" | "archived";
  updated_at: string;
}

export interface SaleRow extends Timestamps {
  id: string;
  user_id: string;
  customer_id: string | null;
  sale_date: string;
  subtotal: number;
  discount: number;
  tax: number;
  total_amount: number;
  total_cost: number;
  total_profit: number;
  status: "completed" | "cancelled";
}

export interface SaleItemRow {
  id: string;
  sale_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  total_revenue: number;
  total_cost: number;
  total_profit: number;
}

export interface PurchaseRow extends Timestamps {
  id: string;
  user_id: string;
  supplier_id: string | null;
  purchase_date: string;
  total_cost: number;
  status: "completed" | "cancelled";
}

export interface PurchaseItemRow {
  id: string;
  purchase_id: string;
  product_id: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
}

export interface InventoryTransactionRow extends Timestamps {
  id: string;
  user_id: string;
  product_id: string;
  transaction_type: "PURCHASE" | "SALE" | "RETURN" | "ADJUSTMENT" | "INITIAL";
  quantity: number;
  reference_id: string | null;
  notes: string | null;
  transaction_date: string;
}

export interface InventoryStatusRow {
  product_id: string;
  user_id: string;
  name: string;
  sku: string;
  category_id: string | null;
  unit: string;
  cost_price: number;
  current_stock: number;
  minimum_stock: number;
  inventory_value: number;
  status: "healthy" | "low_stock" | "out_of_stock";
}

type GenericRelationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type TableDef<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: GenericRelationship[];
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      profiles: TableDef<
        ProfileRow,
        Partial<ProfileRow> & { user_id: string; business_name: string; owner_name: string }
      >;
      categories: TableDef<CategoryRow, Partial<CategoryRow> & { user_id: string; name: string }>;
      suppliers: TableDef<SupplierRow, Partial<SupplierRow> & { user_id: string; name: string }>;
      customers: TableDef<CustomerRow, Partial<CustomerRow> & { user_id: string; name: string }>;
      products: TableDef<
        ProductRow,
        Partial<ProductRow> & { user_id: string; name: string; sku: string; unit: string }
      >;
      sales: TableDef<SaleRow, Partial<SaleRow> & { user_id: string }>;
      sale_items: TableDef<SaleItemRow, Partial<SaleItemRow> & { sale_id: string; product_id: string }>;
      purchases: TableDef<PurchaseRow, Partial<PurchaseRow> & { user_id: string }>;
      purchase_items: TableDef<
        PurchaseItemRow,
        Partial<PurchaseItemRow> & { purchase_id: string; product_id: string }
      >;
      inventory_transactions: TableDef<
        InventoryTransactionRow,
        Partial<InventoryTransactionRow> & {
          user_id: string;
          product_id: string;
          transaction_type: string;
          quantity: number;
        }
      >;
    };
    Views: {
      inventory_status: { Row: InventoryStatusRow };
    };
    Functions: {
      record_sale: {
        Args: {
          p_customer_id: string | null;
          p_sale_date: string;
          p_discount: number;
          p_tax: number;
          p_items: unknown;
        };
        Returns: string;
      };
      cancel_sale: {
        Args: { p_sale_id: string };
        Returns: undefined;
      };
      record_purchase: {
        Args: {
          p_supplier_id: string | null;
          p_purchase_date: string;
          p_items: unknown;
        };
        Returns: string;
      };
      adjust_stock: {
        Args: {
          p_product_id: string;
          p_quantity: number;
          p_notes: string | null;
        };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
