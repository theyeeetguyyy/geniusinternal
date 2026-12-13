"use client";

import { Wrench } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useAccess } from "@/lib/access";
import { istToday, ymd } from "@/lib/format";
import type { Project } from "@/lib/queries/projects";
import { useProjectServiceSite } from "@/lib/queries/service";
import { SiteDialog } from "./site-dialog";

/** On a project: open its service plant, or add the plant to service (details filled from the project). */
export function ProjectServiceButton({ p }: { p: Project }) {
  const access = useAccess();
  const canSee = access.canAny("service.view", "service.manage");
  const site = useProjectServiceSite(canSee ? p.id : "");
  const [open, setOpen] = useState(false);
  if (!canSee || site.isPending) return null;
  if (site.data)
    return (
      <Button asChild variant="outline">
        <Link href={`/service/${site.data.id}`}>
          <Wrench /> Service
        </Link>
      </Button>
    );
  if (!access.can("service.manage")) return null;
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Wrench /> Add to service
      </Button>
      {open ? (
        <SiteDialog
          site={null}
          prefill={{
            project_id: p.id,
            customer_name: p.client_name,
            phone: p.client_phone,
            address: p.address,
            city: p.city,
            kwp: p.kwp,
            install_date: p.completed_at ? ymd(p.completed_at) : istToday(),
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
