import { config } from '../config';

export default function Profile() {
  return (
    <section aria-labelledby="profile-h" className="no-print border-t border-line">
      <div className="wrap py-10">
        <h2 id="profile-h" className="h2">作った人</h2>
        <p className="mt-3 max-w-2xl">
          橋本 渉。理学療法士として臨床現場を経験し、大学院で評価の客観性と向き合い、いまは事業会社で医療経営の支援に関わっています。
        </p>
        <p className="meta mt-2">理学療法士・医科学修士・診療情報管理士(学習中)</p>
        <p className="mt-2 max-w-2xl">
          <a href={config.brand.note} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{config.brand.name}(note)</a>
          で、リハ部門のマネジメントや業務改善について書いています。
        </p>
      </div>
    </section>
  );
}
