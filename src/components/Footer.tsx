import { config } from '../config';

export default function Footer() {
  return (
    <footer className="no-print border-t border-line">
      <div className="wrap py-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <div className="font-bold tracking-wide">
              {config.brand.name}
            </div>
            <div className="meta mt-1">
              {config.brand.tagline}
            </div>
            <p className="mt-2 max-w-md text-sm">
              {config.brand.description}
            </p>
          </div>
          <div className="flex flex-wrap gap-x-5 text-sm">
            <a
              href={config.brand.note}
              target="_blank"
              rel="noopener noreferrer"
              className="tap underline underline-offset-4"
            >
              note
            </a>
            <a
              href={config.brand.x}
              target="_blank"
              rel="noopener noreferrer"
              className="tap underline underline-offset-4"
            >
              X
            </a>
            <a
              href={config.brand.bridge}
              target="_blank"
              rel="noopener noreferrer"
              className="tap underline underline-offset-4"
            >
              BRIDGE
            </a>
            <a
              href={config.brand.github}
              target="_blank"
              rel="noopener noreferrer"
              className="tap underline underline-offset-4"
            >
              GitHub
            </a>
            <a
              href={config.brand.mail}
              className="tap underline underline-offset-4"
            >
              Mail
            </a>
          </div>
        </div>
        <div className="meta mt-8 max-w-2xl border-t border-line pt-5">
          リハ部門の数字整理・KPI ダッシュボード設計・AI / スプレッドシートを使った業務改善などについて、個別相談も準備中です。気になる方は note や X でお声がけください。
        </div>
        <div className="meta mt-3">
          © 2026 {config.brand.name}｜{config.brand.tagline}. 配布物の内容のコピーや再配布はお控えください。
        </div>
      </div>
    </footer>
  );
}
