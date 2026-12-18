import { ModulePlaceholder } from "@/components/module-placeholder";

export default function Page() {
  return <ModulePlaceholder title={'Finance & Reports'} description={'Review profit, cash flow, inventory value and business performance.'} nextSteps={[
    'Calculate COGS from sold inventory',
    'Separate profit from cash flow',
    'Export reconciled reports'
  ]} />;
}
