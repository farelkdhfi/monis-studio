import Image from 'next/image';
import { Icon } from './icon';

export function SiteHeader({onBookings}:{onBookings:()=>void}) {
  return <header className="site-header">
    <div className="page-shell header-inner">
      <a className="wordmark" href="#studio" aria-label="MONIS Studio home"><Image src="/brand/monis-mark.svg" alt="" width={32} height={32} unoptimized style={{flexShrink:0}}/><span>monis<span className="wordmark-accent">.studio</span></span></a>
      <nav className="header-nav" aria-label="Main navigation"><a href="#studio" aria-current="page">Workspace studio</a><a href="#how-it-works">How it works</a></nav>
      <div className="header-actions"><span className="header-location"><Icon name="location" width="16" height="16"/> Bali, Indonesia</span><button className="booking-link" type="button" onClick={onBookings}><Icon name="bag" width="17" height="17"/> My bookings</button></div>
    </div>
  </header>;
}
