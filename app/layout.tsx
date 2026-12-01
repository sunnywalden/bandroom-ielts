import type { Metadata } from 'next'
import './globals.css'
import TrackNav from './track-nav'
export const metadata:Metadata={title:'Bandroom · 练习室',description:'IELTS 备考与 IT 职场英语日常沟通排练。',icons:{icon:'/favicon.svg'}}
export default function Layout({children}:{children:React.ReactNode}){return <html lang="zh-CN"><body>
  <TrackNav />
  {children}
</body></html>}
