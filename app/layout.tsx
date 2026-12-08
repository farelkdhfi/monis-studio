import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title:'MONIS Studio — Make room for good work',description:'Design a workspace that feels like you. A playful rental configurator for Bali.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
