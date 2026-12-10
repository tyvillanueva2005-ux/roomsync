import Link from "next/link";
import { notFound } from "next/navigation";
import { getHouseholdByCode } from "@/lib/data";
import ThemeToggle from "@/app/ui/ThemeToggle";
import { Tabs, CopyCode, RememberHousehold } from "./client-bits";

// Household pages always show the latest data.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { code } = await params;
  const household = await getHouseholdByCode(code);
  return { title: household ? `${household.name} · RoomSync` : "RoomSync" };
}

export default async function HouseholdLayout({ children, params }) {
  const { code } = await params;
  const household = await getHouseholdByCode(code);
  if (!household) notFound();

  return (
    <main>
      <RememberHousehold code={household.join_code} name={household.name} />
      <div className="topbar">
        <div>
          <Link href="/" className="brand">RoomSync</Link>
          <h1>{household.name}</h1>
        </div>
        <div className="topbar-right">
          <CopyCode code={household.join_code} />
          <ThemeToggle />
        </div>
      </div>
      <Tabs code={household.join_code} />
      {children}
    </main>
  );
}
