import { Trash2, Terminal } from 'lucide-react';
import { useAppStore } from '@/store';

export default function LogPanel() {
  const { logs, clearLogs } = useAppStore();

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <Terminal className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            运行日志
          </h3>
          <span className="text-sm text-gray-500 dark:text-gray-400">
            ({logs.length} 条)
          </span>
        </div>

        <button
          onClick={clearLogs}
          disabled={logs.length === 0}
          className="flex items-center gap-2 px-3 py-1.5 text-sm
                   text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200
                   hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors
                   disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Trash2 className="w-4 h-4" />
          清空
        </button>
      </div>

      <div className="flex-1 overflow-auto scrollbar-thin">
        {logs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500">
            <p className="text-sm">暂无日志</p>
          </div>
        ) : (
          <div className="p-4 space-y-1 font-mono text-sm">
            {logs.map((log, index) => (
              <div
                key={index}
                className="px-3 py-2 bg-gray-50 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700
                         text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-750 transition-colors"
              >
                {log}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
