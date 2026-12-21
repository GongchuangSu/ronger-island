import React, { useMemo } from 'react';
import { pinyin } from 'pinyin-pro';
import { useApp } from '../store/AppContext';

export interface PinyinToken {
  origin: string;
  pinyin: string;
  isZh: boolean;
}

export function getPinyinTokens(text: string): PinyinToken[] {
  if (!text) return [];
  return pinyin(text, { type: 'all' }).map((item) => ({
    origin: item.origin,
    pinyin: item.pinyin,
    isZh: item.isZh,
  }));
}

interface PinyinTextProps {
  text: string;
  className?: string;
  force?: boolean;
}

export const PinyinText: React.FC<PinyinTextProps> = ({ text, className = '', force }) => {
  const { state } = useApp();
  const enabled = force !== undefined ? force : state.settings.showPinyin;

  const tokens = useMemo(() => (enabled ? getPinyinTokens(text) : []), [text, enabled]);

  if (!enabled) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={`pinyin-prose ${className}`}>
      {tokens.map((t, idx) =>
        t.isZh && t.pinyin ? (
          <ruby key={idx} className="pinyin-ruby mx-[1px]">
            {t.origin}
            <rp>(</rp>
            <rt>{t.pinyin}</rt>
            <rp>)</rp>
          </ruby>
        ) : (
          <React.Fragment key={idx}>{t.origin}</React.Fragment>
        )
      )}
    </span>
  );
};
