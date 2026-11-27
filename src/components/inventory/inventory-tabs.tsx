import { ModuleTabs } from "@/components/module-tabs";

export function InventoryTabs() {
  return (
    <ModuleTabs
      tabs={[
        { href: "/inventory", label: "Items", exact: true },
        { href: "/inventory/purchases", label: "Purchases", any: ["inventory.purchase", "inventory.view_costs"] },
        { href: "/inventory/sales", label: "Sales", any: ["inventory.view"] },
        { href: "/inventory/stock", label: "Stock ledger", any: ["inventory.view"] },
        { href: "/inventory/suppliers", label: "Suppliers", any: ["inventory.view"] },
        { href: "/inventory/setup", label: "Setup", any: ["inventory.manage_products"] },
      ]}
    />
  );
}
