import { profile,profileName,slots,switchProfile } from '../store/storage';
import { answerSeconds, useParentQuiz } from '../utils/useParentQuiz';
import { StorageManager } from '../components/StorageManager';
import { clearCategory } from '../store/cleanup';
import { validStory } from '../utils/storyValidation';
import { StoryWorkshop } from '../components/StoryWorkshop';
import { FamilyWeek } from '../components/FamilyWeek';
import { reviewTime, useHanziSchedule } from '../utils/useHanziSchedule';
import { LearningReport } from '../components/LearningReport';
import { OfflineCourses } from '../components/OfflineCourses';
import { exportBackup, parseBackup, restoreBackup, resetRecords, maxBackupBytes } from '../store/backup';
import { DEFAULT_STATE, emptyDailyQuest } from '../store/defaults';
import React, { useEffect, useMemo, useState } from 'react';
import { Download, Headphones, Lock, Mic, Printer, RotateCcw, ShieldCheck, Upload, Volume2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { HANZI_LIST } from '../data/hanziData';
import { ENGLISH_WORDS } from '../data/englishData';
import { totals } from '../data/courseIndex';
import { playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakEn, speakZh } from '../utils/speech';
import { printFlashcards, printHanziWorksheet, printSudokuSheet } from '../utils/printableSheets';
import { assetUrl } from '../utils/asset';
import {
  clearSessionSpeakingRecords,
  getSessionSpeakingRecords,
  getSpeakingStats,
  subscribeSessionSpeakingRecords,
} from '../utils/voiceRecorder';

export const ParentCenter: React.FC = () => {
  const [profileMessage,setProfileMessage] = useState('');
  const { state, updateSettings, applyRestoredState } = useApp();

  // Math parent gate
  const [unlocked, setUnlocked] = useState(false);
  const otherNames = useMemo(()=>unlocked ? slots.map(id=>id===profile?'':profileName(id)) : [],[unlocked]);
  const gate = useParentQuiz(true);
  const [workshopId, resetWorkshop] = useState(0);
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

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (gate.verify()) {
      playSuccess();
      setUnlocked(true);
    } else {
      playTryAgain();
    }
  };

  const {mastered:masteredList,due:dueReviewList,upcoming} = useHanziSchedule(state.hanziProgress);
  const unfinished = dueReviewList.filter(item=>state.hanziProgress[item.char].reviewMissed);

  const totalTodayMinutes = useMemo(() => {
    const d = new Date();
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return state.dailyMinutes[key] || 0;
  }, [state.dailyMinutes]);

  const readableStories = state.aiStories.filter(validStory);
  const unavailable = state.aiStories.length - readableStories.length;
  const handleExport = () => {
    if (unavailable && !window.confirm('有 ' + unavailable + ' 本旧绘本未通过校验。本机原件将保留，是否仅导出其余绘本和学习记录？')) return;
    let blob: Blob;
    try {
      blob = new Blob([exportBackup({...state, aiStories:readableStories})], { type: 'application/json' });
    } catch {
      setImportMsg('无法导出，请检查浏览器存储权限与学习记录格式。');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ronger-island-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > maxBackupBytes) throw new Error('备份文件不能超过 16 MB。');
      const plan = parseBackup(await file.text());
      const { main } = plan;
      const scope = plan.legacy ? '旧版备份将保留本机积木、地图与口语进度。' : '积木、地图与口语进度也会替换。';
      if (!window.confirm(`恢复 ${main.stars} 颗星、${Object.keys(main.hanziProgress).length} 个汉字记录、${main.artworks.length} 幅画？\n${scope}档案 ${profile} 的当前学习记录会被覆盖，AI 接口和密钥会清空，本次录音将移除。`)) return;
      restoreBackup(plan);
      resetWorkshop(id => id + 1);
      applyRestoredState(main);
      clearSessionSpeakingRecords();
      setImportMsg('已成功恢复学习进度备份！');
    } catch (err) {
      setImportMsg(err instanceof SyntaxError ? '备份文件不是有效的 JSON。' :
        err instanceof Error ? err.message : '恢复失败，请检查文件和浏览器存储权限。');
    }
  };

  const resetAllProgress = () => {
    try {
      resetRecords();
      resetWorkshop(id => id + 1);
      applyRestoredState({ ...DEFAULT_STATE, dailyQuest: emptyDailyQuest() });
      clearSessionSpeakingRecords();
      setImportMsg('已清空学习记录、作品、地图、口语记录及设置。');
    } catch {
      setImportMsg('清空失败，请检查存储权限。');
    }
  };

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto px-4 pt-12 pb-28">
        <div className="bg-white rounded-[2rem] p-8 border border-[#E6DFD1] shadow-sm text-center animate-pop-in">
          <div className="relative w-24 h-24 mx-auto mb-4">
            <img
              src={assetUrl('/images/family-duo.webp')}
              alt="父子专属头像"
              className="w-full h-full rounded-3xl object-cover border-3 border-[#F5D3A0] shadow-xs"
            />
            <div className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#248F5F] text-white flex items-center justify-center border-2 border-white shadow-xs">
              <Lock className="w-4 h-4" />
            </div>
          </div>
          <h1 className="text-2xl font-extrabold text-[#1F2D3A]">家长中心安全锁</h1>
          <p className="mt-2 text-[17px] text-[#526475]">
            为防止宝宝误改护眼计时与学习设置，请家长在 {answerSeconds} 秒内答对并提交。
          </p>

          {gate.quiz ? <form onSubmit={handleUnlock} className="mt-6 space-y-4">
            <div role="timer" className="font-bold tabular-nums text-[#92520F]">剩余 {gate.seconds} 秒</div>
            <div id="parent-equation" className="text-3xl font-extrabold text-[#1F2D3A] tabular-nums">
              {gate.quiz.a} × {gate.quiz.b} = ?
            </div>
            <input
              type="number"
              inputMode="numeric"
              value={gate.answer}
              autoFocus autoComplete="off" required
              onChange={e=>gate.edit(e.target.value)}
              aria-labelledby="parent-equation" aria-invalid={gate.error}
              placeholder="请输入正确答案"
              className="w-full px-4 py-3.5 rounded-2xl bg-[#FFFDF7] border border-[#D8CFC0] text-center text-xl font-bold text-[#1F2D3A] focus:outline-none focus:border-[#248F5F]"
            />
            {gate.error && <p role="alert" className="text-sm font-bold text-[#C94440]">答案不对哦，请再试一次。</p>}
            <button
              type="submit"
              className="btn-tactile w-full py-3.5 rounded-full bg-[#1F2D3A] hover:bg-[#334656] text-white font-extrabold text-[17px] cursor-pointer"
            >
              验证并进入家长中心
            </button>
          </form> : (
            <div className="mt-6 space-y-4">
              <p role="alert">{gate.notice}，请重新答题。</p>
              <button type="button" onClick={gate.start} className="btn-tactile w-full py-3.5 rounded-full bg-[#1F2D3A] text-white font-bold">
                重新出题
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-28 space-y-7">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={assetUrl('/images/family-duo.webp')}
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

      <nav aria-label="家长中心快捷入口" className="family-links">
        <a href="#daily-report">计划与报告</a>
        <a href="#reading-list">识字清单</a>
        <a href="#speaking">口语记录</a>
        <a href="#worksheets">打印教具</a>
        <a href="#preferences">护眼与语音</a>
        <a href="#story-workshop">创作绘本</a>
        <a href="#offline-lessons">离线课程</a>
        <a href="#backup">备份管理</a>
      </nav>
      <FamilyWeek key={state.dailyQuest.date}/>
      <LearningReport />
      {/* Learning Report Overview */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-[#E6DFD1]">
          <p className="text-sm font-bold text-[#526475]">已通关汉字</p>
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
              / {totals.stories + readableStories.length}
            </span>
          </p>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-[#E6DFD1]">
          <p className="text-sm font-bold text-[#526475]">已接触英语词卡</p>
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
      <section id="reading-list" tabIndex={-1} className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] space-y-4">
        <h2 className="text-xl font-extrabold text-[#1F2D3A]">识字与复习清单</h2>
        <div>
          <p className="text-sm font-bold text-[#526475] mb-2">
            已通关的汉字（{masteredList.length} 字）：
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

        {masteredList.length>0 && <div className="border-t border-[#EFEAE0] pt-4 space-y-3">
          <h3 className="font-bold">复习泡泡 · 已到期 {dueReviewList.length} 字</h3>
          {unfinished.length>0 && <p className="text-[#904807]">上次答错，等你订正 · {unfinished.map(h=>h.char).join('、')}</p>}
          {dueReviewList.length>0 && <p>到期顺序 · {dueReviewList.map(h=>h.char).join('、')}</p>}
          {upcoming.length>0 && <details className="bg-[#edf8f3] rounded-2xl px-4">
            <summary className="cursor-pointer py-3 font-bold text-[#175b4a]">
              下次复习 {reviewTime(state.hanziProgress[upcoming[0].char].nextReviewAt)} · 查看排期
            </summary>
            <ul className="divide-y divide-[#cce2d8] max-h-64 overflow-auto" aria-label="汉字复习排期" tabIndex={0}>
              {upcoming.map(({char})=>{
                const h=state.hanziProgress[char];
                return <li key={char} className="flex items-center justify-between flex-wrap gap-2 py-2">
                  <span className="font-hanzi text-2xl">{char}</span>
                  <span className="text-sm">{h.practiceCount>1 && h.reviewStage===0 && '订正后 · '}{reviewTime(h.nextReviewAt)}</span>
                </li>;
              })}
            </ul>
          </details>}
          <p className="text-sm text-[#526475]">首次通关或订正完成后，间隔 1 天再练。到期首次答对后依次间隔 3、7、14 天，最长 14 天。自由练习不改变排期。</p>
        </div>}
      </section>

      {/* English Speaking Theater Stats & Local Voice Playback (Privacy-First) */}
      <section id="speaking" tabIndex={-1} className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#EBF6FF] text-[#2B72B8] flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-[#1F2D3A]">英语情景开口与原声回听</h2>
              <p className="text-sm text-[#526475]">
                剧场录音与识别文字在应用中仅暂存于当前页面，刷新或清除记录后移除。选择浏览器识别时，语音可能发往浏览器服务商处理。仅本机录音可回听自评。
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
                if (!window.confirm('确定清除口语学习进度和本次录音吗？')) return;
                try {
                  clearCategory('speaking',state);
                  clearSessionSpeakingRecords();
                } catch { window.alert('清除失败，请检查存储权限。'); }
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
              <span className="block text-xs">另有自评 {speakingStats.selfSteps} 步</span>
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
                          : rec.method === 'self' ? '跟读自评' : rec.verdict === 'complete'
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
      <section id="worksheets" tabIndex={-1} className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] space-y-4">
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
              自动选取{masteredList.length >= 4 ? '已通关的汉字（最多 8 个）' : '前 8 个启蒙汉字'}，含拼音、词组与范字描红格。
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
      <section id="preferences" tabIndex={-1} className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] space-y-6">
        <h2 className="text-xl font-extrabold text-[#1F2D3A]">宝贝昵称、护眼定时与语音</h2>
        <p className="rounded-2xl bg-[#eff3fa] p-4 text-[#334965]">
          <strong>夜间休息 · 21:00 至次日 7:00</strong><br/>
          所有岛屿按设备时间休息。长按晚安页的「家长解锁」3 秒，在 {answerSeconds} 秒内答对乘法题并提交，可临时使用 10 或 30 分钟。护眼休息仍单独计时。
        </p>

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
              aria-label="单次护眼休息提醒"
              value={state.settings.eyeCareMinutes}
              onChange={(e) => updateSettings({ eyeCareMinutes: Number(e.target.value) })}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#D8CFC0] text-[17px] font-semibold text-[#1F2D3A]"
            >
              <option value={15}>每 15 分钟温柔提醒（推荐）</option>
              <option value={20}>每 20 分钟温柔提醒</option>
              <option value={30}>每 30 分钟温柔提醒</option>
              <option value={40}>每 40 分钟温柔提醒（默认）</option>
              <option value={0}>暂不开启定时锁</option>
            </select>
          </div>
          <label className="font-bold text-sm">休息结束方式
            <select className="mt-2 w-full rounded-xl border border-stone-300 p-3 bg-[#FFFDF7]"
              disabled={!state.settings.eyeCareMinutes}
              value={state.settings.restMinutes ?? 0}
              onChange={e=>updateSettings({restMinutes:Number(e.target.value) as 0|5|10})}>
              <option value={0}>由家长解锁</option>
              <option value={5}>休息 5 分钟后自动恢复</option>
              <option value={10}>休息 10 分钟后自动恢复</option>
            </select>
          </label>
          <p className="text-sm text-[#526475] self-center">只累计前台使用时间。计时保存在本机，离开或刷新后继续。休息时停止录音和朗读，家长可提前解锁。</p>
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

            <label className="inline-flex min-h-11 items-center gap-2 text-sm font-bold cursor-pointer">
              <input type="checkbox" className="size-5 accent-[#248F5F]"
                checked={state.settings.readPracticeAloud !== false}
                onChange={e=>updateSettings({readPracticeAloud:e.target.checked})}/>
              每日计划和复测自动朗读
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

      {unavailable>0 && <p role="alert">有 {unavailable} 本旧绘本结构不完整，已从故事屋隐藏。本机原件仍保留。</p>}
      <StoryWorkshop key={workshopId} />

      <section className="rounded-3xl bg-white border border-stone-200 p-5">
        <label className="flex gap-3 items-center font-bold text-lg">
          <input type="checkbox" className="size-5" checked={!!state.settings.flatMode}
            onChange={e=>updateSettings({flatMode:e.target.checked})}/>轻量平面模式
        </label>
        <p className="mt-2 text-sm text-[#526475]">仅显示平面地图和分步积木图纸，跳过 3D 引擎。可随时关闭，不会删除已有作品。</p>
      </section>
      <OfflineCourses />

      <section className="lesson-trail">
        <h2 className="text-xl font-extrabold">孩子的学习档案</h2>
        <p className="my-3">当前为档案 {profile}。切换会重新打开首页，未保存的操作会丢失。每份档案单独保存进度、作品和设置。</p>
        <div className="flex gap-2 flex-wrap">
          {slots.map(id=><button className="max-w-full break-all" key={id} aria-pressed={id===profile} disabled={id===profile}
            onClick={()=>{
              if (window.confirm('切换到档案 '+id+'？本次录音将清除，请先保存作品。')) setProfileMessage(switchProfile(id));
            }}>档案 {id} · {id===profile ? state.settings.childName : otherNames[id-1]}</button>)}
        </div>
        {profileMessage && <p role="alert">{profileMessage}</p>}
        <p className="my-3 text-sm">换设备时，请导出当前档案的 JSON，在新设备选好档案后导入。导入和重置只影响当前档案。档案保存在此浏览器，不会自动同步。</p>
      </section>
      {/* Data Backup & Reset */}
      <section id="backup" tabIndex={-1} className="bg-white rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1F2D3A]">学习记录备份与管理</h2>
          <p className="mt-2 text-sm text-[#526475]">备份包含学习进度、绘画、积木作品与草稿、地图、口语进度和设置。不会导出 AI 接口、密钥、录音和识别文字。</p>
          {importMsg && <p role="status" className="mt-1 text-sm font-bold">{importMsg}</p>}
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
              if (window.confirm('确定清空当前档案的所有学习记录、绘画、积木作品和草稿、地图、口语记录、本次录音及家长设置吗？此操作不能撤销。')) {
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
      <StorageManager speakingTick={speakingTick} />
    </div>
  );
};
