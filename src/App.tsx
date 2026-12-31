import { lazyCourse } from './utils/lazyCourse';
import { hasUnreadable, hasUnsaved, retryStorage, subscribeStorage } from './store/storage';
import React from 'react';
import { AppProvider, useApp } from './store/AppContext';
import { CourseRecovery } from './components/CourseRecovery';
import { IslandLoading } from './components/IslandLoading';
import { TopBar } from './components/TopBar';
import { EyeCareOverlay } from './components/EyeCareOverlay';
import { CelebrationBurst } from './components/CelebrationBurst';
import { ConfettiCanvas } from './components/ConfettiCanvas';
import { HomePage } from './pages/HomePage';
import { SceneBoundary, supports3D } from './components/SceneBoundary';
const BrickGuide = React.lazy(() => import('./components/BrickGuide').then(m => ({ default:m.BrickGuide })));

const HanziIsland = lazyCourse(() => import('./pages/HanziIsland').then(m => ({ default: m.HanziIsland })));
const StoryHouse = lazyCourse(() => import('./pages/StoryHouse').then(m => ({ default: m.StoryHouse })));
const EnglishCorner = lazyCourse(() => import('./pages/EnglishCorner').then(m => ({ default: m.EnglishCorner })));
const MathIsland = lazyCourse(() => import('./pages/MathIsland').then(m => ({ default: m.MathIsland })));
const EncyclopediaHall = lazyCourse(() => import('./pages/EncyclopediaHall').then(m => ({ default: m.EncyclopediaHall })));
const BrickIsland = lazyCourse(() => import('./pages/BrickIsland').then(m => ({ default: m.BrickIsland })));
const PetHouse = lazyCourse(() => import('./pages/PetHouse').then(m => ({ default: m.PetHouse })));
const PracticePage = lazyCourse(() => import('./pages/PracticePage'));
const ParentCenter = lazyCourse(() => import('./pages/ParentCenter').then(m => ({ default: m.ParentCenter })));

function BrickPage() {
  const { state,setActiveTab } = useApp();
  const flat = !!state.settings.flatMode;
  const [available, setAvailable] = React.useState(()=>!flat && supports3D());
  const [attempt, retry] = React.useState(0);
  if (flat) return <BrickGuide back={() => setActiveTab('home')} />;
  const guide = <BrickGuide back={() => setActiveTab('home')} retry={() => {
    setAvailable(supports3D());
    retry(n => n + 1);
  }} />;
  return available ? (
    <SceneBoundary key={attempt} fallback={guide}>
      <BrickIsland onUnavailable={() => setAvailable(false)} />
    </SceneBoundary>
  ) : guide;
}

const pageNames = {
  home:'奇幻岛', hanzi:'汉字岛', story:'故事屋', english:'英语角', math:'数学岛',
  encyclopedia:'百科馆', blocks:'积木岛', pet:'萌宠屋', parent:'家长中心', practice:'每日练习',
};

const AppShell: React.FC = () => {
  const { activeTab, setActiveTab, eyeCareLocked, practiceIds } = useApp();
  const main = React.useRef<HTMLElement>(null);
  React.useEffect(()=>{
    // Consume once, including when the next request fails. Never auto-reload.
    try {
      const tab = sessionStorage.getItem('island:retry');
      if (!tab) return;
      sessionStorage.removeItem('island:retry');
      if (tab !== 'practice' && Object.hasOwn(pageNames,tab)) setActiveTab(tab as keyof typeof pageNames);
    } catch { /* The home page remains usable without session storage. */ }
  },[setActiveTab]);
  const previousTab = React.useRef(activeTab);
  React.useLayoutEffect(() => {
    if (previousTab.current === activeTab) return;
    previousTab.current = activeTab;
    main.current?.focus({preventScroll:true});
    window.scrollTo(0,0);
  },[activeTab]);
  const damaged = React.useSyncExternalStore(subscribeStorage, hasUnreadable);
  const unsaved = React.useSyncExternalStore(subscribeStorage, hasUnsaved);

  return (
    <>
    <div inert={eyeCareLocked} className="app-shell min-h-dvh flex flex-col bg-[#FFFDF7] text-[#1F2D3A]">
      <a className="skip-link" href="#island-content">跳到主要内容</a>
      <TopBar />
      <main id="island-content" ref={main} tabIndex={-1} aria-label={pageNames[activeTab]} className="flex-1">
        <SceneBoundary key={activeTab} fallback={<CourseRecovery destination={pageNames[activeTab]} />}>
          <React.Suspense fallback={<IslandLoading destination={pageNames[activeTab]} />}>
            {activeTab === 'home' && <HomePage />}
            {activeTab === 'hanzi' && <HanziIsland />}
            {activeTab === 'story' && <StoryHouse />}
            {activeTab === 'english' && <EnglishCorner />}
            {activeTab === 'math' && <MathIsland />}
            {activeTab === 'encyclopedia' && <EncyclopediaHall />}
            {activeTab === 'blocks' && <BrickPage />}
            {activeTab === 'pet' && <PetHouse />}
            {activeTab === 'practice' && <PracticePage key={practiceIds.join('|')} />}
            {activeTab === 'parent' && !eyeCareLocked && <ParentCenter />}
          </React.Suspense>
        </SceneBoundary>
      </main>
      {damaged && (
        <p role="alert" className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-lg rounded-xl p-3 bg-amber-100 text-amber-950 shadow-lg">
          部分记录无法读取，已暂停覆盖这些记录。请在家长中心恢复备份或检查浏览器存储权限。
        </p>
      )}
      {unsaved && !damaged && (
        <div role="alert" className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-lg rounded-xl p-3 bg-amber-100 text-amber-950 shadow-lg">
          部分进度未保存，请检查存储空间或在家长中心导出备份后再离开。
          <button className="font-bold p-2 underline" onClick={retryStorage}>重试保存</button>
        </div>
      )}
      <CelebrationBurst />
      <ConfettiCanvas />
    </div>
    {eyeCareLocked && <EyeCareOverlay />}
    </>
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
