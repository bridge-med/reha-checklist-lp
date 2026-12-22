import { emptyRound, type Round } from './logic.ts';

/** 最初の画面に出す出力の例。架空の回答 */
export const SAMPLE: Round = {
  ...emptyRound(),
  answers: { 'slot-4': 'no', 'cancel-1': 'part', 'record-1': 'unknown' },
  ratings: { 'slot-4': { impact: 3, ease: 3 }, 'cancel-1': { impact: 2, ease: 3 }, 'record-1': { impact: 3, ease: 2 } },
  plans: { 'slot-4': { owner: '受付の担当', due: '', value: '', memo: '' } },
};
