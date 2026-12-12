import { useState } from 'react';
import { Play, Pause, RefreshCw, AlertCircle, CheckCircle2, Loader2, BookOpen } from 'lucide-react';
import { useAppStore } from '@/store';

export default function SyncPanel() {
  const { config, syncState, addLog, isWatching, setIsWatching } = useAppStore();
  const [requestPending, setRequestPending] = useState(false);
  const [watchPending, setWatchPending] = useState(false);
  const syncing = requestPending || syncState.isRunning;

  async function handleSync() {
    if (!config || syncing) return;
    setRequestPending(true);
    try {
      await window.electronAPI.runSync(config);
    } catch (error) {
      addLog('同步失败 · ' + (error instanceof Error ? error.message : String(error)));
    } finally {
      setRequestPending(false);
    }
  }

  async function handleToggleWatch() {
    if (!config || watchPending) return;
    setWatchPending(true);
    try {
      if (isWatching) {
        await window.electronAPI.stopWatch();
        addLog('已停止监听');
      } else {
        await window.electronAPI.startWatch(config);
        addLog('已开始监听，每 ' + config.watchInterval + ' 秒检查一次');
      }
      setIsWatching(!isWatching);
    } catch (error) {
      addLog('监听操作失败 · ' + (error instanceof Error ? error.message : String(error)));
    } finally {
      setWatchPending(false);
    }
  }
  const hasResults = syncState.results.length > 0;
  const totalAdded = syncState.results.reduce((sum, r) => sum + r.added, 0);
  const totalSkipped = syncState.results.reduce((sum, r) => sum + r.skipped, 0);

  return (
    <div className="h-full overflow-auto scrollbar-thin p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 操作按钮 */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleSync}
              disabled={syncing || !config}
              className="flex-1 min-w-[200px] flex items-center justify-center gap-2 px-6 py-3
                       bg-primary-600 hover:bg-primary-700 text-white rounded-lg
                       transition-colors font-medium shadow-lg hover:shadow-xl
                       disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {syncing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  同步中...
                </>
              ) : (
                <>
                  <RefreshCw className="w-5 h-5" />
                  立即同步
                </>
              )}
            </button>

            <button
              onClick={handleToggleWatch}
              disabled={!config || watchPending}
              className={`flex-1 min-w-[200px] flex items-center justify-center gap-2 px-6 py-3
                       rounded-lg transition-colors font-medium
                       disabled:opacity-50 disabled:cursor-not-allowed ${
                isWatching
                  ? 'bg-amber-100 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 hover:bg-amber-200 dark:hover:bg-amber-900/30'
                  : 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/30'
              }`}
            >
              {isWatching ? (
                <>
                  <Pause className="w-5 h-5" />
                  停止监听
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  开始监听
                </>
              )}
            </button>
          </div>

          {!config && (
            <div className="mt-4 flex items-start gap-2 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-700 dark:text-amber-300">
                请先在「配置」页面完成 Notion 和 Kindle 的配置
              </p>
            </div>
          )}
        </div>

        {/* 同步进度 */}
        {syncState.isRunning && (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              同步进度
            </h3>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400 mb-2">
                  <span>
                    {syncState.processedBooks} / {syncState.totalBooks} 本书
                  </span>
                  <span>
                    {Math.round((syncState.processedBooks / Math.max(1, syncState.totalBooks)) * 100)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary-600 transition-all duration-300"
                    style={{
                      width: `${(syncState.processedBooks / Math.max(1, syncState.totalBooks)) * 100}%`,
                    }}
                  ></div>
                </div>
              </div>

              {syncState.currentBook && (
                <div className="flex items-center gap-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <Loader2 className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-spin flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                      正在同步
                    </p>
                    <p className="text-sm text-blue-700 dark:text-blue-300 truncate">
                      {syncState.currentBook}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 同步结果 */}
        {hasResults && (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              同步结果
            </h3>

            {/* 统计 */}
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {syncState.results.length}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  处理书籍
                </div>
              </div>

              <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                  {totalAdded}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  新增笔记
                </div>
              </div>

              <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <div className="text-2xl font-bold text-gray-600 dark:text-gray-400">
                  {totalSkipped}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  跳过重复
                </div>
              </div>
            </div>

            {/* 详细列表 */}
            <div className="space-y-2">
              {syncState.results.map((result, index) => (
                <div
                  key={index}
                  className={`flex items-start gap-3 p-4 rounded-lg ${
                    result.error
                      ? 'bg-red-50 dark:bg-red-900/20'
                      : 'bg-gray-50 dark:bg-gray-700'
                  }`}
                >
                  {result.error ? (
                    <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {result.bookTitle}
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      {result.error || `新增 ${result.added} 条，跳过 ${result.skipped} 条`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 空状态 */}
        {!syncState.isRunning && !hasResults && config && (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
            <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              准备就绪
            </h3>
            <p className="text-gray-600 dark:text-gray-400 max-w-md mx-auto">
              点击「立即同步」开始同步 Kindle 笔记到 Notion，或启用「开始监听」自动同步文件变化
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
