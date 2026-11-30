import type { Metadata } from 'next'
import './globals.css'
export const metadata:Metadata={title:'Bandroom · IELTS 练习室',description:'从上次停下的地方，接续你的雅思训练。',icons:{icon:'/favicon.svg'}}
export default function Layout({children}:{children:React.ReactNode}){return <html lang="zh-CN"><body>
  {/* V2: additive entry point to the second functional track (workplace English).
      The IELTS studio itself is unchanged. */}
  <nav style={{position:'fixed',top:10,right:14,zIndex:50,fontSize:12.5}}>
    <a href="/workplace" style={{color:'#0f6b5c',textDecoration:'none',border:'1px solid #bfe0d6',background:'#e3f0ec',padding:'4px 12px',borderRadius:999}}>职场英语 →</a>
  </nav>
  {children}
</body></html>}
