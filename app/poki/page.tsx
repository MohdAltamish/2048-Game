import type { Metadata } from 'next';
import { PokiGameView } from '@/components/PokiGameView';

export const metadata: Metadata = {
  title: '2048 Fusion — Play Instant Puzzle',
  description:
    'Clean, instant-play 2048 Fusion with 4×4, 3×3 Sprint, 5×5 Marathon, Time Attack, Daily Challenge, power-ups, and leaderboard.',
};

export default function PokiPage() {
  return <PokiGameView />;
}
