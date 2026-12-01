'use client';
import { usePathname } from 'next/navigation';

// V2 Phase A: path-aware dual-track switcher. Keeps IELTS studio untouched
// while avoiding the redundant "职场英语 →" link when already on /workplace.
export default function TrackNav() {
  const pathname = usePathname() || '/';
  const inWorkplace = pathname.startsWith('/workplace');
  return (
    <nav aria-label="学习轨道切换" style={{ position: 'fixed', top: 10, right: 14, zIndex: 50, fontSize: 12.5 }}>
      {inWorkplace ? (
        <a href="/" style={{ color: '#0f6b5c', textDecoration: 'none', border: '1px solid #bfe0d6', background: '#e3f0ec', padding: '4px 12px', borderRadius: 999 }}>
          ← IELTS 备考
        </a>
      ) : (
        <a href="/workplace" style={{ color: '#0f6b5c', textDecoration: 'none', border: '1px solid #bfe0d6', background: '#e3f0ec', padding: '4px 12px', borderRadius: 999 }}>
          职场英语 →
        </a>
      )}
    </nav>
  );
}
