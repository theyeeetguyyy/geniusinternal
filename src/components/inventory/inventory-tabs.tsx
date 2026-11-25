import { ModuleTabs } from "@/components/module-tabs";

export function InventoryTabs() {
  return (
    <ModuleTabs
      tabs={[
        { href: "/inventory", label: "Products", exact: true },
        { href: "/inventory/stock", label: "Stock movements", any: ["inventory.view"] },
        { href: "/inventory/suppliers", label: "Suppliers", any: ["inventory.view"] },
        { href: "/inventory/purchases", label: "Purchase orders", any: ["inventory.view"] },
        { href: "/inventory/setup", label: "Categories and locations", any: ["inventory.manage_products"] },
      ]}
    />
  );
}
