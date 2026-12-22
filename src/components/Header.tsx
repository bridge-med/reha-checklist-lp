import { config } from '../config';

export default function Header() {
  return (
    <header className="no-print border-b border-line">
      <div className="wrap flex items-center justify-between gap-3">
        <a href="#top" className="tap font-bold tracking-wide">{config.brand.name}</a>
        <a href="#download" className="tap text-sm underline underline-offset-4">配布資料</a>
      </div>
    </header>
  );
}
