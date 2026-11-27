import { redirect } from "next/navigation";

export default function TemplatesPage() {
  redirect("/quotes?tab=templates");
}
