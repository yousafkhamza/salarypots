import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { InstallGuide } from './InstallGuide';

export default function InstallPage() {
  return (
    <>
      <PageHeader title="Add to Home Screen" back="/settings" />
      <Card className="p-4">
        <p className="mb-4 text-[15px] text-ink-soft">
          Installing makes SalaryPots open like an app, work offline, and keeps your data safer.
        </p>
        <InstallGuide />
      </Card>
    </>
  );
}
