import { useState, useSyncExternalStore } from 'react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Segmented } from '../../components/ui/Segmented';
import { isAndroid, isIOS, isStandalone } from '../../lib/platform';
import { canPromptInstall, promptInstall, subscribeInstall } from './installPrompt';

type Platform = 'ios' | 'android';

function PhoneFrame({ children, caption }: { children: React.ReactNode; caption: string }) {
  return (
    <figure className="flex flex-col items-center">
      <div className="relative h-[200px] w-[112px] rounded-[22px] border-[5px] border-ink/85 bg-surface shadow-card">
        <div className="absolute left-1/2 top-1.5 h-1.5 w-8 -translate-x-1/2 rounded-full bg-ink/80" />
        {children}
      </div>
      <figcaption className="mt-2 max-w-[120px] text-center text-[12px] leading-snug text-ink-soft">{caption}</figcaption>
    </figure>
  );
}

function IOSIllustration() {
  return (
    <div className="flex justify-center gap-4" aria-hidden="true">
      <PhoneFrame caption="1. Tap Share in Safari">
        <div className="absolute inset-x-0 bottom-0 flex h-9 items-center justify-around rounded-b-[16px] border-t border-line bg-white">
          <span className="h-1.5 w-1.5 rounded-full bg-line" />
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-100 text-brand-800 ring-2 ring-brand-500">
            <Icon name="share" size={16} />
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-line" />
        </div>
      </PhoneFrame>
      <PhoneFrame caption="2. Choose “Add to Home Screen”">
        <div className="absolute inset-x-1.5 bottom-2 space-y-1 rounded-xl bg-white p-1.5 shadow">
          <div className="h-3 rounded bg-line/70" />
          <div className="flex h-5 items-center gap-1 rounded bg-brand-100 px-1 text-[7px] font-semibold text-brand-800 ring-1 ring-brand-500">
            <Icon name="plus" size={8} /> Add to Home Screen
          </div>
          <div className="h-3 rounded bg-line/70" />
        </div>
      </PhoneFrame>
    </div>
  );
}

function AndroidIllustration() {
  return (
    <div className="flex justify-center gap-4" aria-hidden="true">
      <PhoneFrame caption="1. Tap ⋮ in Chrome">
        <div className="absolute inset-x-0 top-4 flex h-6 items-center justify-between px-2">
          <div className="h-3 w-14 rounded bg-line" />
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-100 text-[13px] font-bold text-brand-800 ring-2 ring-brand-500">⋮</span>
        </div>
      </PhoneFrame>
      <PhoneFrame caption="2. Tap “Install app”">
        <div className="absolute right-1 top-9 w-[80px] space-y-1 rounded-lg bg-white p-1.5 shadow">
          <div className="h-2.5 rounded bg-line/70" />
          <div className="flex h-5 items-center rounded bg-brand-100 px-1 text-[7px] font-semibold text-brand-800 ring-1 ring-brand-500">Install app</div>
          <div className="h-2.5 rounded bg-line/70" />
        </div>
      </PhoneFrame>
    </div>
  );
}

export function InstallGuide() {
  const [platform, setPlatform] = useState<Platform>(isAndroid() ? 'android' : 'ios');
  const promptable = useSyncExternalStore(subscribeInstall, canPromptInstall);
  const installed = isStandalone();

  if (installed) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-brand-50 p-4 text-brand-900">
        <Icon name="check" className="shrink-0" />
        <p className="text-[15px]">SalaryPots is installed. Your data is protected from browser clean-ups.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {promptable && (
        <Button size="lg" full icon="download" onClick={() => void promptInstall()}>
          Install SalaryPots
        </Button>
      )}
      <Segmented
        label="Device"
        value={platform}
        onChange={setPlatform}
        options={[
          { value: 'ios', label: 'iPhone' },
          { value: 'android', label: 'Android' },
        ]}
      />
      {platform === 'ios' ? <IOSIllustration /> : <AndroidIllustration />}
      {platform === 'ios' && (
        <p className="rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900">
          {isIOS() ? 'Important on iPhone: ' : 'On iPhone: '}Safari can delete data for websites you haven’t opened in 7 days.
          Apps on your Home Screen are kept.
        </p>
      )}
    </div>
  );
}
