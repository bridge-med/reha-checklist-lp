import { config } from '../config';

const sheets = ['KPI チェックリスト', '日別 KPI 入力シート', '週次サマリー', '改善アクションリスト', '朝礼用ミニダッシュボード', 'KPI 定義集'];

const kpis = [
  '新患数', 'リハ処方数', '初回リハ実施数', '新患→初回リハ移行率', '継続率', 'キャンセル数', 'キャンセル率', '当日埋め戻し率', '実施単位数',
  'PT 別実施単位数', '予約枠稼働率', '空き枠数', 'PT 1 人あたり単位数', '計画書件数', '物療→運動器リハ転換数', '運動器リハ終了後の物療継続数',
  '150日上限に近い患者数', '終了患者数',
];

export default function DownloadSection() {
  return (
    <section id="download" aria-labelledby="download-h" className="no-print border-t border-line bg-wash">
      <div className="wrap py-12">
        <h2 id="download-h" className="h2">{config.product.title}</h2>
        <p className="mt-3 max-w-2xl">
          数字を日々記録するための、PDF と Google スプレッドシート雛形を無料で配布しています。上の点検とは別の資料です。
        </p>
        <dl className="facts mt-5 max-w-2xl">
          <dt>PDF</dt><dd>チェックリスト本編(A4・21ページ、KPI の解説と確認欄)</dd>
          <dt>スプレッドシート</dt><dd>{sheets.join('、')}など、全7シート</dd>
          <dt>受け取り方</dt>
          <dd>
            Google フォームを送信すると、次の画面に PDF とスプレッドシート雛形のリンクが出ます。メールを待たず、その画面で開いて保存してください。
            フォームでは、お名前・メールアドレス・所属と職種の入力が必須です。
          </dd>
          <dt>開くとき</dt>
          <dd>PDF はそのまま開けます。スプレッドシートを自分の Google ドライブにコピーするには、Google アカウントのログインが必要です。</dd>
        </dl>
        <details className="mt-4 max-w-2xl">
          <summary className="tap cursor-pointer underline underline-offset-4">扱う KPI 18個を見る</summary>
          <p className="meta">{kpis.join('、')}</p>
        </details>
        <div className="actions">
          <a href={config.cta.formUrl} className="btn btn-main">{config.cta.primaryLabel}</a>
        </div>
        <p className="meta mt-6 max-w-2xl">
          ※ 本書は、リハ部門の運営状況の把握を補助する資料です。診療報酬上の判断や算定要件の充足については、各クリニックの責任のもと、公式情報および所管行政・関係機関のガイダンスに基づいてご判断ください。
          <br />
          ※ メールアドレスは配信用途のみで使用します。第三者提供はしません。
        </p>
      </div>
    </section>
  );
}
