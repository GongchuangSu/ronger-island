import React from 'react';
import { AppProvider, useApp } from './store/AppContext';
import { TopBar } from './components/TopBar';
import { EyeCareOverlay } from './components/EyeCareOverlay';
import { CelebrationBurst } from './components/CelebrationBurst';
import { ConfettiCanvas } from './components/ConfettiCanvas';
import { HomePage } from './pages/HomePage';
import { HanziIsland } from './pages/HanziIsland';
import { StoryHouse } from './pages/StoryHouse';
import { EnglishCorner } from './pages/EnglishCorner';
import { MathIsland } from './pages/MathIsland';
import { EncyclopediaHall } from './pages/EncyclopediaHall';
import { BrickIsland } from './pages/BrickIsland';
import { PetHouse } from './pages/PetHouse';
import { ParentCenter } from './pages/ParentCenter';

const AppShell: React.FC = () => {
  const { activeTab } = useApp();

  return (
    <div className="min-h-dvh flex flex-col bg-[#FFFDF7] text-[#1F2D3A]">
      <TopBar />
      <main className="flex-1">
        {activeTab === 'home' && <HomePage />}
        {activeTab === 'hanzi' && <HanziIsland />}
        {activeTab === 'story' && <StoryHouse />}
        {activeTab === 'english' && <EnglishCorner />}
        {activeTab === 'math' && <MathIsland />}
        {activeTab === 'encyclopedia' && <EncyclopediaHall />}
        {activeTab === 'blocks' && <BrickIsland />}
        {activeTab === 'pet' && <PetHouse />}
        {activeTab === 'parent' && <ParentCenter />}
      </main>
      <CelebrationBurst />
      <ConfettiCanvas />
      <EyeCareOverlay />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
};

export default App;
