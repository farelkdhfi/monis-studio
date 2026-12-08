import { Icon } from './icon';

export function StudioFooter() {
  return <>
    <section id="how-it-works" className="how-it-works"><div><span className="small-label">DESIGNED FOR THE WAY YOU LIVE</span><h2>Good work, less baggage.</h2><p>A little less setup. A little more Bali.</p></div><div className="how-steps"><div><span className="how-number">01</span><strong>Build your setup</strong><p>Choose the pieces that feel like you.</p></div><div><span className="how-number">02</span><strong>Review the details</strong><p>See your items and estimated rental cost.</p></div><div><span className="how-number">03</span><strong>Confirm your rental</strong><p>Choose delivery, confirm a demo booking, and keep your receipt.</p></div></div></section>
    <footer className="studio-footer"><span>MONIS Studio <span className="footer-dot">·</span> Independent rental configurator concept</span><a href="https://monis.rent" target="_blank" rel="noreferrer">Inspired by monis.rent <Icon name="arrow-up-right" width="13" height="13"/></a></footer>
  </>;
}
