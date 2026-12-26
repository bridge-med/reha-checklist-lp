import { TopList } from '../checkup/Report';
import { ALL_ITEMS } from '../checkup/logic';
import { SAMPLE } from '../checkup/sample';

export default function Hero() {
  return (
    <div id="top" className="no-print wrap grid gap-8 py-8 md:grid-cols-2 md:py-14">
      <div>
        <h1 className="text-[26px] font-bold leading-snug sm:text-[32px]">リハ部門を点検して、<br />直す順を決める</h1>
        <p className="mt-4">整形外科クリニックの院長・事務長・リハ責任者向けです。</p>
        <p className="mt-2">{ALL_ITEMS.length}項目に答え、気になる項目の大きさと着手のしやすさを選ぶと、直す順の上位3つが出ます。次の一歩・担当・期限つきで、印刷して渡せます。</p>
        <p className="meta mt-3">登録は不要です。回答はこのブラウザの中にだけ保存します。</p>
        <div className="actions">
          <a href="#check" className="btn btn-main">点検を始める</a>
          <a href="#download" className="btn">PDF・スプレッドシート</a>
        </div>
      </div>
      <figure className="sheet !mt-0">
        <figcaption className="meta mb-2">まとめの画面の例(架空の回答)</figcaption>
        <TopList round={SAMPLE} />
      </figure>
    </div>
  );
}
