import React, { useEffect, useMemo, useState } from 'react';
import { Download, Headphones, Lock, Mic, Printer, RotateCcw, ShieldCheck, Upload, Volume2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { HANZI_LIST } from '../data/hanziData';
import { ENGLISH_WORDS } from '../data/englishData';
import { BUILTIN_STORIES } from '../data/storyData';
import { playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakEn, speakZh } from '../utils/speech';
import { printFlashcards, printHanziWorksheet, printSudokuSheet } from '../utils/printableSheets';
import { assetUrl } from '../utils/asset';
import {
  clearSpeakingProgress,
  getSessionSpeakingRecords,
  getSpeakingStats,
  subscribeSessionSpeakingRecords,
} from '../utils/voiceRecorder';

export const ParentCenter: React.FC = () => {
  const { state, sessionSeconds, updateSettings, importStateJson, resetAllProgress } = useApp();

  // Math parent gate
  const [unlocked, setUnlocked] = useState(false);
  const [answer, setAnswer] = useState('');
  const [gateError, setGateError] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const [speakingTick, setSpeakingTick] = useState(0);

  useEffect(() => subscribeSessionSpeakingRecords(() => setSpeakingTick((n) => n + 1)), []);

  const speakingStats = useMemo(() => getSpeakingStats(), [speakingTick]);
  const sessionSpeakRecords = useMemo(() => getSessionSpeakingRecords(), [speakingTick]);

  const handleExportSpeakingLog = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      stats: speakingStats,
      sessionRecords: sessionSpeakRecords.map(({ audioUrl: _omit, ...rest }) => rest),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ronger-speaking-log-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const mathProblem = useMemo(() => {
    const a = Math.floor(Math.random() * 6) + 4;
    const b = Math.floor(Math.random() * 5) + 4;
    return { a, b, result: a * b };
  }, []);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(answer.trim()) === mathProblem.result) {
      playSuccess();
      setUnlocked(true);
      setGateError(false);
    } else {
      playTryAgain();
      setGateError(true);
    }
  };

  const masteredList = useMemo(
    () => HANZI_LIST.filter((h) => state.hanziProgress[h.char]?.mastered),
    [state.hanziProgress]
  );

  const dueReviewList = useMemo(
    () => masteredList.filter((h) => (state.hanziProgress[h.char]?.nextReviewAt || 0) <= Date.now()),
    [masteredList, state.hanziProgress]
  );

  const totalTodayMinutes = useMemo(() => {
    const d = new Date();
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return state.dailyMinutes[key] || Math.floor(sessionSeconds / 60);
  }, [state.dailyMinutes, sessionSeconds]);

  const handleExport = () => {
    // Strip sensitive API key before exporting backup JSON
    const sanitizedState = {
      ...state,
      settings: {
        ...state.settings,
        ai: {
          ...state.settings.ai,
          apiKey: '',
        },
      },
    };
    const blob = new Blob([JSON.stringify(sanitizedState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ronger-island-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importStateJson(String(reader.result || ''));
      setImportMsg(ok ? '已成功恢复学习进度备份！' : '备份文件格式不正确，请检查后再试。');
    };
    reader.readAsText(file);
  };

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto px-4 pt-12 pb-28">
        <div className="bg-white rounded-[2rem] p-8 border border-[#E6DFD1] shadow-sm text-center animate-pop-in">
          <div className="relative w-24 h-24 mx-auto mb-4">
            <img
              src={assetUrl('/images/family-duo.jpg')}
              alt="父子专属头像"
              className="w-full h-full rounded-3xl object-cover border-3 border-[#F5D3A0] shadow-xs"
            />
            <div className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#248F5F] text-white flex items-center justify-center border-2 border-white shadow-xs">
              <Lock className="w-4 h-4" />
            </div>
          </div>
          <h1 className="text-2xl font-extrabold text-[#1F2D3A]">家长中心安全锁</h1>
          <p className="mt-2 text-[17px] text-[#526475]">
            为防止宝宝误改护眼计时与学习设置，请爸爸妈妈先算一题：
          </p>

          <form onSubmit={handleUnlock} className="mt-6 space-y-4">
            <div className="text-3xl font-extrabold text-[#1F2D3A] tabular-nums">
              {mathProblem.a} × {mathProblem.b} = ?
            </div>
            <input
              type="number"
              inputMode="numeric"
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                setGateError(false);
              }}
              placeholder="请输入正确答案"
              className="w-full px-4 py-3.5 rounded-2xl bg-[#FFFDF7] border border-[#D8CFC0] text-center text-xl font-bold text-[#1F2D3A] focus:outline-none focus:border-[#248F5F]"
            />
            {gateError && <p className="text-sm font-bold text-[#C94440]">答案不对哦，请再试一次。</p>}
            <button
              type="submit"
              className="btn-tactile w-full py-3.5 rounded-full bg-[#1F2D3A] hover:bg-[#334656] text-white font-extrabold text-[17px] cursor-pointer"
            >
              验证并进入家长中心
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-28 space-y-7">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={assetUrl('/images/family-duo.jpg')}
            alt="父子专属头像"
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-[#F5D3A0] shadow-xs shrink-0"
          />
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2D3A] flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7 text-[#248F5F] shrink-0" />
              <span>家长成长看板与设置</span>
            </h1>
            <p className="mt-0.5 text-sm sm:text-[17px] text-[#526475]">
              了解宝宝的幼小衔接学习进度、管理护眼时长，并打印离线纸质教具。
            </p>
          </div>
        </div>
      </div>

      {/* Learning Report Overview */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-[#E6DFD1]">
          <p className="text-sm font-bold text-[#526475]">已掌握汉字</p>
          <p className="mt-2 text-3xl font-extrabold text-[#E06D14] tabular-nums">
            {masteredList.length} <span className="text-base font-bold text-[#526475]">/ {HANZI_LIST.length}</span>
          </p>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-[#E6DFD1]">
          <p className="text-sm font-bold text-[#526475]">数独与奥数思维</p>
          <p className="mt-2 text-3xl font-extrabold text-[#D95D39] tabular-nums">
            {state.solvedMathIds.length}
            <span className="text-base font-bold text-[#526475]"> 题 · {state.completedSudoku} 局</span>
          </p>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-[#E6DFD1]">
          <p className="text-sm font-bold text-[#526475]">互动绘本已读</p>
          <p className="mt-2 text-3xl font-extrabold text-[#248F5F] tabular-nums">
            {state.completedStories.length}{' '}
            <span className="text-base font-bold text-[#526475]">
              / {BUILTIN_STORIES.length + state.aiStories.length}
            </span>
          </p>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-[#E6DFD1]">
          <p className="text-sm font-bold text-[#526475]">英语词汇 / 拼读</p>
          <p className="mt-2 text-3xl font-extrabold text-[#2B72B8] tabular-nums">
            {state.learnedEnglishWords.length}
            <span className="text-base font-bold text-[#526475]"> / {ENGLISH_WORDS.length} 词</span>
          </p>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-[#E6DFD1]">
          <p className="text-sm font-bold text-[#526475]">今日探索时长</p>
          <p className="mt-2 text-3xl font-extrabold text-[#1F2D3A] tabular-nums">
            {totalTodayMinutes} <span className="text-base font-bold text-[#526475]">分钟</span>
          </p>
        </div>
      </section>

      {/* Mastered & Review Hanzi Snapshot */}
      <section className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] space-y-4">
        <h2 className="text-xl font-extrabold text-[#1F2D3A]">识字与复习清单</h2>
        <div>
          <p className="text-sm font-bold text-[#526475] mb-2">
            已掌握的汉字（{masteredList.length} 字）：
          </p>
          {masteredList.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {masteredList.map((h) => (
                <span
                  key={h.char}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#ECF9F2] text-[#1C754D] font-hanzi text-2xl font-bold border border-[#BFE6D0]"
                >
                  {h.char}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[17px] text-[#526475]">宝宝还没有完成识字关卡，快去汉字岛试试第一个字吧！</p>
          )}
        </div>

        {dueReviewList.length > 0 && (
          <div className="pt-3 border-t border-[#EFEAE0]">
            <p className="text-sm font-bold text-[#B85408]">
              艾宾浩斯待复习建议：{dueReviewList.map((h) => h.char).join('、')}
            </p>
          </div>
        )}
      </section>

      {/* English Speaking Theater Stats & Local Voice Playback (Privacy-First) */}
      <section className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#EBF6FF] text-[#2B72B8] flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-[#1F2D3A]">英语情景开口与原声回听</h2>
              <p className="text-sm text-[#526475]">
                语音过关与图卡过关分开统计；录音仅暂存当前页面内存，绝不上传服务器，刷新自动清除。
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportSpeakingLog}
              disabled={speakingStats.totalSteps === 0 && sessionSpeakRecords.length === 0}
              className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F8F5EE] border border-[#E6DFD1] text-[#334656] text-xs font-extrabold disabled:opacity-45 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>导出开口记录</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                clearSpeakingProgress();
              }}
              disabled={speakingStats.totalSteps === 0 && sessionSpeakRecords.length === 0}
              className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs font-extrabold disabled:opacity-45 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>清除开口记录</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#ECF9F2] border border-[#BFE6D0] p-3.5 text-center">
            <p className="text-xs font-bold text-[#1C754D]">🎙️ 语音开口完成</p>
            <p className="mt-1 text-2xl font-black text-[#1C754D] tabular-nums">
              {speakingStats.voiceSteps} <span className="text-xs font-bold">步</span>
            </p>
          </div>
          <div className="rounded-2xl bg-[#EBF6FF] border border-[#C3E0FA] p-3.5 text-center">
            <p className="text-xs font-bold text-[#1D5B99]">🖼️ 图卡辅助完成</p>
            <p className="mt-1 text-2xl font-black text-[#1D5B99] tabular-nums">
              {speakingStats.pictureSteps} <span className="text-xs font-bold">步</span>
            </p>
          </div>
          <div className="rounded-2xl bg-[#FFF4E6] border border-[#F5D3A0] p-3.5 text-center">
            <p className="text-xs font-bold text-[#B85408]">🏆 完整通关轮次</p>
            <p className="mt-1 text-2xl font-black text-[#B85408] tabular-nums">
              {speakingStats.completedRounds} <span className="text-xs font-bold">轮</span>
            </p>
          </div>
        </div>

        {sessionSpeakRecords.length > 0 ? (
          <div className="space-y-2.5 pt-1">
            <p className="text-xs font-extrabold text-[#526475] flex items-center gap-1.5">
              <Headphones className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span>本次会话最近开口记录（共 {sessionSpeakRecords.length} 条）：</span>
            </p>
            <div className="space-y-2">
              {sessionSpeakRecords.slice(0, 6).map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl bg-[#FFFDF7] border border-[#EDE6D6] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-[#1F2D3A]">
                        {rec.sceneName} · {rec.stepLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          rec.verdict === 'complete'
                            ? 'bg-[#ECF9F2] text-[#1C754D]'
                            : 'bg-[#FFF4E6] text-[#B85408]'
                        }`}
                      >
                        {rec.method === 'picture'
                          ? '图卡完成'
                          : rec.verdict === 'complete'
                            ? '语音达标'
                            : '继续鼓励'}
                      </span>
                    </div>
                    <p className="text-xs text-[#526475] mt-0.5 truncate">
                      目标：<strong className="text-[#1F2D3A]">{rec.targetEnglish}</strong> · 记录：{rec.transcript}
                    </p>
                  </div>
                  {rec.audioUrl && (
                    <audio controls src={rec.audioUrl} className="h-8 w-full sm:w-52 shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#64748B]">
            本次打开页面暂无开口录音记录。带宝宝去「英语角 → 🧺 情景开口」录几句，回到这里就能回听宝宝可爱的英文原声啦！
          </p>
        )}
      </section>

      {/* One-Click A4 Printable Offline Worksheets */}
      <section className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-[#FFF4E6] text-[#E06D14] flex items-center justify-center shrink-0">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#1F2D3A]">一键打印 A4 离线纸质教具</h2>
            <p className="text-sm text-[#526475]">
              保护视力、把线上启蒙延伸到纸笔练习！支持直接打印或“存储为 PDF”。
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <button
            type="button"
            onClick={() => {
              playTap();
              const targetChars =
                masteredList.length >= 4 ? masteredList.slice(-8) : HANZI_LIST.slice(0, 8);
              printHanziWorksheet(targetChars, state.settings.childName);
            }}
            className="btn-tactile text-left p-4 rounded-2xl bg-[#FFFDF7] border border-[#E6DFD1] hover:border-[#E06D14] cursor-pointer space-y-1"
          >
            <div className="text-base font-extrabold text-[#1F2D3A]">✍️ 汉字田字格描红纸</div>
            <p className="text-xs text-[#526475]">
              自动选取{masteredList.length >= 4 ? '宝宝最近掌握的 8 个汉字' : '前 8 个启蒙汉字'}，含拼音、词组与范字描红格。
            </p>
          </button>

          <div className="p-4 rounded-2xl bg-[#FFFDF7] border border-[#E6DFD1] space-y-2">
            <div className="text-base font-extrabold text-[#1F2D3A]">🧩 纸质数独闯关单</div>
            <p className="text-xs text-[#526475]">每次点击即时生成全新不重复题单，底部附倒置参考答案：</p>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {([4, 6, 9] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => {
                    playTap();
                    printSudokuSheet(sz, state.settings.childName);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white text-xs font-extrabold cursor-pointer"
                >
                  打印 {sz}×{sz}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playTap();
              const learned = ENGLISH_WORDS.filter((w) => state.learnedEnglishWords.includes(w.id));
              const targetWords = learned.length >= 4 ? learned.slice(-8) : ENGLISH_WORDS.slice(0, 8);
              printFlashcards(targetWords, state.settings.childName);
            }}
            className="btn-tactile text-left p-4 rounded-2xl bg-[#FFFDF7] border border-[#E6DFD1] hover:border-[#2B72B8] cursor-pointer space-y-1"
          >
            <div className="text-base font-extrabold text-[#1F2D3A]">✂️ 可裁剪双语单词闪卡</div>
            <p className="text-xs text-[#526475]">
              8 张虚线裁剪卡片（含图、英语、中文与例句），可贴在家中物品上玩寻宝。
            </p>
          </button>
        </div>
      </section>

      {/* Child Profile, Eye-care & Audio Controls */}
      <section className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] space-y-6">
        <h2 className="text-xl font-extrabold text-[#1F2D3A]">宝贝昵称、护眼定时与语音</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-bold text-[#1F2D3A] mb-1.5">宝宝昵称（绒绒会这样喊 TA）</label>
            <input
              type="text"
              value={state.settings.childName}
              onChange={(e) => updateSettings({ childName: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#D8CFC0] text-[17px] font-semibold text-[#1F2D3A]"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-[#1F2D3A] mb-1.5">单次护眼休息提醒</label>
            <select
              value={state.settings.eyeCareMinutes}
              onChange={(e) => updateSettings({ eyeCareMinutes: Number(e.target.value) })}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#D8CFC0] text-[17px] font-semibold text-[#1F2D3A]"
            >
              <option value={15}>每 15 分钟温柔提醒（推荐）</option>
              <option value={20}>每 20 分钟温柔提醒</option>
              <option value={30}>每 30 分钟温柔提醒</option>
              <option value={0}>暂不开启定时锁</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#EFEAE0]">
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm font-bold text-[#1F2D3A] cursor-pointer">
              <input
                type="checkbox"
                checked={state.settings.soundEnabled}
                onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
                className="w-5 h-5 accent-[#248F5F]"
              />
              <span>开启趣味点击与奖励音效</span>
            </label>

            <label className="inline-flex items-center gap-2 text-sm font-bold text-[#1F2D3A] cursor-pointer">
              <input
                type="checkbox"
                checked={state.settings.bgmEnabled}
                onChange={(e) => updateSettings({ bgmEnabled: e.target.checked })}
                className="w-5 h-5 accent-[#248F5F]"
              />
              <span>开启轻柔八音盒背景音乐</span>
            </label>

            <label className="inline-flex items-center gap-2 text-sm font-bold text-[#1F2D3A] cursor-pointer">
              <input
                type="checkbox"
                checked={state.settings.showPinyin}
                onChange={(e) => updateSettings({ showPinyin: e.target.checked })}
                className="w-5 h-5 accent-[#248F5F]"
              />
              <span>显示汉字拼音标注（绘本与思维题）</span>
            </label>

            <div className="inline-flex bg-[#F3EFE6] p-1 rounded-xl">
              {[
                { label: '慢速启蒙', value: 0.78 },
                { label: '标准语速', value: 0.92 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    playTap();
                    updateSettings({ speechRate: opt.value });
                  }}
                  className={`px-3 py-1.5 rounded-lg text-sm font-bold cursor-pointer ${
                    Math.abs(state.settings.speechRate - opt.value) < 0.05
                      ? 'bg-[#248F5F] text-white'
                      : 'text-[#526475]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => speakZh('你好呀，我是小兔子绒绒，中文朗读很清晰！')}
              className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#ECF9F2] text-[#1C754D] font-bold text-sm cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>测中文语音</span>
            </button>
            <button
              type="button"
              onClick={() => speakEn('Hello! I am Rongrong the little rabbit!')}
              className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EBF6FF] text-[#1D5B99] font-bold text-sm cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>测英文语音</span>
            </button>
          </div>
        </div>
      </section>

      {/* Optional AI Story Maker Configuration */}
      <section className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] space-y-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1F2D3A]">可选：AI 魔法故事机配置</h2>
          <p className="text-sm text-[#526475] mt-1">
            所有密钥仅保存在您当前浏览器的本地存储（LocalStorage）中，不会上传到任何第三方中转服务器。不填写也可完整使用全部内置课程与绘本。
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-[#1F2D3A] mb-1">接口协议</label>
            <select
              value={state.settings.ai.provider}
              onChange={(e) => {
                const provider = e.target.value as 'openai' | 'gemini';
                updateSettings({
                  ai: {
                    ...state.settings.ai,
                    provider,
                    baseUrl:
                      provider === 'gemini'
                        ? 'https://generativelanguage.googleapis.com'
                        : 'https://api.openai.com/v1',
                    model: provider === 'gemini' ? 'gemini-2.0-flash' : 'gpt-4o-mini',
                  },
                });
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#D8CFC0] text-sm font-semibold text-[#1F2D3A]"
            >
              <option value="openai">OpenAI 兼容接口（DeepSeek / 通义 / 豆包 / OpenAI）</option>
              <option value="gemini">Google Gemini API</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#1F2D3A] mb-1">模型名称</label>
            <input
              type="text"
              value={state.settings.ai.model}
              onChange={(e) => updateSettings({ ai: { ...state.settings.ai, model: e.target.value } })}
              placeholder="例如 gpt-4o-mini 或 gemini-2.0-flash"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#D8CFC0] text-sm font-semibold text-[#1F2D3A]"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-[#1F2D3A] mb-1">接口地址 Base URL</label>
            <input
              type="text"
              value={state.settings.ai.baseUrl}
              onChange={(e) => updateSettings({ ai: { ...state.settings.ai, baseUrl: e.target.value } })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#D8CFC0] text-sm font-semibold text-[#1F2D3A]"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-[#1F2D3A] mb-1">API Key</label>
            <input
              type="password"
              value={state.settings.ai.apiKey}
              onChange={(e) => updateSettings({ ai: { ...state.settings.ai, apiKey: e.target.value } })}
              placeholder="输入您的 API Key（留空则仅用内置课程）"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#D8CFC0] text-sm font-semibold text-[#1F2D3A]"
            />
          </div>
        </div>
      </section>

      {/* Data Backup & Reset */}
      <section className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1F2D3A]">学习记录备份与管理</h2>
          {importMsg && <p className="mt-1 text-sm font-bold text-[#248F5F]">{importMsg}</p>}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF6FF] text-[#1D5B99] font-bold text-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>导出进度 JSON</span>
          </button>

          <label className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#ECF9F2] text-[#1C754D] font-bold text-sm cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>导入进度</span>
            <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
          </label>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('确定要清空所有学习记录并重新开始吗？')) {
                resetAllProgress();
              }
            }}
            className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FFF0F0] text-[#C94440] font-bold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>重置进度</span>
          </button>
        </div>
      </section>
    </div>
  );
};
