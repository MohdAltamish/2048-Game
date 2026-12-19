import { Suspense } from 'react';
import { GameplayView } from '@/components/GameplayView';

function GameplayFallback() {
  return (
    <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 md:px-8 py-6 md:py-8 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
      <div className="lg:col-span-7 flex justify-center">
        <div className="w-full max-w-[358px] md:max-w-[480px] aspect-square bg-surface-high border-2 border-on-surface rounded-[12px]" />
      </div>
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="h-[88px] bg-surface-lowest border border-outline-variant rounded-[8px]" />
        <div className="h-[210px] bg-surface-lowest border border-outline-variant rounded-[8px]" />
      </div>
    </main>
  );
}

export default function PlayPage() {
  return (
    <Suspense fallback={<GameplayFallback />}>
      <GameplayView />
    </Suspense>
  );
}
