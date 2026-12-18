import { ModulePlaceholder } from "@/components/module-placeholder";

export default function Page() {
  return <ModulePlaceholder title={'Purchases & Imports'} description={'Manage local purchases and China import batches.'} nextSteps={[
    'Record purchase items and quantities',
    'Allocate shared cargo cost proportionally',
    'Receive stock only once goods arrive'
  ]} />;
}
