import React, { useState } from 'react';
import { Award, Heart, Sparkles, Star } from 'lucide-react';
import { PET_ACCESSORIES, PET_SNACKS, STICKERS } from '../data/petData';
import { useApp } from '../store/AppContext';
import { PinyinText } from '../components/PinyinText';
import { playCelebration, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakZh } from '../utils/speech';
import { assetUrl } from '../utils/asset';

const PAT_QUOTES = [
  '嘻嘻，摸摸长耳朵好舒服呀！我们今天一起学了好多本领！',
  '哇，你真是我最棒的探险好朋友！',
  '再多收集一点小星星，我们就可以换新帽子和脆甜胡萝卜啦！',
  '每天认几个新汉字、听听绘本，上小学一定超轻松！',
];

export const PetHouse: React.FC = () => {
  const { state, setActiveTab, feedPet, buyOrToggleAccessory } = useApp();
  const [petMessage, setPetMessage] = useState(
    `欢迎来到我的兔兔树屋，${state.settings.childName}！点点我可以和我聊天哦。`
  );

  const trail = [
    ['hanzi','汉字',Object.values(state.hanziProgress).filter(h=>h.mastered).length,1],
    ['story','绘本',state.completedStories.length,1],
    ['english','单词',state.learnedEnglishWords.length,10],
    ['math','数独',state.completedSudoku,1],
    ['encyclopedia','百科',state.learnedEncyclopediaIds.length,3],
    ['blocks','积木',state.completedBlueprints.length,1],
  ] as const;
  const badges = trail.filter(([, ,n,goal])=>n>=goal).length;
  const xpInCurrentLevel = state.pet.xp % 50;
  const xpPercent = Math.min(100, Math.round((xpInCurrentLevel / 50) * 100));

  const equippedHatObj = PET_ACCESSORIES.find((a) => a.id === state.pet.equippedHat);
  const equippedGlassesObj = PET_ACCESSORIES.find((a) => a.id === state.pet.equippedGlasses);

  const handlePatPet = () => {
    playTap();
    const quote = PAT_QUOTES[Math.floor(Math.random() * PAT_QUOTES.length)];
    setPetMessage(quote);
    speakZh(quote);
  };

  const handleFeed = (snack: (typeof PET_SNACKS)[number]) => {
    const ok = feedPet(snack.cost, snack.xpGain);
    if (ok) {
      playSuccess();
      setPetMessage(snack.reaction);
      speakZh(snack.reaction);
    } else {
      playTryAgain();
      const msg = `小星星还差一点点哦，去汉字岛、故事屋或英语角玩一关就能赚到星星啦！`;
      setPetMessage(msg);
      speakZh(msg);
    }
  };

  const handleAccessory = (acc: (typeof PET_ACCESSORIES)[number]) => {
    const res = buyOrToggleAccessory(acc.id, acc.slot, acc.cost);
    if (res === 'insufficient') {
      playTryAgain();
      const msg = `还差几颗小星星就可以解锁${acc.name}啦，加油哦！`;
      setPetMessage(msg);
      speakZh(msg);
    } else if (res === 'equipped') {
      playCelebration();
      const msg = `戴上${acc.name}真神气！谢谢你！`;
      setPetMessage(msg);
      speakZh(msg);
    } else {
      playTap();
      setPetMessage(`先把${acc.name}收进衣柜里吧！`);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-[#1F2D3A]">绒绒的萌宠小屋</h1>
        <p className="mt-1 text-[17px] text-[#526475]">
          用学习获得的小星星照顾小兔子绒绒、解锁小装扮，点亮全部荣誉贴纸。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Rongrong Bunny Companion Stage */}
        <div className="lg:col-span-5 bg-white rounded-[2rem] p-6 sm:p-8 border border-[#E6DFD1] shadow-sm text-center">
          <div className="flex items-center justify-between text-sm font-bold text-[#526475] mb-4">
            <span className="inline-flex items-center gap-1.5 text-[#7C4DFF]">
              <Heart className="w-4 h-4 fill-current" />
              亲密度 Lv.{state.pet.level}
            </span>
            <span className="tabular-nums">
              距离升级还差 {50 - xpInCurrentLevel} 点活力
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-[#F3EFE6] overflow-hidden mb-6">
            <div
              className="h-full rounded-full bg-[#248F5F] transition-[width] duration-300"
              style={{ width: `${xpPercent}%` }}
            />
          </div>

          {/* Mascot Avatar with live equipped emoji accessories */}
          <button
            type="button"
            onClick={handlePatPet}
            className="btn-tactile relative w-40 h-40 sm:w-56 sm:h-56 mx-auto rounded-[2rem] overflow-visible cursor-pointer block"
            aria-label="摸一摸小兔子绒绒"
          >
            <div className="w-full h-full rounded-[2rem] overflow-hidden border-4 border-[#F5D3A0] bg-[#FFF4E4] shadow-sm">
              <img
                src={assetUrl('/images/mascot-bunny.webp')}
                alt="小兔子绒绒"
                className="w-full h-full object-cover"
              />
            </div>
            {equippedHatObj && (
              <span
                className="absolute -top-6 left-1/2 -translate-x-1/2 text-6xl drop-shadow-sm pointer-events-none select-none"
                aria-hidden="true"
              >
                {equippedHatObj.emoji}
              </span>
            )}
            {equippedGlassesObj && (
              <span
                className="absolute top-[42%] left-1/2 -translate-x-1/2 text-5xl drop-shadow-xs pointer-events-none select-none"
                aria-hidden="true"
              >
                {equippedGlassesObj.emoji}
              </span>
            )}
          </button>

          <div className="mt-6 p-4 rounded-2xl bg-[#FFF4E6] border border-[#F5D3A0] text-[#1F2D3A] text-[17px] font-bold">
            “<PinyinText text={petMessage} />”
          </div>
          <p className="mt-2.5 text-sm text-[#526475]">点点绒绒的头像可以摸摸长耳朵互动哦</p>

          {/* Father & Son + Rongrong Keepsake Portrait */}
          <button
            type="button"
            onClick={() => {
              playCelebration();
              const cheer = `耶！爸爸、${state.settings.childName}和小兔子绒绒是最棒的奇幻岛探险小队！`;
              setPetMessage(cheer);
              speakZh(cheer);
            }}
            className="btn-tactile mt-5 w-full rounded-2xl bg-[#FFFDF7] border border-[#E6DFD1] p-3 flex items-center gap-3.5 text-left hover:border-[#E06D14] cursor-pointer"
          >
            <img
              src={assetUrl('/images/family-duo.webp')}
              alt="爸爸、宝贝与绒绒的专属合影"
              className="w-20 h-20 rounded-xl object-cover border-2 border-[#F5D3A0] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#E06D14]">📸 专属探险小队合影</div>
              <p className="text-sm font-extrabold text-[#1F2D3A] mt-0.5">
                爸爸 & {state.settings.childName} & 绒绒
              </p>
              <p className="text-xs text-[#526475] mt-0.5">
                点一点合影，听绒绒为你们加油打气！
              </p>
            </div>
          </button>
        </div>

        {/* Right: Snacks & Dress-up Shop */}
        <div className="lg:col-span-7 space-y-6">
          {/* Snacks */}
          <section className="bg-white rounded-[2rem] p-6 border border-[#E6DFD1] shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-extrabold text-[#1F2D3A]">给绒绒喂小零食</h2>
              <span className="inline-flex items-center gap-1 text-sm font-extrabold text-[#B85408] tabular-nums">
                <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
                当前星星：{state.stars}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {PET_SNACKS.map((snack) => (
                <button
                  key={snack.id}
                  type="button"
                  onClick={() => handleFeed(snack)}
                  className="btn-tactile p-4 rounded-2xl bg-[#FFFDF7] hover:bg-[#ECF9F2] border-2 border-[#E6DFD1] hover:border-[#248F5F] flex flex-col items-center text-center cursor-pointer"
                >
                  <span className="text-4xl">{snack.emoji}</span>
                  <span className="mt-2 font-extrabold text-base text-[#1F2D3A]">{snack.name}</span>
                  <span className="mt-1 text-sm font-bold text-[#B85408] tabular-nums">
                    {snack.cost} 颗星星 · +{snack.xpGain} 活力
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Accessories */}
          <section className="bg-white rounded-[2rem] p-6 border border-[#E6DFD1] shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-[#7C4DFF]" />
              <h2 className="text-xl font-extrabold text-[#1F2D3A]">绒绒的小衣柜</h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {PET_ACCESSORIES.map((acc) => {
                const owned = state.pet.ownedAccessories.includes(acc.id);
                const equipped =
                  state.pet.equippedHat === acc.id || state.pet.equippedGlasses === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => handleAccessory(acc)}
                    className={`btn-tactile p-4 rounded-2xl border-2 flex flex-col items-center text-center cursor-pointer ${
                      equipped
                        ? 'bg-[#F5F1FF] border-[#7C4DFF]'
                        : owned
                          ? 'bg-[#ECF9F2] border-[#BFE6D0]'
                          : 'bg-[#FFFDF7] border-[#E6DFD1] hover:border-[#7C4DFF]'
                    }`}
                  >
                    <span className="text-4xl">{acc.emoji}</span>
                    <span className="mt-2 font-extrabold text-sm text-[#1F2D3A]">{acc.name}</span>
                    <span className="mt-1 text-sm font-bold text-[#526475] tabular-nums">
                      {equipped ? '穿戴中（点击取下）' : owned ? '已拥有（点击穿戴）' : `${acc.cost} 颗星星解锁`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      <section className="lesson-trail mt-6">
        <h2 className="text-xl font-extrabold">绒绒探险护照 · {badges} / {trail.length}</h2>
        <p className="my-3">{badges===trail.length ? '全岛小向导！快去看看集齐的贴纸吧。' : '带绒绒去不同的小岛，收集第一枚贴纸吧。'}</p>
        <div className="flex flex-wrap gap-2">
          {trail.map(([tab,name,n,goal])=><button key={tab} onClick={()=>setActiveTab(tab)}>
            {n>=goal?'⭐ ':''}{name} {Math.min(n,goal)} / {goal}
          </button>)}
        </div>
      </section>
      {/* Sticker Honor Album */}
      <section className="mt-8 bg-white rounded-[2rem] p-6 sm:p-8 border border-[#E6DFD1] shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            <Award className="w-6 h-6 text-[#E06D14]" />
            <h2 className="text-2xl font-extrabold text-[#1F2D3A]">荣誉贴纸收集册</h2>
          </div>
          <span className="text-sm font-bold text-[#526475] tabular-nums">
            已点亮 {state.unlockedStickers.length} / {STICKERS.length} 枚
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {STICKERS.map((sticker) => {
            const unlocked = state.unlockedStickers.includes(sticker.id);
            return (
              <div
                key={sticker.id}
                className={`p-5 rounded-3xl border text-center ${
                  unlocked
                    ? 'bg-[#FFF9EB] border-[#F5D3A0]'
                    : 'bg-[#F7F5F0] border-[#E6DFD1] opacity-65'
                }`}
              >
                <span className={`text-5xl block ${unlocked ? '' : 'grayscale'}`}>{sticker.emoji}</span>
                <p className="mt-2.5 font-extrabold text-base text-[#1F2D3A]">{sticker.name}</p>
                <p className="mt-1 text-sm text-[#526475]">{sticker.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
