import type { Metadata, Viewport } from 'next'
import './globals.css'
import TrackNav from './track-nav'
export const metadata:Metadata={
  title:'Bandroom · 练习室',
  description:'IELTS 备考与 IT 职场英语日常沟通排练。',
  manifest:'/manifest.json',
  appleWebApp:{capable:true,title:'Bandroom',statusBarStyle:'default'},
  icons:{icon:'/favicon.svg',apple:'/icon-192.svg'},
}
export const viewport:Viewport={width:'device-width',initialScale:1,themeColor:'#0f6b5c'}
export default function Layout({children}:{children:React.ReactNode}){return <html lang="zh-CN"><body>
  <TrackNav />
  {children}
</body></html>}
