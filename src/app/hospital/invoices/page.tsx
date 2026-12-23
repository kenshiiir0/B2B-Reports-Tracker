import { HospitalPage, loadHospital } from "@/components/hospital";
import { HospitalInvoiceList } from "@/components/hospital-invoice-list";
import { parsePage } from "@/components/pager";
import { RepFilter } from "@/components/rep-filter";

export default async function HospitalInvoices({ searchParams }: { searchParams: Promise<{ ym?: string; rep?: string; p?: string }> }) {
  const data = await loadHospital(searchParams);
  const sp = await searchParams;
  const { h } = data;
  const people = [...h.people].sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  const options = [
    { value: "HOS", label: "HOS (all)" }, { value: "TeleSales", label: "TeleSales (all)" },
    ...people.map((p) => ({ value: `${p.group}|${p.name}`, label: `${p.group} | ${p.name}` })),
  ];
  // someone picked in another month who has no invoices in this one stays visible in the filter
  if (sp.rep && !options.some((o) => o.value === sp.rep)) options.push({ value: sp.rep, label: sp.rep.replace("|", " | ") });
  return (
    <HospitalPage title="Invoices" data={data} filter={<RepFilter reps={[]} value={sp.rep ?? ""} extra={options} allLabel="Both divisions" />}>
      <HospitalInvoiceList year={data.year} month={data.month} asOf={h.asOf} rep={sp.rep} page={parsePage(sp.p)} query={sp} />
    </HospitalPage>
  );
}
