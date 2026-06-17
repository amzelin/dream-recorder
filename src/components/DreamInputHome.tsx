import { useNavigate } from 'react-router-dom'
import { Mic, Pencil, BookOpen } from 'lucide-react'

export default function DreamInputHome() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      <h1 className="text-3xl font-bold text-white mb-12 text-center">
        今天你梦见了什么？
      </h1>

      <div className="flex flex-col md:flex-row gap-6 w-full max-w-2xl">
        <button
          onClick={() => navigate('/voice')}
          className="flex-1 bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-8 hover:bg-white/20 transition-all duration-300 group"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Mic className="w-10 h-10 text-white" />
            </div>
            <span className="text-xl font-semibold text-white">语音记录梦境</span>
            <span className="text-white/60 text-sm">用声音描述你的梦境</span>
          </div>
        </button>

        <button
          onClick={() => navigate('/sketch')}
          className="flex-1 bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-8 hover:bg-white/20 transition-all duration-300 group"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Pencil className="w-10 h-10 text-white" />
            </div>
            <span className="text-xl font-semibold text-white">涂鸦描绘梦境</span>
            <span className="text-white/60 text-sm">用画笔描绘你的梦境</span>
          </div>
        </button>
      </div>

      <button
        onClick={() => navigate('/archive')}
        className="mt-8 flex items-center gap-2 text-white/60 hover:text-white transition-colors"
      >
        <BookOpen className="w-5 h-5" />
        <span>查看梦境档案库</span>
      </button>
    </div>
  )
}