import { ArrowLeft, Undo2, Redo2, Trash2, Download } from 'lucide-react'

interface DoodleTopBarProps {
  onBack: () => void
  onUndo: () => void
  onRedo: () => void
  onClear: () => void
  onSave: () => void
  canUndo: boolean
  canRedo: boolean
}

export default function DoodleTopBar({
  onBack,
  onUndo,
  onRedo,
  onClear,
  onSave,
  canUndo,
  canRedo
}: DoodleTopBarProps) {
  return (
    <div className="flex items-center justify-between px-4 py-3 bg-white/80 backdrop-blur-sm border-b border-white/20 rounded-t-2xl">
      <button
        onClick={onBack}
        className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-all"
      >
        <ArrowLeft className="w-5 h-5" />
        <span className="text-sm font-medium hidden sm:inline">返回</span>
      </button>

      <div className="flex items-center gap-1">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="p-2.5 rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          title="撤销"
        >
          <Undo2 className="w-5 h-5" />
        </button>

        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="p-2.5 rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          title="重做"
        >
          <Redo2 className="w-5 h-5" />
        </button>

        <div className="w-px h-6 bg-gray-200 mx-1" />

        <button
          onClick={onClear}
          className="p-2.5 rounded-xl text-gray-500 hover:bg-red-50 hover:text-red-500 transition-all"
          title="清空画布"
        >
          <Trash2 className="w-5 h-5" />
        </button>

        <button
          onClick={onSave}
          className="p-2.5 rounded-xl text-gray-500 hover:bg-green-50 hover:text-green-600 transition-all"
          title="保存涂鸦"
        >
          <Download className="w-5 h-5" />
        </button>
      </div>
    </div>
  )
}